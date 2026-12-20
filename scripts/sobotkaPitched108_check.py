"""Reproject two model roofs into GKÚ/NLC Ortofoto_hres.

Pass the directory of 432 px square, 36 m tiles ortho--2181--360-432.jpg
and ortho--2180--161-432.jpg. The two numbers are the NW game metres.
Each image is aligned to its own roof using the observed eaves.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaPitched108_test.mjs')
models=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
for model in models:
    first=model['id']==6198
    tile='-2181--360' if first else '-2180--161'
    image=np.array(Image.open(Path(sys.argv[1])/f'ortho-{tile}-432.jpg')).astype(float)
    assert image.shape==(432,432,3)
    mesh=np.array(model['roof'])
    triangles=[Polygon(t[:,[0,2]]) for t in mesh]
    assert unary_union(triangles).symmetric_difference(Polygon(model['e'])).area<1e-6

    def above(q):
        x,y,z=q
        for tri,poly in zip(mesh,triangles):
            if poly.buffer(.0001).contains(Point(x,z)):
                coeff=np.linalg.solve(np.column_stack([tri[:,0],tri[:,2],np.ones(3)]),tri[:,1])
                return y-np.dot(coeff,[x,z,1])
        raise ValueError('outside roof')

    for group,wanted in [('panels',.061),('frames',.04)]:
        gaps=[]
        polygons=[]
        for p in np.array(model[group]):
            polygon=Polygon(p[:,[0,2]])
            polygons.append(polygon)
            for q in list(p)+list((p+np.roll(p,1,axis=0))/2)+[p.mean(axis=0)]:
                gaps.append(above(q))
        print(model['id'],group,'clearance',np.round([min(gaps),max(gaps)],4))
        assert np.max(np.abs(np.array(gaps)-wanted))<.013
        assert abs(sum(p.area for p in polygons)-unary_union(polygons).area)<1e-5

    def sample(u,v):
        c,s=np.cos(.198),np.sin(.198)
        start=[136,155] if first else [146,101]
        x,y=np.rint([start[0]+u*c-v*s,start[1]+u*s+v*c]).astype(int)
        return image[y,x]

    def project(p):
        ring=np.array(model['e'])
        a,b,c=ring[[7,6,0] if first else [5,6,4]]
        u=(b-a)/np.linalg.norm(b-a)
        v=np.array([-u[1],u[0]])
        # On the smaller roof the south eave begins at (1,171).
        if first:
            return [(p-a).dot(u)*166/np.linalg.norm(b-a),(p-a).dot(v)*95/(c-a).dot(v)]
        return [1+(p-a).dot(u)*83/np.linalg.norm(b-a),171+(p-a).dot(v)*171/abs((c-a).dot(v))]

    centers=np.array([project(p[[0,2]]) for p in np.mean(model['panels'],axis=1)])
    rgb=[]
    for u,v in centers:
        x,y=np.meshgrid(np.arange(-2,3),np.arange(-2,3))
        rgb.append(np.median(sample(x+u,y+v),axis=(0,1)))
    rgb=np.array(rgb)
    chroma=rgb[:,2]-rgb[:,0]
    print('Fields',len(rgb),'blue minus red min, median',np.min(chroma),np.median(chroma))
    assert np.min(chroma)>12 and np.median(chroma)>20
    boxes=([[10,24,32,55],[151,163,10,31],[15,26,70,88]] if first
           else [[23,47,105,143],[62,84,38,61],[137,167,90,128]])
    material=np.concatenate([sample(*np.meshgrid(np.arange(a,b),np.arange(c,d))).reshape(-1,3)
                             for a,b,c,d in boxes])
    paint=np.median(material,axis=0)
    print('Visible roof median sRGB',paint)
    assert np.max(np.abs(paint-([120,104,105] if first else [89,115,127])))<=2
    if first:
        rows=[centers[np.abs(centers[:,1]-y)<2.3] for y in [7,17,28,38,54,65,75,86]]
        assert [len(row) for row in rows]==[8,8,7,7,7,7,8,8]
        # Compare vertical separators and row seams with the actual fields.
        vertical=[]
        for row in rows:
            seams=(row[:-1]+row[1:])/2
            for u,v in seams:
                vertical.append(sample(u,v+np.arange(-3,4)).mean()-
                                sample(u+6,v+np.arange(-3,4)).mean())
        print('Vertical seam contrast',np.median(vertical))
        assert np.median(vertical)>1
        for a,b in zip(rows,rows[1:]):
            middle=(a[:,1].mean()+b[:,1].mean())/2
            cols=np.arange(52,142)
            brightness=lambda y:sample(cols,y).mean()
            contrast=max(brightness(middle+k) for k in [-1,0,1])-(brightness(middle-5)+brightness(middle+5))*.5
            print('Row break and contrast',round(middle,1),round(contrast,1))
            assert contrast>4
    else:
        u,v=centers.mean(axis=0)
        light=max(sample(u+j,v+np.arange(-6,7)).mean() for j in [-1,0,1])
        assert light-rgb.mean()>40
