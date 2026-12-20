"""Audit C 3783 basins and line evidence.

Inputs from GKÚ Bratislava and NLC in order: HRES and 2cyklus crops
900 x 900 pixels, game origin (688,1130), width 220 m. Then HRES and
2cyklus around (722,1154), width 110 m and 550 pixels. No imagery is
bundled. HRES surface colours are indicative only.
"""
import json
from pathlib import Path
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely import Polygon,LineString,STRtree,union_all

script=Path(__file__).with_name('treatment_sites_test.mjs')
models=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
data=script.parents[1]/'public/data'
scene=json.loads((data/'rs-city-map.json').read_bytes())
routes=STRtree([LineString(r['p']) for tag in ['roads','walks','railways']
                for r in scene[tag] if len(r['p'])>1])
parcels=json.loads((data/'rs-building-parcels.json').read_bytes())
lots={507:16,527:15,529:2,530:14,532:18,533:30,534:17}
for i,lot in lots.items():
    assert parcels[str(i)]==['852422_3783/'+str(lot)+'.C']
    b=models[str(i)]
    full=Polygon(b['ring'])
    faces=[Polygon(t) for t in b['faces']]
    water=union_all(faces)
    assert abs(sum(t.area for t in faces)-water.area)<.001
    assert water.difference(full).area<.001
    assert .8<water.area/full.area<1
    assert Polygon(scene['buildings'][i]['p']).hausdorff_distance(full)<.01
    distance=routes.geometries[routes.nearest(full)].distance(full)
    print(i,'register',round(full.area,2),'water',round(water.area,2),'m², route clearance',round(distance,2))
    assert distance>1.5

def measure(i,edge,origin,width,files):
    p=np.asarray(models[str(i)]['ring'])
    a,c=p[edge:edge+2]
    dx,dz=(c-a)/np.linalg.norm(c-a)
    for photo in files:
        img=np.asarray(Image.open(photo)).astype(float)
        def value(u,v):
            x,z=np.rint(((np.array([u,v]).T@[[dx,dz],[dz,-dx]])+a-origin)*len(img)/width).astype(int).T
            return img[z,x].mean(axis=-1)
        if i==529:
            samples=np.arange(1,71,.18)
            lines=[12.1,29,41.2,53,70]
            def level(s):return value(np.full_like(samples,s),samples)
        else:
            samples=np.arange(.8,16,.14)
            lines=[6.77,14.7,22.52,30.29,38.44,45.93]
            def level(s):return value(samples,np.full_like(samples,s))
        strengths=[max(np.mean(np.abs(level(s+r)-level(s+r+.55))) for r in np.arange(-.93,.61,.09)) for s in lines]
        print(i,'line contrast',np.round(strengths,1).tolist())
        assert min(strengths)>35
assert len(sys.argv)==5
measure(529,2,[688,1130],220,sys.argv[1:3])
measure(507,0,[667,1099],110,sys.argv[3:5])
