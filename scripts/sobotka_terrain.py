"""Fit the runtime Sobôtka terrain to GKÚ ground elevations in Bpv.

Generate the 1 m input with sobotka_ground.py. Run with Python, SciPy and NumPy:

    python -B scripts/sobotka_terrain.py /path/to/sobotka.npz [--write | --check]

No changes to the original RTK centre, garage grades or the shared boundaries.
Only nodes inside the supplied western raster can move. Repeating the fit with
the updated file uses the same fixed perimeter and produces identical values.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from scipy import sparse
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src/data"
TARGET = DATA / "sobotka-dem.json"
STEP = 31.5
NX = 41
NZ = 129
X0, Z0 = -3276, -2016
X, Z = np.meshgrid(X0 + STEP*np.arange(NX), Z0 + STEP*np.arange(NZ))
EDIT = ((X >= -2800) & (X < -2016) & (Z >= -1220) & (Z <= -60)).ravel()


def interpolation(x, z):
    """Linear map from the native grid to the bilinear surface at (x,z)."""
    u = np.clip((x-X0)/STEP, 0, NX-1)
    v = np.clip((z-Z0)/STEP, 0, NZ-1)
    i = np.minimum(u.astype(int), NX-2)
    j = np.minimum(v.astype(int), NZ-2)
    a, b = u-i, v-j
    corners = (j*NX+i)[:, None] + [0, 1, NX, NX+1]
    weights = np.column_stack([(1-a)*(1-b), a*(1-b), (1-a)*b, a*b])
    return sparse.csr_matrix((weights.ravel(), corners.ravel(), 4*np.arange(len(x)+1)),
                             shape=(len(x), NX*NZ))


def roads():
    """One metre chords on each non-bridge road, including the fit's perimeter."""
    starts, ends = [], []
    for r in json.loads((DATA / "sobotka-roads.json").read_text())["roads"]:
        if r.get("bridge"):
            continue
        p = np.asarray(r["p"])
        for a, b in zip(p, p[1:]):
            length = np.linalg.norm(b-a)
            if length < .01:
                continue
            pts = np.linspace(a, b, int(np.ceil(length))+1)
            starts.append(pts[:-1])
            ends.append(pts[1:])
    a, b = np.vstack(starts), np.vstack(ends)
    gradient = sparse.diags(1/np.linalg.norm(b-a, axis=1)) @ (
        interpolation(*b.T) - interpolation(*a.T))
    changed = gradient[:, EDIT].getnnz(axis=1) > 0
    return cKDTree((a+b)*.5), gradient[changed]


def samples(ground, road, offset):
    # Train every 4 m. Offset validation samples by 2 m on both axes to
    # measure interpolation error on disjoint locations in the same raster.
    z, x = np.mgrid[-1220+offset:-59:4, -2800+offset:-2016:4]
    x, z = x.ravel(), z.ravel()
    on_road = road.query(np.column_stack([x, z]))[0] <= 3.
    return interpolation(x, z), ground[z+1220, x+2800], on_road


def fit(ground, old, road, grade):
    surface, y, near = samples(ground, road, 0)
    # Penalise curvature in metres to avoid single-node spikes on hills,
    # but preserve the measured slope on inclined streets.
    def bend(n):
        return sparse.diags([1., -2., 1.], [0, 1, 2], shape=(n-2, n))
    # On the western hillside the old terrain and DMR differ by over 20 m.
    # Ease the transition from the frozen perimeter over several columns
    # there so no cliff is introduced precisely on the crop boundary.
    across = bend(NX)
    weights = np.ones((NZ, NX-2))
    weights[(Z[:, 0] > -500), 14:20] = [4., 5., 5., 4., 3., 2.]
    across = sparse.diags(weights.ravel()) @ sparse.kron(sparse.eye(NZ), across)
    curvature = sparse.vstack([sparse.kron(bend(NZ), sparse.eye(NX)),
                                across], format="csr")
    fixed = old.copy()
    fixed[EDIT] = 0
    y = y - surface @ fixed
    a = surface[:, EDIT]
    c = curvature[:, EDIT]
    g = grade[:, EDIT]
    # Soft limit on the slope along each road chord, including seam crossings.
    h0 = grade @ fixed
    lhs = 3 * (c.T @ c)
    rhs = -3 * (c.T @ (curvature @ fixed))
    w = np.where(near, 10., 1.)
    limit = .10
    for step in range(12):
        system, target = lhs, rhs
        if step:
            # Huber weights restrict the influence of cut banks and ditches.
            w = np.where(near, 10., 1.) / np.maximum(1., abs(a @ h-y) / .6)
            slope = g @ h + h0
            steep = abs(slope) > limit
            d = g[steep]
            system = system + 15000 * (d.T @ d)
            target = target + 15000 * (d.T @ (np.sign(slope[steep])*limit - h0[steep]))
        aw = a.T @ sparse.diags(w)
        h = spsolve(system + aw @ a, target + aw @ y)
    fixed[EDIT] = h
    return fixed


