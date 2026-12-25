"""v54 wall colours: measure every baked survey crop against a white reference
found in the same crop (window frames, sills, white trim).

The crops of scripts/photo_facades.py were exposed to level 160 one by one and
a weakly coloured wall was turned to pure grey, so their absolute values say
little. Ratios inside one crop survive both steps: the gain was one number per
channel for the whole crop. Here the plaster is compared with the thin bright
members next to it, piece by piece, so that a shadow lying over both cancels.

usage: python3 measure54.py CROPS_GLOB... > measure54.json   (crops are local, not in the repository)
"""
import glob, gzip, json, os, sys
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
cv2.setNumThreads(1)


def walls():
    out = {}
    for i, x0, z0, x1, z1, y0, y1 in json.loads(gzip.decompress((ROOT/'scripts/drawn-walls.json.gz').read_bytes())):
        seg = float(np.hypot(x1-x0, z1-z0))
        out[f'{i}_{np.floor(x0*10+.5):.0f}_{np.floor(z0*10+.5):.0f}'] = dict(
            idx=i, x0=x0, z0=z0, x1=x1, z1=z1, seg=seg, h=y1-y0, n=[-(z1-z0)/seg, (x1-x0)/seg])
    return out


def measure(file, seg):
    im = cv2.imread(file, cv2.IMREAD_UNCHANGED)
    valid = im[..., 3] > 127 if im.shape[2] == 4 else np.ones(im.shape[:2], bool)
    img = im[..., 2::-1].astype('f')            # RGB
    H, W = valid.shape
    scale = W/seg
    lum = img.mean(2)
    # Plain render: calm pixels of the main paint.
    mean = cv2.blur(lum, (5, 5))
    calm = valid & (np.sqrt(np.maximum(cv2.blur(lum*lum, (5, 5))-mean*mean, 0)) < 5)
    if calm.sum() < 400:
        return dict(ok=False, why='no plain render', px=int(calm.sum()))
    l = lum[calm]
    lo, hi = np.percentile(l, [40, 85])
    paint = np.median(img[calm][(l >= lo) & (l <= hi)], 0)
    pl = float(paint.mean())
    tone = paint/pl
    plaster = calm & (np.abs(img/np.maximum(lum, 1)[..., None]-tone).max(2) < .07) & (lum > .5*pl) & (lum < 1.3*pl)
    n_wall = int(plaster.sum())
    if n_wall < 400:
        return dict(ok=False, why='no plain render', px=n_wall)
    # White members: brighter than the render, thinner than 16 cm, at least 35 cm long, not coloured.
    sat = (img.max(2)-img.min(2))/np.maximum(img.max(2), 1)
    bright = np.uint8(valid & (lum > 1.1*pl) & (sat < .22))
    k = max(3, round(.16*scale)) | 1
    thin = bright & ~cv2.morphologyEx(bright, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
    # Only beside a window or a door: a frame, a sill, a lining. Bright
    # streaks on a blank wall are the wall itself.
    k = max(3, round(.25*scale)) | 1
    gap = cv2.morphologyEx(np.uint8(valid & ~plaster & (lum < .8*pl)), cv2.MORPH_OPEN, np.ones((k, k), 'u1'))
    ng, gtags, gstats, _ = cv2.connectedComponentsWithStats(gap)
    for t in range(1, ng):
        if gstats[t][4] < (.4*scale)**2:
            gap[gtags == t] = 0
    k = max(3, round(.5*scale)) | 1
    beside = cv2.dilate(gap, np.ones((k, k), 'u1')) > 0
    n, tags, stats, _ = cv2.connectedComponentsWithStats(thin, connectivity=8)
    # The render around each member, under the same light.
    r = max(9, round(1.2*scale)) | 1
    wsum = cv2.boxFilter(np.where(plaster, lum, 0), -1, (r, r), normalize=False)
    wcnt = cv2.boxFilter(plaster.astype('f'), -1, (r, r), normalize=False)
    # Under a tree the lit patches show the paint, the shaded ones only the
    # shade: the brighter half of the render near each member counts.
    lit = plaster & (lum >= wsum/np.maximum(wcnt, 1))
    wsum = cv2.boxFilter(np.where(lit[..., None], img, 0), -1, (r, r), normalize=False)
    wcnt = cv2.boxFilter(lit.astype('f'), -1, (r, r), normalize=False)
    comps = []
    for t in range(1, n):
        x, y, w, h, area = stats[t]
        if max(w, h) < .35*scale or area < 25:
            continue
        m = tags[y:y+h, x:x+w] == t
        px = img[y:y+h, x:x+w][m]
        near = wcnt[y:y+h, x:x+w][m]
        if np.median(near) < 40 or beside[y:y+h, x:x+w][m].mean() < .3:
            continue
        local = np.median(wsum[y:y+h, x:x+w][m]/np.maximum(near, 1)[:, None], 0)
        pl_ = px.mean(1)
        top = px[pl_ >= np.percentile(pl_, 65)]
        ref = np.median(top, 0)
        clean = top[top.max(1) < 250]
        comps.append((int(area), local, ref, np.median(clean, 0) if len(clean) >= 12 else None, float((top.max(1) >= 250).mean())))
    n_ref = sum(c[0] for c in comps)
    base = dict(px=n_wall, share=round(n_wall/max(int(valid.sum()), 1), 3), openings=int(sum(1 for t in range(1, ng) if gstats[t][4] >= (.4*scale)**2)), paint=[round(float(v), 1) for v in paint], refPx=int(n_ref), members=len(comps))
    if n_ref < 150 or len(comps) < 2:
        return dict(ok=False, why='no white reference', **base)
    def wq(v, wts, q=.5):
        o = np.argsort(v)
        return float(v[o][min(len(v)-1, np.searchsorted(np.cumsum(wts[o]), wts.sum()*q))])
    # Sunlit edges of the render itself are among the members as well. The
    # white ones are those the render is darkest against: the lower half.
    wts = np.array([c[0] for c in comps], 'f')
    ratio = np.array([c[1].mean()/c[2].mean() for c in comps])
    keep = ratio <= wq(ratio, wts)
    comps = [c for c, k in zip(comps, keep) if k]
    wts, ratio = wts[keep], ratio[keep]
    rl = wq(ratio, wts)
    spread = wq(np.abs(ratio-rl), wts)
    burnt = float(np.average([c[4] for c in comps], weights=wts))
    hue = [c for c in comps if c[3] is not None]
    cast = None
    if sum(c[0] for c in hue) >= 80:
        hw = np.array([c[0] for c in hue], 'f')
        q = np.array([(c[1]/c[1].mean())/(c[3]/c[3].mean()) for c in hue])
        cast = [wq(q[:, i], hw) for i in range(3)]
        cast = [round(v/np.mean(cast), 4) for v in cast]
    refc = np.median(np.array([c[2] for c in comps]), 0)
    return dict(ok=True, ratio=round(rl, 4), spread=round(spread, 4), burnt=round(burnt, 3), cast=cast,
                ref=[round(float(v), 1) for v in refc], whitePx=int(wts.sum()), **base)


def job(q):
    key, files, w = q
    res = [dict(measure(f, w['seg']), file='/'.join(f.split('/')[-3:])) for f in files]
    res.sort(key=lambda q: (-q['ok'], -q.get('refPx', 0)))
    return key, dict(idx=w['idx'], n=[round(v, 3) for v in w['n']], **res[0])


if __name__ == '__main__':
    W = walls()
    best = {}
    for f in sorted(g for a in sys.argv[1:] for g in glob.glob(a)):
        key = os.path.basename(f).rsplit('.', 1)[0]
        if key in W:
            best.setdefault(key, []).append(f)
    from multiprocessing import Pool
    with Pool(2) as pool:
        out = dict(pool.imap_unordered(job, [(k, f, W[k]) for k, f in sorted(best.items())], 20))
    json.dump(dict(sorted(out.items())), sys.stdout)
