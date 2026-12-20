"""Cross-check roof cuts on C 3803/13, /65, /66.

Pass six 550 px square exports of GKÚ Bratislava/NLC Ortofotomozaika SR.
In order, use HRES, cycle 2 and cycle 1 around (1631,1672), followed
by the same three around (1632,1683). Each crop spans 24 m north up.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely import contains_xy,Polygon,union_all

script=Path(__file__).with_name('garden_roofs_test.mjs')
models=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
data=script.parents[1]/'public/data'
records={b['properties']['id']:b for b in json.loads((data/'rs-stavby.geojson').read_bytes())['features']
         if b['properties']['id'] in ['Building.2064507','Building.1398393']}
scene=json.loads((data/'rs-city-map.json').read_bytes())
origin=scene['origin']
for i,number,height,area,centre,photos in [
        (5940,'Building.2064507',2,24.85,[1631,1672],sys.argv[1:4]),
        (5965,'Building.1398393',3,45.76,[1632,1683],sys.argv[4:7])]:
    b=models[str(i)]
    full=Polygon(b['ring'])
    visible=Polygon(b['visible'])
    faces=[Polygon(t) for t in b['roof']]
    assert abs(sum(t.area for t in faces)-visible.area)<.001
    assert visible.difference(full).area<.001
    assert union_all(faces).symmetric_difference(visible).area<.001
    assert abs(visible.area-area)<.01
    ref=records[number]
    assert ref['properties']['heightAboveGround']==height
    xy=np.asarray(ref['geometry']['coordinates'][0])-[origin['lon'],origin['lat']]
    xy*=[111320*np.cos(np.deg2rad(origin['lat'])),-111320]
    assert Polygon(xy).hausdorff_distance(full)<.0001
    assert Polygon(scene['buildings'][i]['p']).hausdorff_distance(full)<.01
    lawn=full.difference(visible).buffer(-.35)
    if i==5940:
        # Exclude the narrow paved strip next to the red shed.
        lawn=lawn.intersection(Polygon([[1623,1663],[1636,1663],[1636,1671],[1623,1671]]))
    assert lawn.area>8.5
    y,x=np.indices((550,550))
    mask=contains_xy(lawn,x*24/550+centre[0]-12,y*24/550+centre[1]-12)
    assert len(photos)==3 and mask.sum()>4300
    stats=[]
    for photo in photos:
        rgb=np.asarray(Image.open(photo)).astype(float)
        assert rgb.shape==(550,550,3)
        r,g,b=rgb[mask].T
        stats.append(round(float(np.mean((g>r+6)&(g>b+3))),3))
    assert min(stats)>.44 and min(stats[1:])>.70
    # Compare fixed colour transitions on each roof, including the red
    # control to the east. Differences are in the same original crop.
    image=np.asarray(Image.open(photos[0])).astype(float)
    def sample(x,y):
        return np.median(image[y-3:y+4,x-3:x+4],axis=(0,1))
    if i==5940:
        assert sample(221,252)[2]-sample(218,297)[2]>50
        r,g,b=sample(428,374)
        assert r-g>28 and r-b>28
    else:
        assert sample(168,313).mean()-sample(135,292).mean()>35
        r,g,b=sample(389,131)
        assert r-g>28 and r-b>28
    print(i,'register',round(full.area,2),'visible',area,'m², green control pixels',stats)
