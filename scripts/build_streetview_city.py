#!/usr/bin/env python3
"""
City-Wide Real April 2024 Google Street View Facade Atlas & Color Builder for Rimavská Sobota (v7.0).
Packs up to 1,024 REAL April 2024 Google Street View photographed building facades across ALL districts
of Rimavská Sobota into 16 compact 2048x2048 texture atlases (T_RS_SV_Atlas_0..15.jpg, 64 facades each),
with:
  - Smart sky-line & road/watermark-free adaptive facade cropping
  - Indoor panorama rejection
  - Daylight exposure normalization so shaded north walls never look dark
  - Real-world tileSpanM per building so city.js subdivides long walls with ZERO horizontal stretching
  - Per-building real Street View RGB plaster colors + neighborhood propagation for ALL 5,664 buildings
"""
import json
import math
import os
import statistics
from PIL import Image, ImageEnhance, ImageStat

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRATCH = '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/97663706-ca5d-4e55-80aa-3cd9c5bac5cd/scratch'
CACHE_DIR = os.path.join(SCRATCH, 'sv_cache')
SCAN_PATH = os.path.join(SCRATCH, 'sv_rs_scan.json')
OSM_PATH = os.path.join(BASE, 'public/data/rimavska-sobota-osm.json')
STYLES_PATH = os.path.join(BASE, 'public/data/rs-building-styles.json')

with open(OSM_PATH) as f:
    osm = json.load(f)
with open(STYLES_PATH) as f:
    styles = json.load(f)
with open(SCAN_PATH) as f:
    scan_db = json.load(f)

KEEP_BESPOKE_WALLS = {
    'hekschovWall', 'laCubanaWall', 'postaWall', 'ciernyOrolWall',
    'slspStone', 'businessCenterWall', 'cinziakJanosikova',
    'retailKaufland', 'retailLidl', 'retailBilla', 'retailTesco',
    'glassOffice', 'garageWall', 'industrialWall',
}

CAT_TO_SV_MAT = {
    'historic': 'svHistoric',
    'cinziak': 'svCinziak',
    'tower': 'svPanelak',
    'house': 'svHouse',
    'commercial': 'svCommercial',
}

