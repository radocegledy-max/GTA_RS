"""Check actual rendered roofs, ground outlines and facade survey points."""
from pathlib import Path
import json
import subprocess
from house_evidence72 import np,sh,sources,roof_height,read,DATA


def main():
    script=Path(__file__).with_name('trzna125_test.mjs')
    models=json.loads(subprocess.check_output(['node',str(script),'--report']))
    scene=read(DATA/'rs-city-map.json')
    records={r['i']:r for r in read(DATA.parents[1]/'src/data/trzna125.json')}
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
        if i==2727:
            assert ground.area-old.area>125
        assert sh.Polygon(rec['body']).difference(p.buffer(1e-5)).area<.001
        # The lowest step extends just over a quarter of a metre from the porch.
        assert ground.difference(p.buffer(.3)).area<.001
        for other in records.values():
            if other['i']!=i:
                assert ground.intersection(sh.Polygon(other['ground'])).area<.001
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
        ids=np.where(sh.contains_xy(p.buffer(-.15),x,z)&(y>r['base']+3.32))[0]
        ids=ids[np.argsort(-y[ids])]
        _,idx=np.unique(np.floor(q[ids][:,[0,2]]*4),axis=0,return_index=True)
        ids=ids[idx]
        added=~sh.contains_xy(old,x,z)
        err=np.abs(roof_height(q,mesh)-y)
        groups=[('total',ids)]
        if i==2727:
            groups.append(('added',ids[added[ids]]))
        for label,j in groups:
            med=np.median(err[j])
            close=np.mean(err[j]<.30)
            print(i,'axis',round(lane,2),label,len(j),round(med,3),round(close,3))
            assert len(j)>(1400 if i==2727 else 22) and np.isfinite(err[j]).all() and med<.14 and close>.76

        body=np.array(rec['body'])
        if i==2721:
            continue
        spans=[(2,1.10,4.84,.77,2.32,-.35),(7,1.37,1.97,2.19,3.11,-.34)]
        for e,l,j,t,k,depth in spans:
            v=body[e+1]-body[e]
            a,c=v/np.linalg.norm(v)
            u,d=((q[:,[0,2]]-body[e])@np.array([[a,-c],[c,a]])).T
            h=y-r['base']
            m=(u>l)&(u<j)&(h>t)&(h<k)&(abs(d)<1.07)
            delta=np.median(d[m])
            print(i,'front',l,m.sum(),round(delta,3))
            assert m.sum()>=12 and abs(delta-depth)<.18

    # Both segments use the same roof planes on the internal partition.
    a,b=models
    assert a['base']==b['base']
    p=np.asarray(a['p'])
    for i in [3,4]:
        points=np.linspace(p[i],p[i+1],50)
        samples=np.c_[points[:,0],np.zeros(len(points)),points[:,1]]
        left,right=[roof_height(samples,np.asarray(r['roof'])) for r in models]
        assert np.isfinite(left).all() and np.isfinite(right).all()
        assert np.max(abs(left-right))<.001


if __name__=='__main__':
    main()
