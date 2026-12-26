"""Paint of the walls in the street views of v66 (and in the game seen by the same cameras).

    python3 -I scripts/farby69/measure69.py REC.json MANIFEST.json PICTURES OUT.json [--game] [--keys a,b] [--debug DIR]

REC.json     walls of the game as it draws them (shot69.cjs): corner, eave and
             ground of every wall, so the height is the drawn one.
PICTURES     folder with KEY.webp of the street run anywhere below it (photographs,
             private, never in the repository) or with KEY.jpg of shot69.cjs (--game).
OUT.json     per view and wall: the main colour of the plain render and what else
             was on the wall. Numbers only.

A wall is measured when it faces the camera and nothing drawn stands before
it: the walls of the other buildings are tested along the ray to every sample. Samples lie on a grid of 0.1 m between 1.0 m over the ground
and three quarters of the drawn height, half a metre from the corners (the
camera of the game agrees with the photograph to a metre or two). Dark
pixels (glass, doors), foliage and burnt-out pixels are left out, then the
most frequent colour is found in CIE Lab; a second colour is reported when it
holds a good part of the wall: with the same hue it is shade, with another hue
the wall is painted in more colours.
"""
import argparse
import json
import sys
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
STEP = .1


def house(i):
    return (i-10**6)//100 if i >= 10**6 else i


def lab(rgb):
    """sRGB 0..255 (n,3) -> CIE Lab D65."""
    c = np.asarray(rgb, float)/255
    c = np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)
    xyz = c @ np.array([[.4124, .3576, .1805], [.2126, .7152, .0722], [.0193, .1192, .9505]]).T/[.95047, 1, 1.08883]
    f = np.where(xyz > .008856, np.cbrt(xyz), 7.787*xyz+16/116)
    return np.stack([116*f[..., 1]-16, 500*(f[..., 0]-f[..., 1]), 200*(f[..., 1]-f[..., 2])], -1)


def unlab(v):
    v = np.asarray(v, float)
    fy = (v[..., 0]+16)/116
    f = np.stack([fy+v[..., 1]/500, fy, fy-v[..., 2]/200], -1)
    xyz = np.where(f > .206893, f**3, (f-16/116)/7.787)*[.95047, 1, 1.08883]
    c = xyz @ np.array([[3.2406, -1.5372, -.4986], [-.9689, 1.8758, .0415], [.0557, -.2040, 1.0570]]).T
    c = np.clip(c, 0, 1)
    return np.where(c <= .0031308, c*12.92, 1.055*c**(1/2.4)-.055)*255


def load_walls(rec):
    """Walls of the game: arrays and index by house."""
    W = np.array([[r[1]]+r[2:13] for r in rec['walls']], float)   # idx x0 z0 x1 z1 nx nz yBase yStreet yTop party block
    return W


def hidden(cam, pts, W, skip):
    """True for samples behind a drawn wall (not row `skip`)."""
    x0, z0, x1, z1 = W[:, 1], W[:, 2], W[:, 3], W[:, 4]
    near = (np.minimum(x0, x1) < max(cam[0], pts[:, 0].max())+1) & (np.maximum(x0, x1) > min(cam[0], pts[:, 0].min())-1) \
        & (np.minimum(z0, z1) < max(cam[2], pts[:, 2].max())+1) & (np.maximum(z0, z1) > min(cam[2], pts[:, 2].min())-1)
    near[skip] = False                                       # the house itself: its parts measured from the air repeat its walls
    S = W[near]
    out = np.zeros(len(pts), bool)
    if not len(S):
        return out
    d = pts-cam                                              # ray cam + t d, t in (0,1)
    ex, ez = S[:, 3]-S[:, 1], S[:, 4]-S[:, 2]
    for a in range(0, len(pts), 4000):
        dd = d[a:a+4000]
        den = dd[:, None, 0]*ez[None]-dd[:, None, 2]*ex[None]
        with np.errstate(divide='ignore', invalid='ignore'):
            t = ((S[None, :, 1]-cam[0])*ez[None]-(S[None, :, 2]-cam[2])*ex[None])/den
            s = ((S[None, :, 1]-cam[0])*dd[:, None, 2]-(S[None, :, 2]-cam[2])*dd[:, None, 0])/den
        y = cam[1]+t*dd[:, None, 1]
        hit = (t > .02) & (t < .985) & (s > 0) & (s < 1) & (y > S[None, :, 7]) & (y < S[None, :, 9]+.4)
        out[a:a+4000] = hit.any(1)
    return out


