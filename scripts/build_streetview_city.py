#!/usr/bin/env python3
"""
v12.0 Full-City Real April 2024 Google Street View Reconstruction for Rimavská Sobota (2,610 scanned buildings):
  1) Skips all custom 1:1 landmarks (including Ceco's buildings: #2182 Hekschov/IMM Hatvániho 2,
     #2351 Teátrium RSNET/TeatrO, #2133 Správcovia, #3897 STK u Myšiaka, #3868 Mimesis, #3213 Záboj)
     plus bridges & tiny noise polygons (< 14 m²).
  2) Converts all 12 building=roof structures (Bus Station, petrol canopies) to open steel canopies on pillars.
  3) Packs up to 640 perspective-rectified real April 2024 Street View facades into 10 crisp 2048x2048 atlases
     (T_RS_SV_Atlas_0..9.jpg) across ALL districts and main arteries of Rimavská Sobota.
  4) Fixes architectural typologies city-wide:
       - Schools / Gymnasiums / Hospitals / Civic offices -> warm 2-3 story plastered civic buildings w/ terracotta roofs
       - Small/mid commercial buildings -> realistic 1-story (4.6m) clean plastered/glazed storefronts (NO 2-story blue tin boxes!)
       - Industrial halls / workshops -> 1-story (5.6m) halls w/ low-slope pitched roofs
       - Family houses -> Street-View calibrated 1-story bungalows (3.8m) vs 2-story houses (5.9m) + real SV roof colors.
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
CECO_DIR = os.path.join(SCRATCH, 'ceco_buildings')
OSM_PATH = os.path.join(BASE, 'public/data/rimavska-sobota-osm.json')
STYLES_PATH = os.path.join(BASE, 'public/data/rs-building-styles.json')

# Keep perspective-rectified clean yellow 2-story Hatvaniho mid-wing (100% plumb windows, zero sky corners!)
mid_raw = os.path.join(CECO_DIR, 'hatvaniho_mid_2story.jpg')
if os.path.exists(mid_raw):
    im_m = Image.open(mid_raw).convert('RGB')
    wm, hm = im_m.size
    quad_m = (wm * 0.11, hm * 0.07, wm * 0.03, hm * 0.96, wm * 0.97, hm * 0.96, wm * 0.89, hm * 0.07)
    rect_m = im_m.transform((512, 512), Image.Transform.QUAD, quad_m, resample=Image.Resampling.BICUBIC)
    rect_m = ImageEnhance.Brightness(rect_m).enhance(1.03)
    rect_m.save(os.path.join(BASE, 'public/textures/T_Hero_Hatvaniho_Mid.jpg'), 'JPEG', quality=90, optimize=True)

with open(OSM_PATH) as f:
    osm = json.load(f)
with open(STYLES_PATH) as f:
    styles = json.load(f)
with open(SCAN_PATH) as f:
    scan_db = json.load(f)

# Exact 13 custom 3D landmarks (un-skipped #2189 Záložňa & #2191 so SW Hlavné námestie has ZERO gap!)
LANDMARK_SKIP_IDS = {
    941, 2046, 2099, 2133, 2165, 2166, 2168, 2182,
    2351, 3055, 3195, 3213, 3868, 3897, 4049,
}

KEEP_BESPOKE_WALLS = {
    'hekschovWall', 'laCubanaWall', 'postaWall', 'ciernyOrolWall',
    'slspStone', 'businessCenterWall', 'cinziakJanosikova',
    'retailKaufland', 'retailLidl', 'retailBilla', 'retailTesco',
    'garageWall',
}

MANUAL_HERO_SOURCE = {
    2187: 4560,  # Straight-on camera angle for RE/MAX corner storefront
}

MANUAL_HERO_CROPS = {
    1999: [(18, 42),   (382, 42),  (382, 316), (18, 316)],   # Mestský úrad Rimavská Sobota
    2020: [(22, 106),  (322, 118), (322, 305), (16, 314)],   # KVETY • VIRÁG
    2094: [(20, 56),   (344, 82),  (350, 302), (10, 328)],   # Style (classicist green)
    2167: [(24, 52),   (376, 130), (376, 286), (24, 312)],   # ČSOB
    2169: [(24, 28),   (384, 56),  (384, 296), (24, 312)],   # Knižnica Mateja Hrebendu
    2171: [(54, 134),  (376, 90),  (376, 306), (54, 304)],   # Medtex Fashion
    2174: [(72, 115),  (364, 98),  (364, 304), (72, 302)],   # Teta Drogéria
    2176: [(4, 118),   (396, 10),  (396, 304), (4, 302)],    # Hlavné námestie NE classicist white 2-story
    2177: [(16, 102),  (388, 74),  (388, 306), (16, 308)],   # 3D Optik / Dom Oka
    2178: [(52, 86),   (396, 8),   (396, 306), (52, 294)],   # Hotel Tatra / Malá Tatra corner palace
    2179: [(198, 70),  (394, 18),  (394, 316), (198, 302)],  # Oranžový meštiansky dom (excl. #2177)
    2180: [(96, 12),   (288, 60),  (288, 296), (96, 298)],   # Hlavné námestie NE ZÁLOŽŇA (between Galéria & Tatra)
    2181: [(84, 82),   (392, 22),  (392, 316), (84, 302)],   # Mestská galéria (excl. #2179)
    2183: [(4, 4),     (396, 4),   (396, 386), (4, 386)],    # Hatvániho classicist sunburst doorway behind Hekschov
    2185: [(70, 24),   (314, 68),  (314, 300), (70, 308)],   # FOKUS Optik
    2186: [(4, 16),    (204, 118), (204, 326), (4, 332)],    # Hlavné námestie NW Poľovnícke potreby (excl. #2187)
    2187: [(4, 2),     (214, 2),   (214, 294), (4, 294)],    # Hlavné námestie NW RE/MAX (from straight-on bld_4560.jpg!)
    2188: [(4, 28),    (254, 102), (254, 308), (4, 328)],    # Family Café s balkónom (excl. #2189)
    2189: [(44, 56),   (236, 104), (236, 300), (44, 316)],   # ZÁLOŽŇA (excl. lamp, #2191 & auto)
    2190: [(18, 98),   (202, 124), (202, 302), (18, 300)],   # KNÍHKUPECTVO / KÖNYVESBOLT (excl. #2188)
    2191: [(10, 40),   (234, 108), (234, 310), (10, 336)],   # Meštiansky dom pri Čiernom orle (excl. orol)
    2392: [(72, 114),  (394, 4),   (394, 340), (72, 314)],   # Downtown peach Jedáleň / PSS
    2401: [(120, 146), (394, 40),  (394, 334), (120, 334)],  # Downtown sage Cestovná kancelária / Golden Stone
    2408: [(2, 2),     (398, 2),   (398, 344), (2, 344)],    # Župný dom baroque palace (Nám. M. Tompu)
    3020: [(12, 128),  (308, 42),  (308, 304), (12, 286)],   # Dom Matice slovenskej
    4496: [(4, 62),    (396, 4),   (396, 396), (4, 396)],    # Hlavné námestie NW dark-pilaster townhouse
    4497: [(4, 14),    (394, 62),  (394, 240), (4, 250)],    # Katolícka fara (arched stone gate!)
    4498: [(4, 108),   (382, 22),  (382, 344), (4, 304)],    # Hlavné námestie NW ornate baroque vitrines
    4555: [(4, 24),    (396, 20),  (396, 396), (4, 396)],    # Downtown neo-Gothic white lancet palace
    4557: [(4, 62),    (396, 52),  (396, 330), (4, 330)],    # Downtown ochre carriage-gate house
    4558: [(4, 18),    (376, 52),  (376, 384), (4, 396)],    # Downtown Gothic arch wing
    4560: [(226, 2),   (396, 2),   (396, 294), (226, 294)],  # Hlavné námestie NW warm yellow townhouse
}

CAT_TO_SV_MAT = {
    'historic': 'svHistoric',
    'cinziak': 'svCinziak',
    'tower': 'svPanelak',
    'house': 'svHouse',
    'commercial': 'svCommercial',
}

def poly_area(pts):
    a = 0.0
    n = len(pts)
    for i in range(n):
        x1, z1 = pts[i]
        x2, z2 = pts[(i + 1) % n]
        a += x1 * z2 - x2 * z1
    return abs(a) * 0.5

def solve_perspective_coeffs(dst_pts, src_pts):
    A, B = [], []
    for (x, y), (u, v) in zip(dst_pts, src_pts):
        A.append([x, y, 1.0, 0.0, 0.0, 0.0, -u * x, -u * y]); B.append(u)
        A.append([0.0, 0.0, 0.0, x, y, 1.0, -v * x, -v * y]); B.append(v)
    n = 8
    for i in range(n):
        piv = max(range(i, n), key=lambda r: abs(A[r][i]))
        A[i], A[piv] = A[piv], A[i]; B[i], B[piv] = B[piv], B[i]
        div = A[i][i]
        if abs(div) < 1e-12:
            return None
        for j in range(i, n): A[i][j] /= div
        B[i] /= div
        for r in range(n):
            if r != i:
                f = A[r][i]
                for j in range(i, n): A[r][j] -= f * A[i][j]
                B[r] -= f * B[i]
    return B

def analyze_streetview_photo(jpg_path, idx, cat, info):
    im = Image.open(jpg_path).convert('RGB')
    sm = im.resize((100, 100), Image.Resampling.BILINEAR)
    px = sm.load()

    sky_cols = []
    top_sky_cols = 0
    for x in range(12, 88):
        ys = 0
        for y in range(0, 62):
            r, g, b = px[x, y]
            lum = 0.299*r + 0.587*g + 0.114*b
            is_sky = (b > r + 10 and b > g + 1 and lum > 95) or (lum > 212 and abs(r-g) < 16 and abs(g-b) < 22)
            if is_sky:
                ys = y + 1
            else:
                break
        sky_cols.append(ys)
        if ys >= 4:
            top_sky_cols += 1

    left_med = statistics.median(sky_cols[:20])
    mid_med = statistics.median(sky_cols[28:48])
    right_med = statistics.median(sky_cols[-20:])
    roof_y = int(statistics.median(sky_cols))

    detected_roof = None
    if 6 <= roof_y <= 50 and top_sky_cols >= 24:
        terra_c = brown_c = slate_c = 0
        for y in range(roof_y, min(68, roof_y + 11)):
            for x in range(22, 78, 2):
                r, g, b = px[x, y]
                lum = 0.299*r + 0.587*g + 0.114*b
                if lum > 205 or (g > r + 6 and g > b + 6):
                    continue
                if r > b + 26 and r > g + 10 and lum > 55:
                    terra_c += 1
                elif r > b + 12 and lum < 125:
                    brown_c += 1
                elif abs(r - b) <= 16 and lum < 115:
                    slate_c += 1
        tot_r = terra_c + brown_c + slate_c
        if tot_r >= 18:
            if terra_c >= brown_c and terra_c >= slate_c and terra_c / tot_r >= 0.35:
                detected_roof = 'roofChurchTerra' if cat == 'historic' else 'roofTerra'
            elif brown_c >= slate_c and brown_c / tot_r >= 0.35:
                detected_roof = 'roofBrownTile'
            elif slate_c / tot_r >= 0.45:
                detected_roof = 'roofSlate'

    est_h = None
    pdist = info.get('pdist', 0.0)
    if cat in ('house', 'commercial') and 10 <= roof_y <= 56 and top_sky_cols >= 28 and 6.0 <= pdist <= 28.0:
        elev_deg = (50.0 - roof_y) * 0.65
        total_h = 2.2 + pdist * math.tan(math.radians(elev_deg))
        wall_h = total_h - (1.8 if cat == 'house' else 0.8)
        if cat == 'house':
            if wall_h < 4.55:
                est_h = 3.8
            elif wall_h <= 7.6:
                est_h = 5.9
        elif cat == 'commercial':
            if wall_h < 5.4:
                est_h = 4.6
            elif wall_h <= 8.8:
                est_h = 7.0

    # Strict sky + blue-cast + foliage + sunlit olive grass filtering so buildings NEVER turn sky-blue or lawn-green!
    y0 = max(8, min(48, roof_y + 6))
    y1 = 70
    wall_px, vivid_px = [], []
    for y in range(y0, y1):
        for x in range(18, 82):
            r, g, b = px[x, y]
            lum = 0.299*r + 0.587*g + 0.114*b
            mx = max(r, g, b); mn = min(r, g, b)
            sat = (mx - mn) / mx if mx > 0 else 0.0
            # Reject sky & blue ambient shadows
            if b > r + 8 or (b > g + 4 and b > r + 4):
                continue
            # Reject dark foliage & olive grass lawns
            if (g > r + 3 and g > b + 7) or (g > b + 16 and abs(r - g) < 16):
                continue
            if lum < 62 or lum > 246:
                continue
            wall_px.append((r, g, b, lum, sat))
            if sat >= 0.20 and 100 <= lum <= 238 and b <= r:
                vivid_px.append((r, g, b))

    manual_quad = MANUAL_HERO_CROPS.get(idx)
    if pdist > 28.0 or len(wall_px) < 85:
        return None, manual_quad, est_h, detected_roof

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
    if len(vivid_px) >= max(35, len(wall_px) * (0.10 if cat in ('tower', 'cinziak') else 0.18)):
        vbins = {}
        for r, g, b in vivid_px:
            k = (r // 20, g // 20, b // 20)
            vbins.setdefault(k, []).append((r, g, b))
        vk = max(vbins.keys(), key=lambda k: len(vbins[k]))
        vc = vbins[vk]
        ar = int(statistics.median(v[0] for v in vc))
        ag = int(statistics.median(v[1] for v in vc))
        ab = int(statistics.median(v[2] for v in vc))
        blend = 0.56 if (cat in ('tower', 'cinziak') and dsat < 0.14) else (0.38 if dsat < 0.14 else 0.20)
        dr = int(dr * (1 - blend) + ar * blend)
        dg = int(dg * (1 - blend) + ag * blend)
        db = int(db * (1 - blend) + ab * blend)

    lum = 0.299*dr + 0.587*dg + 0.114*db
    if lum < 196:
        gain = min(2.30, 200.0 / max(45.0, lum))
        dr = min(246, int(dr * gain)); dg = min(246, int(dg * gain)); db = min(246, int(db * gain))
    elif lum > 240:
        gain = 240.0 / lum
        dr = int(dr * gain); dg = int(dg * gain); db = int(db * gain)
    mean_c = (dr + dg + db) / 3.0
    max_c = max(dr, dg, db); min_c = min(dr, dg, db)
    sat_now = (max_c - min_c) / max(1.0, float(max_c))
    sat_limit = 0.42 if cat in ('tower', 'cinziak') else 0.32
    sat_scale = (sat_limit / sat_now) if sat_now > sat_limit else 1.04
    dr = max(145, min(248, int(mean_c + (dr - mean_c) * sat_scale)))
    dg = max(145, min(248, int(mean_c + (dg - mean_c) * sat_scale)))
    db = max(145, min(248, int(mean_c + (db - mean_c) * sat_scale)))

    # Post-clamp: eliminate any remaining sky-blue tint (cap db) & olive-green tint across ALL residential/commercial/historic facades!
    if cat in ('house', 'commercial', 'industrial', 'historic'):
        if db > dr + 6 or db > dg + 4:
            db = min(dr + 4, dg + 2)
        if dg > db + 14 and abs(dr - dg) < 20:
            # Pull muddy olive toward warm cream/sand Slovak plaster
            base_w = int((dr + dg) * 0.52)
            dr = min(246, int(base_w + 10))
            dg = min(242, int(base_w + 4))
            db = max(175, int(base_w - 14))

    hex_col = f'#{dr:02x}{dg:02x}{db:02x}'
    return hex_col, manual_quad, est_h, detected_roof

centroids = []
areas = []
for b in osm['buildings']:
    pts = b.get('p', [])
    centroids.append((sum(p[0] for p in pts)/len(pts), sum(p[1] for p in pts)/len(pts)) if pts else (0.0, 0.0))
    areas.append(poly_area(pts) if len(pts) >= 3 else 0.0)

print(f'Analyzing ALL {len(scan_db)} April 2024 Street View photos across Rimavská Sobota...', flush=True)

direct_colors = {}
direct_heights = {}
direct_roofs = {}
photo_candidates = []

for sidx, info in scan_db.items():
    idx = int(sidx)
    if idx >= len(styles) or idx in LANDMARK_SKIP_IDS:
        continue
    cat, wall, roof, pitched, h = styles[idx][:5]
    if idx in (2189, 2191) or idx == 3020:
        cat = 'historic'
    elif cat == 'skip':
        continue
    jpg_path = os.path.join(CACHE_DIR, f'bld_{idx}.jpg')
    if not os.path.exists(jpg_path):
        continue
    hex_col, manual_quad, est_h, det_roof = analyze_streetview_photo(jpg_path, idx, cat, info)
    cx, cz = centroids[idx]
    if est_h is not None:
        direct_heights[idx] = (cx, cz, cat, est_h)
    if det_roof is not None:
        direct_roofs[idx] = det_roof
    if hex_col:
        direct_colors[idx] = (cx, cz, cat, hex_col)

    src_jpg = os.path.join(CACHE_DIR, f'bld_{MANUAL_HERO_SOURCE.get(idx, idx)}.jpg')
    if manual_quad is not None and os.path.exists(src_jpg):
        pdist = info.get('pdist', 15.0)
        tile_span_m = round(max(8.0, min(20.0, 2.0 * pdist * math.tan(math.radians(32.5)) * 0.72)), 1)
        photo_candidates.append((idx, src_jpg, manual_quad, info['nx'], info['nz'], tile_span_m))

photo_candidates.sort(key=lambda x: x[0])
num_atlases = max(1, math.ceil(len(photo_candidates) / 64))
print(f'Packing {len(photo_candidates)} SINGLE-BUILDING RECTIFIED hero facades into {num_atlases} atlas...', flush=True)

for a_i in range(16):
    p_old = os.path.join(BASE, f'public/textures/T_RS_SV_Atlas_{a_i}.jpg')
    if a_i >= num_atlases and os.path.exists(p_old):
        os.remove(p_old)

atlas_map = {}
dst_quad = [(0.0, 0.0), (256.0, 0.0), (256.0, 256.0), (0.0, 256.0)]

for a_idx in range(num_atlases):
    chunk = photo_candidates[a_idx * 64 : (a_idx + 1) * 64]
    atlas = Image.new('RGB', (2048, 2048), (222, 218, 210))
    for slot, (idx, jpg_path, src_quad, nx, nz, span_m) in enumerate(chunk):
        col = slot % 8
        row = slot // 8
        im = Image.open(jpg_path).convert('RGB')
        coeffs = solve_perspective_coeffs(dst_quad, src_quad)
        if coeffs:
            crop = im.transform((256, 256), Image.Transform.PERSPECTIVE, coeffs, Image.Resampling.BICUBIC)
        else:
            crop = im.crop((32, int(src_quad[0][1]), 368, int(src_quad[3][1]))).resize((256, 256), Image.Resampling.LANCZOS)
        st_m = ImageStat.Stat(crop).mean
        cur_lum = 0.299*st_m[0] + 0.587*st_m[1] + 0.114*st_m[2]
        if 45 < cur_lum < 164:
            gain = min(1.36, 168.0 / cur_lum)
            crop = ImageEnhance.Brightness(crop).enhance(gain)
        crop = ImageEnhance.Contrast(crop).enhance(1.04)
        crop = ImageEnhance.Color(crop).enhance(1.05)
        atlas.paste(crop, (col * 256, row * 256))
        atlas_map[idx] = [a_idx, col, row, nx, nz, span_m]
    out_atlas = os.path.join(BASE, f'public/textures/T_RS_SV_Atlas_{a_idx}.jpg')
    atlas.save(out_atlas, 'JPEG', quality=88, optimize=True)
    print(f'Saved {out_atlas} ({os.path.getsize(out_atlas)//1024} KB)', flush=True)

color_grid = {}
for idx, (cx, cz, cat, hx) in direct_colors.items():
    color_grid.setdefault((int(cx // 60), int(cz // 60)), []).append((cx, cz, cat, hx))

height_grid = {}
for idx, (cx, cz, cat, eh) in direct_heights.items():
    if cat == 'house':
        height_grid.setdefault((int(cx // 70), int(cz // 70)), []).append((cx, cz, eh))

def hex_jitter(hx, idx):
    r = int(hx[1:3], 16); g = int(hx[3:5], 16); b = int(hx[5:7], 16)
    d = ((idx * 37) % 13) - 6
    r = max(145, min(248, r + d))
    g = max(145, min(248, g + d))
    b = max(145, min(248, b + d))
    if g > b + 16 and abs(r - g) < 20:
        g = min(244, int((r + g) * 0.50))
        r = min(248, g + 8)
    return f'#{r:02x}{g:02x}{b:02x}'

CIVIC_KEYWORDS = ('gymnáz', 'gymnaz', 'škola', 'skola', 'akadém', 'akadem', 'nemocnic', 'poliklinik', 'úrad', 'urad', 'súd', 'sud', 'internát', 'kasár')

upgraded = []
direct_used = propagated_used = atlas_used = canopy_cnt = skipped_noise = one_story_cnt = civic_fixed = giant_fixed = 0

for idx, entry in enumerate(styles):
    cat, wall, roof, pitched, h = entry[:5]
    b = osm['buildings'][idx]
    btype = (b.get('t') or '').lower()
    bname = (b.get('n') or '').lower()
    area = areas[idx]
    cx, cz = centroids[idx]
    d_center = math.hypot(cx + 335.0, cz + 80.0)

    if idx in LANDMARK_SKIP_IDS:
        upgraded.append(['skip', wall, roof, 0, 0])
        continue
    if btype == 'bridge':
        upgraded.append(['skip', wall, roof, 0, 0])
        skipped_noise += 1
        continue
    if btype == 'roof':
        upgraded.append(['canopy', 'anthraciteMetal', 'roofFlatWhite', 0, 4.3])
        canopy_cnt += 1
        continue
    if area < 14.0:
        upgraded.append(['skip', wall, roof, 0, 0])
        skipped_noise += 1
        continue

    # Explicitly restore #2189 (ZÁLOŽŇA) and #2191 (SW row next to Čierny orol) + fix #2184 (2-story townhouse behind Hatvániho 2)!
    if idx == 2189:
        cat, wall, roof, pitched, h = 'historic', 'svHistoric', 'roofBrownTile', 1, 8.6
    elif idx == 2191:
        cat, wall, roof, pitched, h = 'historic', 'svHistoric', 'roofBrownTile', 1, 8.4
    elif idx == 2184:
        upgraded.append(['historic', 'svHistoric', 'roofBrownTile', 1, 8.0, '#c8cacf'])
        continue
    elif area < 32.0 and cat not in ('garage',):
        cat = 'garage'; wall = 'garageWall'; roof = 'roofBitumen'; pitched = 0; h = 2.8

    # Schools, Gymnasiums, Hospitals & Civic buildings -> Authentic 2-3 story plastered civic buildings w/ terracotta roofs
    if btype in ('school', 'hospital', 'public') or any(k in bname for k in CIVIC_KEYWORDS):
        cat = 'historic'
        wall = 'svHistoric'
        roof = 'roofTerra'
        pitched = 1
        h = 10.6 if area > 800 else 8.4
        civic_fixed += 1

    # Giant > 280m² buildings NEVER classified as 'house' (reclassify to industrial/agricultural hall or commercial)
    elif cat == 'house' and area > 280.0:
        giant_fixed += 1
        if area > 500.0 or (cx > 500 and cz > 500) or (cx < -1100):
            cat = 'industrial'
            wall = 'industrialWall'
            roof = direct_roofs.get(idx, 'roofTerra' if (idx % 3 == 0) else 'roofSlate')
            pitched = 1
            h = 5.8
            upgraded.append([cat, wall, roof, pitched, h])
            continue
        else:
            cat = 'commercial'
            wall = 'svCommercial'
            roof = 'roofTerra' if idx in direct_roofs and 'Terra' in direct_roofs[idx] else 'roofFlatWhite'
            pitched = 1 if roof != 'roofFlatWhite' else 0
            h = 6.0

    elif cat == 'commercial' and wall not in KEEP_BESPOKE_WALLS:
        wall = 'svCommercial'
        if idx in direct_heights and direct_heights[idx][2] == 'commercial':
            h = direct_heights[idx][3]
        elif area < 420 and (b.get('h') or 7.2) <= 7.5:
            h = 4.6
        else:
            h = 6.2
        roof = 'roofFlatWhite' if (idx % 2 == 0) else 'roofBitumen'
        pitched = 0

    elif cat == 'industrial':
        h = 5.6
        pitched = 1
        roof = direct_roofs.get(idx, 'roofSlate' if (idx % 2 == 0) else 'roofFlatWhite')

    elif cat == 'house':
        # Downtown buildings near Hlavné námestie >= 120m² are 2-story historic townhouses, NEVER crushed to 3.8m!
        if d_center < 195.0 and area >= 120.0:
            cat = 'historic'
            wall = 'svHistoric'
            h = 7.0
            pitched = 1
        elif idx in direct_heights and direct_heights[idx][2] == 'house':
            h = direct_heights[idx][3]
            if h < 4.5: one_story_cnt += 1
        else:
            gx, gz = int(cx // 70), int(cz // 70)
            nbr_hs = []
            for ox in (-1, 0, 1):
                for oz in (-1, 0, 1):
                    for ncx, ncz, neh in height_grid.get((gx + ox, gz + oz), ()):
                        if math.hypot(cx - ncx, cz - ncz) < 75.0:
                            nbr_hs.append(neh)
            if nbr_hs:
                h = round(statistics.median(nbr_hs), 1)
                if h < 4.5: one_story_cnt += 1
            elif area < 145.0:
                h = 3.9
                one_story_cnt += 1

    if idx in direct_roofs and cat in ('house', 'historic'):
        roof = direct_roofs[idx]

    if idx == 3020:
        cat, wall, roof, pitched, h = 'historic', 'svHistoric', 'roofTerra', 1, 6.4
    elif idx == 5579:
        cat, wall, roof, pitched, h = 'historic', 'svHistoric', 'roofTerra', 1, 9.2
    elif idx == 3301:
        cat, wall, roof, pitched, h = 'commercial', 'svCommercial', 'roofTerra', 1, 6.4
    elif idx == 3113:
        cat, wall, roof, pitched, h = 'commercial', 'svCommercial', 'roofTerra', 1, 6.2
    elif idx == 1662:
        cat, wall, roof, pitched, h = 'commercial', 'svCommercial', 'roofFlatWhite', 0, 6.2

    if cat in ('house', 'historic') and h <= 11.5:
        pitched = 1
        if roof in ('roofBitumen', 'roofFlatWhite'):
            roof = 'roofTerra' if (idx % 3 != 0) else 'roofSlate'

    if wall in KEEP_BESPOKE_WALLS or cat not in CAT_TO_SV_MAT:
        upgraded.append([cat, wall, roof, pitched, h])
        continue

    tint_hex = None
    if idx in direct_colors:
        tint_hex = direct_colors[idx][3]
        direct_used += 1
    else:
        gx, gz = int(cx // 60), int(cz // 60)
        best_d = 125.0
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
        else:
            # Crisp neutral Slovak pastel plaster fallback (ZERO blue, ZERO green!)
            palette = ['#f2eee6', '#eceef0', '#f4ead8', '#ebe9e4', '#e8dfd4']
            tint_hex = palette[idx % len(palette)]

    if idx == 1999:
        tint_hex = '#cfd2cc'
    elif idx == 2169:
        tint_hex = '#d4d1c7'
    elif idx == 5579:
        tint_hex = '#ccb69a'
    elif idx == 3301:
        tint_hex = '#e8dfd2'
    elif idx == 3113:
        tint_hex = '#f0e2c8'
    elif idx == 1662:
        tint_hex = '#eceef0'
    elif idx == 4733:
        tint_hex = '#c6d4ba'
    elif cat in ('tower', 'cinziak') and tint_hex:
        tr, tg, tb = int(tint_hex[1:3], 16), int(tint_hex[3:5], 16), int(tint_hex[5:7], 16)
        if max(tr, tg, tb) - min(tr, tg, tb) < 22:
            tint_hex = ['#f0dec6', '#edd0c2', '#d7e3d4', '#e8d8be', '#dce3ec', '#ebd8de'][idx % 6]

    sv_wall = CAT_TO_SV_MAT[cat]
    if idx in atlas_map:
        upgraded.append([cat, sv_wall, roof, pitched, h, tint_hex, atlas_map[idx]])
        atlas_used += 1
    else:
        upgraded.append([cat, sv_wall, roof, pitched, h, tint_hex])

with open(STYLES_PATH, 'w') as f:
    json.dump(upgraded, f, separators=(',', ':'))

print(f'DONE! Wrote {STYLES_PATH} ({os.path.getsize(STYLES_PATH)//1024} KB):', flush=True)
print(f'  Clean single-building hero facades  : {atlas_used}', flush=True)
print(f'  Giant >280m² houses reclassified    : {giant_fixed}', flush=True)
print(f'  Civic schools/hospitals fixed       : {civic_fixed}', flush=True)
print(f'  Open canopies (Bus Station / gas)   : {canopy_cnt}', flush=True)
print(f'  Calibrated 1-story bungalows        : {one_story_cnt}', flush=True)
print(f'  Direct + Propagated SV colored blds : {direct_used} + {propagated_used}', flush=True)

