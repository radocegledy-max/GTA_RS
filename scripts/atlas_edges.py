"""Reconcile source-wall keys and current wall endpoints without transferring photos."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def pair(p, i):
    return tuple(sorted((tuple(p[i]), tuple(p[(i+1) % len(p)]))))


def source_edges(rows, keys):
    # Same priority as captureWallPlans in wallComparison.js. A replacement
    # footprint is not the reference for an older image even if the BU,
    # number of vertices or edge index happens to be the same.
    original = {}
    for name in ('public/data/rs-buildings-3d.json', 'src/data/sobotka.json', 'src/data/outer-halls.json'):
        for model in json.loads((ROOT / name).read_bytes()):
            original.setdefault(model['i'], model['p'])
    for row in rows:
        # Standalone additions are created after the original atlas bake.
        original.setdefault(row['id'], row['p'])
    source = {}
    for key in sorted(keys):
        i, k = map(int, key.split('_'))
        p = original.get(i)
        if p and 0 <= k < len(p):
            source[i, pair(p,k)] = key
    return source


def index_references(rows, photos, scans):
    """Keep building-level evidence but flag sources requiring a fresh wall alignment."""
    source = source_edges(rows, scans)
    remaining = set(scans)
    for row in rows:
        p = row['p']
        for k in range(len(p)):
            remaining.discard(source.get((row['id'], pair(p,k))))
    by_id = {row['id']: row for row in rows}
    for key in sorted(remaining):
        row = by_id[int(key.split('_')[0])]
        field = 'oldPhotoEdges' if key in photos else 'oldScanEdges'
        row[field] = (row.get(field, '') + ' ' + key).strip()
