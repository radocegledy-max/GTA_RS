"""Count registered SRF1 samples in the default city audit, using NumPy and Shapely 2.

    python3 -B scripts/city_audit.py       # refresh plans and model tops
    python3 -B scripts/audit_returns.py    # produce src/data/return-counts.json
    python3 -B scripts/city_audit.py       # include counts in the public reports
    python3 -B scripts/audit_returns.py --check

One entry per audited ID. Count stored SRF1 samples, not raw LAS returns.
Exclude footprint boundaries, holes and points at/below DEM+0.48 m. Keep
samples through the structural top (excluding aerials) + 5 m, with no ceiling for unmodelled plans.
highCells counts occupied, world-aligned 1 m cells with two or more non-green
samples strictly inside by >0.6 m and >1.5 m above the model top. Five cells
are a review cue only. Trees, chimneys, scan registration and differences
between survey dates can all put samples above a model. Zero is not evidence
that the roof fits, particularly for sparse or missing scans.
"""
import argparse
from collections import defaultdict
import gzip
import hashlib
import json
from pathlib import Path
import struct

import numpy as np
import shapely as sh

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'public/data'
TILES = ROOT / 'public/scan-tiles'
OUT = ROOT / 'src/data/return-counts.json'
HEADER = struct.Struct('<4sI7f')


def read(path):
    return json.loads(path.read_text())


class Dem:
    def __init__(self, data):
        n = data['res']
        self.grid = np.array(data['h'], dtype=np.float32).reshape(n,n)
        # Match the runtime and Blender DEM without changing the source.
        grade = read(ROOT / 'src/data/garage-grade.json')
        if all(data.get(k) == grade[k] for k in ('res','span','center_m')):
            for patch in (grade,grade.get('sobotka'),grade.get('court')):
                if not patch:continue
                y, x = patch['row'], patch['col']
                delta = np.asarray(patch['delta'], dtype=float)
                self.grid[y:y+len(delta), x:x+delta.shape[1]] += delta
        self.span = data['span']
        self.step = self.span / (n - 1)
        self.x0 = self.z0 = -self.span / 2
        self.full = self.grid
        west = read(ROOT / 'src/data/sobotka-dem.json')
        if (n, self.z0, data.get('center_m')) == (west['rows'], west['z0'], west['center_m']):
            strip = np.asarray(west['h'],dtype=np.float32).reshape(n,west['cols'])
            dy = self.grid[:,0].astype(float) - strip[:,-1]
            for i in range(4):
                t = 1 - i/4
                strip[:,-1-i] += dy*t*t*(3-2*t)
            main = np.hstack([strip[:,:-1], self.grid])
            south = read(ROOT / 'src/data/south-dem.json')
            extended = np.asarray(south['h'],dtype=np.float32).reshape(south['rows'],south['cols'])
            self.full = np.vstack([main, extended[1:,:]])
            self.x0 = west['x0']

    def height(self, x, z):
        # Match DemField.heightAt at each point, even on steep sites.
        rows,cols = self.full.shape
        u = np.clip((x-self.x0)/self.step, 0, cols-1)
        v = np.clip((z-self.z0)/self.step, 0, rows-1)
        i = np.minimum(u.astype(np.int32), cols-2)
        j = np.minimum(v.astype(np.int32), rows-2)
        a,b = u-i,v-j
        h = self.full
        return ((1-a)*h[j,i]+a*h[j,i+1])*(1-b) + ((1-a)*h[j+1,i]+a*h[j+1,i+1])*b


def registration_offsets(entry, raw):
    if hashlib.sha256(raw).hexdigest() != entry['source']:
        raise ValueError('Survey source changed, rebuild registration')
    path = ROOT/'public/scan-registration'/(entry['key'][:20]+'.bin.gz')
    data = gzip.decompress(path.read_bytes())
    if len(data) != 2*entry['n'] or hashlib.sha256(data).hexdigest() != entry['key']:
        raise ValueError('Damaged registration file')
    cm = np.frombuffer(data, '<i2')
    if np.count_nonzero(cm) != entry['changed']:
        raise ValueError('Registration count mismatch')
    return cm


