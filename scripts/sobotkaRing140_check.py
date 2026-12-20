"""Reproject #6086 to GKÚ/NLC Ortofoto_hres tile ortho--2384--573-432.jpg
(36 m square, 432 px). Direct game coordinates. Requires OpenCV. Also pass Ortofoto_2cyklus and Ortofoto_1cyklus
with the same extent (in this order). The NW corner
is local x=-2384 z=-573. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaRing140_test.mjs')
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
c,r=np.cos(.287),np.sin(.287)
rot=np.array([[c,-r],[r,c]])
def local(q):
    return rot.T@((q[[0,2]]+[2384,573])*12-[195,66])+[10,-13]
def sample(q):
    x,y=np.rint([195,66]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
# Detect straight edges independently in the source tile. Report the
# offsets of the two ends of each detected segment from model lines.
import cv2
cv2.setNumThreads(1)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=(lines.reshape(-1,2)-[195,66])@rot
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
# The lower cycle has clearer contrast along the west diagonal of
# the northern hip, and along the longitudinal ridge to the south.
print('HRES')
for a,b in [
        ([116,0],[60,51]),([60,51],[60,121.5]),
        ([-36,148],[33.5,148]),([145,148],[86.5,148]),
        ([116,104],[80.84,131.62]),([0,104],[38.63,132.33]),
        ([116,207],[78.25,167.23]),([0,207],[41.11,166.58]),
        ([116,0],[116,104]),([0,0],[116,0])]:
    assert match(a,b)<2.5
for j,p in enumerate(panels):
    m=local(p.mean(axis=0))
    k=[-11,-11,-11,-24,14,-16,11][j]
    contrast=sample(m)-sample(m+[k,0])
    print('Field',j,m,round(contrast,2))
    assert (-1 if j==3 else 1)*contrast>45
# Median along 36 rays, excluding the centre and the walls of the drum.
def ring():
    apex=local(mesh.reshape(-1,3)[np.argmax(mesh[:,:,1])])
    print('apex',apex)
    radii=np.array([np.linalg.norm(local(p)-apex) for p in mesh.reshape(-1,3)])
    r=np.unique(radii.round(3))
    assert np.allclose(r[:3],[0,21,26.5])
    angles=np.arange(0,360,10)*np.pi/180
    vectors=np.array([np.cos(angles),np.sin(angles)]).T
    mid=np.mean(r[1:3])
    diffs=[sample(apex+mid*v)-sample(apex+33*v) for v in vectors]
    print('Rim contrast',np.round(diffs),np.median(diffs))
    assert min(diffs)>12 and np.median(diffs)>45
ring()
print('Ortofoto_2cyklus')
im=np.asarray(Image.open(sys.argv[2]),dtype=float)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=((lines.reshape(-1,2)-[189,69])@rot).reshape(-1,2,2)
for a,b in [
        ([116,0],[60,51]),([0,0],[60,51]),([60,51],[60,121.5]),
        ([60,284],[60,174.5]),([116,104],[80.84,131.62]),
        ([116,207],[78.25,167.23]),([0,207],[41.11,166.58])]:
    assert match(a,b)<2.5

print('Ortofoto_1cyklus')
im=np.asarray(Image.open(sys.argv[3]),dtype=float)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=((lines.reshape(-1,2)-[185,66])@rot).reshape(-1,2,2)
for a,b in [
        ([-36,148],[33.5,148]),([145,148],[86.5,148]),
        ([116,207],[78.25,167.23]),([0,207],[41.11,166.58])]:
    assert match(a,b)<3.
