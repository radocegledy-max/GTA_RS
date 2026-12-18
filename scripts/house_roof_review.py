"""Review pitched house roofs using the actual triangulated roof surface.

python3 -B scripts/house_roof_review.py [--write]
Needs NumPy, Shapely 2.2, Node and the application's earcut dependency.
Run after city_audit.py and audit_returns.py. --cache DIR optionally reads
pre-extracted, registered per-footprint SRF1 arrays (X,Y,Z,R,G,B). No GIS
records, audit flags, street elevations or underlying SRF1 tiles are edited.
An existing result carries its input heights so the check can also be repeated
on the post-review audit without fitting the same house a second time.
"""
import argparse
import gzip
from collections import defaultdict, Counter
import json
from pathlib import Path
import subprocess

import numpy as np
import shapely as sh
from audit_returns import DATA, TILES, ROOT, HEADER, Dem, read

OUT = ROOT / 'src/data/house-roof-review.json'
SIDE = .50


def extract(rows):
    """Match audit_returns registration. Do not truncate at the old top + 5."""
    dem = Dem(read(DATA/'rimavska-sobota-dem.json'))
    bx,bz = read(DATA/'rs-wall-alignment.json')['registration']['bias']
    polys = [sh.Polygon(row['p'], row.get('ho')) for row in rows]
    sh.prepare(polys)
    tree = sh.STRtree(polys)
    parts = defaultdict(list)
    for tile in read(TILES/'index.json')['tiles']:
        buf = gzip.decompress((TILES/tile['file']).read_bytes())
        magic,n,x0,y0,z0,sx,sy,sz,_ = HEADER.unpack_from(buf)
        if magic != b'SRF1' or n != tile['n']:
            raise ValueError(tile['file'])
        x0 -= bx
        z0 -= bz
        hits = tree.query(sh.box(x0,z0,x0+sx,z0+sz))
        if not len(hits):
            continue
        deltas = np.frombuffer(buf,'<u2',3*n,HEADER.size).reshape(3,n)
        x,y,z = [lo+np.cumsum(delta,dtype=np.uint16)*(size/65535.)
                 for delta,lo,size in zip(deltas,(x0,y0,z0),(sx,sy,sz))]
        rgb = np.frombuffer(buf,'u1',3*n,HEADER.size+6*n).reshape(3,n)
        order = np.argsort(x)
        x,y,z = x[order],y[order],z[order]
        for j in hits:
            poly = polys[j]
            l,d,r,u = poly.bounds
            a,b = np.searchsorted(x,[l,r])
            ix = np.flatnonzero((z[a:b]>d)&(z[a:b]<u))+a
            ix = ix[sh.contains_xy(poly,x[ix],z[ix])]
            ix = ix[y[ix]>dem.height(x[ix],z[ix])+.48]
            if len(ix):
                parts[rows[j]['id']].append(np.array([x[ix],y[ix],z[ix],*rgb[:,order[ix]]],np.float32))
    return {i:np.hstack(chunks) for i,chunks in parts.items()}


def roof_samples(row, array):
    x,y,z,r,g,b = array
    y = y-row['baseY']
    upper = y>row['h']-.48
    green = (g>1.08*r)&(g>1.10*b)
    if upper.sum()<100 or green[upper].mean()>.28:
        return
    # Prevent a dense vertical façade from outvoting a sparsely swept roof.
    keep = upper & ~green
    x,y,z = x[keep],y[keep],z[keep]
    keys = np.floor(x/SIDE).astype('int64')*65536 + np.floor(z/SIDE).astype('int64')
    order = np.argsort(-y,kind='stable')
    _,first = np.unique(keys[order],return_index=True)
    j = order[first]
    xyz = np.column_stack((x[j],z[j],y[j])).astype(float)
    if len(j)<85 or len(j)*SIDE**2<.32*row['area']:
        return
    # A roof should be a locally continuous sheet. Ignore isolated high
    # returns from chimneys and unsupported vertical fragments at the eave.
    # This filter does not use a candidate's predicted height.
    grid = np.column_stack((np.floor(x[j]/SIDE),np.floor(z[j]/SIDE))).astype(int)
    grid = grid-grid.min(axis=0)+1
    field = np.full(grid.max(axis=0)+2,np.nan)
    u,v = grid.T
    field[u,v] = y[j]
    neighbors = np.array([field[u+a,v+b] for a in range(-1,2) for b in range(-1,2)
                          if a or b])
    supported = (abs(neighbors-y[j])<.90).sum(axis=0)>=3
    if supported.sum()<80 or supported.mean()<.59 or supported.sum()*SIDE**2<.27*row['area']:
        return
    return xyz[supported]


