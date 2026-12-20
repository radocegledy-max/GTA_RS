"""Reproject #6349 to GKÚ/NLC Ortofoto_hres tile ortho--2558--511-432.jpg
(36 m square, 432 px). Direct game coordinates. Requires OpenCV. The NW corner
is local x=-2558 z=-511. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaCanopy125_test.mjs')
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
walls=Polygon(model['p'])
assert footprint.covers(walls)
soffit=[Polygon(t[:,[0,2]]) for t in np.array(model['caps'])]
assert unary_union(soffit).symmetric_difference(footprint.difference(walls)).area<1e-6
assert abs(sum(t.area for t in soffit)-footprint.area+walls.area)<1e-6
c,r=np.cos(-.065),np.sin(-.065)
rot=np.array([[c,-r],[r,c]])
def local(q):
    return rot.T@((q[[0,2]]+[2558,511])*12-[49,166])
def sample(q):
    x,y=np.rint([49,166]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
def world(q):
    return (rot@q+[49,166])/12-[2558,511]
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
def earlier(q):
    x,y=np.floor((world(q)+[3276,2015])*old.size/[1260,4032]).astype(int)
    return np.mean(old.getpixel((x,y)))
section=Polygon([world(q) for q in [[152,148],[209,148],[209,180],[152,180]]])
assert unary_union(soffit).covers(section.buffer(-.0001))
for f in [sample,earlier]:
    a=[f([173,t])-f([128,t]) for t in np.linspace(153,177,9)]
    print('Covered section contrast',np.round(a))
    assert np.median(a)>20
p=panels[0]
values=[]
for a,b,d in zip(p,np.roll(p,-1,axis=0),np.roll(p,-2,axis=0)):
    inside=local(d)-local(b)
    inside=4*inside/np.linalg.norm(inside)
    for t in [.3,.5,.7]:
        z=local((1-t)*a+t*b)
        values.append(sample(z-inside)-sample(z+inside))
print('Field edges',np.round(values))
assert min(values)>25
# Detect straight edges independently in the source tile. Report the
# offsets of the two ends of each detected segment from model lines.
import cv2
cv2.setNumThreads(1)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=(lines.reshape(-1,2)-[49,166])@rot
lines=lines.reshape(-1,2,2)
peaks=np.unique(mesh[np.abs(mesh[:,:,1]-model['high'])<.0001],axis=0)
def verify(a,b,share=.30):
    run=np.linalg.norm(b-a)
    v=(b-a)/run
    normal=np.array([-v[1],v[0]])
    t=np.sort((lines-a)@v,axis=1)
    overlap=np.minimum(t[:,1],run)-np.maximum(t[:,0],0)
    distance=np.max(np.abs((lines-a)@normal),axis=1)
    candidates=distance[overlap>share*run]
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
assert match([75,68],[235,68])<1.6
assert match([75,68],[0,0])<2
assert match([75,68],[0,148])<2
assert match([277,68],[347,0])<3
assert match([197,40],[152,0])<3
assert match([197,40],[242,0])<3
assert match([231,105],[152,189])<2
assert match([152,189],[326,189])<2
assert match([152,148],[152,189])<2
assert match([0,148],[152,148])<2
assert match([235,68],[152,148])<5
assert match([197,-16],[242,-57])<3
assert match([197,-16],[152,-57])<3
# Show the unresolved SE discrepancy, against the independently
# detected eave at u=310. Do not silently score this edge as matched.
se=verify(local(find([326,148])),local(find([326,189])),.8)
assert 14<se<18
assert np.max([local(np.array([a,0,b]))[0] for a,b in model['p']])>322
