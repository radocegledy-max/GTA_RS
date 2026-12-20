"""Reproject Školská 3 against registered SRF1. Optional --units uses independent scans of the wire."""
import argparse,json,subprocess
from pathlib import Path
from house_evidence72 import np,sh,sources,roof_height
from zeleznicna93_check import drive

# Former generated hip at 2985. The east end really is hipped, the
# opposite one is a complete vertical gable (photo 2985_0).
PRIOR=[[[223.4,8.399999999999999,300.7],[217.8,8.399999999999999,308.1],[223.9520355745812,12.51,307.1041161709352]],[[217.8,8.399999999999999,308.1],[217.6,8.399999999999999,308.5],[223.9520355745812,12.51,307.1041161709352]],[[217.6,8.399999999999999,308.5],[230.9,8.399999999999999,318.2],[230.22833198021988,12.51,311.68156542918297]],[[217.6,8.399999999999999,308.5],[230.22833198021988,12.51,311.68156542918297],[223.9520355745812,12.51,307.1041161709352]],[[230.9,8.399999999999999,318.2],[236.6,8.399999999999999,310.3],[230.22833198021988,12.51,311.68156542918297]],[[236.6,8.399999999999999,310.3],[223.4,8.399999999999999,300.7],[223.9520355745812,12.51,307.1041161709352]],[[236.6,8.399999999999999,310.3],[223.9520355745812,12.51,307.1041161709352],[230.22833198021988,12.51,311.68156542918297]]]

def verify(data,folder):
    rows=data['reports']
    east=rows['2985']
    frame=rows['2990']
    wire=np.array(data['wire'])
    ground=frame['ground']
    o=np.array([214.72,298.06])
    A=np.array([[.809016994375,.587785252292],[-.587785252292,.809016994375]])
    q,market=sources([east,rows['2806']])
    x,y,z=q[:,:3].T
    u,v=((q[:,[0,2]]-o)@A.T).T
    inside=sh.contains_xy(sh.Polygon(east['p']).buffer(-.24),x,z)&(y-ground>10.55)&(y-ground<15.2)
    for name,mask in [('all',inside),('gable',inside&(u<12)),('hip',inside&(u>21))]:
        a,b=[abs(roof_height(q[mask],mesh)-y[mask])for mesh in (PRIOR,east['roof'])]
        print(name,len(a),'within 24 cm',sum(a<.24),sum(b<.24),
              'median',np.median(a).round(3),np.median(b).round(3))
        assert np.median(b)<np.median(a) and b.mean()<a.mean() and sum(b<.24)>sum(a<.24)
    assert inside.sum()>2350
    # Colour and plan come from the roof photo. Test the four stack tops
    # against independent returns above the two fitted pitches.
    for a,b,w,d,t in [(11.77,-.58,.63,1.42,14.48),(21.94,-.58,.63,1.42,14.48),
                       (13.32,1.86,1.35,.59,14.83),(20.07,1.86,1.35,.59,14.83)]:
        near=(abs(u-a)<w/2+.18)&(abs(v-b)<d/2+.18)&(abs(y-east['ground']-t)<.29)
        print('stack',a,b,near.sum())
        assert near.sum()>=5
    # Trhové námestie roof. Only resolve the short terminal and the
    # vertical run near the small gable, not the unrelated high cloud.
    u,v=((market[:,[0,2]]-[115.9,225.883333333])@A.T).T
    h=market[:,1]-rows['2806']['ground']
    for x,z,w,d,t,minimum in [(3.70,1.60,1.04,.45,10.81,20),(3.73,1.57,.21,.21,11.28,5),
                              (-5.57,3.63,.125,.125,12.68,3)]:
        near=(abs(u-x)<w/2+.18)&(abs(v-z)<d/2+.18)&(abs(h-t)<.28)
        print('market',x,z,t,near.sum())
        assert near.sum()>=minimum
    if not folder:return
    # Derive a local datum for each drive from the adjacent pitch of
    # Školská 1 without fitting to the wire itself. No export offsets change.
    extent=sh.union_all([sh.Polygon(rows[str(i)]['p']) for i in [2141,2145,2990,2985]])
    for k in [15,16,26]:
        p=drive(folder,k,extent)
        u,v=((p[:,[0,2]]-o)@A.T).T
        h=roof_height(p,frame['roof'])
        sample=(u<-2)&(abs(p[:,1]-h)<1.4)&(p[:,1]>ground+4.5)
        assert sample.sum()>2000
        shift=np.median(p[:,1][sample]-h[sample])
        p[:,1]-=shift
        for a,b,w,t in [(-5.12,.86,.61,9.65),(-1.56,.90,1.13,9.77)]:
            near=(abs(u-a)<w/2+.16)&(abs(v-b)<.40)&(abs(p[:,1]-ground-t)<.25)
            assert near.sum()>=5
        points=p[(u>-21)&(u<8.5)&(abs(v-1)<1.2)&(p[:,1]>ground+9.3),:3]
        distances=np.min(np.linalg.norm(wire[:,None,:]-points[None,:,:],axis=2),axis=1)
        matched=int(sum(distances<.25))
        print('drive',k,'datum',round(float(shift),3),'wire samples within 25 cm',matched,len(wire))
        assert matched>len(wire)*.75 and np.median(distances)<.14

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--units',type=Path)
    folder=parser.parse_args().units
    result=subprocess.check_output(['node',str(Path(__file__).with_name('skolska98_test.mjs')),'--report'],text=True)
    verify(json.loads(result.splitlines()[-1]),folder)
