"""Estimate local roof profiles from the isolated Západ 4 checkpoint.

Run from repository root with scripts/west_garage_profiles54.py ZAPAD4.zip
--out /tmp/garage-profiles.json. Each roof row is split by parcels
and fitted twice. The output encodes one plane per row in the game datum,
not the absolute scanner Y. Only this surveyed court is in scope.
"""
import argparse
from scipy.spatial import cKDTree
import hashlib
import json
from pathlib import Path
import zipfile

import numpy as np
from part_datum import sd, TILE, voxels

ZAPAD4='a7c6726527b79f64c838af48d1d588a57cc0b08328d9ff9486b8cde2a6ad7785'


def read_part(file):
    digest=hashlib.sha256()
    with file.open('rb') as f:
        for chunk in iter(lambda:f.read(1048576),b''):digest.update(chunk)
    if digest.hexdigest()!=ZAPAD4:raise ValueError('This fit expects the original Západ 4 checkpoint')
    bias=sd.read(sd.DATA/'rs-wall-alignment.json')['registration']['bias']
    pieces=[]
    with zipfile.ZipFile(file) as z:
        for name in sorted(z.namelist()):
            m=TILE.fullmatch(name)
            if not m:continue
            gx,gz=map(int,m.groups())
            if gx not in (-25,-24) or gz not in (-3,-2):continue
            x,y,w,green,_=voxels(z.read(name),gx,gz,bias)
            pieces.append(np.column_stack((x,w,y))[~green])
    return np.vstack(pieces)


# Ring order and gate side are those in sobotka.json. See garage_profiles()
# in sobotka_buildings.py for the seven independent rows in the two courts.
ROWS=[
    [6163,6421,6457,6200,6108,6283,6399,6215],
    [6124,6473,6365,6289,6094,6093,6282,6075,6148,6115,6180,6448,6247,6388,6401],
    [6199,6220,6181,6288,6145,6305,6472,6326,6336,6407,6299,6230,6412,6294],
    [6162,6259,6097,6334,6307,6138,6206,6261,6210,6298,6459,6379],
    [6376,6443,6366,6315,6310,6168,6394,6347,6149,6123,6435,6231],
    [6098,6522,6523,6526,6528,6529,6531,6530,6532,6533],
    [6515,6516,6517,6518,6519,6520,6521,6524,6525,6527]
]


def patches(plan,pts,tree):
    ring=np.array(plan['p'])
    j=plan['garageEntry']
    gate=ring[j]
    dx=ring[(j+1)%4]-gate
    width=np.linalg.norm(dx)
    a,c=dx/width
    transform=np.array([[a,c],[c,-a]])
    uv=(ring-gate)@transform
    ctr=gate+dx*.5
    near=pts[tree.query_ball_point(ctr,10)]
    u,v=((near[:,:2]-gate)@transform).T
    depth=np.mean(uv[[(j+2)%4,(j+3)%4],1])
    apron=near[(u>.2)&(u<width-.2)&(v<-1.2)&(v>-3.8),2]
    grade=np.nan
    if len(apron)>=35:
        low,med,high=np.percentile(apron,[10,32,55])
        if high-low<=.3:grade=med
    inside=(u>.4)&(u<width-.4)&(v>.68)&(v<depth-.68)
    return ring,ctr,grade,near[inside]


def fit(X,Y,split):
    selected=split.copy()
    for _ in range(10):
        if selected.sum()<60 or np.linalg.matrix_rank(X[selected])!=3:
            raise ValueError('Sparse roof')
        beta=np.linalg.lstsq(X[selected],Y[selected],rcond=None)[0]
        err=np.abs(Y-X@beta)
        ok=split&(err<=max(.16,2.7*np.median(err[selected])))
        if np.array_equal(ok,selected):break
        selected=ok
    return beta,err


def profile(ids,plans,pts,tree,dem):
    rings,centres,grades,obs=zip(*(patches(plans[i],pts,tree) for i in ids))
    anchors=np.array(centres)
    grade=np.nanmedian(grades)
    grades=np.asarray(grades)
    valid=np.isfinite(grades)&(abs(grades-grade)<.3)
    if valid.sum()<len(ids)*.75:raise ValueError('Apron coverage')
    base=dem.height(*anchors.T)+.14
    # Anchor the whole row once to the median gate elevation. Individually
    # shifting roofs by the varying game DEM produces artificial steps.
    bias=np.median(grades[valid]-base[valid])
    ctr=np.mean(anchors,axis=0).round(3)
    pts=np.vstack(obs)
    labels=np.repeat(np.arange(len(ids)),list(map(len,obs)))
    roof=(pts[:,2]>grade+2.25)&(pts[:,2]<grade+3.95)
    pts,labels=pts[roof],labels[roof]
    design=lambda q:np.column_stack((q[:,:2]-ctr,np.ones(len(q))))
    X,Y=design(pts),pts[:,2]
    even=labels%2==0
    left,err1=fit(X,Y,even)
    right,err2=fit(X,Y,~even)
    beta,err=fit(X,Y,np.ones_like(even))
    cross=np.where(even,err2,err1)
    disagreement=max(abs(design(np.vstack(rings))@(left-right)))
    counts=np.bincount(labels[err<=.17],minlength=len(ids))
    inward=(np.vstack([np.mean(r,axis=0) for r in rings])-anchors)
    rise=inward@beta[:2]*2
    if (np.sum(counts>=20)<len(ids)*.6 or disagreement>.15 or
        np.median(cross)>.10 or np.percentile(cross,85)>.21 or
        rise.min()<.44 or rise.max()>.58):
        raise ValueError(f'Check sparse or unstable run beginning at {ids[0]}')
    print(ids[0],'gates',valid.sum(),'inliers',counts.sum(),'per roof',counts,
          'medianHold',round(float(np.median(cross)),3),'p85',round(float(np.percentile(cross,85)),3),
          'split',round(float(disagreement),3),'rise',np.round([rise.min(),rise.max()],3))
    return [ids,*ctr,*beta[:2].round(6),round(float(beta[2]-bias),3)]


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('part',type=Path)
    parser.add_argument('--out',type=Path,required=True)
    opt=parser.parse_args()
    plans={p['i']:p for p in sd.read(Path('src/data/sobotka.json')) if p.get('roofY') and p['c']=='garage'}
    if list(sorted(plans))!=sorted(sum(ROWS,[])):raise ValueError('Recheck court IDs')
    dem=sd.Dem(sd.read(sd.DATA/'rimavska-sobota-dem.json'))
    pts=read_part(opt.part)
    tree=cKDTree(pts[:,:2])
    profiles=[profile(ids,plans,pts,tree,dem) for ids in ROWS]
    with opt.out.open('x') as out:
        out.write('[\n  '+',\n  '.join(json.dumps(p,separators=(',',':')) for p in profiles)+'\n]\n')


if __name__=='__main__':main()
