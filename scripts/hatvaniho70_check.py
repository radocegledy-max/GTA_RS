"""Check the I. Hatvaniho 4383/2A elevation on separate, registered pass extracts.

python3 scripts/hatvaniho70_check.py PATH_TO_UNITS

Each PATH_TO_UNITS/<pass>/t_*_*.npz is an unmerged extract with registered
world coordinates in p[:, (x,y,z)]. This does not modify scan coordinates.
"""
import json
from pathlib import Path
import sys
import numpy as np


def wall(path, building):
    p=np.asarray(building['p'])
    origin=p[3]
    tx,tz=(p[0]-origin)/np.linalg.norm(p[0]-origin)
    samples=[]
    for f in sorted(path.glob('t_*.npz')):
        with np.load(f,allow_pickle=False) as arrays:
            x,y,z=arrays['p'].astype(float).T
        x-=origin[0]
        z-=origin[1]
        u,v=x*tx+z*tz,z*tx-x*tz
        keep=(u>0)&(u<np.linalg.norm(p[0]-origin))&(v>-.88)&(v<1.3)
        if keep.any():
            samples.append(np.c_[u[keep],v[keep],y[keep]-building['yg']-.14])
    return np.vstack(samples).T


def check(path):
    data=Path('public/data')
    records=json.loads((data/'rs-buildings-3d.json').read_text())
    b=next(r for r in records if r['i']==4540)
    # Independently measured offsets for plotting the same wall in each
    # run. These are local to the section, never applied to the city.
    # Runs 52 and 54 corroborate spacing despite a local vertical offset.
    for n,du,dv,dy in [(36,0,-.08,0),(50,.62,.18,.08),(52,.52,.21,-1.47),(54,-.10,.04,-1.35)]:
        u,v,h=wall(path/str(n),b)
        u-=du
        v-=dv
        h-=dy
        dx=np.min(abs(u[:,None]-np.array([2.22,4.84,7.50])),axis=1)
        new=(h>6.15)&(h<7.4)
        lower=(h>4.47)&(h<5.08)
        flat=(v>-.14)&(v<.15)
        glass=(dx<.39)
        sides=(dx>.67)&(dx<1.06)
        plane=new&flat&sides
        void=new&flat&glass
        solid=lower&flat&glass
        # Similar-sized tests in the reveal and on the piers.
        assert plane.sum()>=20
        assert void.sum()<plane.sum()*.05
        assert solid.sum()>=10
        assert np.median(abs(v[plane]))<.09
        for x in (2.22,4.84,7.50):
            assert (solid&(abs(u-x)<.39)).sum()>1
        eave=(h>8.46)&(h<8.72)&(u>.4)&(u<9.3)
        depth=np.median(v[eave])
        assert .28<depth<.61
        # Two solid piers separate three recessed shop bays. The glass
        # can have few or no returns. Never interpret empty glass as a
        # positive depth measurement. Pass 36 resolves all three depths.
        store=(h>1.02)&(h<2.66)
        piers=store&flat&((abs(u-3.47)<.31)|(abs(u-6.17)<.23))
        counts=[]
        for x,w,expected in [(2.14,.65,.43),(4.80,.65,.43),(7.62,.84,.46)]:
            k=store&(abs(u-x)<w)
            counts.append(int((k&flat).sum()))
            if n==36:
                assert k.sum()>=12 and abs(np.median(v[k])+expected)<.04
        assert piers.sum()>=35 and sum(counts)<.05*piers.sum()
        print(n,dict(shopPiers=int(piers.sum()),shopOpenings=sum(counts),piers=int(plane.sum()),openings=int(void.sum()),solidLower=int(solid.sum()),
                     eaveDepth=round(float(depth),3)))


if __name__=='__main__':
    check(Path(sys.argv[1]))
