"""Reproject the eight fields to GKÚ/NLC HRES and check the BU section.

Pass the folder with Ortofoto_hres--1113--570-580.jpg, a 90 m square
centred at (-1068,-525). The four HRES eaves correspond to registered BU
corners. Compensate for aerial displacement via the visible roof corners.
"""
import json
from pathlib import Path
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely import Polygon, union_all
m=json.loads(subprocess.check_output([
    'node',Path(__file__).with_name('hall4085_test.mjs'),'--json']))
bu=json.loads((Path(__file__).resolve().parents[1]/'public/data/rs-stavby.geojson').read_bytes())
f=next(q for q in bu['features'] if q['properties']['id']=='Building.1269121')
xy=np.asarray(f['geometry']['coordinates'][0])-[20.0222,48.3827]
xy*=[111320*np.cos(np.deg2rad(48.3827)),-111320]
assert np.max(np.abs(xy[[1,0,6,5]]-m['shell']))<.00006
faces=[Polygon(np.asarray(q['points'])[:,[0,2]]) for q in m['plates']]
roof=union_all(faces)
assert abs(roof.area-sum(q.area for q in faces))<.00001
assert roof.covers(Polygon(m['shell']))
print('BU section',round(Polygon(m['shell']).area,2),'m²')
img=np.asarray(Image.open(Path(sys.argv[1])/'Ortofoto_hres--1113--570-580.jpg'))
a,b,c,d=np.asarray(m['shell'])
for plate in m['plates']:
    pos=np.mean(plate['points'],axis=0)[[0,2]]
    u,v=np.linalg.solve(np.stack([b-a,d-a]).T,pos-a)
    u,v=(u+.009)/1.018,(v+.04)/1.08
    x,y=np.rint((1-v)*((1-u)*np.array([341,414])+u*np.array([354,123]))+
                 v*((1-u)*np.array([223,407])+u*np.array([234,117]))).astype(int)
    rgb=np.median(img[y-1:y+2,x-3:x+4],axis=(0,1))
    lin=np.asarray(plate['tint'])
    expected=np.rint(255*(1.055*lin**(1/2.4)-.055))
    print(x,y,rgb,expected)
    assert np.max(np.abs(rgb-expected))<26
