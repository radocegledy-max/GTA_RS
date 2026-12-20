"""Reproject Tržná 4 against both the existing wing and the surveyed addition."""
import json,subprocess
from pathlib import Path
from house_evidence72 import np,sh,read,DATA,sources,roof_height
def main():
    report=subprocess.check_output(['node',str(Path(__file__).with_name('trzna85_test.mjs')),'--report'],text=True)
    data=json.loads(report.splitlines()[-1])
    rear,front=[sh.Polygon(a) for a in data['rings']]
    assert 14.4<front.area<14.7 and rear.intersection(front).area<1e-5
    raw={b['i']:b for b in read(DATA/'rs-buildings-3d.json')}
    q=sources([dict(p=data['rings'][0])])[0]
    x,y,z,r,g,b=q.T
    ground=raw[2793]['yg']+.14
    model=np.asarray(data['roof'])
    geo=sh.union_all([sh.Polygon(t[:,[0,2]])for t in model])
    assert geo.symmetric_difference(sh.union_all([rear,front])).area<.0002
    for ring,min_count in [(rear,2180),(front,490)]:
        roof=sh.contains_xy(ring,x,z)&(y>ground+4.27)
        err=abs(roof_height(q[roof],model)-y[roof])
        print('Roof',len(err),'within 28 cm',sum(err<.28),'median error',np.median(err).round(3))
        assert sum(err<.28)>=min_count
    a,c=np.asarray(data['rings'][1][:2])
    u=(c-a)/np.linalg.norm(c-a)
    X,Z=(q[:,[0,2]]-a).T
    depth=Z*u[0]-X*u[1]
    along=X*u[0]+Z*u[1]
    surface=(along>.075)&(along<4.2)&(abs(depth)<.17)&(y-ground>1)&(y-ground<4.1)
    print('Side plane',sum(surface),'within 17 cm')
    assert sum(surface)>220
    for cap in data['caps']:
        p=np.asarray(cap)
        on=sh.contains_xy(sh.Polygon(p[:,[0,2]]).buffer(.17),x,z)&(abs(y-p[0,1])<.26)
        print('Cap samples',on.sum())
        assert on.sum()>=5
if __name__=='__main__':main()
