"""Measure the #6387 ridge, central fields and dormers in GKÚ/NLC
Ortofoto_hres. Argument: ortho--2323--512-432.jpg (36 m square,
432 px, NW at local game x=-2323 z=-512). The earlier orthophoto
is used separately to test the ridge orientation.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaGable109_test.mjs')
model=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
a,c,d,e,se,ne,nw,sw=np.array(model['e'])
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

gaps=[above(q) for wall in model['ends'] for q in wall[2:]]
assert max(abs(float(g)) for g in gaps)<.005,gaps
clearance=[above(q) for panel in model['panels'] for q in panel]
assert min(clearance)>.055 and max(clearance)<.067

im=np.array(Image.open(sys.argv[1])).astype(float)
assert im.shape==(432,432,3)
u=(ne-nw)/np.linalg.norm(ne-nw)
v=np.array([-u[1],u[0]])
def at(q):
    return np.array([171,135])+u*(q-nw).dot(u)*150/np.linalg.norm(ne-nw)+v*(q-nw).dot(v)*141/(d-nw).dot(v)

def patch(m,k=2):
    x,y=np.rint(m).astype(int)
    return np.median(im[y-k:y+k+1,x-k:x+k+1],axis=(0,1))
panels=np.array(model['panels'])
samples=[patch(at(p[[0,2]])) for p in panels.mean(axis=1)]
print('Dark field and two bright fields',np.array(samples).round(1))
assert samples[0][2]-samples[0][0]>38
assert all(q.mean()-samples[0].mean()>85 for q in samples[1:])
for dormer in model['dormers']:
    p,q,r=[at(np.array(t)[[0,2]]) for t in dormer]
    low=r-11*v-4*u
    high=r-2.8*v
    contrast=patch(high,1).mean()-patch(low,2).mean()
    print('Dormer centre, contrast',np.round(r,1),round(contrast,1))
    assert contrast>50
high=np.max(mesh[:,:,1])
ridge=sorted({tuple(np.round(q[[0,2]],6)) for q in mesh.reshape(-1,3) if q[1]>high-.001})
assert len(ridge)==2
print('Projected ridge',np.round([at(q) for q in ridge],1))
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
def earlier(p):
    col,row=np.floor((p+[3276,2015])*old.size/[1260,4032]).astype(int)
    return np.mean(old.getpixel((col,row)))
for s in [.09,.2,.34,.68,.8,.93]:
    p=np.array(ridge[0])*(1-s)+np.array(ridge[1])*s
    new=(patch(at(p)+v*5)-patch(at(p)-v*5)).mean()
    prior=earlier(p+v*1.65)-earlier(p-v*1.65)
    print('Ridge contrast, new/earlier',round(new,1),round(prior,1))
    assert new>18 and prior>14
