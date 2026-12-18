"""Refine house coverings and roof valleys without changing the registered heights.

python3 -B scripts/house_roofs44.py ../scratch/rs-zbgis.png --write
Requires OpenCV, py_straight_skeleton 0.1.0, Shapely 2, NumPy and Node.
Make the private orthomosaic with scripts/roofs_ortho.py (Ortofotomozaika SR,
GKÚ Bratislava and NLC). Compare against the local RS_Orthophoto_2048.jpg
and registered SRF1 returns. Optionally supply the pre-extracted SRF1 cache
used by house_roof_review.py via --cache. Never edit the raw imagery.
"""
import argparse
from collections import Counter
from itertools import product
import json
from pathlib import Path
import subprocess

import cv2 as cv
import numpy as np
from py_straight_skeleton import compute_skeleton
import shapely as sh

import house_roof_review as review
from house_roof_review import ROOT, DATA, read
import roofs_survey as roof

SOURCE = ROOT/'src/data'
EXPORT = """
import fs from 'node:fs';
import {useMeasuredHeights} from './src/engine/surveyHeights.js';
const read=n=>JSON.parse(fs.readFileSync('public/data/'+n+'.json'));
const models=read('rs-buildings-3d');
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
console.log(JSON.stringify(models.filter(b=>b.c==='house' && ['mansard','hip'].includes(b.rf?.m) &&
 !b.zbgis && !b.square && !b.sectionEave && !b.airborneRoof && !b.amphitheatre &&
 !b.ho?.length && ![2972,2924,5078,5085,5098,5300].includes(b.i) && (b.rf.m!=='mansard' || b.rf.d))));
"""


def sample(pixels):
    if pixels is None or len(pixels) < 7:
        return
    median = np.median(pixels, axis=0)
    coverage = np.mean(abs(pixels-median).mean(1) < 40)
    return [*np.rint(median).astype(int).tolist(), len(pixels), round(float(coverage), 2)]


def upper_colours(row, pts):
    if pts is None:
        return
    x, y, z, red, green, blue = pts
    good = (y > row['baseY']+row['h']+.35) & (y < row['baseY']+row['top']+.4)
    keys = (np.floor(x[good]/.65)*1e5+np.floor(z[good]/.65)).astype('i8')
    order = np.argsort(-y[good])
    _, subset = np.unique(keys[order], return_index=True)
    idx = np.flatnonzero(good)[order[subset]]
    return sample(np.c_[red[idx], green[idx], blue[idx]])


def family(rgb, primary=False):
    """Classify appearance only. Colour does not identify a product or substrate."""
    if not rgb:
        return
    r, g, b, n, share = rgb
    if n < (28 if primary else 7) or share < (.55 if primary else .45):
        return
    if r-g >= (25 if primary else 14) and r-b >= (32 if primary else 18) and r > 90:
        return 'tile'
    if r-g <= (8 if primary else 12) and r-b <= (9 if primary else 13) and g <= b+6 and g <= r+24 and b > 65:
        return 'slate'
    if r-g >= (15 if primary else 9) and r-b >= (17 if primary else 12):
        return 'brown'


def covering(b, row, pts, alignment, original, albedo):
    i = str(b['i'])
    if i not in original or not original[i][0].startswith('zbgis'):
        return
    old = b['originalRoof']
    aerial = sample(roof.core(b, 8192/4032, 4095.5, True))
    local = sample(roof.core(b, *alignment))
    scan = upper_colours(row, pts)
    primary = family(aerial, True)
    secondary = [family(local), family(scan)]
    red = ('tile', 'brown')
    if (primary == 'tile' and old == 'roofSlate' and
            any(v in red for v in secondary) and 'slate' not in secondary):
        key = 'roofTerra'
    elif (primary == 'slate' and old in ('roofTerra', 'roofBrownTile') and
          'slate' in secondary and not any(v in red for v in secondary)):
        key = 'roofSlate'
    else:
        return
    # Match the orthomosaic exposure adjustment in roofs_survey. Refit the
    # multiplier to the selected texture instead of carrying the old tint.
    target = np.clip(np.array(aerial[:3])*.89+7, 45, 207)
    base = np.array(albedo[key])
    tint = np.round(np.clip(roof.linear(target)/base, .22, 14), 3)
    was = roof.encode(np.array(albedo[old])*original[i][1:])
    now = roof.encode(base*tint)
    if np.linalg.norm(target-now)+5 >= np.linalg.norm(target-was):
        return
    refs = {'gku': aerial[:3]}
    if secondary[0]:
        refs['ortho'] = local[:3]
    if secondary[1]:
        refs['srf'] = scan[:3]
    return dict(key=key, rgb=tint.tolist(), refs=refs)


