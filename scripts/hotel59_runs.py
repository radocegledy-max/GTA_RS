"""Verify súp. č. 59 recesses using original per-pass colour returns."""
from pathlib import Path
import json
import sys
import numpy as np


data = Path(__file__).resolve().parents[1] / 'public/data'
model = next(b for b in json.loads((data/'rs-buildings-3d.json').read_text()) if b['i']==2385)
p = np.asarray(model['p'])


def wall(raw,j):
    tx,tz = (p[(j+1)%4]-p[j])/np.linalg.norm(p[(j+1)%4]-p[j])
    u,v = ((raw[:,[0,2]]-p[j])@np.array([[tx,-tz],[tz,tx]])).T
    return u,v,raw[:,1]-(model['yg']+.14)


for n in (25,43):
    chunks = []
    for tile in ('t_-6_1','t_-5_1','t_-6_0'):
        with np.load(Path(sys.argv[1])/str(n)/(tile+'.npz'),allow_pickle=False) as t:
            chunks.append(t['p'].astype(float))
    raw = np.concatenate(chunks)
    u,v,h = wall(raw,2)
    road = (u>.4)&(u<11)&(h<1)&(v>1)&(v<2.8)
    assert road.sum()>70
    ground = np.median(h[road])
    print(n,'pavement',round(ground,3))
    # Fit the slanted plaster plane just above the lintels.
    y = h-ground
    plaster = (u>.3)&(u<11.9)&(y>6.68)&(y<7.16)&(abs(v)<.4)
    assert plaster.sum()>230
    depth = np.polyval(np.polyfit(u[plaster],v[plaster],1),u)-v
    for axis in (2.94,7.86,10.17):
        centre = axis + (.22 if n==25 else .07)
        inside = (abs(u-centre)<.57)&(y>4.96)&(y<6.39)&(abs(v)<.9)
        margin = abs(u-centre)
        sides = (margin>.92)&(margin<1.09)&(y>4.96)&(y<6.39)&(abs(v)<.55)
        inset = np.median(depth[inside])-np.median(depth[sides])
        print(n,'axis',axis,'returns',inside.sum(),'recess',round(inset,3))
        assert inside.sum()>65 and sides.sum()>25 and .127<inset<.65
    if n==43:
        # The narrow light is higher than the six paired windows.
        u,v,h = wall(raw,3)
        opening = (abs(u-27.82)<.26)&(h>5.47)&(h<6.54)&(abs(v)<.6)
        below = (abs(u-27.82)<.26)&(h>4.61)&(h<5.24)&(abs(v)<.6)
        inset = np.median(v[below])-np.median(v[opening])
        print(n,'small side light',opening.sum(),'recess',round(inset,3))
        assert opening.sum()>55 and below.sum()>20 and .13<inset<.4
