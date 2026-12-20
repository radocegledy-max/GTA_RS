"""Mlynská. Run scripts/mill2802_runs.py /tmp/rs63/units."""
from pathlib import Path
import json
import sys
import numpy as np


data=Path(__file__).resolve().parents[1]/'public/data'
model=next(m for m in json.loads((data/'rs-buildings-3d.json').read_text()) if m['i']==2802)
p=np.asarray(model['p'])
atlas=json.loads((data/'rs-scan-facades.json').read_text())
assert {'2802_9','2802_11'}.issubset(atlas['photoKeys'])
for run in (15,16):
    rows=[]
    for name in ('t_0_4','t_1_4','t_0_5','t_1_5'):
        path=Path(sys.argv[1])/str(run)/(name+'.npz')
        if path.exists():
            with np.load(path,allow_pickle=False) as t:
                rows.append(np.c_[t['p'],t['rgb']])
    x,h,z,r,g,blue=np.concatenate(rows).astype(float).T
    h-=model['yg']+.14+(1.16 if run==15 else 0)

    def coordinates(i):
        a,c=p[i+1]-p[i]
        return ((np.c_[x,z]-p[i])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T

    u,v=coordinates(11)
    count=0
    for station,depths in [(1.38,[.21,.21,.21]),(4.09,[.245]),(6.79,[.225,.23,.19]),
                           (9.94,[.245,.245,.215]),(13.07,[.23,.225,.20]),(16.29,[.58,.22,.17])]:
        window=(abs(u-station)<(.57 if station==4.09 else .94))&(v>-.8)&(v<.31)
        plane=np.median(v[window&(h>3.64)&(h<4.24)])
        for expected,(a,b) in zip(depths,[(1.2,2.38),(4.76,5.83),(7.98,9.35)]):
            k=window&(h>a)&(h<b)
            depth=plane-np.median(v[k])
            assert k.sum()>65 and abs(depth-expected)<.04
            count+=k.sum()
        low=window&(h>1.2)&(h<1.76)
        high=window&(h>2.09)&(h<2.38)
        if station==4.09:
            assert abs(np.median(blue[low])-np.median(blue[high]))<16
        elif station!=16.29:
            assert np.median(blue[low])-np.median(blue[high])>46
    print(run,'15 recesses',count)
    u,v=coordinates(9)
    for l,a in [(8.46,9.16),(9.29,10.05)]:
        k=(u>l)&(u<a)&(v>.15)&(v<.85)&(h>5.65)&(h<6.45)
        print(run,'projection',k.sum(),round(np.percentile(v[k],95),3))
        assert k.sum()>=15 and abs(np.percentile(v[k],95)-.46)<.05
    u,v=coordinates(3)
    field=(u>3.37)&(u<5.96)&(h>.78)&(h<2.32)&(v>-.84)&(v<.5)
    side=(u>6.25)&(u<6.65)&(h>.78)&(h<2.32)&(v>-.84)&(v<.5)
    print(run,'inset',field.sum(),round(np.median(v[side])-np.median(v[field]),3))
    assert field.sum()>=30 and abs(np.median(v[side])-np.median(v[field])-.145)<.055
    if run==16:
        for i in [.96,1.12,1.28,1.44,1.60,1.76,1.92,2.08,2.24,2.40,2.56,2.72]:
            k=(u>1.17)&(u<2.085)&(abs(h-i)<.02)&(v>-.6)&(v<.3)
            assert k.sum()>=7
            yellow=np.median(r[k]-blue[k])>48
            assert yellow==(i in (.96,1.76,1.92,2.56,2.72))
    post=(abs(u-.42)<.24)&(abs(v-2.34)<.30)&(h>1.17)&(h<2.8)
    front=(u>-2.2)&(u<3)&(v>2.20)&(v<2.7)&(h>2.78)&(h<3.46)
    yellow=front&(r-blue>55)&(r>100)
    assert post.sum()>=10 and abs(np.median(u[post])-.42)<.06
    assert abs(np.median(v[post])-2.34)<.08 and np.ptp(h[post])>1.36
    assert front.sum()>=36 and abs(np.median(h[front])-3.04)<.06
    assert yellow.sum()>=6 and abs(np.median(u[yellow])-.42)<.12
    print(run,'canopy',post.sum(),front.sum(),yellow.sum())
    if run==16:
        passage=(u>-2)&(u<-.25)&(v>-6.55)&(v< -1)&(h>2.58)&(h<4)
        assert passage.sum()>430 and abs(np.median(h[passage])-3.04)<.06
        print(run,'passage',passage.sum())
