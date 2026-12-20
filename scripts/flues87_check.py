"""Reproject the measured raised fixtures of 1484 and 4831."""
import argparse,json,subprocess
from pathlib import Path
from house_evidence72 import np,sh,read,DATA,sources

def count(q,plates):
    x,y,z=q[:,:3].T
    return [int(np.sum(sh.contains_xy(sh.Polygon(p[:,[0,2]]).buffer(.135),x,z)&(abs(y-p[0,1])<.29)))for p in plates]

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--units',type=Path)
    units=parser.parse_args().units
    result=subprocess.check_output(['node',str(Path(__file__).with_name('flues87_test.mjs')),'--report'],text=True)
    data=json.loads(result.splitlines()[-1])
    raw={b['i']:b for b in read(DATA/'rs-buildings-3d.json')}
    for i,k in [(1484,48),(4831,31)]:
        plates=np.asarray(data[str(i)])
        q=sources([dict(p=raw[i]['p'])])[0]
        n=count(q,plates)
        print(i,'SRF1',n)
        assert min(n)>=(12 if i==1484 else 3)
        if units:
            run=units/str(k)
            assert (run/'done').exists()
            parts=[]
            coords={(int((x-.428)//80),int((z-.236)//80)) for x,_,z in plates.reshape(-1,3)}
            for a,b in sorted(coords):
                with np.load(run/f't_{a}_{b}.npz') as f:parts.append(f['p'])
            m=count(np.vstack(parts),plates)
            print(i,'run',k,m)
            assert min(m)>=(20 if i==1484 else 25)
if __name__=='__main__':main()
