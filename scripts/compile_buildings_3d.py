#!/usr/bin/env python3
"""
Shapely-powered 3D LoD3 Building Pre-Compiler for GTA: Rimavská Sobota (v20).
Uses real computational geometry (Shapely 2.2 / GEOS STRtree + buffer + make_valid)
to eliminate broken walls, floating slope plinths, overlapping row-house eaves,
and self-intersecting roofs across all 5,664 OSM buildings.

Outputs compact /public/data/rs-buildings-3d.json consumed by src/engine/buildings3d.js
with Mapbox earcut triangulation and instanced 3D windows/cornices/shopfronts/balconies.
"""
import json
import math
import os
import shapely
from shapely.geometry import Polygon, MultiPolygon, LineString, Point
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from shapely.strtree import STRtree

ROOT = "/home/antigravity/gta-rimavska-sobota"
OSM_PATH = os.path.join(ROOT, "public/data/rimavska-sobota-osm.json")
DEM_PATH = os.path.join(ROOT, "public/data/rimavska-sobota-dem.json")
STYLES_PATH = os.path.join(ROOT, "public/data/rs-building-styles.json")
OUT_PATH = os.path.join(ROOT, "public/data/rs-buildings-3d.json")
LIDAR_OVERRIDES_PATH = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/97663706-ca5d-4e55-80aa-3cd9c5bac5cd/scratch/lidar/lidar_building_overrides.json"
LIDAR_OVERRIDES = json.load(open(LIDAR_OVERRIDES_PATH)) if os.path.exists(LIDAR_OVERRIDES_PATH) else {}

HARD_SKIP_BUILDINGS = {
    941, 2046, 2099, 2133, 2165, 2166, 2168, 2182,
    2351, 3055, 3195, 3213, 3868, 3897, 4049,
}

# Verified April 2024 Hlavné námestie & downtown 3D storefront signs + balcony flags
# Format: building_idx -> (title, subtitle, bg_hex, fg_hex, has_balcony)
DOWNTOWN_SHOPS = {
    2020: ("KVETY  •  VIRÁG", "Hlavné námestie", "#f6f5f0", "#166534", False),
    2190: ("KNÍHKUPECTVO", "KÖNYVESBOLT", "#3b2316", "#f5d061", False),
    2188: ("KAVIAREŇ  •  BISTRO", "Hlavné námestie", "#1e293b", "#f8fafc", True),
    2189: ("ZÁLOŽŇA", "Zlatníctvo • Výkup", "#b91c1c", "#ffffff", False),
    2191: ("SVADOBNÝ SALÓN", "Hlavné námestie", "#27272a", "#f5d061", False),
    3124: ("LA CUBANA", "caffe & cocktail bar", "#3c2415", "#f8e7c2", True),
    2094: ("STYLE BOUTIQUE", "Móda • Doplnky", "#334155", "#f8fafc", False),
    2185: ("FOKUS OPTIKA", "Očná optika", "#ea580c", "#ffffff", False),
    2186: ("POĽOVNÍCKE POTREBY", "Outdoor • RS", "#14532d", "#fde047", True),
    2187: ("RE/MAX", "Realitná kancelária", "#1d4ed8", "#ffffff", True),
    1999: ("MESTSKÝ ÚRAD", "RIMAVSKÁ SOBOTA", "#1e293b", "#f8fafc", True),
    2167: ("ČSOB BANKA", "Pobočka Rimavská Sobota", "#0369a1", "#ffffff", False),
    2169: ("KNIŽNICA MATEJA HREBENDU", "Hlavné námestie", "#1e3a5f", "#facc15", False),
    2171: ("MEDTEX FASHION", "Odevy & Textil", "#dc2626", "#ffffff", False),
    2174: ("teta drogéria", "Kozmetika • Drogéria", "#0284c7", "#ffffff", False),
    2177: ("DOM OKA  •  OPTIKA", "Hlavné námestie", "#15803d", "#ffffff", True),
    2180: ("ZÁLOŽŇA", "Hlavné námestie", "#1d4ed8", "#facc15", False),
    2181: ("MESTSKÁ GALÉRIA", "Výstavy • Umenie", "#1f2937", "#f8fafc", False),
    2176: ("LEKÁREŇ", "Hlavné námestie", "#166534", "#ffffff", False),
    2179: ("ZLATNÍCTVO", "Hodiny • Šperky", "#292524", "#fbbf24", True),
    4497: ("MATICA SLOVENSKÁ", "Dom Matice slovenskej", "#1e3a8a", "#ffffff", True),
}

