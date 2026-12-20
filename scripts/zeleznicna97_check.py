"""Verify the paired Železničná 29/31 sections. Optional --units uses original drives 30/47."""
import argparse,json,subprocess
from collections import defaultdict
from pathlib import Path
from house_evidence72 import np,sh,sources,roof_height
from zeleznicna93_check import drive

# Former sections, used for a like-for-like comparison. The cumulative
# mobile scan contains conflicting heights. Never use these local offsets
# to alter the point export or clear a review flag.
PREVIOUS={4929:[[[347.4,-245.6,11.47],[347.3,-246.9,11.47],[346.4,-247.7,11.47],[343.6,-245.4,11.47],[344.4,-247.6,11.47],[343.6,-246.6,11.47],[339.4,-245.2,11.47],[339.5,-247.2,11.47],[336.6,-247.1,11.47],[350.710766,-240.86322,11.47],[350.6,-245.7,11.47],[336.774425,-240.515467,11.47],[350.9,-232.6,11.47],[350.893791,-232.871138,11.47],[336.988454,-232.435877,11.47],[337.0,-232.0,11.47],[336.851278,-237.614249,14.7024],[350.776555,-237.990447,14.6652],[350.769723,-238.288759,13.1464],[336.843266,-237.916707,13.1624]],[[0,1,2],[3,4,5],[6,7,8],[0,9,10],[4,0,2],[6,8,11],[3,9,0],[4,3,0],[3,6,11],[9,3,11],[12,13,14],[14,15,12],[16,14,13],[13,17,16],[18,11,19],[11,18,9],[17,19,16],[19,17,18]]],
4936:[[[336.3,-258.2,3.46],[336.27554,-258.19917,3.46],[336.46734,-251.0201,8.266],[336.49241,-250.99847,8.2809],[336.73407,-241.03709,8.267],[336.75853,-241.03775,8.2819],[328.67974,-257.94022,3.4918],[328.68525,-257.73405,3.63],[329.13678,-240.83411,3.631],[328.45516,-257.93256,3.4929],[327.5,-257.9,3.46],[327.7,-249.3,3.46],[329.1,-241.8,3.6243],[327.31859,-241.74682,3.46],[328.85131,-240.82648,3.46],[328.9,-249.3,3.6245],[322.4,-241.6,3.46],[322.41891,-240.65463,3.46],[322.51589,-235.80549,8.1],[329.26631,-235.98584,8.1],[329.14164,-240.65215,3.6341],[336.58706,-236.18143,8.1],[336.8636,-236.18882,8.267],[336.88807,-236.18948,8.2819],[322.52489,-235.35557,9.95],[329.27833,-235.536,9.95],[336.87562,-235.73898,9.95],[336.86831,-236.01255,8.8249],[336.90009,-235.73964,9.95],[336.89319,-235.99761,8.8891],[322.6,-231.6,6.6711],[329.37846,-231.78829,6.577],[336.97553,-231.99932,6.4716],[337.0,-232.0,6.4713]],[[0,1,2],[2,3,0],[3,4,5],[4,3,2],[1,6,7],[7,2,1],[2,8,4],[8,2,7],[6,9,7],[7,10,11],[12,13,14],[10,7,9],[12,14,8],[7,11,15],[15,12,8],[8,7,15],[13,16,17],[17,14,13],[14,18,19],[19,20,14],[18,14,17],[20,8,14],[19,21,20],[21,22,4],[4,8,20],[20,21,4],[22,23,5],[5,4,22],[18,24,25],[25,19,18],[21,26,27],[25,21,19],[26,21,25],[27,22,21],[26,28,29],[29,27,26],[27,23,22],[23,27,29],[24,30,31],[31,25,24],[25,32,26],[32,25,31],[26,33,28],[33,26,32]]]}

def validate(data,folder):
    i=data['id']
    name='small-roofs51' if i==4929 else 'house-sections46'
    record=json.loads(Path('src/data/'+name+'.json').read_text())[str(i)]
    dx,dz=record['axis']
    A=np.array([[dx,dz],[-dz,dx]])
    origin=record['origin']
    poly=sh.Polygon(data['rings'][0])
    roof=np.array(data['roof'])
    prior=np.array(PREVIOUS[i][0])[:,[0,2,1]][PREVIOUS[i][1]]
    prior[:,:,1]+=data['ground']
    slices=[sh.Polygon(t[:,[0,2]]) for t in roof]
    assert sh.union_all(slices).symmetric_difference(poly).area<.001
    assert abs(sum(t.area for t in slices)-poly.area)<.001
    def select(p):
        return p[sh.contains_xy(poly,p[:,0],p[:,2])&(p[:,1]>data['ground']+(11.85 if i==4929 else 4.65))]
    def compare(p):
        a,b=[abs(roof_height(p,mesh)-p[:,1]) for mesh in (prior,roof)]
        return len(p),int(sum(a<.24)),int(sum(b<.24)),float(a.mean()),float(b.mean()),float(np.mean(b<.50))
    q=sources([dict(p=data['rings'][0])])[0]
    print(i,'uncorrected merged scan (samples, prior/new within 24cm, MAE, inliers at 50cm)',compare(select(q)))
    if not folder:return
    # Compare tops and plan locations of two distinct aerials on 31
    # and the visible chimney on 29. Opposite sides of the chimney
    # allow more horizontal variation than the slender uprights.
    targets=[(-6.43,5.46,16.55),(1.08,6.04,16.39)] if i==4929 else [(1.74,7.67,11.13)]
    traces=[];parts=[]
    for k in [30,47]:
        p=drive(folder,k,poly)
        du,dv,dy=record['tie97']
        if k==30:
            p[:,[0,2]]+=np.array([0,dv])@A
            p[:,1]+=dy
        else:p[:,[0,2]]+=np.array([du,0])@A
        u,v=((p[:,[0,2]]-origin)@A.T).T
        h=p[:,1]-data['ground']
        tips=[]
        for x,z,y in targets:
            sel=(abs(u-x)<.35)&(abs(v-z)<.44)&(h>y-.58)&(h<y+.5)
            assert sel.sum()>=3
            tips.append([np.median(u[sel]),np.median(v[sel]),h[sel].max()])
        traces.append(np.array(tips))
        pts=select(p)
        counts=compare(pts)
        print(i,'run',k,counts)
        assert counts[2]>counts[1] and counts[4]<counts[3]
        parts.append(pts)
    diff=traces[1]-traces[0]
    print(i,'tip differences (u, v, h)',diff.round(3))
    assert np.max(abs(diff[:,2]))<.10
    assert np.linalg.norm(diff[:,:2],axis=1).max()<(.18 if i==4929 else .65)
    pts=np.vstack(parts)
    print(i,'both runs after local alignment',compare(pts))
    # Same descriptive fit statistics as section data. Half-metre cells
    # with at least three samples, represented by the coordinate medians.
    cells=defaultdict(list)
    for p in pts:cells[tuple(np.floor(p[[0,2]]*2))].append(p)
    a=np.array([np.median(v,axis=0) for v in cells.values() if len(v)>=3])
    cells,_,_,before,after,inliers=compare(a)
    for key,value in dict(cells=cells,before=before,after=after,inliers=inliers).items():
        assert abs(value-record[key])<.0011,(key,value,record[key])

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--units',type=Path)
    folder=parser.parse_args().units
    result=subprocess.check_output(['node',str(Path(__file__).with_name('zeleznicna97_test.mjs')),'--report'],text=True)
    for row in json.loads(result.splitlines()[-1]):validate(row,folder)
