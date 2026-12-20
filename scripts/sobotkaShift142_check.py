"""Reproject #6413 to GKÚ/NLC Ortofoto_hres tile ortho--2188--349-432.jpg
(36 m square, 432 px). Direct game coordinates. Requires OpenCV. Also pass Ortofoto_2cyklus
with the same extent .The NW corner
is local x=-2188 z=-349. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaShift142_test.mjs')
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
c,r=np.cos(.467),np.sin(.467)
rot=np.array([[c,-r],[r,c]])
def local(q):
    return rot.T@((q[[0,2]]+[2188,349])*12-[154,199])+[0,5]
def sample(q):
    x,y=np.rint([154,199]+rot@q).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()
# Detect straight edges independently in the source tile. Report the
# offsets of the two ends of each detected segment from model lines.
import cv2
cv2.setNumThreads(1)
lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
lines=(lines.reshape(-1,2)-[154,199])@rot
lines=lines.reshape(-1,2,2)
def verify(a,b):
    run=np.linalg.norm(b-a)
    v=(b-a)/run
    normal=np.array([-v[1],v[0]])
    t=np.sort((lines-a)@v,axis=1)
    overlap=np.minimum(t[:,1],run)-np.maximum(t[:,0],0)
    distance=np.max(np.abs((lines-a)@normal),axis=1)
    candidates=distance[overlap>.30*run]
    best=np.min(candidates,initial=1000)
    print('Line',np.round(a,1),np.round(b,1),'offset at most',round(best,1),'px')
    return best
def find(near):
    q=mesh.reshape(-1,3)
    p=q[np.argmin([np.linalg.norm(local(p)-near) for p in q])]
    assert np.linalg.norm(local(p)-near)<1
    return p
def match(a,b):
    p,q=find(a),find(b)
    assert any(any(np.allclose(k[[0,2]],p[[0,2]]) for k in tri) and
               any(np.allclose(k[[0,2]],q[[0,2]]) for k in tri) for tri in mesh)
    return verify(local(p),local(q))
for a,b in [
    ([42,6.5],[148.5,6.5]),([1,0],[42,0]),([1,-55],[42,-55]),
    ([42,-55],[148.5,-55]),([17,-92],[133,-92]),([17,-55],[17,-92]),
    ([1,59.5],[42,59.5]),([42,71.3],[148.5,71.3]),([1,-55],[1,0])]:
    assert match(a,b)<3.5
for j,p in enumerate(panels):
    m=local(p.mean(axis=0))
    k=[-30,-10,-10,-12,-12][j]
    contrast=sample(m)-sample(m+[k,0])
    print('Field',j,m,round(contrast,2))
    assert (-1 if j in [0,4] else 1)*contrast>35
for a,b in [([1,0],[42,0]),([42,6.5],[148.5,6.5])]:
    profile=[sample(m+[0,7])-sample(m-[0,7]) for m in np.linspace(a,b,24)[1:-1]]
    print('ridge',a,b,np.round(profile),np.median(profile))
    assert np.count_nonzero(np.array(profile)>10)>=20
assert len(sys.argv)==3
for j,fname in enumerate(sys.argv[1:]):
    im=np.asarray(Image.open(fname),dtype=float)
    xx,yy=np.meshgrid(np.arange(212,257),np.arange(246,299))
    mask=im[yy,xx,2]-im[yy,xx,0]>20
    xy=np.column_stack([xx[mask],yy[mask]])
    c=xy.mean(axis=0)
    offset=c-[154,199]-rot@local(panels[0].mean(axis=0))
    print('Dark square, raw centre shift in image pixels',np.round(offset,2))
    if j:
        # Measure the earlier ortho shift independently at the west
        # eave, then compare the centre of the field with that shift.
        lines=cv2.createLineSegmentDetector(0).detect(np.round(im.mean(axis=2)).astype('uint8'))[0]
        lines=((lines.reshape(-1,2)-[154,199])@rot).reshape(-1,2,2)
        candidates=[(a,b) for a,b in lines if abs(a[0]-b[0])<2 and
                    abs(a[1]-b[1])>90 and 0<a[0]<30 and a[1]*b[1]<0]
        assert len(candidates)==1
        eave=np.mean(candidates[0],axis=0)[0]
        assert abs((rot.T@offset)[0]-(eave-1))<4
    else:
        assert np.linalg.norm(offset)<1
homes=json.loads((script.parents[1]/'src/data/sobotka-homes.json').read_text())
assert footprint.distance(Polygon(homes['6198']['eaves']))>.5
