"""Rebuild the four overlapping Hlavné námestie flight strips.

    python3 -m pip install 'laspy[lazrs]' numpy pyproj scipy
    python3 -B scripts/import_airborne.py /path/to/attachments
    python3 -B scripts/import_airborne.py --check

Only the derived cloud and its registration metadata go into public/airborne.
Each little-endian record is <HHHB, X/Y/Z in cm from origin, LAS class 1 or 2.
Class 1 includes trees, vehicles and buildings. There is no LAS RGB channel.
"""
import argparse
import gzip
import hashlib
import io
import json
import math
from pathlib import Path

import numpy as np
from scipy.ndimage import map_coordinates
from scipy.spatial import ConvexHull, cKDTree

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/airborne'
DATA = ROOT / 'public/data'
FILE = 'centre.bin.gz'
ORIGIN = [-550, -30, -260]
SCALE = 100
RECORD = np.dtype([('x','<u2'),('y','<u2'),('z','<u2'),('classification','u1')])
# The horizontal and vertical extents and rejection thresholds here are
# specific to this clip. Do not mix in new areas or other flight dates.
STRIPS = {
    81: ('423829_5360051_a', '10df3682f7eb14babed1577992e5720607c168de645f01937c1124556d0247d4'),
    82: ('423374_5359524_d', 'b60848a490f6887a5e1055674c5d7387cb1a3c09fdebaa5360431c5046db74f7'),
    83: ('423770_5359020_a', '0015c7abb613d21f52d418ac844f082b33eda2c3ee0a35ad6a155707fbccd3dc'),
    84: ('423912_5358474_d', '76c7d5cda9e11fe86dcf0578816d630531e0afe7d15994f6346c886294fb9f13')
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read_laz(folder):
    import laspy
    parts, sources = [], []
    for sid, (code, sha) in STRIPS.items():
        name = f'29_RimavskaSobota_20_{code}_c_jtsk03_bpv_clip.laz'
        path = next(folder.rglob(name), None)
        if path is None or digest(path.read_bytes()) != sha:
            raise ValueError(f'Expected {name} sha256={sha}')
        d = laspy.read(path)
        # Some LAS readers fail to resolve Esri WKT here despite the
        # explicit EPSG authority. 5514 is a different realization.
        crs = d.header.parse_crs()
        if '8353' not in str(crs) or not np.all(d.point_source_id == sid):
            raise ValueError(f'{name}: unexpected CRS or point source')
        if np.any(d.withheld) or not np.all(np.isin(d.classification, [1,2])):
            raise ValueError(f'{name}: unexpected point flags or classes')
        sources.append(dict(id=sid, file=name, sha256=sha, count=len(d.points),
                            groundCount=int((d.classification == 2).sum())))
        parts.append(np.stack([d.X, d.Y, d.Z, d.classification]))
    # These four LAS headers use 0.01 m with no offset. Retain the integer
    # source coordinates through duplicate detection and height conversion.
    return np.concatenate(parts, axis=1), sources


def bounds(*coords):
    return {'min': [float(v.min()) for v in coords], 'max': [float(v.max()) for v in coords]}


def distinct(x, z, y, cls):
    """Exact XYZ only, keeping ground when two classifications disagree."""
    key = np.zeros(len(x), dtype=np.int64)
    for a in (x, z, y):
        key = key * (int(np.ptp(a)) + 1) + (a - a.min())
    order = np.lexsort((cls != 2, key))
    return order[np.r_[True, np.diff(key[order]) != 0]]


def terrain(x, z, dem):
    # Bilinear DEM, before the game's street surface offset. No outer
    # extension or garage grade patch intersects the central square.
    size = dem['res']
    uv = (np.array([z, x]) / dem['span'] + .5) * (size - 1)
    h = np.asarray(dem['h']).reshape(size, size)
    return map_coordinates(h, uv, order=1, mode='nearest')


def register(x, z, residual):
    """Robust local datum fit, without flattening fine relief or roof planes."""
    # Give each 2 m cell one vote regardless of overlap or sampling density.
    gx = np.floor(x/2).astype(int)
    gz = np.floor(z/2).astype(int)
    groups = gx + gz * 500
    order = np.lexsort((residual, groups))
    _, starts, n = np.unique(groups[order], return_index=True, return_counts=True)
    lo, hi = order[starts+(n-1)//2], order[starts+n//2]
    m = n >= 4
    cells = np.stack([gx[hi]*2+1, gz[hi]*2+1], axis=1)[m]
    medians = (residual[hi] + residual[lo])[m]/2
    tree = cKDTree(cells)
    xx, zz = np.meshgrid(np.arange(ORIGIN[0], -130, 10), np.arange(ORIGIN[2], 120, 10))
    grid = np.stack([xx.ravel(), zz.ravel()], axis=1)
    correction = np.zeros(len(grid))
    for j, near in enumerate(tree.query_ball_point(grid, 25)):
        # Near clip edges and under large blocks, use the nine nearest cells.
        if len(near) < 9:
            near = tree.query(grid[j], k=9)[1]
        dist = np.linalg.norm(cells[near] - grid[j], axis=1)
        weights = np.exp(-.5 * (dist/12)**2)
        correction[j] = .14 - np.average(medians[near], weights=weights)
    return np.rint(SCALE * correction).astype(np.int64).reshape(xx.shape)


def correction_cm(x, z, grid):
    """Interpolate signed cm at packed X,Z offsets. Round ties upwards."""
    ix, u = np.divmod(np.asarray(x, dtype=np.int64), 1000)
    iz, v = np.divmod(np.asarray(z, dtype=np.int64), 1000)

    def row(j):
        return (1000-u)*grid[j, ix] + u*grid[j, ix+1]

    return ((1000-v)*row(iz) + v*row(iz+1) + 500000)//1000000


def compress(data):
    buf = io.BytesIO()
    with gzip.GzipFile(fileobj=buf, mode='wb', mtime=0, compresslevel=6) as out:
        out.write(data)
    return buf.getvalue()


def compile_cloud(folder):
    from pyproj import Transformer
    (e, n, bpv, cls), sources = read_laz(folder)
    source_bounds = bounds(e/SCALE, n/SCALE, bpv/SCALE)
    origin = json.loads((DATA/'rimavska-sobota-osm.json').read_text())['origin']
    dem = json.loads((DATA/'rimavska-sobota-dem.json').read_text())
    centre = round(dem['center_m']*SCALE)
    lon, lat = Transformer.from_crs(8353, 4326, always_xy=True).transform(e/SCALE, n/SCALE)
    x = (lon-origin['lon'])*111320*math.cos(math.radians(origin['lat']))
    z = (origin['lat']-lat)*111320
    qx = np.rint((x-ORIGIN[0])*SCALE).astype(np.int64)
    qz = np.rint((z-ORIGIN[2])*SCALE).astype(np.int64)
    x, z = qx/SCALE + ORIGIN[0], qz/SCALE + ORIGIN[2]
    land = terrain(x, z, dem)
    residual = (bpv-centre)/SCALE - land
    ground = cls == 2
    grid = register(x[ground], z[ground], residual[ground])
    dy = correction_cm(qx, qz, grid)
    qy = bpv - centre + dy - ORIGIN[1]*SCALE
    above = residual + dy/SCALE - .14
    # Verified gap: three strips agree on the real spire at ~52 m.
    # Four unclassified points from strip 82 sit alone at 79–89 m.
    # Below -3 m the only returns are unclassified sub-surface noise.
    low, high = above < -3, above > 60
    if np.any((low | high) & ground):
        raise ValueError('Ground returns outside the validated interval')
    valid = np.flatnonzero(~(low | high))
    keep = valid[distinct(e[valid], n[valid], bpv[valid], cls[valid])]
    packed = keep[distinct(qx[keep], qz[keep], qy[keep], cls[keep])]
    # Nearby XZ columns together improve gzip and repeatability.
    ix = packed[np.lexsort((qy[packed], qx[packed], qz[packed], qx[packed]//100))]
    points = np.empty(len(ix), dtype=RECORD)
    for field, column in zip(RECORD.names, (qx, qy, qz, cls)):
        if column[ix].min() < 0 or column[ix].max() > np.iinfo(points[field].dtype).max:
            raise ValueError(f'Overflow in {field}')
        points[field] = column[ix]
    raw = points.tobytes()
    archive = compress(raw)
    a, b, c = x[ix], qy[ix]/SCALE + ORIGIN[1], z[ix]
    xz = np.column_stack((qx[ix], qz[ix]))
    hull = ConvexHull(xz)
    ring = np.column_stack((a,c))[hull.vertices[::-1]]
    g = ix[ground[ix]]
    calibration = dict(
        centerM=centre/SCALE, streetOffsetM=.14, cellM=2, radiusM=25, sigmaM=12,
        x0=ORIGIN[0], z0=ORIGIN[2], spacingM=10, rows=grid.shape[0], cols=grid.shape[1],
        correctionCm=grid.ravel().tolist(),
        inverse='Bpv_cm = gameY_cm + centerM*100 - round(bilinear(correctionCm, X, Z)). '
                'Row-major grid starts at (x0,z0), positive x columns and positive z rows. Round half up.',
        groundResidualQuantiles=[.05,.5,.95],
        beforeM=np.quantile(residual[g],[.05,.5,.95]).round(3).tolist(),
        afterM=np.quantile(above[g],[.05,.5,.95]).round(3).tolist())
    info = dict(
        version=1, file=FILE, format='<HHHB', stride=RECORD.itemsize, step=1/SCALE, origin=ORIGIN,
        count=len(points), groundCount=len(g), classes={'1':'unclassified','2':'ground'},
        sourceCount=len(sources), rawCount=len(e), sources=sources,
        excluded=dict(below=int(low.sum()), above=int(high.sum()),
                      duplicateXYZ=len(valid)-len(keep), quantizedXYZ=len(keep)-len(ix)),
        horizontalCRS='EPSG:8353', verticalDatum='Bpv', mapOrigin=origin,
        sourceBounds=source_bounds, bounds=bounds(a,b,c),
        bpvRangeM=[float(bpv[ix].min()/SCALE),float(bpv[ix].max()/SCALE)],
        region=ring.tolist(), regionAreaM2=round(hull.volume/SCALE**2, 2),
        calibration=calibration, sha256=digest(archive), dataSha256=digest(raw))
    if not np.array_equal(qy[ix]+ORIGIN[1]*SCALE+centre-dy[ix], bpv[ix]):
        raise ValueError('Lost original vertical reference')
    return archive, info


def verify(archive, info):
    if digest(archive) != info['sha256'] or len(archive) > 10_000_000:
        raise ValueError('Unexpected compressed asset')
    raw = gzip.decompress(archive)
    if digest(raw) != info['dataSha256'] or len(raw) != 7*info['count']:
        raise ValueError('Inconsistent payload')
    points = np.frombuffer(raw, dtype=RECORD)
    x, y, z, cls = (points[k].astype(np.int64) for k in RECORD.names)
    if len(distinct(x, z, y, cls)) != len(points):
        raise ValueError('Duplicate packed point')
    if not np.all(np.isin(cls,[1,2])) or int((cls==2).sum()) != info['groundCount']:
        raise ValueError('Unexpected classification')
    if info['rawCount'] != len(points)+sum(info['excluded'].values()):
        raise ValueError('Source accounting failed')
    if info['sourceCount'] != 4 or {s['id']:s['sha256'] for s in info['sources']} != {
            i: pair[1] for i,pair in STRIPS.items()}:
        raise ValueError('Unexpected strip inventory')
    if info['origin'] != ORIGIN or info['step'] != .01 or info['format'] != '<HHHB':
        raise ValueError('Changed packing contract')
    coords = [(v/SCALE+o) for v,o in zip((x,y,z),ORIGIN)]
    if bounds(*coords) != info['bounds']:
        raise ValueError('Inconsistent bounds')
    cal = info['calibration']
    grid = np.array(cal['correctionCm']).reshape(cal['rows'],cal['cols'])
    bpv = y+ORIGIN[1]*SCALE+round(cal['centerM']*SCALE)-correction_cm(x,z,grid)
    if [bpv.min()/SCALE,bpv.max()/SCALE] != info['bpvRangeM']:
        raise ValueError('Invalid inverse datum transform')
    if not 73000 < info['regionAreaM2'] < 75000 or not 1_500_000 < len(points) < 1_505_038:
        raise ValueError('Unexpected point count or coverage')
    print(f"{len(points):,} points, {info['groundCount']:,} ground, "
          f"{info['regionAreaM2']:,.1f} m², {len(archive):,} bytes")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path, nargs='?', help='Folder containing the four original clips')
    parser.add_argument('--check', action='store_true', help='Verify the published pair without rebuilding')
    args = parser.parse_args()
    if args.check:
        verify((OUT/FILE).read_bytes(), json.loads((OUT/'index.json').read_text()))
    elif args.folder:
        archive, info = compile_cloud(args.folder)
        verify(archive, info)
        OUT.mkdir(exist_ok=True)
        (OUT/FILE).write_bytes(archive)
        (OUT/'index.json').write_text(json.dumps(info, ensure_ascii=False, separators=(',',':'))+'\n')
    else:
        parser.error('Supply a source folder or --check')


if __name__ == '__main__':
    main()
