"""Reproject #6348 to GKÚ/NLC Ortofoto_hres tile ortho--2415--355-432.jpg
(36 m square, 432 px). Direct game coordinates. Requires OpenCV. Also pass Ortofoto_2cyklus
with the same extent. The NW corner
is local x=-2415 z=-355. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaAwnings146_test.mjs')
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
c,r=np.cos(.217),np.sin(.217)
rot=np.array([[c,-r],[r,c]])
def local(q):
    return rot.T@((q[[0,2]]+[2415,355])*12-[172,143])+[7,-3]
def sample(q):
    x,y=np.rint([172,143]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
# Detect straight edges independently in the source tile. Report the
# offsets of the two ends of each detected segment from model lines.
import cv2
cv2.setNumThreads(1)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=(lines.reshape(-1,2)-[172,143])@rot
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
    ([1,-2],[52,-2]),([1,-2],[1,44.5]),([1,44.5],[103.5,44.5]),([103.5,44.5],[52,99]),
    ([103.5,44.5],[103.5,106.5]),([112,52],[153,17]),([153,96],[153,126]),
    ([-62,10],[-62,92]),([-62,10],[1,10]),([56,-76],[56,-32]),([145,-79],[145,-32]),
    ([56,-76],[145,-79]),([75,136],[127,136])]:
    assert match(a,b)<4.2
for j,p in enumerate(panels):
    m=local(p.mean(axis=0))
    k=[-11,-11,-10,14][j]
    contrast=sample(m)-sample(m+[k,0])
    print('Field',j,m,round(contrast,2))
    assert (-1 if j in [0,3] else 1)*contrast>35
for j,(left,right,top,bottom) in enumerate([(-62,1,10,92),(56,145,-76,-32)]):
    cover=Polygon([(left,top),(right,top),(right,bottom),(left,bottom)])
    pixels=[]
    for dx in np.arange(left+4,right-3,3):
        for dz in np.arange(top+4,bottom-3,3):
            x,y=np.rint([172,143]+rot@[dx,dz]).astype(int)
            pixels.append(im[y,x])
    r,g,b=np.median(pixels,axis=0)
    print('Cover sample',j,r,g,b)
    assert b-r>10 and g>r
    # Compare horizontal cover with the BU wall ring.
    p=Polygon([rot.T@((np.array(q)+[2415,355])*12-[172,143])+[7,-3] for q in model['p']])
    assert cover.distance(p)>.7
im=np.asarray(Image.open(sys.argv[2]),dtype=float)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=((lines.reshape(-1,2)-[167,145])@rot).reshape(-1,2,2)
for a,b in [
        ([103.5,-32],[103.5,44.5]),([103.5,44.5],[103.5,106.5]),([103.5,44.5],[52,99]),
        ([112,52],[153,96]),([112,52],[153,17]),([1,44.5],[103.5,44.5]),
        ([-62,10],[-62,92]),([-62,10],[1,10]),([56,-76],[56,-32]),([145,-79],[145,-32])]:
    assert match(a,b)<4.3
pitch=[]
for tri in mesh:
    gradient=np.linalg.solve(np.column_stack([tri[:,0],tri[:,2],np.ones(3)]),tri[:,1])[:2]
    pitch.append(np.rad2deg(np.arctan(np.linalg.norm(gradient))))
print('Maximum pitch',round(max(pitch),1))
assert max(pitch)<64
