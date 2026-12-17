"""Estimate eave heights from measured wall returns or matching ZBGIS aggregates.

Run from repository root with Python, NumPy and Shapely 2. Survey processing
uses the existing georeferenced SRF1 tiles. INSPIRE building footprints from
Geodetický a kartografický ústav Bratislava are CC BY 4.0, processed locally.
https://data.gov.sk/set/data/gmd/4d6b8451-7fb1-4783-98d7-da2eecf97244
"""
import collections
import gzip
import json
import math
from pathlib import Path
import struct
import numpy as np
from shapely import Polygon, STRtree, transform
from shapely.geometry import shape

PUBLIC = Path(__file__).resolve().parents[1] / 'public'
DATA = PUBLIC / 'data'


def load(name):
    return json.loads((DATA / name).read_bytes())


def extract_rows(rows):
    # Gather only wall-adjacent returns, independent of the model's current roof.
    grid = collections.defaultdict(list)
    for model in rows:
        pts = model['p']
        for k, (x, z) in enumerate(pts):
            if model['f'][k] & 1:
                continue
            x1, z1 = pts[(k+1) % len(pts)]
            seg = math.hypot(x1-x, z1-z)
            if seg < 2.5:
                continue
            xlo, xhi = min(x, x1)-1.4, max(x, x1)+1.4
            zlo, zhi = min(z, z1)-1.4, max(z, z1)+1.4
            for i in range(math.floor(xlo/80), math.floor(xhi/80)+1):
                for j in range(math.floor(zlo/80), math.floor(zhi/80)+1):
                    grid[i,j].append((model['i'],k,xlo,xhi,zlo,zhi,x,z,(x1-x)/seg,(z1-z)/seg,seg,model['yg']+.14))
    samples = collections.defaultdict(list)
    tile_dir = PUBLIC / 'scan-tiles'
    for tile in json.loads((tile_dir / 'index.json').read_bytes())['tiles']:
        edges = grid[tile['gx'], tile['gz']]
        if not edges:
            continue
        buf = gzip.decompress((tile_dir / tile['file']).read_bytes())
        magic,n,*box = struct.unpack_from('<4sI7f', buf)
        if magic != b'SRF1':
            raise ValueError(tile['file'])
        xyz = np.frombuffer(buf, '<u2', 3*n, 36).reshape(3,n)
        x,y,z = [lo+np.cumsum(d,dtype=np.uint16).astype('f')*(size/65535)
                 for d,lo,size in zip(xyz,box[:3],box[3:6])]
        # Early rejection by sorted x-sections.
        ids = np.argsort(x)
        x,y,z = x[ids],y[ids],z[ids]
        for i,k,xlo,xhi,zlo,zhi,x0,z0,tx,tz,seg,y0 in edges:
            a,b = np.searchsorted(x,[xlo,xhi])
            valid = (z[a:b] >= zlo) & (z[a:b] <= zhi)
            if not valid.any():
                continue
            dx, dz = x[a:b][valid]-x0, z[a:b][valid]-z0
            u, d = dx*tx+dz*tz, -dx*tz+dz*tx
            yp = y[a:b][valid]-y0
            keep = (u>.1) & (u<seg-.1) & (abs(d)<1.3) & (yp>-.5) & (yp<50)
            if keep.any():
                samples[i,k].append(np.array([u[keep],d[keep],yp[keep]]))
    return {k:np.hstack(v) for k,v in samples.items()}


def editable():
    models = load('rs-buildings-3d.json')
    known = load('rs-bu.json')
    original = load('rs-building-styles.json')
    return [b for b in models if b['i'] < 5664 and str(b['i']) not in known
            and b['c'] not in ('canopy', 'historic') and b['i'] != 2795
            and original[b['i']] and b['h']==original[b['i']][4]]


def edge_height(sample, length):
    """Use a stable vertical surface, never the isolated highest return."""
    if sample.shape[1] < 90:
        return
    u, d, y = sample
    # Mode in 30 cm strips, away from pavement and roof overhangs.
    depth_hist, bins = np.histogram(d[(y > .7) & (y < 6)], np.linspace(-1.3,1.3,53))
    smooth = np.convolve(depth_hist, np.ones(6), 'valid')
    if smooth.max() < 65:
        return
    anchor = bins[np.argmax(smooth)] + .15
    plane = abs(d - anchor) < .24
    if np.count_nonzero(plane) < 80:
        return
    # Require evidence for the entire height in each accepted metre of wall.
    cols = max(3,round(length))
    hist, _, _ = np.histogram2d(u[plane], y[plane], [cols,125], ((0,length),(0,50)))
    active = hist >= 2
    top = 125 - np.argmax(active[:,::-1], axis=1)
    reliable = ((top >= 6) & (active[:,1:5].sum(axis=1) >= 2)
                & (active.sum(axis=1) >= .64 * top))
    if reliable.sum() < max(3,.48*cols):
        return
    h = np.median(top[reliable])*.4
    aligned = reliable & (abs(top*.4 - h) <= .55)
    if aligned.sum() < max(3,.45*cols) or aligned.sum() < .72*reliable.sum():
        return
    index = np.minimum((u / length * cols).astype(int),cols-1)
    upper = y[plane & aligned[index] & (y<h+.55) & (y>h-.8)]
    if len(upper) < 14:
        return
    return float(np.percentile(upper,94)), float(aligned.mean()), int(aligned.sum())


