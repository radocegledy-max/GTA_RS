"""Cross-check roof joins, HRES intensity changes and photovoltaic modules.

Supply three 580 px square Ortofoto_hres exports in this order. Local
game coordinates are (-32,-1227) plus 44 m, (1616,1675) plus 50 m,
and (-336,-413) plus 50 m for the two adjoining Hviezdoslavova plots.
Ortofotomozaika SR © GKÚ Bratislava and NLC.
"""
import json
from pathlib import Path
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely import Polygon, Point, union_all

script=Path(__file__).with_name('roof_pairs116_test.mjs')
models=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
prepared={}
for i,origin,width,photo in [(4293,[-32,-1227],44,sys.argv[1]),(5739,[1616,1675],50,sys.argv[2]),
                             (4826,[-336,-413],50,sys.argv[3]),(5372,[-336,-413],50,sys.argv[3])]:
    b=models[str(i)]
    mesh=np.asarray(b['mesh'])
    faces=[Polygon(t[:,[0,2]]) for t in mesh]
    footprint=union_all(faces)
    assert footprint.is_valid
    assert abs(sum(t.area for t in faces)-footprint.area)<.001
    assert Polygon(b['ring']).difference(footprint).area<.001
    image=np.asarray(Image.open(photo)).astype(float)
    assert image.shape==(580,580,3)
    def value(p):
        x,y=np.rint(p).astype(int)
        return np.median(image[y-2:y+3,x-2:x+3],axis=(0,1))
    peak=mesh[:,:,1].max()
    crest=np.unique(mesh[np.abs(mesh[:,:,1]-peak)<.01],axis=0)
    prepared[i]=mesh,crest,footprint
    if i==4293:
        cells=np.asarray(b['panels']).reshape(18,6,3)
        samples=[]
        for cell in cells:
            for x,y,z in cell:
                for tri,poly in zip(mesh,faces):
                    if poly.contains(Point(x,z)):
                        eq=np.linalg.solve(np.column_stack([tri[:,0],tri[:,2],np.ones(3)]),tri[:,1])
                        assert abs(float(y-np.dot(eq,[x,z,1]))-.074)<.001
                        break
                else:
                    raise ValueError('Panel outside main roof')
            centre=(cell[:,[0,2]].mean(axis=0)-origin)*580/width
            samples.append(value(centre))
        assert np.min(np.array(samples)[:,2]-np.array(samples)[:,0])>9
        print(i,'HRES module samples',len(samples))
    else:
        a,c=(crest[[0,-1]][:,[0,2]]-origin)*580/width
        n=(c-a)[::-1]*[-1,1]
        n=n*12/np.linalg.norm(n)
        contrast=np.median([abs((value(t*a+(1-t)*c+n)-value(t*a+(1-t)*c-n)).mean())
                            for t in np.arange(.15,.9,.025)])
        print(i,'ridge endpoints',np.array([a,c]).round(1).tolist(),'median contrast',round(contrast,2))
        assert contrast>18
a,b=prepared[4826],prepared[5372]
assert a[2].intersection(b[2]).area<.001
joint=[p for p in np.unique(a[0].reshape(-1,3),axis=0)
       if np.min(np.linalg.norm(b[0].reshape(-1,3)-p,axis=1))<.001]
assert len(joint)==3
print('Common eaves and ridge (m)',np.round(joint,3).tolist())

pair=union_all([Polygon(models[str(i)]['ring']) for i in [4826,5372]])
root=script.parents[1]
bu=next(f for f in json.loads((root/'public/data/rs-stavby.geojson').read_bytes())['features']
        if f['properties']['id']=='Building.343397')
assert bu['properties']['heightAboveGround']==10
assert bu['properties']['localId']=='DBAA0ADA-14F2-4D69-85E0-0D888F7B2245'
xy=np.array(bu['geometry']['coordinates'][0])-[20.0222,48.3827]
xy*=[111320*np.cos(np.deg2rad(48.3827)),-111320]
ref=Polygon(xy)
iou=pair.intersection(ref).area/pair.union(ref).area
assert .897<iou<.899
print('Common BU overlap',round(iou,4))
