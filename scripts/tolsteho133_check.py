"""Check actual rendered roofs, ground outlines and facade survey points."""
from pathlib import Path
import json
import subprocess
from house_evidence72 import np,sh,sources,roof_height,read,DATA


def main():
    script=Path(__file__).with_name('tolsteho133_test.mjs')
    models=json.loads(subprocess.check_output(['node',str(script),'--report']))
    scene=read(DATA/'rs-city-map.json')
    records={r['i']:r for r in read(DATA.parents[1]/'src/data/tolsteho133.json')}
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
        assert ground.difference(old).area>87 and old.difference(ground).area<2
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
        ids=np.where(sh.contains_xy(p.buffer(-.17),x,z)&(y>r['base']+3.41))[0]
        ids=ids[np.argsort(-y[ids])]
        _,idx=np.unique(np.floor(q[ids][:,[0,2]]*4),axis=0,return_index=True)
        ids=ids[idx]
        added=~sh.contains_xy(old,x,z)
        err=np.abs(roof_height(q,mesh)-y)
        for label,j in [('total',ids),('added',ids[added[ids]])]:
            med=np.median(err[j])
            close=np.mean(err[j]<.30)
            print(i,'axis',round(lane,2),label,len(j),round(med,3),round(close,3))
            assert len(j)>1100 and np.isfinite(err[j]).all() and med<.10 and close>(.87 if label=='added' else .90)

        body=np.array(rec['body'])
        h=y-r['base']
        for e,cells in [
            (0,[(1.17,2.10,.12),(2.76,3.54,.11),(5.91,6.53,.13),(7.57,8.2,.19),(9.82,10.9,.20)]),
            (1,[(.75,2.65,.16),(4.5,6.16,1.04,5.55,6.88)]),
            (7,[(.98,3.12,.32,1.13,2.48)]),
            (9,[(3.86,4.52,.21,4.95,5.64),(7.36,8.27,.15,3.17,3.94),(7.39,8.6,.15,4.72,5.84)])]:
            v=body[(e+1)%len(body)]-body[e]
            a,c=v/np.linalg.norm(v)
            u,d=((q[:,[0,2]]-body[e])@np.array([[a,-c],[c,a]])).T
            for l,j,depth,*limits in cells:
                low,high=limits or (2.26,3.38)
                m=(u>l)&(u<j)&(h>low)&(h<high)&(abs(d)<max(.54,depth+.26))
                delta=np.median(d[m])
                print(i,e,l,m.sum(),round(delta,3))
                assert m.sum()>=15 and abs(delta+depth)<.062
            if e==9:
                for k,depth,cap,low in [(10.56,5.7,11.05,9.3),(10.47,2.21,8.72,7.77),(5.14,2.77,8.5,7.71)]:
                    mast=(abs(u-k)<.53)&(abs(d+depth)<.54)&(h>low)
                    assert mast.sum()>=30 and abs(np.quantile(h[mast],.96)-cap)<.17
        lots=read(DATA/'rs-parcels.json')
        land=sh.union_all([sh.Polygon(row['rings'][0]) for row in lots if row['id'] in rec['lots']])
        crossed=sh.union_all([sh.Polygon(row['rings'][0]) for row in lots if row['id'] in rec['intersects']])
        assert rec['lots']==['852422_440.C'] and rec['intersects']==['852422_439.C']
        assert 37<ground.difference(land).area<38
        assert ground.difference(land.union(crossed)).area<.001 and p.difference(land.union(crossed)).area<2
        assert sh.Polygon(rec['official']).intersection(ground).area/ground.area>.93

if __name__=='__main__':main()
