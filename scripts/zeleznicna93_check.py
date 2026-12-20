"""Reproject Železničná 37. Optional --units uses the original separate SRF1 drives."""
import argparse,json,subprocess
from pathlib import Path
from house_evidence72 import np,sh,sources,roof_height
# Former 14.10 m section, in the same game coordinates. Its visible
# front face is well supported. The crest and rear face need both runs.
PREVIOUS=[[371.1,-233.2,12.502],[386.88049,-236.46222,14.1],[371.00762,-236.27156,14.1],
 [387.1,-233.7,12.6621],[386.48356,-241.45689,11.5],[370.85732,-241.26919,11.5],
 [375.3,-246.3,11.5],[385.9,-248.8,11.5],[375.2,-248.5,11.5],[370.7,-246.5,11.5]]
FACES=[[0,1,2],[1,0,3],[2,4,5],[4,2,1],[6,7,8],[6,9,5],[7,6,4],[6,5,4]]
# Masks around the measured traces in each original drive. The first
# two are thin uprights, the other four show opposite chimney faces.
TRACES={
 30:[(5.98,2.77,14.18,.27,.25),(1.1,6.43,13.50,.26,.23),(-1.26,2.6,12.85,.89,.34),
     (1.,2.7,12.85,.68,.34),(4.2,2.8,13.10,.95,.35),(7.63,3.,13.2,.86,.40)],
 47:[(4.68,3.,16.12,.27,.25),(-.24,6.83,15.1,.26,.25),(-2.70,3.43,14.7,.89,.34),
     (-.81,3.54,14.65,.68,.36),(3.,3.66,15.,.95,.35),(6.26,3.74,15.10,.86,.43)]}
def drive(folder,k,poly):
    a,b,c,d=poly.bounds
    parts=[]
    for i in range(int((a-6-.428)//80),int((c+6-.428)//80)+1):
        for j in range(int((b-6-.236)//80),int((d+6-.236)//80)+1):
            tile=folder/str(k)/f't_{i}_{j}.npz'
            if not tile.exists():continue
            with np.load(tile) as t:
                x,y,z=t['p'].T
                m=(x>a-6)&(x<c+6)&(z>b-6)&(z<d+6)
                parts.append(np.c_[t['p'][m],t['rgb'][m]])
    return np.vstack(parts).astype(float)
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--units',type=Path)
    folder=parser.parse_args().units
    result=subprocess.check_output(['node',str(Path(__file__).with_name('zeleznicna93_test.mjs')),'--report'],text=True)
    data=json.loads(result.splitlines()[-1])
    record=json.loads(Path('src/data/house-sections60.json').read_text())['4933']
    dx,dz=record['axis']
    A=np.array([[dx,dz],[-dz,dx]])
    origin=record['origin']
    poly=sh.Polygon(data['rings'][0])
    roof=np.array(data['roof'])
    prior=np.array(PREVIOUS)[:,[0,2,1]][FACES]
    prior[:,:,1]+=data['ground']
    slices=[sh.Polygon(t[:,[0,2]]) for t in roof]
    assert sh.union_all(slices).symmetric_difference(poly).area<.001
    assert abs(sum(t.area for t in slices)-poly.area)<.001
    def score(p):
        x,y,z,r,g,b=p.T
        m=sh.contains_xy(poly,x,z)&(y>data['ground']+11.85)&~((g>1.08*r)&(g>1.10*b))
        h=y[m]
        a=abs(roof_height(p[m],prior)-h)
        b=abs(roof_height(p[m],roof)-h)
        return len(h),int(sum(a<.24)),int(sum(b<.24)),round(float(a.mean()),3),round(float(b.mean()),3)
    q=sources([dict(p=data['rings'][0])])[0]
    print('Merged scan, uncorrected opposite passes (count, prior, new, prior MAE, new MAE)',score(q))
    if not folder:return
    tags=[];parts=[]
    for k in [30,47]:
        p=drive(folder,k,poly)
        u,v=((p[:,[0,2]]-origin)@A.T).T
        h=p[:,1]-data['ground']
        tips=[]
        for x,z,y,w,d in TRACES[k]:
            sel=(abs(u-x)<w)&(abs(v-z)<d)&(h>y)&(h<y+2)
            assert sel.sum()>=5
            tips.append([np.median(u[sel]),np.median(v[sel]),h[sel].max()])
        tags.append(np.array(tips))
        if k==30:
            # Work on this copy only. Neither the source cloud nor
            # audit registration files change.
            du,dv,dy=record['translation30']
            p[:,[0,2]]+=np.array([du,dv])@A
            p[:,1]+=dy
        counts=score(p)
        print('Local comparison, run',k,counts)
        assert counts[2]>counts[1] and counts[4]<counts[3]
        parts.append(p)
    shift=tags[1]-tags[0]
    print('Six corresponding tips, vertical differences',shift[:,2].round(2))
    assert np.max(abs(shift[:,2]-dy))<.10
    assert np.linalg.norm(shift[:2,:2]-[du,dv],axis=1).max()<.18
    total=score(np.vstack(parts))
    print('Local comparison, both runs',total)
    assert total[:3]==(record['raw'],record['rawBefore'],record['rawAfter'])
    assert total[4]<.70 and total[2]>2.5*total[1]
if __name__=='__main__':main()
