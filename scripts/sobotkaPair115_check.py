"""Check both sides of the common roof between #6465 and #6467.

Pass the GKÚ/NLC Ortofoto_hres tile ortho--2442--517-432.jpg (36 m
square, 432 px). The NW corner is local x=-2442 z=-517. The eave
height and connections above the upper array remain estimates.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaPair115_test.mjs')
models=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
shared=[]
for model in models:
    mesh=np.array(model['roof'])
    triangles=[Polygon(t[:,[0,2]]) for t in mesh]
    assert unary_union(triangles).symmetric_difference(Polygon(model['e'])).area<1e-6

    def above(q):
        x,y,z=q
        for tri,poly in zip(mesh,triangles):
            if poly.buffer(.0001).contains(Point(x,z)):
                coeff=np.linalg.solve(np.column_stack([tri[:,0],tri[:,2],np.ones(3)]),tri[:,1])
                return y-np.dot(coeff,[x,z,1])
        raise ValueError('outside roof')

    for group,wanted in [('panels',.058),('frames',.035)]:
        gaps=[]
        polygons=[]
        for p in np.array(model[group]):
            polygon=Polygon(p[:,[0,2]])
            polygons.append(polygon)
            for q in list(p)+list((p+np.roll(p,1,axis=0))/2)+[p.mean(axis=0)]:
                gaps.append(above(q))
        print(model['id'],group,'clearance',np.round([min(gaps),max(gaps)],4))
        assert np.max(np.abs(np.array(gaps)-wanted))<.001
        assert abs(sum(p.area for p in polygons)-unary_union(polygons).area)<1e-5

    shared.append({tuple(q.round(6)) for q in mesh.reshape(-1,3)})
print('Shared vertices',len(shared[0]&shared[1]))
assert len(shared[0]&shared[1])==5

im=np.array(Image.open(sys.argv[1])).astype(float)
assert im.shape==(432,432,3)
p=np.array(models[0]['e'])
q=np.array(models[1]['e'])
u=(q[0]-p[0])/np.linalg.norm(q[0]-p[0])
v=np.array([-u[1],u[0]])
def at(point):
    s,t=(point-p[1]).dot(u)*12,(point-p[1]).dot(v)*12
    x,y=149+s/.867,194+t/.91
    c,r=np.cos(.164),np.sin(.164)
    return np.array([167+x*c-y*r,106+x*r+y*c])
def patch(q):
    x,y=np.rint(q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1))
panels=np.array([p for model in models for p in model['panels']])
positions=np.array([p.mean(axis=0)[[0,2]] for p in panels])
row=(positions-p[1]).dot(v)*12
col=(positions-p[1]).dot(u)*12
for t,n in zip(np.unique(np.round(row,3)),[2,3,3,6,6,13,13],strict=True):
    ids=np.flatnonzero(abs(row-t)<.001)
    ids=ids[np.argsort(col[ids])]
    assert n==len(ids)
    pts=[at(positions[i]) for i in ids]
    rgb=np.array([patch(pt) for pt in pts])
    contrast=[patch((a+b)*.5).mean()-(patch(a)+patch(b)).mean()*.5 for a,b in zip(pts,pts[1:])]
    print('Fields',n,'blue - red',rgb[:,2]-rgb[:,0],'separator contrast',np.round(contrast,1))
    assert np.min(rgb[:,2]-rgb[:,0])>15 and np.min(contrast)>10
