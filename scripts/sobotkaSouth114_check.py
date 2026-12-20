"""Reproject #6226 to GKÚ/NLC Ortofoto_hres tile ortho--2372--464-432.jpg
(36 m square, 432 px). No local correction or offset. The NW corner
is local x=-2372 z=-464. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaSouth114_test.mjs')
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
frames=np.array(model['ends'])
for group,wanted in [(panels[:14],.06),(panels[14:],.048),(frames,.04)]:
    gaps=[]
    outlines=[]
    for p in group:
        outlines.append(Polygon(p[:,[0,2]]))
        gaps.extend(above(q) for q in list(p)+list((p+np.roll(p,1,axis=0))/2)+[p.mean(axis=0)])
    print('Fields',len(group),'clearance',np.round([min(gaps),max(gaps)],4))
    assert np.max(np.abs(np.array(gaps)-wanted))<.003
    assert abs(sum(t.area for t in outlines)-unary_union(outlines).area)<1e-6

im=np.array(Image.open(sys.argv[1])).astype(float)
assert im.shape==(432,432,3)
def patch(q):
    x,y=np.rint((q[[0,2]]+[2372,464])*12).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1))
for l,r in [(0,3),(3,6),(6,10),(10,14)]:
    contrasts=[]
    for i in range(l,r):
        frame=frames[i]
        midpoints=(frame+np.roll(frame,1,axis=0))*.5
        centre=patch(panels[i].mean(axis=0))
        contrasts.extend([patch(q).mean()-centre.mean() for q in midpoints])
    print('Columns',r-l,'min, median edge contrast',np.round([min(contrasts),np.median(contrasts)],1))
    assert min(contrasts)>7 and np.median(contrasts)>47
grey,white=[patch(p.mean(axis=0)) for p in panels[14:]]
print('Additional rectangles',grey,white)
assert white.mean()>235 and grey.mean()>150 and grey[2]-grey[0]>25
