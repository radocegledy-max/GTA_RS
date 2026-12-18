"""Pošta Jánošíkova 1, twin stacks on the shallow pitched wing.

python3 scripts/post_office78_check.py PATH_TO_UNITS
Compares the flight archive in public/airborne with registered pass 43.
"""
from pathlib import Path
import gzip
import json
import sys
import numpy as np


def section(path):
    b=next(b for b in json.loads(Path('public/data/rs-buildings-3d.json').read_text()) if b['i']==2198)
    a,c=np.asarray(b['p'][5:7])
    dx,dz=(c-a)/np.linalg.norm(c-a)
    def project(p):
        x,y,z=p.T
        u,v=(x-a[0])*dx+(z-a[1])*dz,(z-a[1])*dx-(x-a[0])*dz
        h=y-b['yg']-.14
        take=(u>30)&(u<35)&(v>-3)&(v<-1)&(h>10.9)&(h<12.8)
        return np.c_[u[take],v[take],h[take]]
    samples=[]
    for f in sorted((path/'43').glob('t_*.npz')):
        with np.load(f, allow_pickle=False) as arrays:
            samples.append(project(arrays['p'].astype(float)))
    d=Path('public/airborne')
    meta=json.loads((d/'index.json').read_text())
    dtype=[('p','<u2',(3,)),('cls','u1')]
    with gzip.open(d/meta['file'],'rb') as f:
        cloud=np.frombuffer(f.read(),dtype=dtype)
    xyz=cloud['p'][cloud['cls']==1]*meta['step']+meta['origin']
    return np.vstack(samples).T,project(xyz).T


def check(path):
    (u,v,h),(x,z,y)=section(path)
    for a,c,top in [(31.24,-1.92,12.12),(33.72,-1.94,12.40)]:
        body=(abs(u-a)<.55)&(v>-2.9)
        cap=(abs(x-a)<.40)&(z>-2.73)&(z<-1.2)
        assert cap.sum()>=20 and body.sum()>=200
        assert abs(np.quantile(y[cap],.8)-top)<.06
        assert abs(h[body].max()-top)<.10
        assert np.median(abs(u[body]-a))<.32
        assert abs(np.median(z[cap])-c)<.2
        print(a,int(body.sum()),int(cap.sum()),round(float(h[body].max()),2),
              round(float(np.quantile(y[cap],.8)),2))


if __name__=='__main__':
    check(Path(sys.argv[1]))
