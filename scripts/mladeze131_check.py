"""Check actual rendered roofs, ground outlines and facade survey points."""
from pathlib import Path
import json
import subprocess
from house_evidence72 import np,sh,sources,roof_height,read,DATA


def main():
    script=Path(__file__).with_name('mladeze131_test.mjs')
    models=json.loads(subprocess.check_output(['node',str(script),'--report']))
    scene=read(DATA/'rs-city-map.json')
    records={r['i']:r for r in read(DATA.parents[1]/'src/data/mladeze131.json')}
    plans=[sh.Polygon(b['p']).buffer(0) if len(b['p'])>2 else None for b in scene['buildings']]
    sites=sh.STRtree(plans)
    for r,q in zip(models,sources(models),strict=True):
        i=r['id']
        rec=records[i]
        p=sh.Polygon(r['p'])
        old=sh.Polygon(rec['old'] or [])
        ground=sh.Polygon(r['ground'])
        assert p.is_valid and not p.exterior.is_ccw
        assert ground.is_valid and not ground.exterior.is_ccw
        if i==2724:assert ground.difference(old).area>55 and old.difference(ground).area<1
        assert ground.difference(p).area<.001
        assert p.symmetric_difference(plans[i]).area<.001
        for other in sites.query(p):
            if other!=i:
                assert p.intersection(plans[other]).area<.001,(i,other)
        lane=min(ground.distance(sh.LineString(road['p'])) for road in scene['roads'] if len(road['p'])>=2)
        assert lane>3.9
        mesh=np.asarray(r['roof'])
        tris=[sh.Polygon(t[:,[0,2]]) for t in mesh]
        assert p.symmetric_difference(sh.union_all(tris)).area<.001
        assert abs(sum(t.area for t in tris)-p.area)<.001
        x,y,z=q[:,:3].T
        # The upper envelope uses fixed 25 cm city-grid cells. Retain
        # wires and stacks in the error distribution.
        lo={2724:4.22,2732:2.32,6576:2.51,6577:1.55}[i]
        ids=np.where(sh.contains_xy(p.buffer(-.17),x,z)&(y>r['base']+lo))[0]
        ids=ids[np.argsort(-y[ids])]
        _,idx=np.unique(np.floor(q[ids][:,[0,2]]*4),axis=0,return_index=True)
        ids=ids[idx]
        added=~sh.contains_xy(old,x,z)
        err=np.abs(roof_height(q,mesh)-y)
        groups=[('total',ids)]
        if i==2724:groups.append(('added',ids[added[ids]]))
        for label,j in groups:
            med=np.median(err[j])
            close=np.mean(err[j]<.30)
            print(i,'axis',round(lane,2),label,len(j),round(med,3),round(close,3))
            n,f={2724:(760,.93),2732:(590,.93),6576:(740,.84),6577:(35,.80)}[i]
            assert len(j)>n and np.isfinite(err[j]).all() and med<.10 and close>f
        body=np.array(rec['body'])
        h=y-r['base']
        def wall(e):
            v=body[(e+1)%len(body)]-body[e]
            a,c=v/np.linalg.norm(v)
            return ((q[:,[0,2]]-body[e])@np.array([[a,-c],[c,a]])).T
        if i==2724:
            u,d=wall(0)
            for l,j,lo,hi,depth in [(1.74,2.95,1.74,2.95,.29),(6.45,7.55,1.76,3.00,.29),(3.10,6.14,4.93,5.82,1.23)]:
                t=(u>l)&(u<j)&(h>lo)&(h<hi)&(abs(d)<1.50)
                delta=np.median(d[t])
                print('front',l,t.sum(),round(delta,3))
                assert t.sum()>54 and abs(delta+depth)<.10
            u,d=wall(5)
            chimney=(u>.05)&(u<.91)&(d>-5.91)&(d<-4.42)&(h>8.95)
            assert chimney.sum()>=31 and abs(np.quantile(h[chimney],.95)-9.43)<.10
        if i==6576:
            u,d=wall(0)
            for l,j in [(.42,2.52),(3.05,5.19)]:
                t=(u>l)&(u<j)&(abs(d)<.53)&(h>.52)&(h<2.32)
                print('gate',l,t.sum(),round(np.median(d[t]),3),np.median(q[t,3:6]))
                assert t.sum()>84 and abs(np.median(d[t])+.21)<.09 and np.median(q[t,3:6])>155
        if i==6577:
            # Foliage and the higher neighbouring roof obscure most
            # of the plane. Verify the street-facing wall separately.
            u,d=wall(1)
            t=(u>0)&(u<3.31)&(abs(d)<.18)&(h>.84)&(h<1.78)
            assert t.sum()>80 and np.ptp(u[t])>3 and np.median(q[t,3:6])<90
        land=sh.union_all([sh.Polygon(row['rings'][0]) for row in read(DATA/'rs-parcels.json') if row['id'] in rec['lots']])
        assert ground.difference(land).area<.001
        assert sh.Polygon(rec['official']).intersection(ground).area/ground.area>.69

if __name__=='__main__':main()
