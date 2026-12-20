"""Reproject #6070 to GKÚ/NLC Ortofoto_hres tile ortho--2276--199-432.jpg
(36 m square, 432 px). Direct game coordinates. Requires OpenCV. The NW corner
is local x=-2276 z=-199. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaRails131_test.mjs')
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
c,r=np.cos(.205),np.sin(.205)
rot=np.array([[c,-r],[r,c]])
def local(q):
    return rot.T@((q[[0,2]]+[2276,199])*12-[104,114])
def sample(q):
    x,y=np.rint([104,114]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
def world(q):
    return (rot@q+[104,114])/12-[2276,199]
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
def earlier(q):
    x,y=np.floor((world(q)+[3276,2015])*old.size/[1260,4032]).astype(int)
    return np.mean(old.getpixel((x,y)))
for f in [sample,earlier]:
    a=[f([t,81])-f([t,59]) for t in np.linspace(78,180,13)]
    print('Main ridge contrast',np.round(a))
    assert np.median(a)>25
for p in panels[:9]:
    a,b,c,d=map(local,p)
    vals=[]
    for t in np.linspace(.08,.92,9):
        x=(1-t)*(a+b)/2+t*(c+d)/2
        vals.append(sample(x)-min(sample(x-[3,0]),sample(x+[3,0])))
    print('Strip',round((a[0]+b[0])/2,1),'median contrast',round(np.median(vals)))
    assert np.median(vals)>15
for p in panels[9:]:
    m=local(p.mean(axis=0))
    print('Small dark field',sample(m+[8,0])-sample(m))
    assert sample(m+[8,0])-sample(m)>15
# Detect straight edges independently in the source tile. Report the
# offsets of the two ends of each detected segment from model lines.
import cv2
cv2.setNumThreads(1)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=(lines.reshape(-1,2)-[104,114])@rot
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
assert match([67,70],[184,70])<1.6
assert match([56,81.59],[56,131.5])<2
assert match([56,131.5],[1.5,188])<3
assert match([56,131.5],[116,188])<4
assert match([56,81.59],[116,139])<2
assert match([84,10],[119,-25])<2
assert match([84,32],[119,0])<2
assert match([84,10],[84,32])<2
assert match([196,33],[258,-25])<3
assert match([196,33],[196,58.65])<2.5
assert match([49,-25],[119,-25])<2
assert match([136,-25],[258,-25])<2
assert match([116,188],[1.5,188])<2
