"""Reproject #6245 to GKÚ/NLC Ortofoto_hres tile ortho--2340--445-432.jpg
(36 m square, 432 px). Registration at the four eave corners. The NW corner
is local x=-2340 z=-445. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaSlate132_test.mjs')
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
    assert .03<min(offsets) and max(offsets)<.06 and np.ptp(offsets)<.003
im=np.asarray(Image.open(sys.argv[1]),dtype=float)
assert im.shape==(432,432,3)
walls=Polygon(model['p'])
assert footprint.covers(walls)
e=np.array(model['e'])[::-1]
A,B,C,D=e[[10,3,8,9]]
c,r=np.cos(.222),np.sin(.222)
rot=np.array([[c,-r],[r,c]])
def local(q):
    uv=np.array([.5,.5])
    # Invert the bilinear interpolation between the four eave corners.
    for _ in range(5):
        u,v=uv
        diff=A+u*(B-A)+v*(D-A)+u*v*(A+C-B-D)-q
        uv-=np.linalg.solve(np.column_stack([B-A+v*(A+C-B-D),D-A+u*(A+C-B-D)]),diff)
    return uv*[128,160]
def sample(q):
    x,y=np.rint([175,136]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
def earlier(q):
    x,y=np.floor((q+[3276,2015])*old.size/[1260,4032]).astype(int)
    return np.mean(old.getpixel((x,y)))
peaks=np.unique(mesh[np.abs(mesh[:,:,1]-model['high'])<.0001],axis=0)
assert len(peaks)==2
west,east=sorted(peaks[:,[0,2]],key=lambda q: q[0])
d=east-west
n=np.array([-d[1],d[0]])/np.linalg.norm(d)
print('Ridge length',np.linalg.norm(d))
hres,prior=[],[]
for t in np.linspace(.035,.965,21):
    p=west+t*d
    hres.append(sample(local(p)+[0,8])-sample(local(p)-[0,8]))
    prior.append(earlier(p+1.6*n)-earlier(p-1.6*n))
print('HRES and prior',np.round(hres),np.round(prior))
assert np.count_nonzero(np.array(hres)>20)>=19
assert np.median(prior)>8
for j,p in enumerate(panels):
    a=local(p.mean(axis=0)[[0,2]])
    delta=[0,12] if j!=8 else [0,-5]
    contrast=sample(a)-sample(a+delta)
    print('Field',j,'at',np.round(a,1),'vs surroundings',round(contrast,2))
    if j in (0,3,6):
        assert contrast>80
    elif j in (2,5,7):
        assert contrast<-30
    elif j==8:
        assert contrast>10
    else:
        assert sample(a+[0,5])-sample(a+[0,12])>22
