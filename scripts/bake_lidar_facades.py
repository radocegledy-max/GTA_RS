#!/usr/bin/env python3
"""Project measured LiDAR returns onto the facade planes of the game models."""
import argparse
import glob
import json
import math
import os
import time
import cv2
import laspy
import numpy as np
from PIL import Image
from build_scan_surfels import (calibrate_datum, dem_height_vec, in_scan_bounds,
                                krovak_to_game_fast)

# Exclude the identified camera/coat frame from future selections, even if a
# new export includes it in a different directory.
EXCLUDED_PANORAMAS = frozenset({'1778490737.304991.jpg'})


def scanner_in_foreground(rgb):
    """Flag a contiguous fluorescent patch reaching the lower part of a view.

    Check projections before averaging them with other views. This is a
    screening rule for the survey jacket, not a general person detector.
    """
    r, g, b = cv2.split(rgb.astype(np.float32))
    mask = ((g > 155) & (g-r > 18) & (g > b*1.65) & (r > b*1.15)).astype('uint8')
    threshold = max(30, mask.size * .003)
    if cv2.countNonZero(mask) < threshold:
        return False
    _, _, stats, _ = cv2.connectedComponentsWithStats(mask)
    h = mask.shape[0]
    return any(size >= threshold and height >= .11*h and top+height >= .76*h
               for _,top,_,height,size in stats[1:])

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLD_PATH = os.path.join(ROOT, "public/data/rs-buildings-3d.json")
ATLAS_DIR = os.path.join(ROOT, "public/textures/scan-atlases")
OUT_JSON = os.path.join(ROOT, "public/data/rs-scan-facades.json")
WALL_CACHE = os.path.join(ROOT, ".scan-work", "facade_acc")

PX_PER_M = 20.0   # 5 cm/pixel crisp architectural photography resolution!
MAX_WALL_W = 512
MAX_WALL_H = 256
GRID_CELL = 24.0  # Spatial hash cell size for fast wall lookup

