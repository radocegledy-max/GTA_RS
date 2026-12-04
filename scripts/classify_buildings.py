#!/usr/bin/env python3
"""
Satellite-Orthophoto + OSM Architectural Classifier for ALL 5,664 buildings in Rimavská Sobota.
Eliminates historic <-> činžiak <-> commercial <-> family-house <-> garage mix-ups by combining:
  1) Exact 4096x4096 aerial orthophoto roof color sampling (RS_Orthophoto_4096.jpg)
  2) Minimum-area oriented bounding box dimensions (L, W, aspect ratio, fill ratio)
  3) Real OSM height, type, name, and verified local Rimavská Sobota overrides
  4) Exact historic monument zone (Pamiatková zóna Rimavská Sobota) boundaries

Outputs:
  - public/data/rs-building-styles.json (compact array aligned 1:1 with rimavska-sobota-osm.json)
  - scratch/classified_{center,west,east}.jpg visual audit overlays on the real satellite map
"""
import json, math, os, statistics
from collections import Counter
from PIL import Image, ImageDraw

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OSM_PATH = os.path.join(BASE, 'public/data/rimavska-sobota-osm.json')
ORTHO_PATH = os.path.join(BASE, 'ue5/GIS_Data/RS_Orthophoto_4096.jpg')
OUT_JSON = os.path.join(BASE, 'public/data/rs-building-styles.json')
SCRATCH = '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/97663706-ca5d-4e55-80aa-3cd9c5bac5cd/scratch'

with open(OSM_PATH) as f:
    osm = json.load(f)

img = Image.open(ORTHO_PATH).convert('RGB')
W, H = img.size
EXT = 4000.0

def poly_area(pts):
    a = 0.0
    n = len(pts)
    for k in range(n):
        a += pts[k][0] * pts[(k + 1) % n][1] - pts[(k + 1) % n][0] * pts[k][1]
    return abs(a) * 0.5

def min_bbox_dims(pts):
    best_area = 1e18
    best_lw = (1.0, 1.0)
    n = len(pts)
    for k in range(n):
        dx = pts[(k + 1) % n][0] - pts[k][0]
        dz = pts[(k + 1) % n][1] - pts[k][1]
        elen = math.hypot(dx, dz)
        if elen < 0.2:
            continue
        ux, uz = dx / elen, dz / elen
        vx, vz = -uz, ux
        min_u = min_v = 1e18
        max_u = max_v = -1e18
        for px, pz in pts:
            u = px * ux + pz * uz
            v = px * vx + pz * vz
            if u < min_u: min_u = u
            if u > max_u: max_u = u
            if v < min_v: min_v = v
            if v > max_v: max_v = v
        du = max_u - min_u
        dv = max_v - min_v
        if du * dv < best_area:
            best_area = du * dv
            best_lw = (max(du, dv), min(du, dv))
    return best_lw

