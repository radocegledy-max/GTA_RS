"""Reproduce the 5043_0 facade from pass 47. Run scripts/clinic5043.py /tmp/rs63/units."""
from pathlib import Path
import json
import sys
import numpy as np


data=Path(__file__).resolve().parents[1]/'public/data'
model=next(m for m in json.loads((data/'rs-buildings-3d.json').read_text()) if m['i']==5043)
p=np.asarray(model['p'])
atlas=json.loads((data/'rs-scan-facades.json').read_text())
assert '5043_0' in atlas['photoKeys']
rows=[]
for file in ('t_1_-3','t_2_-3'):
    with np.load(Path(sys.argv[1])/'47'/(file+'.npz'),allow_pickle=False) as t:
        rows.append(np.c_[t['p'],t['rgb']])
x,h,z,r,g,blue=np.concatenate(rows).astype(float).T
h-=model['yg']+.14


def local(i):
    a,c=p[(i+1)%len(p)]-p[i]
    return ((np.c_[x,z]-p[i])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T


for j,l,t in [(7,5.3,3.98),(9,3.28,7.01)]:
    u,v=local(j)
    k=(u>1.3)&(u<l)&(v>-2.5)&(v< -1)&(h>1.36)&(h<t)
    print('return',j,k.sum(),round(np.median(v[k]),3))
    assert k.sum()>460 and abs(np.median(v[k])+1.6)<.05
u,v=local(0)
u-=1.6
for station,depth,lower in [(1.24,.25,None),(2.64,.22,None),(4.21,.27,None),
                            (6.51,.26,.29),(9.04,.28,.24),(11.47,.23,.33),
                            (13.86,.22,.22),(16.32,.15,None)]:
    k=(abs(u-station)<.41)&(abs(v-.19)<.46)
    strip=k&(h>3.8)&(h<5)
    plane=np.median(v[strip])
    upper=k&(h>(6.24 if station==6.51 else 5.43))&(h<6.6)
    dz=plane-np.median(v[upper])
    print('upper',station,upper.sum(),round(dz,3))
    assert strip.sum()>32 and upper.sum()>=18 and abs(dz-depth)<.035
    if lower:
        low=k&(h>1.86)&(h<2.82)
        dz=plane-np.median(v[low])
        print('lower',station,low.sum(),round(dz,3))
        assert low.sum()>=34 and abs(dz-lower)<.035
    elif station<5:
        low=k&(h>2.43)&(h<3.54)
        print('flush',station,low.sum(),round(plane-np.median(v[low]),3))
        assert low.sum()>40 and abs(plane-np.median(v[low]))<.04
        assert np.mean(blue[low])<np.mean(blue[strip])*.75
pole=(abs(u-1.93)<.16)&(abs(v-.1)<.18)&(h>7.72)
print('upright',pole.sum(),round(h[pole].max(),2))
assert len(np.unique(np.round(h[pole],2)))==12 and abs(h[pole].max()-9.6)<.02
