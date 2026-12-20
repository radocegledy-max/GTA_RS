"""Check 450/28 against the current BU and GKÚ/NLC Ortofoto_hres.

Input: 580 px square export, game origin (-325, -404), side 64 m.
"""
import json
from pathlib import Path
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely import Polygon, union_all

script=Path(__file__).with_name('hviezdoslavova28_test.mjs')
models=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
frame=np.asarray(Image.open(sys.argv[1])).astype(float)
assert frame.shape==(580,580,3)
def pix(xz):
    return (np.asarray(xz)+[325,404])*580/64
def sample(c):
    x,y=np.rint(c).astype(int)
    return np.median(frame[y-2:y+3,x-2:x+3],axis=(0,1))

shapes=[]
canopies=[]
for i in [4825,4828]:
    b=models[str(i)]
    mesh=np.asarray(b['mesh'])
    faces=[Polygon(t[:,[0,2]]) for t in mesh]
    roof=union_all(faces)
    assert abs(sum(t.area for t in faces)-roof.area)<.001
    shapes.append(roof)
    canopy=union_all([Polygon(t[:,[0,2]]) for t in np.asarray(b['canopy'])])
    canopies.append(canopy)
    print(i,'roof',round(roof.area,2),'canopy',round(canopy.area,2),'m²')
    if i==4828:
        h=mesh[:,:,1]
        a,c=np.unique(mesh[(h>9.9)&(h<10.1)],axis=0)
        a,c=pix([a[[0,2]],c[[0,2]]])
        n=(c-a)[::-1]*[-1,1]
        n=n*12/np.linalg.norm(n)
        contrast=np.median([abs((sample(t*a+(1-t)*c+n)-sample(t*a+(1-t)*c-n)).mean())
                            for t in np.arange(.15,.9,.025)])
        print('Ridge',a.round(1),c.round(1),'median contrast',round(contrast,2))
        assert contrast>15
    else:
        color=sample(pix(canopy.centroid.coords[0]))
        assert color[2]-color[0]>11
pair=union_all([Polygon(b['ring']) for b in models.values()])
main=union_all(shapes)
assert shapes[0].intersection(shapes[1]).area<.001
assert main.symmetric_difference(pair).area<.001
assert canopies[0].intersection(canopies[1]).area<.001
assert main.intersection(union_all(canopies)).area<.001
wing,front=[np.unique(np.asarray(models[str(i)]['mesh']).reshape(-1,3),axis=0) for i in [4825,4828]]
assert sum(np.min(np.linalg.norm(front-x,axis=1))<.001 for x in wing)==2
root=script.parents[1]
bu=next(f for f in json.loads((root/'public/data/rs-stavby.geojson').read_bytes())['features']
        if f['properties']['id']=='Building.2063373')
assert bu['properties']['heightAboveGround']==9
assert bu['properties']['localId']=='7844DD5D-2115-41C4-A5A4-C7CF555FD0B9'
xy=np.array(bu['geometry']['coordinates'][0])-[20.0222,48.3827]
xy*=[111320*np.cos(np.deg2rad(48.3827)),-111320]
ref=Polygon(xy)
iou=pair.intersection(ref).area/pair.union(ref).area
assert .819<iou<.821
print('Common BU overlap',round(iou,4))
