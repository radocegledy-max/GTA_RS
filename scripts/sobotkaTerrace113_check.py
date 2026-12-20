"""Reproject the 16 fields of #6187 from its rendered mesh to GKÚ/NLC
Ortofoto_hres tile ortho--2287--495-432.jpg (36 m square, 432 px).
The NW corner is local x=-2287, z=-495. Heights remain estimates.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaTerrace113_test.mjs')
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

for group,wanted in [('panels',.06),('ends',.04)]:
    gaps=[]
    outlines=[]
    for p in np.array(model[group]):
        outlines.append(Polygon(p[:,[0,2]]))
        gaps.extend(above(q) for q in list(p)+list((p+np.roll(p,1,axis=0))/2)+[p.mean(axis=0)])
    print(group,'clearance',np.round([min(gaps),max(gaps)],4))
    assert np.max(np.abs(np.array(gaps)-wanted))<.003
    assert abs(sum(t.area for t in outlines)-unary_union(outlines).area)<1e-6

p=np.array(model['p'])[::-1]
u=(p[1]-p[0])/np.linalg.norm(p[1]-p[0])
v=np.array([-u[1],u[0]])
im=np.array(Image.open(sys.argv[1])).astype(float)
assert im.shape==(432,432,3)

def at(q):
    # The long north eave runs for 233 px. The shorter east wing ends
    # approximately 107 px to its south, the west eave at about 164 px.
    x,y=(q-p[0]).dot(u),(q-p[0]).dot(v)
    s=x*233/(p[1]-p[0]).dot(u)
    t=y*(107/(p[6]-p[0]).dot(v) if s>154 else 164/(p[14]-p[0]).dot(v))
    c,r=np.cos(.26),np.sin(.26)
    return np.array([132+s*c-t*r,115+s*r+t*c])
def patch(q):
    x,y=np.rint(q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1))
panels=np.array(model['panels'])
centres=[at(p[[0,2]]) for p in panels.mean(axis=1)]
seams=[]
for l,r in [(0,4),(4,8),(8,10),(10,13),(13,16)]:
    pts=centres[l:r]
    rgb=np.array([patch(pt) for pt in pts])
    def stripe(a):
        x,y=np.rint(a[:,None]+v[:,None]*np.arange(-6,7)).astype(int)
        return np.mean(im[y,x])
    contrast=[stripe((a+b)*.5)-(stripe(a)+stripe(b))*.5 for a,b in zip(pts,pts[1:])]
    print('Fields',len(pts),'blue - red',rgb[:,2]-rgb[:,0],'separator contrast',np.round(contrast,1))
    assert np.min(rgb[:,2]-rgb[:,0])>9
    seams.extend(contrast)
# One of the two dividers in the upper east group is faint. Check
# that all are positive, and keep it separate in the evidence count.
assert min(seams)>0 and sum(x>4 for x in seams)>=10
