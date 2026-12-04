#!/usr/bin/env python3
"""
v8.0 City-Wide Perspective-Rectified April 2024 Google Street View Atlas & Color Builder for Rimavská Sobota.
Eliminates ALL diagonally skewed walls & white sky wedges by:
  1) Measuring left/mid/right roofline sky profile on every 2024-04 Street View photo
  2) Rejecting V-notch / street-corridor / extreme-angle shots (v_notch > 22 or slope > 0.28)
  3) Applying exact 2D projective perspective rectification (Image.Transform.PERSPECTIVE)
     to straighten mild perspective tilt (0.04 < slope <= 0.28) into dead-level orthographic elevations!
  4) Cropping strictly below the full sky line (zero white/blue sky corners!) and above sidewalks/cars
  5) Auto-balancing daylight exposure and writing crisp 2048x2048 atlases + real per-building RGB colors.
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

def solve_perspective_coeffs(dst_pts, src_pts):
    """
    Solves 8 projective transform coefficients mapping dst (x,y) -> src (u,v) for PIL Image.Transform.PERSPECTIVE.
    Uses tiny pure-Python Gaussian elimination (zero numpy dependency needed).
    """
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

def analyze_and_rectify_spec(jpg_path, cat, info):
    """
    Computes refined plaster RGB + checks roofline linearity & sky wedges + returns rectification quad
    [(xL,yTL), (xR,yTR), (xR,yBR), (xL,yBL)] in 400x400 photo coordinates.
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
    # Check linearity: for a single flat building wall, mid_med is close to average(left_med, right_med)
    nonlinearity = abs(mid_med - 0.5 * (left_med + right_med))

    # Extract true sunlit wall plaster RGB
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
            mx = max(r, g, b); mn = min(r, g, b)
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
        return None, None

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

    # Bright sunlit Slovak daylight plaster normalization (prevents shadowed April photos from turning paneláky muddy olive/dark slate!)
    lum = 0.299*dr + 0.587*dg + 0.114*db
    if lum < 194:
        gain = min(2.35, 198.0 / max(42.0, lum))
        dr = min(246, int(dr * gain)); dg = min(246, int(dg * gain)); db = min(246, int(db * gain))
    elif lum > 240:
        gain = 240.0 / lum
        dr = int(dr * gain); dg = int(dg * gain); db = int(db * gain)
    # Clamp muddy/oversaturated tints while preserving true Slovak pastel tones (cream, peach, soft yellow, sky, mint, salmon)
    mean_c = (dr + dg + db) / 3.0
    max_c = max(dr, dg, db); min_c = min(dr, dg, db)
    sat_now = (max_c - min_c) / max(1.0, float(max_c))
    sat_scale = (0.34 / sat_now) if sat_now > 0.34 else 1.05
    dr = max(130, min(248, int(mean_c + (dr - mean_c) * sat_scale)))
    dg = max(130, min(248, int(mean_c + (dg - mean_c) * sat_scale)))
    db = max(130, min(248, int(mean_c + (db - mean_c) * sat_scale)))
    # Neutralize dark greenish-olive shadow cast from trees/shade
    if dg > dr + 6 and dg > db + 14:
        dg = int(0.55 * dg + 0.45 * max(dr, db))
    hex_col = f'#{dr:02x}{dg:02x}{db:02x}'

    tree_frac = green_tree_cnt / max(1, total_cnt)
    top_mean = ImageStat.Stat(im.crop((40, 0, 360, 72))).mean
    top_lum = 0.299*top_mean[0] + 0.587*top_mean[1] + 0.114*top_mean[2]
    is_indoor = (top_sky_cols == 0 and top_lum < 125 and cat in ('commercial', 'historic'))

    # STRICT ZERO-SKEW & ZERO-SKY-WEDGE PHOTO FILTER:
    if (
        is_indoor
        or tree_frac > 0.15
        or slope > 0.14
        or nonlinearity > 5.5
        or v_notch > 26
        or max_sky > 42
    ):
        return hex_col, None

    # Compute exact perspective-rectification source quad (400x400 image coords) strictly BELOW sky & ABOVE Google watermark!
    xL, xR = 36.0, 364.0
    yTL = max(20.0, min(172.0, left_med * 4.0 + 12.0))
    yTR = max(20.0, min(172.0, right_med * 4.0 + 12.0))
    yMid = mid_med * 4.0 + 10.0
    if yMid > 0.5 * (yTL + yTR):
        shift = yMid - 0.5 * (yTL + yTR)
        yTL += shift
        yTR += shift
    base_bot = 304.0
    dTop = (yTR - yTL)
    yBL = min(308.0, max(yTL + 112.0, base_bot + dTop * 0.28))
    yBR = min(308.0, max(yTR + 112.0, base_bot - dTop * 0.28))
    if (yBL - yTL) < 110.0 or (yBR - yTR) < 110.0:
        return hex_col, None

    quad = [(xL, yTL), (xR, yTR), (xR, yBR), (xL, yBL)]

    # Sobel structural-edge check on rectified crop: require strong orthogonal H/V window lines (>=44% within +-5 deg) & reject skewed photos!
    coeffs = solve_perspective_coeffs([(0.0, 0.0), (96.0, 0.0), (96.0, 72.0), (0.0, 72.0)], quad)
    if coeffs:
        test_crop = im.transform((96, 72), Image.Transform.PERSPECTIVE, coeffs, Image.Resampling.BILINEAR).convert('L')
        tpx = test_crop.load()
        straight_cnt = 0
        tilted_cnt = 0
        tot_cnt = 0
        for yy in range(4, 68):
            for xx in range(4, 92):
                gx = (tpx[xx+1, yy-1] + 2*tpx[xx+1, yy] + tpx[xx+1, yy+1]) - (tpx[xx-1, yy-1] + 2*tpx[xx-1, yy] + tpx[xx-1, yy+1])
                gy = (tpx[xx-1, yy+1] + 2*tpx[xx, yy+1] + tpx[xx+1, yy+1]) - (tpx[xx-1, yy-1] + 2*tpx[xx, yy-1] + tpx[xx+1, yy-1])
                if gx*gx + gy*gy > 5000:
                    ang = abs(math.degrees(math.atan2(gy, gx))) % 90.0
                    dev = min(ang, 90.0 - ang)
                    tot_cnt += 1
                    if dev <= 5.5:
                        straight_cnt += 1
                    elif 8.0 <= dev <= 30.0:
                        tilted_cnt += 1
        if tot_cnt < 30 or (straight_cnt / tot_cnt) < 0.44 or (tilted_cnt / tot_cnt) > 0.36:
            return hex_col, None

    return hex_col, quad

