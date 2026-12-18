"""Measure distances to camera positions for the western extension.

Pass PanoramicPoses.csv files (or directories containing those files).
No filenames, photos, camera positions or capture times leave this step.
Run after city_audit.py on footprint changes, then rebuild the audit.
"""
import argparse
import hashlib
import json
import warnings
from pathlib import Path

import numpy as np
import shapely as sh

from bake_lidar_facades import EXCLUDED_PANORAMAS, krovak_to_game_fast

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/data/sobotka-coverage.json'


def poses(files):
    sources = set()
    frames = {}
    for path in files:
        blob = path.read_bytes()
        digest = hashlib.sha256(blob).digest()
        if digest in sources:
            continue
        sources.add(digest)
        lines = blob.decode('utf-8-sig').splitlines()
        for index, line in enumerate(lines):
            if not line.strip() or line.lstrip().startswith('#'):
                continue
            row = line.replace(',', ' ').split()
            if len(row) < 9:
                if index == len(lines)-1 and not blob.endswith(b'\n'):
                    warnings.warn('Incomplete final camera record omitted in '+path.name)
                    continue
                raise ValueError(f'Invalid row in {path.name}')
            frame = Path(row[1]).name
            if frame in EXCLUDED_PANORAMAS:
                continue
            x, y = map(float, row[2:4])
            if not (-400000 < x < -300000 and -1350000 < y < -1200000):
                raise ValueError(f'Expected Krovak coordinates in {path.name}')
            frames[frame] = (x, y)
    if not frames:
        raise ValueError('No valid camera positions')
    x, z = krovak_to_game_fast(*np.array(list(frames.values())).T)
    return len(sources), sh.points(x, z)


def cover(plans, points):
    polys = [sh.Polygon(b['p'], b.get('ho', [])) for b in plans]
    idx, distances = sh.STRtree(points).query_nearest(polys, return_distance=True, all_matches=False)
    if len(distances) != len(plans) or not np.isfinite(distances).all():
        raise ValueError('Incomplete coverage')
    return {str(plans[k]['id']): round(d, 1) for k, d in zip(idx[0], distances)}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('paths', nargs='+', type=Path)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    files = [f for path in args.paths for f in (
        sorted(p for p in path.rglob('*') if p.name.lower() == 'panoramicposes.csv')
        if path.is_dir() else [path])]
    count, points = poses(files)
    models = json.loads((ROOT / 'public/data/rs-city-audit.json').read_text())['buildings']
    ids = {p['i'] for p in json.loads((ROOT / 'src/data/sobotka.json').read_text())}
    plans = [b for b in models if b['id'] in ids]
    assert len(plans) == len(ids)
    data = dict(tracks=count, frames=len(points), nearestM=cover(plans, points))
    payload = json.dumps(data, sort_keys=True, separators=(',', ':'), allow_nan=False) + '\n'
    if args.check:
        assert OUT.read_text() == payload
    else:
        OUT.write_text(payload)
    print(count, 'tracks,', len(points), 'frames')
    for group in (plans, [b for b in plans if b['category']=='house'],
                  [b for b in plans if b['category']=='house' and b['address'].startswith('Sobôtka')]):
        distances = np.array([data['nearestM'][str(b['id'])] for b in group])
        print(len(group), 'footprints, median', np.median(distances), 'metres,',
              int(sum(distances <= 50)), 'within 50 m,', int(sum(distances <= 100)), 'within 100 m')