def candidates(outer, building_id):
    """Test hips and gables in both principal directions, plus inset decks."""
    shell = sh.Polygon(outer)
    if not shell.is_valid or shell.area<28:
        return
    radius = sh.maximum_inscribed_circle(shell,tolerance=.03).length
    if radius<1.6:
        return
    shapes = []
    # Okružná 4744/23B. The upper roof covers the central volume, not
    # the long street extension. Its plan was reviewed in SRF1 sections.
    # Treat it as another footprint candidate only. The crest must still
    # be fitted to training cells and pass the same withheld-height checks.
    if building_id == 1173:
        shapes.append(sh.Polygon([(-1288.77,558.31),(-1296.21,551.78),
                                  (-1290.94,545.77),(-1283.49,552.29)]))
    for fraction in (.25,.4,.55,.72,.84,.93,.97):
        shapes.append(shell.buffer(-radius*fraction,join_style='mitre'))
    box = np.array(shell.minimum_rotated_rectangle.exterior.coords[:4])
    for pts in (box,np.roll(box,1,axis=0)):
        along = pts[1]-pts[0]
        across = pts[3]-pts[0]
        length = np.linalg.norm(along)
        span = np.linalg.norm(across)
        if span>1.9*length:
            continue
        for offset in (.5,.44,.56,.37,.63):
            for inset in (.18,.04,.30,.40):
                # Clip the ridge against the footprint for non-rectangular plans.
                ridge = sh.LineString([pts[0]+u*along+offset*across for u in (inset,1-inset)])
                shapes.append(ridge.buffer(.10,cap_style='flat').intersection(shell.buffer(-.14)))
    for geom in shapes:
        p = max(sh.get_parts(geom),key=lambda q:q.area,default=None)
        if p is None or p.area<.18 or p.geom_type!='Polygon' or len(p.interiors):
            continue
        ring = np.around(np.array(p.exterior.coords[:-1]),2).tolist()
        reduced = sh.Polygon(ring)
        if (reduced.is_valid and reduced.minimum_clearance>.035
                and shell.contains_properly(reduced)):
            yield ring


# Evaluate the exact triangle topology used for each slope, including holes,
# rather than fitting a plane and assuming its ridge can be drawn on this plan.
PROJECT = """
import earcut,{deviation} from 'earcut';
import fs from 'node:fs';

function profile({outer,points},rings) {
  const starts=[],xy=outer.flat();
  for (const ring of rings) {starts.push(xy.length/2); xy.push(...ring.flat())}
  const indices=earcut(xy,starts,2), count=outer.length;
  if (!indices.length || deviation(xy,starts,2,indices)>1e-6) return null;
  const values=new Array(points.length).fill(1);
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    const x=xy[a*2],z=xy[a*2+1],ux=xy[b*2]-x,uz=xy[b*2+1]-z;
    const vx=xy[c*2]-x,vz=xy[c*2+1]-z,det=ux*vz-uz*vx;
    if(Math.abs(det)<1e-7)return null;
    for(let j=0;j<points.length;j++){
      const dx=points[j][0]-x,dz=points[j][1]-z;
      const u=(dx*vz-dz*vx)/det,v=(dz*ux-dx*uz)/det;
      if(u>=0 && v>=0 && u+v<=1) values[j]=(a>=count?1-u-v:0)+(b>=count?u:0)+(c>=count?v:0);
    }
  }
  return values.map(x=>Math.round(x*1e5));
}
const out={};
for(const job of JSON.parse(fs.readFileSync(0,'utf8'))) {
  out[job.id]=job.options.map(rings=>profile(job,rings));
}
process.stdout.write(JSON.stringify(out));
"""


