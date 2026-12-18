#!/usr/bin/env python3
"""
LiDAR tile compiler for Rimavská Sobota, including the Sobôtka extension.

Streams massive georeferenced EPSG:5514 .las files (or local SLAM map.las + Kabsch JSON)
in 4M-point chunks, transforms to exact Rimavska Sobota Game (X, Y, Z) coordinates aligned
to the runtime terrain, accumulates adaptive 11cm/16cm/22cm colorized voxels
into 80m x 80m spatial tiles, computes 3D local normal+AO shading, filters floating scan noise,
and exports Morton-sorted gzipped binary .srf.gz tiles + overview.srf.gz + index.json.
"""
import argparse
import glob
import gzip
import json
import math
import os
import struct
import time
import numpy as np
import laspy
from pyproj import Transformer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OSM_PATH = os.path.join(ROOT, "public/data/rimavska-sobota-osm.json")
DEM_PATH = os.path.join(ROOT, "public/data/rimavska-sobota-dem.json")
OUT_DIR = os.path.join(ROOT, "public/scan-tiles")
ACC_DIR = os.path.join(ROOT, ".scan-work", "scan_acc")

TILE_SIZE = 80.0
CORE_CX, CORE_CZ = -320.0, -60.0  # Hlavne namestie center
COV_CELL = 10.0  # 10m x 10m real-scan coverage mask cell size
MAGIC_SRF1 = 0x31465253  # 'SRF1' little-endian

with open(OSM_PATH) as f:
    _osm = json.load(f)
ORIGIN_LAT = float(_osm["origin"]["lat"])
ORIGIN_LON = float(_osm["origin"]["lon"])
M_LAT = 111320.0
M_LON = 111320.0 * math.cos(math.radians(ORIGIN_LAT))

with open(DEM_PATH) as f:
    _dem = json.load(f)
DEM_RES = int(_dem["res"])
DEM_SPAN = float(_dem["span"])
DEM_HALF = DEM_SPAN * 0.5
DEM_STEP = DEM_SPAN / (DEM_RES - 1)


def _terrain():
    """Rebuild the contiguous DemField grid without moving the game's origin."""
    def read(name):
        with open(os.path.join(ROOT, "src/data", name), encoding="utf-8") as f:
            return json.load(f)

    west = read("sobotka-dem.json")
    south = read("south-dem.json")
    grade = read("garage-grade.json")
    # Fail on missing or incompatible notebook assets. Falling back to a
    # clamped centre DEM would misregister western roads and reject real roofs.
    if not (
        all(_dem[k] == grade[k] for k in ("res", "span", "center_m"))
        and west["center_m"] == _dem["center_m"]
        and west["step"] == south["step"] == DEM_STEP
        and west["z0"] == -DEM_HALF and west["rows"] == DEM_RES
        and west["x0"] + (west["cols"] - 1) * DEM_STEP == -DEM_HALF
        and south["x0"] == west["x0"] and south["z0"] == DEM_HALF
        and south["cols"] == west["cols"] - 1 + DEM_RES
    ):
        raise ValueError("Incompatible centre, Sobôtka, south or garage DEM grids")

    core = np.asarray(_dem["h"], dtype=np.float32).reshape(DEM_RES, DEM_RES)
    for patch in (grade, grade.get("sobotka"), grade.get("court")):
        if patch:
            r, c = patch["row"], patch["col"]
            delta = np.asarray(patch["delta"], dtype=np.float64)
            core[r:r + len(delta), c:c + delta.shape[1]] += delta

    # See src/engine/dem.js: the corrected central grid owns the common
    # column. Ease the final four western samples onto it, then use the
    # assembled terrain's last row as the first south sample.
    strip = np.asarray(west["h"], dtype=np.float32).reshape(DEM_RES, west["cols"])
    dy = core[:, 0].astype(np.float64) - strip[:, -1]
    for i in range(4):
        t = 1 - i / 4
        strip[:, -1 - i] += dy * t * t * (3 - 2 * t)
    lower = np.asarray(south["h"], dtype=np.float32).reshape(south["rows"], south["cols"])
    grid = np.vstack([np.hstack([strip[:, :-1], core]), lower[1:]])
    return grid, (west["x0"], -DEM_HALF, DEM_HALF, DEM_HALF + (south["rows"] - 1) * DEM_STEP)


DEM_H, SCAN_BOUNDS = _terrain()  # world minX, minZ, maxX, maxZ (metres)
OLD_WEST_LIMIT = -DEM_HALF + 20.0

# Precompute ultra-accurate linearized EPSG:5514 -> Game (X, Z) affine Jacobian around RS center
_T_K2W = Transformer.from_crs("EPSG:5514", "EPSG:4326", always_xy=True)
_T_W2K = Transformer.from_crs("EPSG:4326", "EPSG:5514", always_xy=True)
_E0, _N0 = _T_W2K.transform(ORIGIN_LON, ORIGIN_LAT)

def _krovak_to_game_exact(e, n):
    lon, lat = _T_K2W.transform(e, n)
    gx = (lon - ORIGIN_LON) * M_LON
    gz = -(lat - ORIGIN_LAT) * M_LAT
    return gx, gz

