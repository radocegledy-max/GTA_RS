"""Wall paints, plinths, window frames and sheet walls of v71 from houses read by eye.

    python3 -I scripts/farby69/citanie69.py REC.json OUT.json REPORT.json DIFF.json READINGS.jsonl... --nalezy nalezy.json

REC.json   shot69.cjs with empty data: plaster colours, materials and frames the game draws
READINGS   one line per building read from the street photographs (private): the paint
           of the wall as a person reads it in the sun, second colour, plinth, frames, ...
OUT.json   src/data/wall-colors69.json (numbers only)
DIFF.json  storeys and roofs that differ between the reading and the game (not changed here)

A reading replaces the colour of the game when it differs clearly (CIE76 >= LIMIT;
an uncertain reading only beyond LIMIT1). Buildings without a reading keep the
measurement of v69 (measured69.json). Hand-made buildings and photographed walls
are only listed.
"""
import argparse
import json
import re
from pathlib import Path

import numpy as np

import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
import build69 as b69      # noqa: E402
import measure69 as mm     # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
LIMIT, LIMIT1, PLINTH_LIMIT = 8., 15., 14.
CAP2 = 30.        # a second colour further than this from every paint of the game is another element
SECOND = .08       # share of the plaster a second paint needs to count as bands or fields of the game
STONE = np.array([.294, .271, .244])
TRIM = re.compile(r'šambr|ríms|sokel|sokl|lizén|osten|rám|nárož|parapet|atik|odkvap|podstreš|okolo okien|okolo dver|štuk|pilas|ozdob', re.I)
# Second round of the eye check: changes that looked worse beside the photograph.
WORSE = {3327}

lab = lambda rgb: mm.lab(np.array([rgb], float))[0]
dE = lambda a, c: float(np.linalg.norm(lab(a)-lab(c)))
lum = lambda c: .2126*c[0]+.7152*c[1]+.0722*c[2]
# White paint in the sun reads 235-250; a burnt-out 255 of a note is brought back to it.
# The render darkens deep greys to black, so a dark wall is lifted to DARK at its brightest channel.
DARK = 112.
def hexa(c):
    k = max(1., DARK/max(max(c), 1.))
    return '#'+''.join(f'{int(round(min(250, max(0, x*k)))):02x}' for x in c)


def family(c, main):
    return lum(c) > 1e-4 and all(abs(c[k]/lum(c)-main[k]/lum(main)) < .25 for k in range(3))


def groups(cols):
    """Paints of the plaster of one building: [(share, linear colour)], the largest first."""
    v = sorted(((a[0], [float(x) for x in k.split(',')]) for k, a in cols.items() if a[0] > 0), reverse=True)
    total = sum(a for a, _ in v)
    out = []
    while v and len(out) < 3:
        main = v[0][1]
        mine = [t for t in v if family(t[1], main)]
        out.append((sum(a for a, _ in mine)/total, main))
        v = [t for t in v if not family(t[1], main)]
    return out, total


def readings(files, nalezy):
    R = {}
    for n in json.loads(Path(nalezy).read_text(encoding='utf-8')) if nalezy else []:
        f = n['fotka']
        m = re.search(r'RGB približne (\d+),\s*(\d+),\s*(\d+)', f['farba_steny'])
        if not n['citatelne'] or not m:
            continue
        ram = next((k for k in ('biele', 'hnedé', 'tmavé') if f['ramy'].strip().lower() == k), None)
        R[n['id']] = dict(id=n['id'], q=n['citatelne'], stena=[int(x) for x in m.groups()], stena2=None, stena_pozn='', ram=ram,
                          sokel=None, mat=None, src='nalezy66')
    for f in files:
        for line in Path(f).read_text(encoding='utf-8').splitlines():
            if not line.strip():
                continue
            r = json.loads(line)
            old = R.get(r['id'])
            if not r.get('q') or (old and old['q'] > r['q']) or not r.get('stena'):
                if old is None and r.get('q'):
                    R[r['id']] = dict(r, src='citanie71')
                continue
            R[r['id']] = dict(r, src='citanie71')
    return R


