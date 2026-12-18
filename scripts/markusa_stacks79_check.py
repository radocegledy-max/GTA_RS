"""Reproject actual roof boxes into the SRF1 returns on A. Markuša."""
import json,subprocess
from pathlib import Path
from house_evidence72 import np,read,DATA,sources

def distance(q,faces):
    a,b,c,d=np.asarray(faces[5])
    axes=np.array([b-a,d-a,np.asarray(faces[4][0])-a])
    extent=np.linalg.norm(axes,axis=1)
    local=(q-a)@(axes/extent[:,None]).T
    return np.linalg.norm(np.maximum(abs(local-extent/2)-extent/2,0),axis=1)

def main():
    report=subprocess.check_output(['node',str(Path(__file__).with_name('markusa_stacks79_test.mjs')),'--report'],text=True)
    boxes={int(k):v for k,v in json.loads(report.splitlines()[-1]).items()}
    rows=[r for r in read(DATA/'rs-city-audit.json')['buildings'] if r['id'] in boxes]
    assert len(rows)==len(boxes)
    expected={5078:[18],5079:[29,18],5080:[42],5082:[24],5086:[42,25,19],5093:[36,10],
              5096:[31],5097:[34,9],5101:[50],5105:[116,60],5114:[25,23]}
    total=0
    for r,q in zip(rows,sources(rows)):
        i=r['id']
        q=q[:,:3].copy()
        q[:,1]-=r['baseY']
        deck=r['h']+.08
        q=q[q[:,1]>deck+.59]
        ds=np.stack([distance(q,b) for b in boxes[i]],axis=1)
        # Cluster separate bodies with their caps and short visible outlets.
        pairs={5080:[[0,1,2,3]],5086:[[0,1],[2,3],[4]],5093:[[0,1,4],[2,3]],5101:[[0,1,2]]}
        groups=pairs.get(i,[[j,j+1]for j in range(0,len(boxes[i]),2)])
        counts=[]
        for group,minimum in zip(groups,expected[i],strict=True):
            m=(ds[:,group].min(1)<.22)&np.isin(ds.argmin(1),group)
            counts.append(int(m.sum()))
            top=max(boxes[i][j][4][0][1] for j in group)
            assert m.sum()>=minimum,(i,group,counts)
            assert np.min(np.abs(q[m,1]-top))<.17,(i,top)
            assert np.ptp(q[m,1])>.14,(i,group)
        print(i,counts)
        total+=sum(counts)
    print(total,'distinct returns within 22 cm of the model, previously >59 cm above deck.')

if __name__=='__main__':main()
