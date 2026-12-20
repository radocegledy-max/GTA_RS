"""Reproject #6102 to GKÚ/NLC Ortofoto_hres tile ortho--2487--352-432.jpg
(36 m square, 432 px). Direct projection. The NW corner
is local x=-2487 z=-352. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaCorner120_test.mjs')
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
for group,clearance in [(panels,.055),(np.array(model['frames']),.035)]:
    gaps=[]
    for panel in group:
        for t in np.linspace(0,1,7):
            for u in np.linspace(0,1,11):
                gaps.append(above(panel[0]+u*(panel[1]-panel[0])+t*(panel[3]-panel[0])))
    print('Field clearance',np.round([min(gaps),max(gaps)],4))
    assert np.max(np.abs(np.array(gaps)-clearance))<.001

im=np.array(Image.open(sys.argv[1])).astype(float)
assert im.shape==(432,432,3)
def sample(q):
    x,y=np.rint((q[[0,2]]+[2487,352])*12).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1))
outer=np.array(model['frames'])[0]
ends=[]
for a,b,c in zip(outer,np.roll(outer,-1,axis=0),np.roll(outer,-2,axis=0)):
    inside=(c-b)/np.linalg.norm((c-b)[[0,2]])*4/12
    for t in [.2,.5,.8]:
        p=a+t*(b-a)
        ends.append((sample(p-inside)-sample(p+inside)).mean())
print('Outer contrast',np.round(ends,1))
assert min(ends)>21
divider=[]
for t in np.linspace(.15,.85,9):
    lower=panels[0,3]*(1-t)+panels[0,2]*t
    upper=panels[1,0]*(1-t)+panels[1,1]*t
    mid=(lower+upper)*.5
    delta=(upper-lower)*4
    divider.append((sample(mid)-.5*(sample(mid-delta)+sample(mid+delta))).mean())
print('Joint contrast',np.round(divider,1))
assert np.median(divider)>5

peaks=np.unique(mesh[np.abs(mesh[:,:,1]-model['high'])<.0001],axis=0)
assert len(peaks)==3
a,b=sorted(peaks,key=lambda p:p[2])[-2:]
if a[0]>b[0]:a,b=b,a
d=b-a
across=np.array([-d[2],0,d[0]])/np.linalg.norm(d)
contrasts=[]
for t in np.linspace(.05,.95,13):
    p=a+t*(b-a)
    contrasts.append((sample(p+across*.42)-sample(p-across*.42)).mean())
print('Transverse break, contrasts',np.round(contrasts,1))
assert min(contrasts)>27

part=np.array(model['caps'])
shape=unary_union([Polygon(t[:,[0,2]]) for t in part])
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
def earlier(q):
    x,y=np.floor((q[[0,2]]+[3276,2015])*old.size/[1260,4032]).astype(int)
    return np.mean(old.getpixel((x,y)))
pts=np.unique(part.reshape(-1,3),axis=0)
x=sorted(pts,key=lambda p:np.dot(p,d))[-2:]
a,b=sorted(x,key=lambda p:p[2])
recent,prior=[],[]
for t in np.linspace(.15,.65,11):
    p=a+t*(b-a)
    dx=d*.95/np.linalg.norm(d)
    assert shape.contains(Point((p-dx)[[0,2]]))
    recent.append((sample(p-dx)-sample(p+dx)).mean())
    prior.append(earlier(p-dx)-earlier(p+dx))
print('Corner contrast in HRES',np.round(recent,1))
print('Earlier orthophoto',np.round(prior,1))
assert min(recent)>80 and np.median(prior)>65
