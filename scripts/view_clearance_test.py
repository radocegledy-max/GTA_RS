"""Conservative centre-ray screening of saved city views, using the audit plans.

Extrude each footprint to its highest reported point. This overestimates
pitched roofs and open structures. A non-intersecting ray is not evidence
of unobstructed peripheral vision or photographic fidelity. Trees, boards
and terrain still need to be checked in the game.
"""
import ast
import json
from pathlib import Path
import re
import shapely as sh

ROOT = Path(__file__).resolve().parents[1]


def places():
    src = (ROOT / 'src/engine/cityViews.js').read_text()
    table = src.split('const places=[')[1].split('];')[0]
    for line in table.splitlines():
        if line.strip():
            yield ast.literal_eval(re.sub(r',null,', ',None,', line.strip().rstrip(',')))


def blocked(camera, target, owner, records, plans, index):
    x, y, z = camera
    u, h, v = target
    ray = sh.LineString([(x, z), (u, v)])
    assert ray.length > .01
    for j in index.query(ray, predicate='intersects'):
        b = records[j]
        cross = ray.intersection(plans[j])
        if cross.is_empty:
            continue
        coords = sh.get_coordinates(cross)
        fractions = sh.line_locate_point(ray, sh.points(coords), normalized=True)
        if b['id'] == owner and fractions.min() > 0:
            continue
        if b.get('top') and min(y + (h-y)*fractions) < b['baseY'] + b['top']:
            yield b['id']


def check():
    rows = json.loads((ROOT / 'public/data/rs-city-audit.json').read_text())['buildings']
    plans = [sh.Polygon(r['p'], r.get('ho')) for r in rows]
    index = sh.STRtree(plans)
    cameras = list(places())
    assert len(cameras) >= 393
    assert len({key for key, *_ in cameras}) == len(cameras), "Duplicate camera URL"
    conflicts = {}
    for key, _, owner, camera, target in cameras:
        ids = list(blocked(camera, target, owner, rows, plans, index))
        if ids:
            conflicts[key] = ids
    assert not conflicts, conflicts
    # The former camera for Tržná 6 began inside building 2744.
    assert 2744 in set(blocked([225.95, -1.47, 495.72], [216.65, -1.57, 491.9],
                               2751, rows, plans, index))
    print(len(cameras), 'saved views pass the plan clearance check')


if __name__ == '__main__':
    check()