def building_plans():
    """Use the game audit surface (+14 cm) for dynamically constructed western models."""
    with open(BLD_PATH) as f:
        models = json.load(f)
    with open(os.path.join(ROOT, "src/data/sobotka.json")) as f:
        west = json.load(f)
    with open(os.path.join(ROOT, "public/data/rs-city-audit.json")) as f:
        audit = {b["id"]: b for b in json.load(f)["buildings"]}
    # Source plans changed after the offline 3D export. Reproject from
    # the survey rather than transferring the legacy 60_0 strip.
    with open(os.path.join(ROOT, "src/data/hall-revisions.json")) as f:
        revised = {q['i']: q for q in json.load(f)}
    for model in models:
        i = model['i']
        if i in revised:
            row = audit[i]
            if row.get('buFootprint') != model['p'] or row['p'] != revised[i]['p']:
                raise ValueError(f"Rebuild city audit for revised hall {i}")
            model.update(p=row['p'], f=revised[i]['f'], c=row['category'],
                         yg=row['baseY']-.14, h=row['h'])
            continue
        if i not in (60, 3849, 4119, 4121, 5798, 5809):
            continue
        row = audit[i]
        p = row['p']
        if row.get('buFootprint') != model['p'] or len(p) != (5 if i==4119 else 4):
            raise ValueError(f"Rebuild city audit for updated footprint {i}")
        # 3849 now has the true outline 4..7 and no closed facade planes.
        # The two other indices are retained at the ends of the depot.
        flags = {60: [2, 0, 0, 0], 3849: [2, 2, 2, 0],
                 4119: [0,0,2,2,0], 4121: [0,0,2,0], 5798: [1, 0, 0, 1], 5809: [1, 1, 0, 0]}[i]
        model.update(p=p, f=flags, c=row['category'], yg=row['baseY']-.14, h=row['h'])
    depot = audit.get(6535)
    if not depot or len(depot['p']) != 9 or depot['category'] != 'industrial':
        raise ValueError("Rebuild city audit for the industrial hall at 2830/15")
    models.append(dict(i=6535, p=depot['p'], f=[1, 1, 0, 1, 1, 0, 0, 0, 0],
                       c=depot['category'], yg=depot['baseY']-.14, h=depot['h']))
    wing = audit.get(6536)
    if not wing or len(wing['p']) != 5 or wing['category'] != 'industrial':
        raise ValueError("Rebuild city audit for the industrial hall at 833/142–143")
    models.append(dict(i=6536, p=wing['p'], f=[2, 0, 0, 0, 1],
                       c=wing['category'], yg=wing['baseY']-.14, h=wing['h']))
    yard = audit.get(6537)
    if not yard or len(yard['p']) != 4 or yard['category'] != 'garage':
        raise ValueError("Rebuild city audit for Dostojevského C 428")
    models.append(dict(i=6537, p=yard['p'], f=[0, 0, 2, 0],
                       c=yard['category'], yg=yard['baseY']-.14, h=yard['h']))
    chapel = audit.get(6538)
    if not chapel or len(chapel['p']) != 17 or len(chapel.get('buFootprint', ())) != 6:
        raise ValueError("Rebuild city audit for the chapel at 494/36")
    models.append(dict(i=6538, p=chapel['p'], f=[2]+[0]*16,
                       c=chapel['category'], yg=chapel['baseY']-.14, h=chapel['h']))
    court = audit.get(6539)
    if not court or len(court['p']) != 9 or court['category'] != 'canopy':
        raise ValueError("Rebuild city audit for the industrial yard at 895/3")
    models.append(dict(i=6539, p=court['p'], f=[0,0,0,0,0,2,0,0,0],
                       c='canopy', yg=court['baseY'], h=court['h']))
    cover = audit.get(6540)
    if not cover or len(cover['p']) != 4 or cover['category'] != 'canopy':
        raise ValueError("Rebuild city audit for the canopy at 1670/13")
    models.append(dict(i=6540, p=cover['p'], f=[0,0,2,0],
                       c='canopy', yg=cover['baseY'], h=cover['h']))
    for i, flags in [(6541, [0,0,2,0]), (6542, [0,2,2,2])]:
        hall = audit.get(i)
        if not hall or len(hall['p']) != 4 or hall['category'] != 'industrial':
            raise ValueError(f"Rebuild city audit for industrial hall {i}")
        models.append(dict(i=i, p=hall['p'], f=flags, c='industrial',
                           yg=hall['baseY']-.14, h=hall['h']))
    with open(os.path.join(ROOT, "src/data/outer-halls.json")) as f:
        for record in json.load(f):
            i = record['i']
            hall = audit.get(i)
            category = ('canopy' if record.get('canopy') else
                        'ancillary' if i == 6574 else 'industrial')
            if not hall or hall['p'] != record['p'] or hall['category'] != category:
                raise ValueError(f"Rebuild city audit for outer hall {i}")
            yg = hall['baseY'] if category == 'canopy' else hall['baseY']-.14
            models.append(dict(i=i, p=hall['p'], f=record['f'], c=category, yg=yg, h=hall['h']))
    # The two parcels on Okružná have a single continuous roof. The
    # adjoining outbuilding is clipped to the two party walls of 1478/98.
    with open(os.path.join(ROOT, "src/data/okruzna121.json")) as f:
        house, shed = json.load(f)
    home = next(b for b in models if b['i'] == house['i'])
    for record, flags, category in [(house, home['f'], 'house'),
                                    (shed, [0,0,0,1,1,0,0], 'ancillary')]:
        row = audit.get(record['i'])
        if not row or row['p'] != [[round(v, 4) for v in pt] for pt in record['p']] or row['category'] != category:
            raise ValueError(f"Rebuild city audit for Okružná {record['i']}")
        values = dict(p=row['p'], f=flags, c=category, yg=row['baseY']-.14, h=row['h'])
        if record is house:
            if home['p'] != house['old'] or row.get('buFootprint') != home['p']:
                raise ValueError("Check original plan for Okružná C 38/2")
            home.update(values)
        else:
            models.append(dict(i=record['i'], **values))
    ids = {b["i"] for b in models}
    # Use the same winding and starting vertex as the game when it
    # creates the two garage models. The rear plane in the scan lies
    # beyond the registration polygon, hence modelPlane in wall-reviews.
    extra = {2104: ([[175.1,343.1],[177.6,344.7],[179.4,341.4],[176.9,339.8]], [0,1,0,0]),
             2107: ([[177.6,344.7],[179.9,346],[181.7,342.9],[179.4,341.4]], [0,0,0,1])}
    with open(os.path.join(ROOT, "src/data/mladeze131.json")) as f:
        garage, = [b for b in json.load(f) if b['i']==6576]
    extra[6576] = (garage['p'], [0]*len(garage['p']))
    for i, (p, flags) in extra.items():
        row = audit[i]
        category = 'ancillary' if i==6576 else 'garage'
        if i in ids or row['category']!=category or sorted(row['p'])!=sorted(
                [[round(x,4),round(z,4)] for x,z in p]):
            raise ValueError(f"Check garage plan for {i}")
        models.append(dict(i=i,p=p,f=flags,c=category,yg=row['baseY']-.14,h=row['h']))
        ids.add(i)
    for b in west:
        row = audit[b["i"]]
        source = row.get("buFootprint", row["p"])
        if b["i"] in ids or row["baseY"] is None or sorted(source) != sorted(b["p"]):
            raise ValueError(f"Stale Sobôtka footprint in city audit: {b['i']}")
        if b["i"] == 6139:
            # The city's 24 walls include the open yards. The original BU
            # polygon is for parcel linkage and has unrelated edge flags.
            if source != b["p"] or len(row["p"]) != 24:
                raise ValueError("Rebuild the city audit for Sobôtka 24")
            b = dict(b, p=row["p"], f=[], c=row["category"])
        models.append(dict(b, yg=row["baseY"] - .14, h=row["h"]))
        ids.add(b["i"])
    return models