# Clean verified pastel plaster colors for Hlavné námestie hero buildings (matched to April 2024 SV!)
HERO_PLASTER_OVERRIDES = {
    2020: ("#ece8df", "roofChurchTerra", 7.2, 1),   # Kvety Virág
    2190: ("#dfd6c7", "roofSlate",       7.8, 1),   # Kníhkupectvo Könyvesbolt
    2188: ("#e8dc9e", "roofBrownTile",   8.2, 1),   # Yellow balcony house
    2189: ("#e3d4b8", "roofTerra",       8.4, 1),   # Záložňa
    2191: ("#d9cbb2", "roofTerra",       8.2, 1),   # Next to Čierny orol
    3124: ("#e6d5b2", "roofChurchTerra", 8.4, 1),   # La Cubana
    2094: ("#dce5d6", "roofSlate",       8.2, 1),   # Style pale sage
    2185: ("#e8dbc3", "roofTerra",       7.8, 1),   # Fokus
    2186: ("#d5e2d5", "roofTerra",       7.8, 1),   # Poľovnícke potreby
    2187: ("#e4c99c", "roofBrownTile",   7.8, 1),   # RE/MAX corner
    1999: ("#d6d2c8", "roofChurchTerra", 8.8, 1),   # Mestský úrad
    2167: ("#9ec8bd", "roofSlate",       7.8, 1),   # ČSOB mint green
    2169: ("#e9e2d2", "roofChurchTerra", 9.0, 1),   # Knižnica
    2171: ("#ebd296", "roofTerra",       7.8, 1),   # Medtex ochre-yellow
    2174: ("#e7ddd0", "roofTerra",       7.8, 1),   # Teta
    2177: ("#e8ece6", "roofBrownTile",   8.0, 1),   # Dom oka
    2180: ("#e9dca4", "roofTerra",       7.8, 1),   # Záložňa SE
    2181: ("#eae4d6", "roofTerra",       7.8, 1),   # Mestská galéria
    2179: ("#e6bc7c", "roofChurchTerra", 8.0, 1),   # Ornate ochre house
}

with open(OSM_PATH) as f:
    osm = json.load(f)
with open(DEM_PATH) as f:
    dem = json.load(f)
with open(STYLES_PATH) as f:
    styles = json.load(f)

DEM_RES = dem["res"]
DEM_SPAN = dem["span"]
DEM_HALF = DEM_SPAN * 0.5
DEM_H = dem["h"]

def dem_height(x, z):
    u = max(0.0, min(1.0, (x + DEM_HALF) / DEM_SPAN)) * (DEM_RES - 1)
    v = max(0.0, min(1.0, (z + DEM_HALF) / DEM_SPAN)) * (DEM_RES - 1)
    c0 = min(DEM_RES - 2, int(math.floor(u)))
    r0 = min(DEM_RES - 2, int(math.floor(v)))
    fu = u - c0
    fv = v - r0
    i00 = r0 * DEM_RES + c0
    return (
        (DEM_H[i00] * (1 - fu) + DEM_H[i00 + 1] * fu) * (1 - fv)
        + (DEM_H[i00 + DEM_RES] * (1 - fu) + DEM_H[i00 + DEM_RES + 1] * fu) * fv
    )

def clean_polygon(raw_pts):
    if not raw_pts or len(raw_pts) < 3:
        return None
    ring = [(float(p[0]), float(p[1])) for p in raw_pts]
    if ring[0] != ring[-1]:
        ring.append(ring[0])
    try:
        poly = Polygon(ring)
        if not poly.is_valid:
            poly = shapely.make_valid(poly)
        if isinstance(poly, MultiPolygon):
            poly = max(poly.geoms, key=lambda g: g.area)
        if not isinstance(poly, Polygon) or poly.is_empty or poly.area < 4.0:
            return None
        # Light topology-preserving simplification removes collinear micro-splits while keeping curves
        poly = poly.simplify(0.06, preserve_topology=True)
        if not poly.is_valid:
            poly = poly.buffer(0)
        if isinstance(poly, MultiPolygon):
            poly = max(poly.geoms, key=lambda g: g.area)
        if not isinstance(poly, Polygon) or poly.area < 4.0:
            return None
        # Orient exterior ring clockwise in XZ (signed area < 0 -> matches city.js outward normal [-dz, dx])
        poly = orient(poly, sign=-1.0)
        return poly
    except Exception:
        return None

