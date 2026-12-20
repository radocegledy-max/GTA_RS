"""Measure registered SRF1 against the active Okružná 41 roof, posts and stack."""
import json,subprocess
from pathlib import Path
from house_evidence72 import np,sh,sources,roof_height
def main():
    report=subprocess.check_output(['node',str(Path(__file__).with_name('okruzna92_test.mjs')),'--report'],text=True)
    d=json.loads(report.splitlines()[-1])
    q=sources([dict(p=d['plan'])])[0]
    x,y,z=q[:,:3].T
    P=sh.Polygon(d['plan'])
    core,*posts=[sh.Polygon(p) for p in d['rings']]
    roof=np.asarray(d['roof'])
    projection=sh.union_all([sh.Polygon(t[:,[0,2]]) for t in roof])
    assert core.difference(projection).area<.001
    assert all(not core.intersects(p) and projection.contains(p) for p in posts)
    base=d['ground']
    ang=np.deg2rad(31)
    u=(x+1072.7)*np.cos(ang)+(z-833.625)*np.sin(ang)
    v=(z-833.625)*np.cos(ang)-(x+1072.7)*np.sin(ang)
    path=(np.abs(u)<7.8)&(v>6.34)&(v<8.06)&(np.abs(y-base)<1.3)
    print('Path samples',path.sum(),'quartiles',np.percentile(y[path]-base,[25,50,75]).round(3))
    assert path.sum()>250 and abs(np.percentile(y[path]-base,25)-.61)<.12
    y0=y-.61
    yard=sh.contains_xy(P,x,z)&(y-base>2.93)
    contact=(abs(roof_height(q,roof)-y0)<.30)&yard
    print('Roof contacts',contact.sum(),'of',yard.sum(),'including walls in projection')
    assert contact.sum()>5500
    for a,b in [(-3.28,1.06),(3.58,8.08)]:
        zone=(u>a)&(u<b)&(v>0)&(v<3.42)
        support=sum(zone&contact&(y-base>6.47))
        print('Dormer',a,'upper contacts',support)
        assert support>300
    post_counts=[int(sum(sh.contains_xy(p.buffer(.25),x,z)&(y0>base+.5)&(y0<base+2.42))) for p in posts]
    print('Pier contacts',post_counts)
    assert min(post_counts)>=8
    cap=np.asarray(d['caps'][0])
    count=sum(sh.contains_xy(sh.Polygon(cap[:,[0,2]]).buffer(.15),x,z)&(abs(y0-cap[0,1])<.37))
    print('Stack cap contacts',count)
    assert count>5
if __name__=='__main__':main()