def scan_height(b, samples):
    measurements = []
    pts = b['p']
    for k,p in enumerate(pts):
        sample = samples.get((b['i'],k))
        if sample is None:
            continue
        result = edge_height(sample,math.dist(p,pts[(k+1)%len(pts)]))
        if result:
            measurements.append(result)
    if not measurements:
        return
    strongest = max(measurements,key=lambda m:m[2]*m[1])
    strong = [m for m in measurements if m[2] >= .5*strongest[2]]
    if any(abs(m[0]-strongest[0]) > .8 for m in strong):
        return
    if len(strong)==1 and (strongest[2] < 5 or strongest[1] < .6):
        return
    return float(np.median([m[0] for m in strong])), round(strongest[1],3)


def roof_height(b):
    # Reproduce existing roof geometry from src/engine/buildings3d.js.
    rf = b['rf']
    if rf['m'] == 'hip':
        pts = np.asarray(rf.get('e',b['p']))
        edges = np.roll(pts,-1,axis=0)-pts
        lengths = np.linalg.norm(edges,axis=1)
        u = edges[lengths.argmax()]/lengths.max()
        v = np.array([-u[1],u[0]])
        return min(3.2,max(1.45,min(np.ptp(pts@u),np.ptp(pts@v))*.24))
    if rf['m'] == 'mansard' and rf.get('k'):
        return min(2.4,max(1.05,(rf.get('d') or 1.2)*1.18))
    return .08 if b['c']=='garage' else .42


def group_heights(rows):
    origin = load('rimavska-sobota-osm.json')['origin']

    def local(p):
        return (p-[origin['lon'],origin['lat']])*[111320*math.cos(math.radians(origin['lat'])),-111320]

    objects = []
    for feature in load('rs-stavby.geojson')['features']:
        p = feature['properties']
        if (feature['geometry']['type'] == 'Polygon' and p.get('heightAboveGround')
                and p.get('heightAboveGround_uom')=='m' and p['status'].endswith('/measured')
                and p['heightReference'].endswith('/topOfConstruction')
                and p['lowReference'].endswith('/lowestgroundPoint')):
            objects.append((transform(shape(feature['geometry']),local),p))

    index = STRtree([p[0] for p in objects])
    candidates = collections.defaultdict(list)
    for b in rows:
        footprint = Polygon(b['p'], b.get('ho',[]))
        if not footprint.is_valid or footprint.area < 9:
            continue
        for j in index.query(footprint):
            outline,p = objects[j]
            common = footprint.intersection(outline).area
            support = common/footprint.area
            if support < .78:
                continue
            candidates[j].append((b, min(1.,support), common/outline.area))
    results = {}
    for j,parts in candidates.items():
        p = objects[j][1]
        height = p['heightAboveGround']
        use = (p.get('currentUse') or '').rsplit('/',1)[-1]
        # On level sites, adjoining garages share a common roof elevation.
        # Avoid flattening rows over slopes where the roof may step down.
        garage_levels=[b['y0'] for b,_,_ in parts if b['c']=='garage']
        for b,support,proportion in parts:
            if b['c']=='garage':
                # Long collective garage rows are commonly a single BU footprint.
                if use not in ('ancillary','commerceAndServices','industrial') or not (2.5<=height<=4):
                    continue
                if proportion<.45 and sum(r for sibling,_,r in parts if sibling['c']=='garage')<.55:
                    continue
            elif proportion<.45:
                continue
            low = b['y0']
            if b['c']=='garage' and max(garage_levels)-min(garage_levels)<=.35:
                low=min(garage_levels)
            h = height - roof_height(b) - max(0.,b['yg']-low)
            if 2.5<=h<=40 and .65*b['h'] <= h <= 1.6*b['h']:
                results[b['i']] = dict(h=round(float(h),2),source='bu_group',support=round(support,3),ref=p['localId'])
    return results


def estimate(rows, samples):
    observed = {int(k.split('_')[0]) for k in load('rs-scan-facades.json')['facades']}
    groups = group_heights(rows)
    out = {}
    for b in rows:
        i = b['i']
        group = groups.get(i)
        scan = scan_height(b, samples)
        if scan and group and abs(scan[0]-group['h']) > 1.1:
            continue
        if scan:
            height, support = scan
            if b['rf']['m'] == 'flat':
                height -= roof_height(b)
            if not (2.5 <= height <= 40) or not (.67*b['h'] <= height <= 1.55*b['h']):
                continue
            if b['c']=='garage' and height>4:
                continue
            selected = dict(h=round(height,2),source='scan',support=support)
        elif group:
            selected = group
        else:
            continue
        # Avoid stretching calibrated photo projections.
        change = abs(selected['h']-b['h'])
        if change < .05 or (i in observed and change > 1.0):
            continue
        out[i] = selected
    return dict(sorted(out.items()))


if __name__ == '__main__':
    rows = editable()
    estimates = estimate(rows, extract_rows(rows))
    if not estimates:
        raise ValueError('No qualifying height estimates')
    print(collections.Counter(v['source'] for v in estimates.values()))
    (DATA/'rs-height-estimates.json').write_text(json.dumps(estimates,separators=(',',':'))+'\n')
