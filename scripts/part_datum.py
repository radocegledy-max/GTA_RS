"""Diagnose one *unmerged* reimport_city checkpoint against local GKÚ data.

From GTA_RS root, run scripts/part_datum.py PART.zip --dmr CACHE --out FILE.
Reads t_* voxel centres in the same frame as the renderer. Does not export
adjusted points or change any map, registry, thresholds, or review flags.
"""
import argparse
import hashlib
from io import BytesIO
import json
from pathlib import Path
import re
import sys
import zipfile

import numpy as np
import shapely as sh

sys.path.insert(0,str(Path.cwd()/'scripts'))
from build_scan_surfels import TILE_SIZE, tile_voxel_size, unpack_voxel_key
import scan_datum as sd

TILE=re.compile(r't_(-?\d+)_(-?\d+)\.npz')
WALL=re.compile(r'w_\d+_\d+\.npz')


def voxels(payload,gx,gz,bias):
    """Same centres as finalize_tiles(), before filtering and density cap."""
    with np.load(BytesIO(payload), allow_pickle=False) as data:
        if set(data.files)!={'vk','sr','sg','sb','cnt'}:
            raise ValueError('Unrecognized voxel channel set')
        k,c,r,g,b=(data[ch] for ch in ('vk','cnt','sr','sg','sb'))
    if (k.ndim!=1 or not k.size or k.dtype!=np.dtype('<u8') or
        any(a.shape!=k.shape or a.dtype.kind!='u' for a in (c,r,g,b)) or
        not np.all(k[1:]>k[:-1]) or np.any(k>>60) or not np.all(c)):
        raise ValueError('Malformed or unordered voxel keys/counts')
    scale=tile_voxel_size(gx,gz)
    i,j,l=unpack_voxel_key(k)
    if max(i.max(),l.max())*scale>=TILE_SIZE or j.max()*scale>250:
        raise ValueError('Voxel outside checkpoint extent')
    x=TILE_SIZE*gx + (i+.5)*scale - bias[0]
    z=TILE_SIZE*gz + (l+.5)*scale - bias[1]
    y=-100+(j+.5)*scale
    return x,y,z,(g>1.08*r)&(g>1.10*b),int(c.sum())


def stream(path,bias):
    with zipfile.ZipFile(path) as archive:
        seen=set()
        for filename in sorted(archive.namelist()):
            if WALL.fullmatch(filename):continue
            match=TILE.fullmatch(filename)
            if not match:raise ValueError('Expected single-part voxel or wall files')
            gx,gz=map(int,match.groups())
            if (gx,gz) in seen:raise ValueError('Duplicate tile')
            seen.add((gx,gz))
            yield voxels(archive.read(filename),gx,gz,bias)
        if not seen:raise ValueError('No voxel tiles')


def accumulate(x,y,z,green,plans,tree,stats):
    # Report actual support, not tile intersection. Two high returns in
    # a cell may belong to a tree or a superposed run. This diagnostic is
    # intentionally independent of the final SRF1 density thinning.
    order=np.argsort(x)
    x,y,z,green=x[order],y[order],z[order],green[order]
    for j in tree.query(sh.box(x[0]-12,z.min()-12,x[-1]+12,z.max()+12)):
        poly=plans[j]
        xmin,zmin,xmax,zmax=poly.bounds
        a,b=np.searchsorted(x,[xmin-12,xmax+12])
        ix=np.flatnonzero((z[a:b]>=zmin-12)&(z[a:b]<=zmax+12))+a
        if not ix.size:continue
        p=sh.points(x[ix],z[ix])
        close=sh.dwithin(poly,p,12)
        if not close.any():continue
        rec=stats.setdefault(int(j),{'near':0,'inside':0,'edge':0})
        rec['near']+=int(close.sum())
        rec['edge']+=int(sh.dwithin(poly.boundary,p,.79).sum())
        rec['inside']+=int(sh.contains_xy(poly,x[ix],z[ix]).sum())


def sample(path,bias,plans):
    h=[];w=[];raw={};n=points=0
    tree=sh.STRtree(plans)
    for x,y,z,green,total in stream(path,bias):
        n+=len(y);points+=total
        u=(x+bias[0])/sd.CELL
        v=(z+bias[1])/sd.CELL
        h.append(sd.surfaces(x,y,z,green,np.floor(u),np.floor(v)))
        w.append(sd.verticals(x,y,z,green,np.floor(u*2),np.floor(v*2)))
        accumulate(x,y,z,green,plans,tree,raw)
    return (np.vstack(h),np.vstack(w),raw,
            dict(tiles=len(h),voxels=n,returnsInTiles=points))


def binned(points):
    """Equal weight for each 5 m pavement block, independent of raw density."""
    if not len(points):return np.empty((0,3))
    blocks=np.floor(points[:,:2]/5).astype('i8')
    key=blocks[:,0]*65536+blocks[:,1]
    order=np.argsort(key)
    cuts=np.flatnonzero(np.diff(key[order]))+1
    return np.array([np.median(points[g],axis=0)
                     for g in np.split(order,cuts) if len(g)>=3]).reshape(-1,3)