def main():
    a = argparse.ArgumentParser()
    a.add_argument('rec'); a.add_argument('out'); a.add_argument('report'); a.add_argument('diff'); a.add_argument('files', nargs='*'); a.add_argument('--nalezy')
    o = a.parse_args()
    rec = json.loads(Path(o.rec).read_text())
    R = readings(o.files, o.nalezy)
    B = {b['i']: b for b in json.loads((ROOT/'public/data/rs-buildings-3d.json').read_text())}
    photo = {mm.house(int(k.split('_')[0])) for k in json.loads((ROOT/'public/data/rs-photo-walls.json').read_text())['walls']}
    hand = b69.hand_made()
    measured = json.loads((b69.HERE/'measured69.json').read_text())['walls']
    plinth_game = [float(x) for x in b69.tone.srgb(b69.tone.lin(np.array([0xc8, 0xc3, 0xba], float))*STONE)]
    walls, plinth, frames, sheet, rows = {}, {}, {}, [], {}
    for i, r in sorted(R.items()):
        row = rows[i] = dict(q=r['q'], src=r['src'])
        cols = rec['rec'].get(str(i))
        mats = rec['mats'].get(str(i), {})
        fixed = 'ručný model' if i in hand else 'fotka na stene' if i in photo else 'na pohľad horšie' if i in WORSE else None
        if fixed:
            row['fixed'] = fixed
        # --- walls
        if r.get('stena') and cols:
            G, total = groups(cols)
            look = [[float(x) for x in b69.look_of(g[1])] for g in G]
            d = dE(r['stena'], look[0])
            row.update(read=r['stena'], game=[round(x) for x in look[0]], dE=round(d, 1), main=[round(x) for x in look[0]], dE_main=round(d, 1))
            two = r.get('stena2')
            if two:
                row['read2'] = two
            G = [g for k, g in enumerate(G) if k == 0 or g[0] >= SECOND]
            look = look[:len(G)]
            if total < 25:
                row['wall'] = 'bez omietky'
            elif fixed:
                row['wall'] = 'rozpor' if d >= LIMIT else 'sedí'
            elif two and len(G) == 1 and not TRIM.search(r.get('stena_pozn') or ''):
                row['wall'] = 'dvojfarebná, hra má jednu farbu'
            else:
                # Each colour read goes to the paint of the game it is nearest to: the reading names
                # the larger paint first, the game is sorted by drawn area, and the two orders differ.
                D = [[dE(c, l) for l in look] for c in ([r['stena'], two] if two else [r['stena']])]
                if len(G) == 1:
                    pick = [0]
                elif not two:
                    k = int(np.argmin(D[0]))
                    pick = [k if D[0][0]-D[0][k] > 10 else 0]
                else:
                    k = int(np.argmin(D[0]))
                    k = k if D[0][0]-D[0][k] > 10 else 0
                    pick = [k, min((y for y in range(len(G)) if y != k), key=lambda y: D[1][y])]
                e = None
                k = pick[0]
                row.update(game=[round(x) for x in look[k]], dE=round(D[0][k], 1), group=k)
                if D[0][k] >= (LIMIT if r['q'] >= 2 else LIMIT1) and not (len(G) > 1 and r['q'] < 2 and D[0][k] > 40):
                    e = dict(c=hexa(r['stena']), was=[round(x, 4) for x in G[k][1]])
                if two and len(pick) > 1:
                    k2 = pick[1]
                    row.update(game2=[round(x) for x in look[k2]], dE2=round(D[1][k2], 1), group2=k2)
                    if LIMIT <= D[1][k2] <= CAP2 and r['q'] >= 2:
                        if e is None:
                            e = dict(c=hexa(two), was=[round(x, 4) for x in G[k2][1]])
                        else:
                            e.update(c2=hexa(two), was2=[round(x, 4) for x in G[k2][1]])
                    elif D[1][k2] > CAP2:
                        row['second'] = 'nepriradená'
                # A house or a garage has one render all round: the paints the game gave to its other
                # walls (sides and yards measured from oblique crops) take the colour of the street wall,
                # unless that paint is the second colour of the reading.
                if k == 0 and r['src'] == 'citanie71' and r['q'] >= 2 and B.get(i, {}).get('c') in ('house', 'garage') and (e is None or e['c'] == hexa(r['stena'])):
                    also = [[round(x, 4) for x in G[y][1]] for y in range(1, len(G))
                            if D[0][y] >= LIMIT and y not in pick[1:] and not (two and dE(two, look[y]) < 25)]
                    if also:
                        e = dict(e or dict(c=hexa(r['stena']), was=[round(x, 4) for x in G[0][1]]), also=also)
                if e:
                    walls[str(i)] = dict(e, q=r['q'], src=r['src'])
                    row['wall'] = 'zmenené'
                else:
                    row['wall'] = 'sedí' if D[0][k] < LIMIT else 'neisté čítanie'
        elif r.get('stena'):
            row['wall'] = 'hra nekreslí omietku'
        # --- plinth
        if r.get('sokel') and mats.get('plinthArch', 0) > 2:
            d = dE(r['sokel'], plinth_game)
            row.update(sokel=r['sokel'], sokel_dE=round(d, 1))
            if d >= PLINTH_LIMIT and not fixed and r['q'] >= 2:
                plinth[str(i)] = hexa(r['sokel'])
                row['plinth'] = 'zmenené'
        # --- frames
        g = rec['frames'].get(str(i))
        if r.get('ram') in ('biele', 'hnedé', 'tmavé') and g:
            row.update(ram=r['ram'], ram_hra=g)
            if r['ram'] != g and i not in hand and r['q'] >= 2:
                frames[str(i)] = r['ram']
                row['frame'] = 'zmenené'
        # --- material
        if r.get('mat') and r['mat'] != 'omietka':
            row['mat'] = r['mat']
            metal = mats.get('sheet53', 0)+mats.get('garageWall', 0)
            if r['mat'] == 'plech' and not fixed and r['q'] >= 2 and mats.get('plasterClean', 0) > 25 and metal < .2*mats['plasterClean']:
                sheet.append(i)
                row['material'] = 'zmenené na plech'
            elif r['mat'] in ('tehla', 'obklad drevo', 'obklad kameň', 'sklo') or (r['mat'] == 'plech' and metal < 1):
                row['material'] = 'rozpor'
    # --- garage gates: one gate, a clear reading and no doubt about the place in the row
    gates = {}
    for i, r in sorted(R.items()):
        m = re.search(r'\[(\d+), ?(\d+), ?(\d+)\]', r.get('pozn') or '')
        if m and r['q'] >= 2 and r.get('garaz') == 1 and B.get(i, {}).get('c') == 'garage' and 'neist' not in r['pozn'] and re.search('vrát|brán', r['pozn']):
            gates[str(i)] = [int(x) for x in m.groups()]
            rows[i]['gate'] = gates[str(i)]
    # Buildings without a reading keep the measurement of v69.
    kept = 0
    for i, q in measured.items():
        if int(i) not in R or not R[int(i)].get('stena'):
            walls[i] = dict(c=q['c'], was=q['was'], src='meranie69', dE=q['dE'])
            kept += 1
    for i in WORSE:
        walls.pop(str(i), None)
    counts = dict(read=len(R), walls=len(walls), also=sum('also' in q for q in walls.values()), walls_read=len(walls)-kept, walls_measured=kept, two=sum('c2' in q for q in walls.values()),
                  plinth=len(plinth), frames=len(frames), sheet=len(sheet), gates=len(gates))
    note = ('v71: paint of the plaster (c, second paint c2 of bands or fields), plinths, window frames and sheet walls of buildings read by eye '
            'from the street photographs; was/was2 = the main linear vertex colours the plaster had before. src meranie69 = measured in v69 and not read. '
            'scripts/farby69/README.md.')
    Path(o.out).write_text(json.dumps(dict(note=note, limit=LIMIT, counts=counts, walls=walls, plinth=plinth, frames=frames, sheet=sorted(sheet), gates=gates),
                                      ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    Path(o.report).write_text(json.dumps(dict(counts=counts, buildings=rows), ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(counts)
    import collections
    print(collections.Counter(r.get('wall') for r in rows.values()))
    cmp = [r for r in rows.values() if 'dE' in r and r.get('wall') in ('zmenené', 'sedí') and r['q'] >= 2]
    print('read q2 & free:', len(cmp), 'within dE 8 before', sum(r['dE'] < 8 for r in cmp))
    # --- storeys and roofs
    W = {}
    for w in rec['walls']:
        if not w[11]:
            W.setdefault(mm.house(int(w[1])), []).append(w[10]-w[9])
    air = json.loads((ROOT/'src/data/aerial-buildings.json').read_text())['roofs']
    D = []
    for i, r in sorted(R.items()):
        if r['src'] != 'citanie71' or not r.get('q'):
            continue
        b = B.get(i, {})
        if r.get('podl') and W.get(i):
            # Read houses have walls of about 3.3 m a storey in the game (median 3.3, 6.9, 10.4 m
            # for one, two and three storeys) and about a metre more under a lived-in attic.
            h = float(np.median(W[i]))
            want = 3.3*r['podl']+(1. if r.get('podkr') else 0)
            if abs(h-want) > 1.8:
                D.append(dict(id=i, q=r['q'], co='podlažia', fotka=dict(podl=r['podl'], podkr=bool(r.get('podkr'))), hra=dict(vyska_stien_m=round(h, 2), podl=max(1, round(h/3.3))),
                              rozdiel_m=round(h-want, 1), zdroj='kreslená výška stien (medián yTop−yStreet uličných stien); 3,3 m na podlažie, +1 m pri obytnom podkroví',
                              zavaznost=3 if abs(h-want) > 3.3 else 2))
        m = b.get('rf', {}).get('m')
        if r.get('strecha') and m and str(i) not in air:
            flat_read, flat_game = r['strecha'] == 'plocha', m == 'flat'
            if flat_read != flat_game:
                D.append(dict(id=i, q=r['q'], co='strecha', fotka=r['strecha'], hra='plochá' if flat_game else 'šikmá ('+m+')', zdroj='rs-buildings-3d.json rf.m; budova nemá strechu z LiDARu',
                              zavaznost=3))
    D.sort(key=lambda d: (-d['zavaznost'], -d['q'], -abs(d.get('rozdiel_m', 9)), d['id']))
    note = ('Porovnané sú len podlažia (cez kreslenú výšku stien) a plochá/šikmá strecha budov bez strechy z LiDARu. Obytné podkrovie, počet okien v rade a balkóny '
            'sa z dát hry na budovu vyčítať nedali a v zozname nie sú.')
    Path(o.diff).write_text(json.dumps(dict(poznamka=note, rozdiely=D), ensure_ascii=False, indent=0), encoding='utf-8')
    print('diff', collections.Counter(d['co'] for d in D))


if __name__ == '__main__':
    main()
