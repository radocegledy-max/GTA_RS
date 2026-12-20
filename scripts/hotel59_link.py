"""Measure the link between 2385 and 2383. Run scripts/hotel59_link.py /tmp/rs63/units."""
from pathlib import Path
import json
import sys
import numpy as np


data=Path(__file__).resolve().parents[1]/'public/data'
model=next(m for m in json.loads((data/'rs-buildings-3d.json').read_text()) if m['i']==2385)
p=np.asarray(model['p'])
atlas=json.loads((data/'rs-scan-facades.json').read_text())
assert {'2383_3','2385_3'}.issubset(atlas['photoKeys'])
for run in (25,43):
    rows=[]
    for name in ('t_-6_0','t_-6_1','t_-5_0','t_-5_1'):
        path=Path(sys.argv[1])/str(run)/(name+'.npz')
        if path.exists():
            with np.load(path,allow_pickle=False) as t:
                rows.append(t['p'].astype(float))
    x,h,z=np.concatenate(rows).T
    h-=model['yg']+.14
    a,c=p[0]-p[3]
    u,v=((np.c_[x,z]-p[3])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T
    for axis in ([3.39] if run==25 else [3.39,5.94]):
        side=(abs(u-axis)<.39)&(v>.8)&(v<5.4)&(h>2.7)&(h<10)
        print(run,'side',side.sum(),round(np.median(u[side]),3))
        assert abs(np.median(u[side])-axis)<.04 and side.sum()>(110 if run==25 else 1000)
        if run==25:
            # Partial view of the street-facing side only. Pass 25
            # has a different vertical datum. Use its horizontal check.
            continue
        assert abs(np.percentile(h[side],98)-7.605)<.04
        centre=(abs(u-axis)<.18)&(h>4.74)&(h<6.65)
        for v0 in [1.45,2.47,3.49,4.51,5.53]:
            post=centre&(abs(v-v0)<.15)
            assert post.sum()>=30 and np.unique(np.round(h[post],2)).size==18
            if v0<5.53:
                inside=centre&(abs(v-v0-.51)<.22)
                assert inside.sum()<post.sum()*.42
    if run==25:
        continue
    centre=(u>3.64)&(u<5.57)&(v>.9)&(v<5.3)
    street=centre&(h<1)
    slab=centre&(h>3.6)&(h<4.2)
    datum=np.median(h[street])
    print('street',round(datum,3),'soffit',slab.sum(),round(np.median(h[slab])-datum,3))
    assert abs(datum-.235)<.015 and slab.sum()>=695 and abs(np.median(h[slab])-datum-3.63)<.01
    assert (centre&(h>.4)&(h<3.6)).sum()<4
    for u0 in [3.65,5.67]:
        for v0 in [.55,5.54]:
            pier=(abs(u-u0)<.17)&(abs(v-v0)<.17)&(h>.3)&(h<3.68)
            print('pier',u0,v0,pier.sum())
            assert pier.sum()>=200 and np.unique(np.round(h[pier],2)).size==31
