"""Measure the #6293 west ridge and 19 fields in GKÚ/NLC
Ortofoto_hres. Argument: ortho--2252--190-432.jpg (36 m square,
432 px, NW at local game x=-2252 z=-190). The earlier orthophoto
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

script=Path(__file__).with_name('sobotkaWings112_test.mjs')
model=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
e=np.array(model['e'])[::-1];nw=e[0];ne=e[1]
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
    # The west gable spans about 108 pixels. The opposite eave is
    # close to local horizontal coordinate 215 with its ridge at 144.
    s,t=(q-nw).dot(u)*12,(q-nw).dot(v)*12
    if s>138:s,t=144+(s-138)/.83,51.5+(t-43)/.925
    else:s,t=s/.961,51.5+(t-43)/.823
    c,r=np.cos(.203),np.sin(.203)
    return np.array([124+s*c-t*r,134+s*r+t*c])
def patch(q):
    x,y=np.rint(q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1))
panels=np.array(model['panels'])
points=[at(p[[0,2]]) for p in panels.mean(axis=1)]
rgb=np.array([patch(pt) for pt in points])
print('Fields blue minus red',rgb[:,2]-rgb[:,0])
assert np.min(rgb[:,2]-rgb[:,0])>10
seams=[]
for i,j in [(0,2),(1,3),(4,5),(5,6),(8,9),(9,10),(11,12),(13,14),(15,16),(16,17),(17,18)]:
    seams.append(patch((points[i]+points[j])/2).mean()-(rgb[i]+rgb[j]).mean()*.5)
print('Divider contrasts',np.round(seams,1))
assert min(seams)>4
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
def earlier(p):
    col,row=np.floor((p+[3276,2015])*old.size/[1260,4032]).astype(int)
    return np.mean(old.getpixel((col,row)))
level=model['top']+.11+.84*(mesh[:,:,1].max()-model['top']-.11)
ridge=np.unique(mesh[np.abs(mesh[:,:,1]-level)<.0001][:,[0,2]],axis=0)
assert len(ridge)==2 and np.linalg.norm(ridge[1]-ridge[0])>10
print('Projected ridge',np.round([at(q) for q in ridge],1))
recent_hits=0
for t in np.arange(.05,.96,.05):
    p=ridge[0]*(1-t)+ridge[1]*t
    recent=(patch(at(p)+v*4)-patch(at(p)-v*4)).mean()
    prior=earlier(p+v*1.35)-earlier(p-v*1.35)
    print('Ridge contrast, new/earlier',round(recent,1),round(prior,1))
    recent_hits+=int(recent>20)
    assert prior>14
# Two western samples are hidden by the edge shadow on the recent aerial.
assert recent_hits>=17
