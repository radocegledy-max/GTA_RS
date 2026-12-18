"""Measure Mlynská 1029/2 using individual SRF1 tiles, never the merged high points."""
from pathlib import Path
import json
import sys
import numpy as np

source = Path(sys.argv[1])
data = Path(__file__).resolve().parents[1] / 'public' / 'data'
model = next(b for b in json.loads((data / 'rs-buildings-3d.json').read_text()) if b['i'] == 2799)
p = np.asarray(model['p'])
tx,tz = p[1]-p[0]
tx,tz = np.array([tx,tz]) / np.hypot(tx,tz)
summary = {}
for run in (15,16):
    with np.load(source / str(run) / 't_1_4.npz',allow_pickle=False) as t:
        x,h,z = t['p'].T
    h = h - model['yg'] - .14
    u = tx*(x-p[0,0])+tz*(z-p[0,1])
    v = tz*(x-p[0,0])-tx*(z-p[0,1])
    ground = h[(v>11.45)&(v<13)&(u>8)&(u<12.5)]
    def high(a,b):
        t = h[(abs(u-a)<.59)&(abs(v-b)<.31)&(h>10)]
        assert t.size>20
        return np.percentile(t,95)
    summary[run] = np.array([np.percentile(ground,5),high(6.4,8.1),high(11,5.25),high(6.48,4.1)])
    if run == 16:
        assert abs(high(1,3.8)-13.15)<.17
        assert np.all(abs(summary[16]-[0,13.89,12.25,14.75])<.12)
print('2799 ground, main crest, east crest, chimney:',summary)
assert np.all(abs(summary[15]-summary[16]-1.12)<.09)