def analyze_facade_for_atlas(jpg_path, cat, info):
    """
    Extracts refined wall plaster RGB + clean sky-free/road-free crop bounds + rejects indoor shots.
    """
    im = Image.open(jpg_path).convert('RGB')
    sm = im.resize((100, 100), Image.Resampling.BILINEAR)
    px = sm.load()

    sky_bottoms = []
    top_bright_or_blue = 0
    for x in range(12, 88):
        ys = 0
        for y in range(0, 60):
            r, g, b = px[x, y]
            lum = 0.299*r + 0.587*g + 0.114*b
            is_sky = (b > r + 13 and b > g + 3 and lum > 105) or (lum > 218 and abs(r-g) < 15 and abs(g-b) < 20)
            if is_sky:
                ys = y + 1
            else:
                break
        sky_bottoms.append(ys)
        if ys >= 4:
            top_bright_or_blue += 1

    roof_y = int(statistics.median(sky_bottoms))
    roof_y_p75 = sorted(sky_bottoms)[int(len(sky_bottoms) * 0.72)]
    y0 = max(6, min(46, roof_y + 4))
    y1 = 75

    wall_px = []
    vivid_px = []
    green_tree_cnt = 0
    total_cnt = 0

    for y in range(y0, y1):
        for x in range(14, 86):
            total_cnt += 1
            r, g, b = px[x, y]
            lum = 0.299*r + 0.587*g + 0.114*b
            mx = max(r, g, b)
            mn = min(r, g, b)
            sat = (mx - mn) / mx if mx > 0 else 0.0

            if b > r + 20 and lum > 145:
                continue
            is_dark_tree = (g > r + 5 and g > b + 6 and lum < 155)
            is_olive_tree = (g > r + 8 and g > b + 22 and lum < 168 and b < 110)
            if is_dark_tree or is_olive_tree:
                green_tree_cnt += 1
                continue
            if lum < 60 or lum > 246:
                continue

            wall_px.append((r, g, b, lum, sat))
            if sat >= 0.20 and 95 <= lum <= 238:
                vivid_px.append((r, g, b))

    if len(wall_px) < 60:
        return None, 0, 0, False

    bins = {}
    for r, g, b, lum, sat in wall_px:
        k = (r // 16, g // 16, b // 16)
        bins.setdefault(k, []).append((r, g, b))
    top_k = max(bins.keys(), key=lambda k: len(bins[k]))
    cluster = []
    for k, vals in bins.items():
        if abs(k[0]-top_k[0]) <= 1 and abs(k[1]-top_k[1]) <= 1 and abs(k[2]-top_k[2]) <= 1:
            cluster.extend(vals)
    dr = int(statistics.median(v[0] for v in cluster))
    dg = int(statistics.median(v[1] for v in cluster))
    db = int(statistics.median(v[2] for v in cluster))

    dsat = (max(dr, dg, db) - min(dr, dg, db)) / max(1, max(dr, dg, db))
    if len(vivid_px) >= max(35, len(wall_px) * (0.09 if cat in ('tower', 'cinziak') else 0.16)):
        vbins = {}
        for r, g, b in vivid_px:
            k = (r // 20, g // 20, b // 20)
            vbins.setdefault(k, []).append((r, g, b))
        vk = max(vbins.keys(), key=lambda k: len(vbins[k]))
        vc = vbins[vk]
        ar = int(statistics.median(v[0] for v in vc))
        ag = int(statistics.median(v[1] for v in vc))
        ab = int(statistics.median(v[2] for v in vc))
        blend = 0.58 if (cat in ('tower', 'cinziak') and dsat < 0.14) else (0.42 if dsat < 0.14 else 0.22)
        dr = int(dr * (1 - blend) + ar * blend)
        dg = int(dg * (1 - blend) + ag * blend)
        db = int(db * (1 - blend) + ab * blend)

    lum = 0.299*dr + 0.587*dg + 0.114*db
    if 45 < lum < 178:
        gain = min(1.42, 182.0 / lum)
        dr = min(248, int(dr * gain))
        dg = min(248, int(dg * gain))
        db = min(248, int(db * gain))
    elif lum > 240:
        gain = 240.0 / lum
        dr = int(dr * gain); dg = int(dg * gain); db = int(db * gain)

    mean_c = (dr + dg + db) / 3.0
    dr = max(0, min(250, int(mean_c + (dr - mean_c) * 1.15)))
    dg = max(0, min(250, int(mean_c + (dg - mean_c) * 1.15)))
    db = max(0, min(250, int(mean_c + (db - mean_c) * 1.15)))

    tree_frac = green_tree_cnt / max(1, total_cnt)

    # Smart sky-free & sidewalk-free crop for real photo atlas!
    # Use 72nd-percentile sky line so sloped roofs don't leave blue sky triangles at top corners
    crop_y0 = max(8, min(176, (roof_y_p75 + 2) * 4))
    crop_y1 = 330 if (cat in ('cinziak', 'tower') and roof_y <= 14) else 306
    # Reject indoor dark shots (zero sky AND dark upper band)
    top_mean = ImageStat.Stat(im.crop((40, 0, 360, 72))).mean
    top_lum = 0.299*top_mean[0] + 0.587*top_mean[1] + 0.114*top_mean[2]
    is_indoor = (top_bright_or_blue == 0 and top_lum < 125 and cat in ('commercial', 'historic'))

    photo_ok = (
        not is_indoor
        and tree_frac <= 0.22
        and (crop_y1 - crop_y0) >= 125
        and roof_y <= 44
    )
    return f'#{dr:02x}{dg:02x}{db:02x}', crop_y0, crop_y1, photo_ok

centroids = []
for b in osm['buildings']:
    pts = b.get('p', [])
    if pts:
        centroids.append((sum(p[0] for p in pts)/len(pts), sum(p[1] for p in pts)/len(pts)))
    else:
        centroids.append((0.0, 0.0))

print(f'Analyzing all {len(scan_db)} April 2024 Street View photos for city-wide 1,024-building photo atlas...', flush=True)

direct_colors = {}
photo_candidates = []

for sidx, info in scan_db.items():
    idx = int(sidx)
    if idx >= len(styles):
        continue
    cat, wall, roof, pitched, h = styles[idx][:5]
    if cat == 'skip':
        continue
    jpg_path = os.path.join(CACHE_DIR, f'bld_{idx}.jpg')
    if not os.path.exists(jpg_path):
        continue
    hex_col, cy0, cy1, photo_ok = analyze_facade_for_atlas(jpg_path, cat, info)
    if not hex_col:
        continue
    cx, cz = centroids[idx]
    direct_colors[idx] = (cx, cz, cat, hex_col)

    # Pack ALL straight-on perpendicular street-facing buildings (perp >= 0.78 eliminates diagonal perspective-skewed walls!)
    if (
        photo_ok
        and wall not in KEEP_BESPOKE_WALLS
        and cat in ('historic', 'commercial', 'cinziak', 'tower', 'house')
        and info.get('perp', 0) >= 0.78
        and 5.5 <= info.get('pdist', 0) <= 44.0
    ):
        d_center = math.hypot(cx + 335.0, cz + 80.0)
        # Priority: 1) Hlavné námestie ring (<140m), 2) historic/commercial/cinziak/tower citywide, 3) houses by proximity
        ring_bonus = 2.0 if d_center < 145.0 else (0.9 if d_center < 450.0 else 0.0)
        cat_bonus = {'historic': 1.4, 'tower': 1.3, 'cinziak': 1.25, 'commercial': 1.15, 'house': 0.35}[cat]
        prox_bonus = max(0.0, 1.0 - d_center / 1450.0) * 0.85
        score = ring_bonus + cat_bonus + prox_bonus + info.get('perp', 0) * 0.5 - info.get('green', 0) * 1.6
        # Real-world wall span captured in cropped FOV (fov=65 deg, x crop = 86% of width)
        pdist = info.get('pdist', 15.0)
        tile_span_m = round(max(7.5, min(26.0, 2.0 * pdist * math.tan(math.radians(32.5)) * 0.86)), 1)
        photo_candidates.append((score, idx, jpg_path, cy0, cy1, info['nx'], info['nz'], tile_span_m, cat))

photo_candidates.sort(reverse=True)
MAX_ATLASES = 16  # 16 x 64 = 1,024 real photographed Rimavská Sobota buildings!
selected = photo_candidates[: MAX_ATLASES * 64]
num_atlases = (len(selected) + 63) // 64
print(f'Packing {len(selected)} REAL April 2024 Rimavská Sobota facades into {num_atlases} x 2048x2048 atlases...', flush=True)

# Clean any leftover old atlas files
for a_i in range(24):
    p_old = os.path.join(BASE, f'public/textures/T_RS_SV_Atlas_{a_i}.jpg')
    if a_i >= num_atlases and os.path.exists(p_old):
        os.remove(p_old)

atlas_map = {}
cat_packed = {}
total_kb = 0
for a_idx in range(num_atlases):
    chunk = selected[a_idx * 64 : (a_idx + 1) * 64]
    atlas = Image.new('RGB', (2048, 2048), (190, 190, 190))
    for slot, (sc, idx, jpg_path, cy0, cy1, nx, nz, span_m, cat) in enumerate(chunk):
        col = slot % 8
        row = slot // 8
        im = Image.open(jpg_path).convert('RGB')
        crop = im.crop((28, cy0, 372, cy1)).resize((256, 256), Image.Resampling.LANCZOS)
        # Auto-daylight exposure balance so shaded north facades never look dark!
        st_m = ImageStat.Stat(crop).mean
        cur_lum = 0.299*st_m[0] + 0.587*st_m[1] + 0.114*st_m[2]
        if 45 < cur_lum < 142:
            gain = min(1.30, 148.0 / cur_lum)
            crop = ImageEnhance.Brightness(crop).enhance(gain)
        crop = ImageEnhance.Contrast(crop).enhance(1.05)
        crop = ImageEnhance.Color(crop).enhance(1.06)
        atlas.paste(crop, (col * 256, row * 256))
        atlas_map[idx] = [a_idx, col, row, nx, nz, span_m]
        cat_packed[cat] = cat_packed.get(cat, 0) + 1
    out_atlas = os.path.join(BASE, f'public/textures/T_RS_SV_Atlas_{a_idx}.jpg')
    atlas.save(out_atlas, 'JPEG', quality=82, optimize=True)
    kb = os.path.getsize(out_atlas) // 1024
    total_kb += kb

print(f'Saved {num_atlases} atlases ({total_kb/1024:.2f} MB total). Packed by category: {cat_packed}', flush=True)

# Neighborhood color propagation for non-scanned courtyard/back buildings
color_grid = {}
for idx, (cx, cz, cat, hx) in direct_colors.items():
    k = (int(cx // 60), int(cz // 60))
    color_grid.setdefault(k, []).append((cx, cz, cat, hx))

def hex_jitter(hx, idx):
    r = int(hx[1:3], 16); g = int(hx[3:5], 16); b = int(hx[5:7], 16)
    d = ((idx * 37) % 15) - 7
    return f'#{max(40,min(246,r+d)):02x}{max(40,min(246,g+d)):02x}{max(40,min(246,b+d)):02x}'

upgraded = []
direct_used = 0
propagated_used = 0
atlas_used = 0

for idx, entry in enumerate(styles):
    cat, wall, roof, pitched, h = entry[:5]
    if cat == 'skip' or wall in KEEP_BESPOKE_WALLS or cat not in CAT_TO_SV_MAT:
        upgraded.append([cat, wall, roof, pitched, h])
        continue

    tint_hex = None
    if idx in direct_colors:
        tint_hex = direct_colors[idx][3]
        direct_used += 1
    else:
        cx, cz = centroids[idx]
        gx, gz = int(cx // 60), int(cz // 60)
        best_d = 110.0
        best_hx = None
        for ox in (-2, -1, 0, 1, 2):
            for oz in (-2, -1, 0, 1, 2):
                for ncx, ncz, ncat, nhx in color_grid.get((gx + ox, gz + oz), ()):
                    if ncat != cat:
                        continue
                    d = math.hypot(cx - ncx, cz - ncz)
                    if d < best_d:
                        best_d = d
                        best_hx = nhx
        if best_hx:
            tint_hex = hex_jitter(best_hx, idx)
            propagated_used += 1

    if tint_hex:
        sv_wall = CAT_TO_SV_MAT[cat]
        if idx in atlas_map:
            upgraded.append([cat, sv_wall, roof, pitched, h, tint_hex, atlas_map[idx]])
            atlas_used += 1
        else:
            upgraded.append([cat, sv_wall, roof, pitched, h, tint_hex])
    else:
        upgraded.append([cat, wall, roof, pitched, h])

with open(STYLES_PATH, 'w') as f:
    json.dump(upgraded, f, separators=(',', ':'))

print(f'DONE! Wrote {STYLES_PATH} ({os.path.getsize(STYLES_PATH)//1024} KB):', flush=True)
print(f'  REAL April 2024 Street View PHOTO facades : {atlas_used} buildings ({num_atlases} atlases)', flush=True)
print(f'  Direct SV colored buildings               : {direct_used}', flush=True)
print(f'  Neighborhood SV-propagated buildings      : {propagated_used}', flush=True)
