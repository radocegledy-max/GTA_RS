"""Reproject #6209 onto GKÚ/NLC Ortofoto_hres and check the east end in SRF1.

Argument: ortho--2396--896-432.jpg, 36 m square, 432 px. NW corner at
local x=-2396 z=-896. The absolute elevation of this return is shifted.
Only the slope is estimated from these points.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union
from house_evidence72 import sources

script=Path(__file__).with_name('sobotkaHip111_test.mjs')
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
    assert np.max(np.abs(np.array(gaps)-wanted))<.009
    assert abs(sum(t.area for t in outlines)-unary_union(outlines).area)<1e-6

# The eastern end is at original contour edge 12. Do not mix absolute
# scanner height with the model's terrain without a local ground tie.
p=np.array(model['p'])
x,y,z=sources([model])[0][:,:3].T
e,f=p[12:14]
width=np.linalg.norm(f-e)
a,b=(f-e)/width
along=(x-e[0])*a+(z-e[1])*b
offset=(z-e[1])*a-(x-e[0])*b
h=y-model['base']
selected=(along>.5)&(along<width-.5)&(offset>0)&(offset<4)&(h>7.72)&(h<10)
slope,bias=np.polyfit(offset[selected],h[selected],1)
resid=np.abs(h[selected]-bias-slope*offset[selected])
tri=next(t for t in mesh if all(np.any(np.linalg.norm(t[:,[0,2]]-q,axis=1)<.0001) for q in [e,f]))
peak=tri[np.argmax(tri[:,1])]
gradient=(peak[1]-model['top'])/((peak[2]-e[1])*a-(peak[0]-e[0])*b)
print('East returns',len(resid),'observed/model gradient',np.round([slope,gradient],5),'p90 residual',np.quantile(resid,.90))
assert len(resid)==91 and abs(slope-gradient)<.002 and np.quantile(resid,.90)<.14

im=np.array(Image.open(sys.argv[1])).astype(float)
assert im.shape==(432,432,3)
u=(p[12]-p[11])/np.linalg.norm(p[12]-p[11])
v=np.array([-u[1],u[0]])
def at(q):
    # Local registrations from the eaves. Long slopes run north to
    # south. The east, south and small tip have independent offsets.
    s,t=(q-p[2]).dot(u)*12,(q-p[2]).dot(v)*12
    if s>140:
        s,t=s/.925,47+(t-33.5)*53/40.5
    elif t>180:
        s,t=s/.861,238+(t-204)*26/13.5
    elif t>133:
        s,t=s/.925,205+(t-180)
    else:
        s,t=s/.925,(t+4)/.847
    c,r=np.cos(.173),np.sin(.173)
    return np.array([119+s*c-t*r,91+s*r+t*c])
def patch(q):
    x,y=np.rint(q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1))
panels=np.array(model['panels'])
centres=[at(p[[0,2]]) for p in panels.mean(axis=1)]
for l,r in [(0,10),(10,16),(16,21),(21,26),(26,30),(30,33),(33,36)]:
    pts=centres[l:r]
    rgb=np.array([patch(pt) for pt in pts])
    contrast=[patch((a+b)*.5).mean()-(patch(a)+patch(b)).mean()*.5 for a,b in zip(pts,pts[1:])]
    print('Fields',len(pts),'blue - red',rgb[:,2]-rgb[:,0],'separator contrast',np.round(contrast,1))
    assert np.min(rgb[:,2]-rgb[:,0])>15 and np.min(contrast)>7
# The western ridge needs to extend past the first group of panels.
# The crossing of the two northern hips appears near local (78,48).
peak=mesh.reshape(-1,3)[np.argmax(mesh[:,:,1])]
projected=at(peak[[0,2]])
c,r=np.cos(.173),np.sin(.173)
observed=np.array([119+78*c-48*r,91+78*r+48*c])
print('Peak reprojection in HRES',np.round(projected,1),np.round(observed,1))
assert np.linalg.norm(projected-observed)<6
