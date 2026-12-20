"""Reproject the 24 fittings into GKÚ/NLC Ortofoto_hres, Sobôtka 92–99.

Pass a directory of local EPSG:3857 ortho-X-Z-552.jpg exports, 46 m
square at each origin below. 12 px/m. No aerial data is redistributed.
"""
from pathlib import Path
import json
import subprocess
import sys
script=Path(__file__).with_name('sobotkaSlabs105_test.mjs')
models=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
from PIL import Image
import numpy as np
from shapely.geometry import Point,Polygon

origins={6059:(-2283,-688),6232:(-2316,-685),6244:(-2312,-642),6312:(-2279,-646)}
def linear(rgb):
    x=rgb/255
    return np.where(x < .04045, x/12.92, ((x+.055)/1.055)**2.4)
def tint(rgb):
    # Mean RGB of T_HF_Plaster_Stucco.jpg and dcdedf, sobotka_homes.tint.
    base=linear(np.array([241.05112743,237.64252567,230.12153339]))*linear(np.array([220,222,223]))
    x=255*(1.055*base**(1/2.4)-.055)
    target=np.clip(rgb+(rgb-rgb.mean())*.12,41,222)
    return np.rint(1000*np.clip(linear(.24*x+.76*target)/base,.22,10)).astype(int).tolist()

def bilinear(quad,u,v):
    a,b,c,d=quad
    return (1-v)*((1-u)*a+u*b)+v*((1-u)*d+u*c)
rows=[]
for m in models:
    i=m['id']
    x,z=origins[i]
    im=np.asarray(Image.open(Path(sys.argv[1])/f'ortho-{x}-{z}-552.jpg'))
    assert im.shape==(552,552,3)
    site=m['site']
    roof=np.array(site['roof'])
    ring=np.array(m['p'])[(site['edge']-np.arange(4))%4]
    samples=[]
    for u in range(2,19):
        for v in range(3,38):
            col,row=np.rint(bilinear(roof,u/20,v/40)).astype(int)
            samples.append(im[row,col])
    rgb=np.median(samples,axis=0)
    assert tint(rgb)==site['paint']
    rel=[]
    diffs=[]
    for point,mark in zip(m['centres'],site['marks']):
        assert Polygon(ring).buffer(-1).contains(Point(point))
        # Fixed-point inversion of the BU trapezoid via its affine part.
        a,b,c,d=ring
        u=v=0
        for _ in range(8):
            u,v=np.linalg.solve(np.stack([b-a,d-a]).T,point-a-u*v*(c-b-d+a))
        col,row=np.rint(bilinear(roof,u,v)).astype(int)
        assert np.array_equal([col,row],mark)
        patch=im[row-4:row+5,col-4:col+5].mean(axis=2)
        diffs.append(np.max(np.abs(patch-rgb.mean())))
        rel.append([u,v])
    rows.append(rel)
    print(i,'median sRGB',rgb,'minimum fitting contrast',round(min(diffs),1))
    assert min(diffs)>21
# The four independently traced outlines share the same six-position grid.
spread=np.ptp(rows,axis=0)
print('maximum relative spread',np.round(spread.max(axis=0),3))
assert np.max(spread)<.07
