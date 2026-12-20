"""Reproject #6328 to GKÚ/NLC Ortofoto_hres tile ortho--2437--545-432.jpg
(36 m square, 432 px). The west wing is registered to its BU eaves. The NW corner
is local x=-2437 z=-545. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaBanks121_test.mjs')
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
u=e[12]-e[0]
v=np.array([u[1],-u[0]])/np.linalg.norm(u)
def local(q):
    p=q[[0,2]]-e[0]
    return np.array([2+p.dot(u)*144/u.dot(u),180-180*p.dot(v)/(e[1]-e[0]).dot(v)])
def at(q):
    s,t=q
    c,r=np.cos(.174),np.sin(.174)
    return np.array([58+s*c-t*r,62+s*r+t*c])
def sample(q):
    x,y=np.rint(q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1))
centres=[at(local(q)) if i<5 else (q[[0,2]]+[2437,545])*12 for i,q in enumerate(panels.mean(axis=1))]
rgb=np.array([sample(p) for p in centres])
print('Field RGB values',rgb)
assert rgb[:3].mean(axis=1).max()<96
assert np.min(rgb[3:5,2]-rgb[3:5,0])>25
assert np.min(rgb[5:].mean(axis=1))>212
for i,j in [(0,1),(1,2),(3,4),(5,6)]:
    gap=sample((centres[i]+centres[j])*.5)
    delta=(gap-.5*(rgb[i]+rgb[j])).mean()
    print('Divider contrast',i,j,round(delta,1))
    if i==5:assert delta<-34
    else:assert delta>15
points=np.unique(mesh.reshape(-1,3),axis=0)
peaks=[q for q in points if abs(local(q)[1]-79)<.005]
assert len(peaks)==2
a,b=sorted(peaks,key=lambda p:p[0])
contrasts=[]
for t in np.linspace(.075,.925,12):
    mid=local(a+t*(b-a))
    contrasts.append((sample(at(mid+[0,5]))-sample(at(mid-[0,5]))).mean())
print('Ridge length (m)',round(np.linalg.norm(b-a),3),'brightness contrast',np.round(contrasts,1))
assert min(contrasts)>38
