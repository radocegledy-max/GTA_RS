"""Okružná 98. Check overhead line traces against registered SRF1 returns."""
import argparse,json,subprocess
from pathlib import Path
from scipy.spatial import cKDTree
from house_evidence72 import np,sh,sources,roof_height
from zeleznicna93_check import drive

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--units',type=Path)
    folder=parser.parse_args().units
    result=subprocess.check_output(['node','scripts/okruzna_line126_test.mjs','--report'],text=True)
    data=json.loads(result.splitlines()[-1])
    lines=np.asarray(data['lines'])
    roofs=json.loads(subprocess.check_output(['node','scripts/house_evidence72.mjs'],
               input=json.dumps({'1694':[],'1690':[]}),text=True))
    for key in roofs:
        for p in lines:
            margin=p[:,1]-roof_height(p,roofs[key]['roof'])
            assert np.min(margin)>1.8
            if key=='1694':assert np.count_nonzero(np.isfinite(margin))>=15
    poly=sh.MultiPoint(lines.reshape(-1,3)[:,[0,2]]).envelope
    q=sources([dict(p=list(poly.exterior.coords)[:-1])])[0]
    cloud=cKDTree(q[:,:3])
    for p in lines:
        distance=cloud.query(p)[0]
        print('SRF1 merged, samples within 24cm / 241, median distance',int((distance<.24).sum()),float(np.median(distance)))
        assert (distance<.24).mean()>.93 and np.median(distance)<.16
    for (x,z),lo,hi in zip(data['posts'],[0.,3.7],[8.5,12.]):
        y=q[np.hypot(q[:,0]-x,q[:,2]-z)<.26,1]
        levels=np.arange(lo,hi,.5)
        filled=sum((abs(y-k)<.28).any() for k in levels)
        print('post',x,z,'half-metre bands',filled,len(levels))
        assert filled>=len(levels)-2
    # The static audit discards points close to the facade. Verify
    # the complete set of higher returns independent of review status.
    b=next(r for r in json.loads(Path('public/data/rs-city-audit.json').read_text())['buildings'] if r['id']==1694)
    x,y,z=q[:,:3].T
    m=sh.contains_xy(sh.Polygon(b['p']).buffer(-.60),x,z)&(y>b['top']+b['baseY']+1.5)&(y<=b['top']+b['baseY']+5)
    high=q[m,:3]
    distance=cKDTree(lines.reshape(-1,3)).query(high)[0]
    print('1694 above roof',len(high),'median / max, metres',np.median(distance),np.max(distance))
    assert len(high)>=49 and np.max(distance)<.43
    if folder:
        # This source segment of drive 49 covers the middle of the
        # run above the roof. It is also present in the merged cloud.
        raw=cKDTree(drive(folder,49,poly)[:,:3])
        for p in lines:
            covered=(raw.query(p[68:175])[0]<.24).mean()
            print('drive 49, coverage over the house',covered)
            assert covered>.9

if __name__=='__main__':main()
