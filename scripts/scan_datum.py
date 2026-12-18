"""Read-only, building-by-building vertical datum diagnostics for Rimavská Sobota.

From project root, python -B scripts/scan_datum.py --out /tmp/rs-datum
Requires Python 3.10+, NumPy, scipy and Shapely 2. See accompanying notes.
The current review, building heights and thresholds are deliberately untouched.
"""
import argparse
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
import gzip
import hashlib
import json
from pathlib import Path
import struct
import sys
import time
import numpy as np
from scipy.spatial import cKDTree
import shapely as sh

# Import the exact audit terrain and SRF1 header, not a resampled DEM.
ROOT=Path.cwd()
sys.path.insert(0,str(ROOT/'scripts'))
from audit_returns import Dem, DATA, TILES, HEADER, read

CELL=1.25  # 64 x 64 patches per 80 m survey tile
BASE=.14  # game pavement datum, also used in import_airborne.py
REV='g1'

def decode(raw,tile,bias):
    magic,n,x0,y0,z0,sx,sy,sz,vs=HEADER.unpack_from(raw)
    if magic!=b'SRF1' or n!=tile['n'] or len(raw)!=HEADER.size+10*n:
        raise ValueError(f"Bad SRF1 file {tile['file']}")
    d=np.frombuffer(raw,'<u2',3*n,HEADER.size).reshape(3,n)
    x,y,z=[lo+np.cumsum(a,dtype=np.uint16)*(span/65535.)
           for a,lo,span in zip(d,(x0-bias[0],y0,z0-bias[1]),(sx,sy,sz))]
    r,g,b=np.frombuffer(raw,'u1',3*n,HEADER.size+6*n).reshape(3,n)
    vegetation=(g>1.08*r)&(g>1.10*b)
    return x,y,z,vegetation

