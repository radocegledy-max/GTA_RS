"""Recheck Trhové námestie and Šrobárova in independent SRF1 inputs."""
from pathlib import Path
import json
import sys
import numpy as np


data = Path(__file__).resolve().parents[1] / 'public/data'
models = {b['i']:b for b in json.loads((data/'rs-buildings-3d.json').read_text())}


def wall(i,j,n,tile):
    b = models[i]
    p = np.asarray(b['p'])
    tx,tz = (p[(j+1)%len(p)]-p[j])/np.linalg.norm(p[(j+1)%len(p)]-p[j])
    with np.load(Path(sys.argv[1])/str(n)/(tile+'.npz'),allow_pickle=False) as t:
        x,h,z = t['p'].astype(float).T
    u,v = ((np.c_[x,z]-p[j])@np.array([[tx,-tz],[tz,tx]])).T
    return u,v,h-(b['yg']+.14)


for n in (16,20,26):
    u,v,h = wall(2813,4,n,'t_0_2')
    plaster = (u>4)&(u<13.9)&(abs(v)<1)&(h>4)&(h<7.6)
    assert plaster.sum()>500
    plane = np.polyval(np.polyfit(u[plaster],v[plaster],1),u)
    d = v-plane
    # Match the wall laterally. All three raw dates include the thin
    # upper stem and the separate, wider cap on the opposing pitch.
    pole = (abs(u-4.94)<.27)&(abs(d+.53)<.55)&(h>10.44)&(h<13.5)
    rear = (abs(u-10.23)<.36)&(abs(d+6.20)<.42)&(h>10.46)&(h<12.5)
    shoulder = (abs(u-5.09)<.35)&(abs(d+.86)<.55)&(h>9)&(h<10.36)
    for mask,axis,offset,tip in [(pole,4.94,-.53,12.58),(rear,10.23,-6.2,11.27),(shoulder,5.09,-.86,10.02)]:
        measured = [np.median(u[mask]),np.median(d[mask]),np.percentile(h[mask],98)]
        print(n,mask.sum(),np.round(measured,3))
        assert mask.sum()>15 and np.all(abs(np.asarray(measured)-[axis,offset,tip])<[.2,.26,.38])
    # Discontinuity between a recessed reveal and the next plaster
    # return. Outside this slit there are continuous scan lines.
    strip = (h>4.61)&(h<6.44)&(abs(d)<.48)
    slot = strip&(u>8.46)&(u<8.77)
    sides = strip&(((u>7.84)&(u<8.14))|((u>9)&(u<9.31)))
    jamb = strip&(u>8.18)&(u<8.4)&(d<-.13)
    housing = (abs(u-11.04)<.43)&(h>5.46)&(h<6.18)&(d>.17)&(d<.5)
    print(n,'slot',slot.sum(),'sides',sides.sum(),'jamb',jamb.sum(),'housing',housing.sum())
    assert sides.sum()>10*slot.sum() and jamb.sum()>4 and housing.sum()>10


u,v,h = wall(2811,6,20,'t_0_1')
centre = (u>6.68)&(u<7.34)&(v>-.7)&(v<0)
slit = centre&(h>4.05)&(h<5.02)
plaster = centre&(((h>3.4)&(h<4.02))|((h>5.08)&(h<5.67)))
inset = np.median(v[plaster])-np.median(v[slit])
print('gable',slit.sum(),plaster.sum(),round(inset,3))
assert slit.sum()>=5 and plaster.sum()>26 and .16<inset<.26
u,v,h = wall(2811,7,20,'t_0_1')
for l,r in [(6.1,6.69),(12.62,13.21),(18.71,19.1)]:
    pier = (u>l)&(u<r)&(h>3)&(h<6.35)&(v>.34)&(v<.87)
    strip = (u>l-.85)&(u<l-.2)&(h>5.71)&(h<6.35)&(v>.34)&(v<.87)
    relief = np.median(v[pier])-np.median(v[strip])
    print('pier',l,pier.sum(),round(relief,3))
    assert pier.sum()>75 and strip.sum()>10 and .026<relief<.14
