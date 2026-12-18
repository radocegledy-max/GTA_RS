"""Reproject the Kubányho and K. Mikszátha sections on the original high returns."""
import json,subprocess
from pathlib import Path
from house_evidence72 import np,sh,Dem,read,DATA,sources,roof_height
def main():
    report=subprocess.check_output(['node',str(Path(__file__).with_name('house_pitches81_test.mjs')),'--report'],text=True)
    data=json.loads(report.splitlines()[-1])
    selected={4440:(6.61,136,132),5002:(6.16,25,22),5003:(6.16,76,55)}
    raw={b['i']:b for b in read(DATA/'rs-buildings-3d.json') if b['i']in selected}
    rows=[dict(id=i,p=b['p'],baseY=round(b['yg']+.14,4),top=selected[i][0])for i,b in raw.items()]
    dem=Dem(read(DATA/'rimavska-sobota-dem.json'))
    polys={}
    for r,q in zip(rows,sources(rows)):
        i=r['id']
        mesh=np.asarray(data['mesh'][str(i)])
        geo=sh.union_all([sh.Polygon(t[:,[0,2]])for t in mesh])
        polys[i]=geo
        change=geo.symmetric_difference(sh.Polygon(r['p'])).area
        assert change<(.165 if i==5003 else .0001),change
        x,y,z,red,green,blue=q.T
        above=(y>dem.height(x,z)+.48)&(y>r['baseY']+r['top']+1.50)&(y<=r['baseY']+r['top']+5)
        high=above&sh.contains_xy(sh.Polygon(r['p']).buffer(-.6),x,z)&~((green>1.08*red)&(green>1.1*blue))
        ix=np.flatnonzero(high)
        _,j,n=np.unique(np.floor(q[ix][:,[0,2]]),axis=0,return_inverse=True,return_counts=True)
        ix=ix[n[j]>=2]
        err=abs(roof_height(q[ix],mesh)-y[ix])
        print(i,len(ix),'within 30 cm',sum(err<.30),'median',np.round(np.median(err),3))
        assert len(ix)==selected[i][1]
        assert sum(err<.30)>=selected[i][2]
        assert np.median(err)<.11
        if i==5002:
            for j,h,min_count in [(1,11.21,5),(3,12.43,6),(4,13.29,1)]:
                cap=np.asarray(data['stacks'][j*6+4])
                assert abs(cap[0,1]-r['baseY']-h)<.01
                sel=sh.contains_xy(sh.Polygon(cap[:,[0,2]]).buffer(.2),x,z)
                assert np.sum(sel&(abs(y-cap[0,1])<.24))>=min_count
    assert polys[5002].intersection(polys[5003]).area<.00002
if __name__=='__main__':main()
