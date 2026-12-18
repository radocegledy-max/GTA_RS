"""Compare the rendered upper surface with the registered centre flight.

    python3 scripts/airborne_audit.py
    python3 scripts/airborne_audit.py --check
    python3 scripts/airborne_audit.py --baseline-ref a421e50

Run after regenerating rs-city-audit.json. Needs Node + project dependencies
and Python with numpy, scipy and shapely >= 2. A baseline uses its own engine
and asset inputs but exactly the same present-day outlines and flight samples.
This is agreement with the survey used for modelling, not an independent
estimate of real-world accuracy. Plan errors, foliage, date differences,
sensor noise and uncertainty of the local datum remain in these residuals.

coveragePct is the share of the plan inside the survey boundary. supportPct
counts compared metre cells over the whole inset plan, even outside the
survey. Each such cell has at least three returns with a model hit. The
median and p90 use each cell's median absolute vertical residual. biasCm
uses the signed median instead (positive means model above survey).
within50Pct is the share of compared cells with median absolute residual
at most 50 cm. Less than three cells leaves all four residual metrics null.
"""
import argparse
import gzip
import hashlib
import io
import json
from pathlib import Path
import shutil
import subprocess
import tarfile
import tempfile

import numpy as np
from scipy.spatial import cKDTree
import shapely as sh

ROOT = Path(__file__).resolve().parents[1]
SURVEY = ROOT / 'public/airborne'
DATA = ROOT / 'public/data'
OUT = DATA / 'rs-airborne-audit.json'
HOOK = 'scripts/airborne_mesh.mjs'


def cloud():
    meta = json.loads((SURVEY / 'index.json').read_text())
    raw = gzip.decompress((SURVEY / meta['file']).read_bytes())
    assert meta['format'] == '<HHHB' and hashlib.sha256(raw).hexdigest() == meta['dataSha256']
    points = np.frombuffer(raw, dtype=[('xyz', '<u2', 3), ('kind', 'u1')])
    assert len(points) == meta['count']
    xyz = points['xyz'][points['kind'] == 1] * meta['step'] + meta['origin']
    return xyz, sh.Polygon(meta['region'])


def meshes(rows, root=ROOT):
    records = [{'id': b['id'], 'baseY': b['baseY']} for b in rows]
    buf = subprocess.check_output(['node', HOOK], cwd=root, input=json.dumps(records).encode())
    raw = np.frombuffer(buf, dtype=np.float64).reshape(-1, 10)
    assert np.isfinite(raw).all()
    ids, starts = np.unique(raw[:, 0], return_index=True)
    assert np.array_equal(ids, [b['id'] for b in rows])
    return dict(zip(ids.astype(int), np.split(raw[:, 1:].reshape(-1, 3, 3), starts[1:])))


def baseline(rows, ref):
    # No checkout or modification to this worktree.
    commit = subprocess.check_output(['git', 'rev-parse', '--verify', '--end-of-options',
                                      ref+'^{commit}'], cwd=ROOT, text=True).strip()
    inputs = ['rimavska-sobota-dem', 'rimavska-sobota-osm', 'rs-buildings-3d',
              'rs-bu', 'rs-scan-facades', 'rs-height-estimates']
    archive = subprocess.check_output(['git', 'archive', commit, 'src', 'package.json',
                                      *['public/data/'+f+'.json' for f in inputs]], cwd=ROOT)
    with tempfile.TemporaryDirectory() as temp:
        dest = Path(temp)
        with tarfile.open(fileobj=io.BytesIO(archive)) as files:
            files.extractall(dest, filter='data')
        (dest / 'scripts').mkdir()
        (dest / 'node_modules').symlink_to(ROOT / 'node_modules', target_is_directory=True)
        shutil.copyfile(ROOT / HOOK, dest / HOOK)
        return meshes(rows, dest)


def samples(plan, xyz, tree, base):
    # Exclude facade returns, courtyard holes and low clutter, using only
    # the plan, street datum and local smoothness, never the predicted roof.
    inner = plan.buffer(-.4)
    x0,z0,x1,z1 = plan.bounds
    gx, gz = np.meshgrid(np.arange(np.floor(x0),np.ceil(x1)),np.arange(np.floor(z0),np.ceil(z1)))
    cells = int(sh.contains_xy(inner, gx+.5, gz+.5).sum())
    center = [(x0+x1)/2, (z0+z1)/2]
    pts = xyz[tree.query_ball_point(center, np.hypot(x1-x0,z1-z0)/2)]
    pts = pts[(pts[:,1] > base+1.6) & sh.contains_xy(inner, pts[:,0], pts[:,2])]
    if len(pts) < 8:
        return cells, pts[:0]
    # LAS class 1 includes trees. Require a coherent 3D plane in the
    # nearest eight returns, dropping diffuse crowns and vertical planes.
    # Steep spires, ridges and sparse margins may lose support here.
    dist, near = cKDTree(pts[:,[0,2]]).query(pts[:,[0,2]], k=8)
    d = pts[near]
    d -= d.mean(axis=1, keepdims=True)
    eig, axes = np.linalg.eigh(d.transpose(0,2,1) @ d / 8)
    smooth = ((dist[:,-1] <= 1.4) & (eig[:,0] <= .10**2)
              & (np.abs(axes[:,1,0]) >= .24) & (eig[:,1] > .025**2))
    x,z = np.floor(pts[:,[0,2]]).T
    return cells, pts[smooth & sh.contains_xy(inner,x+.5,z+.5)]


