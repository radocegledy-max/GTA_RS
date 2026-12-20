"""Reproject #6335 to GKÚ/NLC Ortofoto_hres tile ortho--2489--314-432.jpg
(36 m square, 432 px). Local registration per slope. The NW corner
is local x=-2489 z=-314. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaDormers118_test.mjs')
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
e=np.array(model['e'])[::-1]
def frame(i,j):
    x=e[i]
    length=np.linalg.norm(e[j]-x)
    u=(e[j]-x)/length
    v=np.array([u[1],-u[0]])
    return lambda p:((p-x).dot(u)/length,(p-x).dot(v)*12)

west=frame(0,15)
east=frame(15,14)
near=frame(7,8)
def local(q,side):
    f,d=side(q)
    if side==west:return np.array([93.5*f-3.5,137.5-137.5*d/110.7])
    if side==east:return np.array([90+103*f,134-93.5*d/east(e[9])[1]])
    return np.array([162+31*f,61.5*d/near(e[9])[1]-21])
def sample(p):
    u,v=p
    c,s=np.cos(-.345),np.sin(-.345)
    x,y=np.rint([124+u*c-v*s,196+u*s+v*c]).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()

for panel,side in zip(panels,[west,east,east,near]):
    coords=np.array([local(q[[0,2]],side) for q in panel])
    centre=coords.mean(axis=0)
    contrasts=[]
    for a,c in zip(coords,np.roll(coords,1,axis=0)):
        mid=(a+c)*.5
        delta=(mid-centre)/np.linalg.norm(mid-centre)*3
        contrasts.append(sample(mid+delta)-sample(mid-delta))
    print('Field',centre.round(1),'edge contrasts',np.round(contrasts,1))
    if side==west:assert min(contrasts)>14
    else:assert max(contrasts)<-23
for triangle in np.array(model['caps']):
    q=local(triangle[2,[0,2]],west)
    difference=sample(q+[0,7])-sample(q-[0,7])
    print('Dormer',q.round(1),'contrast',round(difference,1))
    assert difference>45
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
def earlier(q):
    x,y=np.floor((q+[3276,2015])*old.size/[1260,4032]).astype(int)
    return np.mean(old.getpixel((x,y)))
heights=np.unique(mesh[:,:,1].round(5))
ridges=[]
for h in heights:
    pts=np.unique(mesh[np.abs(mesh[:,:,1]-h)<.00001][:,[0,2]],axis=0)
    if h>model['top']+.1 and len(pts)==2 and np.linalg.norm(pts[1]-pts[0])>5:ridges.append(pts)
assert len(ridges)==2
for (a,b),side in zip(ridges,[west,east]):
    delta=b-a
    delta=np.array([-delta[1],delta[0]])/np.linalg.norm(delta)
    recent,prior=[],[]
    for p in np.linspace(.075,.925,17):
        q=a+p*(b-a)
        mid=local(q,side)
        recent.append(sample(mid+[0,6])-sample(mid-[0,6]))
        prior.append(earlier(q+delta*1.35)-earlier(q-delta*1.35))
    print('Ridge',round(np.linalg.norm(b-a),2),'m, recent/earlier hits',
          np.count_nonzero(np.array(recent)>16),np.count_nonzero(np.array(prior)>16))
    print(np.round(recent),np.round(prior))
    assert min(np.median(recent),np.median(prior))>25
