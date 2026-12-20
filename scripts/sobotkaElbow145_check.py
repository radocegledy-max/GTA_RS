"""Reproject #6171 to GKÚ/NLC Ortofoto_hres tile ortho--2266--394-432.jpg
(36 m square, 432 px). Direct game coordinates. Requires OpenCV. Also pass Ortofoto_2cyklus
with the same extent . The NW corner
is local x=-2266 z=-394. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaElbow145_test.mjs')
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
c,r=np.cos(.212),np.sin(.212)
rot=np.array([[c,-r],[r,c]])
def local(q):
    return rot.T@((q[[0,2]]+[2266,394])*12-[70,83])
def sample(q):
    x,y=np.rint([70,83]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
# Detect straight edges independently in the source tile. Report the
# offsets of the two ends of each detected segment from model lines.
import cv2
cv2.setNumThreads(1)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=(lines.reshape(-1,2)-[70,83])@rot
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
    ([0,0],[0,107]),([0,107],[50,53]),([50,53],[99,53]),([111,40],[161,43]),
    ([161,43],[213,0]),([161,43],[117,83]),([161,43],[161,142]),([161,142],[117,194]),
    ([147,197],[117,229]),([117,229],[213,229]),([213,229],[213,194]),
    ([213,38],[254,0]),([213,86],[254,50]),([254,50],[350,50]),
    ([213,96],[329.875,96]),([213,146],[308,146]),([350,50],[329.875,96])]:
    assert match(a,b)<3.6
for j,p in enumerate(panels):
    m=local(p.mean(axis=0))
    k=[0,0,0,0,0,0,-12,9,10,10,-10][j]
    contrast=sample(m)-sample(m+[k,0] if k else m+[0,19])
    print('Field',j,m,round(contrast,2))
    assert (1 if j in [6,9,10] else -1)*contrast>40
for start in [0,1,3,4]:
    a,b=panels[start:start+2]
    centres=[local(k.mean(axis=0)) for k in (a,b)]
    gap=local((a[1]+b[0]+a[2]+b[3])/4)
    profile=[]
    for d in np.arange(-4,5):
        profile.append(sample(gap+[0,d])-np.mean([sample(q+[0,d]) for q in centres]))
    print('Strip separation',start+1,round(np.median(profile),1))
    assert np.median(profile)>6
im=np.asarray(Image.open(sys.argv[2]),dtype=float)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=((lines.reshape(-1,2)-[82,84])@rot).reshape(-1,2,2)
for a,b in [
        ([0,0],[50,53]),([0,107],[50,53]),([161,43],[213,0]),
        ([161,142],[213,194]),([161,142],[117,194]),([161,43],[117,83]),
        ([213,96],[329.875,96])]:
    assert match(a,b)<5.
pitch=[]
for tri in mesh:
    gradient=np.linalg.solve(np.column_stack([tri[:,0],tri[:,2],np.ones(3)]),tri[:,1])[:2]
    pitch.append(np.rad2deg(np.arctan(np.linalg.norm(gradient))))
print('Maximum pitch',round(max(pitch),1))
assert max(pitch)<64