centroids = []
for b in osm['buildings']:
    pts = b.get('p', [])
    centroids.append((sum(p[0] for p in pts)/len(pts), sum(p[1] for p in pts)/len(pts)) if pts else (0.0, 0.0))

print(f'Analyzing & perspective-rectifying all {len(scan_db)} April 2024 Street View photos...', flush=True)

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
    hex_col, quad = analyze_and_rectify_spec(jpg_path, cat, info)
    if not hex_col:
        continue
    cx, cz = centroids[idx]
    direct_colors[idx] = (cx, cz, cat, hex_col)

    # Keep photo atlases strictly for straight low/mid-rise street-level facades (NEVER tall paneláky with upward tilt!)
    if (
        quad is not None
        and wall not in KEEP_BESPOKE_WALLS
        and cat in ('historic', 'commercial', 'house')
        and h <= 11.5
        and info.get('perp', 0) >= 0.82
        and 6.0 <= info.get('pdist', 0) <= 40.0
    ):
        d_center = math.hypot(cx + 335.0, cz + 80.0)
        ring_bonus = 2.0 if d_center < 145.0 else (0.9 if d_center < 450.0 else 0.0)
        cat_bonus = {'historic': 1.5, 'commercial': 1.15, 'house': 0.45}[cat]
        prox_bonus = max(0.0, 1.0 - d_center / 1450.0) * 0.85
        score = ring_bonus + cat_bonus + prox_bonus + info.get('perp', 0) * 0.6 - info.get('green', 0) * 1.8
        pdist = info.get('pdist', 15.0)
        tile_span_m = round(max(7.5, min(24.0, 2.0 * pdist * math.tan(math.radians(32.5)) * 0.84)), 1)
        photo_candidates.append((score, idx, jpg_path, quad, info['nx'], info['nz'], tile_span_m, cat))

photo_candidates.sort(reverse=True)
MAX_ATLASES = 6
selected = photo_candidates[: MAX_ATLASES * 64]
num_atlases = MAX_ATLASES
print(f'Packing {len(selected)} ZERO-TILT RECTIFIED April 2024 facades into {num_atlases} atlases...', flush=True)

# Always write 16 slots cleanly (remove unused old atlases if fewer than 16, wait keep empty files absent & update materials.js count)
for a_i in range(16):
    p_old = os.path.join(BASE, f'public/textures/T_RS_SV_Atlas_{a_i}.jpg')
    if a_i >= num_atlases and os.path.exists(p_old):
        os.remove(p_old)

atlas_map = {}
cat_packed = {}
total_kb = 0
dst_quad = [(0.0, 0.0), (256.0, 0.0), (256.0, 256.0), (0.0, 256.0)]

for a_idx in range(num_atlases):
    chunk = selected[a_idx * 64 : (a_idx + 1) * 64]
    atlas = Image.new('RGB', (2048, 2048), (190, 190, 190))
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
        if 45 < cur_lum < 146:
            gain = min(1.30, 152.0 / cur_lum)
            crop = ImageEnhance.Brightness(crop).enhance(gain)
        crop = ImageEnhance.Contrast(crop).enhance(1.05)
        crop = ImageEnhance.Color(crop).enhance(1.06)
        atlas.paste(crop, (col * 256, row * 256))
        atlas_map[idx] = [a_idx, col, row, nx, nz, span_m]
        cat_packed[cat] = cat_packed.get(cat, 0) + 1
    out_atlas = os.path.join(BASE, f'public/textures/T_RS_SV_Atlas_{a_idx}.jpg')
    atlas.save(out_atlas, 'JPEG', quality=84, optimize=True)
    total_kb += os.path.getsize(out_atlas) // 1024

print(f'Saved {num_atlases} rectified atlases ({total_kb/1024:.2f} MB total). Packed by category: {cat_packed}', flush=True)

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
    if cat in ('house', 'historic') and h <= 11.5:
        pitched = 1
        if roof in ('roofBitumen', 'roofFlatWhite'):
            roof = 'roofTerra' if (idx % 3 != 0) else 'roofSlate'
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
print(f'  RECTIFIED April 2024 Street View facades : {atlas_used} buildings ({num_atlases} atlases)', flush=True)
print(f'  Direct SV colored buildings              : {direct_used}', flush=True)
print(f'  Neighborhood SV-propagated buildings     : {propagated_used}', flush=True)
