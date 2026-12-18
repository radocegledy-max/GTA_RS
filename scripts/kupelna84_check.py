"""Reproject the separate visual wing of 2771 onto registered SRF1 returns."""
import json,subprocess
from pathlib import Path
from house_evidence72 import np,sh,read,DATA,sources,roof_height
def main():
    report=subprocess.check_output(['node',str(Path(__file__).with_name('kupelna84_test.mjs')),'--report'],text=True)
    data=json.loads(report.splitlines()[-1])
    rear,front=[sh.Polygon(a) for a in data['rings']]
    assert abs(front.area-60.23538)<1e-4 and rear.intersection(front).area<1e-5
    raw={b['i']:b for b in read(DATA/'rs-buildings-3d.json')}
    for k in (3076,2004):
        assert front.distance(sh.Polygon(raw[k]['p']))>.25
    q=sources([dict(p=data['rings'][1])])[0]
    x,y,z,r,g,b=q.T
    ground=raw[2771]['yg']+.14
    model=np.asarray(data['roof'])
    inside=sh.contains_xy(front,x,z)
    roof=inside&(y>ground+3.89)
    err=abs(roof_height(q[roof],model)-y[roof])
    print('Front wing roof',len(err),'within 25 cm',sum(err<.25),'median error',np.median(err).round(3))
    assert sum(err<.25)>1600 and np.median(err)<.12
    a,c=np.asarray(data['rings'][1][:2])
    u=(c-a)/np.linalg.norm(c-a)
    X,Z=(q[:,[0,2]]-a).T
    depth=Z*u[0]-X*u[1]
    along=X*u[0]+Z*u[1]
    surface=(along>.075)&(along<5.96)&(abs(depth)<.17)&(y-ground>.75)&(y-ground<4.8)
    print('Front plane',sum(surface),'within 17 cm')
    assert sum(surface)>780
    for pane in data['panes']:
        p=np.asarray(pane)
        left,right=(p[:2,[0,2]]-a)@u
        seen=(along>left-.08)&(along<right+.08)&(y>p[:,1].min()-.085)&(y<p[:,1].max()+.085)
        near=seen&(abs(depth+.20)<.18)&(g<105)
        print('Inset window',sum(near))
        assert near.sum()>=(80 if p[:,1].mean()<ground+3 else 10)
    for cap in data['caps']:
        p=np.asarray(cap)
        on=sh.contains_xy(sh.Polygon(p[:,[0,2]]).buffer(.17),x,z)&(abs(y-p[0,1])<.26)
        print('Cap samples',on.sum())
        assert on.sum()>=6
if __name__=='__main__':main()
