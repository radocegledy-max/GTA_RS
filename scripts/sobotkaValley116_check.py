"""Reproject #6306 to GKÚ/NLC Ortofoto_hres tile ortho--2321--383-432.jpg
(36 m square, 432 px). No local correction or offset. The NW corner
is local x=-2321 z=-383. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaValley116_test.mjs')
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
gaps=[]
for t in np.linspace(0,1,7):
    for u in np.linspace(0,1,11):
        gaps.append(above(panel[0]+u*(panel[1]-panel[0])+t*(panel[3]-panel[0])))
print('Field clearance',np.round([min(gaps),max(gaps)],4))
assert np.max(np.abs(np.array(gaps)-.045))<.001

im=np.array(Image.open(sys.argv[1])).astype(float)
assert im.shape==(432,432,3)
def sample(q):
    x,y=np.rint((q[[0,2]]+[2321,383])*12).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1))
contrasts=[]
for a,b,c in zip(panel,np.roll(panel,-1,axis=0),np.roll(panel,-2,axis=0)):
    inside=(c-b)/np.linalg.norm((c-b)[[0,2]])*4/12
    for t in [.25,.5,.75]:
        p=a+t*(b-a)
        contrasts.append(sample(p-inside).mean()-sample(p+inside).mean())
print('Field edge contrasts',np.round(contrasts,1))
assert min(contrasts)>14 and np.median(contrasts)>45
peaks=mesh[np.abs(mesh[:,:,1]-model['high'])<.001]
length,top,bottom=max(((np.linalg.norm(a-b),a,b) for a in peaks for b in peaks if a[2]<b[2]),key=lambda t:t[0])
east=np.array([bottom[2]-top[2],0,top[0]-bottom[0]])/length
d=[]
for t in np.arange(6,98,6):
    p=top+t/98*(bottom-top)
    d.append((sample(p+east*.38)-sample(p-east*.38))[0])
print('Ridge length (m)',round(length,3),'red-channel jumps',np.round(d,1))
assert np.count_nonzero(np.array(d)>20)>=12
