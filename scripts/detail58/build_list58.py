"""v58: which walls the next run over the raw panoramas should cut out in detail.

usage: python3 -I build_list58.py AUDIT.json M.pkl 'TOWN_PARTS/*/plan.json' DTM.npy OUT.json

AUDIT.json / M.pkl = the probe of the drawn town from round three (okna3:
`bare` = walls of 6 m and more on buildings of 5 m and more without any
window, door or gate; `nodoor` = dwellings without a drawn door).
TOWN_PARTS = the unpacked parts of the v45 run (plan.json and result.json).
DTM.npy = airborne terrain, 0.5 m grid (column (x+3300)/.5, row (z+2060)/.5,
model height = value - 252.217), for the base of a wall without a drawn one.

Writes scripts/detail-walls58.json: one entry per wall with every reason it is wanted
for and its place g = x0, z0, x1, z1, base, top. The walls are those of
scripts/drawn-walls.json.gz; a building or an edge the game models by hand has
none there and gets the edge of its outline (`own`). A wall the
v45 plan holds and that was baked keeps its planned views (`rec`); the others
are planned again in the run with the loose rules of `photo_facades.py detail`.
"""
import glob, gzip, json, pickle, sys
from collections import Counter, defaultdict
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
# Buildings the owner reported as "looks different" and that have no picture.
REPORTED = [565, 4042, 4267, 4527, 4519, 5152, 5433, 5151, 2008, 2119, 2223, 2458, 2424, 2468, 2196, 2132, 5809, 4050, 6535]
BLOCKS = [1145, 2789, 3716]      # blocks of flats without a verified door
COURT = 2230                     # are there doors under the canopies of its yard?
house = lambda i: i if i < 1e6 else (i-10**6)//100
key = lambda i, x0, z0: f'{i}_{np.floor(x0*10+.5):.0f}_{np.floor(z0*10+.5):.0f}'


def main(audit, model, parts, dtm, out):
    dtm = np.load(dtm, mmap_mode='r')
    audit = json.load(open(audit))
    model = {b['i']: b for b in pickle.load(open(model, 'rb'))}
    drawn = defaultdict(list)
    for i, x0, z0, x1, z1, y0, y1 in json.loads(gzip.decompress((ROOT/'scripts/drawn-walls.json.gz').read_bytes())):
        seg = float(np.hypot(x1-x0, z1-z0))
        drawn[house(i)].append(dict(key=key(i, x0, z0), a=np.array([x0, z0]), b=np.array([x1, z1]), seg=seg, h=y1-y0, y0=y0,
                                    n=np.array([-(z1-z0), x1-x0])/max(seg, 1e-6)))
    plan, baked = {}, {}
    for f in glob.glob(parts):
        plan.update((r['key'], r) for r in json.load(open(f)))
        baked.update(json.load(open(f.replace('plan.json', 'result.json'))))
    why, lost, made, extra = defaultdict(list), Counter(), Counter(), {}

    def own(b, edge):
        """A wall the game draws by hand, from the outline of the model (outward normal on the left)."""
        a, t, n = np.array([edge['x0'], edge['z0']]), np.array(edge['t']), np.array(edge['n'])
        ends = (a, a+t*edge['L']) if -t[1]*n[0]+t[0]*n[1] > 0 else (a+t*edge['L'], a)
        w = dict(key=key(b, *ends[0]), a=ends[0], b=ends[1], seg=edge['L'], h=float(model[b]['h']), n=n, own=True)
        mid = (ends[0]+ends[1])/2
        w['y0'] = float(model[b]['yg']) if model[b].get('yg') is not None else float(dtm[int((mid[1]+2060)/.5), int((mid[0]+3300)/.5)])-252.217
        extra.setdefault(w['key'], w)
        return w

    def whole(b, reason):
        for w in drawn.get(b) or [own(b, e) for e in model[b]['E']]:
            why[w['key']].append(reason)
        made[reason] += b not in drawn
    # Bare walls: the probe names an edge of the outline, the game draws it as
    # one or several walls (parts of a building have their own number).
    for b, e, *_, party, _ in audit['bare']:
        if party:
            continue
        edge = next(q for q in model[b]['E'] if q['i'] == e)
        a, t, n = np.array([edge['x0'], edge['z0']]), np.array(edge['t']), np.array(edge['n'])
        found = 0
        for w in drawn.get(b, ()):
            u = [(p-a) @ t for p in (w['a'], w['b'])]
            d = [abs((p-a) @ n) for p in (w['a'], w['b'])]
            # Bays and recesses of the drawn wall stand up to 1.5 m off the outline.
            if max(d) < 1.6 and w['n'] @ n > .8 and min(max(u), edge['L'])-max(min(u), 0) > .6*w['seg']:
                why[w['key']].append('bare')
                found += 1
        if not found:
            why[own(b, edge)['key']].append('bare')
            made['bare'] += 1
    for b in audit['nodoor']:
        whole(b, 'nodoor:'+model[b]['c'])
    for b in BLOCKS:
        whole(b, 'block')
    whole(COURT, 'court2230')
    for b in REPORTED:
        whole(b, 'reported')
    for k in json.load(open(ROOT/'public/data/rs-photo-walls.json'))['walls']:
        why[k].append('shown')
    at = {**extra, **{w['key']: w for q in drawn.values() for w in q}}
    walls = []
    for k, reasons in why.items():
        w = at[k]
        if w['seg'] < 1.5 or w['h'] < 2.2:
            lost['shorter than 1.5 m or lower than 2.2 m'] += 1
            continue
        row = dict(key=k, why=sorted(set(reasons)), g=[round(float(v), 2) for v in (*w['a'], *w['b'], w['y0'], w['y0']+w['h'])],
                   plan='baked' if k in baked else 'unseen' if k in plan else 'none')
        if k in baked:
            row['rec'] = plan[k]
        if w.get('own'):
            row['own'] = 1
        walls.append(row)
    walls.sort(key=lambda r: (at[r['key']]['a'][0]//80, at[r['key']]['a'][1]//80, r['key']))
    json.dump(dict(note=__doc__.split('\n\n')[3].replace('\n', ' '), reported=REPORTED, blocks=BLOCKS, court=COURT, walls=walls),
              open(out, 'w'), separators=(',', ':'))
    print('walls', len(walls), 'buildings', len({house(int(r['key'].split('_')[0])) for r in walls}), dict(lost), 'from the outline', dict(made), sum('own' in r for r in walls))
    for name in ('bare', 'nodoor', 'block', 'court2230', 'reported', 'shown'):
        q = [r for r in walls if any(x.split(':')[0] == name for x in r['why'])]
        print(f'{name:10} {len(q):5}  baked {sum(r["plan"] == "baked" for r in q):4}  planned, not baked {sum(r["plan"] == "unseen" for r in q):4}  never planned {sum(r["plan"] == "none" for r in q):4}')
    print('all', Counter(r['plan'] for r in walls))


if __name__ == '__main__':
    main(*sys.argv[1:6])
