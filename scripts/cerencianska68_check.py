"""Reproject the balcony planes and the approach stairs into colour SRF1.

Run python3 -B scripts/cerencianska68_check.py from the project root.
The street facade is registered on its own exposed masonry and pavement,
independently of the new and previous balcony thicknesses and step heights.
"""
import json
import subprocess
import numpy as np
from bodona import returns


def verify(row):
    x,y,z=np.vstack(list(returns((-604,-739,-556,-700)))).T
    dx,dz=row['dx'],row['dz']
    u=(x-row['x0'])*dx+(z-row['z0'])*dz
    v=(x-row['x0'])*dz-(z-row['z0'])*dx
    h=y-row['base']
    # Unobstructed sections to either side of the projected bay.
    solid=((u>10.9)&(u<16.1))|((u>30.1)&(u<36.0))
    strip=(abs(v)<.42)&(h>2)&(h<15)&solid
    ground=(u>21)&(u<25)&(v>5)&(v<7.5)&(abs(h)<1.2)
    assert strip.sum()>1000 and ground.sum()>80
    shift=np.median(v[strip])
    zero=np.median(h[ground])
    assert .07<shift<.24 and .41<zero<.66
    v=v-shift
    h=h-zero+.06  # game pavement at the foot of the stairs
    total=0
    before=[];after=[]
    for panel in row['rails']:
        lo,hi=np.min(panel,axis=0),np.max(panel,axis=0)
        centre=np.mean(panel,axis=0)
        # Compare all observations in a wide depth band between masonry
        # and sidewalk. Near the end stacks, exclude the dark side piers.
        a,b=(2.0,4.0) if 16<centre[0]<30 else (.9,2.1)
        m=((u>lo[0]+.16)&(u<hi[0]-.16)&(v>a)&(v<b)&
           (h>lo[2]+.08)&(h<hi[2]-.08))
        old=abs(np.median(v[m])-1.145)
        new=abs(np.median(v[m])-centre[1])
        assert m.sum()>=12 and new<.18 and old>new+.12,(centre,m.sum(),old,new)
        total+=m.sum()
        before.append(old)
        after.append(new)
    count=0
    for step in row['steps']:
        lo,hi=np.min(step,axis=0),np.max(step,axis=0)
        mask=((u>21.5)&(u<25)&(v>lo[1]+.014)&(v<hi[1]-.014)&(h>.04)&(h<1.4))
        delta=abs(np.median(h[mask])-lo[2])
        assert mask.sum()>=12 and delta<.17,(lo,mask.sum(),delta)
        count+=mask.sum()
    print('SRF1 railing samples',total,'median plane errors',round(float(np.median(before)),3),
          round(float(np.median(after)),3),'stair samples',count)


if __name__=='__main__':
    out=subprocess.check_output(['node','scripts/cerencianska68_test.mjs','--report'],text=True)
    verify(json.loads(out.splitlines()[-1]))
