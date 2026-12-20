"""Check OSM nodes on the emitted plates and read the rings in three orthophotos.

Pass a folder of GKÚ/NLC MapServer exports, centred at (-1104,-532)
in local coordinates with a 50 m span and 570 px square resolution.
"""
import json
from pathlib import Path
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely import Polygon, Point, union_all
m=json.loads(subprocess.check_output([
    'node',Path(__file__).with_name('chimneys4086_test.mjs'),'--json']))
dark=union_all([Polygon(q['points']) for q in m['plates'] if q['key']=='roofBitumen'])
light=union_all([Polygon(q['points']) for q in m['plates'] if q['key']=='roofFlatWhite'])
assert dark.intersection(light).area<.001
assert abs(light.area+dark.area-1821.6)<.1
centres=[]
for j,p in enumerate([(-1103.4116,-537.27485),(-1104.09918,-524.96286)]):
    mouth=union_all([Polygon(q) for q in m['rims'][j*32:(j+1)*32]])
    assert dark.covers(Point(p).buffer(2.38))
    assert len(mouth.interiors)==1 and mouth.centroid.distance(Point(p))<.001
    assert abs(mouth.bounds[2]-mouth.bounds[0]-4.06)<.001
    centres.append(mouth.centroid.coords[0])
xy=(np.asarray(centres)+[1129,557])*570/50
samples={
    '1cyklus':[[267,206],[263,345]],
    '2cyklus':[[280,213],[273,350]],
    'hres':[[299,204],[294,341]],
}
theta=np.linspace(0,2*np.pi,80,endpoint=False)
circle=np.stack((np.cos(theta),np.sin(theta)),axis=-1)
for tag,q in samples.items():
    img=np.asarray(Image.open(Path(sys.argv[1])/f'Ortofoto_{tag}--1129--557-570.jpg'))
    # Aerial displacement is shared by the two tips of equal height.
    delta=np.linalg.norm(np.diff(q-xy,axis=0))
    assert delta<5
    for target in q:
        u,v=(target+np.arange(30)[:,None,None]*circle).round().astype(int).transpose(2,0,1)
        level=np.median(img[v,u],axis=(1,2))
        r=float(np.argmax(level))
        assert 18<=r<=25 and level.max()-np.median(level[:10])>60
        print(tag,target,'bright rim at',r,'px')
