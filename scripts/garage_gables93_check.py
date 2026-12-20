"""Reproject the live gables onto SRF1 returns in the registered footprint."""
import json
from pathlib import Path
import subprocess
from house_evidence72 import np, sh, sources, roof_height, read, DATA

ROOT = Path(__file__).resolve().parents[1]
report = subprocess.check_output(['node', 'scripts/garage_gables93_test.mjs', '--report'],
                                 text=True, cwd=ROOT)
plans = {b['i']: b for b in read(DATA/'rs-buildings-3d.json')}
for key, model in json.loads(report.splitlines()[-1]).items():
    plan = plans[int(key)]
    q = sources([plan])[0]
    x, y, z, *_ = q.T
    heights = y-model['base']
    polygon = sh.Polygon(model['p'])
    roof = np.array(model['roof'])
    footprints = [sh.Polygon(t[:, [0, 2]]) for t in roof]
    cover = sh.union_all(footprints)
    assert cover.contains(polygon) and cover.is_valid and polygon.is_valid
    assert abs(sum(face.area for face in footprints)-cover.area) < .001
    inside = sh.contains_xy(polygon.buffer(-.35), x, z) & (heights > 1.0)
    err = np.abs(roof_height(q[inside], roof)-y[inside])
    old = np.abs(heights[inside]-plan['h']-.08)
    print(key, len(err), 'points, flat median %.3f m, gable median %.3f m, %.2f%% within 30 cm' %
          (np.median(old), np.median(err), 100*np.mean(err < .30)))
    assert np.isfinite(err).all() and len(err) > 250
    assert np.median(err) < .115 and np.mean(err < .30) > .9
    assert np.median(err) < np.median(old)
    assert np.mean(err**2) < .25*np.mean(old**2)
    # Check each wall plane separately, including the rear with sparser support.
    for a,b in zip(model['p'], model['p'][1:]+model['p'][:1]):
        k = (heights > .35) & (heights < 2)
        pts = sh.points(x[k], z[k])
        n = int(sh.dwithin(sh.LineString([a,b]), pts, .21).sum())
        print('  wall support', n)
        assert n >= 12
