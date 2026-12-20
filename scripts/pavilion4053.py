"""Public pavilion 4053. Check scripts/pavilion4053.py /tmp/rs63/units."""
import json
from pathlib import Path
import sys
import numpy as np


data=Path(__file__).resolve().parents[1]/'public/data'
model=next(m for m in json.loads((data/'rs-buildings-3d.json').read_text()) if m['i']==3039)
atlas=json.loads((data/'rs-scan-facades.json').read_text())
assert all('3039_'+str(i) in atlas['photoKeys'] for i in range(4))
p=np.asarray(model['p'])
with np.load(Path(sys.argv[1])/'40/t_-7_7.npz',allow_pickle=False) as t:
    x,h,z=t['p'].astype(float).T
    weights=t['weight']
h-=model['yg']+.14
for i in [0,1,2,3]:
    a,c=p[(i+1)%4]-p[i]
    length=np.hypot(a,c)
    u,v=((np.c_[x,z]-p[i])@np.array([[a,-c],[c,a]])/length).T
    heights=[]
    # Stop before the ladder on the back and the separate utility wire.
    stop=length-1.6 if i==1 else length-.52
    for axis in np.linspace(.52,stop,6):
        mask=(abs(u-axis)<.5)&(abs(v-.47)<.15)&(h>4.1)&(h<5.24)
        assert mask.sum()>10
        heights.append(np.percentile(h[mask],90))
    print('3039',i,'edge profile',np.round(heights,2))
    assert np.ptp(heights)<.18
    assert abs(np.median(heights)-[4.96,4.48,5.12,5.12][i])<.09

# Only connect the two short traces to the front edge. The much higher
# 7.52 m span is a separate line that traverses the building.
for axis,d in [(3.51,.21),(9.75,.09)]:
    sel=(abs(u-axis)<.3)&(abs(v-d)<.25)&(h>5.19)&(h<5.9)
    levels=np.unique(np.round(h[sel],2))
    centre=np.average(np.c_[u,v][sel],axis=0,weights=weights[sel])
    assert np.allclose(levels,[5.28,5.44,5.60])
    assert weights[sel].sum()>=65 and np.max(abs(centre-[axis,d]))<.02
    print('upright',np.round(centre,3),weights[sel].sum(),'above trim',round(levels[-1]-5.12,2))
