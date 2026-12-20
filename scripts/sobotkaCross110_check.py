"""Measure the #6290 ridges and all 22 fields in GKÚ/NLC
Ortofoto_hres. Argument: ortho--2351--271-432.jpg (36 m square,
432 px, NW at local game x=-2351 z=-271). The earlier orthophoto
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

script=Path(__file__).with_name('sobotkaCross110_test.mjs')
model=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
e=np.array(model['e'])[::-1];nw=e[13];ne=e[0]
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
    # The centre of the north eave is at HRES local u=89. The two
    # ridges meet 74 px in from that eave. The southeast eave is at
    # u=222, v=139. Keep the two wings registered independently.
    x=(q-nw).dot(u)
    y=(q-nw).dot(v)
    middle=(ne-nw).dot(u)*.5
    north=(e[1]-nw).dot(v)
    south=(e[7]-nw).dot(v)
    joint=north+.45*(south-north)
    s=np.interp(x,[0,middle,(e[7]-nw).dot(u)],[29,89,222])
    t=np.interp(y,[0,joint,south],[0,74,139])
    axis=np.array([np.cos(.194),np.sin(.194)])
    return np.array([141,123])+axis*s+np.array([-axis[1],axis[0]])*t

def patch(m,k=2):
    x,y=np.rint(m).astype(int)
    return np.median(im[y-k:y+k+1,x-k:x+k+1],axis=(0,1))
panels=np.array(model['panels'])
samples=np.array([patch(at(p[[0,2]])) for p in panels.mean(axis=1)])
blue=samples[:18,2]-samples[:18,0]
print('18 dark fields blue - red, min and median',blue.min(),np.median(blue))
print('Bright fields',samples[18:])
assert blue.min()>28 and np.median(blue)>40
assert samples[18:].mean(axis=1).min()>142
# Check that the gap in the 2+3 lower groups has strong image support.
for row in [panels[0:8],panels[[8,9,12,13,14]],panels[[10,11,15,16,17]]]:
    pts=np.array([at(p[[0,2]]) for p in row.mean(axis=1)])
    edges=[]
    for a,b in zip(pts,pts[1:]):
        if np.linalg.norm(b-a)>17:continue
        middle=(a+b)*.5
        edges.append(patch(middle,1).mean()-(patch(a).mean()+patch(b).mean())*.5)
    print('Row count and median divider contrast',len(row),np.median(edges))
    assert np.median(edges)>23
high=np.max(mesh[:,:,1])
ridge=np.unique(mesh[mesh[:,:,1]>high-.001][:,[0,2]],axis=0)
assert len(ridge)==4
east=ridge[np.argmax(ridge@u)]
north=ridge[np.argmin(ridge@v)]
south=ridge[np.argmax(ridge@v)]
centre=min(ridge,key=lambda p:np.sum(np.linalg.norm(ridge-p,axis=1)))
print('Projected ridge nodes',np.round([at(q) for q in [north,centre,south,east]],1))
assert abs((north-south).dot(u))<.001 and abs((east-centre).dot(v))<.001
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
def earlier(p):
    col,row=np.floor((p+[3276,2015])*old.size/[1260,4032]).astype(int)
    return np.mean(old.getpixel((col,row)))
for a,b,axis in [(north,centre,u),(centre,east,v)]:
    now,prior=[],[]
    for s in [.15,.28,.4,.6,.77,.9]:
        p=a*(1-s)+b*s
        now.append((patch(at(p)+axis*6)-patch(at(p)-axis*6)).mean())
        prior.append(earlier(p+axis*1.45)-earlier(p-axis*1.45))
    print('Ridge contrast, new/earlier',np.round(now,1),np.round(prior,1))
    assert np.median(now)>18 and np.median(prior)>14
