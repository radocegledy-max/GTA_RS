"""
Fetch the state laser-scanning rasters (DMP 1.0 surface, DMR 5.0 terrain; (c) ÚGKK SR, CC BY 4.0)
for the world area and resample them onto the world grid (1 m, x east, z south).

  gcc -O2 -o midflate tools/geodata/midflate.c -lz
  python3 tools/geodata/fetch_lidar.py <workdir> <midflate binary>
Writes <workdir>/dsm.npy and <workdir>/dtm.npy (float32, [z, x], ellipsoidal metres, NaN = no data).
"""
import json, math, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from bigtiff_window import RemoteTiff, utm34  # noqa: E402

SOURCES = {
    'dsm': ('https://opendata.skgeodesy.sk/static/INSPIRE/Elevation/DSM1_0_etrs89-tm34_h.zip', 'dmp1_0/dmp1_etrs89.tif'),
    'dtm': ('https://opendata.skgeodesy.sk/static/INSPIRE/Elevation/DTM5_0_etrs89-tm34_h.zip', None),
}
M_PER_DEG_LAT = 111320.0


def main(work, midflate, which):
    world = json.load(open(os.path.join(HERE, '..', '..', 'public/world/world.json')))
    origin, half = world['origin'], 3072
    m_lon = M_PER_DEG_LAT * math.cos(math.radians(origin['lat']))
    xs = np.arange(-half, half) + 0.5
    X, Z = np.meshgrid(xs, xs)
    E, N = utm34(origin['lat'] - Z / M_PER_DEG_LAT, origin['lon'] + X / m_lon)
    for name in which:
        url, member = SOURCES[name]
        if member is None:
            from httpzip import open_zip
            z, _ = open_zip(url)
            member = max(z.infolist(), key=lambda i: i.file_size if i.filename.lower().endswith('.tif') else 0).filename
            print(name, 'member', member)
        t = RemoteTiff(url, member, os.path.join(work, name), midflate)
        t.load_directory()
        win, west, north = t.read_window(E.min() - 8, N.min() - 8, E.max() + 8, N.max() + 8)
        print(name, 'window', win.shape, 'missing', float(np.isnan(win).mean()), 'fetched MB', t.fetched >> 20)
        win[win > 1e30] = np.nan
        # bilinear resample onto the world grid
        fc, fr = E - west - 0.5, north - N - 0.5
        c0, r0 = np.floor(fc).astype(int), np.floor(fr).astype(int)
        dc, dr = (fc - c0).astype(np.float32), (fr - r0).astype(np.float32)
        g = (win[r0, c0] * (1 - dc) + win[r0, c0 + 1] * dc) * (1 - dr) + (win[r0 + 1, c0] * (1 - dc) + win[r0 + 1, c0 + 1] * dc) * dr
        np.save(os.path.join(work, f'{name}.npy'), g.astype(np.float32))
        print(name, 'grid', g.shape, 'min', float(np.nanmin(g)), 'max', float(np.nanmax(g)), 'nan', float(np.isnan(g).mean()))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3:] or ['dsm', 'dtm'])