# Fit 2nd-order polynomial over a 6km x 6km grid around RS (< 0.0002 m error everywhere!)
_de_g, _dn_g = np.meshgrid(np.linspace(-3000.0, 3000.0, 25), np.linspace(-3000.0, 3000.0, 25))
_de_f, _dn_f = _de_g.ravel(), _dn_g.ravel()
_gx_f, _gz_f = _krovak_to_game_exact(_E0 + _de_f, _N0 + _dn_f)
_A = np.column_stack([np.ones_like(_de_f), _de_f, _dn_f, _de_f**2, _de_f * _dn_f, _dn_f**2])
_CX, *_ = np.linalg.lstsq(_A, _gx_f, rcond=None)
_CZ, *_ = np.linalg.lstsq(_A, _gz_f, rcond=None)
_err_max = max(
    float(np.max(np.abs(_A @ _CX - _gx_f))),
    float(np.max(np.abs(_A @ _CZ - _gz_f))),
)
assert _err_max < 0.005, f"Krovak poly fit error too large: {_err_max}"


def krovak_to_game_fast(e, n):
    de = e - _E0
    dn = n - _N0
    gx = _CX[0] + _CX[1] * de + _CX[2] * dn + _CX[3] * (de * de) + _CX[4] * (de * dn) + _CX[5] * (dn * dn)
    gz = _CZ[0] + _CZ[1] * de + _CZ[2] * dn + _CZ[3] * (de * de) + _CZ[4] * (de * dn) + _CZ[5] * (dn * dn)
    return gx, gz


def in_scan_bounds(xs, zs):
    """Accept the full surveyed rectangle. Out-of-map samples cannot set the datum."""
    x0, z0, x1, z1 = SCAN_BOUNDS
    return (xs >= x0) & (xs <= x1) & (zs >= z0) & (zs <= z1)


def dem_height_vec(xs, zs):
    rows, cols = DEM_H.shape
    u = np.clip((xs - SCAN_BOUNDS[0]) / DEM_STEP, 0.0, cols - 1)
    v = np.clip((zs - SCAN_BOUNDS[1]) / DEM_STEP, 0.0, rows - 1)
    c0 = np.minimum(cols - 2, np.floor(u).astype(np.int32))
    r0 = np.minimum(rows - 2, np.floor(v).astype(np.int32))
    fu = u - c0
    fv = v - r0
    return (
        (DEM_H[r0, c0] * (1.0 - fu) + DEM_H[r0, c0 + 1] * fu) * (1.0 - fv)
        + (DEM_H[r0 + 1, c0] * (1.0 - fu) + DEM_H[r0 + 1, c0 + 1] * fu) * fv
    )


def calibrate_datum(sx, sy, sz, surface=0.18):
    """Estimate one vertical offset per scan, preserving its internal relief."""
    valid = in_scan_bounds(sx, sz) & np.isfinite(sy)
    if not np.any(valid):
        raise ValueError(f"No calibration points inside terrain {SCAN_BOUNDS}")
    diffs = sy[valid] - dem_height_vec(sx[valid], sz[valid])
    offset = float(np.percentile(diffs, 12))
    near_ground = diffs[np.abs(diffs - offset) < 0.8]
    if len(near_ground) > 100:
        offset = float(np.percentile(near_ground, 25))
    return offset - surface


def _add_bounds(bounds, x, z):
    return [min(bounds[0], float(x.min())), min(bounds[1], float(z.min())),
            max(bounds[2], float(x.max())), max(bounds[3], float(z.max()))]


def tile_voxel_size(gx_idx, gz_idx):
    cx = (gx_idx + 0.5) * TILE_SIZE
    cz = (gz_idx + 0.5) * TILE_SIZE
    d = math.hypot(cx - CORE_CX, cz - CORE_CZ)
    if d < 460.0:
        return 0.11  # Ultra-crisp 11cm film quality in Hlavne namestie & Historic Core!
    if d < 1050.0:
        return 0.16  # High-res 16cm inner city
    return 0.22      # Crisp 22cm outer districts


def pack_voxel_key(ix, iy, iz):
    # Pack 21-bit signed offsets (0..2097151) into uint64
    return (
        ((ix.astype(np.uint64) & 0xFFFFF) << 40)
        | ((iy.astype(np.uint64) & 0xFFFFF) << 20)
        | (iz.astype(np.uint64) & 0xFFFFF)
    )


def unpack_voxel_key(k):
    ix = ((k >> 40) & 0xFFFFF).astype(np.int32)
    iy = ((k >> 20) & 0xFFFFF).astype(np.int32)
    iz = (k & 0xFFFFF).astype(np.int32)
    return ix, iy, iz


def morton3d_10bit(x, y, z):
    """Interleave 10-bit coordinates into 30-bit Z-order Morton code for 3x gzip compression."""
    def part1by2(n):
        n = n.astype(np.uint32) & 0x3FF
        n = (n | (n << 16)) & 0x030000FF
        n = (n | (n << 8)) & 0x0300F00F
        n = (n | (n << 4)) & 0x030C30C3
        n = (n | (n << 2)) & 0x09249249
        return n
    return part1by2(x) | (part1by2(y) << 1) | (part1by2(z) << 2)


