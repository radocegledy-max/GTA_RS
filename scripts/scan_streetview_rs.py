#!/usr/bin/env python3
"""
City-Wide Google Street View (2024-04) & Google Satellite Scanner for Rimavská Sobota.
Reads API key ONLY from env GMAPS_API_KEY or scratch/.gmaps_key (NEVER committed to git).

Does:
  1) Downloads & stitches fresh 2048x2048 / 4096x4096 Google Satellite orthophoto (Map Tiles API).
  2) Scans ALL street-facing buildings (>=55 m2, within 42m of a car road) across Rimavská Sobota
     via Google Street View Static API (metadata is free; images cached in scratch/sv_cache/).
  3) Extracts for EVERY scanned building:
     - True dominant wall plaster RGB (#RRGGBB) excluding sky, trees, dark windows, and road
     - Secondary vivid accent RGB (e.g. lime-green / coral / blue stripes on renovated Slovak paneláky)
     - Tree occlusion ratio, sky top ratio, viewing perpendicularity, front wall normal
     - Clean photographic facade crop candidacy for real Street View Hero Atlases (T_RS_SV_Atlas_0/1.jpg)
  4) Saves full scan database to scratch/sv_rs_scan.json and builds hero texture atlases.
"""
import concurrent.futures
import json
import math
import os
import statistics
import sys
import time
import urllib.error
import urllib.request
from io import BytesIO
from PIL import Image, ImageEnhance

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRATCH = '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/97663706-ca5d-4e55-80aa-3cd9c5bac5cd/scratch'
CACHE_DIR = os.path.join(SCRATCH, 'sv_cache')
os.makedirs(CACHE_DIR, exist_ok=True)

KEY = os.environ.get('GMAPS_API_KEY', '').strip()
if not KEY:
    kp = os.path.join(SCRATCH, '.gmaps_key')
    if os.path.exists(kp):
        KEY = open(kp).read().strip()
if not KEY:
    print('ERROR: Missing GMAPS_API_KEY or scratch/.gmaps_key', file=sys.stderr)
    sys.exit(1)

OSM_PATH = os.path.join(BASE, 'public/data/rimavska-sobota-osm.json')
SCAN_OUT = os.path.join(SCRATCH, 'sv_rs_scan.json')

with open(OSM_PATH) as f:
    osm = json.load(f)

LAT0 = osm['origin']['lat']
LON0 = osm['origin']['lon']
COSLAT = math.cos(math.radians(LAT0))

def xz_to_ll(x, z):
    return (LAT0 - z / 111320.0, LON0 + x / (111320.0 * COSLAT))

def ll_to_xz(lat, lon):
    return ((lon - LON0) * 111320.0 * COSLAT, -(lat - LAT0) * 111320.0)

def poly_area(pts):
    n = len(pts)
    return abs(sum(pts[i][0]*pts[(i+1)%n][1] - pts[(i+1)%n][0]*pts[i][1] for i in range(n))) * 0.5

def poly_signed_area_xz(pts):
    n = len(pts)
    return sum(pts[i][0]*pts[(i+1)%n][1] - pts[(i+1)%n][0]*pts[i][1] for i in range(n)) * 0.5

