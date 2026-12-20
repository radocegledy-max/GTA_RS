"""Reproject #6249 to GKÚ/NLC Ortofoto_hres tile ortho--2460--324-432.jpg
(36 m square, 432 px). Direct projection. The NW corner
is local x=-2460 z=-324. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaTwin119_test.mjs')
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
    x,y=np.rint((q[[0,2]]+[2460,324])*12).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1))
centres=np.array([sample(p.mean(axis=0)) for p in panels])
print('Field RGB values',centres)
assert (centres[:2,2]-centres[:2,0]>45).all()
assert (centres[2:,2]-centres[2:,0]>13).all()
for i,frame in enumerate(np.array(model['frames'])):
    contrasts=[]
    for t in np.linspace(.2,.8,5):
        a,b=frame[0]*(1-t)+frame[1]*t,frame[3]*(1-t)+frame[2]*t
        if not i:
            contrasts.append(sample((a+b)*.5).mean()-centres[:2].mean())
        else:
            contrasts.append(sample(a*.88+b*.12).mean()-centres[i+1].mean())
    print('Divider or top rim contrast',np.round(contrasts,1))
    assert np.median(contrasts)>14
b=np.array(model['caps'])[0,2]
peaks=np.unique(mesh[np.abs(mesh[:,:,1]-model['high'])<.0001],axis=0)
assert len(peaks)==5
start,end=peaks[0],peaks[-1]
d=end-start
across=np.array([-d[2],0,d[0]])/np.linalg.norm(d)
dormer=(sample(b+across*.56)-sample(b-across*.56)).mean()
print('Dormer contrast',round(dormer,1))
assert dormer>42
contrasts=[]
for t in np.linspace(.05,.95,19):
    point=start*(1-t)+end*t
    contrasts.append((sample(point+across*.45)-sample(point-across*.45)).mean())
print('Ridge length (m)',round(np.linalg.norm(d),2),'contrasts',np.round(contrasts,1))
assert np.count_nonzero(np.array(contrasts)>22)>=16
# A bright object obscures three samples in HRES. Check the full
# ridge separately in the earlier aerial at the original resolution.
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
def earlier(q):
    x,y=np.floor((q[[0,2]]+[3276,2015])*old.size/[1260,4032]).astype(int)
    return np.mean(old.getpixel((x,y)))
prior=[]
for t in np.linspace(.05,.95,19):
    point=start*(1-t)+end*t
    prior.append(earlier(point+across*1.35)-earlier(point-across*1.35))
print('Earlier orthophoto, contrasts',np.round(prior,1))
assert min(prior)>30