def load_walls():
    blds = building_plans()
    walls = []
    for b in blds:
        if b.get("c") == "canopy":
            continue
        b_idx = int(b["i"])
        pts = b.get("p") or []
        if len(pts) < 3:
            continue
        flags = b.get("f") or []
        y_street = float(b["yg"]) + 0.14
        h = float(b["h"])
        if h < 2.2:
            continue
        for ei in range(len(pts)):
            fl = flags[ei] if ei < len(flags) else 0
            if (fl & 1) != 0:
                continue  # skip party walls
            x0, z0 = float(pts[ei][0]), float(pts[ei][1])
            x1, z1 = float(pts[(ei + 1) % len(pts)][0]), float(pts[(ei + 1) % len(pts)][1])
            dx, dz = x1 - x0, z1 - z0
            seg = math.hypot(dx, dz)
            if seg < 2.2:
                continue
            tx, tz = dx / seg, dz / seg
            nx, nz = -tz, tx  # exact outward normal matching buildings3d.js!
            pw = min(MAX_WALL_W, max(32, int(round(seg * PX_PER_M))))
            ph = min(MAX_WALL_H, max(32, int(round(h * PX_PER_M))))
            walls.append({
                "key": f"{b_idx}_{ei}",
                "b_idx": b_idx,
                "e_idx": ei,
                "x0": x0, "z0": z0, "x1": x1, "z1": z1,
                "tx": tx, "tz": tz, "nx": nx, "nz": nz,
                "seg": seg, "y0": y_street, "h": h,
                "pw": pw, "ph": ph,
                "minx": min(x0, x1) - 1.6, "maxx": max(x0, x1) + 1.6,
                "minz": min(z0, z1) - 1.6, "maxz": max(z0, z1) + 1.6,
            })
    return walls


def solve_kabsch_from_csvs(local_poses_csv, global_traj_csv):
    def load_ts_xyz(path):
        ts, pts = [], []
        with open(path) as f:
            for line in f:
                if not line.strip() or line.startswith("#") or line.startswith("timestamp"):
                    continue
                toks = line.replace(",", " ").split()
                nums = []
                for tk in toks:
                    try:
                        nums.append(float(tk))
                    except ValueError:
                        pass
                if len(nums) >= 4:
                    if nums[0] > 1.5e9:
                        ts.append(nums[0]); pts.append(nums[1:4])
                    elif len(nums) >= 5 and nums[1] > 1.5e9:
                        ts.append(nums[1]); pts.append(nums[2:5])
        idx = np.argsort(ts)
        return np.array(ts)[idx], np.array(pts)[idx]

    t_loc, p_loc = load_ts_xyz(local_poses_csv)
    t_glb, p_glb = load_ts_xyz(global_traj_csv)
    gx, gz = krovak_to_game_fast(p_glb[:, 0], p_glb[:, 1])
    p_game = np.column_stack([gx, p_glb[:, 2], gz])
    valid = (t_glb >= t_loc[0]) & (t_glb <= t_loc[-1])
    t_q, G = t_glb[valid], p_game[valid]
    L = np.column_stack([
        np.interp(t_q, t_loc, p_loc[:, 0]),
        np.interp(t_q, t_loc, p_loc[:, 1]),
        np.interp(t_q, t_loc, p_loc[:, 2]),
    ])
    cL, cG = L.mean(axis=0), G.mean(axis=0)
    U, _, Vt = np.linalg.svd((L - cL).T @ (G - cG))
    R = Vt.T @ U.T
    if np.linalg.det(R) < 0:
        Vt[-1, :] *= -1
        R = Vt.T @ U.T
    t = cG - R @ cL
    med_err = float(np.median(np.linalg.norm((L @ R.T + t) - G, axis=1)))
    print(f"  [KABSCH] matched={len(t_q)} poses, median 3D error={med_err:.3f}m", flush=True)
    assert med_err < 1.5, f"Bad Kabsch error {med_err}"
    return R, t


