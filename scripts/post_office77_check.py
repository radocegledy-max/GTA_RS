"""Pošta Jánošíkova 1. SRF1 pass 43 entrance strip.

python3 scripts/post_office77_check.py PATH_TO_UNITS
XYZ uses registered world coordinates in PATH_TO_UNITS/43/t_*_*.npz['p'].
"""
import json
from pathlib import Path
import sys
import numpy as np


def section(path):
    b=next(b for b in json.loads(Path('public/data/rs-buildings-3d.json').read_text()) if b['i']==2198)
    a,c=np.asarray(b['p'][1:3])
    dx,dz=(c-a)/np.linalg.norm(c-a)
    samples=[]
    for f in sorted((path/'43').glob('t_*.npz')):
        with np.load(f, allow_pickle=False) as arrays:
            x,y,z=arrays['p'].astype(float).T
        x-=a[0]
        z-=a[1]
        u,v=x*dx+z*dz,z*dx-x*dz
        h=y-b['yg']-.14
        keep=(u>0)&(u<30.48)&(abs(v)<3)&(h>-.7)&(h<8)
        if keep.any():
            samples.append(np.c_[u[keep],v[keep],h[keep]])
    return np.vstack(samples).T


def check(path):
    u,v,h=section(path)
    face=(u>14)&(u<29.8)&(h>.9)&(h<2.5)&(abs(v)<.6)
    wall=np.median(v[face])
    assert abs(wall-.25)<.03
    plane=v-wall
    door=(u>6.98)&(u<11.26)&(h>.8)&(h<2.36)&(plane>-1.67)&(plane<-.44)
    assert door.sum()>400 and abs(np.median(plane[door])+1.04)<.06
    visor=(u>6.72)&(u<11.43)&(plane>1.82)&(h>2.91)&(h<3.5)
    assert visor.sum()>300 and abs(np.median(plane[visor])-2.328)<.09
    print('Door',int(door.sum()),round(float(np.median(plane[door])),3),
          'canopy',int(visor.sum()),round(float(np.median(plane[visor])),3))
    for j in range(12):
        x=12.28+(j+.5)*(30.06-12.28)/12
        bay=(abs(u-x)<.42)&(h>2.91)&(h<3.55)&(abs(plane)<.52)
        assert bay.sum()>=30 and abs(np.median(plane[bay])+.266)<.09
    for x in (6.04,12.23):
        post=(abs(u-x)<.21)&(plane>1.5)&(plane<2.26)&(h>.58)&(h<7.3)
        assert post.sum()>150 and abs(h[post].max()-7)<.12
        assert abs(np.median(plane[post])-1.89)<.1
    for start,end,top in ((0,1.52,.29),(1.71,1.86,.18),(1.95,2.1,.07),(2.32,2.62,-.05)):
        tread=(u>6.57)&(u<11.53)&(plane>start)&(plane<end)&(h<.6)
        assert tread.sum()>=45 and abs(np.median(h[tread])-top)<.02
        print('Step',int(tread.sum()),round(float(np.median(h[tread])),3))


if __name__=='__main__':
    check(Path(sys.argv[1]))
