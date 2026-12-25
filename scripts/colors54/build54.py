"""v54 wall colours: measure54.json -> src/data/wall-colors54.json.

usage: python3 build54.py MEASURE.json[.gz] RESULT_GLOB   (result.json files of the local work folders, for the area of each sample;
       the measurement of v54 is kept beside this script as measure54.json.gz)

One entry per photographed wall whose crop holds a white reference. The
colour is the paint relative to that reference:
  light  = ratio of the lit render to the white members beside the openings
  hue    = the same ratio per channel
A cool hue is light of the sky on a shaded wall unless the crop itself is
plainly blue as well, so it is left neutral.
"""
import glob, gzip, json, sys
from collections import Counter
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
M = json.loads((gzip.open if sys.argv[1].endswith('.gz') else open)(sys.argv[1]).read())
PW = json.load(open(ROOT/'public/data/rs-photo-walls.json'))
REV = json.load(open(ROOT/'scripts/photo-walls-review53.json'))
house = lambda k: int(k) if int(k) < 1e6 else (int(k)-10**6)//100
rgb = lambda h: [int(h[i:i+2], 16) for i in (1, 3, 5)]
hexa = lambda c: '#%02x%02x%02x' % tuple(int(round(v)) for v in c)


WHITE = 262          # the brightest part of a white member, as a paint it would be about 240


def colour(m, was):
    """Paint, where its hue comes from, or the reason to leave the sample."""
    if not m['ok']:
        return None, m['why']
    if m['burnt'] > .6 or m['cast'] is None:
        return None, 'reference burnt out'
    if m['share'] < .15 or m['px'] < 4000:
        return None, 'little plain render'
    if confidence(m) < .35:
        return None, 'weak reference'
    # Members hardly brighter than the render may be its own lit edges: a
    # grey wall would turn white. Such a wall waits for a better reference.
    if m['ratio'] > .9:
        return None, 'reference no brighter than the wall'
    r, g, b = cast = m['cast']
    old = rgb(was)
    sat, rel = (max(old)-min(old))/max(old), (max(cast)-min(cast))/max(cast)
    hue = 'reference'
    if sat >= .12 and rel < .4*sat:
        # Bright edges of a coloured wall are no white: they have its colour.
        return None, 'reference has the colour of the wall'
    if sat >= .12 and rel < .7*sat:
        # Partly such edges: the light is measured, the hue stays as it was.
        cast, hue = [v/np.mean(old) for v in old], 'kept'
    elif b > r and not (b/r >= 1.1 and old[2]/max(old[0], 1) >= 1.1):
        # A cool hue is the sky on a shaded wall, unless the house was blue before.
        cast, hue = [1, 1, 1], 'neutral'
    elif rel < .035 or (g == max(cast) and rel < .06):
        # Below what the members can tell.
        cast, hue = [1, 1, 1], 'neutral'
    lum = m['ratio']*WHITE
    c = [lum*v for v in cast]
    c = [v*min(1, 245/max(c)) for v in c]
    # The old level was arbitrary, yet a darker paint needs more than this.
    if np.mean(c) < np.mean(old)+4:
        return None, 'would not get lighter'
    return c, hue


def confidence(m):
    return round(float(min(1, m['whitePx']/800)*max(0, 1-m['spread']/.06)*(1-m['burnt'])), 2)


# Which crop each stored sample came from: building, normal and area.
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
    if k in W and k in M:
        by.setdefault(str(W[k]['idx']), []).append(k)
explicit = {(str(q['idx']), tuple(q['n']), q['a'], q['c']): q['wall'] for v in REV['housePaint'].values() for q in v}
walls, left, why, used = {}, {}, Counter(), set()
# A family house that shows a survey picture keeps the paint of that picture (v53):
# the picture itself cannot be lightened without burning out.
STYLES = json.load(open(ROOT/'public/data/rs-building-styles.json'))
pictured = {house(k.split('_')[0]) for k in PW['walls']}
pictured = {h for h in pictured if STYLES[h][0] == 'house'} | {int(h) for h in REV['housePaint']}
for idx, looks in PW['looks'].items():
    for at, q in enumerate(looks):
        key = explicit.get((idx, tuple(q['n']), q['a'], q['c']))
        if not key:
            c = [k for k in by.get(idx, []) if W[k]['n'] == q['n'] and any(round(W[k]['area']*s) == q['a'] for s in share[k])]
            c.sort(key=lambda k: np.abs(np.array(M[k].get('paint', [0, 0, 0]))-rgb(q['c'])).max())
            c = [k for k in c if k not in used]
            key = c[0] if c else None
        if key in used:
            key = None
        used.add(key)
        if not key or key not in M:
            why['crop not found'] += 1
            left[f'{idx}:{at}'] = 'crop not found'
            continue
        m = M[key]
        if house(idx) in pictured:
            c, reason = None, 'shown picture decides'
        else:
            c, reason = colour(m, q['c'])
        if not c:
            why[reason] += 1
            left[key] = reason
            continue
        walls[key] = dict(idx=int(idx), at=at, was=q['c'], c=hexa(c), hue=reason, ratio=m['ratio'], cast=m['cast'], ref=m['ref'], whitePx=m['whitePx'],
                          members=m['members'], openings=m['openings'], px=m['px'], share=m['share'], spread=m['spread'], burnt=m['burnt'],
                          confidence=confidence(m), crop=m['file'])
