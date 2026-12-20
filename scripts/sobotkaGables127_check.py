"""Reproject #6193 to GKÚ/NLC Ortofoto_hres tile ortho--2512--404-432.jpg
(36 m square, 432 px). Aerial registered to BU eaves. Requires OpenCV. The NW corner
is local x=-2512 z=-404. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaGables127_test.mjs')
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
    assert .025<min(offsets) and max(offsets)<.065 and np.ptp(offsets)<.005
im=np.asarray(Image.open(sys.argv[1]),dtype=float)
assert im.shape==(432,432,3)
e=np.array(model['e'])[::-1]
u=e[2]-e[1]
u/=np.linalg.norm(u)
v=np.array([-u[1],u[0]])
start=np.min((e-e[9])@v)
def local(q):
    p=q[[0,2]]-e[9]
    return np.array([180*p.dot(u)/(e[2]-e[9]).dot(u),108*(p.dot(v)-start)/((e[7]-e[9]).dot(v)-start)])
c,r=np.cos(-.084),np.sin(-.084)
rot=np.array([[c,-r],[r,c]])
def sample(q):
    x,y=np.rint([135,151]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
for j,p in enumerate(panels):
    a,b,d,f=[local(q) for q in p]
    center=(a+b+d+f)/4
    contrast=sample(center)-sample(center+[9,0])
    print('Light field',j,'contrast',round(contrast,1))
    if j in [1,3,4,7,8]:
        assert contrast>30
    if j==5:
        assert sample((d+f)/2-[0,1.5])-sample(center+[9,0])>25
# Detect straight edges independently in the source tile. Report the
# offsets of the two ends of each detected segment from model lines.
import cv2
cv2.setNumThreads(1)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=(lines.reshape(-1,2)-[135,151])@rot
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
assert match([0,48],[180,48])<1
assert match([136,57],[90,108])<4
assert match([136,57],[176,108])<4
assert match([56,0],[180,0])<2
a=find([0,48])
b=find([180,48])
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
def earlier(q):
    x,y=np.floor((q[[0,2]]+[3276,2015])*old.size/[1260,4032]).astype(int)
    return np.mean(old.getpixel((x,y)))
hres,prior=[],[]
for t in np.linspace(.075,.955,19):
    point=a+t*(b-a)
    delta=1.6*np.array([v[0],0,v[1]])
    hres.append(sample(local(point)+[0,6])-sample(local(point)-[0,6]))
    prior.append(earlier(point+delta)-earlier(point-delta))
print('HRES / prior contrasts',np.round(hres),np.round(prior))
assert min(hres)>10 and np.median(prior)>8
