"""SRF1 s. č. 3236. Run scripts/trim3236.py /tmp/rs63/units."""
import json
from pathlib import Path
import sys
import numpy as np


data=Path(__file__).resolve().parents[1]/'public/data'
model=next(m for m in json.loads((data/'rs-buildings-3d.json').read_text()) if m['i']==5576)
atlas=json.loads((data/'rs-scan-facades.json').read_text())
assert '5576_4' in atlas['photoKeys'] and '5576_5' not in atlas['photoKeys']
with np.load(Path(sys.argv[1])/'19/t_8_-5.npz',allow_pickle=False) as t:
    x,h,z=t['p'].astype(float).T
    rgb=t['rgb'].astype(int)
    weights=t['weight']
u=x-model['p'][5][0]
v=z-model['p'][5][1]
h-=model['yg']+.14
for X,Z in [(670.908,-345.684),(684.828,-345.524)]:
    shaft=(abs(x-X)<.10)&(abs(z-Z)<.3)&(h>4.6)
    top=shaft&(h>5.08)
    coords=np.median(np.c_[x,z][top],axis=0)
    levels=np.unique(np.round(h[shaft],2))
    print('shaft',coords,'levels',levels,'top weight',weights[top].sum())
    assert len(levels)==10 and np.max(np.diff(levels))<.17 and levels[-1]==6.12
    assert top.sum()==14 and np.all(abs(coords-[X,Z])<.002)

outside=(v>-.14)&(v<.8)&(u>1)&(u<28)
for y,paint in [(4.04,[166,104,76]),(4.20,[135,69,48]),(4.36,[72,42,40])]:
    row=outside&(abs(h-y)<.06)
    print('strip',y,row.sum(),'returns',np.median(rgb[row],axis=0))
    assert row.sum()>150 and np.max(abs(np.median(rgb[row],axis=0)-paint))<4
    if y>4.3:
        assert abs(np.percentile(v[row],95)-.5)<.03
