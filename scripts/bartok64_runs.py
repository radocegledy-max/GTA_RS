"""Check 2570 against private per-run SRF1 tiles. Pass the units directory as argv[1]."""
from pathlib import Path
import json
import sys
import numpy as np

source = Path(sys.argv[1])
data = Path(__file__).resolve().parents[1] / 'public' / 'data'
model = next(b for b in json.loads((data / 'rs-buildings-3d.json').read_text()) if b['i'] == 2570)
p = np.asarray(model['p'])
summary = {}
for run in (16,20,24):
    with np.load(source / str(run) / 't_0_2.npz',allow_pickle=False) as t:
        x,h,z = t['p'].T
    h = h - model['yg'] - .14
    tx,tz = p[4]-p[3]
    tx,tz = np.array([tx,tz]) / np.hypot(tx,tz)
    u = tx*(x-p[3,0])+tz*(z-p[3,1])
    v = tx*(z-p[3,1])-tz*(x-p[3,0])
    ground = h[(u>-.1)&(u<10)&(v>-.3)&(v<1.6)]
    ridge = h[(x>1)&(x<8)&(z>200.5)&(z<203.5)]
    summary[run] = np.array([np.percentile(ground,3),np.percentile(ridge,98)])
    if run == 20:
        for lo,hi,bottom,top,depth in [(2.87,3.54,5.92,6.69,.2),(4.5,5.47,4.76,6.71,.39),
                                        (6.42,7.2,5.96,6.72,.2),(2.8,3.88,1.5,3.53,.49)]:
            k=(u>lo)&(u<hi)&(h>bottom)&(h<top)&(abs(v)<1)
            assert k.sum()>30 and abs(np.median(v[k])+.07+depth)<.09
        for d,y in [(.15,.94),(.42,.73),(.73,.51),(1.2,.40)]:
            k=(u>2.65)&(u<3.96)&(abs(v-d)<.1)&(h<1.6)
            assert abs(np.median(h[k])-y)<.12
        for s,t,hi,lo in [(206.46,211.57,4.72,3.69),(211.34,216.47,4.61,3.08),(215.94,221.25,4.13,2.88)]:
            d=z-.031*x
            k=(x>-.5)&(x<3.7)&(d>s)&(d<t)&(abs(h-hi-(lo-hi)*(d-s)/(t-s))<.15)
            assert np.count_nonzero(k)>65 and np.ptp(d[k])>3
print('2570 ground and ridge:',summary)
assert np.all(abs(summary[16]-summary[20])<.45)
assert abs(summary[20][1]-9.51)<.19
offset=summary[24]-summary[20]
assert np.all((offset>4.8)&(offset<5.9)) and abs(offset[0]-offset[1])<.44

# The only persistent high cluster is in the open yard. Its branches
# surround a void. Do not extrapolate the house roof across the garden.
for run in (16,20,26):
    with np.load(source / str(run) / 't_-1_2.npz',allow_pickle=False) as t:
        x,h,z = t['p'].T
    h = h - model['yg'] - .14
    sel = (x> -10)&(x< -2)&(z>220)&(z<228)&(h>10.9)
    t = np.c_[x[sel],z[sel],h[sel]]
    low,high = np.percentile(t,[3,97],axis=0)
    mid = (low+high)/2
    assert len(t)>6200 and abs(mid[0]+5.1)<.5 and abs(mid[1]-224.04)<.47
    assert np.all((high-low)[:2]>4.85)
    tip = np.percentile(t[:,2],99)
    assert 13.95<tip<14.59
    print(run,'crown points',len(t),'centre',mid[:2],'P99',tip)

# Three north-facing returns. Check the narrow projections and the recess
# of the short window in two drives. Registration of drive 24 is excluded.
def strip(run,edge):
    rows=[]
    for tile in ['t_-1_2.npz','t_0_2.npz']:
        with np.load(source / str(run) / tile,allow_pickle=False) as t:
            x,y,z=t['p'].T
            rows.append(np.c_[x,y-model['yg']-.14,z,t['rgb'].mean(axis=1)])
    x,h,z,value=np.concatenate(rows).T
    a,c=p[edge+1]-p[edge]
    u,v=((np.c_[x,z]-p[edge])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T
    return u,v,h,value


for run,floor in [(20,.29),(26,.62)]:
    u,v,h,value=strip(run,4)
    for axis in [1.04,4.48]:
        sel=(abs(u-axis)<.2)&(v>.12)&(v<.88)&(h>floor+2.9)&(h<floor+4.0)
        assert sel.sum()>12 and np.percentile(v[sel],90)>.46
    centre=(u>2.34)&(u<3.54)&(abs(v)<.6)
    plaster=centre&(h>floor+1.24)&(h<floor+1.53)
    window=centre&(h>floor+1.91)&(h<floor+2.94)
    depth=np.median(v[plaster])-np.median(v[window])
    assert abs(depth-.22)<.035 and window.sum()>60
    print('2570_4 recess',run,window.sum(),round(depth,3))
for run in (16,20):
    u,v,h,value=strip(run,3)
    sign=(u>7.84)&(u<9.46)&(h>2.66)&(h<3.65)&(abs(v)<.13)
    surround=(u>7.84)&(u<9.46)&(h>3.76)&(h<4.2)&(abs(v)<.13)
    assert sign.sum()>110 and np.median(value[sign])<np.median(value[surround])*.65
    print('2570_3 sign',run,sign.sum())
u,v,h,value=strip(26,6)
for a,c,plane,d in [(1.8,2.75,.14,.22),(4.78,5.47,.17,.45),
                     (5.62,6.21,.16,-.21),(7.28,8.35,.20,.33),(8.86,9.5,.16,.44)]:
    sel=(u>a)&(u<c)&(abs(v)<.6)&(h>2.18)&(h<2.86)
    depth=plane-np.median(v[sel])
    assert sel.sum()>22 and abs(depth-d)<.045
    print('2570_6 profile',a,c,sel.sum(),round(depth,3))
for a,c,y in [(.15,.43,.94),(.59,.77,.73),(1.06,1.5,.62)]:
    sel=(v>a)&(v<c)&(u>4.38)&(u<5.55)&(h<.97)
    assert sel.sum()>=12 and abs(np.median(h[sel])-y)<.04
