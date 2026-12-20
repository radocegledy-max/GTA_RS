"""Verify adjacent industrial halls on Narcisová from registered SRF1 and BU."""
from house_evidence72 import sources, np, read, DATA, sh

models={q['i']:q for q in read(DATA/'rs-buildings-3d.json') if q['i']in (4296,4334)}
bu=read(DATA/'rs-bu.json')
assert bu['4296']['h']==5 and bu['4334']['h']==10
assert models[4296]['p'][1:3]==models[4334]['p'][:2][::-1]
p=models[4296]['p']
q=sources([models[4296]])[0]
x,y,z=q[:,:3].T
points=sh.points(x,z)
for i,n,top,span in [(1,570,30.13,24),(3,19,24.41,6)]:
    wall=sh.LineString([p[i],p[(i+1)%4]])
    select=sh.dwithin(wall,points,1.0)
    print(i,select.sum(),round(y[select].max(),2))
    assert select.sum()==n and abs(y[select].max()-top)<.006
    runs=sh.line_locate_point(wall,points[select])
    assert np.ptp(runs)>span
