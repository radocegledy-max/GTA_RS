"""v57 wall colours, step 1: paint of every photographed wall from the untouched crops.

usage: python3 -I measure57.py PARTS_DIR OUT.json
PARTS_DIR holds the part_*.zip / more_*.zip written by
`photo_facades.py colours` (16 px/m crops straight from the panoramas and,
per view, the sun on the wall and the pavement strip at its foot).

Per wall:
  render = the largest group of flat pixels of one colour in the crop
           (doors, glass, greenery and cars are smaller groups or not flat)
  light and hue of the paint from the render: see LIGHT and HUE below.
A wall with little plain render is not measured.
"""
import glob, json, sys, zipfile
import numpy as np, cv2

ROOT = __import__('pathlib').Path(__file__).resolve().parents[2]
# LIGHT, of the brightest channel (a strong colour is dark in the others by
# nature). The 456 walls measured against white window members in v54 are the
# check. Their paint is LEVEL on the median and spreads little (half within
# 7 %), and the brightness of the crop explains only a small part of it
# (slope .13): sun, shade and exposure change a crop more than the paint
# does. So a wall of usual or greater brightness moves only GENTLE from
# LEVEL. Below KNEE the crop is darker than shade alone makes a light wall
# (checked by eye on 30 of the darkest: anthracite cladding, maroon and
# brown render, dark doors), and the paint follows it by STEEP.
LEVEL, GENTLE, KNEE, STEEP = 210., .3, -.3, .85
# HUE. Red/blue and green/magenta of the paint from those of the crop, fitted
# on the 266 walls whose white members gave a hue: [offset, slope, sun] and
# [offset, slope]. The crops are bluer than the paint (sky light).
HUE = (.147, .643, -.079, .02, .618)
house = lambda k: (lambda i: i if i < 1e6 else (i-10**6)//100)(int(k.split('_')[0]))


def render(im):
    """Median BGR of the plain render, its share of the crop and the pixels of the crop."""
    ok = im[:, :, 3] > 0
    bgr = im[:, :, :3].astype(np.float32)
    lum = bgr.mean(2)
    mean = cv2.blur(lum, (3, 3))
    dev = np.sqrt(np.maximum(cv2.blur(lum*lum, (3, 3))-mean*mean, 0))
    inner = cv2.erode(ok.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    flat = inner & (dev < 4+.04*lum)
    n = int(ok.sum())
    if flat.sum() < 200:
        return None, 0., n
    rows = np.nonzero(ok.any(1))[0]
    # Under the eave there is render: a door or a shop front does not reach it.
    band = np.nonzero(flat)[0] < rows[0]+max(3, .22*(rows[-1]-rows[0]))
    p = bgr[flat]
    free, groups = np.ones(len(p), bool), []
    for _ in range(4):
        if free.sum() < 80:
            break
        q = (p[free]//16).astype(int)
        top = np.bincount(q[:, 0]*256+q[:, 1]*16+q[:, 2]).argmax()
        c = np.array([top//256, top//16 % 16, top % 16])*16+8.
        for _ in range(3):
            near = free & (np.abs(p-c) < 20+.08*c.mean()).all(1)
            if near.sum() < 40:
                break
            c = np.median(p[near], 0)
        free &= ~near
        # The sky over a gable is flat as well.
        sky = c[0] > 1.25*c[2] and c[0] > 140
        if near.sum() >= 40 and not sky:
            groups.append((c, near.sum()/max(n, 1), (near & band).sum()/max(band.sum(), 1)))
    if not groups:
        return None, 0., n
    c, share, up = groups[0]
    if up < .15:
        other = [g for g in groups[1:] if g[1] >= .1 and g[2] >= .5]
        if other:
            c, share, up = other[0]
    return c, float(share), n


def main(parts, out):
    notes, found = {}, {}
    for f in sorted(glob.glob(parts+'/*.zip')):
        z = zipfile.ZipFile(f)
        notes.update(json.loads(z.read('result.json')))
        for name in z.namelist():
            if name.startswith('walls/'):
                im = cv2.imdecode(np.frombuffer(z.read(name), np.uint8), cv2.IMREAD_UNCHANGED)
                found[name[6:-4]] = render(im)
    rows, grounds = {}, []
    for k, (c, share, n) in found.items():
        v = [x for x in notes[k]['views'] if 'wall' in x]
        if c is None or not v:
            rows[k] = dict(ok=False, why='no plain render', px=n)
            continue
        w = np.array([x['seen'] for x in v])+1e-6
        w /= w.sum()
        g = [(a, np.log(max(np.mean(x['ground']), 3))) for a, x in zip(w, v) if 'ground' in x]
        rows[k] = dict(ok=True, raw=c.round(1).tolist(), share=round(share, 3), px=n, views=len(v),
                       lit=round(float(sum(a*max(x['facing'], 0) for a, x in zip(w, v))), 3),
                       shade=round(float(sum(a*(x['facing'] <= 0) for a, x in zip(w, v))), 3),
                       ground=round(float(sum(a*b for a, b in g)/sum(a for a, _ in g)), 3) if g else None)
        if g:
            grounds.append(rows[k]['ground'])
    old = json.load(open(ROOT/'src/data/wall-colors54.json'))['walls']
    good = [k for k, q in rows.items() if q['ok'] and q['px'] >= 600 and q['share'] >= .25]
    for k, q in rows.items():
        if q['ok'] and k not in good:
            q.update(ok=False, why='little plain render')
    top = lambda k: float(np.log(max(max(rows[k]['raw']), 2)))
    usual = float(np.median([top(k) for k in good]))
    for k in good:
        q = rows[k]
        raw = np.log(np.maximum(q['raw'], 2))[::-1]                     # RGB
        dev = top(k)-usual
        # A small dark front is mostly its garage door (seen on the check sheets).
        if q['px'] < 4000 and dev < -.2:
            q.update(ok=False, why='small and dark: a door, not the render')
            continue
        # Light: see LIGHT. A dark wall must be well seen to be called dark.
        deep = q['share'] >= .45 and q['px'] >= 3000
        l = np.log(LEVEL)+(GENTLE*dev if dev > KNEE or not deep else GENTLE*KNEE+STEEP*(dev-KNEE))
        if not deep:
            l = max(l, np.log(LEVEL)+GENTLE*KNEE)
        rb = HUE[0]+HUE[1]*(raw[0]-raw[2])+HUE[2]*q['lit']
        gm = HUE[3]+HUE[4]*(raw[1]-(raw[0]+raw[2])/2)
        ch = np.array([rb/2, gm, -rb/2])
        c = np.exp(l+ch-ch.max())
        c *= min(1, 250/c.max())
        q.update(paint=[round(float(x), 1) for x in c], dev=round(dev, 3), deep=bool(deep))
    good = [k for k in good if rows[k]['ok']]
    ref = np.array([[np.log(t['ratio']*262), np.log(np.mean(rows[k]['paint']))] for k, t in old.items() if 'ratio' in t and k in good])
    hue = np.array([[np.log(t['cast'][0]/t['cast'][2]), np.log(rows[k]['paint'][0]/rows[k]['paint'][2])] for k, t in old.items() if t.get('hue') == 'reference' and k in good])
    e = ref[:, 1]-ref[:, 0]
    check = dict(walls=len(ref), lightMedian=round(float(np.median(e)), 3), lightHalf=round(float(np.median(abs(e))), 3), light90=round(float(np.percentile(abs(e), 90)), 3),
                 hueWalls=len(hue), hueCorr=round(float(np.corrcoef(hue.T)[0, 1]), 3), hueHalf=round(float(np.median(abs(hue[:, 1]-hue[:, 0]))), 3))
    json.dump(dict(note=__doc__, usualRaw=round(float(np.exp(usual)), 1), check=check, walls=dict(sorted(rows.items()))), open(out, 'w'), separators=(',', ':'))
    print('walls', len(rows), 'measured', len(good), 'usual raw', round(np.exp(usual)), check)
    print('paint lum pct 1,5,25,50,75,95,99', np.percentile([np.mean(rows[k]['paint']) for k in good], [1, 5, 25, 50, 75, 95, 99]).round(), 'deep dark', sum(rows[k]['deep'] and rows[k]['dev'] < KNEE for k in good))


if __name__ == '__main__':
    main(*sys.argv[1:3])