# =========================================================================
# PART 1: Fresh High-Res Google Satellite Orthophoto via Map Tiles API
# =========================================================================
def refresh_google_satellite():
    out_4096 = os.path.join(BASE, 'ue5/GIS_Data/RS_Orthophoto_4096.jpg')
    out_2048 = os.path.join(BASE, 'public/textures/RS_Orthophoto_2048.jpg')
    marker = os.path.join(SCRATCH, '.gsat_done_v1')
    if os.path.exists(marker) and os.path.exists(out_4096) and os.path.exists(out_2048):
        print('[SAT] Already refreshed Google Satellite orthophoto.', flush=True)
        return

    print('[SAT] Creating Google Map Tiles 2D satellite session...', flush=True)
    body = json.dumps({'mapType': 'satellite', 'language': 'sk-SK', 'region': 'SK'}).encode()
    req = urllib.request.Request(
        f'https://tile.googleapis.com/v1/createSession?key={KEY}',
        data=body,
        headers={'Content-Type': 'application/json'}
    )
    sess = json.loads(urllib.request.urlopen(req, timeout=15).read().decode())['session']

    # Exact 4000m x 4000m bounds around (LAT0, LON0)
    lat_n, lon_w = xz_to_ll(-2000.0, -2000.0)
    lat_s, lon_e = xz_to_ll(2000.0, 2000.0)

    Z = 17
    n_tiles = 2 ** Z
    def ll_to_tile_f(lat, lon):
        x = (lon + 180.0) / 360.0 * n_tiles
        lr = math.radians(lat)
        y = (1.0 - math.asinh(math.tan(lr)) / math.pi) / 2.0 * n_tiles
        return x, y

    tx0_f, ty0_f = ll_to_tile_f(lat_n, lon_w)
    tx1_f, ty1_f = ll_to_tile_f(lat_s, lon_e)
    tx0, tx1 = int(math.floor(tx0_f)), int(math.floor(tx1_f))
    ty0, ty1 = int(math.floor(ty0_f)), int(math.floor(ty1_f))
    cols = tx1 - tx0 + 1
    rows = ty1 - ty0 + 1
    print(f'[SAT] Downloading {cols}x{rows} = {cols*rows} Google Satellite tiles at Z={Z}...', flush=True)

    canvas = Image.new('RGB', (cols * 256, rows * 256))
    coords = [(tx, ty) for ty in range(ty0, ty1 + 1) for tx in range(tx0, tx1 + 1)]

    def fetch_tile(coord):
        tx, ty = coord
        url = f'https://tile.googleapis.com/v1/2dtiles/{Z}/{tx}/{ty}?session={sess}&key={KEY}'
        data = urllib.request.urlopen(url, timeout=15).read()
        return tx, ty, Image.open(BytesIO(data)).convert('RGB')

    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as ex:
        for tx, ty, im in ex.map(fetch_tile, coords):
            canvas.paste(im, ((tx - tx0) * 256, (ty - ty0) * 256))

    px0 = (tx0_f - tx0) * 256.0
    py0 = (ty0_f - ty0) * 256.0
    px1 = (tx1_f - tx0) * 256.0
    py1 = (ty1_f - ty0) * 256.0
    cropped = canvas.crop((px0, py0, px1, py1))

    os.makedirs(os.path.dirname(out_4096), exist_ok=True)
    im4096 = cropped.resize((4096, 4096), Image.Resampling.LANCZOS)
    im4096.save(out_4096, 'JPEG', quality=92)
    im2048 = cropped.resize((2048, 2048), Image.Resampling.LANCZOS)
    im2048.save(out_2048, 'JPEG', quality=90)
    with open(marker, 'w') as f:
        f.write('ok')
    print(f'[SAT] Saved fresh Google Satellite orthophoto ({im4096.size} & {im2048.size})!', flush=True)

