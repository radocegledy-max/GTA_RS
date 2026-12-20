"""Reproject small roof fittings and 1414_8 soffit onto registered SRF1."""
import json,subprocess
from pathlib import Path
from house_evidence72 import np,sh,sources,roof_height
def main():
    report=subprocess.check_output(['node',str(Path(__file__).with_name('cloud_details94_test.mjs')),'--report'],text=True)
    data=json.loads(report.splitlines()[-1])
    points=sources([dict(p=d['p']) for d in data.values()])
    for (key,d),q in zip(data.items(),points):
        x,y,z,r,g,b=q.T
        roof=np.asarray(d['roof'])
        height=roof_height(q,roof)
        for stem,cap in zip(d['stems'],d['caps'],strict=True):
            bottom=np.asarray(stem)
            top=np.asarray(cap)
            surface=roof_height(bottom,roof)
            assert np.all((bottom[:,1]<surface)&(surface<top[:,1]-.07))
            near=sh.contains_xy(sh.Polygon(top[:,[0,2]]).buffer(.15),x,z)
            high=near&(y-height>.37)&(y<top[0,1]+.3)
            got=high&(abs(y-top[0,1])<.31)
            print(key,'above pitch',int(high.sum()),'cap',int(got.sum()))
            assert high.sum()>=8 and got.sum()>=4
        if d['mast']:
            a=np.asarray(d['mast']).reshape(-1,3)
            u,v=a[:,[0,2]].mean(0)
            n=((np.hypot(x-u,z-v)<.24)&(y>height+.27)&(y<a[:,1].max()+.19)).sum()
            print(key,'mast',n)
            assert n>=6
        if d['soffit']:
            panel=np.asarray(d['soffit'][0])
            on=sh.contains_xy(sh.Polygon(panel[:,[0,2]]).buffer(.04),x,z)
            red=on&(abs(y-panel[0,1])<.12)&(r>1.7*g)&(r>1.5*b)
            print(key,'red soffit',red.sum())
            assert red.sum()>=20
if __name__=='__main__':main()