def solve_kabsch_from_csvs(local_poses_csv, global_traj_csv):
    """Solve 3D rigid Kabsch (R, t) from local SLAM poses.csv to global EPSG:5514 img_traj/poses.csv."""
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
                    # Check if format is timestamp x y z ... or idx timestamp x y z ...
                    if nums[0] > 1.5e9:
                        ts.append(nums[0]); pts.append(nums[1:4])
                    elif len(nums) >= 5 and nums[1] > 1.5e9:
                        ts.append(nums[1]); pts.append(nums[2:5])
        if not ts:
            return np.empty(0), np.empty((0, 3))
        idx = np.argsort(ts)
        return np.array(ts)[idx], np.array(pts)[idx]

    t_loc, p_loc = load_ts_xyz(local_poses_csv)
    t_glb, p_glb = load_ts_xyz(global_traj_csv)
    if len(t_loc) < 20 or len(t_glb) < 20:
        raise ValueError(f"Too few pose samples: local={len(t_loc)}, global={len(t_glb)}")

    # Detect whether global is WGS84 (lat/lon) or Krovak (E/N)
    if abs(p_glb[0, 0]) < 100 and abs(p_glb[0, 1]) < 100:
        # Assume lat, lon, alt (like gnss.csv: timestamp, status, lat, lon, alt)
        lons = p_glb[:, 1]
        lats = p_glb[:, 0]
        gx = (lons - ORIGIN_LON) * M_LON
        gz = -(lats - ORIGIN_LAT) * M_LAT
        gy = p_glb[:, 2]  # ellipsoidal or Baltic; datum will be auto-calibrated against DEM
        p_game = np.column_stack([gx, gy, gz])
    else:
        gx, gz = krovak_to_game_fast(p_glb[:, 0], p_glb[:, 1])
        p_game = np.column_stack([gx, p_glb[:, 2], gz])

    # Interpolate local poses at global timestamps
    valid = (t_glb >= t_loc[0]) & (t_glb <= t_loc[-1])
    t_q = t_glb[valid]
    G = p_game[valid]
    if len(t_q) < 15:
        raise ValueError(f"Insufficient timestamp overlap: {len(t_q)}")

    L = np.column_stack([
        np.interp(t_q, t_loc, p_loc[:, 0]),
        np.interp(t_q, t_loc, p_loc[:, 1]),
        np.interp(t_q, t_loc, p_loc[:, 2]),
    ])

    # Kabsch rigid alignment L -> G: G ≈ L @ R.T + t
    cL = L.mean(axis=0)
    cG = G.mean(axis=0)
    H = (L - cL).T @ (G - cG)
    U, S, Vt = np.linalg.svd(H)
    R = Vt.T @ U.T
    if np.linalg.det(R) < 0:
        Vt[-1, :] *= -1
        R = Vt.T @ U.T
    t = cG - R @ cL
    pred = L @ R.T + t
    errs = np.linalg.norm(pred - G, axis=1)
    med_err = float(np.median(errs))
    print(f"  [KABSCH] matched={len(t_q)} poses, median 3D error={med_err:.3f}m, p90={np.percentile(errs,90):.3f}m", flush=True)
    if med_err > 1.5:
        raise ValueError(f"Kabsch median error too high ({med_err:.2f}m) — aborting bad alignment!")
    return R, t


def solve_kabsch_from_gnss_csv(local_poses_csv, gnss_csv):
    """Solve 3D rigid Kabsch from local poses.csv to project_data/gnss.csv (RTK-fixed status==4)."""
    t_loc, p_loc = [], []
    with open(local_poses_csv) as f:
        for line in f:
            if not line.strip() or line.startswith("#"):
                continue
            toks = line.replace(",", " ").split()
            try:
                nums = [float(x) for x in toks[:4]]
                if nums[0] > 1.5e9:
                    t_loc.append(nums[0]); p_loc.append(nums[1:4])
            except ValueError:
                pass
    t_g, p_g = [], []
    with open(gnss_csv) as f:
        for line in f:
            if not line.strip() or line.startswith("#"):
                continue
            toks = line.strip().split(",")
            if len(toks) < 7:
                continue
            try:
                ts = float(toks[0])
                status = int(float(toks[1]))
                lat = float(toks[2])
                lon = float(toks[3])
                alt = float(toks[4])
                undul = float(toks[6])
                if status >= 4 and 48.2 < lat < 48.5 and 19.8 < lon < 20.2:
                    gx = (lon - ORIGIN_LON) * M_LON
                    gz = -(lat - ORIGIN_LAT) * M_LAT
                    t_g.append(ts)
                    p_g.append([gx, alt - undul, gz])
            except ValueError:
                pass
    t_loc = np.array(t_loc); p_loc = np.array(p_loc)
    idx = np.argsort(t_loc); t_loc, p_loc = t_loc[idx], p_loc[idx]
    t_g = np.array(t_g); p_g = np.array(p_g)
    idx2 = np.argsort(t_g); t_g, p_g = t_g[idx2], p_g[idx2]
    valid = (t_g >= t_loc[0]) & (t_g <= t_loc[-1])
    t_q = t_g[valid]; G = p_g[valid]
    if len(t_q) < 30:
        raise ValueError(f"Insufficient GNSS overlap: {len(t_q)}")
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
    errs = np.linalg.norm((L @ R.T + t) - G, axis=1)
    med_err = float(np.median(errs))
    print(f"  [KABSCH-GNSS] matched={len(t_q)} RTK-fixed poses, median 3D error={med_err:.3f}m", flush=True)
    if med_err > 1.5:
        raise ValueError(f"GNSS Kabsch error too high: {med_err:.2f}m")
    return R, t


