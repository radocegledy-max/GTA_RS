"""Jesenského 63/1. Run scripts/jesenskeho63.py /tmp/rs63/units."""
from pathlib import Path
import json
import sys
import numpy as np


data=Path(__file__).resolve().parents[1]/'public/data'
model=next(m for m in json.loads((data/'rs-buildings-3d.json').read_text()) if m['i']==4736)
p=np.asarray(model['p'])
atlas=json.loads((data/'rs-scan-facades.json').read_text())
assert '4736_4' in atlas['photoKeys']
for run in (20,31):
    pts=[]
    for file in ('t_-1_-4','t_0_-4'):
        with np.load(Path(sys.argv[1])/str(run)/(file+'.npz'),allow_pickle=False) as t:
            pts.append(t['p'].astype(float))
    x,h,z=np.concatenate(pts).T
    h-=model['yg']+.14
    def local(i):
        a,c=p[i+1]-p[i]
        return ((np.c_[x,z]-p[i])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T
    u,v=local(4)
    pavement=(u>5)&(u<12.4)&(v>1)&(v<2.8)
    ground=np.percentile(h[pavement],5)
    print('4736',run,'ground',pavement.sum(),round(ground,3))
    assert abs(ground-(.4 if run==20 else 1.4))<.055
    h-=ground
    k=(h>4.5)&(h<10.97)&(u>.4)&(u<11.8)&(v>-.45)&(v<.6)&((u<6.4)|(u>9.2))
    slope,offset=np.polyfit(u[k],v[k],1)
    print('front',k.sum(),round(offset,3),round(slope,3))
    assert k.sum()>4000 and abs(offset-.514)<.01 and abs(slope+.0595)<.004
    v-=.514-.0595*u
    u-=v*.0595
    k=(u>0)&(u<12.5)&(abs(v)<.15)&(h>8.5)
    assert abs(np.percentile(h[k],99)-11)<.04
    print('coping',round(np.percentile(h[k],99),3))
    if run==31:
        s,t=local(3)
        room=(s>3)&(s<6.35)&(t>-5.25)&(t< -1.87)&(h>11.4)
        print('roof room',room.sum(),round(h[room].max(),3))
        assert room.sum()>250 and abs(h[room].max()-14.08)<.02
    for a,c in [(4.83,6.12),(8.2,9.37)]:
        zone=(h>a)&(h<c)&(v>-.32)&(v<.12)
        counts=[np.count_nonzero(zone&(u>l)&(u<r)) for l,r in [(7.03,7.42),(7.63,7.91),(8.09,8.4)]]
        assert counts[1]>=13 and counts[1]>2*max(counts[0],counts[2])
        middle=zone&(u>7.63)&(u<7.91)
        assert abs(np.median(v[middle])+.19)<.04
        print('two panes, centre frame',counts)
    panel=(u>7.05)&(u<8.48)&(abs(v)<.55)&(h>.33)&(h<2.83)
    assert panel.sum()>180 and abs(np.median(v[panel])+.19)<.04
    # The eave continues above a narrow, open walk. Sample its full
    # length, including the last section beyond the old importer margin.
    slab=(u>5.3)&(u<7.78)&(v>.5)&(v<13.7)&(h>2.7)&(h<3.41)
    print('walk',slab.sum(),round(np.median(h[slab]),3))
    assert slab.sum()>800 and abs(np.median(h[slab])-2.97)<.04
    for j in [1,3,5,7,9,11,12.6]:
        assert np.count_nonzero(slab&(abs(v-j)<.55))>24
    for a,c in [(5.67,2.46),(7.63,2.44),(11.69,2.39),(5.49,7.25),(7.54,7.23),
                (5.49,9.66),(7.54,9.66),(5.42,12.01)]:
        post=(abs(u-a)<.23)&(abs(v-c)<.23)&(h>.3)&(h<2.8)
        assert post.sum()>=6 and (a>11 or np.ptp(h[post])>1.55)