def sample_tile(tile, bias, plans, tree, tops, dem, counts, cells, observe=None, registration=None):
    with gzip.open(TILES / tile['file'], 'rb') as stream:
        header = stream.read(HEADER.size)
        magic,n,*bounds = HEADER.unpack(header)
        if magic != b'SRF1' or n != tile['n']:
            raise ValueError(f"Bad SRF1 header in {tile['file']}")
        # The file extents, rather than nominal tile boundaries, include
        # edge voxels that may cross a tile after applying registration.
        x0,y0,z0,sx,sy,sz,_ = bounds
        x0 -= bias[0]
        z0 -= bias[1]
        hits = tree.query(sh.box(x0,z0,x0+sx,z0+sz))
        payload = stream.read()
    if len(payload) != n*10:
        raise ValueError(f"Bad SRF1 payload in {tile['file']}")
    if not len(hits):
        return n
    deltas = np.frombuffer(payload, '<u2', 3*n).reshape(3,n)
    # Position differences are encoded modulo 65536. Use doubles after
    # decoding so a float32 conversion cannot move a sample across an edge.
    x,y,z = [lo+np.cumsum(delta,dtype=np.uint16)*(size/65535.)
             for delta,lo,size in zip(deltas,(x0,y0,z0),(sx,sy,sz))]
    if registration:
        if n != registration['n']:
            raise ValueError('Wrong tile length')
        y -= registration_offsets(registration, header+payload) / 100.
    rgb = np.frombuffer(payload, 'u1', 3*n, 6*n).reshape(3,n)
    order = np.argsort(x)
    x,y,z = x[order],y[order],z[order]
    for j in hits:
        poly,top = plans[j],tops[j]
        left,bottom,right,upper = poly.bounds
        a,b = np.searchsorted(x,[left,right])
        ix = np.flatnonzero((z[a:b]>bottom)&(z[a:b]<upper)&(y[a:b]<=top+5.0))+a
        if not len(ix):
            continue
        ix = ix[sh.contains_xy(poly,x[ix],z[ix])]
        if not len(ix):
            continue
        ix = ix[y[ix]>dem.height(x[ix],z[ix])+.48]
        if observe is not None and len(ix):
            observe(j,x[ix],y[ix],z[ix])
        counts[j] += len(ix)
        above = ix[y[ix]>top+1.5]
        if len(above):
            # A simple green-dominance check limits foliage in the review
            # metric. It never removes samples from the footprint count.
            r,g,b = rgb[:,order[above]]
            above = above[~((g>1.08*r)&(g>1.10*b))]
            xx,zz = x[above],z[above]
            interior = ~sh.dwithin(poly.boundary, sh.points(xx,zz), .60)
            if np.any(interior):
                # Signed coordinates are safely within ±2016 m. Merge
                # evidence across tile seams before requiring two samples.
                key = np.floor(xx[interior]).astype(np.int64)*65536 + np.floor(zz[interior]).astype(np.int64)
                cells[j].append(key)
    return n


def audit(rows, observe=None, *, include_original=False):
    if len({r['id'] for r in rows}) != len(rows):
        raise ValueError('Duplicate building IDs')
    dem = Dem(read(DATA/'rimavska-sobota-dem.json'))
    bias = read(DATA/'rs-wall-alignment.json')['registration']['bias']
    index = read(TILES/'index.json')
    plans = [sh.Polygon(row['p'],row.get('ho')) for row in rows]
    if not np.all(sh.is_valid(plans)):
        raise ValueError('Invalid audit plans')
    sh.prepare(plans)
    tree = sh.STRtree(plans)
    tops = [float('inf') if row.get('top') is None else row.get('structureTop',row['top'])+row['baseY'] for row in rows]
    counts = np.zeros(len(rows), dtype=np.int64)
    cells = defaultdict(list)
    registration = read(ROOT/'src/data/scan-registration.json')['tiles']
    if not registration.keys() <= {t['file'] for t in index['tiles']}:
        raise ValueError('Unmatched registration file')
    total = 0
    for tile in index['tiles']:
        if tile['file'] not in registration:
            total += sample_tile(tile,bias,plans,tree,tops,dem,counts,cells,observe)
    if include_original:
        before_counts = counts.copy()
        before_cells = defaultdict(list, {j:items.copy() for j,items in cells.items()})
    for tile in index['tiles']:
        entry = registration.get(tile['file'])
        if entry is None:
            continue
        if include_original:
            sample_tile(tile,bias,plans,tree,tops,dem,before_counts,before_cells)
        total += sample_tile(tile,bias,plans,tree,tops,dem,counts,cells,observe,entry)
    if total != index['totalSurfels']:
        raise ValueError('Incomplete SRF1 tile index')
    result = {}
    for j,row in enumerate(rows):
        high = 0
        if j in cells:
            _,support = np.unique(np.concatenate(cells[j]), return_counts=True)
            high = int(np.count_nonzero(support>=2))
        result[str(row['id'])] = dict(count=int(counts[j]), highCells=high)
        if include_original:
            raw_high = 0
            if j in before_cells:
                _, raw_support = np.unique(np.concatenate(before_cells[j]),return_counts=True)
                raw_high = int(np.count_nonzero(raw_support>=2))
            if raw_high != high or before_counts[j] != counts[j]:
                result[str(row['id'])].update(rawCount=int(before_counts[j]),rawHighCells=raw_high)
    print(f"{len(index['tiles'])} tiles, {total} SRF1 samples, registration: {-bias[0]:+.3f}, {-bias[1]:+.3f}")
    print(f"{len(rows)} plans, {counts.sum()} contained samples, {np.count_nonzero(counts)} with samples, "
          f"{sum(r['highCells']>=5 for r in result.values())} with 5+ high cells")
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true',help='verify committed counts without replacing them')
    args = parser.parse_args()
    rows = read(DATA/'rs-city-audit.json')['buildings']
    output = audit(rows,include_original=True)
    if args.check:
        if read(OUT) != output:
            raise SystemExit('Regenerate src/data/return-counts.json')
    else:
        OUT.write_text(json.dumps(output,separators=(',',':'))+'\n')