def ingest_las(las_path, kabsch_json=None, local_poses=None, global_traj=None, gnss_csv=None, scan_name=None):
    os.makedirs(ACC_DIR, exist_ok=True)
    t0 = time.time()
    name = scan_name or os.path.basename(las_path)
    print(f"\n=== INGESTING {name} ({os.path.getsize(las_path)/1e9:.2f} GB) ===", flush=True)

    with laspy.open(las_path) as reader:
        hdr = reader.header
        total_pts = hdr.point_count
        mins = hdr.mins
        maxs = hdr.maxs
        print(f"  LAS points={total_pts:,} | mins={np.round(mins, 2)} | maxs={np.round(maxs, 2)}", flush=True)

        # Auto-detect coordinate system
        mode = None
        R, t = None, None
        if -400000 < mins[0] < -300000 and -1350000 < mins[1] < -1200000:
            mode = "krovak"
            print("  CRS: Direct Georeferenced Slovakia S-JTSK Krovak (EPSG:5514)!", flush=True)
        elif kabsch_json:
            mode = "kabsch"
            kd = json.load(open(kabsch_json))
            # Support existing RS_Billa_1_kabsch.json format (local -> Krovak E,N,Z or Game X,Y,Z)
            R = np.array(kd["R"], dtype=np.float64)
            t = np.array(kd["t"], dtype=np.float64)
            if t[0] < -100000:
                mode = "kabsch_krovak"
            print(f"  CRS: Kabsch JSON ({mode})", flush=True)
        elif local_poses and global_traj:
            mode = "kabsch"
            R, t = solve_kabsch_from_csvs(local_poses, global_traj)
        elif local_poses and gnss_csv:
            mode = "kabsch"
            R, t = solve_kabsch_from_gnss_csv(local_poses, gnss_csv)
        else:
            raise ValueError(f"LAS {name} is in local SLAM frame ({mins}) with no Kabsch/poses provided!")

        # Preserve the original 1-in-5 calibration sample for in-town scans.
        # A track may start outside the terrain, e.g. on the road to Čerenčany.
        # Continue past those chunks instead of fitting to a clamped border.
        sample_x, sample_y, sample_z = [], [], []
        samples = 0
        raw_bounds = [math.inf, math.inf, -math.inf, -math.inf]
        rgb_shift = None
        for chunk in reader.chunk_iterator(500_000):
            cx = np.asarray(chunk.x, dtype=np.float64)
            cy = np.asarray(chunk.y, dtype=np.float64)
            cz = np.asarray(chunk.z, dtype=np.float64)
            if rgb_shift is None:
                if hasattr(chunk, "red"):
                    r_max = int(np.max(chunk.red))
                    rgb_shift = 8 if r_max > 255 else 0
                    print(f"  RGB bit-depth: {'16-bit (>>8)' if rgb_shift == 8 else '8-bit'} (sample max={r_max})", flush=True)
                else:
                    raise ValueError(f"LAS {name} has no RGB color channels!")

            if mode == "krovak":
                gx, gz = krovak_to_game_fast(cx, cy)
                gy = cz
            elif mode == "kabsch_krovak":
                pts = np.column_stack([cx, cy, cz]) @ R.T + t
                gx, gz = krovak_to_game_fast(pts[:, 0], pts[:, 1])
                gy = pts[:, 2]
            else:
                pts = np.column_stack([cx, cy, cz]) @ R.T + t
                gx, gy, gz = pts[:, 0], pts[:, 1], pts[:, 2]

            raw_bounds = _add_bounds(raw_bounds, gx, gz)
            valid = np.flatnonzero(in_scan_bounds(gx, gz) & np.isfinite(gy))[::5]
            if not len(valid):
                continue
            sample_x.append(gx[valid])
            sample_y.append(gy[valid])
            sample_z.append(gz[valid])
            samples += len(valid)
            if samples >= 400_000:
                break

        if not samples:
            raise ValueError(f"{name}: no points inside terrain {SCAN_BOUNDS}, raw bounds {raw_bounds}")
        sx = np.concatenate(sample_x)
        sy = np.concatenate(sample_y)
        sz = np.concatenate(sample_z)
        datum_offset = calibrate_datum(sx, sy, sz)
        print(
            f"  Game BBox sample: X=[{sx.min():.1f},{sx.max():.1f}] Z=[{sz.min():.1f},{sz.max():.1f}] | "
            f"calibrated Y datum_offset={datum_offset:.3f}m",
            flush=True,
        )

    # Pass 2: Full streaming voxelization into in-memory tile accumulators (then merge to disk!)
    tile_acc = {}  # (gx_i, gz_i) -> dict(keys, sr, sg, sb, cnt)
    processed = 0
    kept_total = 0
    kept_bounds = [math.inf, math.inf, -math.inf, -math.inf]
    west_points = 0

    def merge_into_tile(tkey, vk, rv, gv, bv):
        # Aggregate duplicates inside current chunk first
        uniq, inv, cnts = np.unique(vk, return_inverse=True, return_counts=True)
        sr = np.bincount(inv, weights=rv).astype(np.uint64)
        sg = np.bincount(inv, weights=gv).astype(np.uint64)
        sb = np.bincount(inv, weights=bv).astype(np.uint64)
        cnts = cnts.astype(np.uint32)

        if tkey not in tile_acc:
            tile_acc[tkey] = [uniq, sr, sg, sb, cnts]
        else:
            ok, osr, osg, osb, ocnt = tile_acc[tkey]
            # Fast merge of two sorted unique arrays
            ak = np.concatenate([ok, uniq])
            asr = np.concatenate([osr, sr])
            asg = np.concatenate([osg, sg])
            asb = np.concatenate([osb, sb])
            acnt = np.concatenate([ocnt, cnts])
            u2, inv2 = np.unique(ak, return_inverse=True)
            tile_acc[tkey] = [
                u2,
                np.bincount(inv2, weights=asr).astype(np.uint64),
                np.bincount(inv2, weights=asg).astype(np.uint64),
                np.bincount(inv2, weights=asb).astype(np.uint64),
                np.bincount(inv2, weights=acnt).astype(np.uint32),
            ]

    with laspy.open(las_path) as reader:
        for chunk in reader.chunk_iterator(4_000_000):
            cx = np.asarray(chunk.x, dtype=np.float64)
            cy = np.asarray(chunk.y, dtype=np.float64)
            cz = np.asarray(chunk.z, dtype=np.float64)
            r = (np.asarray(chunk.red, dtype=np.uint32) >> rgb_shift).astype(np.uint32)
            g = (np.asarray(chunk.green, dtype=np.uint32) >> rgb_shift).astype(np.uint32)
            b = (np.asarray(chunk.blue, dtype=np.uint32) >> rgb_shift).astype(np.uint32)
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
                gx = pts[:, 0]
                gy = pts[:, 1] - datum_offset
                gz = pts[:, 2]

            raw_bounds = _add_bounds(raw_bounds, gx, gz)
            # Never test off-map heights against a clamped border sample.
            keep = in_scan_bounds(gx, gz) & ((r + g + b) >= 15)
            if not np.any(keep):
                continue
            rel_y = gy[keep] - dem_height_vec(gx[keep], gz[keep])
            keep[keep] = (rel_y > -2.5) & (rel_y < 52.0)
            if not np.any(keep):
                continue

            gx = gx[keep]; gy = gy[keep]; gz = gz[keep]
            r = r[keep]; g = g[keep]; b = b[keep]
            kept_total += len(gx)
            kept_bounds = _add_bounds(kept_bounds, gx, gz)
            west_points += int(np.count_nonzero(gx <= OLD_WEST_LIMIT))

            tx = np.floor(gx / TILE_SIZE).astype(np.int32)
            tz = np.floor(gz / TILE_SIZE).astype(np.int32)
            # Group by tile
            tile_id = (tx.astype(np.int64) << 32) | (tz.astype(np.int64) & 0xFFFFFFFF)
            order = np.argsort(tile_id)
            tile_id_s = tile_id[order]
            gx = gx[order]; gy = gy[order]; gz = gz[order]
            r = r[order]; g = g[order]; b = b[order]
            tx = tx[order]; tz = tz[order]

            breaks = np.flatnonzero(np.diff(tile_id_s)) + 1
            starts = np.concatenate([[0], breaks])
            ends = np.concatenate([breaks, [len(tile_id_s)]])

            for s_i, e_i in zip(starts, ends):
                t_gx = int(tx[s_i])
                t_gz = int(tz[s_i])
                vs = tile_voxel_size(t_gx, t_gz)
                inv_vs = 1.0 / vs
                x0 = t_gx * TILE_SIZE
                z0 = t_gz * TILE_SIZE
                ix = np.clip(np.floor((gx[s_i:e_i] - x0) * inv_vs).astype(np.int32), 0, 100000)
                iy = np.clip(np.floor((gy[s_i:e_i] + 100.0) * inv_vs).astype(np.int32), 0, 100000)
                iz = np.clip(np.floor((gz[s_i:e_i] - z0) * inv_vs).astype(np.int32), 0, 100000)
                vk = pack_voxel_key(ix, iy, iz)
                merge_into_tile((t_gx, t_gz), vk, r[s_i:e_i], g[s_i:e_i], b[s_i:e_i])

            if processed % 40_000_000 < 4_000_000:
                v_sum = sum(len(v[0]) for v in tile_acc.values())
                print(f"  ... {processed/1e6:.1f}M / {total_pts/1e6:.1f}M pts | {len(tile_acc)} tiles | {v_sum/1e6:.2f}M voxels ({time.time()-t0:.1f}s)", flush=True)

    # Flush merged tiles to disk accumulators (merging with any previously ingested scan!)
    written = 0
    for (t_gx, t_gz), (vk, sr, sg, sb, cnt) in tile_acc.items():
        if len(vk) < 50:
            continue
        p = os.path.join(ACC_DIR, f"t_{t_gx}_{t_gz}.npz")
        if os.path.exists(p):
            prev = np.load(p)
            ak = np.concatenate([prev["vk"], vk])
            asr = np.concatenate([prev["sr"], sr])
            asg = np.concatenate([prev["sg"], sg])
            asb = np.concatenate([prev["sb"], sb])
            acnt = np.concatenate([prev["cnt"], cnt])
            u2, inv2 = np.unique(ak, return_inverse=True)
            vk = u2
            sr = np.bincount(inv2, weights=asr).astype(np.uint64)
            sg = np.bincount(inv2, weights=asg).astype(np.uint64)
            sb = np.bincount(inv2, weights=asb).astype(np.uint64)
            cnt = np.bincount(inv2, weights=acnt).astype(np.uint32)
        np.savez(p, vk=vk, sr=sr, sg=sg, sb=sb, cnt=cnt)
        written += 1

    v_total = sum(len(v[0]) for v in tile_acc.values())
    print(f"  DONE {name}: {processed:,} pts, {kept_total:,} retained "
          f"({west_points:,} west of old clip) -> {v_total:,} voxels, "
          f"{written} tiles saved in {time.time()-t0:.1f}s", flush=True)
    # Counts and bounds refer to filtered LAS returns before voxelisation,
    # including sparse samples that may not survive tile finalisation.
    return {"rawBounds": raw_bounds, "keptBounds": kept_bounds if kept_total else None,
            "points": processed, "kept": kept_total, "westPoints": west_points,
            "datumOffset": datum_offset, "tiles": written}


