"""Reproject #6242 to GKÚ/NLC Ortofoto_hres tile ortho--2440--439-432.jpg
(36 m square, 432 px). Direct game coordinates. Requires OpenCV. The NW corner
is local x=-2440 z=-439. Supply a directory containing this file and
the Ortofoto_1cyklus and Ortofoto_2cyklus tiles with identical bounds
and service name replacing "ortho". The height profile is an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaDrive138_test.mjs')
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
im=np.asarray(Image.open(Path(sys.argv[1])/"ortho--2440--439-432.jpg"),dtype=float)
assert im.shape==(432,432,3)
walls=Polygon(model['p'])
assert footprint.covers(walls)
soffit=[Polygon(t[:,[0,2]]) for t in np.array(model['caps'])]
assert unary_union(soffit).symmetric_difference(footprint.difference(walls)).area<1e-6
assert abs(sum(t.area for t in soffit)-footprint.area+walls.area)<1e-6
c,r=np.cos(.055),np.sin(.055)
rot=np.array([[c,-r],[r,c]])
def local(q):
    return rot.T@((q[[0,2]]+[2440,439])*12-[154,132])
def sample(q):
    x,y=np.rint([154,132]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
def world(q):
    return (rot@q+[154,132])/12-[2440,439]
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
def earlier(q):
    x,y=np.floor((world(q)+[3276,2015])*old.size/[1260,4032]).astype(int)
    return np.mean(old.getpixel((x,y)))
official=Polygon(model['bu'])
assert walls.difference(official).area<1e-5
corners=official.difference(walls)
print('BU, model, removed projection (m²)',official.area,walls.area,corners.area)
assert 19<corners.area<22
links=unary_union([Polygon(p[:,[0,2]]) for p in np.array(model['links'])])
assert links.intersection(corners).area/corners.area>.83
def patch(pixels,left,right,t,u):
    samples=np.array([[a,b] for a in range(left,right) for b in range(t,u)])
    points=np.rint([154,132]+samples@rot.T).astype(int)
    return pixels[points[:,1],points[:,0]]
for layer in ['Ortofoto_1cyklus','Ortofoto_2cyklus','ortho']:
    pixels=np.array(Image.open(Path(sys.argv[1])/(layer+'--2440--439-432.jpg')),dtype=float)
    assert pixels.shape==(432,432,3)
    driveway=patch(pixels,164,188,133,173)
    road=patch(pixels,205,222,133,173)
    roof=patch(pixels,65,90,133,173)
    paved,tile=np.median(road,axis=0),np.median(roof,axis=0)
    closest=np.linalg.norm(driveway-paved,axis=1)<np.linalg.norm(driveway-tile,axis=1)
    print(layer, 'projection / paving / roof RGB',np.median(driveway,axis=0),paved,tile,round(closest.mean(),3))
    assert closest.mean()>.8
    a=[np.mean(patch(pixels,u,u+3,67,75))-np.mean(patch(pixels,u,u+3,35,43))
       for u in range(10,136,9)]
    print('Main ridge contrast',np.round(a))
    assert np.median(a)>15
for j,p in enumerate(panels):
    m=local(p.mean(axis=0))
    delta=[23,0] if j==0 else [0,-5] if j>=6 and j<12 else [-11,0]
    contrast=sample(m)-sample(m+delta)
    print('Roof field',j,'contrast',round(contrast,2))
    if j in (1,4):
        assert contrast<-18
    elif j==2:
        assert sample(m+[0,4])-sample(m)>30
    else:
        assert contrast>14
# Detect straight edges independently in the source tile. Report the
# offsets of the two ends of each detected segment from model lines.
import cv2
cv2.setNumThreads(1)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=(lines.reshape(-1,2)-[154,132])@rot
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
    ([0,53.5],[150,53.5]),([150,0],[150,53.5]),
    ([38,20],[80,47]),([114,20],[80,47]),
    ([114,-19],[114,20]),([38,-19],[38,20])]:
    assert match(a,b)<4
