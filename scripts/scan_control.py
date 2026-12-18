"""Estimate one local vertical control field per unmerged checkpoint.

From the project root:
  python -B scripts/scan_control.py pass24.zip --dmr /path/to/cache --out grid24.json

Registration is applied once when reading the source. Query sample() at the
registered (X,Z) in metres, i.e. (rawX+.428,rawZ+.236) in this survey.
Subtract the result from observed Y only where finite. Flanking controls
and 25 m checkerboard holdouts are never used to set per-pass parameters.
No building heights, review counts or facade colours enter the fit.
"""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree
import shapely as sh

import part_datum as pd
import scan_datum as sd

STEP=5.0
REFERENCES=('game','dmr')


def controls(path,cache):
    """Return registered outdoor surfaces, unweighted by raw scan density."""
    bias=sd.read(sd.DATA/'rs-wall-alignment.json')['registration']['bias']
    patches=[]
    for x,y,z,green,_ in pd.stream(path,bias):
        u,v=np.floor((x+bias[0])/sd.CELL),np.floor((z+bias[1])/sd.CELL)
        patches.append(sd.surfaces(x,y,z,green,u,v))
    rows=sd.read(sd.DATA/'rs-city-audit.json')['buildings']
    plans=[sh.Polygon(b['p'],b.get('ho')) for b in rows]
    dem=sd.Dem(sd.read(sd.DATA/'rimavska-sobota-dem.json'))
    return sd.select_ground(np.vstack(patches),bias,plans,dem,cache)


def _blocks(points):
    """One vote per 5 m block with at least three independent surfaces."""
    if len(points)==0:return np.empty((0,4))
    ij=np.floor(points[:,:2]/5).astype('i8')
    key=ij[:,0]*65536+ij[:,1]
    order=np.argsort(key,kind='stable')
    starts=np.flatnonzero(np.diff(key[order]))+1
    return np.array([np.median(points[g],axis=0)
                     for g in np.split(order,starts) if len(g)>=3]).reshape(-1,4)


def _simple(ground):
    # Reject the entire location when two pavement levels occupy an XY
    # cell. Never choose between layers by closeness to a model surface.
    a=ground[np.isfinite(ground).all(axis=1)&(ground[:,6]<=5.5)]
    if not len(a):return np.empty((0,4)),np.empty((0,4)),np.empty((0,2))
    clean,_,_=sd.independent(a)
    def key(q):
        u,v=np.floor(q[:,:2].T/sd.CELL).astype('i8')
        return u*65536+v
    ambiguous=np.unique(a[~np.isin(key(a),key(clean)),:2],axis=0)
    # Columns 3 and 4 are game pavement (DEM + .14) and DMR 5.0 Bpv
    # relative to the project origin. Both must be present in each vote.
    data=np.c_[clean[:,:2],clean[:,2:3]-clean[:,3:5]]
    return _blocks(data[clean[:,6]<=1.9]),_blocks(data[clean[:,6]>1.9]),ambiguous


def _relief(cache):
    # The 4 m raster can describe differences across embankments not
    # captured by the coarser game DEM, notably west of the river.
    from dmr52 import control
    dmr=control(cache)
    data=sd.read(sd.DATA/'rimavska-sobota-dem.json')
    dem=sd.Dem(data)
    def difference(x,z):
        return dmr(x,z)-data['center_m']-dem.height(x,z)-sd.BASE
    return difference


def _terrain_guard(grid,values,ok,xy,relief):
    """Include the independently known terrain step between the two datums.

    Smooth the raster difference over one GKÚ raster pitch to avoid
    imprinting small earthwork edges on vertical structures. Reject steep
    gradients, coverage gaps and poorly agreeing estimates. The road-only
    predictor retains 25% weight and is never moved more than 39 cm.
    """
    from scipy.ndimage import gaussian_filter
    difference=relief(*xy.T).reshape(grid['height'],grid['width'])
    sigma=4/grid['step']
    weight=gaussian_filter(np.isfinite(difference).astype(float),sigma)
    field=gaussian_filter(np.nan_to_num(difference),sigma)/np.maximum(weight,.01)
    slope=np.hypot(*np.gradient(field,grid['step'])).ravel()
    delta=field.ravel()+values[:,1]-values[:,0]
    ok &= (weight.ravel()>.7)&(slope<.06)&(abs(delta)<.75)
    values[:,0]+=.75*np.clip(delta,-.52,.52)
    ok &= abs(values[:,0])>.45


