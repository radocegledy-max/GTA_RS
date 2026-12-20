"""K. Mikszátha 71. Compare the projected opening with each drive separately.
python3 -B scripts/mikszatha110_check.py /tmp/rs63/units
"""
from pathlib import Path
import sys,json
import numpy as np

source=Path(sys.argv[1])
data=Path(__file__).resolve().parents[1]/'public/data'
model=next(m for m in json.loads((data/'rs-buildings-3d.json').read_text()) if m['i']==5018)
p=np.array(model['p'])
bias=np.asarray(json.loads((data/'rs-wall-alignment.json').read_text())['registration']['bias'])

def samples(run):
    a,c=np.floor((p.min(axis=0)+bias-3)/80).astype(int)
    b,d=np.floor((p.max(axis=0)+bias+3)/80).astype(int)
    clouds=[]
    for i in range(a,b+1):
        for j in range(c,d+1):
            f=source/str(run)/f't_{i}_{j}.npz'
            if f.exists():
                with np.load(f,allow_pickle=False) as t:
                    clouds.append(np.c_[t['p'],t['rgb']].astype(float))
    return np.concatenate(clouds)

for run in (31,32):
    cloud=samples(run)
    y=cloud[:,1]-model['yg']-.14
    def face(edge):
        tangent=p[edge+1]-p[edge]
        length=np.linalg.norm(tangent)
        x,z=tangent/length
        u,v=((cloud[:,[0,2]]-p[edge])@np.array([[x,-z],[z,x]])).T
        return u,v,length
    # A model-generated window would occupy this rectangle.
    # Measure near the actual wall plane, not the hedge in front of it.
    u,v,L=face(4)
    side=(u>1.18)&(u<2.91)&(y>1.43)&(y<2.82)&(v>-.3)&(v<.52)
    assert side.sum()>75 and np.mean(v[side]>.05)>.98
    print(run,'solid return',side.sum())
    u,v,L=face(5)
    sel=(u>0)&(u<L)&(y>1.4)&(y<4.2)&(v>-.3)&(v<1.46)
    # First remove the local horizontal offset measured below the sill.
    # The glass transmits laser pulses: depths behind the frame are not
    # estimates of its thickness. Compare occupancy of the recess only.
    wall=np.median(v[sel&(y<1.92)])
    low=(u>0)&(u<L)&(abs(v-wall)<.22)
    band=cloud[:,4]-cloud[:,5]
    assert np.median(band[low&(y>.75)&(y<1.17)])<5
    assert np.median(band[low&(y>1.37)&(y<1.93)])>14
    hole=sel&(v<wall-.16)
    def overlap(l,b,r,t):
        candidate=sel&(u>l)&(u<r)&(y>b)&(y<t)
        return (candidate&hole).sum()/(candidate|hole).sum()
    before=overlap(1.965,2.03,4.135,3.32)
    after=overlap(1.68,2.21,4,3.64)
    print(run,'returns behind frame',hole.sum(),'IoU',round(before,3),'->',round(after,3))
    assert after>before and after>(.47 if run==31 else .68)