def diagnose_run(ground):
    # Calibrate with street-centre controls only. Reserve alternating 25m
    # squares before fitting to measure the benefit over a single translation.
    # A numerical plane is descriptive, not a 3D georeferencing transform.
    a,twins,n=sd.independent(ground)
    a=a[np.isfinite(a[:,4])]
    points=np.column_stack((a[:,:2],a[:,2]-a[:,4]))
    core=binned(points[a[:,6]<=1.9])
    side=binned(points[(a[:,6]>1.9)&(a[:,6]<=5.5)])
    out=dict(groundCells=n,layeredCells=twins,streetBlocks=len(core),
             sideBlocks=len(side),assessment='sparse')
    if len(core)<24:return out
    blocks=np.floor(core[:,:2]/25).astype('i8')
    fit=blocks.sum(axis=1)%2==0
    check=~fit
    if any(v.sum()<12 or len(np.unique(blocks[v],axis=0))<4 for v in (fit,check)):
        return out
    xz=core[fit,:2]
    centre=np.median(xz,axis=0)
    if np.linalg.svd(xz-xz.mean(axis=0),compute_uv=False)[1]/np.sqrt(len(xz))<10:
        out['assessment']='narrow'
        return out
    def features(p):
        return np.column_stack(((p[:,:2]-centre)/100,np.ones(len(p))))
    X=features(core)
    d=core[:,2]
    baseline=np.median(d[fit])
    train=fit.copy()
    for _ in range(10):
        if train.sum()<12 or np.linalg.matrix_rank(X[train])<3:return out
        beta=np.linalg.lstsq(X[train],d[train],rcond=None)[0]
        residual=d-X@beta
        delta=max(.18,3*np.median(np.abs(residual[train])))
        mask=fit & (abs(residual)<=delta)
        if np.array_equal(train,mask):break
        train=mask
    def p90(v):return float(np.quantile(np.abs(v),.90))
    pbase=p90(d[check]-baseline)
    ptilt=p90(residual[check])
    spread=np.ptp(np.percentile(X[check]@beta,[5,95]))
    out.update(fitBlocks=int(fit.sum()),holdoutBlocks=int(check.sum()),
               medianBias=sd.rounded(baseline),flatHoldoutP90=sd.rounded(pbase),
               centre=[sd.rounded(t) for t in centre],planeAtCentre=sd.rounded(beta[2]),
               eastMPer100m=round(float(beta[0]),5),southMPer100m=round(float(beta[1]),5),
               planeHoldoutP90=sd.rounded(ptilt),planeRange90=sd.rounded(spread))
    if len(side)>=12:
        out['sidePlaneP90']=sd.rounded(p90(side[:,2]-features(side)@beta))
        out['sideFlatP90']=sd.rounded(p90(side[:,2]-baseline))
    if spread>=.6 and ptilt<.6*pbase and ptilt<.45 and out.get('sidePlaneP90',1)<.5:
        out['assessment']='varying_bias'
    elif pbase<.4 and out.get('sideFlatP90',1)<.45:
        out['assessment']='near_constant_bias'
    else:out['assessment']='unresolved'
    return out


def evaluate(path,cache,focus):
    source=(sd.DATA/'rs-city-audit.json').read_bytes()
    rows=json.loads(source)['buildings']
    plans=[sh.Polygon(b['p'],b.get('ho'))for b in rows]
    if not np.all(sh.is_valid(plans)):raise ValueError('Invalid footprint')
    if len(set(b['id'] for b in rows))!=len(rows):raise ValueError('Duplicate id')
    dem=sd.Dem(sd.read(sd.DATA/'rimavska-sobota-dem.json'))
    bias=sd.read(sd.DATA/'rs-wall-alignment.json')['registration']['bias']
    h,v,stats,meta=sample(path,bias,plans)
    ground=sd.select_ground(h,bias,plans,dem,cache)
    wall=sd.walls(v,bias,dem)
    order=[j for j,b in enumerate(rows) if j in stats or b['id'] in focus]
    local=[rows[j]for j in order]
    rings=[plans[j]for j in order]
    records=sd.footprint_report(local,rings,ground,wall)
    sd.terrain_trials(records,local,rings,ground,wall,cache)
    sd.upper_checks(records,local,rings,h,bias,dem)
    for j,s in zip(order,records):
        s['voxels']=stats.get(j,{'near':0,'inside':0,'edge':0})
        s['registration']=sd.check_registration(s)
    digest=hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda:f.read(1048576),b''):digest.update(chunk)
    part_hash=digest.hexdigest()
    return dict(partSha256=part_hash,auditSha256=hashlib.sha256(source).hexdigest(),
                horizontalBiasXZ=bias,**meta,
                footprintsWithin12m=len(stats),footprintsWithVoxels=sum(s['inside']>0 for s in stats.values()),
                pavement=diagnose_run(ground),buildings=records)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('part',type=Path)
    parser.add_argument('--dmr',required=True,type=Path,help='Existing dmr52.py cache')
    parser.add_argument('--out',required=True,type=Path,help='New local diagnostic JSON')
    parser.add_argument('--focus',nargs='*',type=int,default=[],help='Also list uncovered IDs')
    args=parser.parse_args()
    if args.out.exists():parser.error('Choose an unused output path')
    result=evaluate(args.part,args.dmr,set(args.focus))
    with args.out.open('x') as out:json.dump(result,out,allow_nan=False,separators=(',',':'))
    print(json.dumps({k:v for k,v in result.items() if k!='buildings'},indent=2))


if __name__=='__main__':main()
