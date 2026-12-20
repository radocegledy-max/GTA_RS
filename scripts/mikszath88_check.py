"""Reproject two K. Mikszátha roofs and the rear wing against registered SRF1."""
import argparse,json,subprocess
from pathlib import Path
from house_evidence72 import np,sh,read,DATA,sources,roof_height
def contacts(q,d,ground):
    x,y,z=q[:,:3].T
    model=np.asarray(d['roof'])
    plane=roof_height(q,model)
    support=abs(plane-y)<.3
    for t in np.asarray(d['backs']):
        # Cross-section in the local plane of the near-vertical abutment.
        edge=t[1]-t[0]
        n=np.cross(edge,t[2]-t[0])
        n/=np.linalg.norm(n)
        depth=(q[:,:3]-t[0])@n
        T=np.asarray([n[2],0,-n[0]])
        wall=sh.Polygon(np.c_[t@T,t[:,1]]).buffer(.04)
        support|=(abs(depth)<.16)&sh.contains_xy(wall,q[:,:3]@T,y)
    caps=[]
    for cap in d['caps']:
        p=np.asarray(cap)
        on=sh.contains_xy(sh.Polygon(p[:,[0,2]]).buffer(.13),x,z)&(abs(y-p[0,1])<.37)
        caps.append(int(on.sum()))
        shell=sh.Polygon(p[:,[0,2]]).boundary.buffer(.17)
        support|=on|((y>=plane)&(y<=p[0,1])&sh.contains_xy(shell,x,z))
    return support,caps
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--units',type=Path)
    units=parser.parse_args().units
    result=subprocess.check_output(['node',str(Path(__file__).with_name('mikszath88_test.mjs')),'--report'],text=True)
    data=json.loads(result.splitlines()[-1])
    raw={b['i']:b for b in read(DATA/'rs-buildings-3d.json')}
    for i in [4595,4596]:
        d=data[str(i)]
        polys=[sh.Polygon(p) for p in d['rings']]
        if i==4595:
            assert polys[0].intersection(polys[1]).area<1e-6
            assert all(polys[1].intersection(sh.Polygon(b['p']).buffer(0)).area<1e-5 for k,b in raw.items()
                       if k!=4595 and abs(b['p'][0][0]+377)<60 and abs(b['p'][0][1]+464)<60)
        model=np.asarray(d['roof']+d['backs'])
        union=sh.union_all([sh.Polygon(t[:,[0,2]])for t in model])
        assert union.symmetric_difference(sh.union_all(polys)).area<.001
        q=sources([dict(p=sh.union_all(polys).exterior.coords[:])])[0]
        ground=raw[i]['yg']+.14
        x,y,z,r,g,b=q.T
        high=sh.contains_xy(polys[0].buffer(-.6),x,z)&(y>ground+7.66)&(y<=ground+11.16)&~((g>1.08*r)&(g>1.1*b))
        ix=np.flatnonzero(high)
        _,j,n=np.unique(np.floor(q[ix][:,[0,2]]),axis=0,return_inverse=True,return_counts=True)
        ix=ix[n[j]>=2]
        support,caps=contacts(q,d,ground)
        print(i,'caps',caps,'section contacts',int(support.sum()),'prior high samples near geometry',int(support[ix].sum()),'of',len(ix))
        assert len(ix)==(33 if i==4595 else 16)
        assert support[ix].sum()>=len(ix)-3
        if units:
            run=units/'28'
            assert (run/'done').exists()
            cells={(int((x-.428)//80),int((z-.236)//80))for p in d['rings']for x,z in p}
            parts=[]
            for a,b in sorted(cells):
                with np.load(run/f't_{a}_{b}.npz') as f:parts.append(f['p'])
            seen,n=contacts(np.vstack(parts).astype(float),d,ground)
            print(i,'run 28 contacts',int(seen.sum()),'caps',n)
            assert min(n)>=(3 if i==4595 else 2) and seen.sum()>(150 if i==4595 else 65)
if __name__=='__main__':main()