def surfaces(x,y,z,vegetation,cx,cz):
    """Split disconnected vertical runs per cell before testing planarity.

    Keep *all* broad horizontal supports, even ones well below or above the
    DEM. Squared smaller horizontal singular value rejects narrow walls,
    while the vertical limit rejects wall returns crossing the pavement.
    No expected model height, attenuation or DEM-centred clipping here.
    """
    if not len(x):return np.empty((0,5),np.float32)
    key=cx.astype('i8')*65536+cz.astype('i8')
    packed=(key<<16)+np.rint((y+128)*200).astype('i8')
    order=np.argsort(packed)
    K=key[order];Y=y[order]
    starts=np.r_[0,np.flatnonzero((K[:-1]!=K[1:]) | (np.diff(Y)>.27))+1]
    n=np.diff(np.r_[starts,len(order)])
    valid=(n>=5)&(Y[starts+n-1]-Y[starts]<=.34)
    if not valid.any():return np.empty((0,5),np.float32)
    s=starts[valid];cnt=n[valid]
    ix=order[s]
    mid=(Y[s+(cnt-1)//2]+Y[s+cnt//2])*.5
    def avg(a):
        return np.add.reduceat(a,starts)[valid]/cnt
    X=x[order];Z=z[order]
    ex,ez=avg(X),avg(Z)
    vx,vz,cov=avg(X*X)-ex*ex,avg(Z*Z)-ez*ez,avg(X*Z)-ex*ez
    varmin=(vx+vz-np.hypot(vx-vz,2*cov))/2
    m=(varmin>.024)&(avg(vegetation[order])<.36)
    return np.column_stack((cx[ix][m],cz[ix][m],mid[m],cnt[m],varmin[m])).astype('f')

def verticals(x,y,z,vegetation,cx,cz):
    """Lower and upper extent of vertically continuous columns.

    Half-cell columns are split at 0.53 m empty gaps. Only substantial,
    near-continuous vertical runs survive; disconnected roof/ground
    points alone therefore never establish a facade tie.
    """
    if not len(x):return np.empty((0,5),np.float32)
    key=cx.astype('i8')*65536+cz.astype('i8')
    packed=(key<<16)+np.rint((y+128)*200).astype('i8')
    order=np.argsort(packed);Y=y[order];K=key[order]
    s=np.r_[0,np.flatnonzero((K[:-1]!=K[1:]) | (np.diff(Y)>.53))+1]
    n=np.diff(np.r_[s,len(order)])
    lo,hi=Y[s],Y[s+n-1]
    k=(hi-lo>=2.2)&(n>=11)&(np.add.reduceat(vegetation[order],s)<.15*n)
    ix=order[s[k]]
    return np.column_stack((cx[ix],cz[ix],lo[k],hi[k],n[k])).astype('f')

def extract(cache,workers):
    index=read(TILES/'index.json')
    bias=read(DATA/'rs-wall-alignment.json')['registration']['bias']
    if sum(t['n'] for t in index['tiles'])!=index['totalSurfels']:
        raise ValueError('Index count mismatch')
    native=json.dumps([REV,index['tiles'],bias],sort_keys=True)
    identity=hashlib.sha256(native.encode()).hexdigest()
    f=cache/'patches.npz'
    if f.exists():
        with np.load(f) as a:
            if str(a['identity'])==identity:return a['h'],a['v'],bias
    def tile(t):
        with gzip.open(TILES/t['file'],'rb') as stream:x,y,z,green=decode(stream.read(),t,bias)
        u=(x+bias[0])/CELL;v=(z+bias[1])/CELL
        return (surfaces(x,y,z,green,np.floor(u),np.floor(v)),
                verticals(x,y,z,green,np.floor(u*2),np.floor(v*2)))
    H=[];V=[];start=time.time()
    with ThreadPoolExecutor(workers) as executor:
        for i,(h,v) in enumerate(executor.map(tile,index['tiles']),1):
            H.append(h);V.append(v)
            if i%100==0:print(f"{i}/{len(index['tiles'])} tiles, {time.time()-start:.1f} s",flush=True)
    h=np.vstack(H);v=np.vstack(V)
    # Rare cross-tile edge cells may duplicate a support. Downstream
    # summaries always count independent cells, never raw samples.
    np.savez(f,identity=identity,h=h,v=v)
    print(index['totalSurfels'],'surfels;',len(h),'flat supports;',len(v),'wall runs',flush=True)
    return h,v,bias

def road_points():
    """Survey controls on the original mapped street centre lines.
    Exclude bridges, where two valid terrain layers may cross.
    """
    roads=read(DATA/'rimavska-sobota-osm.json')['roads']
    west=read(ROOT/'src/data/sobotka-roads.json')
    for item in west['adjustments']:roads[item['id']]['p']=item['p']
    roads.extend(west['roads'])
    out=[]
    for r in roads:
        if r.get('bridge') or len(r['p'])<2:continue
        p=np.array(r['p'])
        for a,b in zip(p,p[1:]):
            n=max(1,int(np.ceil(np.linalg.norm(a-b)/.9)))
            out.append(np.linspace(a,b,n,endpoint=False))
    return np.vstack(out)

def select_ground(all_h,bias,plans,dem,cache):
    # Sampling at the cell centre, horizontal registration applied once.
    xz=(all_h[:,:2].astype(float)+.5)*CELL-bias
    y=all_h[:,2].astype(float)
    outside=np.ones(len(y),bool)
    buildings=sh.STRtree(plans)
    for i in range(0,len(y),65000):
        j=buildings.query(sh.points(xz[i:i+65000]),predicate='dwithin',distance=1.15)[0]
        outside[i+j]=False
    xy=xz[outside];h=y[outside]
    game=dem.height(*xy.T)+BASE
    # The 4 m GKÚ bare earth grid is *only* a separate validation. It
    # never determines which of several heights is kept.
    reference=np.full(len(h),np.nan)
    if cache:
        from dmr52 import control
        ground=control(cache)
        zero=read(DATA/'rimavska-sobota-dem.json')['center_m']
        for i in range(0,len(h),100000):
            s=slice(i,i+100000)
            reference[s]=ground(*xy[s].T)-zero
    # Neighbour count in XZY, not merely point density. A 3.6 m patch
    # spanning <.5 m of local relief suppresses roofs of parked cars.
    points=np.column_stack((xy,h*7.2))
    tree=cKDTree(points)
    support=tree.query_ball_point(points,3.6,return_length=True)
    del tree,points
    keep=support>=6
    xy=xy[keep]
    street=cKDTree(road_points()).query(xy,k=1)[0]
    return np.column_stack((xy,h[keep],game[keep],reference[keep],support[keep],street))

def robust(a):
    med=float(np.median(a))
    return med, float(np.median(np.abs(a-med))),float(np.quantile(np.abs(a-med),.9))

def rounded(x):
    return round(float(x),3) if np.isfinite(x) else None

def independent(a):
    """One local height per cell, retaining a multiple-layer warning."""
    if not len(a):return a,0,0
    key=np.floor(a[:,0]/CELL).astype('i8')*65536+np.floor(a[:,1]/CELL).astype('i8')
    order=np.lexsort((a[:,2],key))
    u,starts,n=np.unique(key[order],return_index=True,return_counts=True)
    spread=a[order[starts+n-1],2]-a[order[starts],2]
    double=spread>=.63
    return a[order[starts[~double]]],int(double.sum()),int(len(starts))

def diagnose(a):
    """Read-only classification. No building height or existing review flag
    is an input. An alternate band must be spatially supported; never pick
    the layer which happens to make the current building look right.
    """
    v,twins,n=independent(a)
    out={'status':'sparse','cells':n,'multiCells':twins}
    if n>=8 and twins>=max(4,n*.08):
        out['status']='layered'
        return out
    if len(v)<16:return out
    # Different sides of the footprint and every 5 m block provide
    # independent checks. Width prevents a narrow contour alone passing.
    blocks=np.floor(v[:,:2]/5).astype('i8')
    key=blocks[:,0]*65536+blocks[:,1]
    ids=np.unique(key)
    if len(ids)<4 or np.ptp(v[:,:2],axis=0).max()<6:return out
    core=v[:,6]<=1.9
    near=(v[:,6]>1.9)&(v[:,6]<=5.5)
    d=v[:,2]-v[:,3]
    med,mad,p90=robust(d)
    out.update(blocks=len(ids),streetCells=int(core.sum()),edgeCells=int(near.sum()),
               delta=rounded(med),mad=rounded(mad),p90=rounded(p90))
    if core.sum()>=5:out['streetDelta']=rounded(np.median(d[core]))
    if near.sum()>=5:out['edgeDelta']=rounded(np.median(d[near]))
    if core.sum()>=5 and near.sum()>=5:
        out['crossError']=rounded(abs(np.median(d[core])-np.median(d[near])))
    # Same horizontal supports, compared to independently sampled natural
    # terrain and to the game. The two deltas answer different questions.
    ok=np.isfinite(v[:,4])
    if ok.sum()>=.9*len(v):
        offset,dmad,dp90=robust(v[ok,2]-v[ok,4])
        out.update(dmrDelta=rounded(offset),dmrMad=rounded(dmad),dmrP90=rounded(dp90),
                   dmrMinusGame=rounded(np.median(v[ok,4]-v[ok,3])))
    q=np.sort(d)
    gaps=np.flatnonzero(np.diff(q)>.52)+1
    if any(min(i,len(q)-i)>=max(5,.12*len(q)) for i in gaps):
        out['status']='split'
    elif mad>.19 or p90>.42 or out.get('crossError',0)>.31:
        out['status']='variable'
    elif core.sum()<5 and len(v)<35:
        out['status']='sparse'
    else:
        out['status']='shifted' if abs(med)>=.75 else ('aligned' if abs(med)<=.35 else 'intermediate')
    return out

def wall_tie(s,columns):
    """Check that the facade *base* shares the outdoor ground shift.
    No roof assumption. Count a narrow column once. The lower edge is
    one-sided because occlusion and street furniture can hide the base.
    """
    if 'delta' not in s or len(columns)<6:return
    q=columns[:,2]-columns[:,4]
    target=s['delta']
    near=(q>=target-.33)&(q<=target+.5)
    below=q<target-.58
    a=columns[near]
    if not len(a):return
    keys=np.floor(a[:,:2]/2)
    span=np.ptp(a[:,:2],axis=0).max()
    s.update(wallCols=len(a),wallSpan=rounded(span),wallBlocks=len(np.unique(keys,axis=0)),
             lowerWallCols=int(below.sum()),wallFootDelta=rounded(np.median(q[near])))
    if len(a)>=7 and span>=5 and s['wallBlocks']>=4 and below.sum()<=max(1,len(a)*.06):
        s['footTie']=True

def restrict(poly,xyz,tree,r):
    x,z,u,v=poly.bounds
    mid=np.array([(u+x)/2,(z+v)/2])
    ix=tree.query_ball_point(mid,np.hypot(u-x,v-z)/2+r)
    local=xyz[ix]
    return local[sh.dwithin(poly.boundary,sh.points(local[:,:2]),r)]

def walls(v,bias,dem):
    points=(v[:,:2].astype(float)+.5)*(CELL*.5)-bias
    return np.column_stack((points,v[:,2:4],dem.height(*points.T)+BASE))

def footprint_report(rows,plans,ground,wall):
    gtree=cKDTree(ground[:,:2])
    wtree=cKDTree(wall[:,:2])
    records=[]
    for i,(b,poly) in enumerate(zip(rows,plans)):
        a=restrict(poly,ground,gtree,12)
        s=diagnose(a)
        s['id']=b['id']
        wall_tie(s,restrict(poly,wall,wtree,.79))
        records.append(s)
    return records

def upper_checks(records,rows,plans,h,bias,dem):
    """Compare with independent airborne observations of flat upper faces.
    Do not use the game model or expect a roof to be visible from street
    level. A BU height is a secondary cross-check, never a registration.
    """
    from airborne_audit import cloud
    xyz,region=cloud()
    air=cKDTree(xyz[:,[0,2]])
    bu=read(DATA/'rs-bu.json')
    xy=(h[:,:2].astype(float)+.5)*CELL-bias
    ground=dem.height(*xy.T)+BASE
    k=h[:,2]>ground+1.6
    patches=np.column_stack((xy[k],h[k,2],ground[k]))
    stree=cKDTree(patches[:,:2])
    for s,b,poly in zip(records,rows,plans):
        if 'delta' not in s:continue
        x,z,u,v=poly.bounds
        ix=stree.query_ball_point([(u+x)/2,(z+v)/2],np.hypot(u-x,v-z)/2)
        if len(ix)<3:continue
        p=patches[ix]
        inset=poly.buffer(-1.15)
        k=sh.contains_xy(inset,*p[:,:2].T)
        g=p[k]
        g,twins,n=independent(g)
        if len(g)<3:continue
        s['upperCells']=len(g)
        s['upperMultiCells']=twins
        ref=bu.get(str(b['id']))
        if ref and ref['iou']>=.85 and ref.get('h'):
            # Store a signed difference only. A roof surface can be
            # lower than the official maximum and the base may differ.
            residual=g[:,2]-g[:,3]-ref['h']
            s['buRoofDelta']=rounded(np.percentile(residual,90))
        if not region.intersects(poly):continue
        hits=[]
        for (x,z,y,y0),near in zip(g,air.query_ball_point(g[:,:2],.91)):
            if len(near)<4:continue
            heights=xyz[near,1]
            if np.ptp(np.percentile(heights,[10,90]))>.38:continue
            ref=np.median(heights)
            if ref-y0>2.2:hits.append([x,z,y-ref])
        if len(hits)>=3:
            hits=np.array(hits)
            delta,mad,p90=robust(hits[:,2])
            s.update(airCells=len(hits),airBlocks=len(np.unique(np.floor(hits[:,:2]/2),axis=0)),
                     airDelta=rounded(delta),airMad=rounded(mad),airP90=rounded(p90))

def terrain_trial(a,wall,ref,reference_y):
    """Test a local translation in the official Bpv datum only.

    Freeze the shift from alternating 5 m pavement blocks before
    looking at a separate control subset or full-height wall runs.
    DMR residuals do not depend on the coarser, smoothed game terrain.
    A BU tie is weaker than a matched airborne roof point. Never export
    a trial to the game, and never infer an entire source track shift.
    """
    if not ref or ref.get('iou',0)<.85 or not ref.get('h'):return
    v,twins,n=independent(a)
    if n<36 or twins:return
    v=v[np.isfinite(v[:,4])]
    if len(v)<.9*n:return
    blocks=np.floor(v[:,:2]/5).astype(int)
    is_fit=(blocks[:,0]+blocks[:,1])%2==0
    if min(is_fit.sum(),(~is_fit).sum())<12:return
    if any(len(np.unique(b,axis=0))<3 for b in (blocks[is_fit],blocks[~is_fit])):return
    df=v[:,2]-v[:,4]
    delta,mad,p90=robust(df[is_fit])
    if abs(delta)<.75 or mad>.18 or p90>.39:return
    err=np.quantile(abs(df[~is_fit]-delta),.9)
    if err>.4:return
    x,z,lo,hi=wall[:,:4].T
    if len(lo)<12:return
    base=reference_y(x,z)
    if np.isfinite(base).sum()<.95*len(lo):return
    lows=lo-base-delta
    highs=hi-base-delta-ref['h']
    foot=np.abs(lows)<.5
    ties=foot&(np.abs(highs)<.65)
    stats=dict(fitCells=int(is_fit.sum()),holdoutCells=int((~is_fit).sum()),
               groundBiasBpv=rounded(delta),holdoutP90=rounded(err),
               footColumns=int(foot.sum()),tiedColumns=int(ties.sum()),
               lowerColumns=int((lows<-.55).sum()),higherColumns=int((highs>.73).sum()))
    # Unexplained columns below ground and significant above-BU surfaces
    # are vetoes, even if an apparently excellent wall tie exists elsewhere.
    if stats['lowerColumns']>1 or stats['higherColumns']>2:
        stats['result']='conflicting_columns'
    elif (ties.sum()<10 or ties.sum()<.65*foot.sum()
          or np.ptp(wall[ties,:2],axis=0).max()<7
          or len(np.unique(np.floor(wall[ties,:2]/2),axis=0))<5):
        stats['result']='insufficient_upper_control'
    else:
        stats.update(result='bpv_trial_only',trialOffsetBpv=rounded(-delta),
                     wallFootMedian=rounded(np.median(lows[foot])),
                     wallTopMedian=rounded(np.median(highs[foot])),
                     refHeight=ref['h'],iou=ref['iou'])
    return stats

def terrain_trials(records,rows,plans,ground,wall,cache):
    from dmr52 import control
    dmr=control(cache)
    zero=read(DATA/'rimavska-sobota-dem.json')['center_m']
    def reference_y(x,z):return dmr(x,z)-zero
    bu=read(DATA/'rs-bu.json')
    gtree=cKDTree(ground[:,:2])
    wtree=cKDTree(wall[:,:2])
    for s,b,poly in zip(records,rows,plans):
        if abs(s.get('dmrDelta',0))<.7:continue
        ref=bu.get(str(b['id']))
        trial=terrain_trial(restrict(poly,ground,gtree,12),restrict(poly,wall,wtree,.79),ref,reference_y)
        if trial:s['bpvTrial']=trial

def check_registration(s):
    """A proposal is diagnostic only and tied to the measured neighbourhood.
    Do not propagate to a tile or to an individual source scan: SRF1 lacks
    per-return survey IDs. Independent elevated ties are mandatory.
    """
    if s['status']!='shifted':return 'ground_not_displaced_or_uncertain'
    if s['multiCells'] or s['cells']<36:return 'weak_or_multiple_ground'
    if s.get('crossError',1)>.25 or min(s['streetCells'],s['edgeCells'])<8:
        return 'no_street_holdout'
    if not s.get('footTie'):return 'no_continuous_wall_tie'
    if 'dmrDelta' not in s:return 'no_independent_terrain'
    if abs(s['dmrMinusGame'])>.4:return 'terrain_bias_possible'
    if s['dmrP90']>.44 or abs(s['dmrDelta']-s['delta'])>.35:
        return 'terrain_disagreement'
    if s.get('airCells',0)<6 or s.get('airBlocks',0)<3:
        return 'no_elevated_control'
    if s['upperMultiCells'] or s['airP90']>.36 or abs(s['airDelta']-s['delta'])>.32:
        return 'elevated_control_disagrees'
    # Fit street only, check with separate verge and elevated samples.
    proposed=-s['streetDelta']
    if max(abs(x+proposed) for x in [s['edgeDelta'],s['airDelta'],s['dmrDelta']])>.36:
        return 'holdout_disagrees'
    s['testOffsetY']=rounded(proposed)
    return 'local_trial_only'

def describe(records):
    counts=Counter(s['status'] for s in records)
    tested=sum(counts[k] for k in ('aligned','intermediate','shifted'))
    def share(n,total):
        return round(n/total*100,2) if total else None
    return {'buildings':len(records),'status':dict(counts),'stable':tested,
            'shiftedPctOfAll':share(counts['shifted'],len(records)),
            'shiftedPctOfStable':share(counts['shifted'],tested),
            'withWallTie':sum(bool(s.get('footTie')) for s in records),
            'withDmr':sum('dmrDelta' in s for s in records),
            'dmrNearWhileGameShifted':sum(s['status']=='shifted' and abs(s.get('dmrDelta',1))<=.5 for s in records),
            'dmrAlsoShifted':sum(s['status']=='shifted' and abs(s.get('dmrDelta',0))>=.75 for s in records),
            'bpvTrials':dict(Counter(s['bpvTrial']['result'] for s in records if 'bpvTrial' in s)),
            'withAirborne':sum('airDelta' in s for s in records),
            'registration':dict(Counter(s['registration'] for s in records if s['status']=='shifted'))}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,required=True,help='separate diagnostics directory')
    parser.add_argument('--dmr',type=Path,help='optional local DMR cache prepared by dmr52.py')
    parser.add_argument('--workers',type=int,default=2)
    args=parser.parse_args()
    args.out.mkdir(exist_ok=True,parents=True)
    survey=DATA/'rs-city-audit.json'
    audit=survey.read_bytes()
    rows=json.loads(audit)['buildings']
    if len(set(b['id'] for b in rows))!=len(rows):raise ValueError('Duplicate row')
    plans=[sh.Polygon(b['p'],b.get('ho'))for b in rows]
    if not np.all(sh.is_valid(plans)):raise ValueError('Invalid footprint')
    dem=Dem(read(DATA/'rimavska-sobota-dem.json'))
    h,v,bias=extract(args.out,args.workers)
    ground=select_ground(h,bias,plans,dem,args.dmr)
    wall=walls(v,bias,dem)
    records=footprint_report(rows,plans,ground,wall)
    if args.dmr:terrain_trials(records,rows,plans,ground,wall,args.dmr)
    upper_checks(records,rows,plans,h,bias,dem)
    for s in records:
        s['registration']=check_registration(s)
    # First access to existing review results, used solely for breakdown.
    flagged=[s for b,s in zip(rows,records) if 'higher_points' in b['flags']]
    report={'sourceSha256':hashlib.sha256(audit).hexdigest(),
            'controls':'SRF1 + centre airborne'+(' + GKÚ DMR 5.0 (WCS, 4 m)' if args.dmr else ''),
            'surfels':read(TILES/'index.json')['totalSurfels'],
            'flatPatches':len(h),'outsideSupports':len(ground),'verticalRuns':len(v),
            'all':describe(records),'higherPoints':describe(flagged)}
    print(json.dumps(report,indent=2))
    report['buildings']=records
    (args.out/'datum-report.json').write_text(json.dumps(report,separators=(',',':'),allow_nan=False)+'\n')

if __name__=='__main__':main()
