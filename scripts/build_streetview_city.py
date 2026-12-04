#!/usr/bin/env python3
"""
v11.0 Full-City Real April 2024 Google Street View Reconstruction for Rimavská Sobota:
  1) Eliminates misplaced/fake OSM structures:
       - Skips building=bridge (#3209) & tiny noise footprints (< 14 m², e.g. #2157 10m² 16m needle!)
       - Converts all 12 building=roof open structures (Autobusová stanica #3114/#3115, petrol canopies, Moby Dick)
         into 'canopy' (open steel roof on pillars, zero solid walls blocking cars/buses!)
       - Clamps small sheds/kiosks (14..32 m²) to 2.7m utility height
  2) Measures TRUE 1-story vs 2-story height AND TRUE roof color (terracotta / brown / slate)
     directly from each building's April 2024 Google Street View photo + distance!
  3) Perspective-rectifies up to 384 verified straight April 2024 Street View facades (6 x 2048x2048 atlases),
     prioritizing ALL Hlavné námestie & central Rimavská Sobota streets, cropping strictly above Google watermarks,
     and rejecting tilted paneláky/sky wedges while preserving ornate baroque arches & dormers!
  4) Applies sunlit daylight Slovak plaster RGB tinting across 3,000+ buildings.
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

# Verified razor-straight iconic Hlavné námestie buildings from visual Street View inspection (sv_hlavne_sheet.jpg)
HERO_HLAVNE_WHITELIST = {
    1999, 2176, 2177, 2178, 2179, 2180, 2181, 2185, 2186, 2187,
    2094, 2188, 2190, 2020, 2167, 2171, 2172, 2174, 2183, 4496,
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
    A = []
    B = []
    for (x, y), (u, v) in zip(dst_pts, src_pts):
        A.append([x, y, 1.0, 0.0, 0.0, 0.0, -u * x, -u * y])
        B.append(u)
        A.append([0.0, 0.0, 0.0, x, y, 1.0, -v * x, -v * y])
        B.append(v)
    n = 8
    for i in range(n):
        piv = max(range(i, n), key=lambda r: abs(A[r][i]))
        A[i], A[piv] = A[piv], A[i]
        B[i], B[piv] = B[piv], B[i]
        div = A[i][i]
        if abs(div) < 1e-12:
            return None
        for j in range(i, n):
            A[i][j] /= div
        B[i] /= div
        for r in range(n):
            if r == i:
                continue
            f = A[r][i]
            for j in range(i, n):
                A[r][j] -= f * A[i][j]
            B[r] -= f * B[i]
    return B

def analyze_streetview_photo(jpg_path, idx, cat, info):
    """
    Returns (hex_wall_color, rect_quad_or_None, est_height_or_None, detected_roof_or_None)
    from real April 2024 Google Street View photo.
    """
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
            is_sky = (b > r + 12 and b > g + 2 and lum > 100) or (lum > 215 and abs(r-g) < 16 and abs(g-b) < 22)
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
    max_sky = max(sky_cols)
    min_sky = min(sky_cols)
    v_notch = max_sky - min_sky
    slope = abs(right_med - left_med) / 56.0
    nonlinearity = abs(mid_med - 0.5 * (left_med + right_med))

    # 1) Measure real roof material color directly from the roofline band (roof_y .. roof_y+10)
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

    # 2) Estimate true building story height (1-story bungalow 3.8m vs 2-story house 6.0m!) from roof_y & pdist
    est_h = None
    pdist = info.get('pdist', 0.0)
    if cat == 'house' and 10 <= roof_y <= 56 and top_sky_cols >= 28 and 6.0 <= pdist <= 28.0:
        # Street View camera sits ~2.2m high, vertical FOV ~65 deg => each 1% of image height is ~0.65 deg
        elev_deg = (50.0 - roof_y) * 0.65
        total_h = 2.2 + pdist * math.tan(math.radians(elev_deg))
        # Roof ridge is ~1.8m above eaves wall top on a Slovak pitched house
        wall_h = total_h - 1.8
        if wall_h < 4.55:
            est_h = 3.8   # Genuine 1-story Slovak family house / bungalow!
        elif wall_h <= 7.6:
            est_h = 5.9   # Genuine 2-story Slovak family house!

    # 3) Extract sunlit plaster RGB
    y0 = max(6, min(48, roof_y + 5))
    y1 = 74
    wall_px = []
    vivid_px = []
    green_tree_cnt = 0
    total_cnt = 0
    for y in range(y0, y1):
        for x in range(14, 86):
            total_cnt += 1
            r, g, b = px[x, y]
            lum = 0.299*r + 0.587*g + 0.114*b
            mx = max(r, g, b); mn = min(r, g, b)
            sat = (mx - mn) / mx if mx > 0 else 0.0
            if b > r + 20 and lum > 145:
                continue
            is_dark_tree = (g > r + 5 and g > b + 6 and lum < 155)
            is_olive_tree = (g > r + 8 and g > b + 22 and lum < 168 and b < 110)
            if is_dark_tree or is_olive_tree:
                green_tree_cnt += 1
                continue
            if lum < 55 or lum > 246:
                continue
            wall_px.append((r, g, b, lum, sat))
            if sat >= 0.20 and 95 <= lum <= 238:
                vivid_px.append((r, g, b))

    if len(wall_px) < 50:
        return None, None, est_h, detected_roof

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
    if lum < 194:
        gain = min(2.35, 198.0 / max(42.0, lum))
        dr = min(246, int(dr * gain)); dg = min(246, int(dg * gain)); db = min(246, int(db * gain))
    elif lum > 240:
        gain = 240.0 / lum
        dr = int(dr * gain); dg = int(dg * gain); db = int(db * gain)
    mean_c = (dr + dg + db) / 3.0
    max_c = max(dr, dg, db); min_c = min(dr, dg, db)
    sat_now = (max_c - min_c) / max(1.0, float(max_c))
    sat_scale = (0.34 / sat_now) if sat_now > 0.34 else 1.05
    dr = max(130, min(248, int(mean_c + (dr - mean_c) * sat_scale)))
    dg = max(130, min(248, int(mean_c + (dg - mean_c) * sat_scale)))
    db = max(130, min(248, int(mean_c + (db - mean_c) * sat_scale)))
    if dg > dr + 6 and dg > db + 14:
        dg = int(0.55 * dg + 0.45 * max(dr, db))
    hex_col = f'#{dr:02x}{dg:02x}{db:02x}'

    tree_frac = green_tree_cnt / max(1, total_cnt)
    top_mean = ImageStat.Stat(im.crop((40, 0, 360, 72))).mean
    top_lum = 0.299*top_mean[0] + 0.587*top_mean[1] + 0.114*top_mean[2]
    is_indoor = (top_sky_cols == 0 and top_lum < 125 and cat in ('commercial', 'historic'))
    is_hero = (idx in HERO_HLAVNE_WHITELIST)

    # 4) Decide if photo qualifies for crisp rectified real Street View facade atlas!
    if not is_hero:
        if (
            is_indoor
            or top_sky_cols < 20
            or tree_frac > 0.16
            or slope > 0.16
            or nonlinearity > 7.0
            or v_notch > 30
            or max_sky > 48
        ):
            return hex_col, None, est_h, detected_roof

    # Compute exact perspective-rectification quad strictly BELOW sky & ABOVE bottom Google watermark (y <= 304)!
    xL, xR = 26.0 if is_hero else 34.0, 374.0 if is_hero else 366.0
    yTL = max(16.0, min(182.0, left_med * 4.0 + (8.0 if is_hero else 12.0)))
    yTR = max(16.0, min(182.0, right_med * 4.0 + (8.0 if is_hero else 12.0)))
    if is_hero and top_sky_cols < 12:
        # Full-frame straight hero facade like #1999 Mestský úrad or #2183 Hatvaniho
        yTL, yTR = 18.0, 18.0
    else:
        yMid = mid_med * 4.0 + 8.0
        if yMid > 0.5 * (yTL + yTR):
            shift = yMid - 0.5 * (yTL + yTR)
            yTL += shift
            yTR += shift
    base_bot = 304.0
    dTop = (yTR - yTL)
    yBL = min(306.0, max(yTL + 108.0, base_bot + dTop * 0.28))
    yBR = min(306.0, max(yTR + 108.0, base_bot - dTop * 0.28))
    if (yBL - yTL) < 105.0 or (yBR - yTR) < 105.0:
        return hex_col, None, est_h, detected_roof

    quad = [(xL, yTL), (xR, yTR), (xR, yBR), (xL, yBL)]

    # Gentle anti-tilt guard (blocks 20-30 deg skewed walls while keeping curved baroque arches & dormers!)
    if not is_hero:
        coeffs = solve_perspective_coeffs([(0.0, 0.0), (96.0, 0.0), (96.0, 72.0), (0.0, 72.0)], quad)
        if coeffs:
            test_crop = im.transform((96, 72), Image.Transform.PERSPECTIVE, coeffs, Image.Resampling.BILINEAR).convert('L')
            tpx = test_crop.load()
            straight_cnt = tilted_cnt = tot_cnt = 0
            for yy in range(4, 68):
                for xx in range(4, 92):
                    gx = (tpx[xx+1, yy-1] + 2*tpx[xx+1, yy] + tpx[xx+1, yy+1]) - (tpx[xx-1, yy-1] + 2*tpx[xx-1, yy] + tpx[xx-1, yy+1])
                    gy = (tpx[xx-1, yy+1] + 2*tpx[xx, yy+1] + tpx[xx+1, yy+1]) - (tpx[xx-1, yy-1] + 2*tpx[xx, yy-1] + tpx[xx+1, yy-1])
                    if gx*gx + gy*gy > 5000:
                        ang = abs(math.degrees(math.atan2(gy, gx))) % 90.0
                        dev = min(ang, 90.0 - ang)
                        tot_cnt += 1
                        if dev <= 6.0:
                            straight_cnt += 1
                        elif 10.0 <= dev <= 30.0:
                            tilted_cnt += 1
            if tot_cnt < 25 or ((tilted_cnt / tot_cnt) > 0.44 and (straight_cnt / tot_cnt) < 0.28):
                return hex_col, None, est_h, detected_roof

    return hex_col, quad, est_h, detected_roof

centroids = []
areas = []
for b in osm['buildings']:
    pts = b.get('p', [])
    centroids.append((sum(p[0] for p in pts)/len(pts), sum(p[1] for p in pts)/len(pts)) if pts else (0.0, 0.0))
    areas.append(poly_area(pts) if len(pts) >= 3 else 0.0)

print(f'Analyzing all {len(scan_db)} April 2024 Street View photos (colors + heights + roofs + rectified facades)...', flush=True)

direct_colors = {}
direct_heights = {}
direct_roofs = {}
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
    hex_col, quad, est_h, det_roof = analyze_streetview_photo(jpg_path, idx, cat, info)
    cx, cz = centroids[idx]
    if est_h is not None:
        direct_heights[idx] = (cx, cz, est_h)
    if det_roof is not None:
        direct_roofs[idx] = det_roof
    if not hex_col:
        continue
    direct_colors[idx] = (cx, cz, cat, hex_col)

    is_hero = (idx in HERO_HLAVNE_WHITELIST)
    if (
        quad is not None
        and wall not in KEEP_BESPOKE_WALLS
        and (is_hero or (cat in ('historic', 'commercial', 'house') and h <= 11.5 and info.get('perp', 0) >= 0.78 and 5.5 <= info.get('pdist', 0) <= 40.0))
    ):
        d_center = math.hypot(cx + 335.0, cz + 80.0)
        hero_bonus = 10.0 if is_hero else 0.0
        ring_bonus = 2.4 if d_center < 150.0 else (1.1 if d_center < 480.0 else 0.0)
        cat_bonus = {'historic': 1.6, 'commercial': 1.2, 'house': 0.5}.get(cat, 0.2)
        prox_bonus = max(0.0, 1.0 - d_center / 1450.0) * 0.85
        score = hero_bonus + ring_bonus + cat_bonus + prox_bonus + info.get('perp', 0) * 0.6 - info.get('green', 0) * 1.8
        pdist = info.get('pdist', 15.0)
        tile_span_m = round(max(7.5, min(22.0, 2.0 * pdist * math.tan(math.radians(32.5)) * 0.82)), 1)
        photo_candidates.append((score, idx, jpg_path, quad, info['nx'], info['nz'], tile_span_m, cat))

photo_candidates.sort(reverse=True)
MAX_ATLASES = 6
selected = photo_candidates[: MAX_ATLASES * 64]
num_atlases = MAX_ATLASES
print(f'Packing {len(selected)} REAL April 2024 Street View facades into {num_atlases} atlases...', flush=True)

atlas_map = {}
cat_packed = {}
total_kb = 0
dst_quad = [(0.0, 0.0), (256.0, 0.0), (256.0, 256.0), (0.0, 256.0)]

for a_idx in range(num_atlases):
    chunk = selected[a_idx * 64 : (a_idx + 1) * 64]
    atlas = Image.new('RGB', (2048, 2048), (200, 200, 200))
    for slot, (sc, idx, jpg_path, src_quad, nx, nz, span_m, cat) in enumerate(chunk):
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
        if 45 < cur_lum < 156:
            gain = min(1.34, 160.0 / cur_lum)
            crop = ImageEnhance.Brightness(crop).enhance(gain)
        crop = ImageEnhance.Contrast(crop).enhance(1.04)
        crop = ImageEnhance.Color(crop).enhance(1.06)
        atlas.paste(crop, (col * 256, row * 256))
        atlas_map[idx] = [a_idx, col, row, nx, nz, span_m]
        cat_packed[cat] = cat_packed.get(cat, 0) + 1
    out_atlas = os.path.join(BASE, f'public/textures/T_RS_SV_Atlas_{a_idx}.jpg')
    atlas.save(out_atlas, 'JPEG', quality=84, optimize=True)
    total_kb += os.path.getsize(out_atlas) // 1024

print(f'Saved {num_atlases} rectified atlases ({total_kb/1024:.2f} MB). Packed: {cat_packed}', flush=True)
print(f'Hero Hlavne namestie packed: {len([i for i in HERO_HLAVNE_WHITELIST if i in atlas_map])}/{len(HERO_HLAVNE_WHITELIST)}', flush=True)

# Neighborhood grids for color & 1-story house height propagation
color_grid = {}
for idx, (cx, cz, cat, hx) in direct_colors.items():
    color_grid.setdefault((int(cx // 60), int(cz // 60)), []).append((cx, cz, cat, hx))

height_grid = {}
for idx, (cx, cz, eh) in direct_heights.items():
    height_grid.setdefault((int(cx // 70), int(cz // 70)), []).append((cx, cz, eh))

def hex_jitter(hx, idx):
    r = int(hx[1:3], 16); g = int(hx[3:5], 16); b = int(hx[5:7], 16)
    d = ((idx * 37) % 15) - 7
    return f'#{max(120,min(248,r+d)):02x}{max(120,min(248,g+d)):02x}{max(120,min(248,b+d)):02x}'

upgraded = []
direct_used = propagated_used = atlas_used = canopy_cnt = skipped_noise = one_story_cnt = roof_matched = 0

for idx, entry in enumerate(styles):
    cat, wall, roof, pitched, h = entry[:5]
    b = osm['buildings'][idx]
    btype = (b.get('t') or '').lower()
    area = areas[idx]

    # 1. ELIMINATE MISPLACED / NON-BUILDING OSM OBJECTS ("budovy kde nemaju byt")!
    if cat == 'skip':
        upgraded.append([cat, wall, roof, pitched, h])
        continue
    if btype == 'bridge':
        upgraded.append(['skip', wall, roof, 0, 0])
        skipped_noise += 1
        continue
    if btype == 'roof':
        # Open steel canopy on pillars (Autobusová stanica #3114/#3115, petrol stations, Moby Dick!)
        upgraded.append(['canopy', 'anthraciteMetal', 'roofFlatWhite', 0, 4.3])
        canopy_cnt += 1
        continue
    if area < 14.0:
        # Eliminate tiny OSM noise polygons (like #2157 10.1 m² rendered as 16.4m skyscraper!)
        upgraded.append(['skip', wall, roof, 0, 0])
        skipped_noise += 1
        continue
    if area < 32.0 and cat not in ('garage',):
        # Clamp tiny backyard sheds/kiosks to realistic low shed height (never 7.5m tall!)
        cat = 'garage'; wall = 'garageWall'; roof = 'roofBitumen'; pitched = 0; h = 2.8

    # 2. REAL STREET-VIEW STORY HEIGHT & ROOF COLOR FOR FAMILY HOUSES & HISTORIC BUILDINGS!
    if cat == 'house':
        if idx in direct_heights:
            h = direct_heights[idx][2]
            if h < 4.5: one_story_cnt += 1
        else:
            cx, cz = centroids[idx]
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
            elif area < 135.0:
                # Typical Slovak detached bungalow outside historic center
                h = 3.9
                one_story_cnt += 1

    if idx in direct_roofs and cat in ('house', 'historic'):
        roof = direct_roofs[idx]
        roof_matched += 1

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
print(f'  REAL April 2024 Street View facades : {atlas_used} buildings', flush=True)
print(f'  Open canopies (Bus Station / gas)   : {canopy_cnt}', flush=True)
print(f'  Skipped noise/bridge/tiny needles   : {skipped_noise}', flush=True)
print(f'  Calibrated 1-story bungalows        : {one_story_cnt}', flush=True)
print(f'  Street View real roof colors matched: {roof_matched}', flush=True)
print(f'  Direct + Propagated SV colored blds : {direct_used} + {propagated_used}', flush=True)