def surface(pts, faces):
    # Vertical rays at the actual return coordinates. Barycentric
    # interpolation on each hit, then take the highest rendered surface.
    x,y,z = faces.transpose(2,0,1)
    boxes = sh.box(x.min(1), z.min(1), x.max(1), z.max(1))
    i,j = sh.STRtree(sh.points(pts[:,[0,2]])).query(boxes)
    a,b,c = x[i].T
    e,f,g = z[i].T
    dx,dz = pts[j,0]-a, pts[j,2]-e
    det = (b-a)*(g-e) - (f-e)*(c-a)
    u = (dx*(g-e)-dz*(c-a))/det
    v = (dz*(b-a)-dx*(f-e))/det
    hit = (u >= -1e-8) & (v >= -1e-8) & (u+v <= 1+1e-8)
    h,k,l = y[i].T
    height = np.full(len(pts), -np.inf)
    np.maximum.at(height, j[hit], ((1-u-v)*h + u*k + v*l)[hit])
    return height


def reduce_cells(pts, error):
    """Return one [count, median |error|, median signed error] per metre cell."""
    finite = np.isfinite(error)
    if not finite.any():
        return np.empty((0,3))
    # Integer-packed keys: over ten kilometres separate consecutive rows,
    # far more than the centre survey width.
    x,z = np.floor(pts[finite][:,[0,2]]).astype(np.int64).T
    keys = x+10000*z
    values = error[finite]
    n = np.unique(keys, return_counts=True)[1]
    starts = n.cumsum()-n
    lo,hi = starts+(n-1)//2, starts+n//2

    def medians(v):
        a = v[np.lexsort((v,keys))]
        return (a[lo]+a[hi])*.5

    result = np.column_stack((n,medians(np.abs(values)),medians(values)))
    return result[n>=3]


def residuals(pts, base, faces):
    if not len(pts):
        return np.empty(0)
    y = surface(pts, faces)
    y[y<base+1.5] = np.nan
    return y-pts[:,1]


def stats(groups):
    n = len(groups)
    result = dict(points=int(groups[:,0].sum()), cells=n, medianCm=None,
                  p90Cm=None, biasCm=None, within50Pct=None)
    if n>=3:
        absolute,signed = groups[:,1:].T
        result.update(medianCm=round(100*float(np.median(absolute)),1),
                      p90Cm=round(100*float(np.percentile(absolute,90)),1),
                      biasCm=round(100*float(np.median(signed)),1),
                      within50Pct=round(100*float(np.mean(absolute<=.5)),1))
    return result


def self_test():
    # The upper surface must win independently of triangle winding,
    # projection order, roof slope, and the measured point's elevation.
    points = np.array([[.25,10,.5],[1.,0.,0.],[2.,8.,1.]])
    faces = np.array([[[0.,1.,0.],[1.,1.,0.],[0.,1.,1.]],
                      [[0.,2.,0.],[0.,6.,1.],[1.,3.,0.]]])
    assert np.allclose(surface(points,faces),[4.25,3.,-np.inf])
    # Heavily sampled areas should not dominate the matched-cell summary.
    pts = np.repeat(points,[100,3,4],axis=0)
    cells = reduce_cells(pts,np.repeat([2.,-.1,.05],[100,3,4]))
    assert stats(cells)['medianCm']==10 and stats(cells)['biasCm']==5
    assert stats(cells[:2])['medianCm'] is None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--baseline-ref')
    args = parser.parse_args()
    self_test()
    xyz,region = cloud()
    tree = cKDTree(xyz[:,[0,2]])
    plans = json.loads((DATA/'rs-city-audit.json').read_text())['buildings']
    rows = sorted([b for b in plans if b.get('aerial')],key=lambda b:b['id'])
    assert rows and len(set(b['id'] for b in rows)) == len(rows)
    sh.prepare(region)
    covered = {b['id'] for b in plans if b['p'] and region.intersects(sh.Polygon(b['p'],b['ho']))}
    assert covered == {b['id'] for b in rows}, 'Regenerate rs-city-audit.json for this survey'
    now = meshes(rows)
    old = baseline(rows,args.baseline_ref) if args.baseline_ref else None
    report,all_cells,prior,updated = {},[],[],[]
    for b in rows:
        i,base = b['id'],b['baseY']
        plan = sh.Polygon(b['p'],b['ho'])
        coverage = plan.intersection(region).area/plan.area
        assert 0<coverage<=1.00001
        total,pts = samples(plan,xyz,tree,base)
        current = residuals(pts,base,now[i])
        groups = reduce_cells(pts,current)
        assert len(groups)<=total
        report[i] = dict(coveragePct=round(100*coverage,1),
                         supportPct=round(100*len(groups)/total,1) if total else 0,
                         **stats(groups))
        all_cells.append(groups)
        if old is not None:
            previous = residuals(pts,base,old[i])
            common = np.isfinite(previous) & np.isfinite(current)
            prior.append(reduce_cells(pts[common],previous[common]))
            updated.append(reduce_cells(pts[common],current[common]))
    if old is not None:
        print('Matched returns, baseline',args.baseline_ref,stats(np.vstack(prior)))
        print('Matched returns, current',stats(np.vstack(updated)))
    print('All buildings',len(rows),'with at least three cells',
          sum(row['cells']>=3 for row in report.values()),stats(np.vstack(all_cells)))
    assert any(map(len,all_cells))
    text=json.dumps(report,indent=2,allow_nan=False)+'\n'
    if args.check:
        assert OUT.read_text()==text,'Regenerate '+OUT.name
    else:
        OUT.write_text(text)


if __name__=='__main__':
    main()
