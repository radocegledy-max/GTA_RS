"""Reproject the visible roof and check the eight recessed openings on SRF1.

The missing far surface is interpolated, not validated by these returns.
Run python3 -B scripts/composite_fronts93_check.py in the project root.
"""
import json
from pathlib import Path
import subprocess
from house_evidence72 import np, sh, sources, roof_height, read, DATA

ROOT = Path(__file__).resolve().parents[1]
report = subprocess.check_output(['node', 'scripts/composite_fronts93_test.mjs', '--report'],
                                 text=True, cwd=ROOT)
data = json.loads(report.splitlines()[-1])
plans = {b['i']: b for b in read(DATA/'rs-buildings-3d.json')}
for key, entry in data.items():
    i = int(key.split('_')[0])
    q = sources([plans[i]])[0]
    x, y, z, r, g, b = q.T
    x0, z0, x1, z1 = entry['plan']
    t = np.array([x1-x0, z1-z0]) / np.hypot(x1-x0, z1-z0)
    u = (x-x0)*t[0] + (z-z0)*t[1]
    d = (z-z0)*t[0] - (x-x0)*t[1]
    heights = y-entry['base']
    # Offset of the scanned plaster relative to the original cadastral wall.
    plane = -.27556-.015636*u if i == 829 else -.75917+.008700*u
    inset = plane-d
    for l, s, end, top, *_ in entry['openings']:
        mask = ((u > l) & (u < end) & (heights > s) & (heights < top) &
                (inset > .18) & (inset < .8))
        count = int(mask.sum())
        assert count >= 10, (key, l, s, count)
        if i == 1064 and top > 4:
            assert (mask & (heights > 4.57)).sum() >= 5
        print(key, l, s, count, 'recessed samples')
    if i != 1064:
        continue
    mesh = np.array(entry['roof'])
    poly = sh.Polygon(plans[i]['p'])
    faces = [sh.Polygon(tri[:, [0, 2]]) for tri in mesh]
    assert sh.union_all(faces).symmetric_difference(poly).area < .0001
    assert abs(sum(p.area for p in faces)-poly.area) < .0002
    inside = sh.contains_xy(poly.buffer(-.6), x, z) & (heights > 1.4)
    cells = {}
    for j in np.flatnonzero(inside & ~((g > 1.08*r) & (g > 1.1*b))):
        cells.setdefault((int(np.floor(2*x[j])), int(np.floor(2*z[j]))), []).append(j)
    sample = []
    for group in cells.values():
        level = heights[group]
        sample.extend(np.array(group)[abs(level-np.percentile(level, 85)) <= .25])
    sample = np.array(sample)
    levels = heights[sample]
    test = sample[(levels >= np.percentile(levels, 18)) & (levels <= np.percentile(levels, 98.5))]
    err = np.abs(roof_height(q[test], mesh) - y[test])
    assert len(err) >= 1400 and np.isfinite(err).all()
    assert np.median(err) < .09 and np.mean(err < .30) >= .9
    print(key, len(err), 'samples, median %.3f cm, %.2f%% within 30 cm' %
          (np.median(err)*100, np.mean(err < .30)*100))
