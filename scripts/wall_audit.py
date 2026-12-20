"""Audit plan-wall evidence in sections no longer than 1 m.

Refresh rs-city-audit.json first, then python3 -B scripts/wall_audit.py [--check].
For one building: python3 -B scripts/wall_audit.py --detail 2802 > wall.csv
Requires NumPy and Shapely 2. Only the aggregate report is written. A plausible
vertical band is evidence of support, not proof of facade identity, correctness
or photo visibility. Neither street photos nor scan-derived atlas entries are
independent measurements of the whole length of a wall.
"""
import argparse
import csv
import gzip
import json
import sys

import numpy as np
import shapely as sh

from audit_returns import DATA, TILES, HEADER, Dem, read

OUT = DATA / 'rs-wall-audit.json'
RADIUS = 1.2
NEAR = .35


def pair(p, i):
    return tuple(sorted((tuple(p[i]), tuple(p[(i+1) % len(p)]))))


def walls(rows):
    # The atlas indexes original model edges. The audited outline may start
    # at a different vertex, be reversed, or represent a custom building.
    # Require exact endpoints and ID. Never transfer across changed geometry.
    atlas = read(DATA/'rs-scan-facades.json')
    scans, photos = set(atlas['facades']), set(atlas['photoKeys'])
    assert photos <= scans
    source = {}
    # Custom surveyed rings retain renderer order in the city audit.
    corrected = {r['id']: r['p'] for r in rows if r.get('buFootprint')}
    depot = [dict(i=r['id'], p=r['p']) for r in rows if r['id'] in (6535,6536,6537,6538,6539,6540,6541,6542)]
    for model in read(DATA/'rs-buildings-3d.json') + read(DATA.parents[1]/'src/data/sobotka.json') + depot + read(DATA.parents[1]/'src/data/outer-halls.json'):
        # Atlas 60_0 was baked against the older OSM west edge.
        # The corrected C 895/23 wall has different endpoints.
        p = model['p'] if model['i'] == 60 else corrected.get(model['i'], model['p'])
        for k in range(len(p)):
            key = f"{model['i']}_{k}"
            if key in scans:
                source[model['i'], pair(p, k)] = key
    lines, owner, records, open_edge = [], [], [], []
    for j, b in enumerate(rows):
        for ring in [b['p'], *b['ho']]:
            for k, start in enumerate(ring):
                end = ring[(k+1) % len(ring)]
                if start == end:
                    continue
                lines.append([start, end])
                owner.append(j)
                records.append(source.get((b['id'], pair(ring,k))) if ring is b['p'] else None)
                open_edge.append(b['category'] in ('bridge', 'canopy'))
    matched = set(records) - {None}
    meta = dict(scanKeys=len(scans), photoKeys=len(photos),
                unmatchedScanKeys=len(scans-matched), unmatchedPhotoKeys=len(photos-matched))
    return (np.asarray(lines), np.asarray(owner), np.array([k in scans for k in records]),
            np.array([k in photos for k in records]), np.asarray(open_edge), meta)


def gather(lines, lengths, axes, owner, rows, first, widths, bias):
    """Decode all registered tiles, collecting candidate returns across seams."""
    dem = Dem(read(DATA/'rimavska-sobota-dem.json'))
    base = np.array([b['baseY'] for b in rows])[owner]
    top = base + np.array([b['h'] or b['top'] for b in rows])[owner] - .25
    bounds = np.column_stack((lines.min(axis=1)-RADIUS, lines.max(axis=1)+RADIUS))
    tree = sh.STRtree(sh.box(*bounds.T))
    index = read(TILES/'index.json')
    samples = []
    total = 0
    for tile in index['tiles']:
        with gzip.open(TILES / tile['file'], 'rb') as stream:
            magic, n, x0, y0, z0, sx, sy, sz, _ = HEADER.unpack(stream.read(HEADER.size))
            data = stream.read()
        if magic != b'SRF1' or n != tile['n'] or len(data) != 10*n:
            raise ValueError(f"Bad SRF1 payload in {tile['file']}")
        total += n
        x0 -= bias[0]
        z0 -= bias[1]
        hits = tree.query(sh.box(x0,z0,x0+sx,z0+sz))
        if not len(hits):
            continue
        deltas = np.frombuffer(data,'<u2',3*n).reshape(3,n)
        x,y,z = [lo+np.cumsum(delta,dtype=np.uint16)*(size/65535.)
                 for delta,lo,size in zip(deltas,(x0,y0,z0),(sx,sy,sz))]
        r,g,b = np.frombuffer(data,'u1',3*n,6*n).reshape(3,n)
        good = np.flatnonzero(~((g>1.08*r)&(g>1.10*b)) & (y > base[hits].min()+.65))
        good = good[y[good] > dem.height(x[good],z[good])+.65]
        order = good[np.argsort(x[good])]
        x,y,z = x[order],y[order],z[order]
        for j in hits:
            left,bottom,right,upper = bounds[j]
            a,b = np.searchsorted(x,[left,right])
            ix = a + np.flatnonzero((z[a:b]>bottom)&(z[a:b]<upper)&
                                     (y[a:b]>base[j]+.65)&(y[a:b]<top[j]))
            if not len(ix):
                continue
            dx, dz = x[ix]-lines[j,0,0], z[ix]-lines[j,0,1]
            tx,tz = axes[j]
            u, d = dx*tx+dz*tz, dz*tx-dx*tz
            use = (u>=0)&(u<lengths[j])&(np.abs(d)<RADIUS)
            if np.any(use):
                pos = u[use]/widths[j]
                cell = np.floor(pos)
                samples.append(np.array([cell+first[j],d[use],y[ix[use]]-base[j],
                                         pos-cell], dtype=np.float32))
    assert total == index['totalSurfels']
    print(f'{len(index["tiles"])} tiles, {total} SRF1 samples, {sum(x.shape[1] for x in samples)} candidates', file=sys.stderr)
    return np.concatenate(samples,axis=1), total


