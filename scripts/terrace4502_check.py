"""I. Hatvaniho 4126/15. Registered pass 36 and GKÚ/NLC HRES.

python3 scripts/terrace4502_check.py /path/to/units /path/to/ortho
The seasonal parasol positions come from the aerial survey. They are
absent from the mobile scan, which does resolve the tables beneath.
"""
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import label

data=Path(__file__).resolve().parents[1]/'public/data'
model=next(m for m in json.loads((data/'rs-buildings-3d.json').read_text()) if m['i']==4502)
p=np.asarray(model['p'])
with np.load(Path(sys.argv[1])/'36/t_-8_-4.npz',allow_pickle=False) as t:
    points=t['p'].astype(float)
    tint=t['rgb'].astype(float)
inside=(abs(points[:,0]+621)<25)&(abs(points[:,2]+271)<25)
x,h,z=points[inside].T
red,green,blue=tint[inside].T
h-=model['yg']+.14

def local(i,xz):
    a,c=p[(i+1)%6]-p[i]
    return (xz-p[i])@np.array([[a,-c],[c,a]])/np.hypot(a,c)

def slab(lo,hi,near,far,low,high):
    return (u>=lo)&(u<hi)&(v>=near)&(v<far)&(h>=low)&(h<high)

u,v=local(0,np.c_[x,z]).T
for lo,hi in [(11.48,13.07),(17.65,18.86),(20.67,21.94),(22.03,23.12),(23.34,24.48)]:
    hit=slab(lo,hi,-1.34,-1.06,3.04,4.14)
    print('Cooling unit',lo,hit.sum(),round(np.median(v[hit]),3))
    assert hit.sum()>85 and abs(np.median(v[hit])+1.20)<.04
    assert np.ptp(u[hit])>.85 and (red[hit]<85).sum()>10
for lo,hi in [(.8,2.7),(22.97,24.69)]:
    hit=slab(lo,hi,-2.14,-1.76,2.94,3.80)
    assert hit.sum()>100 and abs(np.median(v[hit])+1.95)<.07

u,v=local(1,np.c_[x,z]).T
for center in [6.17,7.59]:
    pale=slab(center-.48,center+.48,-.3,1.38,3.45,4.25)&(red>200)&(green>196)
    assert pale.sum()>30 and abs(np.median(u[pale])-center)<.1
rust=slab(5.41,8.35,-.3,.25,2.93,4.18)&(red-green>32)&(red>125)
assert rust.sum()>235
u,v=local(5,np.c_[x,z]).T
bin_=slab(19.62,21,.14,.56,.11,1.51)&(red>green*1.25)&(green>blue*1.21)
assert bin_.sum()>95 and abs(np.median(u[bin_])-20.2)<.09

u,v=local(4,np.c_[x,z]).T
walk=slab(9,12,.2,4.2,0,.68)
deck=slab(12.55,18.65,.2,4.2,0,.68)
rise=np.median(h[deck])-np.median(h[walk])
print('Deck vs walkway',deck.sum(),walk.sum(),round(rise,3))
assert abs(rise-.22)<.015 and min(deck.sum(),walk.sum())>940
sign=slab(9.82,12.41,.05,.22,4.14,5.25)&(red<130)
print('Sign',sign.sum(),round(np.median(v[sign]),3))
assert sign.sum()>=25 and abs(np.median(v[sign])-.09)<.02
for a,d in [(13.95,.62),(16.92,.76),(13.93,2.79),(16.98,2.81)]:
    hit=slab(a-.43,a+.43,d-.43,d+.43,1.15,1.32)
    print('Table',a,d,hit.sum(),round(np.median(h[hit]),3))
    assert hit.sum()>34 and np.ptp(u[hit])>.58 and np.ptp(v[hit])>.58
for a in [12.87,14.75,16.32,18.02]:
    hit=slab(a-.57,a+.57,4.14,4.84,.62,1.42)
    assert hit.sum()>85 and abs(np.median(u[hit])-a)<.08
    print('Planter',a,hit.sum(),round(np.median(v[hit]),3))

pixels=np.asarray(Image.open(Path(sys.argv[2])/'Ortofoto_hres--655--305-350.jpg'))
tags,count=label(pixels.min(2)>199)
for a,d in [(13.56,1.33),(17.08,1.26)]:
    mask=np.bincount(tags.ravel())
    found=[]
    for n in np.where((mask>100)&(mask<160))[0]:
        rows,cols=np.where(tags==n)
        uv=local(4,np.c_[cols+.5,rows+.5]*68/350+[-655,-305])
        if np.linalg.norm(uv.mean(0)-[a,d])<.05:
            found.append(np.ptp(uv,axis=0))
    assert len(found)==1 and np.all(abs(found[0]-[2.83,2])<.11)
    print('Summer shade',a,d,np.round(found[0],3))
