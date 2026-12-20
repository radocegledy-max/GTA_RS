"""Check actual rendered roofs, ground outlines and facade survey points."""
from pathlib import Path
import json
import subprocess
from house_evidence72 import np,sh,sources,roof_height,read,DATA


def main():
    script=Path(__file__).with_name('okruzna123_test.mjs')
    models=json.loads(subprocess.check_output(['node',str(script),'--report']))
    scene=read(DATA/'rs-city-map.json')
    records={r['i']:r for r in read(DATA.parents[1]/'src/data/okruzna123.json')}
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
        assert ground.area-old.area>25
        assert ground.intersection(old).area>old.area*.9
        for other in records.values():
            if other['i']!=i:
                assert ground.intersection(sh.Polygon(other['ground'])).area<.001
        assert p.symmetric_difference(plans[i]).area<.001
        for other in sites.query(p):
            if other!=i:
                assert p.intersection(plans[other]).area<.001,(i,other)
        lane=min(ground.distance(sh.LineString(road['p'])) for road in scene['roads'] if len(road['p'])>=2)
        assert lane>10
        mesh=np.asarray(r['roof'])
        tris=[sh.Polygon(t[:,[0,2]]) for t in mesh]
        assert p.symmetric_difference(sh.union_all(tris)).area<.001
        assert abs(sum(t.area for t in tris)-p.area)<.001
        x,y,z=q[:,:3].T
        # The upper envelope uses fixed 25 cm city-grid cells. Retain
        # wires and stacks in the error distribution.
        ids=np.where(sh.contains_xy(p.buffer(-.17),x,z)&(y>r['base']+4.0))[0]
        ids=ids[np.argsort(-y[ids])]
        _,idx=np.unique(np.floor(q[ids][:,[0,2]]*4),axis=0,return_index=True)
        ids=ids[idx]
        added=~sh.contains_xy(old,x,z)
        err=np.abs(roof_height(q,mesh)-y)
        for label,j in [('total',ids),('added',ids[added[ids]])]:
            med=np.median(err[j])
            close=np.mean(err[j]<.30)
            print(i,'axis',round(lane,2),label,len(j),round(med,3),round(close,3))
            assert len(j)>450 and np.isfinite(err[j]).all() and med<.15 and close>.85

        body=np.array(rec['body'])
        spans={
            1710:[(4,1.14,3.04,2.1,3.18,-.3),(4,1.16,3.09,5.08,6.20,-.29),
                  (2,1.91,3.88,5.41,6.21,-.17),(2,2.94,3.80,1.6,3.08,-.12),
                  (2,2.33,4.08,3.72,4.95,1.85)],
            1711:[(2,1.69,2.65,.63,1.91,-.34),(2,.72,2.63,3.95,4.67,-.31),
                  (2,4.39,6.13,3.88,4.64,-.35),(2,.6,6.6,2.63,3.53,1.24)]}
        for e,l,j,t,k,depth in spans[i]:
            v=body[e+1]-body[e]
            a,c=v/np.linalg.norm(v)
            u,d=((q[:,[0,2]]-body[e])@np.array([[a,-c],[c,a]])).T
            h=y-r['base']
            m=(u>l)&(u<j)&(h>t)&(h<k)&(abs(d)<2.28)
            delta=np.median(d[m])
            print(i,'front',l,m.sum(),round(delta,3))
            assert m.sum()>=12 and abs(delta-depth)<.22


if __name__=='__main__':
    main()