# A sample without a reference on a building where another wall has one: when
# both were the same paint before (within 10 of 255 in every channel), they
# are the same paint now. Nothing passes between buildings.
looks = {(idx, at): q for idx, v in PW['looks'].items() for at, q in enumerate(v)}
todo = {}
for name, reason in left.items():
    if reason in ('crop not found', 'shown picture decides', 'would not get lighter'):
        continue
    todo[name] = reason
by_key = {}
for idx, v in PW['looks'].items():
    for at, q in enumerate(v):
        by_key.setdefault(house(idx), []).append((idx, at, q))
taken = {(str(q['idx']), q['at']) for q in walls.values()}
keyof = {}
for name in todo:
    w = W[name]
    c = [(idx, at) for idx, at, q in by_key[house(w['idx'])] if idx == str(w['idx']) and q['n'] == w['n'] and (idx, at) not in taken and (idx, at) not in keyof.values()]
    c = [k for k in c if any(round(w['area']*sh) == looks[k]['a'] for sh in share[name])]
    if c:
        keyof[name] = c[0]
for name, (idx, at) in keyof.items():
    old = rgb(looks[idx, at]['c'])
    near = [(max(abs(a-b) for a, b in zip(old, rgb(q['was']))), -q['confidence'], k) for k, q in walls.items()
            if q.get('hue') != 'sibling' and house(q['idx']) == house(idx)]
    near = [n for n in near if n[0] <= 10]
    if near:
        src = walls[min(near)[2]]
        walls[name] = dict(idx=int(idx), at=at, was=looks[idx, at]['c'], c=src['c'], hue='sibling', of=min(near)[2], why=left.pop(name))
        why[walls[name]['why']] -= 1
ids = {house(q['idx']) for q in walls.values() if q['at'] >= 0}
all_ids = {house(k) for k in PW['looks']}
out = dict(
    note='v54: paint of every photographed wall measured against the white members beside its openings in the same crop '
         '(scripts/colors54/measure54.py, build54.py). ratio = lit render / white members (weighted median over the whiter half of the members), drawn with white = %d' % WHITE + ', '
         'cast = the same per channel, ref = median colour of the members in the crop, whitePx/members = pixels of the whiter half and count of all members, '
         'px = pixels of plain render, share = their part of the crop, spread = median deviation of ratio between members, burnt = share of clipped member pixels, '
         'confidence = min(1,whitePx/800)*(1-spread/0.06)*(1-burnt), entries below 0.35 are left out. at = index of the sample in looks[idx] of rs-photo-walls.json '
         'was = its former colour, hue = reference (measured), neutral (cool or below the noise) kept (hue of the former colour, light measured) or sibling (no reference of its own: the entry `of` on the same building, which was the same paint before, within 10/255; `why` = what its own crop lacked). left = samples kept as they were, with the reason.',
    counts=dict(samples=sum(len(v) for v in PW['looks'].values()), measured=sum(q['at'] >= 0 for q in walls.values()),
                left=dict(why), buildings=len(all_ids), siblings=sum(q['hue'] == 'sibling' for q in walls.values()), buildingsMeasured=len(ids), buildingsLeft=len(all_ids-ids)),
    walls=dict(sorted(walls.items())), left=dict(sorted(left.items())))
(ROOT/'src/data/wall-colors54.json').write_text(json.dumps(out, indent=0, separators=(',', ':')).replace('\n', '').replace('},"', '},\n"'))
print(out['counts'], 'own', sum('ratio' in q for q in walls.values()), Counter(q['hue'] for q in walls.values()))
d = np.array([[np.mean(rgb(q['c'])), np.mean(rgb(q['was']))] for q in walls.values() if q['at'] >= 0])
print('lum was/now median', np.median(d[:, 1]).round(), np.median(d[:, 0]).round(), 'shift pct', np.percentile(d[:, 0]-d[:, 1], [10, 25, 50, 75, 90]).round())
