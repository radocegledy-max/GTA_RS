"""Check the two railway elevations on Šibeničný vrch in independent SRF1 passes.

Usage: python3 scripts/hill67_runs.py /tmp/rs63/units
"""
import json
from pathlib import Path
import sys
import numpy as np


source = Path(sys.argv[1])
data = Path(__file__).resolve().parents[1] / 'public/data'
models = {b['i']: b for b in json.loads((data/'rs-buildings-3d.json').read_text())}
west, east = models[5551], models[5543]
p = np.asarray(west['p'])
dx, dz = (p[2]-p[1])/np.linalg.norm(p[2]-p[1])
axes = np.array([[dx,dz],[dz,-dx]])
base = west['yg']+.14
# Both buildings stop at a common low wall, connected on the track side.
assert east['p'][19] == west['p'][2] and east['p'][18] == west['p'][3]
assert abs(east['yg']+3.09-west['yg']-3.76) < .001


def run(number):
    with np.load(source/str(number)/'t_7_-3.npz', allow_pickle=False) as t:
        x, y, z = t['p'].astype(float).T
    u, v = ((np.c_[x,z] - p[1]) @ axes).T
    return u, v, y-base


# Pass 17 only sees a short part of 5543, but gives the eave independently.
u, v, h = run(17)
strip = (u>20.7)&(u<26.2)&(v>-.7)&(v<.55)&(h>.2)
eave = np.percentile(h[strip],95) - east['yg'] + west['yg']
assert strip.sum() > 90 and abs(eave-3.09) < .10
print('17/5543 partial wall',strip.sum(),'p95',round(eave,2))

u, v, h = run(47)
# Independent height offset. Do not interpret the raw 10 m as the local peak.
for name, left, right, pct, minimum in [
    ('5551',0,14.2,99,3000), ('link',16,18.3,95,600), ('5543',20.7,26.2,95,1600)]:
    strip = (u>left)&(u<right)&(v>-.7)&(v<.55)&(h>.2)
    top = np.percentile(h[strip],pct)
    assert strip.sum() >= minimum and abs(top-3.76-3.2) < .17
    print('47/'+name,strip.sum(),'eave offset',round(top-3.76,2))

# The white triangular face has single-plane width < 50 cm (P05-P95),
# followed by a low link, not a ridge carried across both buildings.
gable = (u>14.1)&(u<15.21)&(v>-.1)&(v<5.4)&(h>7.5)
assert gable.sum() >= 450
x0, x1 = np.percentile(u[gable],[5,95])
assert x1-x0 < .5
peak = np.percentile(h[gable],98)
assert abs(peak-3.35-6.86) < .12
positions = np.arange(.3,4.9,.5)
profile = np.array([np.percentile(h[gable&(abs(v-d)<.25)],95) for d in positions])
assert np.all(np.diff(profile[:6]) > .12)
assert np.all(np.diff(profile[5:]) < -.12)
assert np.count_nonzero((u>15.4)&(u<19.2)&(v>0)&(v<3.6)&(h>7.5)) == 0
print('47/5551 gable',gable.sum(),'profile',profile.round(2),'peak',round(peak,2))
