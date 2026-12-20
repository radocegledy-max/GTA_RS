"""Reproject #6233 to GKÚ/NLC Ortofoto_hres tile ortho--2370--610-432.jpg
(36 m square, 432 px). Aerial registered to BU eaves. Requires OpenCV. The NW corner
is local x=-2370 z=-610. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaTrio130_test.mjs')
model=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
mesh=np.array(model['roof'])
triangles=[Polygon(t[:,[0,2]]) for t in mesh]
footprint=Polygon(model['e'])
assert unary_union(triangles).symmetric_difference(footprint).area<1e-6
assert abs(sum(t.area for t in triangles)-footprint.area)<1e-6

def above(q):
    x,y,z=q
    for tri,poly in zip(mesh,triangles):
        if poly.buffer(.0001).contains(Point(x,z)):
            coeff=np.linalg.solve(np.column_stack([tri[:,0],tri[:,2],np.ones(3)]),tri[:,1])
            return y-np.dot(coeff,[x,z,1])
    raise ValueError('outside roof')

panels=np.array(model['panels'])
for p in panels:
    offsets=[above(q) for q in [*p,p.mean(axis=0)]]
    print('Relief in mm',np.round(np.array(offsets)*1000))
    assert .03<min(offsets) and max(offsets)<.046 and np.ptp(offsets)<.005
im=np.asarray(Image.open(sys.argv[1]),dtype=float)
assert im.shape==(432,432,3)
e=np.array(model['e'])[::-1]
u=e[2]-e[1]
u/=np.linalg.norm(u)
v=np.array([-u[1],u[0]])
def local(q):
    p=q[[0,2]]
    return np.array([163*(p-e[1]).dot(u)/(e[4]-e[1]).dot(u),187*(p-e[1]).dot(v)/(e[0]-e[1]).dot(v)-33])
c,r=np.cos(.238),np.sin(.238)
rot=np.array([[c,-r],[r,c]])
def sample(q):
    x,y=np.rint([156,129]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
for f in panels[:4]:
    m=local(f.mean(axis=0))
    print('Bright patch contrast',round(sample(m)-sample(m-[0,10]),1))
    assert sample(m)-sample(m-[0,10])>15
# Detect straight edges independently in the source tile. Report the
# offsets of the two ends of each detected segment from model lines.
import cv2
cv2.setNumThreads(1)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=(lines.reshape(-1,2)-[156,129])@rot
lines=lines.reshape(-1,2,2)
peaks=np.unique(mesh[np.abs(mesh[:,:,1]-model['high'])<.0001],axis=0)
def verify(a,b):
    run=np.linalg.norm(b-a)
    v=(b-a)/run
    normal=np.array([-v[1],v[0]])
    t=np.sort((lines-a)@v,axis=1)
    overlap=np.minimum(t[:,1],run)-np.maximum(t[:,0],0)
    distance=np.max(np.abs((lines-a)@normal),axis=1)
    candidates=distance[overlap>.30*run]
    best=np.min(candidates)
    print('Line',np.round(a,1),np.round(b,1),'offset at most',round(best,1),'px')
    return best
def find(near):
    q=mesh.reshape(-1,3)
    p=q[np.argmin([np.linalg.norm(local(p)-near) for p in q])]
    assert np.linalg.norm(local(p)-near)<1
    return p
def match(a,b):
    p,q=find(a),find(b)
    assert any(any(np.allclose(k,p) for k in tri) and
               any(np.allclose(k,q) for k in tri) for tri in mesh)
    return verify(local(p),local(q))
assert match([21.3,67.5],[135.2,67.5])<2
assert match([21.3,67.5],[0,94])<3
assert match([135.2,67.5],[163,42])<3
assert match([29.4,77.4],[29.4,138])<2
assert match([29.4,77.4],[8,138])<3
assert match([71,101.5],[71,152.6])<2
assert match([71,101.5],[53,152.6])<2
assert match([115.5,78],[115.5,138.6])<2
assert match([115.5,78],[93,138.6])<4.2
a,b,c,d=map(local,panels[3])
assert verify(a,b)<2
assert verify(c,d)<2
a,b,c,d=map(local,panels[4])
assert verify(b,c)<2
assert verify(c,d)<2
assert verify(d,a)<2