def sample_roof_rgb(pts):
    pxs = [(p[0] + EXT / 2.0) / EXT * W for p in pts]
    pys = [(p[1] + EXT / 2.0) / EXT * H for p in pts]
    x0 = max(0, int(min(pxs)))
    x1 = min(W - 1, int(math.ceil(max(pxs))))
    y0 = max(0, int(min(pys)))
    y1 = min(H - 1, int(math.ceil(max(pys))))
    if x1 <= x0 or y1 <= y0:
        cx = max(0, min(W - 1, int(sum(pxs) / len(pxs))))
        cy = max(0, min(H - 1, int(sum(pys) / len(pys))))
        return img.getpixel((cx, cy))
    bw, bh = x1 - x0 + 1, y1 - y0 + 1
    mask = Image.new('L', (bw, bh), 0)
    poly = [(px - x0, py - y0) for px, py in zip(pxs, pys)]
    ImageDraw.Draw(mask).polygon(poly, fill=255)
    crop = img.crop((x0, y0, x1 + 1, y1 + 1))
    mpix = list(mask.get_flattened_data()) if hasattr(mask, 'get_flattened_data') else list(mask.getdata())
    cpix = list(crop.get_flattened_data()) if hasattr(crop, 'get_flattened_data') else list(crop.getdata())
    sel = [c for c, m in zip(cpix, mpix) if m > 0]
    if len(sel) < 4:
        sel = cpix
    sel.sort(key=lambda c: 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2])
    lit = sel[len(sel) // 4:] or sel
    return (
        int(statistics.median(c[0] for c in lit)),
        int(statistics.median(c[1] for c in lit)),
        int(statistics.median(c[2] for c in lit)),
    )

def classify_sat_roof(r, g, b):
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    rg = r - g
    rb = r - b
    if rg >= 20 and rb >= 32 and r >= 122:
        if g < 92 and r < 176:
            return 'burgundy'
        return 'terracotta'
    if rg >= 10 and rb >= 18 and r >= 90 and lum < 175:
        return 'brown_tile'
    if lum >= 162 and rg < 16:
        return 'flat_white'
    if lum >= 104 and rg < 14:
        return 'flat_grey'
    return 'dark_slate'

def sat_roof_to_mat(sr, pitched):
    if sr == 'terracotta':
        return 'roofTerra'
    if sr == 'burgundy':
        return 'burgundyRoof'
    if sr == 'brown_tile':
        return 'roofBrownTile'
    if sr == 'flat_white':
        return 'roofFlatWhite' if not pitched else 'roofSlate'
    if sr == 'flat_grey':
        return 'roofBitumen' if not pitched else 'roofSlate'
    return 'roofSlate' if pitched else 'roofBitumen'

# Verified Rimavská Sobota per-building overrides (from Ceco's drone photo, historic photo & satellite verification!)
EXACT_OVERRIDES = {
    # Custom 3D landmarks rendered in landmarks.js (skip generic extrusion!)
    2165: ('skip', 'churchPlaster', 'roofChurchTerra', 0, 16.0),  # Kostol sv. Jána Krstiteľa
    2099: ('skip', 'churchPlaster', 'roofChurchTerra', 0, 16.0),  # Reformovaný kostol
    2168: ('skip', 'glassCurtain', 'roofFlatWhite', 0, 4.0),      # Sklenená stavba / Pavilón na Hlavnom námestí!
    4049: ('skip', 'churchPlaster', 'roofChurchTerra', 0, 16.0),  # Evanjelický a. v. kostol
    2046: ('skip', 'museumOchre', 'roofTerra', 1, 10.5),          # Gemersko-malohontské múzeum (Nám. M. Tompu!)
    2166: ('skip', 'modernTrav', 'roofFlatWhite', 0, 12.0),       # Dom Kultúry (real diagonal 40° modernist complex!)
    # SW side of Hlavné námestie (1:1 match to Ceco's drone photo!)
    2020: ('historic', 'histWhite', 'roofChurchTerra', 1, 6.6),   # KVETY • VIRÁG shop
    2190: ('historic', 'hist4', 'roofBrownTile', 1, 7.6),         # Pale pink/peach townhouse
    2188: ('historic', 'hist5', 'roofBrownTile', 1, 8.0),         # 6-dormer classicist townhouse
    2189: ('skip', 'ciernyOrolWall', 'roofChurchTerra', 1, 9.6),  # Unified custom 3D Čierny orol palace!
    2191: ('skip', 'ciernyOrolWall', 'roofChurchTerra', 1, 9.6),  # Unified custom 3D Čierny orol palace!
    # NW corner & row of Hlavné námestie (1:1 verified from Google Street View 4/2024!)
    2182: ('skip', 'hekschovWall', 'roofChurchTerra', 0, 9.2),    # Ceco's building: Hekschov roh — Telekom + flush Red Onion Dome turret!
    3124: ('historic', 'laCubanaWall', 'roofChurchTerra', 1, 8.6),# La Cubana caffe & cocktail bar (exact #3124 right next to Hekschov roh!)
    2094: ('historic', 'hist3', 'roofChurchTerra', 1, 8.4),       # Mint-green classicist townhouse right of La Cubana (gets real SV photo!)
    2185: ('historic', 'histWhite', 'roofChurchTerra', 1, 7.8),   # Crisp white townhouse
    2186: ('historic', 'hist1', 'roofChurchTerra', 1, 7.8),       # Warm cream townhouse
    2187: ('historic', 'hist2', 'roofTerra', 1, 7.6),             # Classicist townhouse
    4497: ('historic', 'hist1', 'roofBrownTile', 1, 8.6),         # Rímskokatolícka fara
    # NE & SE sides of Hlavné námestie
    1999: ('historic', 'histWhite', 'roofChurchTerra', 1, 9.0),   # Mestský úrad / Radnica
    2176: ('historic', 'histWhite', 'roofChurchTerra', 1, 8.6),   # Radnica corner wing
    2178: ('historic', 'hist1', 'roofTerra', 1, 9.4),             # Hotel Tatra
    2169: ('historic', 'histWhite', 'roofBrownTile', 1, 9.2),     # Knižnica Mateja Hrebendu (Župný dom Malohontu)
    # Modern buildings immediately around the center (1:1 Google Street View 4/2024!)
    3055: ('skip', 'slspStone', 'roofSlate', 0, 10.6),            # Custom 3D Slovenská sporiteľňa + Business Center RS + Packeta Z-BOX!
    2198: ('commercial', 'postaWall', 'roofFlatWhite', 0, 10.5),  # Pošta Rimavská Sobota 1 (3-story ochre-tan ribbon-window modernist!)
    2396: ('commercial', 'commercialWhite', 'roofBitumen', 0, 5.2),   # Low white commercial block by roundabout
    2132: ('commercial', 'commercialWhite', 'roofFlatWhite', 0, 9.5), # Large flat-roofed school/commercial hall
    2408: ('historic', 'hist1', 'roofChurchTerra', 1, 12.2),          # Nový župný dom (3-story Neo-Baroque palace!)
    2423: ('modern_office', 'glassOffice', 'roofFlatWhite', 0, 11.5), # Všeobecná zdravotná poisťovňa
    2424: ('modern_office', 'commercial', 'roofFlatWhite', 0, 10.5),  # Kino Orbis
    2425: ('modern_office', 'glassOffice', 'roofBitumen', 0, 11.0),   # Daňový úrad
    2087: ('modern_office', 'commercial', 'roofFlatWhite', 0, 13.5),  # Polícia
    # Supermarkets (authentic flat white roofs + brand accents!)
    2000: ('retail', 'retailKaufland', 'roofFlatWhite', 0, 7.2),      # Kaufland
    4057: ('retail', 'retailLidl', 'roofTerra', 1, 6.8),              # Lidl (Západ — pitched red roof!)
    3208: ('retail', 'retailLidl', 'roofFlatWhite', 0, 6.2),          # Lidl (East)
    2078: ('retail', 'retailBilla', 'roofFlatWhite', 0, 6.8),         # Billa
    4077: ('retail', 'retailTesco', 'roofFlatWhite', 0, 7.2),         # Tesco
    # Drone-photo & Street-View EXACT činžiaky behind SW row & Sídlisko Západ!
    2203: ('cinziak', 'cinziakJanosikova', 'roofBrownTile', 1, 14.6), # 4 Jánošíkova: warm beige + mustard stripes + dark brown roof!
    2201: ('cinziak', 'panelakWarm', 'roofFlatWhite', 0, 14.8),       # 4-story yellow-white flat-roofed činžiak!
    4529: ('cinziak', 'cinziakWhite', 'roofSlate', 0, 13.8),          # 4-story grey činžiak
    2230: ('cinziak', 'cinziakBlue', 'burgundyRoof', 1, 14.5),        # Drone-photo top-left blue-grey + burgundy roof!
    2232: ('cinziak', 'cinziakBlue', 'burgundyRoof', 1, 14.5),        # Drone-photo top-left blue-grey + burgundy roof!
    2233: ('cinziak', 'cinziakBlue', 'burgundyRoof', 1, 14.5),
    2231: ('cinziak', 'cinziakBlue', 'burgundyRoof', 1, 14.5),
    2229: ('cinziak', 'cinziakBlue', 'burgundyRoof', 1, 14.5),
    2384: ('cinziak', 'cinziakWarm', 'roofTerra', 1, 14.2),           # 4-story terracotta-roofed apartment block south of center
    2381: ('cinziak', 'cinziakWhite', 'roofFlatWhite', 0, 14.2),      # 4-story white flat-roofed apartment block south of center
    2192: ('cinziak', 'cinziakWhite', 'roofBitumen', 0, 14.5),
    2193: ('cinziak', 'cinziakWarm', 'roofTerra', 1, 14.5),
    2103: ('cinziak', 'cinziakWarm', 'roofTerra', 1, 14.5),
    2225: ('cinziak', 'cinziakWhite', 'roofBitumen', 0, 13.5),
    2223: ('cinziak', 'cinziakWhite', 'roofFlatWhite', 0, 14.5),
    # Drone-photo EXACT 12-story Sídlisko Západ towers!
    2199: ('tower', 'panelakPink', 'roofFlatWhite', 0, 32.0),         # Iconic BRIGHT PINK + WHITE 12-story tower!
    2200: ('tower', 'panelakWarm', 'roofFlatWhite', 0, 32.0),         # Iconic GOLDEN YELLOW + WHITE 12-story tower!
    1206: ('tower', 'panelakOrange', 'roofFlatWhite', 0, 32.0),       # Iconic ORANGE + BLUE-GREY tower (#18)!
    4044: ('tower', 'panelakWarm', 'roofFlatWhite', 0, 32.0),         # Iconic YELLOW-OCHRE tower (#20)!
    1205: ('tower', 'panelakSage', 'roofFlatWhite', 0, 32.0),         # MINT/BLUE-GREY tower!
    2234: ('tower', 'panelakWarm', 'roofFlatWhite', 0, 31.0),
    2236: ('tower', 'panelakSage', 'roofFlatWhite', 0, 31.0),
    2318: ('tower', 'panelakOrange', 'roofFlatWhite', 0, 31.0),
    2319: ('tower', 'panelakPink', 'roofFlatWhite', 0, 31.0),
    2320: ('tower', 'panelakWarm', 'roofFlatWhite', 0, 31.0),
    2317: ('tower', 'panelakSage', 'roofFlatWhite', 0, 31.0),
    # Edge-case visual-audit refinements from satellite overlays
    2350: ('cinziak', 'cinziakWhite', 'roofBitumen', 0, 23.0),         # Long 8-story Rimava riverside panelák slab
    2385: ('commercial', 'commercialWhite', 'roofFlatWhite', 0, 7.2),  # White flat-roofed building near roundabout
    2397: ('commercial', 'commercial', 'roofBitumen', 0, 7.8),         # Beige office building near roundabout (drone photo!)
    4188: ('industrial', 'industrialWall', 'roofBitumen', 0, 6.5),     # Long warehouse next to Lidl Západ
    2795: ('commercial', 'commercialWhite', 'roofBitumen', 0, 8.0),    # Commercial strip north of Lidl East
}

# Historic Hlavné námestie perimeter polygon (tight! Only the 4 historic sides of the square + immediate 1st historic ring)
# Center of Hlavné námestie is (-315, -75). Immediate historic streets extend ~120m SW/NW/SE and up to ~240m NE/N along old town streets (Daxnerova, Povstania, Jánošíkova, Bartókova, Hviezdoslavova).
def in_historic_zone(cx, cz):
    # Immediate 4 sides of Hlavné námestie
    if math.hypot(cx - (-315.0), cz - (-75.0)) < 118.0:
        return True
    # Historic Pamiatková zóna streets: N/NE (Povstania, Francisciho, Daxnerova, Hviezdoslavova) & SE (B. Bartóka)
    if -415 <= cx <= -130 and -265 <= cz <= -90:
        return True
    if -350 <= cx <= -255 and -20 <= cz <= 70:
        return True
    return False

HIST_WALLS = ['hist1', 'hist2', 'hist3', 'hist4', 'hist5', 'histWhite']
CINZIAK_WALLS = ['cinziakWhite', 'cinziakWarm', 'cinziakBlue', 'panelakA', 'panelakSage']
TOWER_WALLS = ['panelakPink', 'panelakWarm', 'panelakOrange', 'panelakSage', 'panelakA']
HOUSE_WALLS = ['familyCream', 'familyPeach', 'familyWarm', 'familyGrey']

styles = []
cat_counts = Counter()

for idx, b in enumerate(osm['buildings']):
    pts = b.get('p') or []
    if len(pts) < 3:
        styles.append(['skip', '', '', 0, 0])
        continue

    cx = sum(p[0] for p in pts) / len(pts)
    cz = sum(p[1] for p in pts) / len(pts)
    area = poly_area(pts)
    L, Wd = min_bbox_dims(pts)
    asp = L / max(0.5, Wd)
    fill = area / max(1.0, L * Wd)
    h_raw = float(b.get('h') or 7.2)
    btype = (b.get('t') or '').lower()
    bname = (b.get('n') or '').lower()
    sat_roof = classify_sat_roof(*sample_roof_rgb(pts))

    if idx in EXACT_OVERRIDES:
        cat, wall, roof, pitched, h = EXACT_OVERRIDES[idx]
        styles.append([cat, wall, roof, pitched, round(h, 1)])
        cat_counts[cat] += 1
        continue

    # 1. Garages & tiny sheds/outbuildings (1,657+ in OSM!) -> NEVER historic palaces or houses with 2-story windows!
    if btype in ('garage', 'roof', 'service') or (area < 44.0 and h_raw <= 4.5 and not bname):
        cat = 'garage'
        wall = 'garageWall'
        pitched = 0
        roof = 'roofBitumen' if sat_roof != 'flat_white' else 'roofFlatWhite'
        h = 2.9 if btype == 'garage' else min(3.4, max(2.6, h_raw))

    # 2. High-rise 8-12 story Compact Tower Paneláky (h >= 24m & compact footprint)
    elif h_raw >= 24.0 and asp < 2.2:
        cat = 'tower'
        wall = TOWER_WALLS[idx % len(TOWER_WALLS)]
        pitched = 0
        roof = 'roofFlatWhite' if sat_roof == 'flat_white' else 'roofBitumen'
        h = min(33.0, max(24.0, h_raw * 0.85))

    # 3. 4-6 story Činžiaky / Bytovky (explicit apartments OR h >= 11.5 OR unmistakable slab geometry outside historic core!)
    elif (
        btype == 'apartments'
        or (h_raw >= 11.5 and btype not in ('church', 'industrial', 'hangar'))
        or (
            btype == 'yes'
            and not in_historic_zone(cx, cz)
            and not any(k in bname for k in ('škola', 'gymnáz', 'plavár', 'štadión', 'kaufland', 'tesco', 'billa', 'lidl', 'spektrum', 'galéria', 'tauris', 'autoris', 'servis', 'carbax', 'pošta', 'sobota 1'))
            and L >= 32.0 and 10.5 <= Wd <= 19.5 and asp >= 2.25 and fill >= 0.72 and area >= 360.0
            and math.hypot(cx - (-315.0), cz - (-75.0)) < 1100.0
        )
    ):
        cat = 'cinziak'
        # Match roof directly from satellite orthophoto (pitched if terracotta/burgundy/brown_tile, flat if flat_white/flat_grey/dark_slate!)
        pitched = 1 if sat_roof in ('terracotta', 'burgundy', 'brown_tile') else 0
        roof = sat_roof_to_mat(sat_roof, bool(pitched))
        wall = CINZIAK_WALLS[idx % len(CINZIAK_WALLS)]
        if h_raw >= 11.5:
            h = min(21.0, max(12.2, h_raw * 0.82))
        else:
            h = 13.8  # Standard 4-story Slovak bytovka!

    # 4. Industrial / Hangar / Farm / Warehouse
    elif btype in ('industrial', 'hangar', 'farm_auxiliary', 'warehouse') or any(k in bname for k in ('tauris', 'autoris', 'autoservis', 'carbax', 'železnič')):
        cat = 'industrial'
        wall = 'industrialWall'
        pitched = 0
        roof = 'roofFlatWhite' if sat_roof == 'flat_white' else 'roofBitumen'
        h = min(11.0, max(4.8, h_raw))

    # 5. Modern Supermarkets, Retail, Schools, Sports Halls, Hospitals, Offices (outside tight historic square)
    elif (
        any(k in bname for k in ('kaufland', 'tesco', 'billa', 'lidl', 'cba', 'coop', 'spektrum', 'primum', 'komín', 'shell', 'het', 'plaváreň', 'štadión', 'kolkáreň', 'mladosť', 'škola', 'gymnáz', 'učilište', 'úrad', 'poisťovňa', 'orbis', 'polícia', 'dom kultúry'))
        or btype in ('supermarket', 'retail', 'hospital', 'school', 'public', 'train_station')
        or (btype in ('commercial', 'office') and not in_historic_zone(cx, cz))
        or (not in_historic_zone(cx, cz) and area >= 480.0 and sat_roof in ('flat_white', 'flat_grey', 'dark_slate'))
    ):
        cat = 'commercial'
        if any(k in bname for k in ('kaufland', 'tesco', 'billa', 'lidl', 'cba', 'coop', 'shell')):
            wall = 'commercialRetail'
        elif btype == 'office' or any(k in bname for k in ('úrad', 'poisťovňa', 'orbis', 'polícia')):
            wall = 'glassOffice'
        elif sat_roof == 'flat_white':
            wall = 'commercialWhite'
        else:
            wall = 'commercial'
        pitched = 1 if (sat_roof in ('terracotta', 'burgundy', 'brown_tile') and area < 900) else 0
        roof = sat_roof_to_mat(sat_roof, bool(pitched))
        if h_raw <= 4.0:
            h = 4.6
        else:
            h = min(11.5, max(5.5, h_raw))

    # 6. Authentic Historic Townhouses (ONLY inside Pamiatková zóna Rimavská Sobota + named Meštiansky dom / Kaštieľ!)
    elif in_historic_zone(cx, cz) or any(k in bname for k in ('meštiansky', 'kaštieľ', 'matica', 'dom osvety', 'fara', 'župný', 'tatra', 'knižnica')):
        # Inside historic zone, check if it's a modern flat-roofed commercial infill (large flat_white roof, not on Hlavne namestie)
        if math.hypot(cx - (-315.0), cz - (-75.0)) > 105.0 and sat_roof == 'flat_white' and area >= 340.0:
            cat = 'commercial'
            wall = 'commercialWhite'
            pitched = 0
            roof = 'roofFlatWhite'
            h = min(10.0, max(6.5, h_raw))
        else:
            cat = 'historic'
            wall = HIST_WALLS[idx % len(HIST_WALLS)]
            pitched = 1
            # Prefer warm clay/terracotta/brown/burgundy matching satellite
            roof = sat_roof_to_mat(sat_roof if sat_roof in ('terracotta', 'burgundy', 'brown_tile', 'dark_slate') else 'terracotta', True)
            if h_raw < 4.5:
                h = 4.4
            else:
                h = min(9.8, max(6.6, h_raw * 1.04))

    # 7. Slovak Suburban Family Houses (Rodinné domy — compact footprints across Tomašová, Sobôtka, Bakta, Vinice, Rožňavská, etc.!)
    else:
        cat = 'house'
        wall = HOUSE_WALLS[idx % len(HOUSE_WALLS)]
        pitched = 0 if (sat_roof == 'flat_white' and h_raw <= 4.5) else 1
        roof = sat_roof_to_mat(sat_roof, bool(pitched))
        # Realistic 1-to-2 story Slovak rodinný dom height (4.8m - 6.8m, NOT 9.5m!)
        if h_raw <= 4.0 or area < 95.0:
            h = 4.4
        else:
            h = min(6.8, max(5.0, h_raw * 0.80))

    styles.append([cat, wall, roof, pitched, round(h, 1)])
    cat_counts[cat] += 1

with open(OUT_JSON, 'w') as f:
    json.dump(styles, f, separators=(',', ':'))

print(f"Wrote {OUT_JSON} ({os.path.getsize(OUT_JSON)//1024} KB) for {len(styles)} buildings")
print("Category breakdown:", cat_counts.most_common())

# Render color-coded visual audit maps over the REAL satellite orthophoto so we can inspect EVERY zone!
CAT_COLORS = {
    'skip': '#00ffff',        # Cyan = Custom 3D Hero Landmark
    'historic': '#ffaa00',    # Amber/Gold = Historic Townhouse
    'cinziak': '#3399ff',     # Bright Blue = 4-5 story Činžiak / Bytovka
    'tower': '#ff33cc',       # Magenta = 10-12 story Tower Panelák
    'commercial': '#ffffff',  # White = Commercial / Public / School
    'retail': '#ff3344',      # Red = Supermarket (Kaufland/Lidl/Billa/Tesco)
    'modern_office': '#88ffaa', # Mint = Modern Glass Office (SLSP/VšZP/Orbis/Daňový)
    'industrial': '#9966ff',  # Purple = Industrial / Hangar
    'house': '#88dd44',       # Green = Rodinný dom (Family House)
    'garage': '#777777',      # Grey = Garage / Outbuilding
}

def world_to_px(x, z):
    return (x + EXT / 2.0) / EXT * W, (z + EXT / 2.0) / EXT * H

def render_audit(cx, cz, half_m, out_path, scale=2):
    x0, y0 = world_to_px(cx - half_m, cz - half_m)
    x1, y1 = world_to_px(cx + half_m, cz + half_m)
    crop = img.crop((int(x0), int(y0), int(x1), int(y1))).convert('RGBA')
    cw, ch = crop.size
    crop = crop.resize((cw * scale, ch * scale), Image.Resampling.LANCZOS)
    overlay = Image.new('RGBA', crop.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    for i, b in enumerate(osm['buildings']):
        pts = b['p']
        bx = sum(p[0] for p in pts) / len(pts)
        bz = sum(p[1] for p in pts) / len(pts)
        if abs(bx - cx) > half_m + 30 or abs(bz - cz) > half_m + 30:
            continue
        cat = styles[i][0]
        col_hex = CAT_COLORS.get(cat, '#ffffff')
        r = int(col_hex[1:3], 16); g = int(col_hex[3:5], 16); bl = int(col_hex[5:7], 16)
        poly = [(((px + EXT/2)/EXT*W - x0)*scale, ((pz + EXT/2)/EXT*H - y0)*scale) for px, pz in pts]
        draw.polygon(poly, fill=(r, g, bl, 110), outline=(r, g, bl, 255))
    merged = Image.alpha_composite(crop, overlay).convert('RGB')
    # Draw legend bar at top
    ld = ImageDraw.Draw(merged)
    ld.rectangle([0, 0, merged.width, 26], fill=(15, 20, 28))
    lx = 8
    for cname, chex in [('HERO', '#00ffff'), ('HIST', '#ffaa00'), ('CINZIAK', '#3399ff'), ('TOWER', '#ff33cc'), ('COMM', '#ffffff'), ('RETAIL', '#ff3344'), ('OFFICE', '#88ffaa'), ('HOUSE', '#88dd44'), ('GARAGE', '#777777'), ('IND', '#9966ff')]:
        ld.rectangle([lx, 6, lx + 12, 18], fill=chex)
        ld.text((lx + 16, 7), cname, fill='#f0f4f8')
        lx += 78
    merged.save(out_path, quality=90)
    print(f"Saved audit map: {out_path}")

os.makedirs(SCRATCH, exist_ok=True)
render_audit(-310, -70, 260, f'{SCRATCH}/classified_center.jpg', scale=2)
render_audit(-620, -140, 380, f'{SCRATCH}/classified_west.jpg', scale=2)
render_audit(-60, 120, 380, f'{SCRATCH}/classified_east.jpg', scale=2)
