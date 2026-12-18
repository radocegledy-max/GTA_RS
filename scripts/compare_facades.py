"""Rank misaligned wall edges for human review, never assign approvals.

Run node scripts/project_facades.mjs /tmp/walls then
python3 scripts/compare_facades.py /tmp/walls.  A projected wall uses the
original capture envelope, not a rescaled full building. Contrast, trees,
occlusion and the registration of the mobile scan affect this diagnostic.
Textured panels need separate review because the projection shows geometry.
"""
from pathlib import Path
import csv
import json
import sys
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1] / 'public'
cv2.setNumThreads(1)


def compare(raw, model):
    # Compare edges at native model resolution. Ignore the outer crop border.
    h, w = model.shape[:2]
    raw = cv2.resize(raw, (w,h), interpolation=cv2.INTER_AREA if raw.shape[1]>=w else cv2.INTER_LINEAR)
    def edges(im):
        gray = cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)
        a = cv2.GaussianBlur(gray,(3,3),.75)
        mask = cv2.Canny(a,26,64)>0
        mask[:2]=mask[-2:]=False
        mask[:,:2]=mask[:,-2:]=False
        return mask
    a,b = edges(raw),edges(model)
    def proximity(m,n):
        if not n.any() or not m.any():
            return 0
        return float((cv2.distanceTransform((~n).astype('uint8'),cv2.DIST_L2,3)[m]<=2.05).mean())
    # Symmetric overlap within two pixels is a sorting key only.
    x,y = proximity(a,b),proximity(b,a)
    score = round(2*x*y/(x+y),4) if x+y else 0
    return int(a.sum()),int(b.sum()),score,raw


def main(folder):
    atlas=json.loads((ROOT/'data/rs-scan-facades.json').read_text())
    rows={b['id']:b for b in json.loads((ROOT/'data/rs-city-audit.json').read_text())['buildings']}
    photos=set(atlas['photoKeys'])
    report=[]
    previous=-1
    for key,(idx,u,v,r,t) in sorted(atlas['facades'].items(),key=lambda kv:kv[1][0]):
        if idx!=previous:
            page=cv2.imread(str(ROOT/'textures/scan-atlases'/atlas['atlases'][idx]))
            h,w=page.shape[:2]
            previous=idx
        crop=page[int((1-t)*h):int(np.ceil((1-v)*h)),int(u*w):int(np.ceil(r*w))]
        b=rows[int(key.split('_')[0])]
        model=cv2.imread(str(folder/(key+'.ppm')))
        if model is None or crop.size==0:
            raise ValueError(key)
        a,c,score,ref=compare(crop,model)
        source='photo' if key in photos else 'scan'
        comparable=b['id']!=2795 and min(a,c)>=25 and key not in atlas.get('surveyViews',{})
        report.append((key,b['id'],source,b['category'],b['status'],a,c,score if comparable else ''))
        joined=np.concatenate([ref,np.full((model.shape[0],3,3),241,np.uint8),model],axis=1)
        if not cv2.imwrite(str(folder/(key+'.jpg')),joined,[cv2.IMWRITE_JPEG_QUALITY,90]):
            raise OSError(key)
    assert len(report)==len(atlas['facades'])
    report.sort(key=lambda q:(q[-1]=='',q[-1],q[0]))
    with (folder/'pairs.csv').open('w',newline='') as f:
        out=csv.writer(f)
        out.writerow(('wall','id','source','category','status','referenceEdges','modelEdges','edgeOverlap'))
        out.writerows(report)
    print(len(report),'pairs,',sum(q[2]=='photo' for q in report),'photo,',sum(q[-1]!='' for q in report),'edge comparisons')


if __name__=='__main__':
    main(Path(sys.argv[1]))