def ring_to_list(coords):
    pts = [[round(float(x), 2), round(float(z), 2)] for x, z in list(coords)[:-1]]
    # Remove accidental near-duplicate consecutive points after rounding
    out = []
    for p in pts:
        if not out or math.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) >= 0.05:
            out.append(p)
    if len(out) >= 2 and math.hypot(out[0][0] - out[-1][0], out[0][1] - out[-1][1]) < 0.05:
        out.pop()
    return out

def is_convex_ring(pts):
    n = len(pts)
    if n < 3:
        return False
    pos = neg = False
    for i in range(n):
        a, b, c = pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
        if cr > 1e-2:
            pos = True
        elif cr < -1e-2:
            neg = True
        if pos and neg:
            return False
    return True

# 1. Clean all non-skipped building polygons & build Shapely STRtree
buildings = osm.get("buildings", [])
cleaned_polys = {}
poly_list = []
poly_ids = []

for idx, bld in enumerate(buildings):
    if idx in HARD_SKIP_BUILDINGS:
        continue
    st = styles[idx] if idx < len(styles) else None
    if st and st[0] == "skip":
        continue
    poly = clean_polygon(bld.get("p"))
    if poly is None:
        continue
    cx, cz = poly.centroid.x, poly.centroid.y
    if abs(cx) > 1950 or abs(cz) > 1950:
        continue
    cleaned_polys[idx] = poly
    poly_list.append(poly)
    poly_ids.append(idx)

bld_tree = STRtree(poly_list)

# 2. Build Shapely STRtree for all drivable streets + Hlavné námestie plaza center
road_geoms = []
for rd in osm.get("roads", []):
    pts = rd.get("p") or []
    if len(pts) >= 2:
        try:
            road_geoms.append(LineString([(float(p[0]), float(p[1])) for p in pts]))
        except Exception:
            pass
# Also include Hlavné námestie plaza polygon center as a public space!
plaza_pt = Point(-327.0, -86.0)
road_geoms.append(plaza_pt.buffer(42.0).exterior)
road_tree = STRtree(road_geoms)

# Default clean plaster tints per wallKey when no SV hex exists
DEFAULT_HEX = {
    "hist1": "#ead89e", "hist2": "#ece5d5", "hist3": "#d7e2d4",
    "hist4": "#eed4bf", "hist5": "#e6d8cc", "histWhite": "#f0eee8",
    "familyCream": "#efe8dc", "familyPeach": "#f0d9c6", "familyWarm": "#efe4be",
    "familyGrey": "#e0e4e8", "houseA": "#ede8df", "houseB": "#e8dfd2",
    "cinziakWhite": "#eceef0", "cinziakWarm": "#f0dfbe", "cinziakBlue": "#b8cede",
    "cinziakJanosikova": "#e4be92",
    "panelakA": "#eceff2", "panelakWarm": "#f2e1a8", "panelakSage": "#c8dce8",
    "panelakPink": "#ecc4d2", "panelakOrange": "#f0cfa8",
    "commercial": "#e8e5dd", "commercialWhite": "#f2f3f5",
    "commercialRetail": "#dc847c", "retailKaufland": "#dc5850",
    "retailLidl": "#e6eaf0", "retailBilla": "#f0d658", "retailTesco": "#dce4f0",
    "garageWall": "#c8c5bc", "postaWall": "#cbb37c",
    "svHistoric": "#eae2d2", "svHouse": "#ede6da", "svCinziak": "#ece8e0",
    "svPanelak": "#e8ecf0", "svCommercial": "#eae8e2",
}

