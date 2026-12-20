"""Check actual rendered roofs, ground outlines and facade survey points."""
from pathlib import Path
import json
import subprocess
from house_evidence72 import np,sh,sources,roof_height,read,DATA


def main():
    script=Path(__file__).with_name('gorkeho127_test.mjs')
    models=json.loads(subprocess.check_output(['node',str(script),'--report']))
    scene=read(DATA/'rs-city-map.json')
    records={r['i']:r for r in read(DATA.parents[1]/'src/data/gorkeho127.json')}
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
        assert ground.area-old.area>40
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
            assert len(j)>700 and np.isfinite(err[j]).all() and med<.105 and close>.88

        body=np.array(rec['body'])
        e=0
        v=body[e+1]-body[e]
        a,c=v/np.linalg.norm(v)
        u,d=((q[:,[0,2]]-body[e])@np.array([[a,-c],[c,a]])).T
        h=y-r['base']
        for l,j,depth in [(.9,2.56,-.30),(5.7,7.36,-.32),(10.38,11.98,-.31)]:
            m=(u>l)&(u<j)&(h>2.25)&(h<3.12)&(abs(d)<.62)
            delta=np.median(d[m])
            print(i,l,m.sum(),round(delta,3))
            assert m.sum()>=45 and abs(delta-depth)<.09 and np.median(q[m,3:])<65
        stack=(u>3.25)&(u<4.8)&(d>-6.07)&(d<-5.4)&(h>9.11)
        assert stack.sum()>=22 and abs(h[stack].max()-9.48)<.1
        fence=sh.Polygon(rec['fence'])
        land=sh.union_all([sh.Polygon(row['rings'][0]) for row in read(DATA/'rs-parcels.json') if row['id'] in rec['lots']])
        assert all(g.difference(land).area<.001 for g in [ground,p,fence])
        assert fence.distance(p)>3
        assert min(fence.distance(sh.LineString(road['p'])) for road in scene['roads'] if len(road['p'])>=2)>6
        m=sh.contains_xy(fence.buffer(.16),x,z)&(h>1.8)&(h<2.6)
        assert m.sum()>200 and 2.2<np.median(h[m])+.18<2.46

if __name__=='__main__':main()