def profiles(p, xy):
    """Straight skeleton with optional gables at supported terminal hips."""
    sk = compute_skeleton(p[::-1].tolist(), [])
    nodes = np.array([[v.position.x, v.position.y, v.time] for v in sk.nodes])
    nodes[:, 2] /= nodes[:, 2].max()
    nodes = nodes.round(5)
    faces = [f[:-1] for f in sk.get_faces()]
    n = len(p)
    if np.min(nodes[n:, 2]) <= 0 or len(faces) != n:
        return
    shell = sh.Polygon(p)
    e = np.roll(nodes[:n, :2], -1, axis=0)-nodes[:n, :2]
    unit = e/np.linalg.norm(e, axis=1)[:, None]
    ends = []
    for j, f in enumerate(faces):
        if len(f) != 3:
            continue
        a, b, k = f
        if not (a == j and b == (j+1) % n and k >= n):
            return
        if max(abs(unit[j]@unit[j-1]), abs(unit[j]@unit[(j+1) % n])) > .065 or nodes[k, 2] < .4:
            continue
        if all(len(faces[side]) > 3 and k in faces[side] for side in [j-1, (j+1) % n]):
            ends.append(j)
    if len(ends) > 4:
        return
    for active in product([False, True], repeat=len(ends)):
        v = nodes.copy()
        gables = [j for j, on in zip(ends, active) if on]
        for j in gables:
            a, b, k = faces[j]
            v[k, :2] = .5*(v[a, :2]+v[b, :2])
        polygons = [sh.Polygon(v[f, :2]) for j, f in enumerate(faces) if j not in gables]
        if any(not q.is_valid or q.area < .0001 for q in polygons):
            continue
        if abs(shell.area-sum(q.area for q in polygons)) > .001:
            continue
        if sh.union_all(polygons).symmetric_difference(shell).area > .001:
            continue
        y = np.full(len(xy), np.nan)
        for j, f in enumerate(faces):
            if j in gables:
                continue
            idx = sh.intersects_xy(sh.Polygon(v[f, :2]), xy[:, 0], xy[:, 1])
            if not idx.any():
                continue
            a, b = f[:2]
            step = v[b, :2]-v[a, :2]
            normal = np.array([-step[1], step[0]])
            dist = (v[f, :2]-v[a, :2])@normal
            slope = np.dot(dist, v[f, 2])/np.dot(dist, dist)
            # If moving an end invalidates the adjacent plane, skip it.
            if np.max(abs(dist*slope-v[f, 2])) > .035:
                break
            y[idx] = (xy[idx]-v[a, :2])@normal*slope
        else:
            if np.isfinite(y).all():
                yield v, faces, gables, y


def solve(b, row, xyz, old):
    """Select the roof on interleaved two-metre training cells only."""
    h = row['h']
    rise = row['top']-h
    g = xyz[:, 2]-h
    p = np.array(b['rf']['e'])
    if rise < .7:
        return
    valid = (np.floor(xyz[:, 0]/2).astype(int)+np.floor(xyz[:, 1]/2).astype(int)) % 2 == 1
    if min(valid.sum(), (~valid).sum()) < 26:
        return
    before = abs(g-old*rise)
    best = None
    plain = None
    for nodes, faces, gables, y in profiles(p, xyz[:, :2]):
        err = abs(g-y*rise)
        if not gables:
            plain = err
        elif plain is None:
            continue
        score = np.mean(err[~valid].clip(max=1.6))+.01*len(gables)
        if best is None or score < best[0]:
            best = score, nodes, faces, gables, y, err
    if not best:
        return
    _, nodes, faces, gables, y, err = best
    for fold in [~valid, valid]:
        gain = np.mean((before-err)[fold])
        if gain < .11 or gain < .155*np.mean(before[fold]):
            return
        if np.median(err[fold]) > .62 or np.mean(err[fold] < .7) < .6:
            return
    if np.sum((err < .54) & (y > .72)) < 6 or np.sum((err < .54) & (y < .49)) < 6:
        return
    return dict(nodes=nodes[len(p):].tolist(), faces=faces, ends=gables,
                old=round(before[valid].mean()*100), new=round(err[valid].mean()*100),
                tested=int(valid.sum()))


# Recompute the withheld errors on the actual triangulation as a separate
# check. Here Y is street-relative in both the JS mesh and the SRF1 data.
RENDER = """
import fs from 'node:fs';
import {renderHouseRoof44} from './src/engine/houseRoofs44.js';
const out={};
for(const b of JSON.parse(fs.readFileSync(0,'utf8'))){
  out[b.i]=[];
  const collector={
    addTri(key,p,q,r){if(key==='roof')out[b.i].push([p,q,r]);},
    addQuad(){}
  };
  if(!renderHouseRoof44(b,b.h,collector,'roof'))throw Error('Missing roof '+b.i);
}
console.log(JSON.stringify(out));
"""


