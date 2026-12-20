"""Reproject #6314 to GKÚ/NLC Ortofoto_hres tile ortho--2221--365-432.jpg
(36 m square, 432 px). Direct game coordinates. Requires OpenCV. The NW corner
is local x=-2221 z=-365. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaSix139_test.mjs')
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
c,r=np.cos(.434),np.sin(.434)
rot=np.array([[c,-r],[r,c]])
def local(q):
    return rot.T@((q[[0,2]]+[2221,365])*12-[185,132])
def sample(q):
    x,y=np.rint([185,132]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
def world(q):
    return (rot@q+[185,132])/12-[2221,365]
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
def earlier(q):
    x,y=np.floor((world(q)+[3276,2015])*old.size/[1260,4032]).astype(int)
    return np.mean(old.getpixel((x,y)))
for f in [sample,earlier]:
    a=[f([t,90])-f([t,73]) for t in np.linspace(80,151,15) if t<92 or t>116]
    b=[f([70,t])-f([36,t]) for t in np.linspace(8,78,14)]
    print('East and high ridge contrasts',np.round(a),np.round(b))
    assert np.median(a)>20 and np.median(b)>10
for j,p in enumerate(panels):
    m=local(p.mean(axis=0))
    if j<4:
        k=[5,7,6,-5][j]
        contrast=[sample([s,m[1]])-sample([s,m[1]+k]) for s in np.linspace(98,112,10)]
        print('Strip',j+1,'contrast',round(np.median(contrast),2))
        assert (-1 if j in [0,2] else 1)*np.median(contrast)>20
    else:
        contrast=sample(m)-sample(m-[9,0])
        print('Field contrast',round(contrast,2))
        assert contrast>20
# Detect straight edges independently in the source tile. Report the
# offsets of the two ends of each detected segment from model lines.
import cv2
cv2.setNumThreads(1)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=(lines.reshape(-1,2)-[185,132])@rot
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
    ([65,82],[164,82]),([65,82],[117,35]),
    ([65,82],[117,135.5]),([54.8,12],[75,-8]),([54.8,104],[35,135.5]),
    ([6,8.5],[32,8.5]),([8.5,60],[44,60]),([5,112.2],[31,112.2]),
    ([112,19.5],[80,19.5]),([130,39],[130,63]),([129,122],[129,98]),
    ([0,135.5],[35,135.5]),([-49,121],[-49,48]),([-49,48],[0,48])]:
    assert match(a,b)<3.2

# The small bright patches interrupt the long upper ridge. Test its
# two clear segments separately and sample directly on either side.
p,q=find([54.8,12]),find([54.8,104])
assert any(any(np.allclose(k,p) for k in tri) and
           any(np.allclose(k,q) for k in tri) for tri in mesh)
a,b=local(p),local(q)
for start,end in [(.15,.55),(.71,.95)]:
    lo,hi=a+start*(b-a),a+end*(b-a)
    assert verify(lo,hi)<2.1
    contrast=[sample(t+[5,0])-sample(t-[5,0]) for t in np.linspace(lo,hi,12)]
    print('Upper ridge segment',np.round(contrast))
    assert np.median(contrast)>16
