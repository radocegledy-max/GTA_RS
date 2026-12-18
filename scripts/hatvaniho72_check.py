"""Section test on two separate Hatvaniho runs, using exterior points only.

python3 -B scripts/hatvaniho72_check.py /path/to/parts
Inputs are pass52.zip and pass54.zip. No colours or images are exported.
"""
from pathlib import Path
import sys
import zipfile
import numpy as np
import part_datum as pd
import scan_datum as sd


def section(path,n):
    bias=sd.read(sd.DATA/'rs-wall-alignment.json')['registration']['bias']
    blocks=[]
    a=np.cos(.619)
    c=np.sin(.619)
    with zipfile.ZipFile(path/f'pass{n}.zip') as archive:
        for i in [-6,-5]:
            name=f't_{i}_-2.npz'
            x,y,z,_,_=pd.voxels(archive.read(name),i,-2,bias)
            x+=404.6
            z+=106.7
            X,Z=x*a-z*c,x*c+z*a
            # D=0 at the turret reference, D increases towards the gate.
            d=(-Z-.073*(X+.4))/(1+.073**2)
            v=(-.4-X+.073*Z)/np.hypot(1,.073)
            # Local ties to the turret and pavement. Not a global pass
            # correction and not used outside this street section.
            d-=.36 if n==54 else -.17
            h=y+1.035+(1.41 if n==54 else .95+.005*d)
            k=(d>0)&(d<39.4)&(v>-.7)&(v<1.6)&(h>-.8)&(h<12.5)
            blocks.append(np.c_[d[k],v[k],h[k]])
    return np.vstack(blocks).T


def check(path,n):
    d,v,h=section(path,n)
    # Verify the local height tie on ten pavement sections.
    residual=[]
    for a in range(0,40,4):
        k=(d>a)&(d<a+4)&(v>.65)&(v<1.6)
        assert k.sum()>90
        residual.append(abs(np.quantile(h[k],.05)-(.27-.0154*(a+2))))
    assert max(residual)<.11,(n,residual)
    def recess(center,b,t):
        k=(h>b)&(h<t)&(v<.65)
        distance=abs(d-center)
        opening=k&(distance<.45)
        jamb=k&(distance>.77)&(distance<1.02)
        assert opening.sum()>25 and jamb.sum()>15
        return np.median(v[jamb])-np.median(v[opening]),int(opening.sum())
    # Independent depth contrast on eleven upper bays. No expected
    # height or masonry colour enters the physical depth measurement.
    axes=[3.74,7.64,9.64,12.95,16.04,18.04,21.39,25.19,29.14,33.05,37.05]
    upper=[recess(u,6.54,8.52) for u in axes]
    assert all(gap>.07 for gap,_ in upper),upper
    assert abs(recess(3.74,2.5,3.8)[0])<.10
    for u in [9.64,16.04]:
        assert recess(u,.45,1.31)[0]>.19
        assert recess(u,2.5,3.8)[0]>.10
    for u in [7.64,12.95,18.04,21.39,25.19,33.05,37.05]:
        assert recess(u,2.5,3.8)[0]>.10
    print(n,dict(upper=len(upper),samples=sum(count for _,count in upper),
                 medianRecess=round(float(np.median([gap for gap,_ in upper])),3),
                 maxPavementError=round(float(max(residual)),3)))


if __name__=='__main__':
    for number in [52,54]:
        check(Path(sys.argv[1]),number)
