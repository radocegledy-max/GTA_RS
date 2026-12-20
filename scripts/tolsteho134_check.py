"""Check actual rendered roofs, ground outlines and facade survey points."""
from pathlib import Path
import json
import subprocess
from house_evidence72 import np,sh,sources,roof_height,read,DATA


def main():
    script=Path(__file__).with_name('tolsteho134_test.mjs')
    models=json.loads(subprocess.check_output(['node',str(script),'--report']))
    scene=read(DATA/'rs-city-map.json')
    records={r['i']:r for r in read(DATA.parents[1]/'src/data/tolsteho134.json')}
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
        assert ground.difference(old).area>9 and old.difference(ground).area<7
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
        ids=np.where(sh.contains_xy(p.buffer(-.17),x,z)&(y>r['base']+3.50))[0]
        ids=ids[np.argsort(-y[ids])]
        _,idx=np.unique(np.floor(q[ids][:,[0,2]]*4),axis=0,return_index=True)
        ids=ids[idx]
        added=~sh.contains_xy(old,x,z)
        err=np.abs(roof_height(q,mesh)-y)
        for label,j in [('total',ids),('added',ids[added[ids]])]:
            med=np.median(err[j])
            close=np.mean(err[j]<.30)
            print(i,'axis',round(lane,2),label,len(j),round(med,3),round(close,3))
            assert len(j)>610 and np.isfinite(err[j]).all() and med<.10 and close>.85

        body=np.array(rec['body'])
        h=y-r['base']
        for e in range(4):
            v=body[(e+1)%len(body)]-body[e]
            a,c=v/np.linalg.norm(v)
            u,d=((q[:,[0,2]]-body[e])@np.array([[a,-c],[c,a]])).T
            if e==0:
                for l,j in [(2.36,3.35),(6.37,7.53)]:
                    m=(u>l)&(u<j)&(h>2.16)&(h<3.01)&(abs(d)<.82)
                    assert m.sum()>=39 and abs(np.median(d[m])+.53)<.05 and np.median(q[m,3:])<66
                rise=h-5.786+.763211*d-.002332*u
                for l,j,lo,hi,rheight in [(1.55,5.17,-3.76,-2.83,.16),(6.13,10.22,-3.83,-2.84,.19),
                                         (2.04,2.95,-1.47,-.33,.07),(3.02,3.93,-1.47,-.33,.07),(7.02,7.85,-1.42,-.35,.09)]:
                    m=(u>l)&(u<j)&(d>lo)&(d<hi)&(h>5.88)&(q[:,5]>q[:,3])&(q[:,5]>127)
                    print(i,'roof light',l,m.sum(),round(np.median(rise[m]),3))
                    assert m.sum()>=15 and abs(np.median(rise[m])-rheight)<.08
                receiver=(abs(u-6.19)<.63)&(abs(d+3.81)<.47)&(abs(h-9.78)<.49)&(q[:,5]>168)&(q[:,3]>127)
                assert receiver.sum()>=20
                assert abs(np.median(h[receiver])-9.78)<.17
            if e==1:
                for k,level in [(2.9,.22),(3.4,.38),(3.65,.54),(3.9,.70),(4.65,1.02)]:
                    m=(u>=k)&(u<k+.31)&(d>.3)&(d<1.17)&(h<1.60)
                    assert m.sum()>=2 and abs(np.quantile(h[m],.8)-level)<.12
                column=sh.contains_xy(sh.Polygon(rec['post']).buffer(.05),x,z)&(h>.9)&(h<3.82)
                assert column.sum()>=35
            if e==2:
                m=(u>.34)&(u<1.10)&(abs(d)<.55)&(h>1.76)&(h<3.26)
                assert m.sum()>21 and abs(np.median(d[m])+.24)<.07
        land=sh.union_all([sh.Polygon(row['rings'][0]) for row in read(DATA/'rs-parcels.json') if row['id'] in rec['lots']])
        assert ground.difference(land).area<.001 and p.difference(land).area<1
        assert sh.Polygon(rec['official']).intersection(ground).area/ground.area>.86

if __name__=='__main__':main()
