"""Reproject the Kúpeľná span onto the combined SRF1 tiles and optional original passes."""
import json,subprocess,sys
from pathlib import Path
from house_evidence72 import np,sh,sources,roof_height
from scipy.spatial import cKDTree

def main():
    report=subprocess.check_output(['node',str(Path(__file__).with_name('kupelna_line96_test.mjs')),'--report'],text=True)
    data=json.loads(report.splitlines()[-1])
    lines=np.asarray(data['lines'])
    s=data['roof']
    roof=np.asarray(s['v'])[:,[0,2,1]][np.array(s['t'])]
    for p in lines:
        heights=roof_height(p,roof)+data['base']
        assert np.all(p[:,1]-heights>.20)
    poly=sh.box(148,442,200,473)
    q=sources([dict(p=list(poly.exterior.coords)[:-1])])[0]
    def check(points,label,offset):
        x,y,z=points[:,:3].T
        cloud=cKDTree(np.c_[x,y+offset,z])
        cover=[int((cloud.query(p)[0]<.19).sum()) for p in lines]
        print(label,'supported 10cm stations / 201',cover)
        assert min(cover)>=165
        # Both vertical clusters recur in the two passes. The lower part
        # of the west post is hidden by the property's perimeter wall.
        ext=np.array(data['extension'])
        cover=[int((cloud.query(p)[0]<.19).sum()) for p in ext]
        print(label,'extensions / 301',cover)
        # Original unit extracts lack X 176..184 in this strip. Unit 16 also
        # does not resolve the lower cable beyond the house or the post foot.
        if label=='registered':
            assert min(cover)>=285
        else:
            assert min(cover[1:])>=175 and cover[0]>=(40 if label==16 else 175)
        h=y+offset-data['base']
        f=np.clip(h/9.45,0,1)
        for (u,v),(a,c) in zip(data['posts'],[(149.87,444.68),(169.99,455.58),(197.45,471.05)],strict=True):
            d=np.hypot(x-u-(a-u)*f,z-v-(c-v)*f)
            bands=np.floor(h[(d<.23)&(h>=1)&(h<10)]).astype(int)
            assert len(np.unique(bands))>=(5 if u>190 and label==16 else 7)
    check(q,'registered',-.16)
    if len(sys.argv)>1:
        for unit,offset in [(15,-.16),(16,1.0)]:
            parts=[]
            for j in [1,2]:
                path=Path(sys.argv[1])/str(unit)/f't_{j}_5.npz'
                with np.load(path,allow_pickle=False) as t:
                    parts.append(t['p'].astype(float))
            check(np.vstack(parts),unit,offset)
if __name__=='__main__':main()
