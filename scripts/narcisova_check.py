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

# Compare absolute registered heights, independently of the DMR correction.
models={q['i']:q for q in read(DATA/'rs-buildings-3d.json') if q['i']in (5264,5265,5387,5782)}
assert [bu[str(i)]['h'] for i in [5264,5265,5782]]==[7,8,3]
assert '5387' not in bu
for i,q in zip(models,sources(list(models.values()))):
    boundary=sh.Polygon(models[i]['p']).boundary
    near=sh.dwithin(boundary,sh.points(q[:,0],q[:,2]),1)
    assert near.sum()=={5264:1526,5265:1,5387:0,5782:0}[i]
    if i==5264:
        assert abs(q[near,1].max()-25.95)<.006
    print(i,near.sum(),'within one metre of the walls')

north=next(v for v in read(DATA/'rs-buildings-3d.json') if v['i']==5260)
q=sources([north])[0]
near=sh.dwithin(sh.Polygon(north['p']),sh.points(q[:,0],q[:,2]),.85)
assert near.sum()==20 and abs(q[near,1].max()-26.17)<.006
