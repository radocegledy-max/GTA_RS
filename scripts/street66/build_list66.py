"""Writes scripts/street-views66.json, the list of the street run v66.

    python3 scripts/street66/build_list66.py POSES [--workers 2] [--named-only]

The whole town takes about 40 minutes on two cores. --named-only keeps the
list at hand and studies only the reported buildings again.

POSES = a folder with the panoramicPoses CSV tables of the survey (they are not
in the repository; the same tables lie in the survey ZIPs on the owner's Drive).
Needs public/scan-tiles (the laser tells what stands before a building).

Every building of the town is studied by photo_facades.street_study(): which
panoramas see its walls from the street, and from which one to three of them
the whole building with its roof fits an ordinary picture. The list holds the
buildings that at least one panorama sees, by priority:
  a  reported by the owner as looking different (REPORTED below and the
     `reported` of detail-walls58.json and detail-walls60.json); one of
     them that no panorama sees within 90 m is looked for up to 230 m
  b  changed in v57-v64 after the cut-outs of single walls: windows64,
     facades63, depot63, door-swaps63, wall-openings60, roof-fixes58 and
     then the painted walls of wall-colors57
  c  the centre, within 350 m of Hlavne namestie
  d  the rest of the town, outwards
`photo_facades.py street` cuts the pictures; the views are fixed here, so the
game can be rendered from the same cameras before or after that run.
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/'scripts'))

REPORTED = [4224, 5847, 6535, 5809, 4077, 4042, 4267, 565, 1213, 1214, 1216, 602, 605, 606, 2230, 2234, 2236, 2311, 4501, 4502, 1205, 4044,
            2355, 2022, 2114, 2008, 2119, 2542, 2223, 2458, 2424, 2468, 2196, 4527, 4519, 4503, 4050, 4048, 4642, 4641, 4643, 5152, 5433,
            5151, 5313, 4276, 4801, 4270, 1635]
CENTRE = (-337., -68.)      # Hlavne namestie
COLS = ['name', 'x', 'y', 'z', 'above', 'yaw', 'pitch', 'hfov', 'fits', 'dist', 'seen', 'frame', 'clear', 'lit', 'glare']
house = lambda i: i if i < 1e6 else (i-10**6)//100      # a part drawn by hand -> its building


def load(name):
    return json.loads((ROOT/name).read_text(encoding='utf-8'))


def reported():
    out = list(REPORTED)
    for name in ('scripts/detail-walls58.json', 'scripts/detail-walls60.json'):
        out += [i for i in load(name)['reported'] if i not in out]
    return out


def changed():
    """Buildings changed in v57-v64 after wall cut-outs, with the files that changed them."""
    why = {}

    def add(ids, tag):
        for i in ids:
            why.setdefault(house(int(i)), []).append(tag)
    add(load('src/data/windows64.json')['houses'], 'windows64')
    add(load('src/data/facades63.json')['boards'], 'facades63')
    add([6535, 5798, 5809], 'depot63')
    add([k.split('_')[0] for k in load('src/data/door-swaps63.json')['walls']], 'door-swaps63')
    add(load('src/data/wall-openings60.json')['walls'], 'wall-openings60')
    add(load('src/data/roof-fixes58.json')['roofs'], 'roof-fixes58')
    walls = load('src/data/wall-colors57.json')['walls'].values()
    add([w['idx'] for w in walls if 'raw' in w], 'wall-colors57')
    add([w['idx'] for w in walls if 'raw' not in w], 'wall-colors57:level')
    return {i: sorted(set(tags), key=tags.index) for i, tags in why.items()}


def order(known):
    """[(id, group, why)] of every building in `known` = {id: centre}, by priority."""
    rows, done = [], set()
    far = lambda i: float(np.hypot(known[i][0]-CENTRE[0], known[i][1]-CENTRE[1]))
    for i in reported():
        if i not in done:
            done.add(i)
            rows.append((i, 'a', ['reported']))
    for i, tags in changed().items():       # the order of the files, the hand-read ones first
        if i not in done:
            done.add(i)
            rows.append((i, 'b', tags))
    rest = sorted((i for i in known if i not in done), key=lambda i: (far(i), i))
    rows += [(i, 'c' if far(i) < 350 else 'd', []) for i in rest]
    order = {'a': 0, 'b': 1, 'c': 2, 'd': 3}
    return sorted(rows, key=lambda r: order[r[1]])   # stable: c before d, each outwards


def build(plan, known):
    """The list from plan = {id: views or None}."""
    rows = order(known)
    out, unseen, tally = [], {g: [] for g in 'abcd'}, {g: [0, 0] for g in 'abcd'}
    for i, g, why in rows:
        views = plan.get(i)
        tally[g][0] += 1
        if not views:
            unseen[g].append(i)
            continue
        tally[g][1] += 1
        out.append(dict(i=i, g=g, why=why, v=[[v[c] if c != 'name' else v['name'] for c in ('name',)]+[*v['cam'], *(v[c] for c in COLS[4:])] for v in views]))
    return out, unseen, tally


def main():
    a = argparse.ArgumentParser()
    a.add_argument('poses', type=Path)
    a.add_argument('--workers', type=int, default=2)
    a.add_argument('--out', type=Path, default=ROOT/'scripts/street-views66.json')
    a.add_argument('--named-only', action='store_true', help='keep the list at hand, study only the reported buildings again')
    o = a.parse_args()
    import photo_facades as pf
    poses = pf.read_poses(o.poses)
    ground = pf.datum(poses)
    B = pf.street_buildings()
    known = {i: b['c'] for i, b in B.items()}
    ids = sorted(set(known) | set(reported()) | set(changed()))
    print('budovy', len(known), 'polohy', len(poses), flush=True)
    if o.named_only:
        # The list at hand stays, only the reported buildings are studied again.
        old = load(o.out.relative_to(ROOT))
        plan = {i: [] for g in old['unseen'].values() for i in g}
        plan.update({i: None for i in old['counts']['noOutline']})
        for b in old['buildings']:
            plan[b['i']] = [dict(v, cam=[v['x'], v['y'], v['z']]) for v in map(pf.street_view, b['v'])]
        plan.update(pf.street_plan(reported(), poses, ground, workers=o.workers, named=reported()))
    else:
        plan = pf.street_plan(ids, poses, ground, workers=o.workers, named=reported())
    for i in ids:
        known.setdefault(i, CENTRE)
    out, unseen, tally = build(plan, known)
    views = sum(len(b['v']) for b in out)
    counts = dict(buildings=len(ids), seen=len(out), unseen=len(ids)-len(out), views=views,
                  byGroup={g: dict(buildings=n, seen=s) for g, (n, s) in tally.items()},
                  noOutline=[i for i in ids if plan.get(i) is None])
    note = ('v66: street views of whole buildings, written by scripts/street66/build_list66.py from the tables of panorama positions '
            '(scan 2026). buildings = by priority (g: a reported by the owner, b changed in v57-v64 after wall cut-outs, c centre, d rest), '
            'v = one to three views, columns in cols: name of the panorama, camera x, y, z in the game (x east, y up, z south), above = '
            'height over the laser ground, yaw from north over east and pitch in degrees, hfov, fits = the whole building is in the frame, '
            'dist to its centre, seen = part of all its walls in the picture, frame = part of the frame they fill, clear = part the laser '
            'found nothing before, lit = part in the sun, glare = the sun is in the frame. unseen = buildings no panorama sees. '
            'Cut with RS_detail.ipynb, VERSION = "66", output GTA_RS_street_v66; pairs with the game by scripts/street66/pair.py.')
    o.out.write_text(json.dumps(dict(note=note, size=list(pf.SIZE), cols=COLS, counts=counts, buildings=out, unseen=unseen),
                                ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')
    print(json.dumps(counts))


if __name__ == '__main__':
    main()
