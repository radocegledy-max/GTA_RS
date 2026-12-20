"""Reproject #6136 onto the GKÚ/NLC image tile and check the rendered mesh.

Pass ortho--2460--552-384.jpg, the 384-pixel EPSG:3857 export of
Ortofoto_hres, covering local game x=[-2460,-2428], z=[-552,-520].
"""
from pathlib import Path
import json
import subprocess
import sys
script=Path(__file__).with_name('sobotkaHips106_test.mjs')
model=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
from PIL import Image
import numpy as np
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

se,ne,nw,sw=np.array(model['e'])
mesh=np.array(model['roof'])
triangles=[Polygon(t[:,[0,2]]) for t in mesh]
footprint=Polygon(model['e'])
assert unary_union(triangles).symmetric_difference(footprint).area<1e-6
assert abs(sum(t.area for t in triangles)-footprint.area)<1e-6

def at(p):
    u,v=np.linalg.solve(np.stack([ne-nw,sw-nw]).T,p-nw)
    return np.array([118+166*u+v,149-4*u+115*v])

def above(q):
    x,y,z=q
    for tri,poly in zip(mesh,triangles):
        if poly.buffer(.0001).contains(Point(x,z)):
            coeff=np.linalg.solve(np.column_stack([tri[:,0],tri[:,2],np.ones(3)]),tri[:,1])
            return y-np.dot(coeff,[x,z,1])
    raise ValueError('outside roof')

# Above the wall the new gable top must meet the side plane. No panel
# is allowed to straddle the ridge or either diagonal of the clipped hip.
gaps=[above(q) for panel in model['ends'] for q in panel[2:]]
assert max(abs(float(g)) for g in gaps)<.005,gaps
clearance=[above(q) for panel in model['panels'] for q in panel]
assert min(clearance)>.055 and max(clearance)<.067
print('Maximum gable gap (m)',round(max(abs(x) for x in gaps),4),'panel clearance (m)',np.round([min(clearance),max(clearance)],4))

im=np.array(Image.open(sys.argv[1])).astype(float)
assert im.shape==(384,384,3)
def patch(m,k):
    x,y=np.rint(m).astype(int)
    return np.median(im[y-k:y+k+1,x-k:x+k+1],axis=(0,1))
panels=np.array(model['panels'])
chromas=[]
for p in panels.mean(axis=1):
    r,g,b=patch(at(p[[0,2]]),2)
    chromas.append(b-r)
print('Panels, blue-red min, median',len(chromas),np.round([min(chromas),np.median(chromas)],1))
assert min(chromas)>8 and np.median(chromas)>17
high=np.max(mesh[:,:,1])
ridge=sorted({tuple(np.round(at(q[[0,2]]),2)) for q in mesh.reshape(-1,3) if q[1]>high-.001})
assert len(ridge)==2
print('Ridge in image',np.array(ridge))
for s in [.08,.32,.6,.81]:
    p=np.array(ridge[0])*(1-s)+np.array(ridge[1])*s
    assert (patch(p+[0,5],1)-patch(p-[0,5],1)).mean()>35
# Three sides of each half-hip. The diagonal terminates near 0.6
# of the gable height. A full hip would extend into the lower modules.
for tri in mesh[-2:]:
    tip=tri[tri[:,1].argmax()]
    for end in tri:
        if np.array_equal(end,tip):
            continue
        a,b=[at(q[[0,2]]) for q in (end,tip)]
        p=.48*a+.52*b
        normal=np.array([a[1]-b[1],b[0]-a[0]])
        step=normal*5/np.linalg.norm(normal)
        delta=abs((patch(p+step,1)-patch(p-step,1)).mean())
        print('Diagonal',np.round([a,b],1).tolist(),'contrast',round(delta,1))
        assert delta>11
