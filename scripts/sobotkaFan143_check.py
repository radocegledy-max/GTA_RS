"""Reproject #6068 to GKÚ/NLC Ortofoto_hres tile ortho--2262--444-432.jpg
(36 m square, 432 px). Direct game coordinates. Requires OpenCV. Also pass Ortofoto_2cyklus
with the same extent. The NW corner
is local x=-2262 z=-444. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaFan143_test.mjs')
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
c,r=np.cos(.22),np.sin(.22)
rot=np.array([[c,-r],[r,c]])
def local(q):
    return rot.T@((q[[0,2]]+[2262,444])*12-[152,154])
def sample(q):
    x,y=np.rint([152,154]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
# Detect straight edges independently in the source tile. Report the
# offsets of the two ends of each detected segment from model lines.
import cv2
cv2.setNumThreads(1)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=(lines.reshape(-1,2)-[152,154])@rot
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
    ([0,0],[166,0]),([0,0],[0,109]),([49,53],[0,0]),([49,53],[0,109]),
    ([166,0],[108,53]),([166,0],[166,89]),([68,53],[19,109]),([93,53],[149,109]),
    ([108,53],[160,109]),([80,105],[151,175]),([55,131],[80,105]),
    ([55,131],[24,131]),([80,114],[27,165]),([80,114],[133,165]),
    ([27,165],[133,165]),([49,-34],[97,-76]),([49,-34],[49,-8]),
    ([7,-76],[97,-76]),([7,-76],[7,-8]),([97,-76],[97,-8]),
    ([97,-76],[148,-76]),([97,-52],[148,-52]),
    ([157,134],[195,148]),([157,134],[194,122])]:
    assert match(a,b)<5.
for j,p in enumerate(panels):
    m=local(p.mean(axis=0))
    k=[0,12,12,10,10,12,0,0,-8,12][j]
    contrast=sample(m)-sample(m+[k,0] if k else m+[0,10])
    print('Field',j,m,round(contrast,2))
    assert (-1 if j in [2,4,8] else 1)*contrast>18

im=np.asarray(Image.open(sys.argv[2]),dtype=float)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=((lines.reshape(-1,2)-[166,155])@rot).reshape(-1,2,2)
for a,b in [
        ([80,65],[80,105]),([80,114],[78,146]),([0,0],[166,0]),
        ([49,53],[0,0]),([49,53],[0,109]),([55,131],[24,131]),
        ([166,0],[108,53]),([68,53],[19,109]),([93,53],[149,109])]:
    assert match(a,b)<5.2
pitch=[]
for tri in mesh:
    gradient=np.linalg.solve(np.column_stack([tri[:,0],tri[:,2],np.ones(3)]),tri[:,1])[:2]
    pitch.append(np.rad2deg(np.arctan(np.linalg.norm(gradient))))
print('Maximum pitch',round(max(pitch),1))
assert max(pitch)<64
