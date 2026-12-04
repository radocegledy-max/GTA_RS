#!/usr/bin/env python3
"""
Builds the Street-View-Enhanced Rimavská Sobota Building Styles & Photographic Hero Facade Atlases
from the 1,730 cached April 2024 Google Street View photos (ZERO extra API calls!).

Outputs:
  - public/textures/T_RS_SV_Atlas_0.jpg (2048x2048, 64 clean unobstructed hero facades)
  - public/textures/T_RS_SV_Atlas_1.jpg (2048x2048, 64 clean unobstructed hero facades)
  - public/data/rs-building-styles.json (upgraded with real 2024-04 Street View hex tints + hero atlas UVs)
"""
import json
import math
import os
import statistics
from PIL import Image, ImageEnhance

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

# Hand-crafted Street View / supermarket / landmark materials that MUST keep their bespoke shaders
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

def extract_refined_color(jpg_path, cat):
    """
    Refined 2024-04 wall color extractor:
    - Excludes sky, road, dark windows, and dark tree foliage
    - PRESERVES vivid bright pastel/lime architectural paint (e.g. lime-green Západ towers!)
    - Returns (hex_color, roof_y_px, wall_bottom_px, clean_wall_ok)
    """
    im = Image.open(jpg_path).convert('RGB')
    sm = im.resize((100, 100), Image.Resampling.BILINEAR)
    px = sm.load()

    sky_bottoms = []
    for x in range(16, 84):
        ys = 0
        for y in range(0, 58):
            r, g, b = px[x, y]
            lum = 0.299*r + 0.587*g + 0.114*b
            if (b > r + 14 and b > g + 4 and lum > 110) or (lum > 220 and abs(r-g) < 14 and abs(g-b) < 18):
                ys = y + 1
            else:
                break
        sky_bottoms.append(ys)

    roof_y = int(statistics.median(sky_bottoms))
    y0 = max(6, min(40, roof_y + 4))
    y1 = 76

    wall_px = []
    vivid_px = []
    green_tree_cnt = 0
    total_cnt = 0

    for y in range(y0, y1):
        for x in range(16, 84):
            total_cnt += 1
            r, g, b = px[x, y]
            lum = 0.299*r + 0.587*g + 0.114*b
            mx = max(r, g, b)
            mn = min(r, g, b)
            sat = (mx - mn) / mx if mx > 0 else 0.0

            if b > r + 20 and lum > 145:
                continue
            # Distinguish DARK/NATURAL TREE FOLIAGE (lum < 158 and G > R+6 and G > B+8)
            # from BRIGHT ARCHITECTURAL LIME/MINT PAINT (lum >= 158 and G >= 175)!
            is_dark_tree = (g > r + 5 and g > b + 6 and lum < 155)
            is_olive_tree = (g > r + 8 and g > b + 22 and lum < 168 and b < 110)
            if is_dark_tree or is_olive_tree:
                green_tree_cnt += 1
                continue
            if lum < 64 or lum > 246:
                continue

            wall_px.append((r, g, b, lum, sat))
            # Capture vivid architectural paint including bright lime/mint/coral/blue/yellow!
            if sat >= 0.20 and 95 <= lum <= 238:
                vivid_px.append((r, g, b))

    if len(wall_px) < 70:
        return None, roof_y * 4, 336, False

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

    # For renovated Slovak towers & činžiaky, preserve vivid colored stripes (lime green, coral, sky blue, ochre!)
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

    # Gently lift slightly overcast/shadowed plaster & add subtle sunlit clarity for PBR multiply
    lum = 0.299*dr + 0.587*dg + 0.114*db
    if 45 < lum < 178:
        gain = min(1.42, 182.0 / lum)
        dr = min(248, int(dr * gain))
        dg = min(248, int(dg * gain))
        db = min(248, int(db * gain))
    elif lum > 240:
        gain = 240.0 / lum
        dr = int(dr * gain); dg = int(dg * gain); db = int(db * gain)

    # Boost saturation slightly (+12%) so real pastel tones don't look grey against neutral PBR texture
    mean_c = (dr + dg + db) / 3.0
    dr = max(0, min(250, int(mean_c + (dr - mean_c) * 1.15)))
    dg = max(0, min(250, int(mean_c + (dg - mean_c) * 1.15)))
    db = max(0, min(250, int(mean_c + (db - mean_c) * 1.15)))

    tree_frac = green_tree_cnt / max(1, total_cnt)
    # Clean crop box for hero photo atlas (strictly excluding sky at top and road/watermark at bottom!)
    crop_y0 = max(12, min(140, (roof_y + 3) * 4))
    crop_y1 = 308  # cleanly above curb, parked cars, pedestrians & Google watermark
    clean_ok = (tree_frac < 0.075 and (crop_y1 - crop_y0) >= 165)
    return f'#{dr:02x}{dg:02x}{db:02x}', crop_y0, crop_y1, clean_ok

print(f'Refining colors & selecting clean hero facades from {len(scan_db)} April 2024 Street View photos...', flush=True)

