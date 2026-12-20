"""Reproject #6223 to GKÚ/NLC Ortofoto_hres tile ortho--2285--369-432.jpg
(36 m square, 432 px). Aerial registered to BU eaves. Requires OpenCV. The NW corner
is local x=-2285 z=-369. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaHips128_test.mjs')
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
    print('Relief in mm',np.round(np.array(offsets)*1000))
    assert .04<min(offsets) and max(offsets)<.05 and np.ptp(offsets)<.005
im=np.asarray(Image.open(sys.argv[1]),dtype=float)
assert im.shape==(432,432,3)
e=np.array(model['e'])[::-1]
u=e[11]-e[10]
u/=np.linalg.norm(u)
v=np.array([-u[1],u[0]])
def local(q):
    p=q[[0,2]]-e[10]
    return np.array([263*p.dot(u)/(e[3]-e[10]).dot(u),117*p.dot(v)/(e[9]-e[10]).dot(v)])
c,r=np.cos(.244),np.sin(.244)
rot=np.array([[c,-r],[r,c]])
def sample(q):
    x,y=np.rint([109,126]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
p,q=panels
a,b=(local(p[1])+local(q[0]))/2,(local(p[2])+local(q[3]))/2
contrasts=[]
for t in np.linspace(.18,.84,9):
    x=a+t*(b-a)
    contrasts.append(sample(x)-max(sample(x-[5,0]),sample(x+[5,0])))
print('Divider',np.round(contrasts))
assert min(contrasts)>14
# Detect straight edges independently in the source tile. Report the
# offsets of the two ends of each detected segment from model lines.
import cv2
cv2.setNumThreads(1)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=(lines.reshape(-1,2)-[109,126])@rot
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
assert match([55.8,57],[98.3,57])<2
assert match([55.8,57],[.7,117])<4
assert match([150.7,56],[98.3,117])<3
# The NW diagonal is interrupted by the texture. Sum only
# disjoint intervals where short segments fall within 3 pixels.
a=local(find([150.7,56]))
b=local(find([98.3,0]))
axis=(b-a)/np.linalg.norm(b-a)
normal=np.array([-axis[1],axis[0]])
intervals=np.sort((lines-a)@axis,axis=1)
good=intervals[np.max(abs((lines-a)@normal),axis=1)<3]
stations=np.linspace(0,np.linalg.norm(b-a),101)
match_fraction=np.mean([any(l<x<r for l,r in good) for x in stations])
print('NW diagonal fraction within three pixels',round(match_fraction,3))
assert match_fraction>.55
assert match([150.7,56],[203.5,56])<2
assert match([203.5,56],[263,0])<4
assert match([168.6,95.3],[168.6,70.4])<2
assert verify(local(panels[0,0]),local(panels[1,1]))<2
assert verify(local(panels[0,3]),local(panels[0,2]))<2
assert verify(local(panels[1,3]),local(panels[1,2]))<2
assert verify(local(panels[0,1]),local(panels[0,2]))<2
assert verify(local(panels[1,0]),local(panels[1,3]))<2