def hip(outer, points):
    """Project the existing pitched triangles, including short end faces."""
    p = np.array(outer)
    lengths = np.roll(p,-1,axis=0)-p
    u = lengths[np.argmax(np.linalg.norm(lengths,axis=1))]
    u /= np.linalg.norm(u)
    v = np.array([-u[1],u[0]])
    a,b = p@u,p@v
    if np.ptp(a)>1.24*np.ptp(b):
        trim = min(.45*np.ptp(b),.32*np.ptp(a))
        ridge = np.outer(np.clip(a,a.min()+trim,a.max()-trim),u)+(b.min()+b.max())*.5*v
    else:
        ridge = np.full_like(p,p.mean(axis=0))
    result = np.zeros(len(points))
    for j in range(len(p)):
        for end,mid,lower in ((p[j],ridge[j],True),(ridge[j],ridge[j-1],False)):
            origin = p[j-1]
            basis = np.array([end-origin,mid-origin])
            if abs(np.linalg.det(basis))<1e-6:
                continue
            s,t = ((points[:,:2]-origin)@np.linalg.inv(basis)).T
            ix = (s>=0)&(t>=0)&(s+t<=1)
            result[ix] = t[ix] if lower else s[ix]+t[ix]
    return result


def robust_height(basis,y,h,flexible):
    # Reweight tall isolated objects without fitting the crest to chimneys.
    weights = np.ones_like(y)
    for _ in range(6):
        x0,y0 = (np.average(v,weights=weights) for v in (basis,y)) if flexible else (0,h)
        rise = np.dot(weights*(basis-x0),y-y0)/max(.001,np.dot(weights,(basis-x0)**2))
        eave = y0-rise*x0
        residual = y-eave-rise*basis
        weights = 1/(1+(residual/.6)**2)
    return round(float(eave),2),round(float(eave+rise),2)


def solve(job, row, xyz, profiles, flexible, verbose):
    source = row['heightSource']
    h,top = row['h'],row['top']
    x,z,y = xyz.T
    valid = (np.floor(x/2).astype(int)+np.floor(z/2).astype(int))%2==1
    train = ~valid
    if min(valid.sum(),train.sum())<32:
        return
    if job['oldHip']:
        old = hip(job['outer'],xyz)
    elif profiles[0]:
        old = np.array(profiles[0])*.00001
    else:
        return
    # Compare both roofs at the same half-metre cells in the registered scan.
    before = abs(y-h-old*(top-h))
    best = None
    # Prefer the highest *observed* part of the slope to projecting a
    # theoretical apex several metres above the whole visible surface.
    upper = float(np.quantile(y[train],.968))
    for ring,values in zip(job['options'][1:],profiles[1:]):
        if not values:
            continue
        basis = np.array(values)*.00001
        if basis[train].std()<.14:
            continue
        eave,crest = robust_height(basis[train],y[train],h,flexible)
        # A partial scan may cover only the lower half of an extensive roof.
        # If the inferred ridge is too high, refit at the observed upper
        # quantile, still requiring inliers near the ridge and eave.
        if crest>upper+.34:
            crest = round(upper,2)
            if flexible:
                near = train & (basis<.63)
                if near.sum()<16:
                    continue
                eave = round(float(np.median((y[near]-basis[near]*crest)/(1-basis[near]))),2)
        if not (h-.48<=eave<=h+5.25 and 1.10<=crest-eave<=6.45 and crest>top+.50):
            continue
        if row['referenceTop'] and abs(crest-row['referenceTop'])>2.35:
            continue
        error = abs(y-eave-basis*(crest-eave))
        sheet = train & (error<.63)
        if (np.sum(sheet & (basis>.74))<max(5,.071*train.sum()) or
                np.sum(sheet & (basis<.44))<max(5,.079*train.sum())):
            continue
        score = np.minimum(error[train],2).mean()
        if best is None or score<best[0]:
            best = (score,ring[0],basis,eave,crest,error)
    if not best:
        return
    score,deck,basis,eave,crest,error = best
    # No roof is accepted based on the training error alone. Require a
    # supported upper and lower slope and agreement on held-out roof cells.
    tests = [error[fold].mean()<.95 and error[fold].mean()<before[fold].mean()*.75
             and error[fold].mean()<before[fold].mean()-.30
             and np.median(error[fold])<.52 and (error[fold]<.6).mean()>.55
             for fold in (train,valid)]
    support = (error<.63)
    high = support & (basis>.74)
    low = support & (basis<.44)
    tests += [high.sum()>=max(10,.072*len(y)),low.sum()>=max(10,.08*len(y)),
              np.sum(abs(y-crest)<.45)>=max(5,.025*len(y))]
    if verbose:
        print(row['id'],source,round(h,2),top,eave,crest,len(y),round(before[valid].mean(),2),
              round(error[valid].mean(),2),round(np.median(error[valid]),2),''.join(str(int(v)) for v in tests))
    if not all(tests):
        return
    return dict(h=eave,crest=crest,deck=deck,previous=[h,top,source],
                testCells=int(valid.sum()),before=round(float(before[valid].mean()),3),
                after=round(float(error[valid].mean()),3))