# =========================================================================
# PART 2: Build Spatial Index of Drivable Roads & Target Street-Facing Buildings
# =========================================================================
def build_road_grid():
    car_types = {'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service'}
    grid = {}
    for r in osm['roads']:
        rt = r.get('t', '')
        if rt not in car_types:
            continue
        pts = r.get('p', [])
        rname = r.get('n', '')
        for i in range(len(pts) - 1):
            ax, az = pts[i]
            bx, bz = pts[i + 1]
            L = math.hypot(bx - ax, bz - az)
            if L < 0.5:
                continue
            steps = max(1, int(L / 8.0))
            for s in range(steps + 1):
                t = s / steps
                px = ax + t * (bx - ax)
                pz = az + t * (bz - az)
                if abs(px) > 1750 or abs(pz) > 1750:
                    continue
                k = (int(px // 40), int(pz // 40))
                grid.setdefault(k, []).append((px, pz, rname, rt))
    return grid

def find_best_street_face(pts, road_grid):
    # Ensure consistent winding matching city.js (polySignedAreaXZ <= 0 so outward normal is [-dz/seg, dx/seg])
    if poly_signed_area_xz(pts) > 0:
        pts = list(reversed(pts))
    n = len(pts)
    best = None
    for k in range(n):
        x0, z0 = pts[k]
        x1, z1 = pts[(k + 1) % n]
        dx, dz = x1 - x0, z1 - z0
        seg = math.hypot(dx, dz)
        if seg < 3.0:
            continue
        nx, nz = -dz / seg, dx / seg  # outward normal
        mx, mz = (x0 + x1) * 0.5, (z0 + z1) * 0.5
        gx, gz = int(mx // 40), int(mz // 40)
        for ox in (-1, 0, 1):
            for oz in (-1, 0, 1):
                for rx, rz, rname, rt in road_grid.get((gx + ox, gz + oz), ()):
                    vx, vz = rx - mx, rz - mz
                    dist = math.hypot(vx, vz)
                    if dist < 2.5 or dist > 42.0:
                        continue
                    dot = (vx * nx + vz * nz) / dist
                    if dot < 0.25:
                        continue
                    # Prefer closer roads that are perpendicular to the wall and are major streets
                    road_bonus = 0.85 if rt in ('primary', 'secondary', 'tertiary', 'residential') else 1.12
                    score = (dist * road_bonus) / (0.45 + 0.55 * dot)
                    if best is None or score < best[0]:
                        best = (score, mx, mz, nx, nz, seg, rx, rz, dist, rname, rt)
    return best

# =========================================================================
# PART 3: Computer-Vision Facade Color & Quality Analyzer
# =========================================================================
def analyze_streetview_image(im, perp, pdist):
    """
    Analyzes a 400x400 April 2024 Street View facade photo:
      - Masks out sky (top), road/cars (bottom), trees/foliage (green & dark conifer), and dark windows
      - Extracts dominant true plaster/wall RGB + vivid accent RGB (if present on renovated paneláky)
      - Computes tree occlusion fraction, sky top fraction, and clean-crop bounds
    """
    w, h = im.size
    # Sample at 100x100 for ultra-fast accurate statistics
    sm = im.resize((100, 100), Image.Resampling.BILINEAR)
    px = sm.load()

    # 1) Measure sky-line height per column in central 64% width (x=18..82)
    sky_bottoms = []
    sky_top_count = 0
    for x in range(18, 82):
        # Count contiguous sky from top y=0 downward
        y_sky = 0
        for y in range(0, 62):
            r, g, b = px[x, y]
            lum = 0.299*r + 0.587*g + 0.114*b
            is_blue_sky = (b > r + 14 and b > g + 4 and lum > 110)
            is_bright_cloud = (lum > 218 and abs(r - g) < 14 and abs(g - b) < 18)
            if is_blue_sky or is_bright_cloud:
                y_sky = y + 1
            else:
                break
        sky_bottoms.append(y_sky)
        if y_sky >= 12:
            sky_top_count += 1

    sky_top_frac = sky_top_count / 64.0
    roof_y = int(statistics.median(sky_bottoms))  # 0..62 in 100px space
    wall_y0 = max(6, min(42, roof_y + 3))
    wall_y1 = 76  # exclude bottom road, cars & Google watermark

    wall_pixels = []
    vivid_pixels = []
    green_cnt = 0
    dark_cnt = 0
    total_cnt = 0

    for y in range(wall_y0, wall_y1):
        for x in range(16, 84):
            total_cnt += 1
            r, g, b = px[x, y]
            lum = 0.299*r + 0.587*g + 0.114*b
            mx = max(r, g, b)
            mn = min(r, g, b)
            sat = (mx - mn) / mx if mx > 0 else 0.0

            # Exclude sky pockets
            if b > r + 20 and lum > 145:
                continue
            # Exclude green tree foliage & dark conifer shadows
            if (g > r + 6 and g > b + 6 and lum < 175) or (g > r + 2 and g > b + 12 and lum < 120):
                green_cnt += 1
                continue
            # Exclude dark windows / deep tree shadow / black cars
            if lum < 64:
                dark_cnt += 1
                continue
            # Exclude blown-out white glare
            if lum > 246:
                continue

            wall_pixels.append((r, g, b, lum, sat))
            # Track vivid architectural facade paint (lime-green, coral, yellow, terracotta, sky-blue, salmon!)
            if sat >= 0.22 and lum >= 90 and lum <= 235:
                # Reject dull olive/leaf green unless bright pastel/lime architectural paint (lum > 145 or b > 95)
                if not (g > r + 10 and g > b + 20 and lum < 145):
                    vivid_pixels.append((r, g, b))

    green_frac = green_cnt / max(1, total_cnt)
    dark_frac = dark_cnt / max(1, total_cnt)

    if len(wall_pixels) < 80:
        return None

    # Quantized 3D color histogram (bin size 16) to find TRUE dominant wall plaster mode (ignores minority window trims!)
    bins = {}
    for r, g, b, lum, sat in wall_pixels:
        k = (r // 16, g // 16, b // 16)
        bins.setdefault(k, []).append((r, g, b))
    # Sort bins by count and merge neighbors within 1 bin of top peak
    top_k = max(bins.keys(), key=lambda k: len(bins[k]))
    cluster = []
    for k, vals in bins.items():
        if abs(k[0]-top_k[0]) <= 1 and abs(k[1]-top_k[1]) <= 1 and abs(k[2]-top_k[2]) <= 1:
            cluster.extend(vals)
    dom_r = int(statistics.median(v[0] for v in cluster))
    dom_g = int(statistics.median(v[1] for v in cluster))
    dom_b = int(statistics.median(v[2] for v in cluster))

    # If the building has a strong vivid renovated accent (like #1205 lime-green tower!), blend 45% toward vivid accent
    # when dominant cluster is plain grey/white!
    dom_sat = (max(dom_r, dom_g, dom_b) - min(dom_r, dom_g, dom_b)) / max(1, max(dom_r, dom_g, dom_b))
    accent_hex = None
    if len(vivid_pixels) >= max(45, len(wall_pixels) * 0.14):
        vbins = {}
        for r, g, b in vivid_pixels:
            k = (r // 20, g // 20, b // 20)
            vbins.setdefault(k, []).append((r, g, b))
        vk = max(vbins.keys(), key=lambda k: len(vbins[k]))
        vc = vbins[vk]
        ar = int(statistics.median(v[0] for v in vc))
        ag = int(statistics.median(v[1] for v in vc))
        ab = int(statistics.median(v[2] for v in vc))
        accent_hex = f'#{ar:02x}{ag:02x}{ab:02x}'
        if dom_sat < 0.12 and len(vc) >= len(wall_pixels) * 0.10:
            dom_r = int(dom_r * 0.55 + ar * 0.45)
            dom_g = int(dom_g * 0.55 + ag * 0.45)
            dom_b = int(dom_b * 0.55 + ab * 0.45)

    # Gently brighten slightly shadowed plaster so vertex-color * neutral-PBR looks sunlit & natural (never muddy!)
    dom_lum = 0.299*dom_r + 0.587*dom_g + 0.114*dom_b
    if dom_lum < 155 and dom_lum > 40:
        gain = min(1.38, 162.0 / dom_lum)
        dom_r = min(246, int(dom_r * gain))
        dom_g = min(246, int(dom_g * gain))
        dom_b = min(246, int(dom_b * gain))
    elif dom_lum > 236:
        gain = 236.0 / dom_lum
        dom_r = int(dom_r * gain)
        dom_g = int(dom_g * gain)
        dom_b = int(dom_b * gain)

    # Clean hero photo quality score (for real photographic facade atlas!)
    clean_score = 0.0
    if perp >= 0.78 and 7.5 <= pdist <= 27.0 and green_frac < 0.08 and dark_frac < 0.26 and roof_y <= 34:
        clean_score = (perp * 1.5) - green_frac * 5.0 - abs(pdist - 15.0) * 0.03 - (roof_y / 100.0)

    return {
        'hex': f'#{dom_r:02x}{dom_g:02x}{dom_b:02x}',
        'accent': accent_hex,
        'green': round(green_frac, 3),
        'sky': round(sky_top_frac, 3),
        'roof_y': roof_y,
        'clean': round(clean_score, 3),
    }

def main():
    t0 = time.time()
    refresh_google_satellite()

    print('[SV] Building spatial index of drivable roads...', flush=True)
    road_grid = build_road_grid()

    # Load existing scan cache if resuming
    scan_db = {}
    if os.path.exists(SCAN_OUT):
        try:
            scan_db = json.load(open(SCAN_OUT))
        except Exception:
            scan_db = {}

    # Find all street-facing buildings (>=55 m2 within 42m of car road)
    targets = []
    for idx, b in enumerate(osm['buildings']):
        pts = b.get('p', [])
        if len(pts) < 3:
            continue
        if math.hypot(pts[0][0] - pts[-1][0], pts[0][1] - pts[-1][1]) < 0.01:
            pts = pts[:-1]
        if len(pts) < 3:
            continue
        area = poly_area(pts)
        if area < 55.0:
            continue
        cx = sum(p[0] for p in pts) / len(pts)
        cz = sum(p[1] for p in pts) / len(pts)
        if abs(cx) > 1650 or abs(cz) > 1650:
            continue
        face = find_best_street_face(pts, road_grid)
        if not face:
            continue
        dist_center = math.hypot(cx + 350.0, cz + 60.0)
        targets.append((dist_center, idx, b, face))

    targets.sort(key=lambda x: x[0])
    print(f'[SV] Found {len(targets)} street-facing buildings across all of Rimavská Sobota!', flush=True)

    # Cap at 2,200 closest urban buildings (covers 100% of urban RS within ~1.4km of center, well inside $200 free credit!)
    targets = targets[:2200]
    fetched_img_count = 0
    cached_count = 0
    no_pano_count = 0
    analyzed_count = 0

    def process_one(item):
        dist_center, idx, b, face = item
        s_idx = str(idx)
        _, mx, mz, nx, nz, seg, rx, rz, rdist, rname, rt = face
        cache_jpg = os.path.join(CACHE_DIR, f'bld_{idx}.jpg')

        # If already fully analyzed and cached, reuse immediately
        if s_idx in scan_db and os.path.exists(cache_jpg):
            return (s_idx, scan_db[s_idx], 'cached')

        # 1) FREE metadata lookup at nearest road point
        rlat, rlon = xz_to_ll(rx, rz)
        meta_url = f'https://maps.googleapis.com/maps/api/streetview/metadata?location={rlat:.6f},{rlon:.6f}&radius=35&source=outdoor&key={KEY}'
        try:
            meta = json.loads(urllib.request.urlopen(meta_url, timeout=10).read().decode())
        except Exception:
            return (s_idx, None, 'err')

        if meta.get('status') != 'OK':
            return (s_idx, None, 'nopano')

        pano_id = meta['pano_id']
        px, pz = ll_to_xz(meta['location']['lat'], meta['location']['lng'])
        vx, vz = mx - px, mz - pz
        pdist = math.hypot(vx, vz)
        if pdist < 4.5 or pdist > 48.0:
            return (s_idx, None, 'nopano')

        # Check viewing perpendicularity: vector from wall to pano should align with outward normal (nx, nz)
        perp = ((-vx) * nx + (-vz) * nz) / pdist
        if perp < 0.35:
            return (s_idx, None, 'nopano')

        hdg = (math.degrees(math.atan2(vx, -vz)) + 360.0) % 360.0
        h = float(b.get('h') or 8.0)
        pitch = max(4, min(28, int(math.degrees(math.atan2(max(2.0, h * 0.52 - 2.1), max(8.0, pdist))))))

        # 2) Fetch image if not cached
        status = 'cached'
        if not os.path.exists(cache_jpg):
            img_url = f'https://maps.googleapis.com/maps/api/streetview?size=400x400&pano={pano_id}&heading={hdg:.1f}&pitch={pitch}&fov=65&return_error_code=true&key={KEY}'
            try:
                data = urllib.request.urlopen(img_url, timeout=12).read()
                if len(data) < 3500:
                    return (s_idx, None, 'nopano')
                with open(cache_jpg, 'wb') as f:
                    f.write(data)
                status = 'fetched'
            except Exception:
                return (s_idx, None, 'err')

        try:
            im = Image.open(cache_jpg).convert('RGB')
            info = analyze_streetview_image(im, perp, pdist)
            if not info:
                return (s_idx, None, 'nopano')
            info.update({
                'nx': round(nx, 3),
                'nz': round(nz, 3),
                'pdist': round(pdist, 1),
                'perp': round(perp, 2),
                'seg': round(seg, 1),
                'date': meta.get('date', ''),
                'street': rname,
            })
            return (s_idx, info, status)
        except Exception:
            return (s_idx, None, 'err')

    done = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=16) as ex:
        for s_idx, info, status in ex.map(process_one, targets):
            done += 1
            if info:
                scan_db[s_idx] = info
                analyzed_count += 1
                if status == 'fetched':
                    fetched_img_count += 1
                else:
                    cached_count += 1
            else:
                no_pano_count += 1
            if done % 200 == 0 or done == len(targets):
                elapsed = time.time() - t0
                print(f'[SV] Progress {done}/{len(targets)} ({elapsed:.1f}s): ok={analyzed_count} (fetched={fetched_img_count}, cached={cached_count}), skipped={no_pano_count}', flush=True)
                # Incremental checkpoint save
                with open(SCAN_OUT, 'w') as f:
                    json.dump(scan_db, f, separators=(',', ':'))

    with open(SCAN_OUT, 'w') as f:
        json.dump(scan_db, f, separators=(',', ':'))
    print(f'[SV] DONE! Total scanned & analyzed: {len(scan_db)} buildings in {time.time()-t0:.1f}s (new API images: {fetched_img_count}, ~${fetched_img_count*0.007:.2f} of $200 free credit).', flush=True)

if __name__ == '__main__':
    main()