def bake_from_las(las_path, kabsch_json=None, local_poses=None, global_traj=None, scan_name=None, datum_offset=None):
    os.makedirs(WALL_CACHE, exist_ok=True)
    t0 = time.time()
    name = scan_name or os.path.basename(las_path)
    walls = load_walls()
    print(f"\n=== BAKING REAL 2026 FACADES FROM {name} ({os.path.getsize(las_path)/1e9:.2f} GB) ===", flush=True)

    with laspy.open(las_path) as reader:
        hdr = reader.header
        total_pts = hdr.point_count
        mins, maxs = hdr.mins, hdr.maxs

        mode, R, t = None, None, None
        if -400000 < mins[0] < -300000 and -1350000 < mins[1] < -1200000:
            mode = "krovak"
        elif kabsch_json:
            kd = json.load(open(kabsch_json))
            R = np.array(kd["R"], dtype=np.float64)
            t = np.array(kd["t"], dtype=np.float64)
            mode = "kabsch_krovak" if t[0] < -100000 else "kabsch"
        elif local_poses and global_traj:
            mode = "kabsch"
            R, t = solve_kabsch_from_csvs(local_poses, global_traj)
        else:
            raise ValueError(f"No CRS/Kabsch for {name}")

        # Quick calibration sample (RGB bit depth + exact ground datum offset)
        sx, sy, sz = [], [], []
        rgb_shift = None
        for ch in reader.chunk_iterator(500_000):
            cx = np.asarray(ch.x, dtype=np.float64)
            cy = np.asarray(ch.y, dtype=np.float64)
            cz = np.asarray(ch.z, dtype=np.float64)
            if rgb_shift is None:
                rgb_shift = 8 if int(np.max(ch.red)) > 255 else 0
            if mode == "krovak":
                gx, gz = krovak_to_game_fast(cx, cy); gy = cz
            elif mode == "kabsch_krovak":
                pts = np.column_stack([cx, cy, cz]) @ R.T + t
                gx, gz = krovak_to_game_fast(pts[:, 0], pts[:, 1]); gy = pts[:, 2]
            else:
                pts = np.column_stack([cx, cy, cz]) @ R.T + t
                gx, gy, gz = pts[:, 0], pts[:, 1], pts[:, 2]
            if datum_offset is not None:
                break
            idx = np.flatnonzero(in_scan_bounds(gx, gz) & np.isfinite(gy))[::5]
            if not len(idx):
                continue
            sx.append(gx[idx]); sy.append(gy[idx]); sz.append(gz[idx])
            if sum(map(len, sx)) >= 400_000:
                break
        if datum_offset is None:
            if not sx:
                return
            datum_offset = calibrate_datum(np.concatenate(sx), np.concatenate(sy),
                                           np.concatenate(sz), surface=.14)

        # Compute full scan game bounding box from header corners to pre-filter candidate walls!
        if mode == "krovak":
            bx0, bz0 = krovak_to_game_fast(np.array([mins[0], maxs[0], mins[0], maxs[0]]),
                                           np.array([mins[1], mins[1], maxs[1], maxs[1]]))
            scan_minx, scan_maxx = float(bx0.min()) - 5, float(bx0.max()) + 5
            scan_minz, scan_maxz = float(bz0.min()) - 5, float(bz0.max()) + 5
        else:
            corners = np.array([[x, y, z] for x in (mins[0], maxs[0]) for y in (mins[1], maxs[1]) for z in (mins[2], maxs[2])])
            p_c = corners @ R.T + t
            if mode == "kabsch_krovak":
                cx_c, cz_c = krovak_to_game_fast(p_c[:, 0], p_c[:, 1])
            else:
                cx_c, cz_c = p_c[:, 0], p_c[:, 2]
            scan_minx, scan_maxx = float(cx_c.min()) - 5, float(cx_c.max()) + 5
            scan_minz, scan_maxz = float(cz_c.min()) - 5, float(cz_c.max()) + 5

    active_walls = [
        w for w in walls
        if w["maxx"] >= scan_minx and w["minx"] <= scan_maxx and w["maxz"] >= scan_minz and w["minz"] <= scan_maxz
    ]
    print(f"  Scan Game BBox: X=[{scan_minx:.1f},{scan_maxx:.1f}] Z=[{scan_minz:.1f},{scan_maxz:.1f}] | {len(active_walls)} candidate walls | datum={datum_offset:.3f}m", flush=True)
    if not active_walls:
        return

    # Spatial grid cell -> list of active wall indices
    cell_walls = {}
    for wi, w in enumerate(active_walls):
        gx0 = int(math.floor(w["minx"] / GRID_CELL))
        gx1 = int(math.floor(w["maxx"] / GRID_CELL))
        gz0 = int(math.floor(w["minz"] / GRID_CELL))
        gz1 = int(math.floor(w["maxz"] / GRID_CELL))
        for cx_i in range(gx0, gx1 + 1):
            for cz_i in range(gz0, gz1 + 1):
                cell_walls.setdefault((cx_i, cz_i), []).append(wi)

    # First pass over raw .las: collect sparse d-samples per wall to lock onto exact LiDAR wall plane (d_median)
    # AND collect all wall-band points directly into compact per-wall buffers!
    # We keep 5 depth bins per wall pixel or store (u_idx, v_idx, d_mm, r, g, b) in chunked lists per wall!
    wall_pts = {wi: [] for wi in range(len(active_walls))}
    processed = 0

    with laspy.open(las_path) as reader:
        for ch in reader.chunk_iterator(4_000_000):
            cx = np.asarray(ch.x, dtype=np.float64)
            cy = np.asarray(ch.y, dtype=np.float64)
            cz = np.asarray(ch.z, dtype=np.float64)
            r = (np.asarray(ch.red, dtype=np.uint32) >> rgb_shift).astype(np.uint8)
            g = (np.asarray(ch.green, dtype=np.uint32) >> rgb_shift).astype(np.uint8)
            b = (np.asarray(ch.blue, dtype=np.uint32) >> rgb_shift).astype(np.uint8)
            processed += len(cx)

            if mode == "krovak":
                gx, gz = krovak_to_game_fast(cx, cy)
                gy = cz - datum_offset
            elif mode == "kabsch_krovak":
                pts = np.column_stack([cx, cy, cz]) @ R.T + t
                gx, gz = krovak_to_game_fast(pts[:, 0], pts[:, 1])
                gy = pts[:, 2] - datum_offset
            else:
                pts = np.column_stack([cx, cy, cz]) @ R.T + t
                gx, gy, gz = pts[:, 0], pts[:, 1] - datum_offset, pts[:, 2]

            # Filter dark uncolored returns & ground points below 0.15m
            dem_y = dem_height_vec(gx, gz)
            keep = in_scan_bounds(gx, gz) & ((gy - dem_y) > 0.10) & ((gy - dem_y) < 42.0) & ((r.astype(np.int32) + g + b) >= 18)
            if not np.any(keep):
                continue
            gx, gy, gz = gx[keep], gy[keep], gz[keep]
            r, g, b = r[keep], g[keep], b[keep]

            # Group points by 24m spatial grid cell
            cgx = np.floor(gx / GRID_CELL).astype(np.int32)
            cgz = np.floor(gz / GRID_CELL).astype(np.int32)
            cid = (cgx.astype(np.int64) << 32) | (cgz.astype(np.int64) & 0xFFFFFFFF)
            order = np.argsort(cid)
            cid_s = cid[order]
            gx, gy, gz = gx[order], gy[order], gz[order]
            r, g, b = r[order], g[order], b[order]
            cgx, cgz = cgx[order], cgz[order]

            breaks = np.flatnonzero(np.diff(cid_s)) + 1
            starts = np.concatenate([[0], breaks])
            ends = np.concatenate([breaks, [len(cid_s)]])

            for s_i, e_i in zip(starts, ends):
                wlist = cell_walls.get((int(cgx[s_i]), int(cgz[s_i])))
                if not wlist:
                    continue
                px = gx[s_i:e_i]; py = gy[s_i:e_i]; pz = gz[s_i:e_i]
                pr = r[s_i:e_i]; pg = g[s_i:e_i]; pb = b[s_i:e_i]

                for wi in wlist:
                    w = active_walls[wi]
                    # Fast AABB pre-mask
                    m = (
                        (px >= w["minx"]) & (px <= w["maxx"])
                        & (pz >= w["minz"]) & (pz <= w["maxz"])
                        & (py >= w["y0"] - 0.15) & (py <= w["y0"] + w["h"] + 0.5)
                    )
                    if not np.any(m):
                        continue
                    dx_p = px[m] - w["x0"]
                    dz_p = pz[m] - w["z0"]
                    u = dx_p * w["tx"] + dz_p * w["tz"]
                    d = dx_p * w["nx"] + dz_p * w["nz"]
                    in_band = (u >= 0.0) & (u < w["seg"]) & (d >= -1.2) & (d <= 1.5)
                    if not np.any(in_band):
                        continue
                    u_k = u[in_band]
                    v_k = py[m][in_band] - w["y0"]
                    d_k = d[in_band]
                    pu = np.clip(np.floor(u_k / w["seg"] * w["pw"]).astype(np.int32), 0, w["pw"] - 1)
                    pv = np.clip(np.floor((1.0 - v_k / w["h"]) * w["ph"]).astype(np.int32), 0, w["ph"] - 1)
                    # Store compact structured uint16/int16/uint8 block
                    pix = (pv * w["pw"] + pu).astype(np.uint32)
                    d_cm = np.clip(np.round(d_k * 100.0), -300, 300).astype(np.int16)
                    wall_pts[wi].append((pix, d_cm, pr[m][in_band], pg[m][in_band], pb[m][in_band]))

            if processed % 40_000_000 < 4_000_000:
                hit_w = sum(1 for lst in wall_pts.values() if lst)
                print(f"  ... {processed/1e6:.1f}M / {total_pts/1e6:.1f}M pts | {hit_w} walls hit ({time.time()-t0:.1f}s)", flush=True)

    # Rasterize & save clean per-wall RGB + coverage arrays to WALL_CACHE (merging with any prior scan!)
    baked = 0
    for wi, chunks in wall_pts.items():
        if not chunks:
            continue
        w = active_walls[wi]
        pix = np.concatenate([c[0] for c in chunks])
        if len(pix) < 400:
            continue
        d_cm = np.concatenate([c[1] for c in chunks])
        pr = np.concatenate([c[2] for c in chunks])
        pg = np.concatenate([c[3] for c in chunks])
        pb = np.concatenate([c[4] for c in chunks])

        # AUTO-SNAP TO EXACT REAL LIDAR WALL PLANE (eliminates foreground trees, parked cars & poles!)
        # Find mode of depth histogram in 8cm bins across [-120cm, +150cm]
        hist, edges = np.histogram(d_cm, bins=np.arange(-120, 156, 8))
        peak_bin = int(np.argmax(hist))
        d_wall = 0.5 * (edges[peak_bin] + edges[peak_bin + 1])
        # Front-layer architectural wall selection:
        #  - Reject anything > +28cm IN FRONT of d_wall (strips trees, parked cars, poles, pedestrians!)
        #  - Allow down to -110cm BEHIND d_wall (captures recessed glass windows, curtains, arched doorways!)
        #  - When a pixel has points on the front wall plane (±28cm), ONLY average those front-wall points;
        #    for recessed window/door pixels with 0 front-wall points, fall back cleanly to [-110cm, -28cm]!
        front_wall = (d_cm >= d_wall - 28.0) & (d_cm <= d_wall + 28.0)
        recessed = (d_cm >= d_wall - 110.0) & (d_cm < d_wall - 28.0)
        if np.sum(front_wall) < 350:
            continue

        npix = w["pw"] * w["ph"]
        pix_f = pix[front_wall]
        cnt = np.bincount(pix_f, minlength=npix).astype(np.uint32)
        sr = np.bincount(pix_f, weights=pr[front_wall].astype(np.uint32), minlength=npix).astype(np.uint64)
        sg = np.bincount(pix_f, weights=pg[front_wall].astype(np.uint32), minlength=npix).astype(np.uint64)
        sb = np.bincount(pix_f, weights=pb[front_wall].astype(np.uint32), minlength=npix).astype(np.uint64)

        # Fill ONLY empty front-wall pixels (recessed glass windows & arched portals!) from recessed returns
        if np.any(recessed):
            pix_r = pix[recessed]
            empty_front = cnt[pix_r] == 0
            if np.any(empty_front):
                pr_k = pix_r[empty_front]
                cnt_r = np.bincount(pr_k, minlength=npix).astype(np.uint32)
                sr_r = np.bincount(pr_k, weights=pr[recessed][empty_front].astype(np.uint32), minlength=npix).astype(np.uint64)
                sg_r = np.bincount(pr_k, weights=pg[recessed][empty_front].astype(np.uint32), minlength=npix).astype(np.uint64)
                sb_r = np.bincount(pr_k, weights=pb[recessed][empty_front].astype(np.uint32), minlength=npix).astype(np.uint64)
                take_r = (cnt == 0) & (cnt_r > 0)
                cnt[take_r] = cnt_r[take_r]
                sr[take_r] = sr_r[take_r]
                sg[take_r] = sg_r[take_r]
                sb[take_r] = sb_r[take_r]

        cov = float(np.count_nonzero(cnt)) / float(npix)
        if cov < 0.34:
            continue  # Skip grazing/barely-seen walls

        out_p = os.path.join(WALL_CACHE, f"w_{w['key']}.npz")
        if os.path.exists(out_p):
            prev = np.load(out_p)
            if prev["sr"].shape == sr.shape:
                sr = sr + prev["sr"]
                sg = sg + prev["sg"]
                sb = sb + prev["sb"]
                cnt = cnt + prev["cnt"]
        np.savez_compressed(out_p, sr=sr, sg=sg, sb=sb, cnt=cnt, pw=w["pw"], ph=w["ph"])
        baked += 1

    print(f"  DONE {name}: baked/updated {baked} real 2026 building facades in {time.time()-t0:.1f}s!", flush=True)


