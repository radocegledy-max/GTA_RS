"""Reproject #6358 to GKÚ/NLC Ortofoto_hres tile ortho--2216--224-432.jpg
(36 m square, 432 px). Direct game coordinates. Requires OpenCV. The NW corner
is local x=-2216 z=-224. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaPanes136_test.mjs')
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
c,r=np.cos(.21),np.sin(.21)
rot=np.array([[c,-r],[r,c]])
def local(q):
    return rot.T@((q[[0,2]]+[2216,224])*12-[148,124])
def sample(q):
    x,y=np.rint([148,124]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
def world(q):
    return (rot@q+[148,124])/12-[2216,224]
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
def earlier(q):
    x,y=np.floor((world(q)+[3276,2015])*old.size/[1260,4032]).astype(int)
    return np.mean(old.getpixel((x,y)))
for f in [sample,earlier]:
    a=[f([133,t])-f([89,t]) for t in np.linspace(4,127,16)]
    b=[f([x,77])-f([x,42]) for x in np.linspace(8,84,20) if not 44<x<76]
    print('Main / west ridge contrast',np.round(a),np.round(b))
    assert np.count_nonzero(np.array(a)>10)>=14 and min(b)>20
for j,p in enumerate(panels):
    m=local(p.mean(axis=0))
    delta=[0,12] if j!=2 else [0,-5]
    contrast=sample(m)-sample(m+delta)
    print('Roof field contrast',round(contrast,2))
    if j in (3,4,7):
        assert contrast<-12
    else:
        assert contrast>22
# Detect straight edges independently in the source tile. Report the
# offsets of the two ends of each detected segment from model lines.
import cv2
cv2.setNumThreads(1)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=(lines.reshape(-1,2)-[148,124])@rot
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
    ([106.5,-15],[106.5,135.5]),([-3,60],[102,60]),
    ([48,0],[102,60]),([48,123],[102,60]),([48,0],[-3,0]),
    ([179.5,-15],[179.5,135.5]),([96,155],[136,155]),([106.5,135.5],[179.5,135.5])]:
    assert match(a,b)<3
