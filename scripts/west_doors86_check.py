"""Reproject the openings and parapets of 5759 and 5718 against registered SRF1."""
import json,subprocess
from pathlib import Path
from house_evidence72 import np,sh,read,DATA,sources
def main():
    report=subprocess.check_output(['node',str(Path(__file__).with_name('west_doors86_test.mjs')),'--report'],text=True)
    data=json.loads(report.splitlines()[-1])
    raw={b['i']:b for b in read(DATA/'rs-buildings-3d.json')}
    for i in [5759,5718]:
        d=data[str(i)]
        front=sh.Polygon(d['rings'][0])
        if i==5718:assert front.intersection(sh.Polygon(d['rings'][1])).area<1e-6
        else:
            assert all(front.intersection(sh.Polygon(b['p']).buffer(0)).area<1e-5 for k,b in raw.items()
                       if k!=5759 and abs(b['p'][0][0]+656)<65 and abs(b['p'][0][1]-404)<65)
        q=sources([dict(p=raw[i]['p'])])[0]
        x,y,z,r,g,b=q.T
        a,c=np.asarray(d['rings'][0][:2])
        U=(c-a)/np.linalg.norm(c-a)
        X,Z=(q[:,[0,2]]-a).T
        depth=Z*U[0]-X*U[1]
        along=X*U[0]+Z*U[1]
        on=(along>.01)&(along<np.linalg.norm(c-a)-.01)&(abs(depth)<.21)
        upper=np.asarray(d['roof'])[0,0,1]
        hits=on&(abs(y-upper)<.18)
        print(i,'top edge',sum(hits))
        assert sum(hits)>25
        colour=(r>1.65*g)&(g<95)&(r>105) if i==5759 else (r<145)&(b>r+15)
        for door in np.asarray(d['door']).reshape(-1,4,3):
            limits=(door[:,[0,2]]-a)@U
            m=on&(y>door[:,1].min()+.15)&(y<min(door[:,1].max(),upper-1.28))&(along>limits.min()+.04)&(along<limits.max()-.04)
            print(i,'door colour',sum(m&colour),'of',sum(m))
            assert sum(m&colour)>=30 and np.mean(colour[m])>.82
if __name__=='__main__':main()
