"""Test whether the five former opening locations actually break the wall.

Use the local wall at sill and lintel level. The long wall is not parallel
to the cadastral ring and its depth drifts by over half a metre.
"""
import json
from pathlib import Path
from house_evidence72 import np,sources

data=Path(__file__).resolve().parents[1]/'public/data'
models={b['i']:b for b in json.loads((data/'rs-buildings-3d.json').read_text())}
rows=[models[1448],models[1034]]
total=0
for row,q in zip(rows,sources(rows)):
    k=row['i']
    p=np.asarray(row['p'])
    i,centres,half=(5,[3.0],.57) if k==1448 else (6,[2.26,6.78,11.3,15.81],.75)
    d=p[(i+1)%len(p)]-p[i]
    x,z=d/np.linalg.norm(d)
    u,v=((q[:,[0,2]]-p[i])@np.array([[x,-z],[z,x]])).T
    h=q[:,1]-row['yg']-.14
    for c in centres:
        strip=(abs(u-c)<half)&(v>-2.25)&(v<.35)
        low=strip&(h>.50)&(h<1.17)
        high=strip&(h>2.61)&(h<2.90)
        face=strip&(h>1.3)&(h<2.55)
        assert low.sum()>=8 and high.sum()>=8 and face.sum()>30
        assert np.ptp(u[face])>half*1.55 and np.ptp(h[face])>.85  # four 22 cm sample intervals
        depth=np.median(v[face])
        margins=[np.median(v[level])-depth for level in [low,high]]
        print(k,i,c,'returns',face.sum(),'offsets',np.round(margins,3))
        assert max(abs(d)for d in margins)<.075
        total+=int(face.sum())
print(total,'facade samples')