def validate_meshes(jobs, out):
    chosen = [(b, xyz) for b, _, xyz in jobs if out.get(b['i'], {}).get('mesh')]
    models = [dict(b, roofMesh44=out[b['i']]['mesh']) for b, _ in chosen]
    actual = json.loads(subprocess.check_output(
        ['node', '--input-type=module', '-e', RENDER], cwd=ROOT, input=json.dumps(models).encode()))
    residuals = []
    for model, xyz in chosen:
        i = model['i']
        record = out[i]['mesh']
        valid = (np.floor(xyz[:, 0]/2).astype(int)+np.floor(xyz[:, 1]/2).astype(int)) % 2 == 1
        pts = xyz[valid]
        y = np.full(len(pts), np.nan)
        for tri in actual[str(i)]:
            p, q, r = np.array(tri)[:, [0, 2, 1]]
            basis = np.array([(q-p)[:2], (r-p)[:2]])
            if abs(np.linalg.det(basis)) < 1e-10:
                raise ValueError(f'Zero-area triangle on {i}')
            u, v = ((pts[:, :2]-p[:2])@np.linalg.inv(basis)).T
            hit = (u >= -1e-6) & (v >= -1e-6) & (u+v <= 1.000001)
            y[hit] = (p[2]+u*(q[2]-p[2])+v*(r[2]-p[2]))[hit]
        err = abs(pts[:, 2]-y)
        if not np.isfinite(y).all() or abs(100*np.mean(err)-record['new']) > 1.5:
            raise ValueError(f'Unexpected surface or missing triangle on {i}')
        residuals.extend(err)
    if residuals:
        print('Withheld SRF1 cells, rendered MAE and median (m):',
              len(residuals), np.mean(residuals), np.median(residuals))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('image')
    parser.add_argument('--cache', type=Path)
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    buildings = json.loads(subprocess.check_output(
        ['node', '--input-type=module', '-e', EXPORT], cwd=ROOT))
    audit = {b['id']: b for b in read(DATA/'rs-city-audit.json')['buildings']}
    skip = {int(i) for name in ('house-gables', 'house-sections', 'house-roof-review')
            for i in read(SOURCE/f'{name}.json')}
    buildings = [b for b in buildings if b['i'] not in skip and audit[b['i']]['kind'] == 'model']
    samples = {} if args.cache else review.extract([audit[b['i']] for b in buildings])
    original = read(DATA/'rs-roof-survey.json')
    albedo = read(SOURCE/'roof-albedo.json')
    alignment = roof.alignment()
    roof.reference = cv.imread(args.image)[:, :, ::-1]
    assert roof.reference.shape == (8192, 8192, 3)
    out, jobs = {}, []
    for b in buildings:
        i = b['i']
        if args.cache and (path := args.cache/f'{i}.npz').exists():
            with np.load(path) as raw:
                points = raw['data']
        else:
            points = samples.get(i)
        finish = covering(b, audit[i], points, alignment, original, albedo)
        if finish:
            out[i] = {'finish': finish}
        rf = b['rf']
        if points is None or not rf.get('e') or (rf['m'] == 'hip' and len(rf['e']) == 4):
            continue
        if len(rf['e']) > 20 or len(rf['e']) != len(b['p']):
            continue
        if np.max(np.linalg.norm(np.array(rf['e'])-b['p'], axis=1)) > .85:
            continue
        xyz = review.roof_samples(audit[i], points)
        if xyz is None:
            continue
        mesh = {'id': i, 'outer': rf['e'], 'points': xyz[:, :2].tolist(),
                'options': [[row[0] for row in rf.get('k', [])]]}
        jobs.append((b, mesh, xyz))
    baseline = json.loads(subprocess.check_output(
        ['node', '--input-type=module', '-e', review.PROJECT], cwd=ROOT,
        input=json.dumps([m for b, m, xyz in jobs]).encode()))
    for b, mesh, xyz in jobs:
        i = b['i']
        values = baseline[str(i)][0]
        if b['rf']['m'] == 'hip':
            old = review.hip(mesh['outer'], xyz)
        elif values:
            old = np.array(values)*.00001
        else:
            continue
        section = solve(b, audit[i], xyz, old)
        if section:
            out.setdefault(i, {})['mesh'] = section
    validate_meshes(jobs, out)
    print(len(out), Counter(k for b in out.values() for k in b))
    if args.write:
        path = SOURCE/'house-roofs44.json'
        path.write_text(json.dumps(dict(sorted(out.items())), separators=(',', ':'))+'\n')


if __name__ == '__main__':
    main()
