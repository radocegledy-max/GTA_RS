"""Measure the actual game triangles against registered street returns.

Run python3 -B scripts/house_review45_scan.py [cache] with SciPy, NumPy,
Shapely and Node. An optional cache contains one SRF1 extraction per ID
as [X,Y,Z,R,G,B] rows in ID.npy. The normal route reads the SRF1 tiles.
Photo crops linked in the review are a visual check, not a height source.
"""
import json
from pathlib import Path
import subprocess
import sys
import numpy as np
from scipy.spatial import cKDTree
from house_roof_review import ROOT, DATA, read, extract


def sample(points, base, original):
    x, y, z, r, g, b = points
    y = y-base
    # One upper return per half metre. Do not select by distance to the
    # proposed roof. Reject isolated chimney, aerial and foliage returns.
    keep = (y > original-.8) & ~((g > 1.08*r) & (g > 1.10*b))
    grid = np.floor(points[[0, 2]][:, keep]*2).astype('int64')
    order = np.argsort(-y[keep])
    _, first = np.unique((grid[0]*65536+grid[1])[order], return_index=True)
    j = np.flatnonzero(keep)[order[first]]
    xy, h = np.c_[x[j], z[j]], y[j]
    d, near = cKDTree(xy).query(xy, 9)
    coherent = ((d > 0) & (d < 1.37) & (abs(h[near]-h[:, None]) < .84)).sum(1) >= 4
    # Odd 1.5 m cells were withheld from the eave and ridge fit.
    test = np.floor(xy/1.5).astype(int).sum(1) % 2 == 1
    return np.c_[xy, h][test & coherent]


def check():
    roofs = read(ROOT/'src/data/house-review45.json')
    rendered = json.loads(subprocess.check_output(
        ['node', 'scripts/house_review45_test.mjs', '--triangles'], cwd=ROOT))
    rows = [r for r in read(DATA/'rs-city-audit.json')['buildings'] if str(r['id']) in roofs]
    assert len(rows) == len(roofs)
    raw = extract(rows) if len(sys.argv) == 1 else None
    errors = []
    for row in rows:
        i = str(row['id'])
        record = roofs[i]
        points = raw[int(i)] if raw is not None else np.load(Path(sys.argv[1])/(i+'.npy'))
        pts = sample(points, row['baseY'], record['previous'][0])
        predicted = np.full(len(pts), np.nan)
        for p, q, r in np.asarray(rendered[i]):
            basis = np.array([(q-p)[:2], (r-p)[:2]])
            u, v = ((pts[:, :2]-p[:2])@np.linalg.inv(basis)).T
            hit = (u >= -1e-6) & (v >= -1e-6) & (u+v <= 1.000001)
            predicted[hit] = (p[2]+u*(q[2]-p[2])+v*(r[2]-p[2]))[hit]
        err = abs(predicted-pts[:, 2])
        # Keep the original estimate in the historical record. The later
        # 2729 hip uses terminal returns on both sides of the rear pitch.
        target = .278 if i == '2729' else record['after']
        assert len(pts) == record['tested'] and abs(err.mean()-target) < .012, (i, len(pts), err.mean())
        errors.extend(err)
    print(len(errors), 'held-out samples, rendered MAE (m)', np.mean(errors))


if __name__ == '__main__':
    check()