direct_colors = {}   # idx -> (cx, cz, cat, hex)
hero_candidates = [] # (score, idx, jpg_path, crop_y0, crop_y1, nx, nz)

centroids = []
for b in osm['buildings']:
    pts = b.get('p', [])
    if pts:
        centroids.append((sum(p[0] for p in pts)/len(pts), sum(p[1] for p in pts)/len(pts)))
    else:
        centroids.append((0.0, 0.0))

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
    hex_col, cy0, cy1, clean_ok = extract_refined_color(jpg_path, cat)
    if not hex_col:
        continue
    cx, cz = centroids[idx]
    direct_colors[idx] = (cx, cz, cat, hex_col)

    # Strict hero photographic facade selection (perpendicular, outdoor, zero sky/trees blocking wall!)
    if (
        clean_ok
        and wall not in KEEP_BESPOKE_WALLS
        and cat in ('historic', 'commercial', 'cinziak')
        and info.get('perp', 0) >= 0.85
        and info.get('sky', 1.0) <= 0.22
        and 7.5 <= info.get('pdist', 0) <= 25.0
        and info.get('seg', 0) >= 6.0
        and info.get('roof_y', 99) <= 24
    ):
        # Prioritize downtown Hlavné námestie, Jánošíkova, Hatvaniho, B. Bartóka, Daxnerova, Francisciho, Malohontská!
        d_center = math.hypot(cx + 335.0, cz + 80.0)
        center_bonus = max(0.0, 1.0 - d_center / 750.0) * 0.75
        cat_bonus = 0.50 if cat == 'historic' else (0.28 if cat == 'commercial' else 0.10)
        score = info.get('clean', 0) + center_bonus + cat_bonus - info.get('sky', 0) * 0.8
        hero_candidates.append((score, idx, jpg_path, cy0, cy1, info['nx'], info['nz']))

print(f'Directly colored from April 2024 Street View: {len(direct_colors)} buildings', flush=True)

# Print tower colors to verify lime-green #1205 & sky-blue #2318!
for idx, (_, _, cat, hx) in direct_colors.items():
    if cat == 'tower':
        print(f'  TOWER #{idx}: {hx}', flush=True)

# Build 2 real photographic hero atlases (64 tiles each = 128 real Rimavská Sobota street fronts!)
hero_candidates.sort(reverse=True)
selected_heroes = hero_candidates[:128]
print(f'Packing top {len(selected_heroes)} ultra-clean unobstructed April 2024 facades into 2x 2048x2048 atlases...', flush=True)

atlas_map = {}  # idx -> [atlas_idx, col, row, nx, nz]
for a_idx in range(2):
    chunk = selected_heroes[a_idx * 64 : (a_idx + 1) * 64]
    atlas = Image.new('RGB', (2048, 2048), (195, 195, 195))
    for slot, (sc, idx, jpg_path, cy0, cy1, nx, nz) in enumerate(chunk):
        col = slot % 8
        row = slot // 8
        im = Image.open(jpg_path).convert('RGB')
        # Crop strictly to clean building wall (zero sky, zero road/watermark!)
        crop = im.crop((32, cy0, 368, cy1)).resize((256, 256), Image.Resampling.LANCZOS)
        # Subtle sunlit brightness & contrast polish to harmonize with 3D lighting
        crop = ImageEnhance.Brightness(crop).enhance(1.12)
        crop = ImageEnhance.Contrast(crop).enhance(1.06)
        crop = ImageEnhance.Color(crop).enhance(1.06)
        atlas.paste(crop, (col * 256, row * 256))
        atlas_map[idx] = [a_idx, col, row, nx, nz]
    out_atlas = os.path.join(BASE, f'public/textures/T_RS_SV_Atlas_{a_idx}.jpg')
    atlas.save(out_atlas, 'JPEG', quality=88)
    print(f'  Saved {out_atlas} ({os.path.getsize(out_atlas)//1024} KB, {len(chunk)} real facades)', flush=True)

# Spatial grid for fast neighborhood Street View color propagation to back-row / courtyard buildings!
color_grid = {}
for idx, (cx, cz, cat, hx) in direct_colors.items():
    k = (int(cx // 60), int(cz // 60))
    color_grid.setdefault(k, []).append((cx, cz, cat, hx))

def hex_jitter(hx, idx):
    r = int(hx[1:3], 16); g = int(hx[3:5], 16); b = int(hx[5:7], 16)
    d = ((idx * 37) % 15) - 7
    r = max(40, min(246, r + d))
    g = max(40, min(246, g + d))
    b = max(40, min(246, b + d))
    return f'#{r:02x}{g:02x}{b:02x}'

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
        # Propagate real neighborhood April 2024 Street View color from nearest same-category scanned neighbor within 110m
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
print(f'  Direct 2024-04 Street View colored buildings : {direct_used}', flush=True)
print(f'  Neighborhood SV-propagated buildings         : {propagated_used}', flush=True)
print(f'  Real 2024-04 Street View Hero Photo facades  : {atlas_used}', flush=True)
print(f'  Total buildings upgraded with Street View    : {direct_used + propagated_used} / {len(upgraded)}', flush=True)
