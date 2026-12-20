"""Align only repeated horizontal surfaces in the double exposure of pass 24.

Supply the pass archives, local DMR cache, original register_passes.py output
and a fresh output directory. Output is an overlay: a replacement index and
only changed binaries. Never modifies the baseline or the original SRF1.
"""
import argparse
from contextlib import ExitStack
import gzip
import hashlib
from io import BytesIO
import json
from pathlib import Path
import zipfile

import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
import shapely as sh

import part_datum as parts
import register_passes as rp
import scan_control as sc
import scan_datum as sd

STEP = sd.CELL


def pairs(xz, y):
    """Indices into exactly two disconnected flat patches in a 1.25 m cell."""
    key = np.floor(xz/sd.CELL).astype('i8') @ np.array([65536, 1])
    order = np.lexsort((y, key))
    _, first, count = np.unique(key[order], return_index=True, return_counts=True)
    lo = first[count == 2]
    return order[lo], order[lo+1]


def blocks(ground):
    # Both terrain references and the same XZ positions for both levels.
    a = ground[np.isfinite(ground).all(axis=1) & (ground[:,6]<=5.5)]
    i, j = pairs(a[:,:2], a[:,2])
    gap = a[j,2]-a[i,2]
    k = (gap>.63) & (gap<2.5)
    lower, upper = a[i[k]], a[j[k]]
    def selected(mask):
        return [sc._blocks(np.c_[v[:,:2], v[:,2:3]-v[:,3:5]][mask])
                for v in (lower, upper)]
    road = lower[:,6] <= 1.9
    return selected(road), selected(~road), len(lower)


def fit(train, relief):
    """Estimate separate DMR displacements, transfer both to game terrain."""
    lo, hi = train
    if len(lo)<6:
        return [None, None]
    xy = lo[:,:2]
    origin = np.floor(xy.min(axis=0)/STEP)*STEP-50
    w, h = np.ceil((xy.max(axis=0)+50-origin)/STEP).astype(int)+1
    if w*h>2_000_000:
        raise ValueError('Unexpected survey extent')
    j, i = np.indices((h,w))
    points = np.c_[i.ravel(), j.ravel()]*STEP+origin
    field = relief(*points.T).reshape(h,w)
    weight = gaussian_filter(np.isfinite(field).astype(float), 4/STEP)
    terrain = gaussian_filter(np.nan_to_num(field), 4/STEP)/np.maximum(.01,weight)
    grade = np.hypot(*np.gradient(terrain,STEP))
    d, idx = cKDTree(xy).query(points, k=min(len(xy),15))
    ok = (d[:,0]<35)&(d[:,4]<40)&(weight.ravel()>.7)&(grade.ravel()<=.06)
    ids = np.flatnonzero(ok)
    d = d[ids]
    values = np.c_[lo[:,3],hi[:,3]][idx[ids]]
    centre = np.median(values[:,:6],axis=1)
    kernel = np.maximum(0,1-(d/48)**2)**4
    for _ in range(3):
        weights = kernel[:,:,None]/np.maximum(1,abs(values-centre[:,None,:])/.2)
        centre = (weights*values).sum(axis=1)/weights.sum(axis=1)
    mad = np.nanmedian(np.where(d[:,:,None]<=40,abs(values-centre[:,None,:]),np.nan),axis=1)
    game = centre + terrain.ravel()[ids,None]
    ok[ids] = ((mad.max(axis=1)<.19)&(game.min(axis=1)>.45)&(centre.min(axis=1)>.45)
               &((centre[:,1]-centre[:,0])>.63)&((centre[:,1]-centre[:,0])<2.5))
    def fill(a):
        v = np.zeros(len(ok))
        v[ids] = a
        return v
    return [dict(x0=origin[0],z0=origin[1],width=w,height=h,step=STEP,valid=ok,
                 game=fill(game[:,k]),dmr=fill(centre[:,k])) for k in (0,1)]


def calibrate(ground, relief):
    road, side, count = blocks(ground)
    parity = np.floor(road[0][:,:2]/25).astype('i8').sum(axis=1)%2
    checks = []
    for fold in (0,1):
        trial = fit([v[parity!=fold] for v in road],relief)
        checks.append([sc._test(grid,v[parity==fold]) for grid,v in zip(trial,road)])
    grids = fit(road,relief)
    checks.append([sc._test(grid,v) for grid,v in zip(grids,side)])
    if not all(sc._passes(s) for check in checks for s in check):
        raise ValueError(f'Unsupported paired capture: {checks}')
    return grids, dict(pairs=count,holdouts=checks[:2],flank=checks[2])


def surfaces(h, bias, grids):
    # Require both levels to be broad and flat, with the predicted spacing.
    # A continuous wall or a single observation is never assigned a level.
    xy = (h[:,:2].astype(float)+.5)*sd.CELL-bias
    i,j = pairs(xy,h[:,2])
    xy = xy[i]
    dy = np.column_stack([sc.sample(grid,*xy.T) for grid in grids])
    y = np.c_[h[i,2],h[j,2]]
    keep = np.isfinite(dy).all(axis=1)&(abs(np.diff(y-dy,axis=1)[:,0])<=.23)
    xy, y, dy = xy[keep], y[keep], dy[keep]
    # At least six adjacent cells at each level, within 50 cm vertically.
    def supported(v):
        p = np.c_[xy,v*7.2]
        return cKDTree(p).query_ball_point(p,3.6,return_length=True)>=6
    ok = supported(y[:,0])&supported(y[:,1])
    return np.c_[xy,y,dy][ok]