def restore_and_grade_wall(sr, sg, sb, cnt, pw, ph):
    """Restore occluded spots via Telea inpainting, strip sky-bleed, denoise & film-grade to 4K cinema look."""
    mask_valid = cnt > 0
    cov = float(np.count_nonzero(mask_valid)) / float(pw * ph)
    if cov < 0.50:
        return None, cov

    r = np.zeros(pw * ph, dtype=np.float32)
    g = np.zeros(pw * ph, dtype=np.float32)
    b = np.zeros(pw * ph, dtype=np.float32)
    r[mask_valid] = sr[mask_valid] / cnt[mask_valid]
    g[mask_valid] = sg[mask_valid] / cnt[mask_valid]
    b[mask_valid] = sb[mask_valid] / cnt[mask_valid]

    img = np.stack([r, g, b], axis=-1).reshape((ph, pw, 3))
    holes = (~mask_valid).reshape((ph, pw)).astype(np.uint8)

    # Strip sky-blue LiDAR colorization bleed in upper 24% of wall (near roof eaves)
    top_h = max(4, int(ph * 0.24))
    top_slice = img[:top_h]
    sky_bleed = (top_slice[:, :, 2] > top_slice[:, :, 0] + 20.0) & (top_slice[:, :, 2] > top_slice[:, :, 1] + 10.0) & (top_slice[:, :, 2] > 115.0)
    holes[:top_h] |= sky_bleed.astype(np.uint8)

    img_u8 = np.clip(np.round(img), 0, 255).astype(np.uint8)
    bgr = cv2.cvtColor(img_u8, cv2.COLOR_RGB2BGR)

    # Fill tiny & medium tree/car occlusions cleanly via OpenCV Telea inpainting
    if np.any(holes):
        bgr = cv2.inpaint(bgr, holes * 255, 5, cv2.INPAINT_TELEA)

    # Edge-preserving bilateral filter kills LiDAR salt-and-pepper grain while keeping windows RAZOR sharp!
    bgr = cv2.bilateralFilter(bgr, 5, 24, 24)

    # Gentle unsharp mask for crisp cinema architectural mullions & shop signs
    blur = cv2.GaussianBlur(bgr, (0, 0), 1.1)
    bgr = cv2.addWeighted(bgr, 1.38, blur, -0.38, 0)

    # Sunny May Hollywood color grade (subtle shadow lift + warm natural clarity)
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
    rgb[:, :, 0] = np.power(np.clip(rgb[:, :, 0], 0, 1), 0.91)
    rgb[:, :, 1] = np.power(np.clip(rgb[:, :, 1], 0, 1), 0.91)
    rgb[:, :, 2] = np.power(np.clip(rgb[:, :, 2], 0, 1), 0.93)
    luma = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
    rgb = np.clip(luma[:, :, None] + (rgb - luma[:, :, None]) * 1.12, 0.0, 1.0)
    return np.clip(np.round(rgb * 255.0), 0, 255).astype(np.uint8), cov


