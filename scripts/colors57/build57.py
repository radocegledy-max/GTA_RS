"""v57 wall colours, step 2: measure57.json -> src/data/wall-colors57.json.

usage: python3 -I build57.py MEASURE57.json RESULT_GLOB
RESULT_GLOB = the result.json files of the v45 bake (area of each sample),
the same as for scripts/colors54/build54.py.

One entry per photographed wall that v54 left as it was (no white reference
in its crop) and that measure57.py could measure. Walls v54 measured or took
from a sibling keep that colour, and so do the family houses that show a
survey picture. Walls of one house with the same hue get one lightness.
"""
import glob, gzip, json, sys
from collections import Counter
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
M57 = json.load(open(sys.argv[1]))
M54 = json.loads(gzip.open(ROOT/'scripts/colors54/measure54.json.gz').read())
C54 = json.load(open(ROOT/'src/data/wall-colors54.json'))
PW = json.load(open(ROOT/'public/data/rs-photo-walls.json'))
REV = json.load(open(ROOT/'scripts/photo-walls-review53.json'))
house = lambda k: int(k) if int(k) < 1e6 else (int(k)-10**6)//100
rgb = lambda h: [int(h[i:i+2], 16) for i in (1, 3, 5)]
hexa = lambda c: '#%02x%02x%02x' % tuple(int(round(v)) for v in c)

# Which crop each stored sample came from (as in build54.py).
W = {}
for i, x0, z0, x1, z1, y0, y1 in json.loads(gzip.decompress((ROOT/'scripts/drawn-walls.json.gz').read_bytes())):
    seg = float(np.hypot(x1-x0, z1-z0))
    W[f'{i}_{np.floor(x0*10+.5):.0f}_{np.floor(z0*10+.5):.0f}'] = dict(idx=i, area=seg*(y1-y0), n=[round(-(z1-z0)/seg, 3), round((x1-x0)/seg, 3)])
share = {}
for f in glob.glob(sys.argv[2]):
    for k, s in json.load(open(f)).items():
        share.setdefault(k, []).append(s)
by = {}
for k in share:
    if k in W and k in M54:
        by.setdefault(str(W[k]['idx']), []).append(k)
explicit = {(str(q['idx']), tuple(q['n']), q['a'], q['c']): q['wall'] for v in REV['housePaint'].values() for q in v}
STYLES = json.load(open(ROOT/'public/data/rs-building-styles.json'))
pictured = {house(k.split('_')[0]) for k in PW['walls']}
pictured = {h for h in pictured if STYLES[h][0] == 'house'} | {int(h) for h in REV['housePaint']}
done = {(str(q['idx']), q['at']) for q in C54['walls'].values()}
LIFT = float(np.exp(.235))
used, walls, why, lifted = set(), {}, Counter(), {}
for idx, looks in PW['looks'].items():
    for at, q in enumerate(looks):
        key = explicit.get((idx, tuple(q['n']), q['a'], q['c']))
        if not key:
            c = [k for k in by.get(idx, []) if W[k]['n'] == q['n'] and any(round(W[k]['area']*s) == q['a'] for s in share[k])]
            c.sort(key=lambda k: np.abs(np.array(M54[k].get('paint', [0, 0, 0]))-rgb(q['c'])).max())
            c = [k for k in c if k not in used]
            key = c[0] if c else None
        if key in used:
            key = None
        used.add(key)
        if (idx, at) in done:
            why['measured in v54'] += 1
        elif house(idx) in pictured:
            why['shown picture decides'] += 1
        elif not key or not M57['walls'].get(key, {}).get('ok'):
            # No measurement of its own. Its former colour was set to one
            # level by the bake, darker than the paints by a known share
            # (the 404 check walls: 0.235 in log, half of them within 7 %).
            reason = 'crop not found' if not key else M57['walls'][key]['why'] if key in M57['walls'] else 'not in the new crops'
            c = np.array(rgb(q['c']), float)
            gain = min(LIFT, 250/c.max())
            if gain < 1.02:
                why['as light as it can be'] += 1
                continue
            why['level only: '+reason] += 1
            lifted[f'{idx}:{at}'] = dict(idx=int(idx), at=at, was=q['c'], c=hexa(c*gain), level=reason)
        else:
            m = M57['walls'][key]
            walls[key] = dict(idx=int(idx), at=at, was=q['c'], paint=m['paint'], raw=m['raw'][::-1], share=m['share'], px=m['px'],
                              lit=m['lit'], shade=m['shade'], views=m['views'], dev=m['dev'], deep=m['deep'])
# One house, one hue: one lightness (weighted by the plain render seen).
groups = {}
for k, q in walls.items():
    groups.setdefault(house(q['idx']), []).append(k)
joined = 0
for ks in groups.values():
    left = sorted(ks, key=lambda k: -walls[k]['px']*walls[k]['share'])
    while left:
        first = walls[left[0]]
        hue = lambda q: np.log(q['paint'][0]/q['paint'][2])
        same = [k for k in left if abs(hue(walls[k])-hue(first)) < .1 and abs(np.log(np.mean(walls[k]['paint'])/np.mean(first['paint']))) < .3]
        wt = np.array([walls[k]['px']*walls[k]['share'] for k in same], float)
        c = np.exp((np.log([walls[k]['paint'] for k in same])*wt[:, None]).sum(0)/wt.sum())
        for k in same:
            walls[k]['c'] = hexa(c)
            walls[k]['with'] = len(same)
        joined += len(same) > 1
        left = [k for k in left if k not in same]
for q in walls.values():
    q.pop('paint')
measured = len(walls)
walls.update(lifted)
ids = {house(q['idx']) for q in walls.values()}
lum = np.array([[np.mean(rgb(q['c'])), np.mean(rgb(q['was']))] for q in walls.values() if 'raw' in q])
out = dict(
    note='v57: paint of the photographed walls that v54 left as they were, from the untouched crops of the survey panoramas '
         '(scripts/colors57/measure57.py, build57.py; check against the v54 walls with a white reference: %s). ' % json.dumps(M57['check']) +
         'at = index of the sample in looks[idx] of rs-photo-walls.json, was = its former colour, c = the paint, raw = median RGB of the plain render in the crop, '
         'share/px = its part of the crop and the pixels of the crop (16 px/m), lit/shade = sun on the wall, dev = log of raw over the usual wall, '
         'deep = seen well enough to be called dark, with = walls of the house that share this colour. An entry with `level` had no measurement (the reason is its value): '
         'only the level of its former colour is corrected, by exp(0.235).',
    counts=dict(samples=sum(len(v) for v in PW['looks'].values()), painted=measured, levelOnly=len(lifted), buildings=len(ids), groups=joined, kept=dict(why),
                lumWas=round(float(np.median(lum[:, 1]))), lumNow=round(float(np.median(lum[:, 0]))), darker=int((lum[:, 0] < lum[:, 1]-4).sum())),
    walls=dict(sorted(walls.items())))
(ROOT/'src/data/wall-colors57.json').write_text(json.dumps(out, indent=0, separators=(',', ':')).replace('\n', '').replace('},"', '},\n"'))
print(out['counts'])
