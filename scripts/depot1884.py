"""Okružná 1884/118. Run scripts/depot1884.py /tmp/rs63/units."""
from pathlib import Path
import json
import sys
import numpy as np


data=Path(__file__).resolve().parents[1]/'public/data'
model=next(m for m in json.loads((data/'rs-buildings-3d.json').read_text()) if m['i']==1)
p=np.asarray(model['p'])
atlas=json.loads((data/'rs-scan-facades.json').read_text())
assert all('1_'+str(i) in atlas['photoKeys'] for i in [9,10,11])
rows=[]
for file in ['t_-12_13','t_-12_14','t_-11_13','t_-11_14']:
    with np.load(Path(sys.argv[1])/'9'/(file+'.npz'),allow_pickle=False) as t:
        x,h,z=t['p'].astype(float).T
        rows.append(np.c_[x,z,h-model['yg']-.14,t['rgb']])
x,z,h,red,green,blue=np.concatenate(rows).T


def local(i):
    a,c=p[i+1]-p[i]
    return ((np.c_[x,z]-p[i])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T


# The blank wall and the independently fitted door return at the other
# end of the garage. Use the same registered pass as the gate badges.
u,v=local(7)
side=(u>1.3)&(u<np.linalg.norm(p[7]-p[8]))&(abs(v)<.53)&(h>.45)&(h<8.6)
slope,origin=np.polyfit(u[side],v[side],1)
assert side.sum()>1800 and abs(slope-.036)<.003 and abs(origin-.02)<.018
assert np.median(abs(v[side]-origin-slope*u[side]))<.08
u,v=local(8)
mask=((h>3.1)&(h<4.2)&(u<4.6)|(h>4.8)&(h<8.8)&(u<2.77)&((h<5.85)|(h>7.72)))
front=mask&(u>0)&(v>.49)&(v<1.17)
slope,origin=np.polyfit(u[front],v[front],1)
assert front.sum()>400 and abs(slope+.056)<.004 and abs(origin-.939)<.015
print('plain and return planes',side.sum(),front.sum())
for l,r,y,t,depth,n in [(1.48,2.96,.42,2.45,.33,90),(.79,1.36,6.16,7.53,.25,12),(2.21,2.60,6.16,7.53,.25,7)]:
    hit=(u>=l)&(u<r)&(h>=y)&(h<t)&(v>.12)&(v<1.28)
    delta=origin+slope*u[hit]-v[hit]
    assert len(delta)>=n and abs(np.median(delta)-depth)<.045
    assert (red[hit]<45).sum()>=3
    print('return',l,len(delta),'median setback',round(np.median(delta),3))

u,v=local(9)
for axis in [2.46,7.37,12.83,17.7,22.53,27.44]:
    badge=(abs(u-axis)<.15)&(h>.65)&(h<3.15)&(v>.52)&(v<1.6)&(red>green+15)
    assert badge.any() and np.max(abs(h[badge]-1.77))<.15
u,v=local(10)
unit=(v>.12)&(v<.6)&(u>5.48)&(u<7.2)&(h>3.5)&(h<4.4)
assert unit.sum()>=25 and np.ptp(u[unit])>.75 and abs(np.median(v[unit])-.32)<.06
u,v=local(11)
front=(u>1)&(u<9)&(h>5)&(h<8.5)&(v>.4)&(v<1.55)
slope,origin=np.polyfit(u[front],v[front],1)
print('fitted front',front.sum(),round(origin,3),round(slope,3))
assert abs(origin-.689)<.02 and abs(slope-.051)<.005
slot=(u>4.65)&(u<6.2)&(v>-7)&(v<1.5)
for y,depth in [(.77,-1.57),(.99,-1.96),(1.21,-2.30),(1.43,-2.77),(1.65,-3.19)]:
    sel=slot&(abs(h-y)<.04)
    assert sel.sum()>12 and abs(np.median(v[sel])-depth)<.08
landing=slot&(v>-1.21)&(v<.86)
assert landing.sum()>40 and abs(np.median(h[landing])-.55)<.05
wall=slot&(h>2)&(h<4.18)
assert wall.sum()>95 and abs(np.median(v[wall])+5.48)<.05
print('rear plane',wall.sum(),round(np.median(v[wall]),3),'depth',round(origin+slope*5.34-np.median(v[wall]),3))