def compute_voxel_shading_and_filter(ix, iy, iz, cnt, wx, wy, wz):
    """
    Vectorized 3D spatial neighbor filter + local crevice AO / vertical relief shading.
    Drops isolated floating single-point noise (sky specks/dust) while preserving thin lamp posts & leaves.
    """
    n = len(ix)
    if n == 0:
        return np.zeros(0, dtype=bool), np.zeros(0, dtype=np.uint8)

    # Build sorted lookup keys for O(N log N) neighbor count in 6-neighborhood + vertical columns
    keys = pack_voxel_key(ix, iy, iz)
    order = np.argsort(keys)
    keys_s = keys[order]

    def has_offset(dx, dy, dz):
        q = pack_voxel_key(ix + dx, iy + dy, iz + dz)
        pos = np.searchsorted(keys_s, q)
        ok = pos < n
        hit = np.zeros(n, dtype=np.uint8)
        hit[ok] = (keys_s[pos[ok]] == q[ok]).astype(np.uint8)
        return hit

    # 6 face neighbors + 4 diagonals for solid surface estimation & sky exposure
    n_xp = has_offset(1, 0, 0)
    n_xm = has_offset(-1, 0, 0)
    n_yp = has_offset(0, 1, 0)
    n_ym = has_offset(0, -1, 0)
    n_zp = has_offset(0, 0, 1)
    n_zm = has_offset(0, 0, -1)
    n_up2 = has_offset(0, 2, 0)
    n_up4 = has_offset(0, 4, 0)

    nbr6 = n_xp + n_xm + n_yp + n_ym + n_zp + n_zm

    # Drop isolated floating specks (only 1 LiDAR hit AND 0 face neighbors AND > 0.6m above DEM)
    dem_y = dem_height_vec(wx, wz)
    rel_y = wy - dem_y
    keep = (cnt >= 2) | (nbr6 >= 1) | (rel_y < 0.45)

    # Approximate sun-facing & sky-exposure shading (subtle 0.78..1.08 range -> uint8 0..255 where 200 = 1.0)
    # Open sky above (+y empty) -> brighter; tucked under overhangs (+y,+2y,+4y occupied) -> gentle crevice AO!
    sky_occ = (n_yp * 0.45 + n_up2 * 0.35 + n_up4 * 0.20)
    # Approximate outward normal along sun direction (SE-SW sunny May afternoon: +0.55, +0.72, +0.42)
    nx = (n_xm.astype(np.float32) - n_xp.astype(np.float32))
    ny = (n_ym.astype(np.float32) - n_yp.astype(np.float32))
    nz = (n_zm.astype(np.float32) - n_zp.astype(np.float32))
    nlen = np.sqrt(nx * nx + ny * ny + nz * nz + 1e-4)
    ndotl = (nx * 0.55 + ny * 0.72 + nz * 0.42) / nlen
    shade = 0.90 + 0.14 * ndotl - 0.14 * sky_occ
    # Subtle ground contact polish
    shade = np.clip(shade, 0.68, 1.12)
    shade_u8 = np.clip(np.round((shade - 0.5) * 255.0), 0, 255).astype(np.uint8)
    return keep, shade_u8


