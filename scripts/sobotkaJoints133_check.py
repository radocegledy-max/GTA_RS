"""Reproject #6322 to GKÚ/NLC Ortofoto_hres tile ortho--2264--416-432.jpg
(36 m square, 432 px). Direct game coordinates. Requires OpenCV. The NW corner
is local x=-2264 z=-416. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaJoints133_test.mjs')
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
c,r=np.cos(.221),np.sin(.221)
rot=np.array([[c,-r],[r,c]])
def local(q):
    return rot.T@((q[[0,2]]+[2264,416])*12-[118,91])
def sample(q):
    x,y=np.rint([118,91]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
def world(q):
    return (rot@q+[118,91])/12-[2264,416]
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
def earlier(q):
    x,y=np.floor((world(q)+[3276,2015])*old.size/[1260,4032]).astype(int)
    return np.mean(old.getpixel((x,y)))
for f in [sample,earlier]:
    a=[f([t,129])-f([t,110]) for t in np.linspace(96,166,13)]
    print('Main ridge contrast',np.round(a))
    assert np.median(a)>20
for k,p in enumerate(panels):
    m=local(p.mean(axis=0))
    contrast=sample(m)-sample(m+[9,0])
    print('Roof field',k+1,'contrast',round(contrast,2))
    assert contrast>37 if k==0 else contrast<-20
# Detect straight edges independently in the source tile. Report the
# offsets of the two ends of each detected segment from model lines.
import cv2
cv2.setNumThreads(1)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=(lines.reshape(-1,2)-[118,91])@rot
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
for a,b in [
    ([94,119.7],[168,119.7]),
    ([0,-1],[103,-1]),([0,-1],[0,65]),([0,65],[37,65]),
    ([0,-1],[32,31.5]),([0,65],[32,31.5]),([32,31.5],[67,31.5]),
    ([67,31.5],[103,-1]),([67,31.5],[37,65]),([67,31.5],[67,69.64]),
    ([67,69.64],[103,38]),([67,69.64],[92,96]),([103,38],[236,38]),
    ([236,38],[171,96]),([236,208],[171,146]),([37,208],[92,146]),
    ([37,208],[236,208]),([37,87],[67,122]),([37,155],[67,122]),
    ([37,122],[67,122]),([236,87],[200,123]),([236,157],[200,123]),([236,123],[200,123])]:
    assert match(a,b)<2.6