def modes(px):
    """Main colours of pixels (n,3 RGB): list of (Lab, share, spread) by size."""
    L = lab(px)
    out = []
    left = np.ones(len(L), bool)
    for _ in range(3):
        if left.sum() < 40:
            break
        q = np.floor(L[left]/[5, 4, 4]).astype(int)
        key, cnt = np.unique(q, axis=0, return_counts=True)
        c = (key[cnt.argmax()]+.5)*[5, 4, 4]
        for _ in range(3):
            near = np.linalg.norm((L-c)*[.7, 1, 1], axis=1) < 9
            if near.sum() < 10:
                break
            c = np.median(L[near], 0)
        near = (np.linalg.norm((L-c)*[.7, 1, 1], axis=1) < 9) & left
        if near.sum() < 10:
            break
        out.append((np.median(L[near], 0), near.sum()/len(L), float(np.linalg.norm(L[near].std(0)))))
        left &= ~(np.linalg.norm((L-c)*[.7, 1, 1], axis=1) < 13)
    return sorted(out, key=lambda m: -m[1])


def measure(img, v, W, byhouse, scale=1., debug=None):
    import photo_facades as pf
    cam = np.array(v['cam'], float)
    size = tuple(v['size'])
    rows = byhouse.get(v['id'], [])
    try:
        s = pf.sun(v['name'])
    except Exception:
        s = None
    out = []
    for k in rows:
        idx, x0, z0, x1, z1, nx, nz, yb, ys, yt, party, block = W[k]
        seg = np.hypot(x1-x0, z1-z0)
        h = yt-ys
        if party or seg < 2 or h < 2.2:
            continue
        mid = np.array([(x0+x1)/2, (z0+z1)/2])
        to = cam[[0, 2]]-mid
        dist = np.linalg.norm(to)
        facing = (to @ [nx, nz])/dist
        if facing < .2:
            continue
        us = np.arange(.5, seg-.5+1e-6, STEP)
        vs = np.arange(1., max(1.8, .75*h)+1e-6, STEP)
        if not len(us) or not len(vs):
            continue
        U, V = np.meshgrid(us, vs)
        pts = np.stack([x0+(x1-x0)/seg*U.ravel(), ys+V.ravel(), z0+(z1-z0)/seg*U.ravel()], 1)
        px, depth = pf.street_project(cam, v['yaw'], v['pitch'], v['hfov'], pts, size)
        ok = (depth > 1) & (px[:, 0] > 2) & (px[:, 0] < size[0]-3) & (px[:, 1] > 2) & (px[:, 1] < size[1]-3)
        total = len(pts)
        if ok.sum() < 30:
            continue
        ok[ok] = ~hidden(cam, pts[ok], W, rows)
        if ok.sum() < 30:
            continue
        ij = np.unique(np.floor(px[ok]*scale).astype(int), axis=0)
        ij = ij[(ij[:, 0] < img.shape[1]) & (ij[:, 1] < img.shape[0])]
        rgb = img[ij[:, 1], ij[:, 0], ::-1].astype(float)
        mx, mn = rgb.max(1), rgb.min(1)
        lum = rgb @ [.299, .587, .114]
        sat = (mx-mn)/np.maximum(mx, 1)
        green = (rgb[:, 1] >= rgb[:, 0]) & (rgb[:, 1] > rgb[:, 2]*1.08) & (sat > .18) & (lum < 170)
        burnt = mn > 250
        ref = np.percentile(lum[~green], 75) if (~green).sum() > 20 else 255
        dark = lum < max(38, .5*ref)
        keep = ~(green | burnt | dark)
        rec = dict(wall=int(k), idx=int(idx), n=[round(nx, 3), round(nz, 3)], seg=round(seg, 1), h=round(h, 1), dist=round(dist, 1), facing=round(facing, 2),
                   seen=round(ok.sum()/total, 2), px=int(len(ij)), plain=int(keep.sum()), green=round(green.mean(), 2), dark=round(dark.mean(), 2),
                   sun=None if s is None or s[1] < .05 else round(float(nx*s[0]+nz*s[2])/np.hypot(s[0], s[2]), 2), sunUp=None if s is None else round(float(s[1]), 2))
        if (~green).sum() >= 150:
            top = rgb[~green][np.argsort(lum[~green])[-max(8, int(.04*(~green).sum())):]]
            rec['hi'] = [round(float(x), 1) for x in lab(np.median(top, 0)[None])[0]]
        if keep.sum() >= 150:
            rec['modes'] = [dict(lab=[round(float(x), 1) for x in m[0]], share=round(float(m[1]), 2), spread=round(m[2], 1)) for m in modes(rgb[keep])]
        out.append(rec)
        if debug is not None:
            debug[ij[keep, 1], ij[keep, 0]] = (0, 255, 255)
            debug[ij[~keep, 1], ij[~keep, 0]] = (255, 0, 255)
    return out