def assignments(rows, x, z, y, bias):
    """Only original points in the source cell and near one plateau."""
    def key(x,z):
        return (np.floor((x+bias[0])/sd.CELL).astype('i8')*65536
                +np.floor((z+bias[1])/sd.CELL).astype('i8'))
    if len(rows)==0:
        return np.zeros(len(x),dtype='<i2')
    codes = key(*rows[:,:2].T)
    order = np.argsort(codes)
    target = key(x,z)
    idx = order[np.searchsorted(codes[order],target).clip(0,len(order)-1)]
    delta = abs(rows[idx,2:4]-y[:,None])
    side = delta.argmin(axis=1)
    good = (codes[idx]==target)&(delta.min(axis=1)<=.17)&(delta.max(axis=1)>.46)
    shift = np.where(good,np.rint(rows[idx,4+side]*100),0)
    if np.any(abs(shift)>1000):
        raise ValueError('Unexpected correction')
    return shift.astype('<i2')


def controls(source,cache,bias):
    patches = []
    for x,y,z,green,_ in parts.stream(source,bias):
        u,v = np.floor((x+bias[0])/sd.CELL),np.floor((z+bias[1])/sd.CELL)
        patches.append(sd.surfaces(x,y,z,green,u,v))
    h = np.vstack(patches)
    rows = sd.read(sd.DATA/'rs-city-audit.json')['buildings']
    plans = [sh.Polygon(row['p'],row.get('ho')) for row in rows]
    dem = sd.Dem(sd.read(sd.DATA/'rimavska-sobota-dem.json'))
    ground = sd.select_ground(h,bias,plans,dem,cache)
    grids, report = calibrate(ground,sc._relief(cache))
    return surfaces(h,bias,grids),report


def extend(source, cache, baseline, output):
    index = sd.read(baseline/'index.json')
    if 'paired' in index:
        raise ValueError('Expected the original single-level registration')
    bias = np.array(sd.read(sd.DATA/'rs-wall-alignment.json')['registration']['bias'])
    tiles = {t['file']: t for t in sd.read(sd.TILES/'index.json')['tiles']}
    paths = {int(n):source/f'pass{n}.zip' for n in index['passes']}
    for n,path in paths.items():
        with path.open('rb') as f:
            if hashlib.file_digest(f,'sha256').hexdigest()!=index['passes'][str(n)]['sha256']:
                raise ValueError(f'Original capture {n} has changed')
    rows,report = controls(paths[24],cache,bias)
    if not len(rows):
        raise ValueError('No paired surfaces')
    output.mkdir(parents=True,exist_ok=False)
    report.update(passNumber=24,surfacePairs=len(rows),added=0,tiles=0)
    with ExitStack() as stack:
        archives = {n:stack.enter_context(zipfile.ZipFile(p)) for n,p in paths.items()}
        for i,j in np.unique(np.floor((rows[:,:2]+bias)/80).astype(int),axis=0):
            name = f't_{i}_{j}.srf.gz'
            npz = f't_{i}_{j}.npz'
            if name not in tiles or npz not in archives[24].namelist():
                continue
            raw = gzip.decompress((sd.TILES/name).read_bytes())
            xyz,rgb,(x,z) = rp.details(raw,tiles[name],bias)
            idx = np.zeros(len(x),bool)
            # Exact 3D voxel keys and all graded colour bytes. Reject other
            # matching registered captures even where the old shift is zero.
            for n in [24]+[p for p in paths if p!=24]:
                if npz not in archives[n].namelist():
                    continue
                with np.load(BytesIO(archives[n].read(npz)),allow_pickle=False) as acc:
                    hit,_ = rp.match(acc,xyz,rgb,int(i),int(j))
                    idx[hit] = n==24
            arr = np.zeros(len(x),'<i2')
            if name in index['tiles']:
                old = index['tiles'][name]
                previous = gzip.decompress((baseline/(old['key'][:20]+'.bin.gz')).read_bytes())
                if rp.digest(previous)!=old['key'] or rp.digest(raw)!=old['source']:
                    raise ValueError(f'Baseline mismatch: {name}')
                arr[:] = np.frombuffer(previous,'<i2')
            idx &= arr==0
            shift = assignments(rows,x[idx],z[idx],xyz[1][idx],bias)
            if not np.any(shift):
                continue
            arr[idx] = shift
            report['added'] += int(np.count_nonzero(shift))
            report['tiles'] += 1
            buf = arr.tobytes()
            key = rp.digest(buf)
            (output/(key[:20]+'.bin.gz')).write_bytes(gzip.compress(buf,compresslevel=6,mtime=0))
            index['tiles'][name] = dict(source=rp.digest(raw),key=key,n=len(arr),
                changed=int(np.count_nonzero(arr)),minCm=int(arr.min()),maxCm=int(arr.max()))
    index['paired'] = report
    (output/'index.json').write_text(json.dumps(index,indent=2)+'\n')
    print(report)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('source','cache','baseline','output'):
        parser.add_argument(name,type=Path)
    opt = parser.parse_args()
    extend(opt.source,opt.cache,opt.baseline,opt.output)
