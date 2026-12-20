"""Družstevná 833/5. Check the original registered SRF1 pass tiles.
python3 scripts/link833_check.py /path/to/units /path/to/ortho
The raw coordinates in per-run tiles already include horizontal registration.
"""
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image

data=Path(__file__).resolve().parents[1]/'public/data'
model=next(m for m in json.loads((data/'rs-buildings-3d.json').read_text()) if m['i']==2485)
p=np.asarray(model['p'])
def frame(k):
    x,z=p[k+1]-p[k]
    return np.array([[x,-z],[z,x]])/np.hypot(x,z)

def profile(n,k):
    blocks=[]
    for j in ('6_0','6_1'):
        with np.load(Path(sys.argv[1])/str(n)/('t_'+j+'.npz'),allow_pickle=False) as t:
            blocks.append(t['p'].astype(float))
    x,y,z=np.concatenate(blocks).T
    u,v=((np.c_[x,z]-p[k])@frame(k)).T
    return u,v,y-model['yg']-.14

# Measure recesses relative to the plaster immediately above each bay.
# Pass 47 is independently high by ~0.48 m at the foot of the wall.
for n in (46,47):
    u,v,h=profile(n,1)
    ground=(v>1.3)&(v<2.1)&(u>1)&(u<26)&(h>0)&(h<1.17)
    offset=np.median(h[ground])-.41
    assert abs(offset-(.48 if n==47 else 0))<.035
    h-=offset
    u-=(.24 if n==47 else 0)
    v-=.011*u
    wall=(v>-.35)&(v<.46)
    insets=[]
    for mid in [2.75,8.75,14.75,20.75,26.75]:
        bay=wall&(abs(u-mid)<2.46)
        strip=bay&(h>3.9)&(h<5.24)
        for low,high in [(2.1,3.45),(5.7,7.14)]:
            win=bay&(h>low)&(h<high)
            pier=wall&(abs(u-mid-3)<.28)&(h>low)&(h<high)
            assert win.sum()>35 and strip.sum()>34 and pier.sum()>4
            gap=np.median(v[strip])-np.median(v[win])
            assert gap>.14 and gap<.37,(n,mid,low,gap)
            assert np.median(v[pier])-np.median(v[win])>.07
            insets.append(gap)
    print('Pass',n,'window depths',np.round(insets,3))
    assert abs(np.median(insets)-.23)<.035

u,v,h=profile(46,0)
u+=.011*v
def part(l,r,d,e,y,t):
    return (u>=l)&(u<r)&(v>=d)&(v<e)&(h>=y)&(h<t)

for x in [16.01,19.22]:
    low=part(x-.17,x+.17,1,8.36,.5,2.77)
    high=part(x-.17,x+.17,1,8.36,2.77,3.8)
    print('Street-level glass and headers',x,low.sum(),high.sum())
    assert low.sum()>=510 and high.sum()>=330
    assert abs(np.median(u[low])-x)<.05 and abs(np.median(u[high])-x)<.05
for j in range(3):
    left=2.52+j*1.55
    unit=part(16,19,left,left+1.55,4.68,6.34)
    limits=np.percentile(np.c_[u[unit],v[unit],h[unit]],[6,94],axis=0)
    print('Roof cabinet',j+1,unit.sum(),np.round(limits,3))
    assert unit.sum()>=235
    assert np.max(abs(limits[:,0]-[16.59,18.01]))<.09
    assert np.max(abs(limits[:,2]-[4.62,6.08]))<.12
    assert np.max(abs(limits[:,1]-[left+.49,left+1.53]))<.16
screen=part(16.03,16.33,8.76,12.76,.95,3.61)
post=part(18.95,19.25,11.41,11.83,.95,3.61)
beam=part(15.49,16.38,8.65,14.9,3.55,4.1)
print('Screen, post, beam',screen.sum(),post.sum(),beam.sum())
assert screen.sum()>=230 and post.sum()>=35 and beam.sum()>=130
assert abs(np.median(v[post])-11.58)<.08
assert np.ptp(h[post])>2.2 and np.ptp(v[beam])>5.5
# GKÚ/NLC HRES shows a light porch, a lower grey canopy and then
# the end shadow, also visible on the adjacent paving. The first cycle
# confirms the remaining span to the next building.
def light(cycle,x0,x1,d,e):
    raw=np.asarray(Image.open(Path(sys.argv[2])/('Ortofoto_'+cycle+'-463-33-390.jpg')))
    grid=np.stack(np.mgrid[x0:x1:.2,d:e:.2],axis=-1).reshape(-1,2)
    px,pz=np.rint((grid@frame(0).T+p[0]-[463,33])*5).astype(int).T
    return np.median(raw[pz,px].mean(axis=1))

porch=light('hres',16,18.4,7.4,8.15)
roof=light('hres',16,18.4,8.9,15.4)
shadow=light('hres',19.7,20.7,9,15)
end=light('1cyklus',16,18.4,14,16.86)
print('Porch, canopy, shadow, first cycle',porch,roof,shadow,end)
assert porch>195 and 105<roof<151 and shadow<55 and 94<end<125
