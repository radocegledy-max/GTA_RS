"""
Download the state orthophoto (Ortofotomozaika SR, (c) GKÚ Bratislava, NLC; CC BY 4.0) for the
world area as XYZ tiles into a local cache. z19 (~0.2 m/px) where there are buildings, z17 elsewhere.

  python3 tools/geodata/fetch_ortho.py <cache_dir>
"""
import json, math, os, sys, time, threading, queue
import requests

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
HOST = 'https://ofmozaika.tiles.freemap.sk'
M_PER_DEG_LAT = 111320.0


def world_to_latlon(origin, x, z):
    m_lon = M_PER_DEG_LAT * math.cos(math.radians(origin['lat']))
    return origin['lat'] - z / M_PER_DEG_LAT, origin['lon'] + x / m_lon


def tile_of(lat, lon, zoom):
    n = 2 ** zoom
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


def tiles_for_box(origin, x0, z0, x1, z1, zoom):
    lat0, lon0 = world_to_latlon(origin, x0, z0)  # north-west corner
    lat1, lon1 = world_to_latlon(origin, x1, z1)
    tx0, ty0 = tile_of(lat0, lon0, zoom)
    tx1, ty1 = tile_of(lat1, lon1, zoom)
    return {(zoom, tx, ty) for tx in range(int(tx0), int(tx1) + 1) for ty in range(int(ty0), int(ty1) + 1)}


def plan(root=ROOT):
    world = json.load(open(os.path.join(root, 'public/world/world.json')))
    osm = json.load(open(os.path.join(root, 'data/source/osm.json')))
    origin, chunk, grid = world['origin'], 256, 24
    half = chunk * grid / 2
    built = set()
    for b in osm['buildings']:
        cx = sum(p[0] for p in b['p']) / len(b['p'])
        cz = sum(p[1] for p in b['p']) / len(b['p'])
        built.add((int((cx + half) // chunk), int((cz + half) // chunk)))
    detailed = {(cx + dx, cz + dz) for cx, cz in built for dx in (-1, 0, 1) for dz in (-1, 0, 1)
                if 0 <= cx + dx < grid and 0 <= cz + dz < grid}
    tiles = tiles_for_box(origin, -half, -half, half, half, 17)
    for cx, cz in detailed:
        x0, z0 = -half + cx * chunk, -half + cz * chunk
        tiles |= tiles_for_box(origin, x0, z0, x0 + chunk, z0 + chunk, 19)
    return origin, sorted(detailed), sorted(tiles)


def main(cache):
    _, detailed, tiles = plan()
    todo = [t for t in tiles if not os.path.exists(os.path.join(cache, f'{t[0]}/{t[1]}/{t[2]}.jpg'))]
    print(f'{len(detailed)} detailed chunks, {len(tiles)} tiles, {len(todo)} to fetch', flush=True)
    q = queue.Queue()
    for t in todo:
        q.put(t)
    stats = {'ok': 0, 'fail': 0, 'bytes': 0}

    def worker():
        s = requests.Session()
        s.headers['User-Agent'] = 'tile-client/1.0'
        while True:
            try:
                z, x, y = q.get_nowait()
            except queue.Empty:
                return
            path = os.path.join(cache, f'{z}/{x}/{y}.jpg')
            os.makedirs(os.path.dirname(path), exist_ok=True)
            for attempt in range(4):
                try:
                    r = s.get(f'{HOST}/{z}/{x}/{y}.jpg', timeout=40)
                    if r.status_code == 200 and r.content[:2] == b'\xff\xd8':
                        with open(path + '.part', 'wb') as f:
                            f.write(r.content)
                        os.replace(path + '.part', path)
                        stats['ok'] += 1
                        stats['bytes'] += len(r.content)
                        break
                    if r.status_code == 404:
                        stats['fail'] += 1
                        break
                except requests.RequestException:
                    pass
                time.sleep(1.5 * (attempt + 1))
            else:
                stats['fail'] += 1
            time.sleep(0.15)  # be gentle with a volunteer-run server
            if (stats['ok'] + stats['fail']) % 250 == 0:
                print(stats, flush=True)

    threads = [threading.Thread(target=worker) for _ in range(4)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    print('done', stats, flush=True)


if __name__ == '__main__':
    main(sys.argv[1])