def _fit(anchors,ambiguous,relief=None):
    if len(anchors)<5:return None
    lo=np.floor(anchors[:,:2].min(axis=0)/STEP).astype(int)-9
    hi=np.ceil(anchors[:,:2].max(axis=0)/STEP).astype(int)+9
    width,height=map(int,hi-lo+1)
    if width*height>2_000_000:raise ValueError('Coordinates outside the survey')
    grid=dict(x0=float(lo[0]*STEP),z0=float(lo[1]*STEP),step=STEP,width=width,height=height)
    j,i=np.indices((height,width))
    xy=np.c_[i.ravel()+lo[0],j.ravel()+lo[1]]*STEP
    # Demand nearby evidence before estimating. An isolated control can
    # neither extend support more than 35 m nor resolve stacked returns.
    tree=cKDTree(anchors[:,:2])
    d=tree.query(xy,k=[1,5])[0]
    ok=(d[:,0]<=35)&(d[:,1]<=40)
    if len(ambiguous):
        ok &= cKDTree(ambiguous).query(xy,k=[3])[0][:,0]>18
    values=np.zeros((len(xy),2))
    idx=np.flatnonzero(ok)
    for start in range(0,len(idx),8192):
        ii=idx[start:start+8192]
        dist,ids=tree.query(xy[ii],k=min(len(anchors),30))
        # Smooth compact kernel. Reweight around the local estimate,
        # limiting isolated pavement/rooftop outliers to a 20 cm influence.
        w=np.maximum(0,1-(dist/48)**2)**4
        y=anchors[ids,2:]
        centre=np.nanmedian(np.where(dist[:,:,None]<=40,y,np.nan),axis=1)
        for _ in range(3):
            residual=y-centre[:,None,:]
            weights=w[:,:,None]/np.maximum(1,abs(residual)/.20)
            centre=(weights*y).sum(axis=1)/weights.sum(axis=1)
        values[ii]=centre
        # Both independent references must support a real shift. Avoid
        # regions with uncertain local relief, a sign split or minimal bias.
        mad=np.nanmedian(np.where(dist[:,:,None]<=40,abs(y-centre[:,None,:]),np.nan),axis=1)
        ok[ii]&=(mad[:,0]<=.30)&(mad[:,1]<=.19)&(np.abs(centre).min(axis=1)>=.45)
        ok[ii]&=centre[:,0]*centre[:,1]>0
    if relief is not None:_terrain_guard(grid,values,ok,xy,relief)
    values[~ok]=0
    grid.update(game=values[:,0].round(4),dmr=values[:,1].round(4),valid=ok)
    return grid


def sample(grid,x,z,reference='game'):
    """Bilinear signed bias in metres, NaN where evidence is insufficient."""
    if reference not in REFERENCES:raise ValueError(reference)
    x,z=np.broadcast_arrays(np.asarray(x,float),np.asarray(z,float))
    out=np.full(x.shape,np.nan)
    if grid is None or not grid.get('report',{}).get('accepted',True):return out
    u=(x-grid['x0'])/grid['step']
    v=(z-grid['z0'])/grid['step']
    inside=(u>=0)&(u<grid['width']-1)&(v>=0)&(v<grid['height']-1)
    if not inside.any():return out
    u,v=u[inside],v[inside]
    i=np.floor(u).astype(int)
    j=np.floor(v).astype(int)
    t,s=u-i,v-j
    n=grid['width']
    a=j*n+i
    good=np.asarray(grid['valid'],bool)
    valid=good[a]&good[a+1]&good[a+n]&good[a+n+1]
    h=np.asarray(grid[reference],float)
    b=(1-s)*(h[a]*(1-t)+h[a+1]*t)+s*(h[a+n]*(1-t)+h[a+n+1]*t)
    out[inside]=np.where(valid,b,np.nan)
    return out


def _test(grid,blocks):
    q=np.column_stack([sample(grid,*blocks[:,:2].T,k) for k in REFERENCES])
    ok=np.isfinite(q).all(axis=1)
    stats=dict(total=len(q),supported=int(ok.sum()))
    if np.any(ok):
        for j,k in enumerate(REFERENCES):
            raw=blocks[ok,2+j]
            resid=raw-q[ok,j]
            stats[k]=dict(beforeP90=sd.rounded(np.quantile(abs(raw),.9)),
                          p50=sd.rounded(np.median(abs(resid))),
                          p90=sd.rounded(np.quantile(abs(resid),.9)),
                          medianBias=sd.rounded(np.median(raw)))
    return stats


def _passes(test):
    if test['supported']<max(20,.35*test['total']):return False
    return all(test[k]['p90']<limit and test[k]['p90']<.60*test[k]['beforeP90']
               for k,limit in zip(REFERENCES,(.60,.35)))


def estimate(ground,terrain_cache=None):
    """Build and cross-validate a JSON-compatible grid from select_ground()."""
    ground=np.asarray(ground,float)
    if ground.ndim!=2 or ground.shape[1]!=7:raise ValueError('Expected select_ground Nx7')
    anchors,side,ambiguous=_simple(ground)
    relief=_relief(terrain_cache) if terrain_cache is not None else None
    parity=np.floor(anchors[:,:2]/25).astype('i8').sum(axis=1)%2
    checks=[]
    for fold in (0,1):
        train=anchors[parity!=fold]
        trial=_fit(train,ambiguous,relief)
        checks.append(_test(trial,anchors[parity==fold]))
    grid=_fit(anchors,ambiguous,relief)
    flank=_test(grid,side)
    accepted=all(_passes(s) for s in checks+[flank])
    report=dict(accepted=accepted,terrainGuard=relief is not None,roadBlocks=len(anchors),sideBlocks=len(side),
                layeredCells=len(ambiguous),holdouts=checks,flank=flank)
    if grid is None:
        return dict(x0=0,z0=0,step=STEP,width=0,height=0,game=[],dmr=[],valid=[],report=report)
    if not accepted:grid['valid'][:]=False
    report['validNodes']=int(grid['valid'].sum())
    for k in REFERENCES:grid[k]=grid[k].tolist()
    grid['valid']=grid['valid'].astype('u1').tolist()
    grid['report']=report
    return grid


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('--dmr',required=True,type=Path)
    parser.add_argument('--terrain',action='store_true',help='Use local raster relief with a slope guard')
    parser.add_argument('--out',required=True,type=Path)
    args=parser.parse_args()
    grid=estimate(controls(args.source,args.dmr),args.dmr if args.terrain else None)
    with args.source.open('rb') as f:
        digest=hashlib.sha256()
        for chunk in iter(lambda:f.read(1<<20),b''):digest.update(chunk)
        grid['sourceSha256']=digest.hexdigest()
    args.out.write_text(json.dumps(grid,allow_nan=False,separators=(',',':'))+'\n')
    print(grid['report'])
