"""Mlynská 2. Reproduce the entrance using scripts/mill2799_runs.py /tmp/rs63/units."""
from pathlib import Path
import json
import sys
import numpy as np


data=Path(__file__).resolve().parents[1]/'public/data'
model=next(m for m in json.loads((data/'rs-buildings-3d.json').read_text()) if m['i']==2799)
p=np.asarray(model['p'])
a,c=p[7]-p[2]
for run in (15,16):
    rows=[]
    for name in ('t_0_4','t_1_4','t_0_5','t_1_5'):
        path=Path(sys.argv[1])/str(run)/(name+'.npz')
        if path.exists():
            with np.load(path,allow_pickle=False) as t:
                rows.append(np.c_[t['p'],t['rgb']])
    x,h,z,r,g,blue=np.concatenate(rows).astype(float).T
    h-=model['yg']+.14+(1.16 if run==15 else 0)
    u,v=((np.c_[x,z]-p[2])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T
    band=(h>2.45)&(h<3.52)&(v>-.89)&(v<.74)
    left=band&(u>3.75)&(u<4.85)
    right=band&(u>8.64)&(u<9.78)
    center=band&(u>6.1)&(u<7.23)
    depth=(np.median(v[left])+np.median(v[right]))/2-np.median(v[center])
    assert center.sum()>10 and abs(depth-.55)<.04
    print(run,'entrance',center.sum(),'depth',round(depth,2))
    for target in (3.55,10.17):
        k=(abs(u-target)<.42)&(v>2.3)&(v<3.8)&(h>1.3)&(h<4.2)
        axis=np.median(u[k]),np.median(v[k])
        assert k.sum()>70 and abs(axis[0]-target)<.13 and abs(h[k].max()-3.95)<.21
        assert np.median(r[k]-blue[k])>(20 if run==16 else 0)
        print(run,'closed parasol',k.sum(),np.round(axis,2),round(h[k].max(),2))
    # The denser return resolves each tread, the edge and the paving.
    if run==16:
        for j in range(6):
            k=(u>6.08)&(u<7.4)&(v>-.25)&(v<2.1)&(abs(h-.99+j*.16)<.04)
            ahead=np.percentile(v[k],90)
            print('tread',j,k.sum(),round(ahead,2))
            assert k.sum()>10 and abs(ahead-(.15+j*.34))<.2
        for x0 in [5.68,7.83]:
            k=(abs(u-x0)<.31)&(v>.44)&(v<1.6)&(h>1.6)&(h<2.53)
            assert k.sum()>48 and np.median(g[k]-blue[k])>6
            print('shrubs',x0,k.sum())
