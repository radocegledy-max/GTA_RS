"""Reproject #6432 to GKÚ/NLC Ortofoto_hres tile ortho--2320--266-432.jpg
(36 m square, 432 px). Aerial registered to BU eaves. Requires OpenCV. The NW corner
is local x=-2320 z=-266. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaReturn124_test.mjs')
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
    assert .03<min(offsets) and max(offsets)<.06 and np.ptp(offsets)<.001
im=np.asarray(Image.open(sys.argv[1]),dtype=float)
assert im.shape==(432,432,3)
e=np.array(model['e'])[::-1]
u=e[0]-e[9]
v=np.array([-u[1],u[0]])/np.linalg.norm(u)
def local(q):
    p=q[[0,2]]-e[9]
    return np.array([157*p.dot(u)/u.dot(u),169*p.dot(v)/(e[8]-e[9]).dot(v)])
c,r=np.cos(.205),np.sin(.205)
rot=np.array([[c,-r],[r,c]])
def sample(q):
    x,y=np.rint([164,123]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
for j,p in enumerate(panels):
    a,b,d,f=[local(q) for q in p]
    center=(a+b+d+f)/4
    if j==0:
        contrast=[sample(b+t*(d-b)+[6,0])-sample(b+t*(d-b)-[6,0]) for t in np.linspace(.2,.8,8)]
    if j==1:
        contrast=[sample(a+t*(b-a))-sample(a+t*(b-a)+[0,5]) for t in np.linspace(.2,.8,8)]
    if j==2:
        contrast=[]
        for t in np.linspace(.2,.8,8):
            m=(a+t*(b-a)+f+t*(d-f))/2
            contrast.append(sample(m)-max(sample(m-[0,8]),sample(m+[0,9])))
    if j>2:
        contrast=[sample(center)-sample(center-[0,10])]
    print('Field',j,'contrast',np.round(contrast,1))
    assert np.median(contrast)>10
# Detect straight edges independently in the source tile. Report the
# offsets of the two ends of each detected segment from model lines.
import cv2
cv2.setNumThreads(1)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=(lines.reshape(-1,2)-[164,123])@rot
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
assert match([0,102],[115,102])<1.6
assert match([115,72],[157,72])<2
assert match([60,123],[60,160])<2
assert match([60,123],[37,150])<2
assert match([60,123],[87,147])<2
assert match([37,160],[87,160])<2
assert verify(local(panels[0,2]),local(panels[0,3]))<2
assert verify(local(panels[0,1]),local(panels[0,2]))<2
assert verify(local(panels[2,0]),local(panels[2,1]))<2
assert verify(local(panels[2,2]),local(panels[2,3]))<2
