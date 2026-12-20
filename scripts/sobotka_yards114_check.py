"""Reproject two Sobôtka house meshes against Ortofoto_hres, GKÚ/NLC.

Arguments are the two 580 px square exports in order 6360, 6389.
Use local coordinates x=[-2270,-2226], z=[-252,-208] for 6360
and x=[-2258,-2208], z=[-483,-433] for 6389. The eave corners
below were picked in each image independently of the BU rings.
"""
import json
from pathlib import Path
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely import Polygon, LineString, union_all

script=Path(__file__).with_name('sobotka_yards114_test.mjs')
models=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
scene=json.loads((script.parents[1]/'public/data/rs-city-map.json').read_bytes())
corners={
    6360:[[217,360],[282,375],[282,393],[316,401],[321,384],[370,396],[396,273],
          [390,271],[397,230],[315,216],[312,234],[277,228],[270,242],[248,239]],
    6389:[[163,248],[232,157],[269,184],[277,172],[426,291],[353,392]],
}
for i,origin,width,photo in [(6360,[-2270,-252],44,sys.argv[1]),(6389,[-2258,-483],50,sys.argv[2])]:
    b=models[str(i)]
    mesh=np.asarray(b['roof'])
    walls=Polygon(b['wall'])
    ref=Polygon(corners[i])
    pixels=(mesh[:,:,[0,2]]-origin)*580/width
    faces=[Polygon(t) for t in pixels]
    footprint=union_all(faces)
    assert footprint.is_valid and walls.is_valid
    assert abs(sum(t.area for t in faces)-footprint.area)<.001
    iou=ref.intersection(footprint).area/ref.union(footprint).area
    print(i,'HRES coverage',round(iou,4))
    assert iou>.94
    for j,item in enumerate(scene['buildings']):
        if i==j or len(item.get('p',[]))<3:
            continue
        shape=Polygon(item['p']).buffer(0)
        assert walls.intersection(shape).area<.02,(i,j)
    for road in scene['roads']:
        line=LineString(road['p'])
        assert walls.distance(line)>road.get('width',3)/2
    image=np.asarray(Image.open(photo)).astype(float)
    assert image.shape==(580,580,3)
    ridge=np.unique(np.round(pixels[np.abs(mesh[:,:,1]-mesh[:,:,1].max())<.01],3),axis=0)
    assert len(ridge)==2
    a,c=ridge
    n=(c-a)[::-1]*[-1,1]
    n=n*12/np.linalg.norm(n)
    def value(p):
        x,y=np.rint(p).astype(int)
        return np.median(image[y-2:y+3,x-2:x+3],axis=(0,1))
    pairs=np.array([[value(t*a+(1-t)*c+d) for d in [n,-n]] for t in np.arange(.15,.9,.03)])
    contrast=np.median(pairs[:,0].mean(axis=1)-pairs[:,1].mean(axis=1))
    print(i,'ridge endpoints (px)',ridge.tolist(),'median contrast',round(contrast,2))
    assert contrast>(45 if i==6360 else 12)
