"""Reproject Žánovská 138/22 from the rendered triangles into two aerials.

Pass the GKÚ/NLC Ortofoto_hres image ortho--2403--464-480.jpg, 480 px,
x=[-2403,-2363], z=[-464,-424] on the local game grid. Also uses the
earlier public/textures/RS_Sobotka_Ortho.jpg to check ridge orientation.
"""
from pathlib import Path
import json
import subprocess
import sys
script=Path(__file__).with_name('sobotkaZanovska107_test.mjs')
model=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
from PIL import Image
import numpy as np
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

a,c,d,nw,w,elbow,sw=np.array(model['e'])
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

gaps=[above(q) for panel in model['ends'] for q in panel[2:]]
assert max(abs(float(g)) for g in gaps)<.005,gaps
clearance=[above(q) for panel in model['panels'] for q in panel]
assert min(clearance)>.055 and max(clearance)<.067

im=np.array(Image.open(sys.argv[1])).astype(float)
assert im.shape==(480,480,3)
u=(d-nw)/np.linalg.norm(d-nw)
v=np.array([-u[1],u[0]])
def at(q):
    # Main roof and east wing span about 210 px on the HRES image.
    return np.array([177,105])+u*(q-nw).dot(u)*210/np.linalg.norm(d-nw)+v*(q-nw).dot(v)*168/(sw-nw).dot(v)

def patch(m,k=2):
    x,y=np.rint(m).astype(int)
    return np.median(im[y-k:y+k+1,x-k:x+k+1],axis=(0,1))
panels=np.array(model['panels'])
chromas=[]
for p in panels.mean(axis=1):
    r,g,b=patch(at(p[[0,2]]))
    chromas.append(b-r)
print('Panels, blue-red min, median',len(chromas),np.round([min(chromas),np.median(chromas)],1))
assert min(chromas)>8 and np.median(chromas)>17
high=np.max(mesh[:,:,1])
ridge=sorted({tuple(np.round(q[[0,2]],6)) for q in mesh.reshape(-1,3) if q[1]>high-.001})
assert len(ridge)==2
print('Projected ridge',np.round([at(q) for q in ridge],1))
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
def earlier(p):
    col,row=np.floor((p+[3276,2015])*old.size/[1260,4032]).astype(int)
    return np.mean(old.getpixel((col,row)))
for s in [.07,.25,.6,.91]:
    p=np.array(ridge[0])*(1-s)+np.array(ridge[1])*s
    new=(patch(at(p)+v*5)-patch(at(p)-v*5)).mean()
    prior=earlier(p+v*1.65)-earlier(p-v*1.65)
    print('Ridge contrast, new/earlier',round(new,1),round(prior,1))
    assert new>26 and prior>19
# A separate break at the east edge of the large southern slope.
for t in [71,98]:
    p=np.array([177,105])+u*166+v*t
    assert (patch(p-u*7)-patch(p+u*7)).mean()>25
