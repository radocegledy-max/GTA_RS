"""Cross-check station, tanks and both hall ridges.

Supply six GKÚ Bratislava/NLC crops in HRES, 2cyklus pairs. Origin
(688,1192) width 100 m, then (728,1231) width 92 m, then (810,1100)
width 102 m, all north up, five pixels per game metre.
"""
import json
from pathlib import Path
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely import contains_xy,Polygon,Point,union_all

script=Path(__file__).with_name('treatment_works_test.mjs')
models=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
data=script.parents[1]/'public/data'
scene=json.loads((data/'rs-city-map.json').read_bytes())
assert len(sys.argv)==7
areas={}
for key,b in models.items():
    i=int(key)
    full=Polygon(b['ring'])
    faces=[Polygon(t[:,[0,2]]) for t in np.asarray(b['faces'])]
    surface=union_all(faces)
    # City-map polygons retain near-collinear points simplified out of
    # the 3D source at 517, 522 and 524. Maximum residual is 5.2 cm.
    assert Polygon(scene['buildings'][i]['p']).hausdorff_distance(full)<.06
    if i==517:
        ring=union_all([Polygon(t[:,[0,2]]) for t in np.asarray(b['basin'])])
        assert ring.area>400
        assert ring.intersection(surface).area<.001
        assert full.symmetric_difference(surface.union(ring)).area<.001
        mask=ring.buffer(-2)
        y,x=np.indices((500,500))
        use=contains_xy(mask,688+.2*x,1192+.2*y)
        for file in sys.argv[1:3]:
            rgb=np.asarray(Image.open(file)).astype(float)
            r,g,b=rgb[use].T
            assert np.mean((g>r+7)&(g>b+4))>.45
        print(i,'open centre',round(ring.area,2),'m²')
    elif i in [528,531]:
        assert surface.symmetric_difference(full).area<.001
        uv=[222,149] if i==528 else [129,211]
        assert full.centroid.distance(Point(np.array([688,1192])+.2*np.array(uv)))<.5
        print(i,'vessel diameter',round(np.sqrt(full.area*4/np.pi),2))
    elif i==524:
        assert surface.symmetric_difference(full).area<.001
    else:
        assert full.difference(surface).area<.001
        assert abs(sum(t.area for t in faces)-surface.area)<.001
        mesh=np.asarray(b['faces'])
        peak=mesh[:,:,1].max()
        ends=np.unique(mesh[np.abs(mesh[:,:,1]-peak)<.01],axis=0)
        origin=[728,1231] if i==556 else [810,1100]
        a,c=(ends[:,[0,2]]-origin)*5
        n=(c-a)[::-1]*[-1,1]
        n=n*17/np.linalg.norm(n)
        for file in sys.argv[3:5] if i==556 else sys.argv[5:7]:
            rgb=np.asarray(Image.open(file)).astype(float)
            def value(q):
                x,y=np.rint(q).astype(int)
                return np.median(rgb[y-3:y+4,x-3:x+4])
            contrast=np.median([abs(value(t*a+(1-t)*c+n)-value(t*a+(1-t)*c-n))
                                for t in np.arange(.17,.85,.025)])
            print(i,'ridge endpoints',np.array([a,c]).round(1).tolist(),'contrast',round(contrast,2))
            assert contrast>6
