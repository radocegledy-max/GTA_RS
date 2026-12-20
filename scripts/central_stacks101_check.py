"""Reproject the four roof details from the live renderer onto SRF1 returns."""
from pathlib import Path
import json
import subprocess
from house_evidence72 import np, sh, sources, roof_height

models = json.loads(subprocess.check_output(
    ['node', str(Path(__file__).with_name('central_stacks101_test.mjs')), '--report'],
    text=True).splitlines()[-1])
for b,q in zip(models, sources(models), strict=True):
    q[:, 1] -= b['baseY']
    deck = roof_height(q, b['roofs'])
    for j,k in b['sections']:
        foot = sh.Polygon(np.asarray(b['boxes'][j])[:, [0,2]])
        cap = sh.Polygon(np.asarray(b['caps'][k])[:, [0,2]])
        assert sh.Polygon(b['p']).covers(foot)
        h = b['caps'][k][0][1]
        near = sh.contains_xy(foot.buffer(.17), q[:,0], q[:,2])
        rise = near & np.isfinite(deck) & (q[:,1]>deck+.36) & (q[:,1] <= h+.12)
        top = sh.contains_xy(cap.buffer(.17), q[:,0], q[:,2]) & (abs(q[:,1]-h)<.18)
        n,t = int(rise.sum()),int(top.sum())
        assert n >= 14 and t >= 3, (b['id'],j,n,t)
        assert np.median((q[:,1]-deck)[rise]) > .6
        print(f"#{b['id']} at {h:.2f} m: {n} returns above roof, {t} by top")
