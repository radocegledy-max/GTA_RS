"""Find the ridge direction on rectangular houses in Rimavská Sobota.

python3 -B scripts/house_gables.py path/to/rs-zbgis.png [--cache points] [--write]
Produce the private orthomosaic with scripts/roofs_ortho.py (Ortofotomozaika
SR © GKÚ Bratislava, NLC). Only derived measurements go into the repository.
The optional cache uses house_roof_review's registered SRF1 arrays.
"""
import argparse
import json
import subprocess
from collections import Counter
from pathlib import Path

import cv2 as cv
import numpy as np
from house_roof_review import extract, DATA, ROOT, read

EXPORT = """
import fs from 'node:fs';
import {useMeasuredHeights} from './src/engine/surveyHeights.js';
const read=n=>JSON.parse(fs.readFileSync('public/data/'+n+'.json'));
const models=read('rs-buildings-3d');
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
console.log(JSON.stringify(models.filter(b=>b.c==='house' && b.rf?.m==='hip' &&
 b.p.length===4 && b.rf.e?.length===4 && !b.zbgis && !b.square &&
 !b.sectionEave && !b.airborneRoof && !b.ho?.length && b.i!==2972)));
"""


def contrast(img, p, k):
    """Four profiles across the observed ridge, including both ends.
    Reject isolated patches, shadows missing from part of the roof and
    ridges whose position changes substantially along the building.
    """
    p = np.roll(p, -k, axis=0)
    u, v = np.linalg.norm(np.roll(p, -1, axis=0)-p, axis=1).reshape(2, 2).mean(0)
    if min(u, v) < 5 or v > u*2:
        return
    t1, t2 = np.meshgrid(np.linspace(0, 1, 51), np.linspace(0, 1, 41))
    a = p[0]+(p[1]-p[0])*t1[:, :, None]
    c = p[3]+(p[2]-p[3])*t1[:, :, None]
    x, z = (a+(c-a)*t2[:, :, None]).transpose(2, 0, 1)
    g = cv.remap(img, ((x+2016)*8192/4032-.5).astype('f'),
                 ((z+2016)*8192/4032-.5).astype('f'), cv.INTER_LINEAR).mean(axis=2)
    t = min(8, max(1, int(round(60/u))))
    ranges = [(t, t+5), (13, 23), (27, 37), (46-t, 51-t)]
    profiles = np.stack([np.median(g[:, a:c], axis=1) for a, c in ranges])
    top = np.median(profiles[:, 7:14], axis=1)
    d = np.median(profiles[:, 27:34], axis=1)-top
    sign = np.sign(np.median(d))
    if abs(np.median(d)) < 21 or np.min(d*sign) < 14:
        return
    bands = (profiles-top[:, None])*sign/abs(d[:, None])
    gradient = bands[:, 12:31]-bands[:, 9:28]
    ridge = np.argmax(gradient, axis=1)+10.5
    strength = np.max(gradient, axis=1)
    signed = (np.median(g[27:33], axis=0)-np.median(g[8:14], axis=0))*sign
    ends = np.r_[signed[t:t+5], signed[46-t:51-t]]
    if min(np.percentile(ends, 20), np.percentile(signed[t:51-t], 20)) < 8:
        return
    drift = np.percentile(abs((profiles[[0, 3]]-profiles[[1, 2]])[:, 7:34]), 60, axis=1)
    if max(drift) > max(np.median(abs(d))*.50, 14):
        return
    if max(abs(ridge-20)) > 6 or ridge.std() > 3 or np.median(strength) < .28:
        return
    if min(strength) < .2 or np.std(d) > .54*abs(np.mean(d)):
        return
    return np.rint(d).astype(int).tolist()


