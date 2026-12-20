"""Reproject the Okružná wings, their joins and measured returns."""
import json,subprocess
from pathlib import Path
from house_evidence72 import np,sh,sources,roof_height,read,DATA
script=Path(__file__).with_name('okruzna121_test.mjs')
models=json.loads(subprocess.check_output(['node',str(script),'--report']))
scene=read(DATA/'rs-city-map.json')
plans=[sh.Polygon(b['p']).buffer(0) if len(b['p'])>2 else None for b in scene['buildings']]
sites=sh.STRtree(plans)
for r,q in zip(models,sources(models),strict=True):
    i=r['id']
    p=np.asarray(r['p'])
    plan=sh.Polygon(p)
    assert plan.is_valid and not plan.exterior.is_ccw
    if i!=1694:
        assert plan.symmetric_difference(plans[i]).area<.001
        for other in sites.query(plan):
            if other!=i:
                assert plan.intersection(plans[other]).area<.001,(i,other)
        lane=min(plan.distance(sh.LineString(road['p'])) for road in scene['roads'] if len(road['p'])>=2)
        assert lane>4.9
        mesh=np.asarray(r['roof'])
        cover=sh.union_all([sh.Polygon(t[:,[0,2]]) for t in mesh])
        assert plan.symmetric_difference(cover).area<.001
        assert abs(sum(sh.Polygon(t[:,[0,2]]).area for t in mesh)-plan.area)<.001
        # Same bounds over both halves. Include returns along the
        # extended roof and retain the original registered eave datum.
        keep=sh.contains_xy(plan.buffer(-.17),q[:,0],q[:,2])&(q[:,1]>r['base']+(3.88 if i==1690 else 3.64))
        err=np.abs(roof_height(q,mesh)-q[:,1])
        sets=[('all',keep)]
        if i==1690:
            old=sh.Polygon(read(DATA.parents[1]/'src/data/okruzna121.json')[0]['old'])
            sets.append(('extension',keep&~sh.contains_xy(old,q[:,0],q[:,2])))
        for name,mask in sets:
            med=np.median(err[mask])
            print(i,round(plan.area,2),'road axis',round(lane,2),name,mask.sum(),round(med,3))
            assert mask.sum()>500 and np.all(np.isfinite(err[mask])) and med<.12
    y=q[:,1]-r['base']
    for e,a,b,s,t,depth in {
        1690:[(1,2.4,3.98,1.67,2.72,.43),(2,6.17,7.44,1.86,2.78,.34),(2,10.05,10.97,1.96,2.79,.14)],
        1694:[(0,5.19,6.53,1.46,2.84,.49)]}.get(i,[]):
        d=p[e+1]-p[e]
        dx,dz=d/np.linalg.norm(d)
        u,v=((q[:,[0,2]]-p[e])@np.array([[dx,-dz],[dz,dx]])).T
        axis=(u>a)&(u<b)&(abs(v)<.8)
        hole=axis&(y>s)&(y<t)
        wall=axis&(y>3.1)&(y<3.6)
        if i==1694:
            wall=(u>1)&(u<3.5)&(abs(v)<.8)&(y>s)&(y<t)
        delta=np.median(v[wall])-np.median(v[hole])
        print(i,e,'wall',wall.sum(),'opening',hole.sum(),round(delta,3))
        assert min(hole.sum(),wall.sum())>=5 and abs(delta-depth)<.16