def planes(samples, widths):
    """Find a concentrated plane with width and height in both half-sections."""
    count = len(widths)
    cell, d, h, fraction = samples
    cell = cell.astype(np.int32)
    # Histogram of signed perpendicular distances, 10 cm steps. Test the
    # densest contiguous 30 cm band against *all* candidate returns.
    bins = np.clip(np.floor((d+RADIUS)*10).astype(np.int32),0,23)
    hist = np.bincount(cell*24 + bins, minlength=count*24).reshape(count,24)
    bands = hist[:,:-2]+hist[:,1:-1]+hist[:,2:]
    peak = bands.argmax(axis=1)
    votes = bands.max(axis=1)
    enough = (votes>=9)&(votes>=.55*hist.sum(axis=1))
    take = enough[cell] & (bins>=peak[cell]) & (bins<peak[cell]+3)
    c, d, h, f = cell[take], d[take], h[take], fraction[take]

    def spread(k, v, size):
        lo, hi = np.full(size,np.inf), np.full(size,-np.inf)
        np.minimum.at(lo,k,v)
        np.maximum.at(hi,k,v)
        return hi-lo

    both = spread(c*2+(f>=.5), h, 2*count).reshape(count,2).min(axis=1)
    valid = enough & (both>=.45) & (spread(c,h,count)>=1.) & (spread(c,f,count)>=.5)
    # Fit d = a*u + b*h + c using per-section centred sums. Reject
    # oblique plane crossings, narrow poles and sloping roof returns even
    # when a densely sampled slice happens to land in the search band.
    def mean(v):
        return np.bincount(c,weights=v,minlength=count)/np.maximum(1,votes)

    def cov(u,v):
        return mean(u*v)-mean(u)*mean(v)

    xx, yy, xy = cov(f,f), cov(h,h), cov(f,h)
    xd, yd = cov(f,d), cov(h,d)
    det = xx*yy-xy*xy
    valid &= (xx>.15**2) & (yy>.32**2) & (det>.15*xx*yy)
    valid &= (np.abs(xd*yy-yd*xy)<=.16*det*widths) & (np.abs(yd*xx-xd*xy)<=.08*det)
    order = np.lexsort((d,c))
    ends = np.bincount(c,minlength=count).cumsum()
    start = ends-votes*enough
    median = np.full(count,np.nan)
    lo, hi = ((start+ends-1)//2)[valid], ((start+ends)//2)[valid]
    median[valid] = (d[order[lo]]+d[order[hi]])*.5
    return median


def audit(rows, detail=None):
    assert len({b['id'] for b in rows}) == len(rows)
    if detail is not None and not any(b['id']==detail for b in rows):
        raise ValueError(f'No building with ID {detail}')
    lines, owner, scans, photos, opened, metadata = walls(rows)
    delta = lines[:,1]-lines[:,0]
    lengths = np.linalg.norm(delta,axis=1)
    axes = delta/lengths[:,None]
    counts = np.ceil(lengths).astype(int)
    first, widths = np.cumsum(counts)-counts, lengths/counts
    edge = np.repeat(np.arange(len(lines)),counts)
    n = len(edge)
    midpoint = lines[edge,0]+axes[edge]*((np.arange(n)-first[edge]+.5)*widths[edge])[:,None]
    plans = sh.STRtree([sh.Polygon(b['p'],b['ho']) for b in rows])
    hits, other = plans.query(sh.points(midpoint),predicate='dwithin',distance=.18)
    shared = np.zeros(n,dtype=bool)
    shared[hits[owner[edge[hits]]!=other]] = True
    bias = read(DATA/'rs-wall-alignment.json')['registration']['bias']
    samples, total = gather(lines,lengths,axes,owner,rows,first,widths,bias)
    d = planes(samples,widths[edge])
    del samples
    d[shared | opened[edge]] = np.nan
    # Reject competing assignments where a different plan wall is at least
    # as close to the estimated plane, including inside the same building.
    good = np.flatnonzero(np.isfinite(d))
    normal = axes[edge[good],::-1]*[-1,1]
    measured = sh.points(midpoint[good]+d[good,None]*normal)
    tree = sh.STRtree(sh.linestrings(lines))
    hits, others = tree.query(measured,predicate='dwithin',distance=np.abs(d[good])+.05)
    d[good[hits[others!=edge[good[hits]]]]] = np.nan
    aligned = np.abs(d)<=NEAR
    shifted = np.abs(d)>NEAR
    adjacent = (edge[1:]==edge[:-1]) & (np.abs(np.diff(d))<.15) & shifted[1:] & shifted[:-1]
    shifted &= np.r_[False,adjacent] | np.r_[adjacent,False]
    valid = aligned | shifted
    masks = dict(lengthM=np.ones(n,dtype=bool),supportedM=aligned,offsetM=shifted,
                 missingM=~(shared | valid),sharedM=shared,photoWallM=photos[edge]&~shared,
                 scanWallM=scans[edge]&~shared,bothM=photos[edge]&aligned)
    per_row = owner[edge]
    if detail is not None:
        j = next(i for i, b in enumerate(rows) if b['id']==detail)
        out = csv.writer(sys.stdout)
        out.writerow(['id','section','centerX','centerZ','lengthM','status','distanceCm','atlasEdge','photoEdge'])
        for index, k in enumerate(np.flatnonzero(per_row==j)):
            status = next(key[:-1] for key in ('sharedM','supportedM','offsetM','missingM') if masks[key][k])
            distance = round(abs(d[k])*100,1) if valid[k] else ''
            out.writerow([detail,index,*midpoint[k].round(3),round(widths[edge[k]],4),status,
                          distance,int(masks['scanWallM'][k]),int(masks['photoWallM'][k])])
    metres = {k:np.bincount(per_row,weights=mask*widths[edge],minlength=len(rows))
              for k,mask in masks.items()}
    assert np.allclose(metres['lengthM'],sum(metres[k] for k in ('supportedM','offsetM','sharedM','missingM')))
    results = {}
    def metrics(values, size, distances):
        med,p90 = np.percentile(np.abs(distances)*100,[50,90]).round(1).tolist() if len(distances) else (None,None)
        return dict(**{k:round(float(v),2) for k,v in values.items()}, sections=int(size),
                    medianCm=med,p90Cm=p90)
    start = 0
    for j,size in enumerate(np.bincount(per_row)):
        span = slice(start,start+size)
        results[str(rows[j]['id'])] = metrics({k:v[j] for k,v in metres.items()},size,d[span][valid[span]])
        start += size
    assert len(rows)==len(results)
    summary = metrics({k:v.sum() for k,v in metres.items()},n,d[valid])
    summary.update(models=len(rows), samples=total, withSupport=int(sum(metres['supportedM']>0)),
                   withOffset=int(sum(metres['offsetM']>0)), **metadata)
    method = dict(biasXZ=bias, maxSectionM=1, nearM=NEAR, searchM=RADIUS,
                  band='At least 9 points, 55% in a 30 cm band, vertical span 1 m and 45 cm per half. Max transverse/vertical slopes 0.16/0.08.',
                  shared='Midpoint inside or within 18 cm of another footprint.',
                  missing='No unambiguous plane, including open canopies and bridge outlines.',
                  support='Vertical SRF1 band near the plan. Shifted bands require an adjacent coherent section. Neither proves identity or error.',
                  atlas='Lengths on non-shared exact model edges with atlas or photo keys. No per-section image visibility inferred.',
                  residual='Absolute section median offset in cm, supported and shifted sections only.')
    return dict(summary=summary,method=method,buildings=results)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    options = parser.add_mutually_exclusive_group()
    options.add_argument('--check',action='store_true',help='verify committed output without writing')
    options.add_argument('--detail',type=int,metavar='ID',help='write section CSV to stdout, leave public report unchanged')
    args = parser.parse_args()
    output = audit(read(DATA/'rs-city-audit.json')['buildings'], args.detail)
    print(output['summary'], file=sys.stderr)
    if args.check:
        if read(OUT) != output:
            raise SystemExit('Regenerate '+OUT.name)
    elif args.detail is None:
        OUT.write_text(json.dumps(output,separators=(',',':'),allow_nan=False)+'\n')
