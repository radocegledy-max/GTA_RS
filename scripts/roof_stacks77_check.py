"""Reproject three flue sections over a hip, optionally for each raw run."""
import argparse,json,subprocess
from pathlib import Path
from house_evidence72 import np,read,DATA,sources

def verify(q,centres,shift=None):
    x,y,z=q.T
    tops=[]
    for j,(u,v,w) in enumerate(centres):
        radius=.50 if j<3 else .25
        sel=(np.hypot(x-u,z-w)<radius)&(y>8.5)
        assert sel.any()
        tops.append(y[sel].max())
        if shift is None:
            contact=(abs(y[sel]-(9.99 if j<3 else 10.65))<.32).sum()
            assert contact>=(6 if j<3 else 1),(j,contact)
    print('Observed sections',np.round(tops,2))
    if shift is not None:
        assert max(abs(h-9.99-shift) for h in tops[1:3])<.24
        # The first plate carries both narrow outlets.
        assert abs(tops[0]-max(tops[3:]))<.24
        assert abs(max(tops[3:])-10.65-shift)<.24

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--units',type=Path)
    units=parser.parse_args().units
    report=subprocess.check_output(['node',str(Path(__file__).with_name('roof_stacks77_test.mjs')),'--report'],text=True)
    centres=np.asarray(json.loads(report.splitlines()[-1]))
    row=next(r for r in read(DATA/'rs-city-audit.json')['buildings'] if r['id']==30)
    q=sources([row])[0][:,:3].copy()
    q[:,1]-=row['baseY']
    verify(q,centres)
    if units:
        for i,shift in [(37,0),(42,-.22),(41,1.10)]:
            run=units/str(i)
            assert (run/'done').exists()
            with np.load(run/'t_-11_16.npz') as data:
                raw=data['p'].astype(float)
            raw[:,1]-=row['baseY']
            verify(raw,centres,shift)

if __name__=='__main__':main()
