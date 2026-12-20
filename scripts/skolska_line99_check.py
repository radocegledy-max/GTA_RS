"""Reproject Školská street lighting and suspended lines in two independent SRF1 drives."""
import argparse,json,subprocess
from pathlib import Path
from house_evidence72 import np,sh,sources,roof_height
from zeleznicna93_check import drive
from scipy.spatial import cKDTree

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--units',type=Path)
    folder=parser.parse_args().units
    result=subprocess.check_output(['node',str(Path(__file__).with_name('skolska_line99_test.mjs')),'--report'],text=True)
    data=json.loads(result.splitlines()[-1])
    lines=np.asarray(data['lines'])
    roofs=json.loads(subprocess.check_output(['node','scripts/house_evidence72.mjs'],
              input=json.dumps({i:[]for i in [2598,2601,2603,2629,2634]}),text=True))
    for j,key in [(0,'2603'),(-1,'2598')]:
        for p in lines[2:]:
            h=roof_height(p,roofs[key]['roof'])[j]
            print(key,'support foot / tile / top',-3.56+11.31,h,p[j,1])
            assert -3.56+11.31<h<p[j,1]
    h=roof_height(lines[1],roofs['2629']['roof'])[-1]
    print('2629 end of inclined wire / tile',lines[1,-1,1],h)
    assert h>lines[1,-1,1]
    for i,b in enumerate(['2634','2601']):
        pair=lines[2*i:2*i+2]
        assert all(np.min(p[:,1]-roof_height(p,roofs[b]['roof']))>1.5 for p in pair)
        poly=sh.MultiPoint(pair.reshape(-1,3)[:,[0,2]]).envelope
        q=sources([dict(p=list(poly.exterior.coords)[:-1])])[0]
        def check(points,label,offset):
            x,y,z=points[:,:3].T
            cloud=cKDTree(np.c_[x,y+offset,z])
            cover=[int((cloud.query(p)[0]<.24).sum()) for p in pair]
            print(b,label,'samples within 24cm / 241',cover)
            assert min(cover)>=(.70 if label=='merged' else .90)*pair.shape[1]
            if i==0:
                for u,v in data['posts']:
                    a=np.hypot(x-u,z-v)<.24
                    levels=y[a]+offset+2.73
                    levels=levels[(levels>1.5)&(levels<9.5)]
                    print('pole',u,v,len(levels),len(np.unique(np.floor(levels))))
                    assert len(np.unique(np.floor(levels)))>=8
        check(q,'merged',0.)
        if folder:
            # Pavement and roof lip at the front of the connector and
            # both lamp feet agree to within one 16 cm voxel after this
            # local height adjustment. The source cloud is unchanged.
            for k,offset in [(15,-.72),(26,0.)]:
                check(drive(folder,k,poly),k,offset)

if __name__=='__main__':main()
