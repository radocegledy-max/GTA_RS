"""python3 scripts/shed2798_runs.py /tmp/rs63/units

Warehouse 2426. The two drives have separate local asphalt levels.
The merged SRF1 data extend the side wall past the run split but
must not be used to calculate the roof height across the two datums.
"""
from pathlib import Path
import sys
from house_evidence72 import np, sources, sh, DATA, read

model=next(m for m in read(DATA/'rs-buildings-3d.json') if m['i']==2798)
ux,uz=np.array([8.8,4.8])/np.hypot(8.8,4.8)


def axes(x,z):
    return (x-78.8)*ux+(z-407.7)*uz,(z-407.7)*ux-(x-78.8)*uz


for drive in [15,16]:
    files=[Path(sys.argv[1])/str(drive)/f't_{j}_5.npz' for j in [0,1]]
    x,y,z=np.vstack([np.load(f)['p'] for f in files if f.exists()]).astype(float).T
    u,v=axes(x,z)
    floor=(u>7)&(u<16)&(v>-.7)&(v<2.22)
    grade=np.median(y[floor])
    h=y-grade
    print(drive,'ground',grade,'level returns',sum(floor&(abs(h)<.16)))
    assert abs(grade-(-2.32 if drive==15 else -3.44))<.035
    canopy=(v>3)&(v<5.13)&(u>2.31)&(u<12.21)&(h>2.52)&(h<3.36)
    dz=abs(h[canopy]-2.58-.266*(v[canopy]-3))
    print(drive,'front plane',canopy.sum(),'MAD',np.median(dz))
    assert canopy.sum()>165 and np.median(dz)<.09 and np.percentile(dz,80)<.16
    for axis in [3.52,6.58,9.38,12.32]:
        post=(abs(u-axis)<.21)&(v>2.87)&(v<3.55)&(h>.23)&(h<2.61)
        assert np.unique(y[post]).size>=7
    side=(abs(u-16.86)<.18)&(v>0)&(v<3.04)&(h>.25)&(h<3.54)
    print(drive,'side',side.sum(),np.median(u[side]))
    assert side.sum()>320 and abs(np.median(u[side])-16.86)<.055
    if drive==16:
        high=(v>.15)&(v<4)&(u>12.34)&(u<16.75)&(h>3.1)&(h<3.63)
        dz=abs(h[high]-3.395+.0446*(u[high]-12.31))
        print(drive,'east plane',high.sum(),'MAD',np.median(dz))
        assert high.sum()>295 and np.median(dz)<.08
wide=sh.Polygon(model['p']).buffer(11).envelope
x,y,z,*_=sources([dict(p=wide.exterior.coords[:])])[0].T
u,v=axes(x,z)
side=(abs(u-16.86)<.21)&(v>.15)&(v<9.60)&(y>-3.15)&(y<.94)
print('Combined side',side.sum(),np.median(u[side]))
assert side.sum()>500 and np.histogram(v[side],bins=19)[0].min()>14
