"""Reproject #6141 to GKÚ/NLC Ortofoto_hres tile ortho--2313--334-432.jpg
(36 m square, 432 px). HRES coordinates registered at +3,0 px. Requires OpenCV. Pass Ortofoto_2cyklus and Ortofoto_1cyklus in this order
with the same extent. The NW corner
is local x=-2313 z=-334. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaWalk150_test.mjs')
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
c,r=np.cos(.211),np.sin(.211)
rot=np.array([[c,-r],[r,c]])
def local(q):
    return rot.T@((q[[0,2]]+[2313,334])*12-[136,117])
def sample(q):
    x,y=np.rint([139,117]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
# Detect straight edges independently in the source tile. Report the
# offsets of the two ends of each detected segment from model lines.
import cv2
cv2.setNumThreads(1)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=(lines.reshape(-1,2)-[139,117])@rot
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
               any(np.allclose(k[[0,2]],q[[0,2]]) for k in tri) for tri in np.concatenate([mesh,model['walls']]))
    return verify(local(p),local(q))



for a,b in [
        ([29,59],[139,59]),([160,24],[219,24]),([219,24],[219,114]),([219,114],[160,114]),
        ([85,82],[85,131]),([53,-6],[110,-6]),([52,115],[85,82]),([160,66],[200,66]),
        ([85,82],[111,113]),([110,5],[160,5]),([53,18],[84,43]),([84,43],[110,18]),
        ([139,59],[160,40]),([111,133],[160,133]),([40,133],[-7,133])]:
    assert match(a,b)<3.6
for j,p in enumerate(panels):
    m=local(p.mean(axis=0))
    k=[15,8,11,-14,-13,-13][j]
    contrast=sample(m)-sample(m+[k,0])
    print('Field',j,m,round(contrast,2))
    assert contrast>35
im=np.asarray(Image.open(sys.argv[2]),dtype=float)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=((lines.reshape(-1,2)-[136,118])@rot).reshape(-1,2,2)
for a,b in [
        ([29,59],[139,59]),([219,114],[160,114]),([85,82],[85,131]),([52,115],[85,82]),
        ([160,66],[200,66]),([85,82],[111,113]),([110,5],[160,5]),([84,43],[110,18]),
        ([84,43],[84,-6]),([160,40],[160,86])]:
    assert match(a,b)<4.2
im=np.asarray(Image.open(sys.argv[3]),dtype=float)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=((lines.reshape(-1,2)-[135,117])@rot).reshape(-1,2,2)
for a,b in [
        ([29,59],[139,59]),([219,114],[160,114]),([52,115],[85,82]),
        ([160,66],[200,66]),([85,82],[111,113]),([53,18],[84,43]),
        ([139,59],[160,86]),([53,-6],[110,-6])]:
    assert match(a,b)<4.2
bu=Polygon(model['bu'])
print('Removed',bu.difference(walls).area,'m², added',walls.difference(bu).area)
path=Polygon(np.array(model['walk'])[:,[0,2]])
print('BU path',path.area,'wall overlap',path.intersection(walls).area)
assert 3.45<bu.difference(walls).area<3.46 and not walls.difference(bu).area
assert 3.44<path.area<3.45 and path.intersection(walls).area<1e-6
assert path.difference(bu).area<1e-6
assert len(sys.argv)==4
for j,fname in enumerate(sys.argv[1:]):
    im=np.asarray(Image.open(fname),dtype=float)
    a=np.array([sample([x,z]) for x in range(70,80,2) for z in range(162,188,2)])
    b=np.array([sample([x,z]) for x in range(70,80,2) for z in range(124,150,2)])
    print('Path and adjacent roof',np.median(a),np.median(b))
    # Cycle 2 has a diagonal shadow on the path. Compare the abrupt
    # edge at the southern end of the roof in each cycle independently.
    xz=np.array([[x,t] for x in range(66,81,2) for t in range(152,155)])
    delta=np.median([sample(q+[0,8])-sample(q) for q in xz])
    print('Boundary contrast',delta)
    assert delta<-20 if j==1 else delta>18
    if j!=1:
        assert np.median(a)-np.median(b)>20
pitch=[]
for tri in mesh:
    assert Polygon(tri[:,[0,2]]).area>1e-6
    gradient=np.linalg.solve(np.column_stack([tri[:,0],tri[:,2],np.ones(3)]),tri[:,1])[:2]
    pitch.append(np.rad2deg(np.arctan(np.linalg.norm(gradient))))
print('Maximum pitch',round(max(pitch),1))
assert max(pitch)<64