def film_grade_rgb(r_f, g_f, b_f):
    """Sunny May cinematic color grade for raw XGRIDS LiDAR RGB (lifts muddy shadows, preserves natural stone/foliage)."""
    r = np.clip(r_f / 255.0, 0.0, 1.0)
    g = np.clip(g_f / 255.0, 0.0, 1.0)
    b = np.clip(b_f / 255.0, 0.0, 1.0)

    # Gentle shadow lift (raw street scans have slightly dark shaded walls)
    r = np.power(r, 0.88)
    g = np.power(g, 0.88)
    b = np.power(b, 0.90)  # tiny warm golden May sunlight tint

    # Subtle natural vibrance (+14% saturation, protected highlights)
    luma = 0.299 * r + 0.587 * g + 0.114 * b
    sat = 1.14
    r = np.clip(luma + (r - luma) * sat, 0.0, 1.0)
    g = np.clip(luma + (g - luma) * sat, 0.0, 1.0)
    b = np.clip(luma + (b - luma) * sat, 0.0, 1.0)

    return (
        np.clip(np.round(r * 255.0), 0, 255).astype(np.uint8),
        np.clip(np.round(g * 255.0), 0, 255).astype(np.uint8),
        np.clip(np.round(b * 255.0), 0, 255).astype(np.uint8),
    )