def compute_shapely_roof(poly, outer_pts, edge_flags, pitched, cat):
    """
    Use Shapely GEOS buffer() to generate 100% self-intersection-free roofs:
      - mode 'flat': flat roof with parapet (uses outer_pts)
      - mode 'hip': convex simple polygon (<=8 verts) with ridge/peak + overhang on exposed edges
      - mode 'mansard': concave/multi-wing polygon with Shapely-verified inward inset ring(s) + overhang
      - mode 'parapet_terra': intricate palace fallback with clean terracotta parapet + earcut deck
    Returns dict with compact geometry for fast browser construction.
    """
    n = len(outer_pts)
    # Build per-edge overhang polygon: push exposed (!party) edges outward by 0.34m, keep party edges at 0.0m!
    eave_pts = []
    if pitched:
        overhang = 0.36 if cat in ("historic", "house") else 0.24
        for i in range(n):
            p_prev = outer_pts[(i - 1) % n]
            p_curr = outer_pts[i]
            p_next = outer_pts[(i + 1) % n]
            prev_exposed = (edge_flags[(i - 1) % n] & 1) == 0
            curr_exposed = (edge_flags[i] & 1) == 0
            d0x, d0z = p_curr[0] - p_prev[0], p_curr[1] - p_prev[1]
            l0 = max(0.05, math.hypot(d0x, d0z))
            d1x, d1z = p_next[0] - p_curr[0], p_next[1] - p_curr[1]
            l1 = max(0.05, math.hypot(d1x, d1z))
            # Outward unit normals (CW ring -> [-dz/l, +dx/l])
            n0x, n0z = -d0z / l0, d0x / l0
            n1x, n1z = -d1z / l1, d1x / l1
            if prev_exposed and curr_exposed:
                bx, bz = n0x + n1x, n0z + n1z
                bl = math.hypot(bx, bz)
                if bl > 1e-4:
                    bx /= bl; bz /= bl
                    sc = min(1.42, 1.0 / max(0.55, bx * n0x + bz * n0z))
                    eave_pts.append([round(p_curr[0] + bx * overhang * sc, 2), round(p_curr[1] + bz * overhang * sc, 2)])
                else:
                    eave_pts.append([round(p_curr[0] + n0x * overhang, 2), round(p_curr[1] + n0z * overhang, 2)])
            elif prev_exposed:
                eave_pts.append([round(p_curr[0] + n0x * overhang, 2), round(p_curr[1] + n0z * overhang, 2)])
            elif curr_exposed:
                eave_pts.append([round(p_curr[0] + n1x * overhang, 2), round(p_curr[1] + n1z * overhang, 2)])
            else:
                eave_pts.append([p_curr[0], p_curr[1]])
        # Validate eave_pts via Shapely (fallback to outer_pts if concave acute corner crossed!)
        try:
            ep = Polygon(eave_pts + [eave_pts[0]])
            if not ep.is_valid or ep.area < poly.area * 0.95:
                eave_pts = outer_pts
        except Exception:
            eave_pts = outer_pts
    else:
        eave_pts = outer_pts

    if not pitched:
        return {"m": "flat"}

    # Check if convex simple polygon -> crisp hipped/gable roof with true ridge & eave overhang!
    if is_convex_ring(eave_pts) and len(eave_pts) <= 8:
        return {"m": "hip", "e": eave_pts if eave_pts != outer_pts else None}

    # Concave / L / T / U / multi-wing pitched building:
    # Use Shapely GEOS negative buffer (guaranteed zero self-intersection!)
    minx, minz, maxx, maxz = poly.bounds
    min_span = min(maxx - minx, maxz - minz)
    for d in (min(2.0, min_span * 0.18), 1.35, 0.85, 0.45):
        if d < 0.35:
            continue
        inner = poly.buffer(-d, join_style="mitre", mitre_limit=2.0)
        if inner.is_empty:
            continue
        if isinstance(inner, Polygon):
            parts = [inner]
        elif isinstance(inner, MultiPolygon):
            parts = [g for g in inner.geoms if g.area >= 3.0]
        else:
            parts = []
        if not parts:
            continue
        # Only use mansard if single clean matching polygon or clean multi-wing top decks
        # For each inner part, store its exterior ring (+ holes if courtyard!)
        decks = []
        total_inner_area = 0.0
        for g in parts:
            g = orient(g.simplify(0.08, preserve_topology=True), sign=-1.0)
            if not isinstance(g, Polygon) or g.area < 2.5:
                continue
            ext = ring_to_list(g.exterior.coords)
            if len(ext) < 3:
                continue
            holes = []
            for h_ring in g.interiors:
                hr = ring_to_list(h_ring.coords)
                if len(hr) >= 3:
                    holes.append(hr)
            decks.append([ext, holes])
            total_inner_area += g.area
        if decks and total_inner_area >= poly.area * 0.16:
            return {
                "m": "mansard",
                "d": round(d, 2),
                "e": eave_pts if eave_pts != outer_pts else None,
                "k": decks,
            }

    return {"m": "parapet_terra", "e": eave_pts if eave_pts != outer_pts else None}