def sky(img):
    """How blue the sky is: median of the top rows that look like sky (b-r)/(sum)."""
    top = img[:img.shape[0]//5].reshape(-1, 3).astype(float)
    b, g, r = top[:, 0], top[:, 1], top[:, 2]
    bright = (b+g+r > 330) & (b >= g-4) & (g >= r-4)
    if bright.sum() < 500:
        return None
    return [round(float(np.median((b-r)[bright]/(b+g+r)[bright]*3)), 3), round(float(bright.mean()), 2), round(float(np.median((b+g+r)[bright]/3)), 0)]


def main():
    a = argparse.ArgumentParser()
    a.add_argument('rec'); a.add_argument('manifest'); a.add_argument('pictures', type=Path); a.add_argument('out')
    a.add_argument('--game', action='store_true'); a.add_argument('--keys'); a.add_argument('--debug', type=Path)
    o = a.parse_args()
    rec = json.load(open(o.rec))
    W = load_walls(rec)
    byhouse = {}
    for k, r in enumerate(W):
        byhouse.setdefault(house(int(r[0])), []).append(k)
    M = json.load(open(o.manifest))['views']
    files = {p.stem: p for p in o.pictures.rglob('*.jpg' if o.game else '*.webp')}
    keys = o.keys.split(',') if o.keys else list(M)
    out = {}
    for n, key in enumerate(keys):
        v = M[key]
        if key not in files:
            continue
        img = cv2.imread(str(files[key]))
        if img is None:
            continue
        dbg = img.copy() if o.debug else None
        walls = measure(img, v, W, byhouse, img.shape[1]/v['size'][0], dbg)
        low = img[img.shape[0]*2//3:].reshape(-1, 3)[::7, ::-1].astype(float)
        out[key] = dict(id=v['id'], walls=walls, sky=None if o.game else sky(img), low=[round(float(x), 1) for x in lab(np.median(low, 0)[None])[0]],
                        all=[round(float(x), 1) for x in lab(np.median(img.reshape(-1, 3)[::11, ::-1].astype(float), 0)[None])[0]])
        if o.debug:
            o.debug.mkdir(parents=True, exist_ok=True)
            cv2.imwrite(str(o.debug/f'{key}.jpg'), cv2.resize(np.hstack([img, dbg]), None, fx=.5, fy=.5), [cv2.IMWRITE_JPEG_QUALITY, 80])
        if n % 200 == 0:
            print(n, len(keys), flush=True)
    json.dump(out, open(o.out, 'w'))
    print('views', len(out), 'walls', sum(len(x['walls']) for x in out.values()))


if __name__ == '__main__':
    main()
