"""Cross-check the station roof, openings, dials and setback with individual SRF1 passes."""

from pathlib import Path
import sys
import json
import numpy as np

source = Path(sys.argv[1])
root = Path(__file__).resolve().parents[1]
b = next(m for m in json.loads((root/'public/data/rs-buildings-3d.json').read_text()) if m['i']==5069)
s = json.loads((root/'src/data/small-roofs53.json').read_text())['5069']
a,c = np.asarray(b['p'])[3]
dx,dz = np.asarray(b['p'])[4]-[a,c]
L = np.hypot(dx,dz)
basis = np.array([[dx,dz],[dz,-dx]])/L
mesh = np.asarray(s['v'])
coords = (mesh[:,:2]-[a,c])@basis


def pass_data(n):
    rows = []
    for i in [5,6]:
        for j in [-4,-3]:
            path = source/str(n)/f't_{i}_{j}.npz'
            if not path.exists():
                continue
            with np.load(path,allow_pickle=False) as t:
                rows.append(np.c_[t['p'],t['rgb']])
    x,y,z,r,g,blue = np.concatenate(rows).astype(float).T
    u,v = (np.c_[x-a,z-c]@basis).T
    return u,v,y-b['yg']-.14,r,g,blue


ref = {}
for n in [30,47]:
    u,v,h,r,g,blue = pass_data(n)
    if n==47:
        u += .80
        v += 1.03
    for name,q,sample in [
        ('forecourt',h,(u>4)&(u<10)&(v<-3.2)&(v>-5.2)&(h<3)),
        ('rear ridge',h,(u>7)&(u<18)&(v>8.5)&(v<9.36)&(h>14)),
        ('north hip',h,(u>-3.8)&(u<-2)&(v>8.5)&(v<12)&(h>17.9)),
    ]:
        if n==30:
            ref[name]=np.percentile(q[sample],25 if name=='forecourt' else 95)
        else:
            off=np.percentile(q[sample],25 if name=='forecourt' else 95)-ref[name]
            assert sample.sum()>=45 and abs(off-2.08)<.11
            print(n,name,'offset',round(off,2),sample.sum())
    if n==47:
        h -= 2.08
    front = (u>4.5)&(u<18.6)&(v>0)&(v<3.6)
    for name,plane,mask in [
        ('upper wall',2.81,front&(h>6.36)&(h<7.7)),
        ('lower wall',.24,front&(h>4.36)&(h<4.64)),
        ('name plate',.51,front&(u<14.14)&(h>5.19)&(h<5.87)&(blue>r*1.35)),
    ]:
        assert mask.sum()>230 and abs(np.median(v[mask])-plane)<.055
        print(n,name,mask.sum(),round(np.median(v[mask]),3))
    for name,u0,v0,X,Y in [('front',1.86,.19,u,v),('side',2.41,3.76,v,u)]:
        disk = (np.hypot(X-u0,h-14.95)<.62)&(np.abs(Y-v0)<.62)
        annulus = (np.abs(np.hypot(X-u0,h-14.95)-.97)<.15)&(np.abs(Y-v0)<.55)
        assert disk.sum()>45 and np.median(r[annulus])-np.median(r[disk])>26
        print(n,name,'dial',disk.sum(),np.median(r[disk]),np.median(r[annulus]))
    total=[]
    # Only the observed main front pitch. Exclude the two protruding
    # dormers, edges, stepped joints and surfaces in front of this plane.
    front=(u>4.5)&(u<18.34)&(v>3)&(v<8.76)&(h>8.56)
    front &= (v>5.56)|((np.abs(u-8.8)>1.5)&(np.abs(u-14.36)>1.55))
    for a0,b0,c0 in np.asarray(s['t'])[27:]:
        points = coords[[a0,b0,c0]]
        mat = np.c_[points,np.ones(3)]
        weights = np.c_[u[front],v[front],np.ones(front.sum())]@np.linalg.inv(mat)
        inner = np.min(weights,axis=1)>=0
        pred = weights[inner]@mesh[[a0,b0,c0],2]
        total.extend(abs(pred-h[front][inner]))
    assert len(total)>4400 and np.percentile(total,95)<.23
    print(n,'Main roof',len(total),np.percentile(total,[50,90,95]))
