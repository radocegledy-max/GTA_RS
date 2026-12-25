"""City-wide photographic elevations from the posed survey pictures.

    python scripts/photo_facades.py plan POSES WORK [--rec 14,15] [--box x0,x1,z0,z1]
    python scripts/photo_facades.py bake POSES WORK IMAGES [--lift 1.9]
    python scripts/photo_facades.py pack WORK [WORK ...]
    python scripts/photo_facades.py town SOURCE OUTPUT   (survey ZIPs, resumable)

POSES holds the panoramicPoses CSV tables. IMAGES holds the originals, either
equirectangular panoramas (TIMESTAMP.jpg) or the undistorted 90 degree views
(camera_0/TIMESTAMP_0.jpg etc., names are unique without the directory).

Every wall gets the measured laser plane. Vehicles, hedges and trees between
the camera and the wall are found in the laser points, and those pixels are
taken from another position. A wall without enough clean pixels is left out,
so the game retains its drawn elevation there. Nothing is generated.
"""
import argparse
import functools
import gzip
import hashlib
import io
import json
import struct
import sys
import tempfile
from collections import defaultdict
from multiprocessing import Pool
from pathlib import Path
from zipfile import BadZipFile, ZipFile

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d, maximum_filter, median_filter

from bake_lidar_facades import EXCLUDED_PANORAMAS
from photo_wall import camera

ROOT = Path(__file__).resolve().parents[1]
GRID = .25           # metres, occlusion raster
# Panorama axes to the six undistorted views (constant for the scanner, taken
# from the registered images.txt of the 19 June recording, spread 0.0001 deg).
VIEWS = {
    '0_0': [[.7071, .4082, .5774], [0, .8165, -.5774], [-.7071, .4082, .5774]],
    '0_1': [[.7071, .4082, .5774], [-.7071, .4082, .5774], [0, -.8165, .5774]],
    '0_2': [[.7071, -.4082, -.5774], [0, .8165, -.5774], [.7071, .4082, .5774]],
    '1_0': [[-.7068, .4096, -.5768], [.0038, .8175, .5759], [.7074, .4048, -.5794]],
    '1_1': [[-.7068, .4096, -.5768], [.7074, .4048, -.5794], [-.0038, -.8175, -.5759]],
    '1_2': [[-.7074, -.4048, .5794], [.0038, .8175, .5759], [-.7068, .4096, -.5768]],
}
VIEWS = {k: np.array(v) for k, v in VIEWS.items()}


def load_walls():
    """Outside walls exactly as the game draws them (scripts/drawn-walls.json.gz).

    The name holds the building and the first corner in decimetres, the same
    text as in src/engine/photoWalls.js. A wall that moves loses its picture.
    """
    out = []
    for i, x0, z0, x1, z1, y0, y1 in json.loads(gzip.decompress((ROOT/'scripts/drawn-walls.json.gz').read_bytes())):
        seg = float(np.hypot(x1-x0, z1-z0))
        tx, tz = (x1-x0)/seg, (z1-z0)/seg
        out.append(dict(key=f'{i}_{np.floor(x0*10+.5):.0f}_{np.floor(z0*10+.5):.0f}', x0=x0, z0=z0, x1=x1, z1=z1,
                        tx=tx, tz=tz, nx=-tz, nz=tx, seg=seg, y0=y0, h=y1-y0))
    return out


def sun(name):
    """Direction to the sun (east, up, south) for a picture named by its UTC time."""
    t = float(name[:-4])
    day = t/86400-10957.5
    g = np.radians(357.529+.98560028*day)
    lon = np.radians(280.459+.98564736*day+1.915*np.sin(g)+.02*np.sin(2*g))
    e = np.radians(23.439)
    dec = np.arcsin(np.sin(e)*np.sin(lon))
    hour = np.radians((280.46062+360.98564737*day+20.02) % 360)-np.arctan2(np.cos(e)*np.sin(lon), np.cos(lon))
    lat = np.radians(48.383)
    return np.array([-np.cos(dec)*np.sin(hour),
                     np.sin(lat)*np.sin(dec)+np.cos(lat)*np.cos(dec)*np.cos(hour),
                     -(np.cos(lat)*np.sin(dec)-np.sin(lat)*np.cos(dec)*np.cos(hour))])


def glare(w, eye, u, v, dist, name):
    """Weight that avoids rays towards the sun and its flare."""
    s = sun(name)
    if s[1] < .03:
        return 1.
    n = np.sqrt((u-eye[0])**2+(v-eye[2])**2+dist**2)
    c = ((u-eye[0])*(w['tx']*s[0]+w['tz']*s[2])+(v-eye[2])*s[1]-dist*(w['nx']*s[0]+w['nz']*s[2]))/n
    return np.interp(c, [.8, .9], [1, 0])


@functools.lru_cache(maxsize=30)
def tile(x, z):
    p = ROOT/f'public/scan-tiles/t_{x}_{z}.srf.gz'
    if not p.exists():
        return np.empty((0, 3), 'f')
    buf = gzip.decompress(p.read_bytes())
    _, n, *box = struct.unpack_from('<4sI7f', buf)
    d = np.frombuffer(buf, '<u2', 3*n, 36).reshape(3, n)
    return np.stack([lo + np.cumsum(q, dtype=np.uint16).astype('f')*(s/65535)
                     for q, lo, s in zip(d, box[:3], box[3:6])], 1)


