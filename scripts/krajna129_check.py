"""Krajná 12. Verify the street wing, newly covered span, columns and measured eaves."""
from pathlib import Path
import json
import subprocess
from house_evidence72 import np,sh,sources,roof_height,read,DATA


def main():
    script=Path(__file__).with_name('krajna129_test.mjs')
    r,=json.loads(subprocess.check_output(['node',str(script),'--report']))
    rec,=read(Path('src/data/krajna129.json'))
    scene=read(DATA/'rs-city-map.json')
    p=sh.Polygon(r['p'])
    old=sh.Polygon(rec['old'])
    upper=sh.Polygon(rec['upper'])
    ground=sh.Polygon(r['ground'])
    assert ground.equals(old) and upper.area>62
    assert p.symmetric_difference(old.union(upper)).area<.001
    assert p.is_valid and not p.exterior.is_ccw
    assert p.symmetric_difference(sh.Polygon(scene['buildings'][1570]['p'])).area<.001
    for i,b in enumerate(scene['buildings']):
        if i!=1570 and len(b['p'])>2:
            assert p.intersection(sh.Polygon(b['p']).buffer(0)).area<.001
    lane=min(p.distance(sh.LineString(road['p'])) for road in scene['roads'] if len(road['p'])>=2)
    assert lane>4
    land=sh.union_all([sh.Polygon(t['rings'][0]) for t in read(DATA/'rs-parcels.json') if t['id'] in rec['lots']])
    assert p.difference(land).area<.001
    mesh=np.asarray(r['roof'])
    tris=[sh.Polygon(t[:,[0,2]]) for t in mesh]
    assert p.symmetric_difference(sh.union_all(tris)).area<.001
    assert abs(sum(t.area for t in tris)-p.area)<.001
    q=sources([r])[0]
    x,y,z=q[:,:3].T
    h=y-r['base']
    for pier in rec['posts']:
        ring=sh.Polygon(pier)
        assert ring.difference(upper).area<.001
        j=sh.contains_xy(ring.buffer(.13),x,z)&(h>.3)&(h<3.41)
        occupied=len(np.unique(np.floor(3*h[j])))
        print('post',j.sum(),occupied)
        assert j.sum()>30 and occupied>=8
    interior=sh.contains_xy(upper.buffer(-.44),x,z)&(h>3.15)&(h<3.73)
    print('soffit count and median height',interior.sum(),np.median(h[interior]))
    assert interior.sum()>400 and abs(np.median(h[interior])-3.43)<.18

    # A large part of each pitch is hidden. Compare upper envelopes
    # at the two exposed gables and the front dormer only. Vertical
    # wall points and underside returns are not roof observations.
    def check(polygon,edge,bands):
        body=np.array(polygon)
        v=body[(edge+1)%len(body)]-body[edge]
        L=np.linalg.norm(v)
        a,c=v/L
        u,d=((q[:,[0,2]]-body[edge])@np.array([[a,-c],[c,a]])).T
        ts=np.arange(.2,L-.1,.25)
        ts=ts[(ts>bands[0])&(ts<bands[1])]
        section=np.full_like(ts,np.nan)
        for k,t in enumerate(ts):
            m=(abs(u-t)<.14)&(abs(d)<.55)&(h>5.1)
            if np.any(m):section[k]=h[m].max()
        pts=np.zeros((len(ts),3))
        pts[:,[0,2]]=body[edge]+v*(ts[:,None]/L)
        predicted=roof_height(pts,mesh)-r['base']
        err=abs(section-predicted)
        print('elevation',edge,len(ts),np.isfinite(err).sum(),np.nanmedian(err),np.mean(err<.35))
        assert np.isfinite(err).mean()>.8 and np.nanmedian(err)<.28
    check(rec['upper'],1,(0,10))
    check(rec['body'],2,(0,10))
    check(rec['body'],1,(.5,4.35))


if __name__=='__main__':main()
