"""Mlynská 2795. Registered public SRF1, independent of the front photo."""
from house_evidence72 import np, sources, DATA, read

b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2795)
x,y,z,r,g,blue=sources([b])[0].T
h=y-b['yg']-.14
p=np.asarray(b['p'])
a,c=p[4]-p[3]
u,v=((np.c_[x,z]-p[3])@np.array([[a,c],[c,-a]])/np.hypot(a,c)).T
roof=(u>9)&(u<97)&(v>1)&(v<8.5)&(h>12)&(h<20)
projected=12.1+(v+.55)*(17.4-12.1)/(8.65+.55)
error=abs(h-projected)
print('Front roof pitch',roof.sum(),np.round(np.percentile(error[roof],[50,90]),3))
assert roof.sum()>13000 and np.median(error[roof])<.13
for i in range(10,95,13):
    station=roof&(u>=i)&(u<i+13)
    assert station.sum()>1300 and np.median(error[station])<.24
cap=(u>41.3)&(u<45.2)&(v>12)&(v<17.3)&(h>15.9)&(h<19.1)
assert cap.sum()>1000 and abs(np.percentile(h[cap],95)-18.2)<.06
print('Rear service room',cap.sum(),round(np.percentile(h[cap],95),2))
for target in [29.06,37.03]:
    shaft=(abs(u-target)<.19)&(abs(v-8.67)<.2)&(h>17.55)&(h<18.9)
    print('Ridge',target,shaft.sum(),np.round(h[shaft],2))
    assert shaft.sum()>=(10 if target==29.06 else 1)
for i in [2.54,4.32,6.12,7.94,9.76,11.56,13.4]:
    for level in [3.2,6.6,9.98]:
        pane=(abs(u-105.8)<.45)&(abs(v-i)<.43)&(abs(h-level)<.49)
        assert pane.sum()>=10 and np.median((blue-r)[pane])>=22
print('West: seven blue-glazed openings at three levels')
wall=(u>17.9)&(u<19.92)&(abs(v-.5)<.44)
reference=wall&(abs(h-8.5)<.52)
for level,d in [(2.9,.10),(6.5,.17),(9.8,.17)]:
    pane=wall&(abs(h-level)<.52)
    recess=np.median(v[pane])-np.median(v[reference])
    print('Front',level,pane.sum(),round(recess,3))
    assert pane.sum()>=90 and abs(recess-d)<.07

# The public downsample retains a single high point on the narrower shaft.
# Check the higher density returns separately when the private pass is mounted.
import sys
from pathlib import Path
if len(sys.argv)>1:
    rows=[]
    for key in ['t_-1_3','t_0_3','t_0_4','t_1_4']:
        f=Path(sys.argv[1])/'16'/(key+'.npz')
        if f.exists():
            with np.load(f,allow_pickle=False) as t:
                rows.append(t['p'].astype(float))
    x,h,z=np.concatenate(rows).T
    h-=b['yg']+.14
    u,v=((np.c_[x,z]-p[3])@np.array([[a,c],[c,-a]])/np.hypot(a,c)).T
    for target in [29.06,37.03]:
        hit=(abs(u-target)<.19)&(abs(v-8.67)<.2)&(h>17.72)&(h<19)
        print('Run 16 shaft',target,hit.sum(),round(max(h[hit]),2))
        assert len(np.unique(h[hit]))>=4 and abs(max(h[hit])-18.68)<.04
