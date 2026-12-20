"""Reproject #6154 to GKÚ/NLC Ortofoto_hres tile ortho--2609--382-432.jpg
(36 m square, 432 px). Aerial registered to BU eaves. Requires OpenCV. The NW corner
is local x=-2609 z=-382. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaSteps122_test.mjs')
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
panel=panels[0]
for row in np.linspace(0,1,7):
    for col in np.linspace(0,1,11):
        q=(1-row)*(panel[0]*(1-col)+panel[1]*col)+row*(panel[3]*(1-col)+panel[2]*col)
        assert abs(above(q)-.045)<.001
im=np.array(Image.open(sys.argv[1])).astype(float)
assert im.shape==(432,432,3)
e=np.array(model['e'])[::-1]
u=e[9]-e[10]
v=np.array([u[1],-u[0]])/np.linalg.norm(u)
def local(q):
    p=q[[0,2]]-e[10]
    return np.array([165*p.dot(u)/u.dot(u),223-223*p.dot(v)/(e[12]-e[10]).dot(v)])
c,r=np.cos(-.59),np.sin(-.59)
rot=np.array([[c,-r],[r,c]])
def sample(q):
    x,y=np.rint([88,202]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
marks=np.array([local(q) for q in panel])
contrasts=[]
for a,b,d in zip(marks,np.roll(marks,-1,axis=0),np.roll(marks,-2,axis=0)):
    inside=(d-b)/np.linalg.norm(d-b)*4
    for t in [.2,.5,.8]:
        p=a+t*(b-a)
        contrasts.append(sample(p-inside)-sample(p+inside))
print('Field edge contrasts',np.round(contrasts,1))
assert min(contrasts)>14
shadow=np.unique(np.array(model['caps']).reshape(-1,3),axis=0)
a,b=sorted(sorted(shadow,key=lambda q:local(q)[0])[-2:],key=lambda q:local(q)[1])
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
def earlier(q):
    x,y=np.floor((q[[0,2]]+[3276,2015])*old.size/[1260,4032]).astype(int)
    return np.mean(old.getpixel((x,y)))
prior,recent=[],[]
# Sample the unobscured middle of the cover. The southern tip is shaded.
for t in np.linspace(.23,.60,10):
    q=(1-t)*a+t*b
    w=np.array([u[0],0,u[1]])*.12
    recent.append(sample(local(q-w))-sample(local(q+w)))
    prior.append(earlier(q-w)-earlier(q+w))
print('Pale area, HRES / earlier',np.round(recent),np.round(prior))
assert min(recent)>19 and np.median(prior)>8

# Detect straight edges independently in the source tile. Report the
# offsets of the two ends of each detected segment from model lines.
import cv2
cv2.setNumThreads(1)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=(lines.reshape(-1,2)-[88,202])@rot
lines=lines.reshape(-1,2,2)
peaks=np.unique(mesh[np.abs(mesh[:,:,1]-model['high'])<.0001],axis=0)
ridge=sorted([p for p in peaks if abs(local(p)[1]-77)<.01],key=lambda q:local(q)[0])
assert len(ridge)==3
A,B,C=ridge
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
assert verify(local(A),local(C))<2
assert verify(local(A),local(mesh.reshape(-1,3)[np.argmin(np.linalg.norm(mesh.reshape(-1,3)[:,[0,2]]-e[12],axis=1))]))<3
# The three stepped returns have independent eave correspondences.
def edge(near,end,observed):
    flat=mesh.reshape(-1,3)
    q=flat[np.argmin([np.linalg.norm(local(p)-near) for p in flat])]
    assert np.linalg.norm(local(q)-near)<.001
    assert any(any(np.allclose(p,q) for p in tri) and
               any(np.allclose(p[[0,2]],e[end]) for p in tri) for tri in mesh)
    return verify(local(q),np.asarray(observed))
assert edge([136,77],5,[212,156])<5
assert edge([119,77],6,[195,157])<5
assert edge([105,130],8,[165,197])<5
assert edge([105,156],9,[165,221])<5
