"""Check the two concrete canopies, end frames and thin traces of 2132."""
from pathlib import Path
import sys
import json
import numpy as np

root = Path(sys.argv[1]) / '43'
data = Path(__file__).resolve().parents[1] / 'public' / 'data'
b = next(b for b in json.loads((data / 'rs-buildings-3d.json').read_text()) if b['i']==2132)
p = np.array(b['p'])
tiles = []
for i in (-4,-3):
    with np.load(root / f't_{i}_0.npz',allow_pickle=False) as t:
        tiles.append(t['p'])
x,h,z = np.concatenate(tiles).T
h = h - b['yg'] - .14
ax,az = p[3]-p[2]
L = np.hypot(ax,az)
u = ((x-p[2,0])*ax+(z-p[2,1])*az)/L
v = ((x-p[2,0])*az-(z-p[2,1])*ax)/L
high = (u>0)&(u<L)&(v>0)&(v<36.59)&(h>17.1)
accounted = np.zeros_like(high)
for a,c,tip in [(1.1,2.71,20.86),(14.65,3.17,20.97),(38.57,2.66,20.86),(52.24,3.53,20.86),
                (.71,12.67,20.3),(15.79,12.49,19.97),(37.75,12.27,18.33),(52.69,12.78,20.52)]:
    trace = high & (abs(u-a)<.18) & (abs(v-c)<.18)
    print(a,c,trace.sum(),h[trace].min(initial=99),h[trace].max(initial=0))
    assert trace.sum()>=9 and np.ptp(h[trace])>.96 and abs(max(h[trace])-tip)<.08
    accounted |= trace
print('High points accounted for in the eight traces',np.count_nonzero(accounted),high.sum())
assert np.array_equal(accounted,high)
for side in (0,1):
    X = u if side==0 else L-u
    slab = (v>-2)&(v<14)&(h>15.5)&(h<16.45)
    index = np.array([3,5,7,9,10,12,14,15,16,16.5])
    depths = np.array([np.quantile(v[slab & (abs(X-a)<.085)],.015) for a in index])
    target = np.array([1,.49,.02,-.11,-.1,.13,.72,1.19,2.52,3.55] if side==0 else
                      [1,.67,-.09,-.48,-.56,-.38,.38,.95,2.1,3.23])
    print(side,'canopy',depths.round(2))
    assert np.max(abs(depths-target))<.29
    lateral = (X> -1.32)&(X<.5)
    for level,(lo,hi) in enumerate([(1.2,4.35),(4.94,8.35),(9.8,12.05)]):
        vv = v[lateral & (h>lo)&(h<hi)]
        for start,end in ([(.94,7.04),(13.7,19.85)] if side==0 else
                          [(0,6.04),(13.7,19.85)] if level==0 else [(13.7,19.85)]):
            posts = [int(np.count_nonzero(abs(vv-z)<.19)) for z in np.linspace(start,end,6)]
            print('side, level, first, hits',side,level,start,posts)
            assert np.count_nonzero(np.array(posts)>=5)>=5