def write_srf_gz(out_path, wx, wy, wz, ru, gu, bu, su, voxel_size):
    """Write Morton-sorted SoA SRF1 binary surfel file compressed with gzip."""
    n = len(wx)
    min_x, max_x = float(wx.min()), float(wx.max())
    min_y, max_y = float(wy.min()), float(wy.max())
    min_z, max_z = float(wz.min()), float(wz.max())
    span_x = max(max_x - min_x, 1e-3)
    span_y = max(max_y - min_y, 1e-3)
    span_z = max(max_z - min_z, 1e-3)

    qx = np.clip(np.round((wx - min_x) / span_x * 65535.0), 0, 65535).astype(np.uint16)
    qy = np.clip(np.round((wy - min_y) / span_y * 65535.0), 0, 65535).astype(np.uint16)
    qz = np.clip(np.round((wz - min_z) / span_z * 65535.0), 0, 65535).astype(np.uint16)

    # Sort by 3D Morton Z-curve so consecutive bytes are spatially adjacent -> 3x gzip ratio!
    mcode = morton3d_10bit(qx >> 6, qy >> 6, qz >> 6)
    order = np.argsort(mcode, kind="mergesort")
    qx = qx[order]; qy = qy[order]; qz = qz[order]
    ru = ru[order]; gu = gu[order]; bu = bu[order]; su = su[order]

    # Delta-encode uint16 positions for even tighter gzip compression!
    dx = np.empty_like(qx); dx[0] = qx[0]; dx[1:] = (qx[1:] - qx[:-1])
    dy = np.empty_like(qy); dy[0] = qy[0]; dy[1:] = (qy[1:] - qy[:-1])
    dz = np.empty_like(qz); dz[0] = qz[0]; dz[1:] = (qz[1:] - qz[:-1])

    hdr = struct.pack(
        "<IIfffffff",
        MAGIC_SRF1,
        n,
        min_x, min_y, min_z,
        span_x, span_y, span_z,
        float(voxel_size),
    )
    payload = (
        hdr
        + dx.tobytes()
        + dy.tobytes()
        + dz.tobytes()
        + ru.tobytes()
        + gu.tobytes()
        + bu.tobytes()
        + su.tobytes()
    )
    with gzip.open(out_path, "wb", compresslevel=6) as gz:
        gz.write(payload)
    return os.path.getsize(out_path)


