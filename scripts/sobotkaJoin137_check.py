"""Reproject #6444 to GKÚ/NLC Ortofoto_hres tile ortho--2462--939-432.jpg
(36 m square, 432 px). Offsets are local to the individual slopes. The NW corner
is local x=-2462 z=-939. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaJoin137_test.mjs')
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
for p in panels:
    offsets=[above(q) for q in [*p,p.mean(axis=0)]]
    assert .03<min(offsets) and max(offsets)<.06 and np.ptp(offsets)<.001
im=np.asarray(Image.open(sys.argv[1]),dtype=float)
assert im.shape==(432,432,3)
walls=Polygon(model['p'])
assert footprint.covers(walls)
soffit=[Polygon(t[:,[0,2]]) for t in np.array(model['caps'])]
assert unary_union(soffit).symmetric_difference(footprint.difference(walls)).area<1e-6
assert abs(sum(t.area for t in soffit)-footprint.area+walls.area)<1e-6
c,r=np.cos(.166),np.sin(.166)
rot=np.array([[c,-r],[r,c]])
def local(q):
    return rot.T@((q[[0,2]]+[2462,939])*12-[109,172])
def sample(q):
    x,y=np.rint([109,172]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
def world(q):
    return (rot@q+[109,172])/12-[2462,939]
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
def earlier(q):
    x,y=np.floor((world(q)+[3276,2015])*old.size/[1260,4032]).astype(int)
    return np.mean(old.getpixel((x,y)))
a=np.cos(.19)
b=np.sin(.19)
hres=np.array([[a,-b],[b,a]])
def tile(q):
    x,y=np.rint([109,172]+hres@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
# The source tiles are displaced north/south. Confirm the transition
# within each tile using independent locations on the visible ridges.
peaks=np.unique(mesh[np.abs(mesh[:,:,1]-model['high'])<.0001],axis=0)
assert len(peaks)==5
for q in [[116,25],[116,-124],[116,190],[-4,25],[240,25]]:
    assert np.min([np.linalg.norm(local(p)-q) for p in peaks])<.001
for f,x,t in [(tile,115,0),(earlier,116,25)]:
    w=[f([u,t+12])-f([u,t-12]) for u in np.linspace(6,89,13)]
    east=[f([u,t+12])-f([u,t-12]) for u in np.linspace(145,220,13)]
    print("East ridge",np.round(east))
    n=[f([x+21,u+t])-f([x-21,u+t]) for u in np.linspace(-115,-40,13)]
    s=[f([x+21,u+t])-f([x-21,u+t]) for u in np.linspace(47,141,13)]
    print('West, north and south contrasts',np.round(w),np.round(n),np.round(s))
    assert min(east)>8 and np.median(w)>42 and np.median(n)>15 and np.median(s)>15
for j,p in enumerate(panels):
    u,t=local(p.mean(axis=0))-[116,25]
    sx,sy=[(70/71,1),(70/71,1),(75/79,1),(70/71,1),
           (69/76,151/165),(115/120,77/79),(115/124,77/85)][j]
    mid=np.array([115+sx*u,t*sy])
    delta=[0,12] if j!=6 else [10,0]
    contrast=tile(mid)-tile(mid+delta)
    print('Source field',np.round(mid,2),'contrast',round(contrast,2))
    if j in (5,6):
        assert contrast<-30
    else:
        assert contrast>26
