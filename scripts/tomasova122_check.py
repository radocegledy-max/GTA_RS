"""Check actual rendered roofs, ground outlines and facade survey points."""
from pathlib import Path
import json
import subprocess
from house_evidence72 import np,sh,sources,roof_height,read,DATA


def main():
    script=Path(__file__).with_name('tomasova122_test.mjs')
    models=json.loads(subprocess.check_output(['node',str(script),'--report']))
    scene=read(DATA/'rs-city-map.json')
    records={r['i']:r for r in read(DATA.parents[1]/'src/data/tomasova122.json')}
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
        assert ground.area-old.area>55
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
        ids=np.where(sh.contains_xy(p.buffer(-.17),x,z)&(y>r['base']+3.5))[0]
        ids=ids[np.argsort(-y[ids])]
        _,idx=np.unique(np.floor(q[ids][:,[0,2]]*4),axis=0,return_index=True)
        ids=ids[idx]
        added=~sh.contains_xy(old,x,z)
        err=np.abs(roof_height(q,mesh)-y)
        for label,j in [('total',ids),('added',ids[added[ids]])]:
            med=np.median(err[j])
            close=np.mean(err[j]<.30)
            print(i,'axis',round(lane,2),label,len(j),round(med,3),round(close,3))
            assert len(j)>800 and np.isfinite(err[j]).all() and med<.15 and close>.75

        body=np.array(rec['body'])
        e=0 if i==1425 else 3
        v=body[e+1]-body[e]
        a,c=v/np.linalg.norm(v)
        u,d=((q[:,[0,2]]-body[e])@np.array([[a,-c],[c,a]])).T
        h=y-r['base']
        # Each recess is checked against the wall, each projecting
        # balcony against the same global frame used by the renderer.
        cells={1425:[(2.04,3.35,1.77,2.77,-.24),(6.45,7.77,1.77,2.77,-.26)],
               1512:[(1.84,2.93,4.52,5.25,-.29),(5.65,6.53,4.51,5.24,-.26),
                     (3.87,5.13,6.88,7.52,-.15),(1.2,3.85,1.15,2.76,.79)]}
        for l,j,t,k,depth in cells[i]:
            m=(u>l)&(u<j)&(h>t)&(h<k)&(abs(d)<1.07)
            delta=np.median(d[m])
            print(i,'front',l,m.sum(),round(delta,3))
            assert m.sum()>=12 and abs(delta-depth)<.18


if __name__=='__main__':
    main()
