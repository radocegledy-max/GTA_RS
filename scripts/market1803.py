"""Market 1803. Run scripts/market1803.py /tmp/rs63/units."""
from pathlib import Path
import json
import sys
import numpy as np


data=Path(__file__).resolve().parents[1]/'public/data'
model=next(m for m in json.loads((data/'rs-buildings-3d.json').read_text()) if m['i']==934)
p=np.asarray(model['p'])
atlas=json.loads((data/'rs-scan-facades.json').read_text())
assert all('934_'+str(i) in atlas['photoKeys'] for i in [5,13,18,22,23])
rows=[]
for file in ['t_-22_0','t_-22_1','t_-21_0','t_-21_1']:
    with np.load(Path(sys.argv[1])/'7'/(file+'.npz'),allow_pickle=False) as t:
        x,h,z=t['p'].astype(float).T
        rows.append(np.c_[x,z,h-model['yg']-.14,t['rgb'].mean(axis=1),t['rgb']])
x,z,h,value,red,green,blue=np.concatenate(rows).T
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


for edge,plane,depth in [(4,.24,.25),(5,.25,.11),(9,.12,.14),(13,.02,.15)]:
    a,c=p[edge+1]-p[edge]
    length=np.hypot(a,c)
    u,v=((np.c_[x,z]-p[edge])@np.array([[a,-c],[c,a]])/length).T
    k=(abs(v)<1)&(u>.6)&(u<length-.6)
    upper=k&(h>5.22)&(h<5.55)
    lights=k&(h>5.92)&(h<7.23)
    offset=np.median(v[upper])
    indent=offset-np.median(v[lights])
    print(edge,'upper plane',round(offset,3),'setback',round(indent,3))
    assert abs(offset-plane)<.06 and abs(indent-depth)<.055
    if edge==4:
        count=0
        for l,r in [(7.06,11.86),(12.4,17.87),(18.44,23.88),(24.42,29.88),(30.4,35.88),(36.42,41.19)]:
            sel=k&(u>l+.15)&(u<r-.15)&(h>1.3)&(h<2.77)
            assert sel.sum()>135 and abs(np.median(v[sel])+.59)<.04
            assert np.median(value[sel])<95
            count+=sel.sum()
            plinth=k&(u>l+.15)&(u<r-.15)&(h>.2)&(h<1.08)
            assert abs(np.median(v[plinth])+.26)<.04
        for u0,d in [(12.10,.22),(18.17,.24),(24.08,.255),(30.14,.115),(36.21,.13)]:
            sel=k&(abs(u-u0)<.1)&(h>1.3)&(h<2.77)
            assert sel.sum()>=7 and abs(np.median(v[sel])+d)<.03 and np.median(value[sel])>115
        print('six display bays and five piers',count)
    else:
        l,r,d={5:(1.8,3.05,.46),9:(6.08,8.97,.91),13:(.6,3,.41)}[edge]
        sel=(abs(v)<1.7)&(u>l)&(u<r)&(h>1.3)&(h<2.33)
        print('recess',edge,sel.sum(),round(np.median(v[sel]),3))
        assert sel.sum()>=45 and abs(np.median(v[sel])+d)<.045
        if edge==9:
            band=(abs(v)<.25)&(h>2.55)&(h<3.12)&(red>green+50)&(red>130)&(u>=0)&(u<length)
            assert band.sum()>32 and abs(np.median(v[band])+.04)<.06
            print('red strip',band.sum(),np.round(np.percentile(u[band],[2,98]),2))