def returns(row, points, p):
    """Test both gable directions against the generic hip in 45 cm cells.
    Only cells on which the profiles disagree by >65 cm can vote. A fit
    supported by only one end cannot independently select a gable.
    """
    if points is None:
        return {}
    h, top = row['h'], row['top']
    rise = top-h
    x, y, z, red, green, blue = points
    y = y-row['baseY']-h
    good = (y > -.4) & (y < rise+.7) & ~((green > 1.08*red) & (green > 1.10*blue))
    if good.sum() < 15:
        return {}
    order = np.argsort(-y[good])
    key = (np.floor(x[good]/.45)*40000+np.floor(z[good]/.45)).astype(np.int64)
    _, pick = np.unique(key[order], return_index=True)
    idx = np.flatnonzero(good)[order[pick]]
    pts = np.c_[x[idx], z[idx]]
    edges = np.roll(p, -1, axis=0)-p
    u, v = np.linalg.norm(edges, axis=1).reshape(2, 2).mean(0)
    d = np.stack([((pts-start) @ np.array([edge[1], -edge[0]]))/np.linalg.norm(edge)
                  for start, edge in zip(p, edges)])
    g0 = np.minimum(d[0], d[2])/(d[0]+d[2])*2*rise
    g1 = np.minimum(d[1], d[3])/(d[1]+d[3])*2*rise
    hip = np.minimum(g0, g1)
    if u > v*1.24:
        hip = np.minimum(g0, np.minimum(d[1], d[3])*rise/min(v*.45, u*.32))
    if v > u*1.24:
        hip = np.minimum(g1, np.minimum(d[0], d[2])*rise/min(u*.45, v*.32))
    stats = {}
    for k, g in enumerate([g0, g1]):
        region = g-hip > .65
        if region.sum() < 4:
            continue
        err = abs(y[idx]-g)
        old = abs(y[idx]-hip)
        sides = [region & (d[j] < d[(j+2)%4]) for j in [1-k, 3-k]]
        counts = [int(s.sum()) for s in sides]
        gains = [np.median((old-err)[s]) if s.any() else 0 for s in sides]
        improvement = np.median((old-err)[region])
        # Include the observed counts and both residuals in centimetres.
        stats[k] = dict(cells=counts, before=round(np.median(old[region])*100),
                        after=round(np.median(err[region])*100),
                        contradict=bool(improvement < .15 or min(gains) < -.25),
                        strong=bool(min(counts) >= 3 and sum(counts) >= 10 and
                                    min(gains) > .4 and improvement > .6 and
                                    np.median(err[region]) < .45 and
                                    (err[region] < .65).mean() > .65 and
                                    np.median(err) < .55))
    return stats


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('image')
    parser.add_argument('--cache', type=Path)
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    buildings = json.loads(subprocess.check_output(
        ['node', '--input-type=module', '-e', EXPORT], cwd=ROOT))
    audit = {b['id']: b for b in read(DATA/'rs-city-audit.json')['buildings']}
    cv.setNumThreads(1)
    img = cv.imread(args.image)
    assert img.shape == (8192, 8192, 3)
    samples = {} if args.cache else extract([audit[b['i']] for b in buildings])
    out = {}
    for b in buildings:
        i = b['i']
        p = np.array(b['p'])
        sides = np.roll(p, -1, axis=0)-p
        unit = sides/np.linalg.norm(sides, axis=1)[:, None]
        if max(abs(np.sum(unit*np.roll(unit, -1, axis=0), axis=1))) > .12:
            continue
        if args.cache and (path := args.cache/f'{i}.npz').exists():
            with np.load(path) as raw:
                points = raw['data']
        else:
            points = samples.get(i)
        scan = returns(audit[i], points, np.array(b['rf']['e']))
        aerial = {k: c for k in range(2) if (c := contrast(img, p, k))}
        evidence = {k for k in scan if scan[k]['strong']} | set(aerial)
        if len(evidence) != 1:
            continue
        k = evidence.pop()
        profile = scan.get(k, {})
        if profile.get('contradict'):
            continue
        out[i] = dict(edge=k)
        if k in aerial:
            out[i]['contrast'] = aerial[k]
        if profile:
            out[i]['srf'] = {key: profile[key] for key in ('cells', 'before', 'after', 'strong')}
    print(len(out), Counter((bool(b.get('contrast')), b.get('srf', {}).get('strong')) for b in out.values()))
    if args.write:
        path = ROOT/'src/data/house-gables.json'
        path.write_text(json.dumps(out, separators=(',', ':'))+'\n')


if __name__ == '__main__':
    main()
