"""Recheck measured paint, fences and stems with the original references.

python3 scripts/school_pitches124_check.py /path/to/ortho /path/to/units
References are square GKÚ / NLC HRES tiles in local coordinates.
"""
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates

# OSM pitch, school, tile origin, width (m), width (px), measured paint frame
rows=[
    (7,610,-738,122,52,350,-714.319,146.352,-43.238),
    (115,1722,-771,979,64,384,-739.237,1011.143,21.869),
    (118,909,-1648,-127,158,864,-1594.438,-9.826,-47.492),
    (140,2827,-159,536,180,864,-25.589,619.429,32.31),
    (142,3111,-19,129,60,360,10.994,158.703,26.55),
    (144,2528,444,78,68,408,477.939,111.633,35.801),
    (173,4801,-239,-555,66,396,-206.031,-521.912,-51.616)
]
data=Path(__file__).resolve().parents[1]/'public/data'
models={b['i']:b for b in json.loads((data/'rs-buildings-3d.json').read_text())}
bias=np.array(json.loads((data/'rs-wall-alignment.json').read_text())['registration']['bias'])

for i,id_,x0,z0,L,n,x,z,degrees in rows:
    tile=Path(sys.argv[1])/f'Ortofoto_hres-{x0}-{z0}-{n}.jpg'
    image=np.array(Image.open(tile),dtype=float).mean(2)
    assert image.shape==(n,n)
    c,s=np.cos(np.deg2rad(degrees)),np.sin(np.deg2rad(degrees))
    R=np.array([[c,s],[-s,c]])
    def light(uv):
        u,v=((uv@R+[x-x0,z-z0])*n/L-.5).T
        return map_coordinates(image,[v,u],order=1)
    if i in (7,115,144,173):
        lines=[(-11.885,v,11.885,v) for v in [-5.485,-4.115,4.115,5.485]]
        lines+=[(u,-5.485,u,5.485) for u in [-11.885,11.885]]
        lines+=[(u,-4.115,u,4.115) for u in [-6.4,6.4]]
        lines+=[(-6.4,0,6.4,0)]
    elif i==140:
        # The far end is in tree shadow. Check the unobstructed lines.
        lines=[(-19.68,v,12,v) for v in [-9.60,9.60]]
        lines+=[(u,-7.97,u,7.97) for u in [-19.68,-14,0,14]]
    else:
        lines=[(-9,v,9,v) for v in [-4.5,4.5]]
        lines+=[(u,-4.5,u,4.5) for u in [-9,-3,3,9]]
    contrast=[]
    for a,b,p,q in lines:
        along=np.array([p-a,q-b])
        normal=np.array([q-b,a-p])*.38/np.linalg.norm(along)
        uv=np.array([a,b])+np.outer(np.linspace(.061,.94,87),along)
        contrast.append((light(uv)-.5*(light(uv+normal)+light(uv-normal))).mean())
    print('Pitch',i,'paint',np.round(contrast,2))
    assert min(contrast)>(3 if i==173 else 10)
    if i not in (7,142,144):
        continue
    unit={7:24,142:26,144:47}[i]
    low=np.floor(([x-33,z-33]+bias)/80).astype(int)
    high=np.floor(([x+33,z+33]+bias)/80).astype(int)
    pieces=[]
    for r in range(low[0],high[0]+1):
        for t in range(low[1],high[1]+1):
            path=Path(sys.argv[2])/str(unit)/f't_{r}_{t}.npz'
            if path.exists():
                with np.load(path,allow_pickle=False) as t:
                    pieces.append(t['p'].astype(float))
    points=np.concatenate(pieces)
    h=points[:,1]-models[id_]['yg']-.14
    u,v=((points[:,[0,2]]-[x,z])@R.T).T
    # Pass 24 has a vertical offset. Use the actual lower fence
    # edge in each pass instead of mixing the vertical references.
    if i==7:
        mask=(abs(v-11.31)<.24)&(u>-22.9)&(u<21.8)
        for U in (-22.9,21.8):
            assert ((abs(u-U)<.24)&(v>-12.44)&(v<11.31)).sum()>1600
        for X,Z in [(-704.75,159.66),(-699.58,154.66),(-689.25,145.5)]:
            stem=(np.hypot(points[:,0]-X,points[:,2]-Z)<.5)&(h>5.09)&(h<6.99)
            assert stem.sum()>180 and np.ptp(h[stem])>1.5
        base,expected,count=3.79,4.,16000
    elif i==142:
        mask=(abs(v-8.92)<.24)&(u>-16.7)&(u<16.3)
        base,expected,count=.41,4.07,2300
    else:
        mask=(abs(v+10.22)<.24)&(u>-20.4)&(u<19.84)
        base,expected,count=.72,4.16,290
    height=np.percentile(h[mask],99)-base
    print('Fence',unit,mask.sum(),'returns',round(height,2),'m')
    assert mask.sum()>count and abs(height-expected)<.21
