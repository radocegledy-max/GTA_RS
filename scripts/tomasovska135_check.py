"""Check actual rendered roofs, ground outlines and facade survey points."""
from pathlib import Path
import json
import subprocess
from house_evidence72 import np,sh,sources,roof_height,read,DATA


def main():
    script=Path(__file__).with_name('tomasovska135_test.mjs')
    models=json.loads(subprocess.check_output(['node',str(script),'--report']))
    scene=read(DATA/'rs-city-map.json')
    records={r['i']:r for r in read(DATA.parents[1]/'src/data/tomasovska135.json')}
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
        assert ground.difference(old).area>36 and old.difference(ground).area<13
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
        ids=np.where(sh.contains_xy(p.buffer(-.17),x,z)&(y>r['base']+3.39))[0]
        ids=ids[np.argsort(-y[ids])]
        _,idx=np.unique(np.floor(q[ids][:,[0,2]]*4),axis=0,return_index=True)
        ids=ids[idx]
        added=~sh.contains_xy(old,x,z)
        err=np.abs(roof_height(q,mesh)-y)

        prior=np.abs(roof_height(q,np.asarray(r['before']))-y)
        for label,j in [('total',ids),('added',ids[added[ids]]),('same',ids[~added[ids]])]:
            med=np.median(err[j])
            close=np.mean(err[j]<.30)
            print(i,'axis',round(lane,2),label,len(j),round(med,3),round(close,3))
            assert np.isfinite(err[j]).all()
            if label=='added':
                assert len(j)>480 and med<.24 and close>.58
            elif label=='same':
                print('previous roof',len(j),round(np.median(prior[j]),3),round(np.mean(prior[j]<.30),3))
                assert len(j)>940 and np.isfinite(prior[j]).all()
                assert med<np.median(prior[j])-.07 and close>np.mean(prior[j]<.30)+.15
            else:
                assert len(j)>1430 and med<.18 and close>.70
        body=np.array(rec['body'])
        h=y-r['base']
        v=body[2]-body[1]
        a,c=v/np.linalg.norm(v)
        u,d=((q[:,[0,2]]-body[1])@np.array([[a,-c],[c,a]])).T
        for j in range(9):
            level=1.39-.16*j
            step=(u>.82)&(u<1.72)&(abs(d-.62-(j+.5)*2.40/9)<.1334)&(h>.04)&(h<1.6)
            assert step.any() and np.min(abs(h[step]-level))<.055
        gate=(u>.70)&(u<1.71)&(abs(d)<.34)&(h>1.82)&(h<3.41)
        assert gate.sum()>=23 and abs(np.median(d[gate])+.16)<.06
        for post in rec['posts']:
            support=sh.contains_xy(sh.Polygon(post).buffer(.07),x,z)&(h>1)&(h<3.82)
            assert support.sum()>=14
        stack=(u>5.6)&(u<8.5)&(h>10.38)&(abs(d+.32)<.97)
        assert stack.sum()>=35 and abs(np.quantile(h[stack],.96)-11.47)<.08
        land=sh.union_all([sh.Polygon(row['rings'][0]) for row in read(DATA/'rs-parcels.json') if row['id'] in rec['lots']])
        assert ground.difference(land).area<.001 and p.difference(land).area<14
        assert sh.Polygon(rec['official']).intersection(ground).area/ground.area>.95

if __name__=='__main__':main()
