"""Reproject #6285 to GKÚ/NLC Ortofoto_hres tile ortho--2465--362-432.jpg
(36 m square, 432 px). Direct game coordinates. Requires OpenCV. Also pass Ortofoto_2cyklus and Ortofoto_1cyklus
with the same extent (in this order). The NW corner
is local x=-2465 z=-362. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaCourt141_test.mjs')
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
c,r=np.cos(-.17),np.sin(-.17)
rot=np.array([[c,-r],[r,c]])
def local(q):
    return rot.T@((q[[0,2]]+[2465,362])*12-[118,180])
def sample(q):
    x,y=np.rint([118,180]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
# Detect straight edges independently in the source tile. Report the
# offsets of the two ends of each detected segment from model lines.
import cv2
cv2.setNumThreads(1)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=(lines.reshape(-1,2)-[118,180])@rot
lines=lines.reshape(-1,2,2)
def verify(a,b):
    run=np.linalg.norm(b-a)
    v=(b-a)/run
    normal=np.array([-v[1],v[0]])
    t=np.sort((lines-a)@v,axis=1)
    overlap=np.minimum(t[:,1],run)-np.maximum(t[:,0],0)
    distance=np.max(np.abs((lines-a)@normal),axis=1)
    candidates=distance[overlap>.30*run]
    best=np.min(candidates,initial=1000)
    print('Line',np.round(a,1),np.round(b,1),'offset at most',round(best,1),'px')
    return best
def find(near):
    q=mesh.reshape(-1,3)
    p=q[np.argmin([np.linalg.norm(local(p)-near) for p in q])]
    assert np.linalg.norm(local(p)-near)<1
    return p
def match(a,b):
    p,q=find(a),find(b)
    assert any(any(np.allclose(k[[0,2]],p[[0,2]]) for k in tri) and
               any(np.allclose(k[[0,2]],q[[0,2]]) for k in tri) for tri in mesh)
    return verify(local(p),local(q))
for a,b in [
        ([109,42.5],[214,42.5]),([109,-2],[214,-2]),([109,-2],[109,90]),
        ([0,0],[0,81]),([41,38],[90,38]),([41,38],[0,0]),
        ([41,38],[0,81]),([50,81],[90,38]),([50,0],[0,0]),([0,81],[50,81])]:
    assert match(a,b)<4.2
for j,p in enumerate(panels):
    m=local(p.mean(axis=0))
    k=[45,58,56,0,0,11,-11][j]
    contrast=sample(m)-sample(m+[k,0] if k else m+[0,10])
    if j<3:
        contrast=np.median([sample([s,m[1]])-sample([s+k,m[1]]) for s in np.linspace(67,96,12)])
    if j in [3,4]:
        contrast=np.median([sample([s,m[1]])-sample([s,m[1]+6]) for s in np.linspace(67,96,12)])
    print('Field',j,m,round(contrast,2))
    assert (-1 if j in [0,1,2,6] else 1)*contrast>10
bu=Polygon(model['bu'])
print('Removed',bu.difference(walls).area,'m²; added',walls.difference(bu).area)
assert 18.63<bu.difference(walls).area<18.65 and walls.difference(bu).area<1e-6
disc=np.array(model['disc'])
centre=local(disc[0,0])
radius=np.median([np.linalg.norm(local(p)-centre) for p in disc[:,1]])
print(centre,radius)
assert not walls.intersects(Polygon(disc[:,1][:,[0,2]]))
assert np.linalg.norm(centre-[31,103])<.1 and abs(radius-17.5)<.1
assert len(sys.argv)==4
for j,fname in enumerate(sys.argv[1:]):
    im=np.asarray(Image.open(fname),dtype=float)
    a=np.array([sample(centre+[x,z]) for x in range(-12,13,3) for z in range(-12,13,3)])
    b=np.array([sample(centre+[x,z-50]) for x in range(-12,13,3) for z in range(-12,13,3)])
    print('Terrace and adjoining roof',np.median(a),np.median(b))
    assert np.median(a)-np.median(b)>60 if j<2 else np.median(b)-np.median(a)>10
    if j==0:
        xx,yy=np.meshgrid(np.arange(142,191),np.arange(253,300))
        mask=im[yy,xx,2]-im[yy,xx,0]>55
        xy=np.column_stack([xx[mask],yy[mask]])
        c=xy.mean(axis=0)
        r=(len(xy)/np.pi)**.5
        print('Blue field centroid and radius',np.round(c,1),round(r,1))
        assert np.linalg.norm(c-[118,180]-rot@centre)<3 and abs(radius-r)<1
