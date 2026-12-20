"""Reproject each rendered garage field onto its GKÚ/NLC HRES sample.

Pass a folder of Ortofoto_hres-{x0}-{z0}-{size}.jpg exports from the ZBGIS
MapServer. Bounds below are in game metres. The last two values compensate
for observed roof displacement at the marked corners in image pixels.
"""
import json
from pathlib import Path
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely import Polygon, union_all

image_dir=Path(sys.argv[1])
scene=json.loads(subprocess.check_output([
    'node',Path(__file__).with_name('west_garage_deck_test.mjs'),'--json']))
south=(-2262,-623,48,350,0,-3)
reference={
    6222:(-2435,-641,60,350,-2,-7),6239:(-2414,-636,62,350,0,-6),
    6255:(-2272,-654,64,350,0,-2),6060:south,
    6489:(*south[:-1],-2),6488:(*south[:-1],-2),
}
for i,(x,z,width,n,dx,dz) in reference.items():
    img=np.asarray(Image.open(image_dir/f'Ortofoto_hres-{x}-{z}-{n}.jpg'))
    m=scene[str(i)]
    pieces=[]
    for panel in m['panels']:
        pieces.append(Polygon(panel['xz']))
        a,b,c,d=(np.asarray(panel['xz'])-[x,z])*(n/width)+[dx,dz]
        u,v=np.meshgrid(np.linspace(.20,.80,15),np.linspace(.25,.75,13))
        u,v=u.reshape(-1,1),v.reshape(-1,1)
        p=((1-u)*a+u*b)*(1-v)+((1-u)*d+u*c)*v
        col,row=p.round().astype(int).T
        median=np.median(img[row,col],axis=0)
        assert np.max(np.abs(median-panel['rgb']))<=1,(i,median,panel)
    union=union_all(pieces)
    assert abs(union.area-sum(piece.area for piece in pieces))<.00001
    assert Polygon(m['ring']).symmetric_difference(union).area<.00001
    print(i,len(pieces),round(union.area,2),'m²')
