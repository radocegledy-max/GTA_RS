"""Reproject #6250 to GKÚ/NLC Ortofoto_hres tile ortho--2213--499-432.jpg
(36 m square, 432 px). Local registration at the western peak. The NW corner
is local x=-2213 z=-499. The height profile remains an estimate.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaPorch117_test.mjs')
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
overhang=footprint.difference(Polygon(model['p']))
soffits=[Polygon(t[:,[0,2]]) for t in np.array(model['soffits'])]
print('Soffit area',round(overhang.area,3))
assert unary_union(soffits).symmetric_difference(overhang).area<1e-6
assert abs(sum(t.area for t in soffits)-overhang.area)<1e-6
gaps=[]
for panel in panels:
    for t in np.linspace(0,1,7):
        for u in np.linspace(0,1,11):
            gaps.append(above(panel[0]+u*(panel[1]-panel[0])+t*(panel[3]-panel[0])))
print('Field clearance',np.round([min(gaps),max(gaps)],4))
assert np.max(np.abs(np.array(gaps)-.045))<.001

im=np.array(Image.open(sys.argv[1])).astype(float)
assert im.shape==(432,432,3)
e=np.array(model['e'])[::-1]
v=(e[5]-e[0])/np.linalg.norm(e[5]-e[0]);u=np.array([v[1],-v[0]])
peak=mesh[np.argmax(mesh[:,:,1])//3,np.argmax(mesh[:,:,1])%3,[0,2]]
registered=np.array([212.,224.])-(peak+[2213,499])*12
print('Peak offset (m)',np.round(registered/12,2))
def sample(q):
    x,y=np.rint((q[[0,2]]+[2213,499])*12+registered).astype(int)
    return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1))
external=[]
for i,panel in enumerate(panels):
    for k,(a,b,c) in enumerate(zip(panel,np.roll(panel,-1,axis=0),np.roll(panel,-2,axis=0))):
        if k==2-2*i: continue
        inside=(c-b)/np.linalg.norm((c-b)[[0,2]])*4/12
        for t in [.25,.5,.75]:
            p=a+t*(b-a)
            external.append(sample(p-inside).mean()-sample(p+inside).mean())
print('Outer contrasts',np.round(external,1))
assert min(external)>22 and np.median(external)>56
seams=[]
for t in np.linspace(.1,.9,7):
    points=[p[0]+t*(p[1]-p[0])+.5*(p[3]-p[0]) for p in panels]
    seams.append(sample(np.mean(points,axis=0)).mean()-np.mean([sample(q) for q in points]))
print('Divider contrasts',np.round(seams,1))
assert min(seams)>7
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
def earlier(p):
    col,row=np.floor((p+[3276,2015])*old.size/[1260,4032]).astype(int)
    return np.mean(old.getpixel((col,row)))
contrast=[]
for t in np.linspace(.15,.85,5):
    q=(panels[0,0]*(1-t)+panels[1,3]*t+.5*(panels[0,1]-panels[0,0]))[[0,2]]
    contrast.append((earlier(q+u*1.6)+earlier(q-u*1.6))/2-earlier(q))
print('Earlier orthophoto, contrasts',np.round(contrast,1))
assert np.median(contrast)>10
