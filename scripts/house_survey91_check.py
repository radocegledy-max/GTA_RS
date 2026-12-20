"""Reproject the current Fučíkova 20 and K. Mikszátha 77 meshes onto registered SRF1."""
import json,subprocess
from pathlib import Path
from house_evidence72 import np,sh,sources,roof_height
def main():
    result=subprocess.check_output(['node',str(Path(__file__).with_name('house_survey91_test.mjs')),'--report'],text=True)
    data=json.loads(result.splitlines()[-1])
    points=sources([dict(p=d['rings'][0]) for d in data.values()])
    for (key,d),q in zip(data.items(),points):
        i=int(key)
        poly=sh.Polygon(d['rings'][0])
        roof=np.asarray(d['roof'])
        slices=[sh.Polygon(t[:,[0,2]]) for t in roof]
        assert sh.union_all(slices).symmetric_difference(poly).area<.001
        assert abs(sum(t.area for t in slices)-poly.area)<.001
        x,y,z=q[:,:3].T
        model=roof_height(q,roof)
        near=np.abs(model-y)<.30
        high=sh.contains_xy(poly,x,z)&(y>d['ground']+(5.72 if i==2901 else 4.53))
        caps=[]
        for cap in d['caps']:
            p=np.asarray(cap)
            on=sh.contains_xy(sh.Polygon(p[:,[0,2]]).buffer(.15),x,z)&(abs(y-p[0,1])<.37)
            caps.append(int(on.sum()))
        print(i, 'roof contacts',int((near&high).sum()),'of',int(high.sum()),'cap contacts',caps)
        assert min(caps)>=4
        assert (near&high).sum()>(3000 if i==2901 else 7100)
        if i==2901:
            mast=np.asarray(d['arms']).reshape(-1,3)
            u,v=mast[:,[0,2]].mean(0)
            n=((np.hypot(x-u,z-v)<.22)&(y>model+.25)&(y<mast[:,1].max()+.16)).sum()
            print(i,'mast contacts',n)
            assert n>=24
if __name__=='__main__':main()
