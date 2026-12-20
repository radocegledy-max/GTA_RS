"""Reproject two gables onto independent GKÚ/NLC Ortofoto_hres tiles.
Supply the directory with ortho--2292--470-432.jpg (6091) and
ortho--2358--522-432.jpg (6167), each 36 m square at 12 pixels/m.
The local coordinates of the NW corner are included in each filename.
Heights and the relief of the seams are not measured here.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

script=Path(__file__).with_name('sobotkaParallel123_test.mjs')
models=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
old=Image.open(script.parents[1]/'public/textures/RS_Sobotka_Ortho.jpg')
for m in models:
    mesh=np.array(m['roof'])
    triangles=[Polygon(t[:,[0,2]]) for t in mesh]
    e=np.array(m['e'])
    assert unary_union(triangles).symmetric_difference(Polygon(e)).area<1e-6
    assert abs(sum(t.area for t in triangles)-Polygon(e).area)<1e-6
    def above(q):
        x,y,z=q
        for tri,poly in zip(mesh,triangles):
            if poly.buffer(.0001).contains(Point(x,z)):
                coeff=np.linalg.solve(np.column_stack([tri[:,0],tri[:,2],np.ones(3)]),tri[:,1])
                return y-np.dot(coeff,[x,z,1])
        raise ValueError('outside roof')

    fields=np.array(m['panels'])
    for p in fields:
        heights=[above(q) for q in [*p,p.mean(axis=0)]]
        assert .015<min(heights) and max(heights)<.060 and np.ptp(heights)<.001
    pale=m['i']==6091
    if pale:
        file='ortho--2292--470-432.jpg'
        origin,end=e[1],e[0]
        anchor,angle,width,start,finish=[129,136],.23,201,-38,192
    else:
        file='ortho--2358--522-432.jpg'
        origin,end=e[0],e[10]
        anchor,angle,width,start,finish=[145,124],.327,199,-40,189
    im=np.asarray(Image.open(Path(sys.argv[1])/file),dtype=float)
    assert im.shape==(432,432,3)
    c,r=np.cos(angle),np.sin(angle)
    rot=np.array([[c,-r],[r,c]])
    def sample(q):
        x,y=np.rint(anchor+rot@q).astype(int)
        return np.median(im[y-1:y+2,x-1:x+2],axis=(0,1)).mean()

    u=(end-origin)/np.linalg.norm(end-origin)
    v=np.array([-u[1],u[0]])
    lo,hi=np.min((e-origin)@v),np.max((e-origin)@v)
    peaks=np.unique(mesh[np.abs(mesh[:,:,1]-m['high'])<.0001],axis=0)
    assert len(peaks)==2
    west,east=sorted(peaks[:,[0,2]],key=lambda q:q@u)
    def local(q):
        return np.array([width*((q-west)@u)/((east-west)@u),
                         start+(finish-start)*((q-origin)@v-lo)/(hi-lo)])
    def earlier(q):
        x,y=np.floor((q+[3276,2015])*old.size/[1260,4032]).astype(int)
        return np.mean(old.getpixel((x,y)))
    hres,prior=[],[]
    for t in np.linspace(.035,.965,21):
        p=(1-t)*west+t*east
        hres.append(sample(local(p)+[0,6])-sample(local(p)-[0,6]))
        prior.append(earlier(p+1.6*v)-earlier(p-1.6*v))
    print(m['i'],'ridge',round(np.linalg.norm(east-west),3),
          'm. HRES / prior contrasts',np.round(hres),np.round(prior))
    assert np.count_nonzero(np.array(hres)>10)>=17
    assert np.median(prior)>8
    for j,f in enumerate(fields):
        a,b,d,c=[local(q[[0,2]]) for q in f]
        mid=(a+b+c+d)/4
        if j<2:
            contrasts=[]
            for t in np.linspace(.1,.9,11):
                x=(1-t)*(a+c)/2+t*(b+d)/2
                contrasts.append(min(sample(x+[0,6]),sample(x-[0,6]))-sample(x))
            print('North junction',j+1,'minimum contrast',round(min(contrasts),2))
            assert min(contrasts)>14
        if j in (3,4):
            near=sample(mid)
            far=sample(mid+[0,(-6 if j==3 else 6)])
            print('South strip',j-2,'contrast',round(near-far,2))
            assert near-far>8
        if j in (5,6):
            assert sample(mid)-sample(mid-[0,12])>15
        if j in (8,10):
            assert sample(mid)-sample(mid+[4,0])<-8