def points(w, eyes):
    """Laser points as (along, out, above base) of the wall, up to the eyes."""
    ends = np.array([[w['x0'], w['z0']], [w['x1'], w['z1']]])
    ends = np.r_[ends, ends - 1.5*np.array([w['nx'], w['nz']]),
                 [[w['x0']+a*w['tx']+b*w['nx'], w['z0']+a*w['tz']+b*w['nz']] for a, b, *_ in eyes]]
    (x0, z0), (x1, z1) = ends.min(0)-1, ends.max(0)+1
    rows = []
    for i in range(int(x0//80), int(x1//80)+1):
        for j in range(int(z0//80), int(z1//80)+1):
            p = tile(i, j)
            p = p[(p[:, 0] > x0) & (p[:, 0] < x1) & (p[:, 2] > z0) & (p[:, 2] < z1)]
            a, b = p[:, 0]-w['x0'], p[:, 2]-w['z0']
            rows.append(np.c_[a*w['tx']+b*w['tz'], a*w['nx']+b*w['nz'], p[:, 1]-w['y0']])
    return np.concatenate(rows)


def plane(w, p):
    """Dominant vertical plane near the mapped wall, with its measured top."""
    u, d, y = p.T
    body = (u > 0) & (u < w['seg']) & (y > .75) & (y < w['h']+.5)
    hist, edges = np.histogram(d[body], bins=60, range=(-1.5, 1.5))
    if hist.sum() < 60:
        return None
    k, m = 0., edges[np.argmax(gaussian_filter1d(hist.astype(float), 2))]+.025
    for limit in (.6, .35, .23):
        ok = body & (abs(d-(k*u+m)) < limit)
        if ok.sum() < 40:
            return None
        if np.ptp(u[ok]) > 1.5:
            k, m = np.polyfit(u[ok], d[ok], 1)
    ok = (u > 0) & (u < w['seg']) & (y > .6) & (abs(d-(k*u+m)) < .32)
    if abs(k) > .12 or ok.sum() < 6*w['seg']:
        return None
    # Measured ends of the wall. The register outline is up to a metre off.
    near = u[(abs(d-(k*u+m)) < .25) & (y > .6) & (y < w['h']) & (u > -1) & (u < w['seg']+1)]
    if len(near) < 40:
        return None
    bins = np.histogram(near, np.arange(-1, w['seg']+1.05, .1))[0]
    dense = np.flatnonzero(bins > min(2, .25*np.median(bins[bins > 0])))
    a, b = -1+.1*dense[0], -.9+.1*dense[-1]
    limit = min(1., .12*w['seg'])
    a, b = a if 0 < a < limit else 0., b if 0 < w['seg']-b < limit else w['seg']
    return float(k), float(m), float(np.percentile(y[ok], 99)), float(a), float(b)


def gutter(w, pl, p):
    """Height of the measured eaves line in front of the wall, if there is one."""
    u, d, y = p.T
    d = d-(pl[0]*u+pl[1])
    n = max(4, int(w['seg']/.4))
    ok = (u > 0) & (u < w['seg']) & (y > max(2, .7*w['h'])) & (y < w['h']+2) & (d > .18) & (d < 1.1)
    grid = np.zeros((int(w['h']*10)+21, n), bool)
    grid[(y[ok]*10).astype(int), np.minimum((u[ok]/w['seg']*n).astype(int), n-1)] = True
    rows = np.flatnonzero(grid.mean(1) > .6)
    return rows[0]/10-.22 if len(rows) else None


def read_poses(folder):
    """name -> (centre, rotation, recording). Heights are relative to each table."""
    poses = {}
    for r, f in enumerate(sorted(Path(folder).rglob('*.csv'))):
        for line in f.read_text(encoding='utf-8-sig').splitlines():
            row = line.replace(',', ' ').split()
            if len(row) < 9 or line.startswith('#') or not row[2].startswith('-3'):
                continue
            name = Path(row[1]).name
            if name not in EXCLUDED_PANORAMAS and name not in poses:
                poses[name] = (*camera(row), r)
    return poses


def datum(poses):
    """Camera heights minus the laser ground below, one median per recording."""
    by = defaultdict(list)
    for name, (c, _, r) in poses.items():
        by[r].append(c)
    out = {}
    for r, cs in by.items():
        v = []
        for c in cs[::max(1, len(cs)//60)]:
            p = tile(int(c[0]//80), int(c[2]//80))
            p = p[(abs(p[:, 0]-c[0]) < 1.2) & (abs(p[:, 2]-c[2]) < 1.2)]
            if len(p) > 30:
                v.append(c[1]-np.percentile(p[:, 1], 20))
        out[r] = float(np.median(v)) if len(v) > 5 else None
    return out


def occlusion(w, pl, p, eye):
    """True where a laser return stands between the eye and the wall raster."""
    nu, nv = max(2, round(w['seg']/GRID)), max(2, round(w['h']/GRID))
    k, m = pl[:2]
    u, d, y = p.T
    # A post nearer the camera than a wall is still a blocker.
    d = d-(k*u+m)
    dist = eye[1]-(k*eye[0]+m)
    # Balconies, canopies and gutters are parts of the elevation itself.
    front = (d > .4) & (d < dist-.8) & ((y < 2.4) | (d > 1.5)) & (y > .25)
    u, d, y = u[front], d[front], y[front]
    f = dist/(dist-d)
    a, b = eye[0]+(u-eye[0])*f, eye[2]+(y-eye[2])*f
    i, j = np.floor(a/w['seg']*nu).astype(int), np.floor(b/w['h']*nv).astype(int)
    mask = np.zeros((nv, nu), bool)
    # One return stands for a patch of its neighbourhood, magnified on the
    # wall. Overhead returns are foliage with gaps the laser passed through.
    size = np.where(y > 2, .22, .13)*f
    ok = (i > -9) & (i < nu+9) & (j > -9) & (j < nv+9) & (f < 25)
    step = np.minimum(np.ceil(size/GRID).astype(int), 9)
    for r in np.unique(step[ok]):
        part = np.zeros((nv+2*r, nu+2*r), bool)
        q = ok & (step == r) & (i >= -r) & (i < nu+r) & (j >= -r) & (j < nv+r)
        part[j[q]+r, i[q]+r] = True
        mask |= maximum_filter(part, 2*r-1)[r:r+nv, r:r+nu]
    return mask


def study(job):
    """Best camera positions of one wall. eye = (along, out, height over base)."""
    w, cams = job
    p = points(w, [e for _, e in cams])
    pl = plane(w, p)
    if pl is None:
        return None
    k, m, top = pl[:3]
    nu, nv = max(2, round(w['seg']/GRID)), max(2, round(w['h']/GRID))
    U, V = np.meshgrid((np.arange(nu)+.5)*w['seg']/nu, (np.arange(nv)+.5)*w['h']/nv)
    views, last = [], []
    order = sorted(cams, key=lambda c: abs(c[1][1]-9)+.8*abs(np.clip(c[1][0], 0, w['seg'])-c[1][0]))
    for name, eye in order:
        dist = eye[1]-(k*eye[0]+m)
        if not 2.5 < dist < 28 or any(np.hypot(eye[0]-a, eye[1]-b) < 1.3 for a, b in last):
            continue
        last.append(eye[:2])
        ray = np.sqrt((U-eye[0])**2+(V-eye[2])**2+dist**2)
        cos = dist/ray
        # Pixels per metre fall with distance and obliquity.
        q = np.where(cos > .45, cos**1.5/np.maximum(ray, 6), 0)*glare(w, eye, U, V, dist, name)
        q = q*~occlusion(w, pl, p, eye)
        if (q > 0).mean() > .04:
            views.append((name, eye, q.astype('f')))
        if len(last) >= 14:
            break
    # Greedy set. A second look at each part lets the median reject people.
    chosen, best = [], np.zeros_like(U)
    while views and len(chosen) < 4:
        gain = [np.maximum(q-best, 0).sum()/q.size for _, _, q in views]
        i = int(np.argmax(gain))
        if gain[i] < .0025:
            break
        name, eye, q = views.pop(i)
        chosen.append((name, eye))
        best = np.maximum(best, q)
    # Balconies, canopies and bay windows stay modelled, a picture is flat.
    u, d, y = p.T
    out = d-(k*u+m)
    out = (out > .5) & (out < 2) & (y > 2.6) & (y < w['h']-.6) & (u > .3) & (u < w['seg']-.3)
    grid = np.zeros_like(U)
    grid[(y[out]/w['h']*nv).astype(int), (u[out]/w['seg']*nu).astype(int)] = 1
    # A wall whose laser returns lie behind it is an opening or a porch.
    half = np.zeros((nv//2+1, nu//2+1), int)
    deep = half.copy()
    for kind, sel in ((half, abs(d-(k*u+m)) < .35), (deep, (d-(k*u+m) < -.8) & (d > -1.5))):
        sel &= (y > .3) & (y < w['h']) & (u > 0) & (u < w['seg'])
        np.add.at(kind, ((y[sel]/w['h']*nv/2).astype(int), (u[sel]/w['seg']*nu/2).astype(int)), 1)
    solid = float((half[:max(1, nv//2), :max(1, nu//2)] > 0).mean())
    share = float((best > 0)[V < max(1.5, top)].mean())
    return dict(key=w['key'], plane=pl, eave=gutter(w, pl, p), views=chosen, share=share, full=float((best > 0).mean()), relief=float(grid.mean()), solid=solid)


def candidates(walls, poses, lift, ground):
    names = [n for n in poses if ground.get(poses[n][2]) is not None]
    C = np.array([poses[n][0] for n in names])
    C[:, 1] += lift-np.array([ground[poses[n][2]] for n in names])
    cell = defaultdict(list)
    for i, c in enumerate(C):
        cell[int(c[0]//30), int(c[2]//30)].append(i)
    for w in walls:
        if w['seg'] < 2.2 or w['h'] < 2.2:
            continue
        mx, mz = (w['x0']+w['x1'])/2, (w['z0']+w['z1'])/2
        r = int((w['seg']/2+28)//30)+1
        idx = [i for a in range(int(mx//30)-r, int(mx//30)+r+1)
               for b in range(int(mz//30)-r, int(mz//30)+r+1) for i in cell.get((a, b), ())]
        if not idx:
            continue
        d = C[idx]-[w['x0'], w['y0'], w['z0']]
        u, n = d[:, 0]*w['tx']+d[:, 2]*w['tz'], d[:, 0]*w['nx']+d[:, 2]*w['nz']
        ok = (n > 2.5) & (n < 28) & (u > -.7*n) & (u < w['seg']+.7*n)
        if ok.any():
            yield w, [(names[idx[i]], (float(u[i]), float(n[i]), float(d[i, 1]))) for i in np.flatnonzero(ok)]


def crop_of(R, w, pl, eye, u, v, off=0):
    """Which of the six undistorted views contain wall points (u, v)."""
    k, m = pl[:2]
    a = u-eye[0]
    n = k*u+m+off-eye[1]
    vec = np.stack([a*w['tx']+n*w['nx'], v-eye[2], a*w['tz']+n*w['nz']], -1) @ np.linalg.inv(R).T
    out = {}
    for name, M in VIEWS.items():
        c = vec @ M.T
        with np.errstate(divide='ignore', invalid='ignore'):
            i, j = 512+512*c[..., 0]/c[..., 2], 512+512*c[..., 1]/c[..., 2]
        out[name] = i, j, (c[..., 2] > 0) & (i > -.6) & (i < 1023.6) & (j > -.6) & (j < 1023.6)
    return vec, out


def sample(images, name, R, w, pl, eye, u, v, off=0):
    """Colours and validity at wall points from a panorama or its six views."""
    vec, crops = crop_of(R, w, pl, eye, u, v, off)
    rgb, ok = np.zeros((*u.shape, 3), 'f'), np.zeros(u.shape, bool)
    pano = images(name)
    if pano is not None:
        H, W = pano.shape[:2]
        i = (.5+np.arctan2(vec[..., 0], vec[..., 2])/(2*np.pi))*W
        j = (.5+np.arctan2(vec[..., 1], np.hypot(vec[..., 0], vec[..., 2]))/np.pi)*H
        # Mipmapping by hand: a far wall would otherwise alias.
        return cv2.remap(pano, i.astype('f'), j.astype('f'), cv2.INTER_LINEAR,
                         borderMode=cv2.BORDER_WRAP).astype('f'), np.ones(u.shape, bool)
    for view, (i, j, inside) in crops.items():
        inside = inside & ~ok
        if inside.mean() < .001:
            continue
        img = images(f'{name[:-4]}_{view}')
        if img is None:
            continue
        # The export blanks the sky and the operator. Grow that mask a little.
        blank = cv2.dilate(np.uint8(img.max(2) < 9), np.ones((5, 5), 'u1'))
        blank = cv2.morphologyEx(blank, cv2.MORPH_OPEN, np.ones((9, 9), 'u1'))
        i, j = i.astype('f'), j.astype('f')
        part = cv2.remap(img, i, j, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        good = inside & (cv2.remap(blank, i, j, cv2.INTER_NEAREST, borderMode=cv2.BORDER_REPLICATE) == 0)
        rgb[good] = part[good]
        ok |= good
    return rgb, ok


def reference(images, name, R, w, pl, eye, rgb, q):
    """What one position saw beside the wall: the pavement at its foot and the sun."""
    s = sun(name)
    note = dict(name=name, up=round(float(s[1]), 3), facing=round(float(w['nx']*s[0]+w['nz']*s[2]), 3),
                dist=round(float(eye[1]-(pl[0]*eye[0]+pl[1])), 1), seen=round(float((q > 0).mean()), 3))
    if (q > 0).any():
        note['wall'] = np.median(rgb[q > 0], 0).round(1).tolist()
    u, o = np.meshgrid(np.arange(.1, w['seg'], .2), np.arange(.8, min(3.2, note['dist']-.8), .2))
    if u.size:
        ground, ok = sample(images, name, R, w, pl, eye, u, np.zeros_like(u), o)
        if ok.sum() > 20:
            g = ground[ok]
            lum = g.mean(1)
            note['ground'] = np.median(g, 0).round(1).tolist()
            note['groundLum'] = np.percentile(lum, [10, 25, 50, 75, 90]).round(1).tolist()
            # Pavement and asphalt are grey, grass and cars are not.
            grey = g[np.ptp(g, 1) < .12*np.maximum(g.max(1), 1)+6]
            note['grey'] = [round(len(grey)/len(g), 3)]+(np.median(grey, 0).round(1).tolist() if len(grey) > 20 else [])
    return note


def bake(w, rec, poses, lift, ground, images, ppm=64, raw=False):
    """Composite of one wall: BGR picture (0..h over base) and the valid share."""
    pl = rec['plane']
    scale = min(ppm, 2032/max(w['seg'], w['h']))
    W, H = max(8, round(w['seg']*scale)), max(8, round(w['h']*scale))
    u, v = np.meshgrid((np.arange(W)+.5)/scale, w['h']-(np.arange(H)+.5)/scale)
    # Measured ends and eaves meet the ends and eaves of the model.
    u = pl[3]+u*(pl[4]-pl[3])/w['seg']
    eave = rec['eave'] if rec['eave'] else pl[2]
    if .64 < eave/w['h'] < 1:
        v = v*eave/w['h']
    p = points(w, [e for _, e in rec['views']])
    layers, notes = [], []
    for name, _ in rec['views']:
        c, R, r = poses[name]
        d = c-[w['x0'], 0, w['z0']]
        eye = (d[0]*w['tx']+d[2]*w['tz'], d[0]*w['nx']+d[2]*w['nz'], c[1]-ground[r]+lift-w['y0'])
        rgb, ok = sample(images, name, R, w, pl, eye, u, v)
        if not ok.any():
            continue
        occ = cv2.GaussianBlur(occlusion(w, pl, p, eye)[::-1].astype('f'), (0, 0), .8)
        ok &= cv2.resize(occ, (W, H), interpolation=cv2.INTER_LINEAR) < .35
        dist = eye[1]-(pl[0]*eye[0]+pl[1])
        ray = np.sqrt((u-eye[0])**2+(v-eye[2])**2+dist**2)
        q = np.where(ok, (dist/ray)**2/np.maximum(ray, 5), 0)*glare(w, eye, u, v, dist, name)
        layers.append((rgb, q))
        if raw:
            notes.append(reference(images, name, R, w, pl, eye, rgb, q))
    if not layers:
        return (None, 0, None) if raw else (None, 0)
    rgb = np.stack([a for a, _ in layers])
    q = np.stack([b for _, b in layers])
    # Match exposure between positions on the pixels they share.
    ref = int(q.sum((1, 2)).argmax())
    for i in range(len(rgb)):
        both = (q[i] > 0) & (q[ref] > 0)
        if i != ref and both.sum() > 400:
            g = np.median(rgb[ref][both]+4, 0)/np.median(rgb[i][both]+4, 0)
            rgb[i] *= np.clip(g, .6, 1.7)
    if len(rgb) > 2:
        # Colours far from the majority are passers-by the laser did not hold.
        lum = rgb.mean(-1)
        med = np.ma.median(np.ma.array(lum, mask=q <= 0), 0).filled(0)
        votes = (q > 0).sum(0)
        q = np.where((votes > 2) & (abs(lum-med) > 55), q*.02, q)
    # One dominant position per region keeps lettering sharp, with soft seams.
    smooth = np.stack([cv2.GaussianBlur(a.astype('f'), (0, 0), .25*scale) for a in q])
    weight = np.where(q > 0, (smooth/np.maximum(smooth.max(0), 1e-9))**10+1e-6, 0)
    total = weight.sum(0)
    valid_px = total > 0
    img = (rgb*weight[..., None]).sum(0)/np.maximum(total, 1e-9)[..., None]
    # Sky and greenery past the ends and the eaves, reached from the border.
    b, g, r = np.moveaxis(img, -1, 0)
    beyond = valid_px & (((b > 1.3*r) & (b > 1.1*g) & (b > 95)) | ((g > 1.12*r) & (g > 1.2*b)))
    beyond = cv2.morphologyEx(np.uint8(beyond), cv2.MORPH_CLOSE, np.ones((7, 7), 'u1'))
    _, tags, stats, _ = cv2.connectedComponentsWithStats(beyond)
    rim = np.zeros((H, W), bool)
    # A coloured wall touches every border over its whole length.
    for t in range(1, len(stats)):
        x, y, bw, bh, area = stats[t]
        thin = (bw < 1.3*scale and (x < 3 or x+bw > W-3)) or (bh < .9*scale and y < 3)
        if thin and area > 30:
            rim |= tags == t
    total = np.where(cv2.dilate(np.uint8(rim), np.ones((9, 9), 'u1')) > 0, 0, total)
    # Slivers between obstacles would only read as noise.
    size = max(3, round(.35*scale)) | 1
    valid = np.pad(np.uint8(total > 0), size, mode='edge')
    valid = cv2.morphologyEx(valid, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (size, size)))
    valid = valid[size:-size, size:-size] > 0
    share = valid.mean()
    if share < .2:
        return (None, float(share), None) if raw else (None, float(share))
    if raw:
        # Untouched colours for measuring paint against the references.
        lum = img[valid].mean(1)
        note = dict(views=notes, ref=ref, share=round(float(share), 3), mid=np.median(img[valid], 0).round(1).tolist(),
                    lum=np.percentile(lum, [5, 25, 50, 65, 85, 98]).round(1).tolist())
        return np.dstack([np.clip(img, 0, 255), np.where(valid, 255, 0)]).astype('u1'), float(share), note
    # The shaded side of a street was exposed for the sunny one and lit by the
    # sky. Remove the blue cast of a grey wall, a coloured one keeps its hue.
    mid = np.median(img[valid], 0)
    if mid[0] > mid[2]:
        grey = np.clip(1.6-4*(mid.max()-mid.min())/max(mid.max(), 1), .25, 1)
        img = img*(mid.mean()/np.maximum(mid, 1))**grey
    level = np.percentile(img[valid].mean(1), 65)
    img = np.clip(img*np.clip(160/max(level, 1), .75, 1.9), 0, 255)
    return np.dstack([img, np.where(valid, 255, 0)]).astype('u1'), float(share)


def paint_of(img, valid):
    """The render: brighter than glass and joints, darker than highlights."""
    near = img[valid]
    lum = near.mean(1)
    return np.median(near[(lum >= np.percentile(lum, 40)) & (lum <= np.percentile(lum, 85))], 0)


def windows(img, valid, scale):
    """Whole windows in view as pixel boxes x0, y0, x1, y1, with their surround."""
    H, W = valid.shape
    lab = cv2.cvtColor(img.astype('u1'), cv2.COLOR_BGR2LAB).astype('f')
    # Paint of the neighbourhood, elevations may have several colours.
    base = cv2.cvtColor(np.uint8(paint_of(img, valid))[None, None], cv2.COLOR_BGR2LAB)[0, 0].astype('f')
    d = lab-base
    far = np.hypot(np.hypot(d[..., 0]*.7, d[..., 1]*1.6), d[..., 2]*1.6)
    mask, plain = valid & (far > 26), far < 34
    k = max(3, round(.12*scale)) | 1
    mask = cv2.morphologyEx(np.uint8(mask), cv2.MORPH_CLOSE, np.ones((k, k), 'u1'))
    k = max(3, round(.3*scale)) | 1
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((k, k), 'u1'))
    out = []
    _, tags, stats, _ = cv2.connectedComponentsWithStats(mask)
    for t in range(1, len(stats)):
        x, y, w, h, area = stats[t]
        if not (.55 < w/scale < 3.2 and .55 < h/scale < 2.5 and area > .8*w*h):
            continue
        if x < 4 or y < 4 or x+w > W-4 or y+h > H-.45*scale:
            continue
        g = max(2, round(.05*scale))
        box = x-g, y-g, x+w+g, y+h+g
        around = np.s_[max(0, y-2*g):y+h+2*g, max(0, x-2*g):x+w+2*g]
        inner = lab[y:y+h, x:x+w, 0]
        # Plain wall all around, else it is a piece of a glazed band or balcony.
        ring = np.r_[plain[max(0, y-3*g):max(1, y-g), x:x+w].ravel(), plain[y+h+g:y+h+3*g, x:x+w].ravel()]
        side = np.r_[plain[y:y+h, max(0, x-3*g):max(1, x-g)].ravel(), plain[y:y+h, x+w+g:x+w+3*g].ravel()]
        if min(ring.mean(), side.mean()) < .85:
            continue
        # Burnt out reflections, wider than any frame, look wrong repeated.
        e = max(3, round(.2*scale))
        if cv2.erode(np.uint8(inner > 205), np.ones((e, e), 'u1')).mean() > .01:
            continue
        # Glass is dark and varied, a sign, a patch or a shadow is even.
        if valid[around].mean() > .985 and np.percentile(inner, 30) < base[0]-22 and inner.std() > 17:
            out.append(tuple(int(max(0, v)) for v in box))
    return out


def complete(img, valid, scale):
    """Hidden windows after the storeys and columns seen on the same wall."""
    seen = windows(img, valid, scale)
    img, valid = img.copy(), valid.copy()
    if len(seen) < 2:
        return img, valid, seen

    def lines(i, size):
        groups = []
        for b in sorted(seen, key=lambda b: b[i]+b[i+2]):
            c = (b[i]+b[i+2])/2
            if groups and c-np.mean(groups[-1]) < .35*size:
                groups[-1].append(c)
            else:
                groups.append([c])
        return [float(np.mean(g)) for g in groups]
    cols, rows = lines(0, scale*1.6), lines(1, scale*1.6)
    # Storeys repeat at an even height.
    if len(rows) > 1:
        gap = np.diff(rows)
        step = float(np.median(gap))
        if 2.4*scale < step < 3.8*scale and np.ptp(gap) < .25*scale:
            while rows[-1]+step+.9*scale < len(img):
                rows.append(rows[-1]+step)
    H, W = valid.shape
    done = [b for b in seen]
    for cy in rows:
        for cx in cols:
            if any(abs((b[0]+b[2])/2-cx) < .9*scale and abs((b[1]+b[3])/2-cy) < .9*scale for b in done):
                continue
            # The same column first, then the same storey.
            src = min(seen, key=lambda b: (abs((b[0]+b[2])/2-cx) > .5*scale, abs((b[1]+b[3])/2-cy)))
            w, h = src[2]-src[0], src[3]-src[1]
            x, y = round(cx-w/2), round(cy-h/2)
            if x < 0 or y < 0 or x+w > W or y+h > H or valid[y:y+h, x:x+w].mean() > .6:
                continue
            img[y:y+h, x:x+w] = img[src[1]:src[3], src[0]:src[2]]
            valid[y:y+h, x:x+w] = True
            done.append((x, y, x+w, y+h))
    return img, valid, seen


def no_surveyor(img, scale):
    """The rider with the scanner mirrors in the glass, in a bright vest."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    tone = (hsv[..., 0] > 25) & (hsv[..., 0] < 62)
    sure = tone & (hsv[..., 1] > 120) & (hsv[..., 2] > 110)
    if not sure.any():
        return img
    vest = np.uint8(tone & (hsv[..., 1] > 75) & (hsv[..., 2] > 60))
    k = max(3, round(.06*scale)) | 1
    vest = cv2.morphologyEx(vest, cv2.MORPH_CLOSE, np.ones((k, k), 'u1'))
    out = img.astype('f')
    _, tags, stats, _ = cv2.connectedComponentsWithStats(vest)
    for t in np.unique(tags[sure & (vest > 0)]):
        x, y, w, h, area = stats[t]
        m = round(.25*scale)
        box = np.s_[max(0, y-m):y+h+m, max(0, x-m):x+w+m]
        lum = hsv[..., 2][box]
        if not .004 < area/scale**2 < .6 or np.median(lum) > 130:
            continue
        # The whole figure in the colour of the dark glass around it.
        fig = np.zeros(lum.shape, 'f')
        part = tags[box] == t
        k = round(.12*scale) | 1
        fig[cv2.dilate(np.uint8(part), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))) > 0] = 1
        plain = (fig == 0) & (lum < 130)
        if plain.sum() < 20:
            continue
        glass = np.median(out[box][plain], 0)
        soft = cv2.GaussianBlur(fig, (0, 0), max(1, .02*scale))[..., None]
        # Frames in front of the glass stay.
        soft = soft*((lum < 200) | part)[..., None]
        out[box] = out[box]*(1-soft)+glass*soft
    return out.astype('u1')


def sky_of(img):
    """Blue sky beside a wall drawn a little too wide or too high."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    blue = (hsv[..., 0] > 96) & (hsv[..., 0] < 122) & (hsv[..., 1] > 70) & (hsv[..., 2] > 125)
    calm = cv2.blur(abs(cv2.Laplacian(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), cv2.CV_32F)), (9, 9)) < 9
    H, W = blue.shape
    out = np.zeros((H, W), bool)
    _, tags, stats, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(np.uint8(blue & calm), cv2.MORPH_CLOSE, np.ones((5, 5), 'u1')))
    for t in range(1, len(stats)):
        area = stats[t][4]
        if area < .004*H*W:
            continue
        m = tags == t
        sides = [m[:3].any(0).mean(), m[:, :3].any(1).mean()*.6, m[:, -3:].any(1).mean()*.6]
        # A bluish wall resembles the rest of its picture.
        if np.abs(np.median(img[m], 0)-np.median(img[~m], 0)).max() < 45 or np.median(hsv[..., 1][m]) < 85:
            continue
        # A blue house is blue in its middle as well.
        if max(sides) > .1 and m[H//3:2*H//3, W//3:2*W//3].mean() < .1:
            out |= m
    return cv2.dilate(np.uint8(out), np.ones((9, 9), 'u1')) > 0


def mount_of(img):
    """The black camera mount that hangs into steep views of tall houses."""
    h, w = img.shape[:2]
    dark = np.uint8(cv2.GaussianBlur(img.max(2), (9, 9), 0) < 62)
    dark = cv2.morphologyEx(dark, cv2.MORPH_OPEN, np.ones((max(5, w//14),)*2, 'u1'))
    _, tags, stats, _ = cv2.connectedComponentsWithStats(dark)
    out = np.zeros((h, w), 'u1')
    for t in range(1, len(stats)):
        m = tags == t
        if stats[t][4] > .006*h*w and stats[t][3] > .05*h and m[:3].any(0).mean() > .12:
            out |= np.uint8(m)
    return cv2.dilate(out, np.ones((max(9, w//18),)*2, 'u1')) > 0


def finish(rgba, w):
    """Complete a baked wall. Returns the picture, its paint and its windows."""
    scale = rgba.shape[1]/w['seg']
    # Fully seen pictures and those of the first run carry no mask.
    img = no_surveyor(rgba[..., :3].copy(), scale).astype('f')
    valid = rgba[..., 3] > 127 if rgba.shape[2] == 4 else np.ones(img.shape[:2], bool)
    valid &= ~sky_of(rgba[..., :3])
    if w['h'] > 15:
        valid &= ~mount_of(rgba[..., :3])
    H, W = valid.shape
    img, valid, seen = complete(img, valid, scale)
    if not valid.all():
        # Behind cars and shrubs only the plain render found around them.
        fill = np.zeros_like(img)
        _, tags, stats, _ = cv2.connectedComponentsWithStats(np.uint8(~valid))
        reach, skip = round(1.8*scale) | 1, round(.5*scale) | 1
        for t in range(1, len(stats)):
            x, y, bw, bh = stats[t][:4]
            box = np.s_[max(0, y-reach):y+bh+reach, max(0, x-reach):x+bw+reach]
            hole = np.uint8(tags[box] == t)
            ring = (cv2.dilate(hole, np.ones((reach, reach), 'u1')) > 0) & valid[box]
            clean = ring & (cv2.dilate(hole, np.ones((skip, skip), 'u1')) == 0)
            ring = clean if clean.sum() > 60 else ring
            near = img[box][ring] if ring.sum() > 20 else img[valid]
            # The render is brighter than most glass and joints beside it.
            lum = near.mean(1)
            near = near[(lum >= np.percentile(lum, 40)) & (lum <= np.percentile(lum, 85))]
            fill[box][hole > 0] = np.median(near, 0)
        # A hedge or a car hides the foot of the wall. Its paint above goes on.
        lum = np.where(valid, img.mean(2), np.nan)
        cols = np.flatnonzero(valid.mean(0) > .35)
        if len(cols):
            lo, hi = np.nanpercentile(lum[:, cols], [40, 85], axis=0)
            mid = np.where((lum[:, cols] >= lo) & (lum[:, cols] <= hi), 1., np.nan)[..., None]*img[:, cols]
            paint = median_filter(np.nanmedian(mid, 0), (round(1.2*scale) | 1, 1), mode='nearest')
            # Columns of plain wall lend their paint to those with windows. A
            # band of windows has none, there the surroundings decide.
            near = valid[:, cols] & (abs(img[:, cols]-paint[None]).max(2) < 28)
            plain = near.sum(0) > .7*valid[:, cols].sum(0)
            if plain.mean() > .3:
                x = np.arange(W)
                paint = np.stack([np.interp(x, cols[plain], paint[plain, c]) for c in range(3)], 1)
                foot = np.maximum.accumulate(valid[::-1], 0)[::-1] == 0
                fill = np.where(foot[..., None], paint[None], fill)
        soft = cv2.GaussianBlur(cv2.erode(valid.astype('f'), np.ones((5, 5))), (0, 0), 2)[..., None]
        img = np.where(valid[..., None], img*soft+cv2.dilate(fill, np.ones((21, 21)))*(1-soft), fill)
    paint = paint_of(img, valid)
    # Sky light on a grey side is not its paint, see bake().
    if paint[0] > paint[2]:
        grey = np.clip(1.6-4*np.ptp(paint)/max(paint.max(), 1), .25, 1)
        paint = paint*(paint.mean()/np.maximum(paint, 1))**grey
    return img.astype('u1'), paint, seen


def finish_job(job):
    key, file, w, hide = job
    cv2.setNumThreads(1)
    img = cv2.imread(str(file), cv2.IMREAD_UNCHANGED)
    if hide:
        # People and vehicles are nobody's façade: the wall goes on behind them.
        if img.shape[2] == 3:
            img = np.dstack([img, np.full(img.shape[:2], 255, 'u1')])
        H, W = img.shape[:2]
        for a, b, c, d in hide:
            img[round(b*H):round(d*H), round(a*W):round(c*W), 3] = 0
    return key, finish(img, w)


def approved(r, share):
    return share >= .65 and r['relief'] <= .12 and r['solid'] >= .75


def pack(works, size=2048, gap=4):
    """Approved walls of all work folders to atlases by neighbourhood."""
    walls = {w['key']: w for w in load_walls()}
    # Decisions after looking at every picture.
    review = json.loads((ROOT/'scripts/photo-walls-review.json').read_text())
    # Only walls that are whole and clean when seen in the game's own shape.
    only = set(review['only'])
    best = {}
    for work in works:
        plan = {r['key']: r for r in json.loads((work/'plan.json').read_text())}
        for key, share in json.loads((work/'result.json').read_text()).items():
            r = plan[key]
            if key not in walls or key in review['drop'] or r['solid'] < .75 and key not in review['keep']:
                continue
            if share > best.get(key, (0,))[0]:
                best[key] = share, next((work/'walls').glob(key+'.*')), key in only
    looks = defaultdict(list)
    ready = {}
    with Pool(4) as pool:
        done = dict(pool.imap_unordered(finish_job, ((k, b[1], walls[k], review['hide'].get(k)) for k, b in best.items()), 8))
    for key, (share, file, shown) in best.items():
        w = walls[key]
        img, paint, seen = done[key]
        scale = img.shape[1]/w['seg']
        # Shade turns white render blue or violet. That is light, not paint.
        blue, green, red = (float(v) for v in paint)
        if blue > red*1.02 or green < min(red, blue)*.985:
            if shown:
                ready[key] = img, scale
            continue
        look = dict(n=[round(w['nx'], 3), round(w['nz'], 3)], a=round(w['seg']*w['h']*share), c='#%02x%02x%02x' % tuple(int(v) for v in paint[::-1]), w=[])
        looks[key.split('_')[0]].append(look)
        if shown:
            ready[key] = img, scale

    def order(key):
        w = walls[key]
        i, j = int((w['x0']+4000)//100), int((w['z0']+4000)//100)
        return sum(((i >> b & 1) << 2*b) | ((j >> b & 1) << 2*b+1) for b in range(8)), key
    pages, out, shelf = [], {}, None
    pending = sorted(ready, key=order)
    for lo in range(0, len(pending), 40):
        # Shelves waste little when neighbours of similar height follow each other.
        for key in sorted(pending[lo:lo+40], key=lambda k: -walls[k]['h']):
            img, scale = ready[key]
            img = cv2.copyMakeBorder(img, gap, gap, gap, gap, cv2.BORDER_REPLICATE)
            h, w = img.shape[:2]
            if shelf and shelf[0]+w > size:
                shelf = [0, shelf[1]+shelf[2], 0]
            if not shelf or shelf[1]+h > size:
                pages.append(dict(img=np.zeros((size, size, 3), 'u1'), keys=[]))
                shelf = [0, 0, 0]
            x, y = shelf[:2]
            pages[-1]['img'][y:y+h, x:x+w] = img
            pages[-1]['keys'].append(key)
            out[key] = [len(pages)-1, x+gap, y+gap, x+w-gap, y+h-gap]
            shelf = [x+w, y, max(shelf[2], h)]
    folder = ROOT/'public/textures/photo-walls'
    folder.mkdir(parents=True, exist_ok=True)
    for f in folder.glob('*.webp'):
        f.unlink()
    meta, mark = [], hashlib.sha256()
    for page in pages:
        mark.update(page['img'])
    for n in range(0, len(pages), 64):
        far = np.zeros((size, size, 3), 'u1')
        for i, page in enumerate(pages[n:n+64]):
            far[i//8*256:i//8*256+256, i % 8*256:i % 8*256+256] = cv2.resize(page['img'], (256, 256), interpolation=cv2.INTER_AREA)
        cv2.imwrite(str(folder/f'far{n//64}.webp'), far, [cv2.IMWRITE_WEBP_QUALITY, 80])
    for i, page in enumerate(pages):
        cv2.imwrite(str(folder/f'p{i}.webp'), page['img'], [cv2.IMWRITE_WEBP_QUALITY, 78])
        q = [walls[k] for k in page['keys']]
        xs, zs = [v for w in q for v in (w['x0'], w['x1'])], [v for w in q for v in (w['z0'], w['z1'])]
        meta.append([round(v) for v in (min(xs), min(zs), max(xs), max(zs))])
    (ROOT/'public/data/rs-photo-walls.json').write_text(json.dumps(
        {'v': mark.hexdigest()[:8], 'size': size, 'pages': meta, 'walls': out, 'looks': looks}, separators=(',', ':')))
    print('walls', len(out), 'pages', len(pages), 'buildings', len(looks), 'windows', sum(len(k['w']) for v in looks.values() for k in v))


PART = 60


def raw_job(job):
    """One part again, as small untouched pictures with their references."""
    n, rows, files, out, lift, ground, poses = job
    walls = {w['key']: w for w in load_walls()}
    handles, lost = {}, []

    @functools.lru_cache(maxsize=14)
    def images(name):
        if name not in files:
            return None
        archive, member = files[name]
        for attempt in range(3):
            try:
                if archive not in handles:
                    handles[archive] = ZipFile(archive)
                return cv2.imdecode(np.frombuffer(handles[archive].read(member), np.uint8), cv2.IMREAD_REDUCED_COLOR_2)
            except (OSError, BadZipFile) as e:
                handles.pop(archive, None)
                if attempt == 2:
                    lost.append(f'{name}: {e}')
        return None
    result, buf = {}, io.BytesIO()
    with ZipFile(buf, 'w') as z:
        for rec in rows:
            if rec['key'] not in walls:
                continue
            img, share, note = bake(walls[rec['key']], rec, poses, lift, ground, images, ppm=16, raw=True)
            if img is not None:
                result[rec['key']] = note
                z.writestr(f"walls/{rec['key']}.png", cv2.imencode('.png', img)[1].tobytes())
        z.writestr('result.json', json.dumps(result))
        z.writestr('lost.json', json.dumps(lost))
    if len(lost) < max(5, .3*len(files)):
        tmp = out/f'.{n}.tmp'
        tmp.write_bytes(buf.getvalue())
        tmp.replace(out/f'{n}.zip')
    return n, len(result), lost


def town_job(job):
    """One part: 60 neighbouring walls to a ZIP of pictures and their record."""
    n, rows, files, out, lift, ground, poses = job
    walls = {w['key']: w for w in load_walls()}
    handles, lost = {}, []

    @functools.lru_cache(maxsize=14)
    def images(name):
        if name not in files:
            return None
        archive, member = files[name]
        for attempt in range(3):
            try:
                if archive not in handles:
                    handles[archive] = ZipFile(archive)
                raw = np.frombuffer(handles[archive].read(member), np.uint8)
                # Half size is still over 80 pixels per metre at ten metres.
                return cv2.imdecode(raw, cv2.IMREAD_REDUCED_COLOR_2)
            except (OSError, BadZipFile) as e:
                handles.pop(archive, None)
                if attempt == 2:
                    lost.append(f'{name}: {e}')
        return None
    result, buf = {}, io.BytesIO()
    with ZipFile(buf, 'w') as z:
        for rec in rows:
            img, share = bake(walls[rec['key']], rec, poses, lift, ground, images)
            result[rec['key']] = round(share, 3)
            if img is not None:
                z.writestr(f"walls/{rec['key']}.webp", cv2.imencode('.webp', img, [cv2.IMWRITE_WEBP_QUALITY, 88])[1].tobytes())
            else:
                result.pop(rec['key'])
        z.writestr('result.json', json.dumps(result))
        z.writestr('plan.json', json.dumps(rows))
        z.writestr('lost.json', json.dumps(lost))
    # A few damaged pictures only thin out the views. Without the Drive all fail.
    if len(lost) < max(5, .3*len(files)):
        tmp = out/f'.{n}.tmp'
        tmp.write_bytes(buf.getvalue())
        tmp.replace(out/f'{n}.zip')
    return n, len(result), lost


def town(source, out, lift=1.9, job=None):
    """All walls from the survey ZIPs. Reads only the selected panoramas."""
    out.mkdir(parents=True, exist_ok=True)
    files, tables = {}, Path(tempfile.mkdtemp())
    for f in sorted(source.glob('*.zip')):
        try:
            with ZipFile(f) as z:
                names = z.namelist()
                jpg = {n for n in names if n.lower().endswith('.jpg') and Path(n).parent.name.lower() in ('pano', 'panoramicimage')}
                for n in names:
                    if Path(n).name.lower() == 'panoramicposes.csv':
                        (tables/f'{f.stem}_{len(list(tables.iterdir())):03d}.csv').write_bytes(z.read(n))
        except (OSError, BadZipFile) as e:
            print('Preskakujem', f.name, e, flush=True)
            continue
        for n in jpg:
            files.setdefault(Path(n).name, (str(f), n))
        print(f.name, len(jpg), 'panorám', flush=True)
    poses = read_poses(tables)
    ground = datum(poses)
    poses = {k: v for k, v in poses.items() if k in files}
    print('Panorámy s polohou', len(poses), flush=True)
    if not poses:
        return
    # The first run (v45) planned only the clean walls. Its parts are kept.
    first, plan = out/'plan.json', out/'plan_more.json'
    rows = json.loads(first.read_text()) if first.exists() else []
    if not plan.exists():
        print('Plánujem steny, niekoľko minút', flush=True)
        old = {r['key'] for r in rows}
        jobs = sorted(candidates(load_walls(), poses, lift, ground), key=lambda j: (j[0]['x0']//80, j[0]['z0']//80))
        with Pool() as pool:
            more = [r for r in pool.imap(study, (j for j in jobs if j[0]['key'] not in old), 16)
                    if r and r['views'] and r['full'] > .2 and r['solid'] >= .75]
        # Hlavne namestie first, then outwards in cells of 100 m.
        at = {w['key']: w for w in load_walls()}
        more.sort(key=lambda r: (round(np.hypot(at[r['key']]['x0']+337, at[r['key']]['z0']+68)/120),
                                 round(np.arctan2(at[r['key']]['z0']+68, at[r['key']]['x0']+337), 1), r['key']))
        plan.write_text(json.dumps(more))
    more = json.loads(plan.read_text())
    parts = [(f'{kind}_{i//PART:03d}', q[i:i+PART]) for kind, q in (('part', rows), ('more', more)) for i in range(0, len(q), PART)]
    rows = rows+more
    print('Steny', len(rows), 'snímky', len({v[0] for r in rows for v in r['views']}), 'časti', len(parts), flush=True)
    todo = []
    for n, part in parts:
        if not (out/f'{n}.zip').exists():
            use = {v[0] for r in part for v in r['views']}
            todo.append((n, part, {k: files[k] for k in use if k in files}, out, lift, ground, {k: poses[k] for k in use if k in poses}))
    done = len(parts)-len(todo)
    print('Hotové časti', done, flush=True)
    with Pool(2) as pool:
        for n, count, lost in pool.imap_unordered(job or town_job, todo):
            done += 1
            print(f'{done}/{len(parts)} · {n}: {count} stien' + (f' · nečitateľné {len(lost)}' if lost else ''), flush=True)
    left = [n for n, _ in parts if not (out/f'{n}.zip').exists()]
    print('HOTOVO' if not left else f'Chýbajú časti {left}, spusti znova', flush=True)


def main():
    if len(sys.argv) > 1 and sys.argv[1] == 'pack':
        a = argparse.ArgumentParser()
        a.add_argument('works', nargs='+', type=Path)
        return pack(a.parse_args(sys.argv[2:]).works)
    if len(sys.argv) > 1 and sys.argv[1] == 'town':
        return town(Path(sys.argv[2]), Path(sys.argv[3]))
    if len(sys.argv) > 1 and sys.argv[1] == 'colours':
        # Reads the plan of the finished run, writes only small untouched pictures.
        plan, out = Path(sys.argv[3]), Path(sys.argv[4])
        out.mkdir(parents=True, exist_ok=True)
        for f in ('plan.json', 'plan_more.json'):
            if (plan/f).exists() and not (out/f).exists():
                (out/f).write_bytes((plan/f).read_bytes())
        return town(Path(sys.argv[2]), out, job=raw_job)
    a = argparse.ArgumentParser()
    a.add_argument('step', choices=['plan', 'bake'])
    a.add_argument('poses')
    a.add_argument('work', type=Path)
    a.add_argument('images', nargs='?', type=Path)
    a.add_argument('--rec')
    a.add_argument('--box')
    a.add_argument('--lift', type=float, default=1.9)
    o = a.parse_args()
    o.work.mkdir(parents=True, exist_ok=True)
    poses = read_poses(o.poses)
    if o.rec:
        keep = set(map(int, o.rec.split(',')))
        poses = {k: v for k, v in poses.items() if v[2] in keep}
    ground = datum(poses)
    if o.step == 'plan' and o.images:
        # Only positions whose pictures are at hand.
        have = {f.stem[:-2] if f.parent.name.startswith('camera_') else f.stem for f in o.images.rglob('*.jpg')}
        poses = {k: v for k, v in poses.items() if k[:-4] in have}
    walls = {w['key']: w for w in load_walls()}
    if o.step == 'plan':
        box = list(map(float, o.box.split(','))) if o.box else None
        some = [w for w in walls.values() if not box or
                box[0] < (w['x0']+w['x1'])/2 < box[1] and box[2] < (w['z0']+w['z1'])/2 < box[3]]
        jobs = list(candidates(some, poses, o.lift, ground))
        # Neighbouring walls share their tiles in the worker cache.
        jobs.sort(key=lambda j: (j[0]['x0']//80, j[0]['z0']//80))
        with Pool(4) as pool:
            rows = [r for r in pool.imap(study, jobs, 16) if r and r['views']]
        (o.work/'plan.json').write_text(json.dumps(rows))
        print('candidates', len(jobs), 'planned walls', len(rows),
              'clean', sum(r['share'] > .8 for r in rows), 'pictures', len({v[0] for r in rows for v in r['views']}))
        return
    files = {}
    for f in o.images.rglob('*.jpg'):
        files[f'{f.stem[:-2]}_{f.parent.name[-1]}_{f.stem[-1]}' if f.parent.name.startswith('camera_') else f.name] = f

    @functools.lru_cache(maxsize=60)
    def images(name):
        return cv2.imread(str(files[name])) if name in files else None
    out = o.work/'walls'
    out.mkdir(exist_ok=True)
    result = {}
    for rec in json.loads((o.work/'plan.json').read_text()):
        img, share = bake(walls[rec['key']], rec, poses, o.lift, ground, images)
        if img is not None:
            cv2.imwrite(str(out/(rec['key']+'.png')), img)
            result[rec['key']] = round(share, 3)
    (o.work/'result.json').write_text(json.dumps(result))
    print('baked', len(result), 'over 85 %', sum(v > .85 for v in result.values()))


if __name__ == '__main__':
    main()