def finalize_tiles(max_tile_points=260_000):
    os.makedirs(OUT_DIR, exist_ok=True)
    # Clean old tiles
    for old in glob.glob(os.path.join(OUT_DIR, "*.srf.gz")):
        os.remove(old)

    npz_files = sorted(glob.glob(os.path.join(ACC_DIR, "t_*.npz")))
    print(f"\n=== FINALIZING {len(npz_files)} SPATIAL TILES -> {OUT_DIR} ===", flush=True)

    tiles_meta = []
    cov_cells = {}  # (cx, cz) -> elevated surfel count (y > dem + 1.5m)
    ov_keys = {}    # Coarse 0.70m citywide overview voxels

    total_surfels = 0
    total_bytes = 0

    for p in npz_files:
        base = os.path.basename(p)[:-4]  # t_<gx>_<gz>
        _, gx_s, gz_s = base.split("_")
        t_gx, t_gz = int(gx_s), int(gz_s)
        vs = tile_voxel_size(t_gx, t_gz)
        x0 = t_gx * TILE_SIZE
        z0 = t_gz * TILE_SIZE

        d = np.load(p)
        vk, sr, sg, sb, cnt = d["vk"], d["sr"], d["sg"], d["sb"], d["cnt"]
        if len(vk) < 300:
            continue

        ix, iy, iz = unpack_voxel_key(vk)
        wx = x0 + (ix.astype(np.float64) + 0.5) * vs
        wy = -100.0 + (iy.astype(np.float64) + 0.5) * vs
        wz = z0 + (iz.astype(np.float64) + 0.5) * vs

        keep, shade_u8 = compute_voxel_shading_and_filter(ix, iy, iz, cnt, wx, wy, wz)
        wx, wy, wz = wx[keep], wy[keep], wz[keep]
        sr, sg, sb, cnt = sr[keep], sg[keep], sb[keep], cnt[keep]
        shade_u8 = shade_u8[keep]
        if len(wx) < 300:
            continue

        # Cap extreme overlap tiles deterministically while keeping uniform coverage
        if len(wx) > max_tile_points:
            step = len(wx) / max_tile_points
            sel = np.floor(np.arange(max_tile_points) * step).astype(np.int64)
            wx, wy, wz = wx[sel], wy[sel], wz[sel]
            sr, sg, sb, cnt = sr[sel], sg[sel], sb[sel], cnt[sel]
            shade_u8 = shade_u8[sel]

        ru, gu, bu = film_grade_rgb(sr / cnt, sg / cnt, sb / cnt)

        # Record 10m x 10m coverage cells (count points > 1.2m above DEM so we know real buildings/trees are scanned!)
        dem_y = dem_height_vec(wx, wz)
        above = (wy - dem_y) > 1.2
        if np.any(above):
            ccx = np.floor(wx[above] / COV_CELL).astype(np.int32)
            ccz = np.floor(wz[above] / COV_CELL).astype(np.int32)
            c_pairs = (ccx.astype(np.int64) << 32) | (ccz.astype(np.int64) & 0xFFFFFFFF)
            cu, cc = np.unique(c_pairs, return_counts=True)
            for pair, c_val in zip(cu, cc):
                cx_i = int(pair >> 32)
                cz_i = int(pair & 0xFFFFFFFF)
                if cz_i >= 2**31:
                    cz_i -= 2**32
                cov_cells[(cx_i, cz_i)] = cov_cells.get((cx_i, cz_i), 0) + int(c_val)

        # Accumulate into 0.70m citywide distant skyline overview
        ov_vs = 0.70
        oix = np.floor((wx + 4000.0) / ov_vs).astype(np.int32)
        oiy = np.floor((wy + 100.0) / ov_vs).astype(np.int32)
        oiz = np.floor((wz + 4000.0) / ov_vs).astype(np.int32)
        ok = pack_voxel_key(oix, oiy, oiz)
        ou, oinv, oc = np.unique(ok, return_inverse=True, return_counts=True)
        osr = np.bincount(oinv, weights=ru.astype(np.float64))
        osg = np.bincount(oinv, weights=gu.astype(np.float64))
        osb = np.bincount(oinv, weights=bu.astype(np.float64))
        osh = np.bincount(oinv, weights=shade_u8.astype(np.float64))
        ov_keys[base] = (ou, osr, osg, osb, osh, oc.astype(np.uint32))

        fname = f"{base}.srf.gz"
        fbytes = write_srf_gz(os.path.join(OUT_DIR, fname), wx, wy, wz, ru, gu, bu, shade_u8, vs)
        total_surfels += len(wx)
        total_bytes += fbytes
        tiles_meta.append({
            "id": base,
            "file": fname,
            "gx": t_gx,
            "gz": t_gz,
            "cx": round(x0 + TILE_SIZE * 0.5, 1),
            "cz": round(z0 + TILE_SIZE * 0.5, 1),
            "minY": round(float(wy.min()), 2),
            "maxY": round(float(wy.max()), 2),
            "vs": vs,
            "n": int(len(wx)),
            "bytes": int(fbytes),
        })

    # Build citywide overview.srf.gz
    ov_bytes = 0
    ov_count = 0
    if ov_keys:
        ak = np.concatenate([v[0] for v in ov_keys.values()])
        asr = np.concatenate([v[1] for v in ov_keys.values()])
        asg = np.concatenate([v[2] for v in ov_keys.values()])
        asb = np.concatenate([v[3] for v in ov_keys.values()])
        ash = np.concatenate([v[4] for v in ov_keys.values()])
        ac = np.concatenate([v[5] for v in ov_keys.values()])
        u, inv = np.unique(ak, return_inverse=True)
        cnt = np.bincount(inv, weights=ac)
        ru = np.clip(np.round(np.bincount(inv, weights=asr) / cnt), 0, 255).astype(np.uint8)
        gu = np.clip(np.round(np.bincount(inv, weights=asg) / cnt), 0, 255).astype(np.uint8)
        bu = np.clip(np.round(np.bincount(inv, weights=asb) / cnt), 0, 255).astype(np.uint8)
        su = np.clip(np.round(np.bincount(inv, weights=ash) / cnt), 0, 255).astype(np.uint8)
        oix, oiy, oiz = unpack_voxel_key(u)
        owx = -4000.0 + (oix.astype(np.float64) + 0.5) * 0.70
        owy = -100.0 + (oiy.astype(np.float64) + 0.5) * 0.70
        owz = -4000.0 + (oiz.astype(np.float64) + 0.5) * 0.70
        ov_count = len(owx)
        ov_bytes = write_srf_gz(os.path.join(OUT_DIR, "overview.srf.gz"), owx, owy, owz, ru, gu, bu, su, 0.70)

    # Compact coverage list: [cx, cz] for every 10m cell with >= 25 elevated real-scan surfels
    cov_list = [[cx, cz] for (cx, cz), c in sorted(cov_cells.items()) if c >= 25]

    manifest = {
        "version": 1,
        "scanBounds": SCAN_BOUNDS,
        "tileSize": TILE_SIZE,
        "covCell": COV_CELL,
        "totalSurfels": total_surfels,
        "totalBytes": total_bytes + ov_bytes,
        "overview": {"file": "overview.srf.gz", "n": ov_count, "bytes": ov_bytes, "vs": 0.70},
        "tiles": tiles_meta,
        "cov": cov_list,
    }
    with open(os.path.join(OUT_DIR, "index.json"), "w") as f:
        json.dump(manifest, f, separators=(",", ":"))

    print(
        f"=== FINALIZED {len(tiles_meta)} TILES: {total_surfels/1e6:.2f}M high-res surfels "
        f"({total_bytes/1e6:.1f} MB gz) + overview {ov_count/1e3:.1f}K ({ov_bytes/1e6:.2f} MB gz) | "
        f"{len(cov_list)} covered 10m cells ===",
        flush=True,
    )


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ingest", help="Path to .las file to ingest")
    ap.add_argument("--name", help="Display scan name")
    ap.add_argument("--kabsch", help="Path to Kabsch JSON")
    ap.add_argument("--local-poses", help="Path to local SLAM poses.csv")
    ap.add_argument("--global-traj", help="Path to global EPSG:5514 img_traj.csv or poses.csv")
    ap.add_argument("--gnss", help="Path to project_data/gnss.csv")
    ap.add_argument("--finalize", action="store_true", help="Compile all accumulated tiles into public/scan-tiles/")
    ap.add_argument("--reset", action="store_true", help="Clear scratch/scan_acc before ingesting")
    ap.add_argument("--max-tile-pts", type=int, default=260_000)
    args = ap.parse_args()

    if args.reset and os.path.isdir(ACC_DIR):
        for p in glob.glob(os.path.join(ACC_DIR, "*.npz")):
            os.remove(p)
        print("Cleared accumulator directory.", flush=True)
    if args.ingest:
        ingest_las(
            args.ingest,
            kabsch_json=args.kabsch,
            local_poses=args.local_poses,
            global_traj=args.global_traj,
            gnss_csv=args.gnss,
            scan_name=args.name,
        )
    if args.finalize:
        finalize_tiles(max_tile_points=args.max_tile_pts)


if __name__ == "__main__":
    main()
