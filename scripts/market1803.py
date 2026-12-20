"""Market 1803. Run scripts/market1803.py /tmp/rs63/units."""
from pathlib import Path
import json
import sys
import numpy as np


data=Path(__file__).resolve().parents[1]/'public/data'
model=next(m for m in json.loads((data/'rs-buildings-3d.json').read_text()) if m['i']==934)
p=np.asarray(model['p'])
atlas=json.loads((data/'rs-scan-facades.json').read_text())
assert all('934_'+str(i) in atlas['photoKeys'] for i in [18,22,23])
rows=[]
for file in ['t_-22_0','t_-22_1','t_-21_0','t_-21_1']:
    with np.load(Path(sys.argv[1])/'7'/(file+'.npz'),allow_pickle=False) as t:
        x,h,z=t['p'].astype(float).T
        rows.append(np.c_[x,z,h-model['yg']-.14,t['rgb'].mean(axis=1)])
x,z,h,value=np.concatenate(rows).T
for edge,expected in [(18,[.245,.15,.25]),(22,[.25,.20,.195]),(23,[.315,.11,.20])]:
    a,c=p[(edge+1)%24]-p[edge]
    length=np.hypot(a,c)
    u,v=((np.c_[x,z]-p[edge])@np.array([[a,-c],[c,a]])/length).T
    k=(abs(v)<1)&(u>1)&(u<length-1)
    profiles=[]
    for y,t in [(1.74,2.88),(3.29,3.50),(4.2,6.12),(7.03,7.42),(7.67,8.28)]:
        sel=k&(h>=y)&(h<=t)
        assert sel.sum()>=45
        profiles.append(np.median(v[sel]))
    lower,slot,upper,light,trim=profiles
    offsets=np.array([upper-lower,lower-slot,upper-light])
    print(edge,'projection and two setbacks',np.round(offsets,3))
    assert abs(trim-upper)<.055 and np.max(abs(offsets-expected))<.035

# Compare the colour trace at 3.32 m with the intervals visible in 934_23.
for l,r,dark in [(.2,12.32,True),(12.32,26.42,False),(26.42,30.42,True),
                 (30.42,36.10,False),(36.10,39.19,True)]:
    sel=(abs(v)<1)&(abs(h-3.32)<.06)&(u>=l)&(u<r)
    val=np.median(value[sel])
    assert sel.sum()>18 and (val<40 if dark else val>70)
    print('934_23',l,r,sel.sum(),'median RGB intensity',round(val,1))
sel=(abs(v)<1)&(abs(h-1)<.18)&(u>10.45)&(u<11.99)
assert sel.sum()>35 and np.median(value[sel])<60 and abs(np.median(v[sel])-lower+.17)<.065
print('low opening',sel.sum(),'setback',round(lower-np.median(v[sel]),3))