def run(path, write=False, check=False):
    with np.load(path) as src:
        ground = np.asarray(src["ground"], dtype=float)
    if ground.shape != (1161, 1001) or not np.all((ground > 180) & (ground < 360)):
        raise ValueError("Expected complete Sobôtka ground heights in Bpv, X -2800…-1800, Z -1220…-60")
    # ZBGIS LLS_DMR5 Identify, layer 3, at the internal points of the
    # footprints #6139, #6353, #6398. Reject a misaligned tile or wrong datum.
    from scipy.ndimage import map_coordinates
    controls = np.array([[-2511.117, -920.47, 228.656], [-2409.334, -1032.04, 224.066],
                         [-2441.451, -1122.67, 218.413]])
    x, z, y = controls.T
    if max(abs(map_coordinates(ground, [z+1220, x+2800], order=1) - y)) > .15:
        raise ValueError("Check raster origin or vertical reference against GKÚ DMR 5.0")
    data = json.loads(TARGET.read_text())
    core = json.loads((ROOT / "public/data/rimavska-sobota-dem.json").read_text())
    assert (data["x0"], data["z0"], data["rows"], data["cols"], data["step"]) == (X0, Z0, NZ, NX, STEP)
    assert data["center_m"] == core["center_m"] == 209.08
    ground -= data["center_m"]
    # Invert the runtime seam correction before saving. The last column
    # itself is immutable, as are all garage patches in the core grid.
    original = np.asarray(data["h"], dtype=float)
    edge = np.asarray(core["h"], dtype=np.float32).reshape(NZ, NZ)[:, 0]
    dy = edge.astype(float)-original.reshape(NZ, NX)[:, -1].astype(np.float32)
    taper = np.zeros((NZ, NX))
    for i in range(4):
        t = 1-i/4
        taper[:, -1-i] = dy*t*t*(3-2*t)
    taper = taper.ravel()
    old = original + taper
    road, grade = roads()
    fitted = fit(ground, old, road, grade)
    result = original.copy()
    result[EDIT] = (fitted-taper)[EDIT].round(2)
    new = result + taper
    test, y, near = samples(ground, road, 2)
    print(f"{EDIT.sum()} eligible western grid nodes, {np.count_nonzero(result != original)} changed")
    for name, grid in (("current", old), ("fit", new)):
        err = abs(test @ grid-y)
        for k, v in (("terrain", err), ("road", err[near])):
            print(f"{name} {k} n={len(v)}, residual median / p95 (m):", np.percentile(v, [50, 95]).round(3))
        print(f"{name} road grade p95 / max (%):", np.percentile(abs(grade @ grid)*100, [95, 100]).round(2))
    if check and not np.array_equal(result, original):
        raise ValueError("Regenerated Sobôtka grid differs from the current DEM")
    if (np.median(err) > .35 or np.median(err[near]) > .2
            or np.percentile(err[near], 95) > 1.3 or max(abs(grade @ new)) > .12):
        raise ValueError("Review terrain and road residuals or road slopes before exporting")
    if write:
        data["h"] = result.tolist()
        TARGET.write_text(json.dumps(data, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("raster", type=Path)
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument("--write", action="store_true")
    mode.add_argument("--check", action="store_true")
    args = cli.parse_args()
    run(args.raster, args.write, args.check)
