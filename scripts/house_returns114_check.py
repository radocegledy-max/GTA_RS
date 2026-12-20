"""Check the high side lights against SRF1.

Fit the plaster without any samples inside the proposed windows. Check
the colour contrast and recessed returns separately, then compare them
against the previous generated bay locations on the same scan.
"""
import json
from pathlib import Path
import subprocess
from house_evidence72 import np, sources

script=Path(__file__).with_name('house_returns114_test.mjs')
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
    for bay in row['bays']:
        left,right,sill,head=[bay[k]for k in ('l','r','b','t')]
        inside=(u>left)&(u<right)&(h>sill)&(h<head)
        plaster&=~inside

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


    def stats(bay):
        l,r,b,t=[bay[k]for k in ('l','r','b','t')]
        inside=(u>l)&(u<r)&(h>b)&(h<t)&(abs(residual)<.42)
        border=plaster&near&(u>l-.45)&(u<r+.45)&(h>b-.40)&(h<t+.40)&~inside
        shade=np.linalg.norm(np.median(rgb[inside],axis=0)-np.median(rgb[border],axis=0))
        depth=np.median(residual[border])-np.median(residual[inside])
        n=int(inside.sum())
        recessed=int((inside&(residual<-.13)).sum())
        return n,recessed,round(float(depth),3),round(float(shade),1)
    old=[stats(a)for a in row['previous']]
    new=[stats(a)for a in row['bays']]
    print(row['key'],old,'→',new)
    return old,new

pairs=[measure(r,q) for r,q in zip(rows,sources(rows))]
for old,new in pairs:
    assert min(q[2]for q in new)>max(q[2]for q in old)+.04
    assert min(q[3]for q in new)>max(q[3]for q in old)+10
    for n,recessed,depth,contrast in new:
        assert n>=10 and recessed>=5 and recessed/n>=.3
        assert depth>.09 and contrast>20
print(sum(q[0]for old,new in pairs for q in new),'SRF1 returns at the seven lights')
