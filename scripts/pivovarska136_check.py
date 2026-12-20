"""Check actual rendered roofs, ground outlines and facade survey points."""
from pathlib import Path
import json
import subprocess
from house_evidence72 import np,sh,sources,roof_height,read,DATA


def main():
    script=Path(__file__).with_name('pivovarska136_test.mjs')
    models=json.loads(subprocess.check_output(['node',str(script),'--report']))
    scene=read(DATA/'rs-city-map.json')
    records={r['i']:r for r in read(DATA.parents[1]/'src/data/pivovarska136.json')}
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
        assert ground.difference(old).area>33 and old.difference(ground).area<20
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
        ids=np.where(sh.contains_xy(p.buffer(-.17),x,z)&(y>r['base']+3.76))[0]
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
                # The higher duplicate dominates the upper envelope of
                # this portion. Keep its large disagreement visible.
                assert len(j)>440
            elif label=='same':
                print('previous roof',len(j),round(np.median(prior[j]),3),round(np.mean(prior[j]<.30),3))
                assert len(j)>840 and np.isfinite(prior[j]).all()
                assert med<np.median(prior[j])-.24 and close>np.mean(prior[j]<.30)+.37
            else:
                assert len(j)>1290 and med<.13 and close>.66
        # The right hip has two SRF1 returns at the same XZ positions,
        # about 1.45 m apart. The lower surface joins the street eave.
        # Report both strata instead of dropping unmatching cells.
        frame=np.array(rec['frame'])
        v=frame[1]-frame[0]
        a,c=v/np.linalg.norm(v)
        u,d=((q[:,[0,2]]-frame[0])@np.array([[a,-c],[c,a]])).T
        h=y-r['base']
        hip=sh.contains_xy(p.buffer(-.17),x,z)&(u>3)&(h>3.76)
        delta=y-roof_height(q,mesh)
        low=hip&(abs(delta)<.22)
        high=hip&(delta>.68)&(delta<1.78)
        unique=lambda mask:set(map(tuple,np.round(q[mask][:,[0,2]],3)))
        both=unique(low)&unique(high)
        print('right hip',low.sum(),'low,',high.sum(),'high,',len(both),'same XZ')
        assert low.sum()>920 and high.sum()>490 and len(both)>250
        for l,j,depth in [(-6.02,-5.15,.15),(-1.07,-.15,.22),(3.01,3.8,.17)]:
            data=(u>l)&(u<j)&(d>4.1)&(d<4.96)&(h>2.37)&(h<3.51)
            assert data.sum()>22 and np.median(q[data,3:])<89
            assert abs(np.median(4.62-.0187*u[data]-d[data])-depth)<.035
        for post in rec['posts']:
            support=sh.contains_xy(sh.Polygon(post).buffer(.07),x,z)&(h>.44)&(h<2.1)
            assert support.sum()>=8
        canopy=sh.Polygon(np.array(rec['awning'])[:,[0,2]])
        cover=sh.contains_xy(canopy.buffer(-.08),x,z)&(h>2.26)&(h<3.86)
        med=np.median(abs(h[cover]+.206*u[cover]-.0147*d[cover]-4.8505))
        print('lean-to',cover.sum(),round(med,3))
        assert cover.sum()>1200 and med<.075
        for other in sites.query(canopy):
            if other!=i:
                assert canopy.intersection(plans[other]).area<.001,(i,other)
        lane=min(canopy.distance(sh.LineString(road['p'])) for road in scene['roads'] if len(road['p'])>=2)
        assert lane>5
        parcels={row['id']:sh.Polygon(row['rings'][0],row['rings'][1:]) for row in read(DATA/'rs-parcels.json') if row['id'] in ['852422_2716/2.C','852422_2716/3.C']}
        land=parcels[rec['lots'][0]]
        # Although the measured outline extends over the edge of the
        # adjacent yard, the BU reference is only on C 2716/2.
        assert 11<ground.difference(land).area<11.2
        outer=parcels['852422_2716/3.C']
        assert canopy.difference(outer).area<.001
        assert p.difference(land.union(outer)).area<.001
        assert sh.Polygon(rec['official']).intersection(ground).area/ground.area>.88

if __name__=='__main__':main()
