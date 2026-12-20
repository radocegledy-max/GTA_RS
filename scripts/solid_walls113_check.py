"""Reproject SRF1 returns to the former procedural cutouts.

Fit each wall using samples *outside* its former glazing. Check for both
consistent wall depth and similar RGB in the surrounding plaster. This
complements visual examination of the registered colour and depth sections.
"""
import json
from pathlib import Path
import subprocess
from house_evidence72 import np, sources

script=Path(__file__).with_name('solid_walls113_test.mjs')
rows=json.loads(subprocess.check_output(['node',str(script),'--report']))

def measure(row,q):
    p=np.asarray(row['p'])
    i=row['e']
    d=p[(i+1)%len(p)]-p[i]
    length=np.linalg.norm(d)
    x,z=d/length
    u,v=((q[:,[0,2]]-p[i])@np.array([[x,-z],[z,x]])).T
    h=q[:,1]-row['base']
    mask=(u>0)&(u<length)&(h>.52)&(h<row['h']-.19)&(abs(v)<1.9)
    u,v,h,rgb=u[mask],v[mask],h[mask],q[mask,3:6]
    plaster=np.ones(len(u),bool)
    sections=[]
    for bay in row['bays']:
        left,right,sill,head=[bay[k]for k in ('l','r','b','t')]
        inside=(u>left)&(u<right)&(h>sill)&(h<head)
        plaster&=~inside
        border=(u>left-.36)&(u<right+.36)&(h>sill-.40)&(h<head+.40)
        sections.append((inside,border,left,right,sill,head))

    # Each street pass may be shifted slightly from the cadastral ring.
    # Start near the dominant depth, refine offset and angle robustly.
    bins=np.arange(-2,2,.06)
    counts=np.histogram(v[plaster],bins)[0]
    offset=bins[np.argmax(np.convolve(counts,np.ones(6),'valid'))+3]
    centre=u-length/2
    residual=v-offset
    for _ in range(4):
        fit=plaster&(abs(residual)<.22)
        assert fit.sum()>55 and np.ptp(u[fit])>.66*length,row['key']
        slope,offset=np.polyfit(centre[fit],v[fit],1)
        residual=v-(offset+slope*centre)
    assert abs(slope)<.06 and abs(offset)<.8,row['key']
    near=abs(residual)<.24

    for inside,border,l,r,b,t in sections:
        face=inside&near
        around=plaster&near&border
        n=int(face.sum())
        share=n/int(inside.sum())
        grid=np.c_[np.floor(4*(u[face]-l)/(r-l)),np.floor(4*(h[face]-b)/(t-b))]
        coverage=len(np.unique(grid,axis=0))
        depth=abs(np.median(residual[face])-np.median(residual[around]))
        colour=np.linalg.norm(np.median(rgb[face],axis=0)-np.median(rgb[around],axis=0))
        assert n>=24 and around.sum()>=20 and share>=.8 and coverage>=12,row['key']
        assert depth<.065 and colour<30,row['key']
        yield n,share,coverage,depth,colour,int(around.sum())

values=[a for r,q in zip(rows,sources(rows)) for a in measure(r,q)]
print('returns',sum(a[0]for a in values),'cutouts',len(values),'max depth delta',round(max(a[3]for a in values),3))
