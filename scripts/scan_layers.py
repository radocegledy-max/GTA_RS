"""Diagnose repeated vertical layers in registered SRF1 data. Read-only."""
import argparse, csv, gzip, hashlib, json, sys
from collections import Counter
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
import shapely as sh
from shapely import STRtree
sys.path.insert(0,str(Path(__file__).resolve().parent))
from audit_returns import Dem, DATA, TILES, HEADER, read

def review_data(audit=DATA/'rs-city-audit.json'):
    raw=audit.read_bytes()
    rows=json.loads(raw)['buildings']
    plans=[sh.Polygon(b['p'],b.get('ho')) for b in rows]
    review=[i for i,b in enumerate(rows) if b['status']=='review']
    return rows,plans,review,hashlib.sha256(raw).hexdigest()

def fingerprints():
    """Detect regenerated tiles even if their point counts and index stay constant."""
    paths=(TILES/'index.json', DATA/'rimavska-sobota-dem.json', DATA/'rs-wall-alignment.json',
           DATA/'rimavska-sobota-osm.json', DATA.parents[1]/'src/data/sobotka-roads.json',
           DATA.parents[1]/'src/data/garage-grade.json', DATA.parents[1]/'src/data/sobotka-dem.json',
           DATA.parents[1]/'src/data/south-dem.json')
    result={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    digest=hashlib.sha256()
    for tile in read(paths[0])['tiles']:
        digest.update(tile['file'].encode('utf-8'))
        digest.update(hashlib.sha256((TILES/tile['file']).read_bytes()).digest())
    result['tiles']=digest.hexdigest()
    return result

def extract(folder,rows,plans,review,version,inputs):
    """Match the audit exactly, including cells, holes and merged tile edges.
    Retain the native index of each surfel within its nominal SRF1 file.
    """
    folder.mkdir(exist_ok=True,parents=True)
    index=read(TILES/'index.json')
    bias=read(DATA/'rs-wall-alignment.json')['registration']['bias']
    identity=hashlib.sha256(json.dumps([version,inputs,'v2']).encode()).hexdigest()
    marker=folder/'ready.json'
    if (marker.is_file() and read(marker).get('identity')==identity
        and all((folder/f"{rows[j]['id']}.npy").exists() for j in review)):return
    dem=Dem(read(DATA/'rimavska-sobota-dem.json'))
    tree=STRtree([plans[j] for j in review])
    pending={j:[] for j in review}
    for t,tile in enumerate(index['tiles']):
        with gzip.open(TILES/tile['file'],'rb') as stream:
            magic,n,x0,y0,z0,sx,sy,sz,_=HEADER.unpack(stream.read(HEADER.size))
            if magic!=b'SRF1' or n!=tile['n']:raise ValueError(tile['file'])
            x0-=bias[0];z0-=bias[1]
            hits=tree.query(sh.box(x0,z0,x0+sx,z0+sz))
            if not len(hits):continue
            raw=stream.read()
        if len(raw)!=10*n:raise ValueError(tile['file'])
        d=np.frombuffer(raw,'<u2',3*n).reshape(3,n)
        x,y,z=[lo+np.cumsum(a,dtype=np.uint16)*(span/65535.)
               for a,lo,span in zip(d,(x0,y0,z0),(sx,sy,sz))]
        red,green,blue=np.frombuffer(raw,'u1',3*n,6*n).reshape(3,n)
        for k in hits:
            j=review[k]; b=rows[j]; p=plans[j]
            top=b.get('structureTop',b['top'])+b['baseY']
            a,c,r,s=p.bounds
            ix=np.flatnonzero((x>a)&(x<r)&(z>c)&(z<s)&(y<=top+5.))
            ix=ix[sh.contains_xy(p,x[ix],z[ix])]
            if not len(ix):continue
            ix=ix[y[ix]>dem.height(x[ix],z[ix])+.48]
            vegetation=(green[ix]>1.08*red[ix])&(green[ix]>1.10*blue[ix])
            interior=~sh.dwithin(p.boundary,sh.points(x[ix],z[ix]),.60)
            mask=interior&~vegetation
            good=ix[mask]
            data=np.column_stack([x[good],z[good],y[good],red[good],green[good],blue[good],
                                  np.full(len(good),t),good])
            pending[j].append((len(ix),data))
        if not t%100:print(f'Extract {t}/{len(index["tiles"])}',flush=True)
    for j in review:
        b=rows[j];parts=pending[j];n=sum(p[0] for p in parts)
        points=np.vstack([p[1] for p in parts]) if parts else np.empty((0,8))
        high=points[:,2]>b.get('structureTop',b['top'])+b['baseY']+1.5
        cells=np.floor(points[high,:2]).astype(int)
        occupied=np.count_nonzero(np.unique(cells,axis=0,return_counts=True)[1]>=2)
        if (n,occupied)!=(b['count'],b['highCells']):
            raise ValueError(f'Update stale city audit first: {b["id"]} {(n,occupied)} vs {(b["count"],b["highCells"])}')
        np.save(folder/f'{b["id"]}.npy',points)
    marker.write_text(json.dumps({'identity':identity,'review':len(review)}))

def rounded(x):
    return round(float(x),4) if np.isfinite(x) else None

def robust(x):
    return rounded(np.quantile(np.abs(x),.90)) if len(x) else None

def cell(points):
    grid=np.floor(points[:,:2]).astype('int64')
    return grid[:,0]*65536+grid[:,1]

def hold(points):
    """Checkerboard of whole 1 m squares. Never fit a held-out cell."""
    grid=np.floor(points[:,:2]).astype('int64')
    return (grid[:,0]+grid[:,1])%2==1

def distribution(xz):
    if len(xz)<3:return 0.,0.,0
    eig=np.linalg.eigvalsh(np.cov(xz.T))
    return rounded(np.linalg.norm(np.ptp(xz,axis=0))),rounded(np.sqrt(max(0,eig[0]))),len(np.unique(cell(xz)))

def one_to_one(hi,lo,score):
    """No repeated supports. Resolve competing pairs deterministically."""
    order=np.argsort(score,kind='stable')
    m=order[np.unique(hi[order],return_index=True)[1]]
    m=m[np.argsort(score[m],kind='stable')]
    return m[np.unique(lo[m],return_index=True)[1]]

def close_pairs(high,low):
    if len(high)<6 or len(low)<6:return None
    d,j=cKDTree(low[:,:2]).query(high[:,:2],k=16,distance_upper_bound=.215)
    i,k=np.nonzero(np.isfinite(d));j=j[i,k]
    dy=high[i,2]-low[j,2]
    s=(dy>1.18)&(dy<11.95)
    return i[s],j[s],dy[s],d[i[s],k[s]]

def solve(a):
    x=np.column_stack([a[:,:2],np.ones(len(a))])
    coef,_,rank,_=np.linalg.lstsq(x,a[:,2],rcond=None)
    return coef if rank==3 else None

def residual(a,f):
    return a[:,2]-a[:,:2]@f[:2]-f[2]

def robust_plane(a,seed):
    if len(a)<8:return None
    rng=np.random.default_rng(seed)
    q=rng.integers(len(a),size=(256,3))
    x=np.column_stack([a[:,:2],np.ones(len(a))])
    q=q[np.abs(np.linalg.det(x[q]))>.18]
    if not len(q):return None
    f=np.linalg.solve(x[q],a[q,2,None])[:,:,0]
    f=f[np.linalg.norm(f[:,:2],axis=1)<1.36]
    if not len(f):return None
    take=rng.choice(len(a),size=min(1000,len(a)),replace=False)
    score=np.sum(np.abs(x[take]@f.T-a[take,2,None])<=.135,axis=0)
    return f[np.argmax(score)]

def controls(train,test,delta,seed):
    """Fit the two planes separately at each offset from training data.
    Test points never enter fitting or peak selection. Compare the upper
    plane to lower neighbours, without fitting another displacement to them.
    """
    hi,lo,(i,j,dy,d)=train
    mask=np.flatnonzero(np.abs(dy-delta)<.205)
    ix=mask[one_to_one(i[mask],j[mask],np.hypot(d[mask],dy[mask]-delta))]
    if len(ix)<8:return None
    h=hi[i[ix],:3];l=lo[j[ix],:3]
    f=robust_plane(h,seed)
    if f is None:return None
    s=np.abs(residual(h,f))<.145
    if sum(s)<7:return None
    for _ in range(3):
        a,b=solve(h[s]),solve(l[s])
        if a is None or b is None:return None
        keep=(np.abs(residual(h,a))<.15)&(np.abs(residual(l,b))<.15)
        if sum(keep)<7:return None
        if np.array_equal(keep,s):break
        s=keep
    a,b=solve(h[s]),solve(l[s])
    if a is None or b is None:return None
    centre=h[s,:2].mean(0)
    slopes=(a[:2]+b[:2])*.5
    gap=(a[:2]-b[:2])@centre+a[2]-b[2]
    if not 1.18<=gap<=11.95:return None
    # Fence off targets in other wings. The height tolerance is wider
    # than the .15 m test envelope and is never tightened on the test set.
    h2,l2,(k,q,dy2,d2)=test
    delta2=dy2-(h2[k,:2]-l2[q,:2])@slopes-gap
    keep=(abs(delta2)<.29)&(abs(residual(h2[k],a))<.25)
    m=np.flatnonzero(keep)
    if not len(m):return None
    ix2=m[one_to_one(k[m],q[m],np.hypot(d2[m],delta2[m]))]
    hh,ll=h2[k[ix2]],l2[q[ix2]]
    same=(abs(residual(hh,a))<=.16)&(abs(residual(ll,b))<=.16)&(abs(delta2[ix2])<=.16)
    if sum(same)<3:return None
    span,minor,cells=distribution(np.vstack([h[s,:2],hh[same,:2]]))
    n=int(s.sum());n2=int(same.sum())
    observed=(abs(residual(h2,a))<.25)
    evidence=np.vstack([hi[i[ix][s]],hh[same]])
    support=np.vstack([lo[j[ix][s]],ll[same]])
    slope=float(np.linalg.norm(slopes))
    diff=float(np.linalg.norm(a[:2]-b[:2]))
    hold_cells=len(np.unique(cell(hh[same])))
    result=dict(offset=rounded(gap),fit=n,validation=n2,validationPairs=len(hh),
        validUpper=int(observed.sum()),validationCells=hold_cells,cells=cells,
        validationP90=robust(delta2[ix2]),upperP90=robust(residual(hh,a)),lowerP90=robust(residual(ll,b)),
        span=span,minorSD=minor,gradient=rounded(slope),gradientGap=round(diff,6),
        highPlane=list(map(rounded,a)),lowPlane=list(map(rounded,b)),
        centre=list(map(rounded,centre)),highMetres=rounded(np.median(evidence[:,2])),
        lowMetres=rounded(np.median(support[:,2])),
        horizontalP90=robust(np.linalg.norm(evidence[:,:2]-support[:,:2],axis=1)))
    # Flat or almost flat repeats occur naturally in multi-level structures.
    # A single repeated inclined plane is still only a search lead.
    tests={
        'density':n>=12 and n2>=7 and n+n2>=25,
        'extent':span>=3.7 and minor>=.34 and cells>=7 and hold_cells>=3,
        'parallel':diff<=.065 and slope<=1.23,
        'residual':result['validationP90']<=.16 and
                    max(result['upperP90'],result['lowerP90'])<=.19,
        'coverage':n2>=.45*int(observed.sum()) and n2>=.76*len(hh),
    }
    result['failed']=[k for k,v in tests.items() if not v]
    if not result['failed']:
        # A trace back to the exact SRF1 records. Preserve the index before
        # any spatial sort, clipping, pairing or hold-out filtering.
        result['pairs']=[list(map(int,[u[6],u[7],v[6],v[7]])) for u,v in zip(evidence,support)]
    return result

def diagnose(points,b):
    top=b.get('structureTop',b['top'])+b['baseY']
    high=points[points[:,2]>top+1.5]
    high_only='higher_points' in b['flags']
    if high_only:
        low=points[(points[:,2]>=b['baseY']+1.45)&(points[:,2]<=top+.7)]
    else:
        cut=b['baseY']+max(2.5,(top-b['baseY'])*.60)
        high=points[points[:,2]>cut]
        low=points[(points[:,2]>=b['baseY']+1.45)&(points[:,2]<=cut)]
    result=dict(id=b['id'],address=b.get('address'),flags=b['flags'],highCells=b['highCells'],
                search='above_top' if high_only else 'upper_band',upper=len(high),lower=len(low),
                status='sparse',planes=[])
    if min(len(high),len(low))<25:return result
    groups=[]
    for test in (False,True):
        h=high[hold(high)==test];l=low[hold(low)==test]
        p=close_pairs(h,l)
        if p is None or len(p[0])<7:return result
        groups.append((h,l,p))
    result['status']='no_plane'
    i,j,dy,d=groups[0][2]
    grid=np.arange(1.12,12.12,.04)
    counts=np.convolve(np.histogram(dy,grid)[0],np.ones(5,dtype=int),'valid')
    out=[]
    for _ in range(7):
        k=counts.argmax()
        if counts[k]<10:break
        delta=grid[k]+.10
        counts[max(0,k-6):k+7]=0
        fit=controls(*groups,delta,b['id'])
        if fit:out.append(fit)
    out.sort(key=lambda t:(len(t['failed']),-t['validation'],-t['fit']))
    if out:
        strong=[t for t in out if not t['failed']]
        result['planes']=suppress_echoes(strong) or out[:1]
        result['status']='weak'
        if strong:result['status']='inclined' if any(t['gradient']>=.18 for t in strong) else 'flat'
    return result

def run_diag(path,rows,review):
    result=[]
    for j in review:
        b=rows[j]
        p=np.load(path/f'{b["id"]}.npy')
        row=diagnose(p,b)
        result.append(row)
        if not len(result)%100:print(len(result),'buildings',flush=True)
    return result

def same_cell(a):
    """All pairs of different heights supported in the exact same XZ patch."""
    if len(a)<2:return a[:0],a[:0]
    u=a[np.lexsort((a[:,2],a[:,0],a[:,1]))]
    left=[];right=[]
    for k in range(1,len(a)):
        z=(u[k:,0]==u[:-k,0])&(u[k:,1]==u[:-k,1])
        if not z.any():break
        ix=np.flatnonzero(z&(u[k:,2]-u[:-k,2]>1.18))
        left.extend(ix);right.extend(ix+k)
    return u[left],u[right]

def layer_cells(lo,hi,centre):
    """Count each patch once, even if several decks overlap."""
    distance=abs((hi[:,2]-lo[:,2])-centre)
    choices=np.flatnonzero(distance<.34)
    order=choices[np.argsort(distance[choices],kind='stable')]
    return order[np.unique(lo[order,:2],axis=0,return_index=True)[1]]

def ground_modes(a):
    """Independent exterior check. Never fit the roof offset to the street.
    Retain flat and ambiguous ground pairs as observations, not proof.
    """
    lo,hi=same_cell(a)
    out=[]
    if not len(lo):return out
    delta=hi[:,2]-lo[:,2]
    grid=np.arange(1.,12.3,.04)
    test=hold(lo/5)
    counts=np.convolve(np.histogram(delta[~test],grid)[0],np.ones(9,dtype=int),'valid')
    for _ in range(3):
        j=counts.argmax()
        if counts[j]<8:break
        peak=grid[j]+.18
        counts[max(0,j-11):j+12]=0
        fit=np.abs(delta-peak)<.245
        centre=float(np.median(delta[fit & ~test]))
        ids=layer_cells(lo,hi,rounded(centre))
        train=ids[~test[ids]];valid=ids[test[ids]]
        if not len(train) or not len(valid):continue
        span,minor,_=distribution(lo[ids,:2])
        p90=robust(delta[valid]-centre)
        road=int((lo[ids,6]<3).sum())
        low=lo[ids,2]-lo[ids,3];high=hi[ids,2]-hi[ids,3]
        reach=rounded(np.percentile(lo[ids,2],95)-np.percentile(lo[ids,2],5))
        relief=rounded(np.percentile(hi[ids,2],95)-np.percentile(hi[ids,2],5))
        anchored=min(np.median(abs(low)),np.median(abs(high)))<=.75
        geometry=(len(train)>=12 and len(valid)>=12 and span>=8 and minor>=1.25
                  and p90<=.222 and len(ids)>=.08*len(np.unique(a[:,:2],axis=0)))
        item=dict(offset=rounded(centre),fit=len(train),validation=len(valid),p90=p90,span=span,
                  minorSD=minor,onRoad=road,lowMinusDEM=rounded(np.median(low)),
                  highMinusDEM=rounded(np.median(high)),lowRange=reach,highRange=relief,
                  wide=bool(geometry),roadControl=bool(geometry and anchored and road>=10),
                  samples=[list(map(rounded,[*lo[k,:3],hi[k,2]])) for k in ids[::max(1,len(ids)//6)][:6]])
        out.append(item)
    return out

def facade_matches(a,g,offset):
    """Do the start and end of two disjoint wall runs BOTH repeat?
    A tiled row of windows can do this. Require exterior corroboration.
    """
    lo,hi=same_cell(a)
    if not len(lo):return dict(wallColumns=0,wallSpan=0.,tied=0,wallExamples=[])
    use=(np.abs(hi[:,2]-lo[:,2]-offset)<=.27)&(np.abs(hi[:,3]-lo[:,3]-offset)<=.27)
    xy,ix=np.unique(lo[use,:2],axis=0,return_index=True)
    lo,hi=lo[use][ix],hi[use][ix]
    left,right=same_cell(g)
    ground=np.abs(right[:,2]-left[:,2]-offset)<=.225
    left,right=left[ground],right[ground]
    tree=cKDTree(left[:,:2])
    matched=[]
    for a,c in zip(lo,hi):
        nearest=tree.query_ball_point(a[:2],4)
        if any(-.15<=a[2]-left[i,2]<=.63 and -.15<=c[2]-right[i,2]<=.63 for i in nearest):
            matched.append([*map(rounded,a[:4]),*map(rounded,c[2:4])])
    return dict(wallColumns=len(xy),wallSpan=distribution(xy)[0],tied=len(matched),
                tiedSpan=distribution(np.array(matched))[0] if matched else 0.,wallExamples=matched)

def context_inputs(cache,plans,workers):
    import scan_datum as sd
    sd.ROOT=DATA.parents[1]
    h,v,bias=sd.extract(cache,workers)
    ground=sd.select_ground(h,bias,plans,Dem(read(DATA/'rimavska-sobota-dem.json')),None)
    return exterior(ground,v,bias)

def exterior(ground,v,bias):
    streets=read(DATA/'rimavska-sobota-osm.json')['roads']
    west=read(DATA.parents[1]/'src/data/sobotka-roads.json')
    for item in west['adjustments']:streets[item['id']]['p']=item['p']
    bridges=[sh.LineString(r['p']) for r in streets+west['roads'] if r.get('bridge') and len(r['p'])>=2]
    if bridges:
        bridge=STRtree(bridges)
        mask=np.ones(len(ground),bool)
        mask[bridge.query(sh.points(ground[:,:2]),predicate='dwithin',distance=9.)[0]]=False
        ground=ground[mask]
    walls=v.astype(float)
    walls[:,:2]=(walls[:,:2]+.5)*.625-bias
    return ground,STRtree(sh.points(ground[:,:2])),walls,STRtree(sh.points(walls[:,:2]))

def context(cases,plans,env):
    ground,trees,walls,runs=env
    for result,poly in zip(cases,plans):
        g=ground[trees.query(poly,predicate='dwithin',distance=18.)]
        w=walls[runs.query(poly.boundary,predicate='dwithin',distance=1.2)]
        result['exteriorCells']=len(np.unique(g[:,:2],axis=0))
        result['ground']=ground_modes(g)
        for t in result['planes']+result['ground']:
            t.update(facade_matches(w,g,t['offset']))
        for t in result['planes']:
            t['groundMatches']=[m['offset'] for m in result['ground']
                if m['roadControl'] and abs(m['offset']-t['offset'])<=.21]
        if result['status']=='inclined' and any(t['gradient']>=.18 and t['groundMatches'] for t in result['planes']):
            result['status']='cross_surface'
        result['roadLayer']=any(m['roadControl'] for m in result['ground'])
        result['facadeLayer']=any(m['roadControl'] and m['wallColumns']>=8 and m['wallSpan']>=6
            and m['tied']>=4 and m['tiedSpan']>=5 for m in result['ground'])

def neighbours(cases,plans):
    """Report nearby roofs with similar shifts but distinguish extensions
    of the same plane from physically separate, differently pitched roofs.
    """
    tree=STRtree(plans)
    for i,(r,p) in enumerate(zip(cases,plans)):
        if r['status'] not in ('cross_surface','inclined'):continue
        for t in r['planes']:
            if t['gradient']<.18:continue
            t['neighbours']=[]
            for j in sorted(tree.query(p,predicate='dwithin',distance=40)):
                if i==j or cases[j]['status'] not in ('cross_surface','inclined'):continue
                for other in cases[j]['planes']:
                    if abs(other['offset']-t['offset'])>.18 or other['gradient']<.18:continue
                    d=sh.distance(p,plans[j])
                    angle=np.linalg.norm(np.subtract(t['highPlane'][:2],other['highPlane'][:2]))
                    t['neighbours'].append(dict(id=cases[j]['id'],distance=rounded(d),
                        offset=other['offset'],differentSlope=bool(d>3 and angle>.14)))

def suppress_echoes(fits):
    """Do not count alternate RANSAC estimates of the same support twice."""
    kept=[]
    for t in fits:
        if not any(abs(t['offset']-u['offset'])<.23 and
                   np.linalg.norm(np.subtract(t['highPlane'][:2],u['highPlane'][:2]))<.10 for u in kept):
            kept.append(t)
    return kept

def camera_control(local,outside,lo,hi):
    """Compare camera height to both layers. The remote reference comes
    only from other locations of the same trajectory, never the paired cells.
    Each pose is (game X, game Z, game Y, Y above pavement datum).
    """
    if not len(lo) or not len(local):return None
    d,j=cKDTree(lo[:,:2]).query(local[:,:2],distance_upper_bound=2.)
    valid=np.flatnonzero(np.isfinite(d))
    if not len(valid):return None
    # One nearest pose per cell and one cell per pose.
    ix=valid[one_to_one(valid,j[valid],d[valid])]
    xy=lo[j[ix],:2]
    road=int((lo[j[ix],6]<3).sum())
    span=distribution(xy)[0]
    gap=local[ix,2]-lo[j[ix],2]
    gap2=local[ix,2]-hi[j[ix],2]
    lower,upper=float(np.median(gap)),float(np.median(gap2))
    item=dict(cells=len(ix),onRoad=road,span=span,aboveLow=rounded(lower),aboveHigh=rounded(upper),
              lowP90=robust(gap-lower),highP90=robust(gap2-upper),consistentWith=None)
    if not len(outside):return item
    bins=cell(outside/5)
    order=np.argsort(bins,kind='stable')
    reference=np.array([np.median(outside[k,3]) for k in np.split(order,np.flatnonzero(np.diff(bins[order]))+1)])
    camera=float(np.median(reference))
    scatter=robust(reference-camera)
    item.update(distantBlocks=len(reference),aboveDistantDEM=rounded(camera),distantP90=scatter)
    if (len(ix)>=10 and road>=5 and span>=8. and len(reference)>=20 and
        1.4<=camera<=3.2 and scatter<=.80):
        a=abs(lower-camera)<=.50 and item['lowP90']<=.40
        b=abs(upper-camera)<=.50 and item['highP90']<=.40
        if a!=b:item['consistentWith']='lower' if a else 'upper'
    return item

def camera_heights(result,poly,env,coords,points,tracks):
    """Do the trajectory Z values agree with just one ground layer?"""
    ground,trees,_,_=env
    g=ground[trees.query(poly,predicate='dwithin',distance=18.)]
    lo,hi=same_cell(g)
    sources={}
    for candidate in result['candidateTracks']:
        track=candidate['track']
        q=tracks[track]
        d=sh.distance(poly,coords[q])
        src=points[q]
        valid=np.all(np.isfinite(src),axis=1)
        sources[track]=(src[(d<=32)&valid],src[(d>=50)&valid])
    for t in result['ground']:
        if not t['roadControl']:continue
        ix=layer_cells(lo,hi,t['offset'])
        checks={}
        for track,(near,far) in sources.items():
            value=camera_control(near,far,lo[ix],hi[ix])
            if value:checks[track]=value
        t['cameraChecks']=checks

def camera_candidates(roots,cases,plans,env):
    """Nearby trajectories provide a search list. A position in this list
    does not establish that the camera or its laser contributed a surfel.
    """
    if not roots:return {}
    from bake_lidar_facades import krovak_to_game_fast, EXCLUDED_PANORAMAS
    ids=set();flat=[];coordinates=[];projects={};tracks={}
    terrain=read(DATA/'rimavska-sobota-dem.json')
    dem=Dem(terrain)
    for folder in roots:
        for stem,title in sorted(read(folder/'directories.json').items()):
            file=folder/(stem+'.csv')
            local=[]
            for line in file.read_text(encoding='UTF-8-sig').splitlines():
                r=line.replace(',',' ').split()
                if len(r)<9 or not r[2].startswith('-3'):continue
                name=Path(r[1]).name
                if name in EXCLUDED_PANORAMAS or name in ids:continue
                ids.add(name);local.append([float(r[2]),float(r[3]),float(r[4])])
                flat.append((stem,name))
            if not local:continue
            if stem in projects:raise ValueError(f'Conflicting trajectory stems: {stem}')
            y=np.array(local)[:,2]-terrain['center_m']
            x,z=krovak_to_game_fast(*np.array(local)[:,:2].T)
            tracks[stem]=np.arange(len(coordinates),len(coordinates)+len(local))
            above=y-dem.height(x,z)-.14
            nz,nx=dem.full.shape
            inside=((x>=dem.x0)&(x<=dem.x0+(nx-1)*dem.step)&
                    (z>=dem.z0)&(z<=dem.z0+(nz-1)*dem.step))
            above[~inside]=np.nan
            coordinates.extend(np.column_stack([x,z,y,above]))
            projects[stem]=dict(project=title,frames=len(local),sha256=hashlib.sha256(file.read_bytes()).hexdigest())
    if not coordinates:raise ValueError('No valid camera records')
    points=np.asarray(coordinates)
    coords=sh.points(points[:,:2])
    tree=STRtree(coords)
    for result,poly in zip(cases,plans):
        indices=tree.query(poly,predicate='dwithin',distance=32.)
        d=sh.distance(poly,coords[indices])
        near={}
        for j in np.lexsort((indices,d)):
            track,name=flat[indices[j]]
            if track not in near:
                near[track]=dict(track=track,nearestFrame=name,distance=rounded(d[j]),framesInRange=0)
            near[track]['framesInRange']+=1
        result['candidateTracks']=list(near.values())
        if near and result['roadLayer']:camera_heights(result,poly,env,coords,points,tracks)
    return projects

def report(folder,out,rows,plans,review,version,env,roots,inputs):
    results=run_diag(folder,rows,review)
    sites=[plans[j] for j in review]
    context(results,sites,env)
    neighbours(results,sites)
    projects=camera_candidates(roots,results,sites,env)
    files=read(TILES/'index.json')['tiles'];used=set()
    for b in results:
        d=np.load(folder/f"{b['id']}.npy")
        indexes,counts=np.unique(d[:,6].astype(int),return_counts=True)
        b['tiles']={str(i):int(c) for i,c in zip(indexes,counts)}
        used.update(map(int,indexes))
    summary=dict(review=len(results),sampleCount=sum(rows[i]['count'] for i in review),
                 status=dict(Counter(r['status'] for r in results)),tracks=len(projects),
                 frames=sum(t['frames'] for t in projects.values()),
                 wideGround=sum(any(t['wide'] for t in r['ground']) for r in results),
                 nearRoad=sum(r['roadLayer'] for r in results),
                 facadeAndGround=sum(r['facadeLayer'] for r in results))
    header=dict(auditSha256=version,inputSha256=inputs,
                summary=summary,files={str(t):files[t]['file'] for t in sorted(used)},
                projects=projects,buildings=results)
    (out/'layers.json').write_text(json.dumps(header,ensure_ascii=False,allow_nan=False,indent=2)+'\n')
    with (out/'layers.csv').open('w',encoding='utf-8-sig',newline='') as f:
        writer=csv.writer(f)
        writer.writerow(['id','adresa','príznaky auditu','výsledok','horné body','dolné body',
            'rozdiel rovín m','zlyhané kontroly','spodné a horné vrstvy mimo budov m',
            'cestná kontrola m','fasáda so zemou','súbory SRF1','blízke jazdy na preverenie do 32 m'])
        for b in results:
            writer.writerow([b['id'],b['address'],','.join(b['flags']),b['status'],b['upper'],b['lower'],
                ','.join(str(t['offset']) for t in b['planes'] if not t['failed']),
                ','.join(q for t in b['planes'] for q in t['failed']),
                ','.join(str(t['offset']) for t in b['ground'] if t['wide']),
                ','.join(str(t['offset']) for t in b['ground'] if t['roadControl']),
                int(b['facadeLayer']),','.join(files[int(t)]['file'] for t in b['tiles']),
                ' | '.join(f"{projects[t['track']]['project']} {t['nearestFrame']} ({t['distance']} m)"
                           for t in b.get('candidateTracks',[]))])
    print(json.dumps(summary,ensure_ascii=False),flush=True)
    return header

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,required=True,help='private work directory for derived data and reports')
    parser.add_argument('--audit',type=Path,default=DATA/'rs-city-audit.json')
    parser.add_argument('--poses',type=Path,action='append',default=[],help='private directory with directories.json and cams*.csv')
    parser.add_argument('--workers',type=int,default=1)
    args=parser.parse_args()
    out=args.out.resolve()
    if any(p in [out,*out.parents] for p in (DATA.parent,DATA.parents[1]/'src')):
        parser.error('Choose a private output directory outside public and src')
    if not 1<=args.workers<=8:parser.error('workers must be between 1 and 8')
    folder=out/'cache'
    rows,plans,review,version=review_data(args.audit)
    inputs=fingerprints()
    extract(folder,rows,plans,review,version,inputs)
    patches=folder/('surfaces-'+inputs['tiles'][:16])
    patches.mkdir(exist_ok=True)
    env=context_inputs(patches,plans,args.workers)
    report(folder,out,rows,plans,review,version,env,args.poses,inputs)

if __name__=='__main__':main()
