"""Check actual rendered roofs, ground outlines and facade survey points."""
from pathlib import Path
import json
import subprocess
from house_evidence72 import np,sh,sources,roof_height,read,DATA


def main():
    script=Path(__file__).with_name('putru132_test.mjs')
    models=json.loads(subprocess.check_output(['node',str(script),'--report']))
    scene=read(DATA/'rs-city-map.json')
    records={r['i']:r for r in read(DATA.parents[1]/'src/data/putru132.json')}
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
        assert ground.difference(old).area>75 and old.difference(ground).area<4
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
        ids=np.where(sh.contains_xy(p.buffer(-.17),x,z)&(y>r['base']+4.06))[0]
        ids=ids[np.argsort(-y[ids])]
        _,idx=np.unique(np.floor(q[ids][:,[0,2]]*4),axis=0,return_index=True)
        ids=ids[idx]
        added=~sh.contains_xy(old,x,z)
        err=np.abs(roof_height(q,mesh)-y)
        for label,j in [('total',ids),('added',ids[added[ids]])]:
            med=np.median(err[j])
            close=np.mean(err[j]<.30)
            print(i,'axis',round(lane,2),label,len(j),round(med,3),round(close,3))
            assert len(j)>740 and np.isfinite(err[j]).all() and med<.10 and close>.94

        body=np.array(rec['body'])
        h=y-r['base']
        for e,cells in [
            (0,[(2,2.7,.23),(6.45,6.99,.25)]),
            (1,[(.75,1.19,.13)]),
            (2,[(1.69,2.4,.26),(6.17,7.44,.33),(11.77,12.67,.30)])]:
            v=body[e+1]-body[e]
            a,c=v/np.linalg.norm(v)
            u,d=((q[:,[0,2]]-body[e])@np.array([[a,-c],[c,a]])).T
            for l,j,depth in cells:
                m=(u>l)&(u<j)&(h>1.91)&(h<3.12)&(abs(d)<.62)
                delta=np.median(d[m])
                print(i,e,l,m.sum(),round(delta,3))
                assert m.sum()>=26 and abs(delta+depth)<.054 and np.median(q[m,3:])<118
            if e==2:
                for k,depth,cap,low in [(2.85,5.73,8.84,7.84),(13,4.19,7.4,6.3)]:
                    mast=(abs(u-k)<.49)&(abs(d+depth)<.42)&(h>low)
                    assert mast.sum()>=16 and abs(np.quantile(h[mast],.96)-cap)<.09
                peak=(abs(u-.99)<.37)&(abs(d+2.01)<.41)&(h>7.81)
                assert peak.sum()>=8 and abs(np.quantile(h[peak],.90)-8.40)<.3
        land=sh.union_all([sh.Polygon(row['rings'][0]) for row in read(DATA/'rs-parcels.json') if row['id'] in rec['lots']])
        assert ground.difference(land).area<.001 and p.difference(land).area<1
        assert sh.Polygon(rec['official']).intersection(ground).area/ground.area>.91

if __name__=='__main__':main()
