"""v82: houses whose drawn paint did not match the paint read from their photograph.

    python3 scripts/farby82/build.py REC.json READINGS.jsonl...

citanie69.py left a house alone when the reading named two paints and the game
drew one, and an entry stopped working when a later round changed the paint it
looked for (`was`). REC.json (shot69.cjs) holds the paints the game draws now;
every house that is more than LIMIT away from its reading takes the main paint
that was read. Halls, hand-made models, photographed walls and rows of garages
are left out. EYE = paints corrected by eye beside the photograph (the reading
was taken as too yellow). Writes src/data/wall-colors69.json.
"""
import json
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/'scripts/farby69'))
import build69 as b69      # noqa: E402
import citanie69 as c69    # noqa: E402

LIMIT, LIMIT1 = 10., 15.
EYE = {1155: '#a57e60', 1156: '#a57e60', 1567: '#94807a', 1376: '#cbaea0', 1490: '#c9c2ba', 1518: '#c3cfae',
       1592: '#cdb4ac', 1578: '#dca574', 5004: '#d2a878', 4607: '#c9ab80', 4793: '#b5a89f', 5077: '#edc59a',
       4070: '#bfae98', 1067: '#efd6bc', 1516: '#bdb0a4', 5105: '#9d7d72', 2808: '#e1c38c', 2814: '#e1cda5',
       4752: '#a5b192', 4854: '#d2a85c', 4748: '#f0b093', 1813: '#f0deb9', 1520: '#c29cab', 1540: '#d8937a', 1472: '#e6dcc0', 1530: '#cbc3b0',
       4187: '#a7aca0', 4978: '#e6d3b4', 2436: '#a3987c'}
KEEP = {2358, 1031, 4635, 4190,    # both paints are drawn already
        924, 1822,                  # the dark paint there is a gate or an open bay
        5056, 564, 2825, 4773, 1483, 940, 5075}                       # looked worse beside the photograph

rec = json.loads(Path(sys.argv[1]).read_text())
R = {}
for f in sys.argv[2:]:
    for line in Path(f).read_text(encoding='utf-8').splitlines():
        if line.strip():
            q = json.loads(line)
            R[q['id']] = q
path = ROOT/'src/data/wall-colors69.json'
data = json.loads(path.read_text())
B = {b['i']: b for b in json.loads((ROOT/'public/data/rs-buildings-3d.json').read_text())}
house = lambda k: int(k.split('_')[0])
skip = b69.hand_made() | {c69.mm.house(house(k)) for k in json.loads((ROOT/'public/data/rs-photo-walls.json').read_text())['walls']}
skip |= {house(k) for k in json.loads((ROOT/'src/data/halls79.json').read_text())['walls']} | KEEP
rgb = lambda h: [int(h[k:k+2], 16) for k in (1, 3, 5)]
done = []
lum = lambda c: .2126*c[0]+.7152*c[1]+.0722*c[2]   # gates and parapets drawn much darker keep their paint
for i in sorted(set(R) | set(EYE)):
    q = R.get(i, {})
    if i in skip or B.get(i, {}).get('c') == 'garage' or not (q.get('stena') or i in EYE):
        continue
    raw = rec['rec'].get(str(i))
    if not raw:
        continue
    G, total = c69.groups(raw)
    drawn, _ = c69.groups(rec['after'].get(str(i)) or raw)
    if total < 25:
        continue
    want = EYE.get(i) or c69.hexa(q['stena'])
    both = [rgb(want)]+([q['stena2']] if q.get('stena2') else [])
    off = sum(s for s, c in drawn if min(c69.dE(p, [float(v) for v in b69.look_of(c)]) for p in both) > 12)
    far = min(c69.dE(rgb(want), [float(v) for v in b69.look_of(c)]) for s, c in drawn if s > .08)
    if i not in EYE and far <= (LIMIT if q['q'] >= 2 else LIMIT1):
        continue
    e = dict(c=want, was=[round(v, 4) for v in G[0][1]], q=q.get('q', 2), src='citanie71', run=82)   # read by eye from the same photographs, second round
    # Yards and sides drawn in another paint go with the street wall, unless that is the second paint read.
    also = [[round(v, 4) for v in c] for s, c in G[1:] if s > .08 and lum(c) > .45*lum(G[0][1]) and not (q.get('stena2') and c69.dE(q['stena2'], [float(v) for v in b69.look_of(c)]) < 25)]
    if also:
        e['also'] = also
    data['walls'][str(i)] = e
    done.append(i)
data['counts']['walls'] = len(data['walls'])
data['counts']['farby82'] = len(done)
data['walls'] = dict(sorted(data['walls'].items(), key=lambda t: int(t[0])))
path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'))+'\n')
print(len(done), done)
