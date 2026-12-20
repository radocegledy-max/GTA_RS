"""Check actual rendered roofs, ground outlines and facade survey points."""
from pathlib import Path
import json
import subprocess
from house_evidence72 import np,sh,sources,roof_height,read,DATA


def main():
    script=Path(__file__).with_name('zahradnicka128_test.mjs')
    models=json.loads(subprocess.check_output(['node',str(script),'--report']))
    scene=read(DATA/'rs-city-map.json')
    records={r['i']:r for r in read(DATA.parents[1]/'src/data/zahradnicka128.json')}
    plans=[sh.Polygon(b['p']).buffer(0) if len(b['p'])>2 else None for b in scene['buildings']]
    sites=sh.STRtree(plans)
    for r,q in zip(models,sources(models),strict=True):
        i=r['id']
        rec=records[i]
        p=sh.Polygon(r['p'])
        old=sh.Polygon(rec['old'])
        ground=sh.Polygon(r['ground'])
        assert p.is_valid and not p.exterior.is_ccw
        assert ground.is_valid and not ground.exterior.is_ccw
        assert ground.difference(old).area>19 and old.difference(ground).area>40
        assert ground.difference(p).area<.001
        assert p.symmetric_difference(plans[i]).area<.001
        for other in sites.query(p):
            if other!=i:
                assert p.intersection(plans[other]).area<.001,(i,other)
        lane=min(ground.distance(sh.LineString(road['p'])) for road in scene['roads'] if len(road['p'])>=2)
        assert lane>5
        mesh=np.asarray(r['roof'])
        tris=[sh.Polygon(t[:,[0,2]]) for t in mesh]
        assert p.symmetric_difference(sh.union_all(tris)).area<.001
        assert abs(sum(t.area for t in tris)-p.area)<.001
        x,y,z=q[:,:3].T
        # The upper envelope uses fixed 25 cm city-grid cells. Retain
        # wires and stacks in the error distribution.
        ids=np.where(sh.contains_xy(p.buffer(-.17),x,z)&(y>r['base']+3.64))[0]
        ids=ids[np.argsort(-y[ids])]
        _,idx=np.unique(np.floor(q[ids][:,[0,2]]*4),axis=0,return_index=True)
        ids=ids[idx]
        added=~sh.contains_xy(old,x,z)
        err=np.abs(roof_height(q,mesh)-y)
        for label,j in [('total',ids),('added',ids[added[ids]])]:
            med=np.median(err[j])
            close=np.mean(err[j]<.30)
            print(i,'axis',round(lane,2),label,len(j),round(med,3),round(close,3))
            assert len(j)>390 and np.isfinite(err[j]).all() and med<.125 and close>.86

        body=np.array(rec['body'])
        e=0
        v=body[e+1]-body[e]
        a,c=v/np.linalg.norm(v)
        u,d=((q[:,[0,2]]-body[e])@np.array([[a,-c],[c,a]])).T
        h=y-r['base']
        for l,j,depth in [(2.03,3.13,-.39),(5.62,6.76,-.35)]:
            m=(u>l)&(u<j)&(h>2.25)&(h<3.36)&(abs(d)<.71)
            delta=np.median(d[m])
            print(i,l,m.sum(),round(delta,3))
            assert m.sum()>=65 and abs(delta-depth)<.08 and np.median(q[m,3:])<65
        mast=(abs(u-5.28)<.13)&(abs(d+2.14)<.13)&(h>6.38)&(h<9.5)
        assert mast.sum()>=28 and abs(h[mast].max()-9.36)<.13
        land=sh.union_all([sh.Polygon(row['rings'][0]) for row in read(DATA/'rs-parcels.json') if row['id'] in rec['lots']])
        assert all(g.difference(land).area<.001 for g in [ground,p])
        assert sh.Polygon(rec['official']).intersection(ground).area/ground.area>.87

if __name__=='__main__':main()