def pack_atlases(atlas_size=2048):
    os.makedirs(ATLAS_DIR, exist_ok=True)
    for old in glob.glob(os.path.join(ATLAS_DIR, "atlas_*.jpg")):
        os.remove(old)

    npz_files = sorted(glob.glob(os.path.join(WALL_CACHE, "w_*.npz")))
    print(f"\n=== PACKING {len(npz_files)} BAKED REAL 2026 FACADES INTO {atlas_size}x{atlas_size} ATLASES ===", flush=True)

    restored = []
    for p in npz_files:
        key = os.path.basename(p)[2:-4]  # <b_idx>_<e_idx>
        try:
            d = np.load(p)
            pw, ph = int(d["pw"]), int(d["ph"])
            img, cov = restore_and_grade_wall(d["sr"], d["sg"], d["sb"], d["cnt"], pw, ph)
        except Exception:
            continue
        if img is None:
            continue
        photo = os.path.join(WALL_CACHE, f"photo_{key}.npy")
        if os.path.exists(photo):
            img = np.load(photo)
        restored.append((ph, pw, key, img, cov))

    # Sort tallest first for tight shelf bin-packing
    restored.sort(key=lambda x: (-x[0], -x[1]))

    atlases = []
    mapping = {}  # "<b_idx>_<e_idx>" -> [atlasIdx, u0, v0, u1, v1]
    PAD = 3

    cur_img = np.full((atlas_size, atlas_size, 3), 185, dtype=np.uint8)
    cur_idx = 0
    x, y, row_h = PAD, PAD, 0

    def flush_atlas():
        nonlocal cur_img, cur_idx, x, y, row_h
        fname = f"atlas_{cur_idx:02d}.jpg"
        fpath = os.path.join(ATLAS_DIR, fname)
        Image.fromarray(cur_img).save(fpath, "JPEG", quality=88, optimize=True)
        atlases.append(fname)
        print(f"  Saved {fname} ({os.path.getsize(fpath)/1024:.0f} KB)", flush=True)
        cur_idx += 1
        cur_img = np.full((atlas_size, atlas_size, 3), 185, dtype=np.uint8)
        x, y, row_h = PAD, PAD, 0

    for ph, pw, key, img, cov in restored:
        if x + pw + PAD > atlas_size:
            x = PAD
            y += row_h + PAD
            row_h = 0
        if y + ph + PAD > atlas_size:
            flush_atlas()
        # Bleed 1px edge border into padding to prevent bilinear mipmap seam bleeding!
        cur_img[y:y+ph, x:x+pw] = img
        cur_img[y-1, x:x+pw] = img[0]
        cur_img[y+ph, x:x+pw] = img[-1]
        cur_img[y:y+ph, x-1] = img[:, 0]
        cur_img[y:y+ph, x+pw] = img[:, -1]

        # Three.js UV convention: V=0 at bottom of image, V=1 at top of image!
        u0 = (x + 0.5) / atlas_size
        u1 = (x + pw - 0.5) / atlas_size
        v_top = 1.0 - (y + 0.5) / atlas_size
        v_bot = 1.0 - (y + ph - 0.5) / atlas_size
        mapping[key] = [cur_idx, round(u0, 5), round(v_bot, 5), round(u1, 5), round(v_top, 5)]

        x += pw + PAD
        row_h = max(row_h, ph)

    if restored and (x > PAD or y > PAD):
        flush_atlas()

    out_data = {
        "version": 1,
        "atlasSize": atlas_size,
        "atlases": atlases,
        "facades": mapping,
    }
    with open(OUT_JSON, "w") as f:
        json.dump(out_data, f, separators=(",", ":"))
    print(f"=== PACKED {len(mapping)} REAL 2026 SCANNED BUILDING FACADES into {len(atlases)} atlases -> {OUT_JSON} ===", flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bake", help="Path to .las file to bake facades from")
    ap.add_argument("--name", help="Display scan name")
    ap.add_argument("--kabsch", help="Path to Kabsch JSON")
    ap.add_argument("--local-poses", help="Path to local poses.csv")
    ap.add_argument("--global-traj", help="Path to global img_traj.csv")
    ap.add_argument("--pack", action="store_true", help="Pack all cached baked facades into 2048x2048 JPEG atlases")
    ap.add_argument("--reset", action="store_true", help="Clear facade cache first")
    args = ap.parse_args()

    if args.reset and os.path.isdir(WALL_CACHE):
        for p in glob.glob(os.path.join(WALL_CACHE, "*.npz")):
            os.remove(p)
        print("Cleared facade cache.", flush=True)
    if args.bake:
        bake_from_las(
            args.bake,
            kabsch_json=args.kabsch,
            local_poses=args.local_poses,
            global_traj=args.global_traj,
            scan_name=args.name,
        )
    if args.pack:
        pack_atlases()


if __name__ == "__main__":
    main()
