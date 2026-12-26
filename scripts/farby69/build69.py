"""Wall paints of v69 from the measurements of measure69.py.

    python3 -I scripts/farby69/build69.py MEASURED.json REC.json OUT.json [--report FILE] [--human nalezy.json] [--skip ids]

MEASURED.json  measure69.py on the photographs (private, outside the repository)
REC.json       shot69.cjs: plaster colours and walls of the game before v69
OUT.json       src/data/wall-colors69.json (numbers only)

Each wall measurement is first brought to the scale on which a person reads
the colour of a house from the photograph (CORR, fitted to the 112 plainly
coloured houses read by eye in v66, see README.md): sunlit walls need next to
nothing, walls under a clouded sky and in shade are dark and blue in the
picture and are lifted, with a much wider error. A building is changed only
when
  - it is drawn by the common wall code with one main plaster colour, has no
    photographed wall, no hand-made facade and is not a block of flats,
  - the measurement is reliable: walls in the sun (a wall in shade or under a
    white sky is some 30 L darker in the picture, by an amount that varies too
    much), enough plain render, and the walls and views of the house agree,
  - the wall is not painted in more colours,
  - and the look differs clearly from what the game shows now (CIE76 >= LIMIT).
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import measure69 as mm      # noqa: E402
import tone69 as tone       # noqa: E402

# light -> per channel (slope, offset) of L, a, b: photograph -> colour read by eye.
# Medians over the houses read by eye: a sunlit wall is nearly right, a wall
# under a white sky or in shade is some 30 to 37 L darker in the picture and bluer.
CORR = {'sun': [[1, 1.2], [1, -2.1], [1, 6.2]],
        'cloud': [[1, 29.3], [1.5, -1.3], [1.5, 6.4]],
        'shade': [[1, 37.4], [1, -3.], [1, 15.]]}
TRUST = {'sun': 1., 'cloud': .6, 'shade': .5}
LIMIT = 10.
PX = (300, 600, 900)     # samples of 0.01 m2: least on a wall, least on a house, least when one wall decides
HAND = {4050, 4801, 1635, 4270, 1, 6082}


# Changes that looked worse than the old colour beside the photograph: by my eye on the before/after renders
# (5325, 5330, 2417) or against the shade a person read from the photograph in v66 (934, 1419).
WORSE = {5325, 5330, 2417, 934, 1419}


def kind(w, sky, raw=None):
    """Light on a wall: sun, cloud, shade or graze (sun along the wall).

    A wall that faces the sun but shows dark and blue lies in a cast shadow
    (eaves, the house next door): the light of the sky is blue, the sun is not.
    """
    if w['sun'] is None or not sky:
        return 'cloud'
    if sky[0] < .45:
        return 'cloud'
    if w['sun'] > .4:
        return 'shade' if raw is not None and raw[0] < 70 and raw[2] < -8 else 'sun'
    return 'shade' if w['sun'] < .05 else 'graze'


def pick(modes):
    """(lit mode, second colour or None). Of two modes of one hue the lighter is the lit one."""
    main, other = modes[0], None
    for o in modes[1:]:
        hue = np.hypot(o['lab'][1]-main['lab'][1], o['lab'][2]-main['lab'][2])
        if hue < 10:
            if modes[0]['share'] >= .3 and o['share'] >= .5*modes[0]['share'] and o['lab'][0] > main['lab'][0]+8:
                main = dict(o, share=o['share']+main['share'])
        elif o['share'] >= .2 and o['share'] >= .5*modes[0]['share'] and hue >= 14 and other is None:
            other = o
    return main, other


def read(lab, cls):
    """Colour a person reads for a measured mode. A faint hue is within the error of
    the photographs (overexposed whites turn pink or blue) and is damped."""
    out = np.array([np.polyval(c, x) for c, x in zip(CORR[cls], lab)])
    chroma = np.hypot(out[1], out[2])
    if chroma < 10:
        out[1:] *= chroma/10
    if -25 < out[2] < 0:          # a blue tinge is the sky on a light wall far more often than blue paint
        out[2] *= .5
    return out


def look_of(tint):
    """Paint (sRGB) of a vertex colour of the plaster: the colour times the mean of the texture.

    This is the scale of the wall colours of the game since v54: the sunlit wall is
    shown lighter than the paint and the shaded one darker (tone69.py), about evenly.
    """
    return tone.srgb(np.clip(np.asarray(tint, float)*tone.PLASTER, 0, 1))


def game(rec):
    """Main plaster colour of every building in the game and how much of the plaster it is."""
    out = {}
    for i, cols in rec['rec'].items():
        v = [(a[0], [float(x) for x in k.split(',')]) for k, a in cols.items() if a[0] > 0]
        if not v:
            continue
        v.sort(reverse=True)
        total = sum(a for a, _ in v)
        main = v[0][1]
        lm = mm.lab(look_of(main)[None])[0]
        lum = lambda c: .2126*c[0]+.7152*c[1]+.0722*c[2]
        fam = lambda c: lum(c) > 1e-4 and all(abs(c[k]/lum(c)-main[k]/lum(main)) < .25 for k in range(3))
        other = sum(a for a, c in v if not fam(c))
        out[int(i)] = dict(was=main, area=round(total, 1), hue=round(other/total, 2), look=look_of(main))
    return out


def hand_made():
    ids = set(HAND)
    for f in ('facades53', 'facades63', 'hand-models56'):
        d = json.loads((ROOT/'src/data'/f'{f}.json').read_text(encoding='utf-8'))
        for part in ('paint', 'brick', 'topBrick', 'boards', 'models'):
            for k in d.get(part, {}):
                ids.add(int(str(k).split('_')[0]))
    return ids


def building(views):
    """Verdict for one building from its measured walls: dict(state, lab, ...)."""
    M, dark = [], 0
    for key, v in views:
        for w in v['walls']:
            if not w.get('modes'):
                continue
            m, other = pick(w['modes'])
            cls = kind(w, v['sky'], m['lab'])
            if cls == 'sun' and m['lab'][0] < 55:
                dark += 1          # dark in the sun: a fence, a gate, the roof of a lower house or a shadow
                continue
            weight = min(w['plain']*min(m['share'], 1), 6000)
            if cls == 'graze' or weight < PX[0] or m['share'] < .35 or w['seen'] < .5:
                continue
            M.append(dict(key=key, wall=w['wall'], cls=cls, share=m['share'], lab=read(m['lab'], cls), raw=m['lab'], w=weight*TRUST[cls], px=int(w['plain']*min(m['share'], 1)),
                          spread=m['spread'], multi=other is not None, other=None if other is None else read(other['lab'], cls)))
    if not M:
        return dict(state='tmavé na slnku' if dark else 'nemerané', n=0)
    tier = 'sun' if any(m['cls'] == 'sun' for m in M) else 'cloud' if any(m['cls'] == 'cloud' for m in M) else 'shade'
    T = [m for m in M if m['cls'] == tier]
    L = np.array([m['lab'] for m in T])
    w = np.array([m['w'] for m in T])
    d = np.linalg.norm(L[:, None]-L[None], axis=2)
    best = int((d*w[None]).sum(1).argmin()) if len(T) > 2 else int(w.argmax())
    near = d[best] < 12
    lab = (L[near]*w[near, None]).sum(0)/w[near].sum()
    agree = w[near].sum()/w.sum()
    hue = np.linalg.norm(L[:, 1:]-lab[1:], axis=1)
    out = dict(n=len(T), views=len({m['key'] for m in T}), cls=tier, lab=lab, px=int(sum(m['px'] for m, k in zip(T, near) if k)), agree=round(float(agree), 2),
               spread=round(float(np.mean([m['spread'] for m, k in zip(T, near) if k])), 1),
               keys=[m['key'] for m, k in sorted(zip(T, near), key=lambda t: -t[0]['w']) if k])
    big = max(T, key=lambda m: m['w'])
    if big['multi'] or (w[(hue >= 14) & ~near].sum() >= .3*w.sum()):
        second = big['other'] if big['multi'] else L[(hue >= 14) & ~near][0]
        return dict(out, state='viacfarebná', second=second)
    if tier != 'sun':
        return dict(out, state='len tieň' if tier == 'shade' else 'len pod mrakom')
    if agree < .6:
        return dict(out, state='nezhoda záberov')
    if out['px'] < PX[1] or (len(T) == 1 and (T[0]['px'] < PX[2] or T[0]['spread'] > 7 or T[0]['share'] < .5)):
        return dict(out, state='málo plochy')
    return dict(out, state='spoľahlivé')


def main():
    a = argparse.ArgumentParser()
    a.add_argument('measured'); a.add_argument('rec'); a.add_argument('out')
    a.add_argument('--report'); a.add_argument('--human'); a.add_argument('--skip', default=''); a.add_argument('--limit', type=float, default=LIMIT)
    o = a.parse_args()
    P = json.load(open(o.measured))
    rec = json.load(open(o.rec))
    G = game(rec)
    drawn = {mm.house(int(r[1])) for r in rec['walls']}
    B = {b['i']: b for b in json.loads((ROOT/'public/data/rs-buildings-3d.json').read_text())}
    photo = {mm.house(int(k.split('_')[0])) for k in json.loads((ROOT/'public/data/rs-photo-walls.json').read_text())['walls']}
    hand = hand_made()
    skip = {int(x) for x in o.skip.split(',') if x} | WORSE
    by = {}
    for key, v in P.items():
        by.setdefault(v['id'], []).append((key, v))
    rows, walls = {}, {}
    for i, views in sorted(by.items()):
        r = building(views)
        g = G.get(i)
        cat = B.get(i, {}).get('c')
        why = None
        if i in skip:
            why = 'na pohľad horšie' if i in WORSE else 'stráži test'
        elif i in hand or i not in drawn:
            why = 'ručný model'
        elif i in photo:
            why = 'fotka na stene'
        elif cat in ('cinziak', 'tower'):
            why = 'bytový dom (farebné polia)'
        elif g is None or g['area'] < 25:
            why = 'bez omietky'
        elif g['hue'] > .15:
            why = 'v hre viacfarebná'
        r['fixed'] = why
        r['cat'] = cat
        if g is not None:
            r['game'] = [int(round(x)) for x in g['look']]
        if 'lab' in r:
            r['look'] = [int(round(x)) for x in mm.unlab(r['lab'])]
            if g is not None:
                r['dE'] = round(float(np.linalg.norm(r['lab']-mm.lab(g['look'][None])[0])), 1)
        rows[i] = r
        if r['state'] == 'spoľahlivé' and why is None and r['dE'] >= o.limit:
            c = np.clip(mm.unlab(r['lab']), 0, 255)
            r['paint'] = '#'+''.join(f'{int(round(x)):02x}' for x in c)
            walls[str(i)] = dict(c=r['paint'], was=[round(x, 3) for x in g['was']], look=r['look'], game=r['game'], dE=r['dE'], light=r['cls'], walls=r['n'], views=r['views'], px=r['px'], agree=r['agree'])
    import collections
    counts = collections.Counter((r['state'] if r['state'] != 'spoľahlivé' else 'spoľahlivé') for r in rows.values())
    note = ('v69: paint of the plaster of buildings measured in the street views of v66 (scripts/farby69/README.md). c = paint, was = main vertex colour of the plaster '
            'before (linear), look = colour of the sunlit wall read from the photographs (sRGB, on the scale a person reads it; it is the paint), game = the paint the game had, '
            'dE = their distance in CIE Lab, light = sun or cloud on the measured walls, walls/views = measurements that agree, px = pixels of plain render, agree = their share of all.')
    json.dump(dict(note=note, limit=o.limit, counts=dict(buildings=len(rows), painted=len(walls), **{k: v for k, v in sorted(counts.items())}), walls=walls),
              open(o.out, 'w'), ensure_ascii=False, separators=(',', ':'))
    print('buildings', len(rows), 'painted', len(walls), dict(counts))
    if o.report:
        for r in rows.values():
            for k in ('lab', 'second'):
                if k in r:
                    r[k] = [round(float(x), 1) for x in r[k]]
        json.dump(rows, open(o.report, 'w'), ensure_ascii=False, indent=0)
    if o.human:
        import re
        N = json.load(open(o.human))
        rx = re.compile(r'RGB približne (\d+),(\d+),(\d+)')
        res = []
        for n in N:
            m = rx.search(n['fotka']['farba_steny'])
            if not m or str(n['id']) not in walls or n['citatelne'] < 2:
                continue
            h = mm.lab(np.array([[int(x) for x in m.groups()]], float))[0]
            r = rows[n['id']]
            res.append((n['id'], np.linalg.norm(h-mm.lab(np.array([r['game']], float))[0]), np.linalg.norm(h-np.array(r['lab'])), r['cls']))
        if res:
            e = np.array([[x[1], x[2]] for x in res])
            print('changed buildings read by eye:', len(res), 'dE to the eye before median %.1f after %.1f; better %d worse %d (by more than 3)' %
                  (np.median(e[:, 0]), np.median(e[:, 1]), (e[:, 1] < e[:, 0]-3).sum(), (e[:, 1] > e[:, 0]+3).sum()))
            for c in ('sun', 'cloud', 'shade'):
                q = np.array([[x[1], x[2]] for x in res if x[3] == c])
                if len(q):
                    print('  ', c, len(q), 'before %.1f after %.1f better %d worse %d' % (np.median(q[:, 0]), np.median(q[:, 1]), (q[:, 1] < q[:, 0]-3).sum(), (q[:, 1] > q[:, 0]+3).sum()))


if __name__ == '__main__':
    main()
