"""Reproject pass 40 for the corner on 1610_7, súp. č. 4027.
Use python3 -B scripts/wood4027.py /tmp/rs63/units
"""
import json
from pathlib import Path
import sys
import numpy as np


data=Path(__file__).resolve().parents[1]/'public/data'
model=next(m for m in json.loads((data/'rs-buildings-3d.json').read_text()) if m['i']==1610)
atlas=json.loads((data/'rs-scan-facades.json').read_text())
assert {'1610_6','1610_7'} <= set(atlas['photoKeys'])
p=np.asarray(model['p'])
tx,tz=(p[0]-p[7])/np.linalg.norm(p[0]-p[7])
with np.load(Path(sys.argv[1])/'40/t_-10_7.npz',allow_pickle=False) as t:
    x,y,z=t['p'].astype(float).T
    rgb=t['rgb'].astype(int)
u,v=((np.c_[x,z]-p[7])@np.array([[tx,-tz],[tz,tx]])).T
h=y-model['yg']-.14
edge=(u>9.9)&(u<13.36)&(h>3.1)&(h<3.36)&(v>.27)&(v<2)
pipe=(u>9)&(u<10.35)&(h>.8)&(h<4.6)&(v>0)&(v<.3)&(rgb[:,0]-rgb[:,1]>35)
print('canopy',edge.sum(),'returns, projection',round(np.percentile(v[edge],98),2))
print('downpipe',pipe.sum(),'returns, axis',round(np.median(u[pipe]),2))
assert edge.sum()>210 and abs(np.percentile(v[edge],98)-1.45)<.04
assert pipe.sum()>25 and abs(np.median(u[pipe])-9.99)<.04

# Depth and colour samples on the visible stack under the canopy.
# Exclude grass in front, the unlit back wall and the unrelated side.
output=[]
samples=0
for j in range(7):
    line=[]
    for i in range(10):
        sel=(abs(u-(10.30+i*.32))<.16)&(abs(h-(.83+j*.32))<.16)&(v>.12)&(v<1.20)
        assert sel.sum()>=3
        samples+=sel.sum()
        d=round(100*np.percentile(v[sel],75))
        clr=np.rint(np.median(rgb[sel],axis=0)).astype(int)
        line.append(f'{d:02x}'+''.join(f'{c:02x}' for c in clr))
    output.append(' '.join(line))
print(samples,'samples in 70 cells')
print(*output,sep='\n')
if '--extract' not in sys.argv:
    module=Path(__file__).resolve().parents[1]/'src/engine/services48.js'
    assert all(line in module.read_text() for line in output)