# 3. Compile all buildings!
compiled = []
stats = {
    "total": 0, "lod3": 0, "canopy": 0,
    "roof_hip": 0, "roof_mansard": 0, "roof_parapet_terra": 0, "roof_flat": 0,
    "party_edges": 0, "street_edges": 0, "exposed_edges": 0, "shops": 0,
}

for idx in poly_ids:
    poly = cleaned_polys[idx]
    bld = buildings[idx]
    st = styles[idx] if idx < len(styles) else None

    pts = ring_to_list(poly.exterior.coords)
    if len(pts) < 3:
        continue
    holes = []
    for h_ring in poly.interiors:
        hr = ring_to_list(h_ring.coords)
        if len(hr) >= 3:
            holes.append(hr)

    cx, cz = poly.centroid.x, poly.centroid.y
    dist_center = math.hypot(cx + 327.0, cz + 86.0)

    # Category, wall tint, roof material, pitched, height
    cat = "house"
    wall_key = "familyCream"
    roof_key = "roofTerra"
    pitched = 1
    h = float(bld.get("h") or 7.0)
    tint_hex = None

    if st and len(st) >= 5:
        cat = st[0]
        wall_key = st[1]
        roof_key = st[2]
        pitched = 1 if st[3] else 0
        h = float(st[4] or h)
        if len(st) >= 6 and isinstance(st[5], str) and st[5].startswith("#"):
            tint_hex = st[5]
    else:
        btype = (bld.get("t") or "").lower()
        if btype == "garage":
            cat, wall_key, roof_key, pitched, h = "garage", "garageWall", "roofBitumen", 0, 2.9
        elif h >= 12.0 or btype == "apartments":
            cat, wall_key, roof_key, pitched = "cinziak", "cinziakWarm", "roofBitumen", 0
        elif dist_center < 140:
            cat, wall_key, roof_key, pitched = "historic", "hist2", "roofTerra", 1
        else:
            cat, wall_key, roof_key, pitched, h = "house", "familyCream", "roofTerra", 1, min(6.8, h)

    # Apply 2026 LiDAR-scanned building heights (RS_notebook .las point clouds!)
    if str(idx) in LIDAR_OVERRIDES and idx not in HERO_PLASTER_OVERRIDES:
        lv = LIDAR_OVERRIDES[str(idx)]
        lh = float(lv.get("h", h))
        if cat == "garage":
            h = min(4.2, max(2.6, lh))
        elif 3.0 <= lh <= 36.0:
            h = round(lh, 2)
            stats["lidar_cal"] = stats.get("lidar_cal", 0) + 1

    # Apply curated Hlavné námestie colors & heights (clean, consistent, zero muddiness)
    if idx in HERO_PLASTER_OVERRIDES:
        tint_hex, roof_key, h, pitched = HERO_PLASTER_OVERRIDES[idx]
        cat = "historic"
    elif not tint_hex:
        tint_hex = DEFAULT_HEX.get(wall_key, "#eae2d2")

    # Never use legacy photo wall keys on OSM buildings!
    if wall_key == "laCubanaWall":
        wall_key = "svHistoric"

    # Canopy passthrough
    if cat == "canopy":
        gy = dem_height(cx, cz)
        compiled.append({
            "i": idx, "c": "canopy", "p": pts, "y0": round(gy, 2), "h": round(h, 2),
        })
        stats["canopy"] += 1
        stats["total"] += 1
        continue

    # Neighbor building query via Shapely STRtree (party wall detection!)
    search_box = poly.buffer(0.85)
    cand_idxs = bld_tree.query(search_box)
    neighbor_polys = []
    for ci in cand_idxs:
        nid = poly_ids[int(ci)]
        if nid != idx:
            neighbor_polys.append(poly_list[int(ci)])

    # Classify every exterior edge: bit 0 = party wall, bit 1 = street-facing
    n = len(pts)
    edge_flags = []
    street_ys = []
    all_ys = [dem_height(p[0], p[1]) for p in pts]
    min_y = min(all_ys)

    for i in range(n):
        x0, z0 = pts[i]
        x1, z1 = pts[(i + 1) % n]
        dx, dz = x1 - x0, z1 - z0
        seg = math.hypot(dx, dz)
        if seg < 0.05:
            edge_flags.append(1)
            continue
        mx, mz = (x0 + x1) * 0.5, (z0 + z1) * 0.5
        nx, nz = -dz / seg, dx / seg

        # Check party wall via exact Shapely overlap along the edge (handles long wings touching shorter neighbors!)
        is_party = False
        if neighbor_polys:
            edge_line = LineString([(x0, z0), (x1, z1)])
            edge_strip = edge_line.buffer(0.42, cap_style="flat")
            overlap_area = 0.0
            for npoly in neighbor_polys:
                if edge_strip.intersects(npoly):
                    overlap_area += edge_strip.intersection(npoly).area
            if overlap_area > seg * 0.24:
                is_party = True

        # Check street-facing: exposed wall with nearby road/plaza in outward direction
        is_street = False
        if not is_party and seg >= 2.6:
            probe_s = Point(mx + nx * 6.5, mz + nz * 6.5)
            r_cands = road_tree.query(probe_s.buffer(16.0))
            if len(r_cands) > 0:
                best_d = 999.0
                for rc in r_cands:
                    d = road_geoms[int(rc)].distance(Point(mx, mz))
                    if d < best_d:
                        best_d = d
                probe_in = Point(mx - nx * 4.5, mz - nz * 4.5)
                best_out = min(road_geoms[int(rc)].distance(probe_s) for rc in r_cands)
                best_in = min(road_geoms[int(rc)].distance(probe_in) for rc in r_cands)
                if best_d < 22.0 and best_out < best_in + 3.0:
                    is_street = True

        flag = (1 if is_party else 0) | (2 if is_street else 0)
        edge_flags.append(flag)
        if is_party:
            stats["party_edges"] += 1
        else:
            stats["exposed_edges"] += 1
            if is_street:
                stats["street_edges"] += 1
                street_ys.append(dem_height(mx, mz))

    # KEY FIX FOR FLOATING BUILDINGS ON SLOPES:
    # Anchor ground floor directly to the street-front elevation (never rear-courtyard maxY!)
    if street_ys:
        y_ground = sum(street_ys) / len(street_ys)
    else:
        y_ground = sum(all_ys) / len(all_ys)

    # Full 3D LoD3 architectural detail for downtown & main districts (within 560m of Hlavné námestie,
    # OR any historic/commercial/civic/tower building in town!)
    is_lod3 = 1 if (cat != "garage" and (dist_center < 560.0 or cat in ("historic", "commercial"))) else 0
    if is_lod3:
        stats["lod3"] += 1

    # Compute Shapely-verified roof geometry
    roof_info = compute_shapely_roof(poly, pts, edge_flags, bool(pitched), cat)
    stats[f"roof_{roof_info['m']}"] += 1

    rec = {
        "i": idx,
        "c": cat,
        "w": wall_key,
        "r": roof_key,
        "x": tint_hex,
        "l": is_lod3,
        "p": pts,
        "f": edge_flags,
        "y0": round(min_y, 2),
        "yg": round(y_ground, 2),
        "h": round(max(2.6 if cat == "garage" else 3.8, h), 2),
        "rf": roof_info,
    }
    if holes:
        rec["ho"] = holes
    if idx in DOWNTOWN_SHOPS:
        title, sub, bg, fg, has_balc = DOWNTOWN_SHOPS[idx]
        rec["s"] = [title, sub, bg, fg, 1 if has_balc else 0]
        stats["shops"] += 1

    compiled.append(rec)
    stats["total"] += 1

with open(OUT_PATH, "w") as f:
    json.dump(compiled, f, separators=(",", ":"))

sz_kb = os.path.getsize(OUT_PATH) / 1024.0
print(f"COMPILED {OUT_PATH} ({sz_kb:.1f} KB)")
print("STATS:", json.dumps(stats, indent=2))