def run(args):
    prior = read(OUT) if OUT.exists() else {}
    rows = read(args.baseline)['buildings']
    by_id = {row['id']:row for row in rows}
    models = {b['i']:b for b in read(DATA/'rs-buildings-3d.json')}
    ridges = read(OUT.with_name('ridge-survey.json'))
    sections = read(OUT.with_name('roof-sections.json'))
    measured = {int(k.split('_')[0]) for k in read(OUT.with_name('house-openings.json'))}
    eligible = []
    for row in rows:
        key = str(row['id'])
        if row['category']!='house' or row['kind']!='model':
            continue
        if key in prior and (row['h'],row['top'])==(prior[key]['h'],prior[key]['crest']):
            row['h'],row['top'],row['heightSource'] = prior[key]['previous']
        elif row['highCells']<5:
            continue
        if row['heightSource'] not in ('wall','model','peak','bu','bu_group'):
            continue
        if key in ridges or key in sections or row.get('ho') or row['id']==2972:
            continue
        model = models[row['id']]
        if model['rf']['m'] not in ('mansard','hip') or row['top']-row['h']<.62:
            continue
        eligible.append(row)
    samples = extract(eligible) if not args.cache else {}
    jobs,points = [],{}
    for row in eligible:
        i = row['id']
        if args.cache:
            with np.load(args.cache/f'{i}.npz') as raw:
                arr = raw['data']
        else:
            arr = samples.get(i)
            if arr is None:
                continue
        xyz = roof_samples(row,arr)
        if xyz is None:
            continue
        roof = models[i]['rf']
        outer = roof.get('e') or models[i]['p']
        old = [pair[0] for pair in roof.get('k') or []]
        options = [old]+[[r] for r in candidates(outer,i)]
        jobs.append(dict(id=i,outer=outer,points=xyz[:,:2].tolist(),options=options,
                         oldHip=roof['m']=='hip'))
        points[i] = xyz
    result = {}
    batch = 32
    for j in range(0,len(jobs),batch):
        chunk = jobs[j:j+batch]
        profiles = json.loads(subprocess.check_output(
            ['node','--input-type=module','-e',PROJECT],cwd=ROOT,input=json.dumps(chunk).encode()))
        for job in chunk:
            i = job['id']
            row = by_id[i]
            flexible = row['heightSource']=='model'
            info = solve(job,row,points[i],profiles[str(i)],flexible,args.verbose)
            if info:
                result[str(i)] = info
    print(len(eligible),'eligible',len(jobs),'fitted',len(result),'accepted',
          Counter(r['previous'][2] for r in result.values()),sum(int(i) in measured for i in result),'houses with surveyed façades')
    if args.write:
        OUT.write_text(json.dumps(result,separators=(',',':'),sort_keys=True,allow_nan=False)+'\n')
    elif args.check and result!=prior:
        raise SystemExit('House roof review differs from committed estimates.')


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path)
    parser.add_argument('--baseline',type=Path,default=DATA/'rs-city-audit.json')
    action = parser.add_mutually_exclusive_group()
    action.add_argument('--write',action='store_true')
    action.add_argument('--check',action='store_true')
    parser.add_argument('--verbose',action='store_true')
    run(parser.parse_args())
