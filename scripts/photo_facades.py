"""City-wide photographic elevations from the posed survey pictures.

    python scripts/photo_facades.py plan POSES WORK [--rec 14,15] [--box x0,x1,z0,z1]
    python scripts/photo_facades.py bake POSES WORK IMAGES [--lift 1.9] [--tone true]
    python scripts/photo_facades.py pack WORK [WORK ...] [--tone true]
    python scripts/photo_facades.py town SOURCE OUTPUT   (survey ZIPs, resumable)
    python scripts/photo_facades.py colours SOURCE PLAN_DIR OUTPUT
    python scripts/photo_facades.py detail SOURCE LIST OUTPUT [--ppm 48] [--skip-bad]
    python scripts/photo_facades.py street SOURCE LIST OUTPUT [--first N] [--groups ab]

`street` (v66) turns the panoramas into ordinary pictures of whole buildings
from the street, with the exact camera of each, see street() below.

`detail` (v58) cuts the walls of LIST (scripts/detail-walls58.json) out of the
panoramas at a resolution that shows windows and doors, untouched, in small
resumable parts. See detail() below.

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
import time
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


def occlusion(w, pl, p, eye, skin=.4):
    """True where a laser return stands between the eye and the wall raster."""
    nu, nv = max(2, round(w['seg']/GRID)), max(2, round(w['h']/GRID))
    k, m = pl[:2]
    u, d, y = p.T
    # A post nearer the camera than a wall is still a blocker.
    d = d-(k*u+m)
    dist = eye[1]-(k*eye[0]+m)
    # Balconies, canopies and gutters are parts of the elevation itself.
    front = (d > skin) & (d < dist-.8) & ((y < 2.4) | (d > 1.5)) & (y > .25)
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


# v58, for evidence instead of a texture: farther and more oblique positions,
# a wall the laser did not measure stands where the game draws it.
LOOSE = dict(near=1.5, far=45, cos=.2, keep=3, tried=24, seen=.01, least=.0004, flat=True)


def study(job, near=2.5, far=28, cos=.45, keep=4, tried=14, seen=.04, least=.0025, flat=False):
    """Best camera positions of one wall. eye = (along, out, height over base)."""
    w, cams = job
    p = points(w, [e for _, e in cams])
    pl = plane(w, p)
    drawn = pl is None
    if drawn and not flat:
        return None
    if drawn:
        pl = 0., 0., float(w['h']), 0., float(w['seg'])
    # The outline of an unmeasured wall is up to a metre off its own returns.
    skin = 1.2 if drawn else .4
    k, m, top = pl[:3]
    nu, nv = max(2, round(w['seg']/GRID)), max(2, round(w['h']/GRID))
    U, V = np.meshgrid((np.arange(nu)+.5)*w['seg']/nu, (np.arange(nv)+.5)*w['h']/nv)
    views, last = [], []
    order = sorted(cams, key=lambda c: abs(c[1][1]-9)+.8*abs(np.clip(c[1][0], 0, w['seg'])-c[1][0]))
    for name, eye in order:
        dist = eye[1]-(k*eye[0]+m)
        if not near < dist < far or any(np.hypot(eye[0]-a, eye[1]-b) < 1.3 for a, b in last):
            continue
        last.append(eye[:2])
        ray = np.sqrt((U-eye[0])**2+(V-eye[2])**2+dist**2)
        # Pixels per metre fall with distance and obliquity.
        q = np.where(dist/ray > cos, (dist/ray)**1.5/np.maximum(ray, 6), 0)*glare(w, eye, U, V, dist, name)
        q = q*~occlusion(w, pl, p, eye, skin)
        if (q > 0).mean() > seen:
            views.append((name, eye, q.astype('f')))
        if len(last) >= tried:
            break
    # Greedy set. A second look at each part lets the median reject people.
    chosen, best = [], np.zeros_like(U)
    while views and len(chosen) < keep:
        gain = [np.maximum(q-best, 0).sum()/q.size for _, _, q in views]
        i = int(np.argmax(gain))
        if gain[i] < least:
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
    out = dict(key=w['key'], plane=pl, eave=gutter(w, pl, p), views=chosen, share=share, full=float((best > 0).mean()), relief=float(grid.mean()), solid=solid)
    if drawn:
        out['flat'] = 1
    return out


# Beyond the laser, for the buildings nobody drove past: whatever a panorama
# shows of them over the roofs and yards, at the few pixels it has.
FAR = dict(near=1.5, far=160, cos=.2, keep=3, tried=30, seen=.01, least=.00015, flat=True)


def study_loose(job):
    return study(job, **LOOSE)


def study_far(job):
    return study(job, **FAR)


def sightlines(w, cams, edges, keep=60):
    """The nearest positions with no building outline between them and the wall.

    edges = x0, z0, x1, z1, top of the outlines of all buildings. The line runs
    to the wall at four fifths of its height: a block of flats shows over the
    houses before it. The laser tells what stands before a wall only near the
    route.
    """
    cams = sorted(cams, key=lambda c: np.hypot(c[1][0]-w['seg']/2, c[1][1]))[:500]
    if not cams:
        return []
    eye = np.array([e for _, e in cams])
    c = np.c_[w['x0']+eye[:, 0]*w['tx']+eye[:, 1]*w['nx'], w['z0']+eye[:, 0]*w['tz']+eye[:, 1]*w['nz']]
    ends = np.r_[c, [[w['x0'], w['z0']], [w['x1'], w['z1']]]]
    lo, hi = ends.min(0)-1, ends.max(0)+1
    e = edges[(edges[:, [0, 2]].max(1) > lo[0]) & (edges[:, [0, 2]].min(1) < hi[0]) & (edges[:, [1, 3]].max(1) > lo[1]) & (edges[:, [1, 3]].min(1) < hi[1])]
    a, d, top = e[:, :2], e[:, 2:4]-e[:, :2], e[:, 4]-w['y0']
    free = np.zeros(len(c), int)
    for f in (.15, .5, .85):
        t = np.array([w['x0']+f*w['seg']*w['tx']+.4*w['nx'], w['z0']+f*w['seg']*w['tz']+.4*w['nz']])
        r = t-c                                                    # camera -> wall
        den = r[:, None, 0]*d[None, :, 1]-r[:, None, 1]*d[None, :, 0]
        q = a[None]-c[:, None]
        with np.errstate(divide='ignore', invalid='ignore'):
            i = (q[..., 0]*d[None, :, 1]-q[..., 1]*d[None, :, 0])/den
            j = (q[..., 0]*r[:, None, 1]-q[..., 1]*r[:, None, 0])/den
        line = eye[:, None, 2]+i*(.8*w['h']-eye[:, None, 2])
        free += ~((i > 0) & (i < 1) & (j > 0) & (j < 1) & (top[None] > line)).any(1)
    order = [k for k in np.argsort(np.hypot(eye[:, 0]-w['seg']/2, eye[:, 1])) if free[k] >= 2]
    return [cams[k] for k in order[:keep]]


def candidates(walls, poses, lift, ground, near=2.5, far=28, slope=.7, short=2.2):
    names = [n for n in poses if ground.get(poses[n][2]) is not None]
    C = np.array([poses[n][0] for n in names])
    C[:, 1] += lift-np.array([ground[poses[n][2]] for n in names])
    cell = defaultdict(list)
    for i, c in enumerate(C):
        cell[int(c[0]//30), int(c[2]//30)].append(i)
    for w in walls:
        if w['seg'] < short or w['h'] < 2.2:
            continue
        mx, mz = (w['x0']+w['x1'])/2, (w['z0']+w['z1'])/2
        r = int((w['seg']/2+far)//30)+1
        idx = [i for a in range(int(mx//30)-r, int(mx//30)+r+1)
               for b in range(int(mz//30)-r, int(mz//30)+r+1) for i in cell.get((a, b), ())]
        if not idx:
            continue
        d = C[idx]-[w['x0'], w['y0'], w['z0']]
        u, n = d[:, 0]*w['tx']+d[:, 2]*w['tz'], d[:, 0]*w['nx']+d[:, 2]*w['nz']
        ok = (n > near) & (n < far) & (u > -slope*n) & (u < w['seg']+slope*n)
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


def blend(layers, scale):
    """Colours of several positions as one picture: (BGR, weight sum, reference position)."""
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
    return (rgb*weight[..., None]).sum(0)/np.maximum(total, 1e-9)[..., None], total, ref


def true_tone(img, valid, scale, lit=0., paint=None):
    """Gains (B, G, R) from an untouched composite to the paint of its render.

    The crop is as the camera exposed it: sun, shade and exposure move it more
    than the paint does, and sky light turns it blue. v57 measured what a crop
    says about the paint (scripts/colors57/measure57.py, SCANS.md). The same
    rule here, so a baked picture agrees with the painted walls beside it.
    None where the crop holds too little plain render to tell. paint (B, G, R)
    is the answer when the wall has been measured already.
    """
    from colors57 import measure57 as m
    k = min(1., 16/scale)
    size = max(4, round(img.shape[1]*k)), max(4, round(img.shape[0]*k))
    a = cv2.resize(valid.astype('f'), size, interpolation=cv2.INTER_AREA)
    small = cv2.resize(img.astype('f')*valid[..., None], size, interpolation=cv2.INTER_AREA)/np.maximum(a, 1e-6)[..., None]
    c, share, px = m.render(np.dstack([small, np.where(a > .5, 255, 0)]).astype('f'))
    if c is None or px < 600 or share < .25:
        return None
    if paint is not None:
        return np.array(paint, float)/np.maximum(c, 2)
    dev = float(np.log(max(c.max(), 2))-np.log(USUAL57))
    if px < 4000 and dev < -.2:
        return None
    deep = share >= .45 and px >= 3000
    light = np.log(m.LEVEL)+(m.GENTLE*dev if dev > m.KNEE or not deep else m.GENTLE*m.KNEE+m.STEEP*(dev-m.KNEE))
    if not deep:
        light = max(light, np.log(m.LEVEL)+m.GENTLE*m.KNEE)
    r = np.log(np.maximum(c, 2))[::-1]
    rb = m.HUE[0]+m.HUE[1]*(r[0]-r[2])+m.HUE[2]*lit
    gm = m.HUE[3]+m.HUE[4]*(r[1]-(r[0]+r[2])/2)
    hue = np.array([rb/2, gm, -rb/2])
    paint = np.exp(light+hue-hue.max())
    paint *= min(1, 250/paint.max())
    return paint[::-1]/np.maximum(c, 2)


# Brightest channel of the usual render in the untouched crops (measure57.json, usualRaw).
USUAL57 = 136.


def bake(w, rec, poses, lift, ground, images, ppm=64, raw=False, tone='level'):
    """Composite of one wall: BGR picture (0..h over base) and the valid share.

    tone: 'level' is the bake of v45, every wall brought to one brightness and
          a bluish one to grey (kept for the pictures already shown);
          'true' brings the render to its paint as measured in v57 and leaves
          the picture as shot where that cannot be told;
          'raw' leaves the camera's colours; three numbers B, G, R are the
          paint the render should have.
    """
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
    layers, notes, seen = [], [], []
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
        seen.append(((q > 0).mean(), max(0., float(w['nx']*sun(name)[0]+w['nz']*sun(name)[2]))))
        if raw:
            notes.append(reference(images, name, R, w, pl, eye, rgb, q))
    if not layers:
        return (None, 0, None) if raw else (None, 0)
    img, total, ref = blend(layers, scale)
    valid_px = total > 0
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
    if not isinstance(tone, str) or tone == 'true':
        # v58: no common level. That made every pictured wall darker and greyer
        # than the painted ones around it (SCANS.md, colours v57).
        lit = sum(a*b for a, b in seen)/max(sum(a for a, _ in seen), 1e-6)
        gain = true_tone(np.clip(img, 0, 255), valid, scale, lit, None if tone == 'true' else tone)
        if gain is not None:
            img = img*np.clip(gain, .4, 2.6)
    elif tone == 'level':
        # The shaded side of a street was exposed for the sunny one and lit by the
        # sky. Remove the blue cast of a grey wall, a coloured one keeps its hue.
        mid = np.median(img[valid], 0)
        if mid[0] > mid[2]:
            grey = np.clip(1.6-4*(mid.max()-mid.min())/max(mid.max(), 1), .25, 1)
            img = img*(mid.mean()/np.maximum(mid, 1))**grey
        level = np.percentile(img[valid].mean(1), 65)
        img = img*np.clip(160/max(level, 1), .75, 1.9)
    return np.dstack([np.clip(img, 0, 255), np.where(valid, 255, 0)]).astype('u1'), float(share)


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


def finish(rgba, w, tone='level'):
    """Complete a baked wall. Returns the picture, its paint and its windows.

    tone as in bake(): only a picture baked with 'level' has its sky light
    taken out of the paint here, the others were baked in their paint.
    """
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
    if tone == 'level' and paint[0] > paint[2]:
        grey = np.clip(1.6-4*np.ptp(paint)/max(paint.max(), 1), .25, 1)
        paint = paint*(paint.mean()/np.maximum(paint, 1))**grey
    return img.astype('u1'), paint, seen


def finish_job(job):
    key, file, w, hide, *tone = job
    cv2.setNumThreads(1)
    img = cv2.imread(str(file), cv2.IMREAD_UNCHANGED)
    if hide:
        # People and vehicles are nobody's façade: the wall goes on behind them.
        if img.shape[2] == 3:
            img = np.dstack([img, np.full(img.shape[:2], 255, 'u1')])
        H, W = img.shape[:2]
        for a, b, c, d in hide:
            img[round(b*H):round(d*H), round(a*W):round(c*W), 3] = 0
    return key, finish(img, w, *tone)


def approved(r, share):
    return share >= .65 and r['relief'] <= .12 and r['solid'] >= .75


def pack(works, size=2048, gap=4, tone='level'):
    """Approved walls of all work folders to atlases by neighbourhood.

    tone: how the pictures were baked, see bake() and finish().
    """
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
        done = dict(pool.imap_unordered(finish_job, ((k, b[1], walls[k], review['hide'].get(k), tone) for k, b in best.items()), 8))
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


def archives(source, tries=1):
    """Panoramas of the survey ZIPs: name -> (archive, member), poses, datum, unread archives."""
    files, tables, bad = {}, Path(tempfile.mkdtemp()), []
    for f in sorted(source.glob('*.zip')):
        for attempt in range(tries):
            try:
                found = []
                with ZipFile(f) as z:
                    names = z.namelist()
                    jpg = {n for n in names if n.lower().endswith('.jpg') and Path(n).parent.name.lower() in ('pano', 'panoramicimage')}
                    for n in names:
                        if Path(n).name.lower() == 'panoramicposes.csv':
                            found.append(z.read(n))
                break
            except (OSError, BadZipFile) as e:
                jpg = None
                print('Preskakujem' if attempt == tries-1 else 'Skúšam znova', f.name, e, flush=True)
                if attempt < tries-1:
                    time.sleep(20)
        if jpg is None:
            bad.append(f.name)
            continue
        for table in found:
            (tables/f'{f.stem}_{len(list(tables.iterdir())):03d}.csv').write_bytes(table)
        for n in jpg:
            files.setdefault(Path(n).name, (str(f), n))
        print(f.name, len(jpg), 'panorám', flush=True)
    poses = read_poses(tables)
    ground = datum(poses)
    poses = {k: v for k, v in poses.items() if k in files}
    print('Panorámy s polohou', len(poses), flush=True)
    return files, poses, ground, bad


def town(source, out, lift=1.9, job=None):
    """All walls from the survey ZIPs. Reads only the selected panoramas."""
    out.mkdir(parents=True, exist_ok=True)
    files, poses, ground, _ = archives(source)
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

# ---- v58: detail for evidence -------------------------------------------------
PANO = 10600         # pixels around the panoramas of this scanner
BUDGET = 9e6         # pixels of one part, its ZIP stays within a few MB


def wall_of(row):
    """A wall of the detail list in the form of load_walls()."""
    x0, z0, x1, z1, y0, y1 = row['g']
    seg = float(np.hypot(x1-x0, z1-z0))
    tx, tz = (x1-x0)/seg, (z1-z0)/seg
    return dict(key=row['key'], x0=x0, z0=z0, x1=x1, z1=z1, tx=tx, tz=tz, nx=-tz, nz=tx, seg=seg, y0=y0, h=y1-y0)


def detail_scale(w, rec, ppm=48, limit=4096, pad=(.5, 1., .3)):
    """Pixels per metre of a cut-out: no more than the nearest position holds."""
    near = min(eye[1]-(rec['plane'][0]*eye[0]+rec['plane'][1]) for _, eye in rec['views'])
    return min(ppm, limit/max(w['seg']+2*pad[0], w['h']+pad[1]+pad[2]), max(8., 1.2*PANO/(2*np.pi*max(near, 1))))


def detail_wall(w, rec, poses, lift, ground, images, ppm=48, limit=4096, pad=(.5, 1., .3), singles=0):
    """Untouched metric cut-out of one wall, to measure windows and doors on.

    Unlike bake() nothing is stretched to the model, levelled or trimmed, and
    the picture has a margin: pad = metres beside the ends, over the top and
    under the base. Returns BGRA, the note and the single positions as BGRA.
    Alpha 255 = the wall by the laser, 90 = something stands before it (a car,
    a hedge, another house), shown from the best position, 0 = no picture.
    """
    pl = rec['plane']
    skin = 1.2 if rec.get('flat') else .4
    u0, u1, v0, v1 = -pad[0], w['seg']+pad[0], -pad[2], w['h']+pad[1]
    views = [(name, eye) for name, eye in rec['views'] if name in poses]
    if not views:
        return None, None, []
    scale = detail_scale(w, dict(rec, views=views), ppm, limit, pad)
    W, H = max(8, round((u1-u0)*scale)), max(8, round((v1-v0)*scale))
    u, v = np.meshgrid(u0+(np.arange(W)+.5)/scale, v1-(np.arange(H)+.5)/scale)
    p = points(w, [e for _, e in views])
    nu, nv = max(2, round(w['seg']/GRID)), max(2, round(w['h']/GRID))
    mu, mv = (u/w['seg']*nu-.5).astype('f'), (v/w['h']*nv-.5).astype('f')
    layers, notes, alone = [], [], []
    for name, _ in views:
        c, R, r = poses[name]
        d = c-[w['x0'], 0, w['z0']]
        eye = (d[0]*w['tx']+d[2]*w['tz'], d[0]*w['nx']+d[2]*w['nz'], c[1]-ground[r]+lift-w['y0'])
        rgb, ok = sample(images, name, R, w, pl, eye, u, v)
        if not ok.any():
            continue
        occ = cv2.GaussianBlur(occlusion(w, pl, p, eye, skin).astype('f'), (0, 0), .8)
        free = ok & (cv2.remap(occ, mu, mv, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) < .35)
        dist = eye[1]-(pl[0]*eye[0]+pl[1])
        ray = np.sqrt((u-eye[0])**2+(v-eye[2])**2+dist**2)
        q = (np.where(free, (dist/ray)**2/np.maximum(ray, 5), 0)*glare(w, eye, u, v, dist, name)).astype('f')
        if not (q > 0).any():
            continue
        layers.append((rgb, q))
        notes.append(reference(images, name, R, w, pl, eye, rgb, q))
        if singles and len(alone) < singles:
            # Two thirds of the size: the composite holds the sharpest of each part.
            one = np.dstack([np.clip(rgb, 0, 255), np.where(q > 0, 255, np.where(ok, 90, 0))]).astype('u1')
            alone.append(cv2.resize(one, (max(8, round(W/1.5)), max(8, round(H/1.5))), interpolation=cv2.INTER_AREA))
    if not layers:
        return None, None, []
    img, total, ref = blend(layers, scale)
    valid = total > 0
    # Behind a car or a hedge the best position still shows what stands there.
    img = np.where(valid[..., None], img, layers[ref][0])
    inside = (u > 0) & (u < w['seg']) & (v > 0) & (v < w['h'])
    lum = img[valid].mean(1)
    note = dict(views=notes, ref=ref, share=round(float(valid[inside].mean()), 3), mid=np.median(img[valid], 0).round(1).tolist(),
                lum=np.percentile(lum, [5, 25, 50, 65, 85, 98]).round(1).tolist(),
                box=[round(float(x), 3) for x in (u0, u1, v0, v1)], ppm=round(float(scale), 2), size=[W, H])
    return np.dstack([np.clip(img, 0, 255), np.where(valid, 255, 90)]).astype('u1'), note, alone if len(layers) > 1 else []


def detail_plan(spec, poses, ground, lift=1.9, ppm=48, fit=64, workers=None):
    """Views and parts for the walls of the list. poses: only panoramas at hand.

    A wall baked in v45 keeps the views of that plan (`rec`): mode 'fit' is a
    shown picture, cut as bake() cuts it so that it can replace the texture,
    'plan' a metric cut-out. Every other wall is looked for again with LOOSE
    ('loose', also the single positions are stored), and the walls of the
    buildings named in the list that are still unseen with FAR ('far').
    """
    rows, rest = [], []
    for row in spec['walls']:
        rec = row.get('rec')
        views = [v for v in rec['views'] if v[0] in poses] if rec else []
        if views:
            rows.append(dict(key=row['key'], g=row['g'], why=row['why'], mode='fit' if 'shown' in row['why'] else 'plan',
                             plane=rec['plane'], eave=rec['eave'], views=views))
        else:
            rest.append(row)
    at = {row['key']: row for row in rest}
    jobs = sorted(candidates([wall_of(r) for r in rest], poses, lift, ground, near=LOOSE['near'], far=LOOSE['far'], slope=2., short=1.5),
                  key=lambda j: (j[0]['x0']//80, j[0]['z0']//80))
    print('Hľadám pohľady na', len(jobs), 'stien mimo plánu, niekoľko minút', flush=True)
    with Pool(workers) as pool:
        for r in pool.imap(study_loose, jobs, 8):
            if r and r['views']:
                row = at[r['key']]
                rows.append(dict(key=row['key'], g=row['g'], why=row['why'], mode='loose', plane=r['plane'], eave=r['eave'], views=r['views'],
                                 full=round(r['full'], 3), solid=round(r['solid'], 3), **({'flat': 1} if r.get('flat') else {})))
    seen = {r['key'] for r in rows}
    # The buildings asked for by name and still unseen: any free line of sight.
    wanted = [r for r in rest if r['key'] not in seen and {x.split(':')[0] for x in r['why']} & {'reported', 'block', 'court2230'}]
    if wanted:
        edges = np.array([[*a, *b, q.get('yg', q.get('y0', 1e6))+q['h']] for q in json.loads((ROOT/'public/data/rs-buildings-3d.json').read_text())
                          for a, b in zip(q['p'], q['p'][1:]+q['p'][:1])])
        jobs = [(w, sightlines(w, cams, edges)) for w, cams in
                candidates([wall_of(r) for r in wanted], poses, lift, ground, near=FAR['near'], far=FAR['far'], slope=2., short=1.5)]
        print('Vzdialené pohľady na', len(jobs), 'stien menovaných budov', flush=True)
        with Pool(workers) as pool:
            for r in pool.imap(study_far, [j for j in jobs if j[1]], 4):
                if r and r['views']:
                    row = at[r['key']]
                    rows.append(dict(key=row['key'], g=row['g'], why=row['why'], mode='far', plane=r['plane'], eave=r['eave'], views=r['views'],
                                     full=round(r['full'], 3), solid=round(r['solid'], 3), **({'flat': 1} if r.get('flat') else {})))
    seen = {r['key'] for r in rows}
    rows.sort(key=lambda r: (r['g'][0]//80, r['g'][1]//80, r['key']))
    parts, size = [[]], 0
    for r in rows:
        w = wall_of(r)
        scale = min(fit, 2032/max(w['seg'], w['h'])) if r['mode'] == 'fit' else detail_scale(w, r, ppm)
        px = (w['seg']+1)*(w['h']+1.3)*scale**2*(1+.45*min(3, len(r['views']))*(r['mode'] in ('loose', 'far') and len(r['views']) > 1))
        if parts[-1] and (size+px > BUDGET or len(parts[-1]) >= 40):
            parts.append([])
            size = 0
        parts[-1].append(r)
        size += px
    return dict(ppm=ppm, fit=fit, parts=[[f'detail_{i:03d}', q] for i, q in enumerate(parts) if q],
                unseen=[row['key'] for row in spec['walls'] if row['key'] not in seen])


def detail_job(job):
    """One part of the detail run to a ZIP: pictures, notes and its plan."""
    n, rows, files, out, lift, ground, poses, ppm, fit = job
    handles, lost, held, gone = {}, [], {}, set()
    # Half size holds 843 px/m at one metre. A far wall needs the whole picture.
    whole = set()
    for rec in rows:
        for name, eye in rec['views']:
            if PANO/2/(2*np.pi*max(eye[1]-rec['plane'][1], 1)) < (fit if rec['mode'] == 'fit' else ppm):
                whole.add(name)

    def images(name):
        if name not in files or name in gone:
            return None
        if name in held:
            held[name] = held.pop(name)
            return held[name]
        archive, member = files[name]
        img = None
        for attempt in range(3):
            try:
                if archive not in handles:
                    handles[archive] = ZipFile(archive)
                raw = np.frombuffer(handles[archive].read(member), np.uint8)
                img = cv2.imdecode(raw, cv2.IMREAD_COLOR if name in whole else cv2.IMREAD_REDUCED_COLOR_2)
                break
            except (OSError, BadZipFile) as e:
                handles.pop(archive, None)
                if attempt == 2:
                    lost.append(f'{name}: {e}')
                else:
                    time.sleep(5)
        if img is None:
            gone.add(name)
            if not any(x.startswith(name) for x in lost):
                lost.append(f'{name}: nečitateľný obrázok')
            return None
        # About 700 MB of pictures per worker, the latest ones.
        held[name] = img
        while sum(a.nbytes for a in held.values()) > 7e8 and len(held) > 1:
            held.pop(next(iter(held)))
        return img
    try:
        result, buf = {}, io.BytesIO()
        with ZipFile(buf, 'w') as z:
            for rec in rows:
                if len(lost) >= max(5, .3*len(files)):
                    break       # the Drive is gone, the next run does this part
                w = wall_of(rec)
                if rec['mode'] == 'fit':
                    use = dict(rec, views=[v for v in rec['views'] if v[0] in poses])
                    img, _, note = bake(w, use, poses, lift, ground, images, ppm=fit, raw=True)
                    alone = []
                    if img is not None:
                        note.update(fit=1, ppm=round(img.shape[1]/w['seg'], 2), size=[img.shape[1], img.shape[0]])
                else:
                    img, note, alone = detail_wall(w, rec, poses, lift, ground, images, ppm=ppm, singles=3 if rec['mode'] in ('loose', 'far') else 0)
                if img is None:
                    continue
                note.update(mode=rec['mode'], why=rec['why'], g=rec['g'], plane=[round(float(x), 4) for x in rec['plane']], eave=rec['eave'])
                if rec.get('flat'):
                    note['flat'] = 1
                result[rec['key']] = note
                # A picture that may become a texture is stored without loss.
                if rec['mode'] == 'fit':
                    z.writestr(f"walls/{rec['key']}.png", cv2.imencode('.png', img)[1].tobytes())
                else:
                    z.writestr(f"walls/{rec['key']}.webp", cv2.imencode('.webp', img, [cv2.IMWRITE_WEBP_QUALITY, 90])[1].tobytes())
                for i, one in enumerate(alone):
                    z.writestr(f"views/{rec['key']}_{i}.webp", cv2.imencode('.webp', one, [cv2.IMWRITE_WEBP_QUALITY, 86])[1].tobytes())
            z.writestr('result.json', json.dumps(result))
            z.writestr('plan.json', json.dumps(rows))
            z.writestr('lost.json', json.dumps(lost))
        # A damaged picture only thins out the views: its archive opens and the
        # picture fails again. Anything else was the Drive, and the part waits.
        def damaged(name):
            try:
                with ZipFile(files[name][0]) as z:
                    try:
                        return cv2.imdecode(np.frombuffer(z.read(files[name][1]), np.uint8), cv2.IMREAD_REDUCED_COLOR_8) is None
                    except BadZipFile:
                        return True
            except (OSError, BadZipFile):
                return False
        if len(lost) < max(5, .3*len(files)) and all(damaged(name) for name in gone):
            for attempt in range(4):
                try:
                    tmp = out/f'.{n}.tmp'
                    tmp.write_bytes(buf.getvalue())
                    tmp.replace(out/f'{n}.zip')
                    break
                except OSError as e:
                    lost.append(f'zápis {n}: {e}')
                    time.sleep(15)
        elif not lost:
            lost.append('časť počká na ďalší beh')
        return n, len(result), lost
    except Exception as e:      # one bad part must not stop the others
        return n, -1, lost+[f'{type(e).__name__}: {e}']


def detail(source, listing, out, ppm=48, fit=64, lift=1.9, skip_bad=False):
    """Detail cut-outs of the listed walls from the survey ZIPs, in resumable parts.

    Writes detail_NNN.zip (walls/KEY.webp metric cut-outs, walls/KEY.png shown
    pictures as bake() cuts them, views/KEY_i.webp single positions of walls
    outside the old plan, result.json notes, plan.json, lost.json), the plan
    and at the end HOTOVO.json. A part exists only when it is complete, a
    second run does the missing ones. Pictures show the plane of a wall only.

    Reading a cut-out: result.json holds per wall `box` = metres along the wall
    and over its base at the left, right, bottom and top edge, `ppm`, the mode
    and, per position, the sun and the pavement as in `colours`. Alpha 255 is
    the wall, 90 something before it, 0 nothing (a wholly seen picture decodes
    without alpha). `flat` = the laser did not measure the wall, the picture
    lies on the drawn outline and may be shifted by parallax.
    """
    out.mkdir(parents=True, exist_ok=True)
    text = listing.read_bytes()
    spec = json.loads(text)
    plan = out/f'plan_{hashlib.sha256(text).hexdigest()[:8]}_{ppm}.json'
    files, poses, ground, bad = archives(source, tries=3)
    if not poses:
        print('Žiadne panorámy s polohou. Je pripojený Disk a priečinok správny? Spusti znova.', flush=True)
        return False
    if bad and not plan.exists() and not skip_bad:
        print('Nečitateľné archívy:', ', '.join(bad), flush=True)
        print('Plán z neúplných dát nerobím. Spusti znova; ak je archív naozaj poškodený, pridaj --skip-bad.', flush=True)
        return False
    if not plan.exists():
        made = detail_plan(spec, poses, ground, lift, ppm, fit)
        tmp = out/'.plan.tmp'
        tmp.write_text(json.dumps(made))
        tmp.replace(plan)
    made = json.loads(plan.read_text())
    parts = made['parts']
    rows = [r for _, q in parts for r in q]
    print('Steny v zozname', len(spec['walls']), 's pohľadom', len(rows), 'bez pohľadu', len(made['unseen']),
          'snímky', len({v[0] for r in rows for v in r['views']}), 'časti', len(parts), flush=True)
    todo = []
    for n, part in parts:
        if not (out/f'{n}.zip').exists():
            use = {v[0] for r in part for v in r['views']}
            todo.append((n, part, {k: files[k] for k in use if k in files}, out, lift, ground, {k: poses[k] for k in use if k in poses}, made['ppm'], made['fit']))
    done = len(parts)-len(todo)
    print('Hotové časti', done, flush=True)
    with Pool(2) as pool:
        for n, count, lost in pool.imap_unordered(detail_job, todo):
            done += 1
            print(f'{done}/{len(parts)} · {n}: ' + (f'{count} stien' if count >= 0 else 'CHYBA') + (f' · problémy {len(lost)}: {lost[0]}' if lost else ''), flush=True)
    left = [n for n, _ in parts if not (out/f'{n}.zip').exists()]
    if left:
        print(f'Chýbajú časti {left}, spusti znova', flush=True)
        return False
    # What the run brought, by the reason a wall was asked for.
    got, modes = {}, defaultdict(int)
    for n, _ in parts:
        with ZipFile(out/f'{n}.zip') as z:
            got.update(json.loads(z.read('result.json')))
    tally = defaultdict(lambda: [0, 0])
    for row in spec['walls']:
        for reason in row['why']:
            tally[reason.split(':')[0]][0] += 1
            tally[reason.split(':')[0]][1] += row['key'] in got
    for note in got.values():
        modes[note['mode']] += 1
    (out/'HOTOVO.json').write_text(json.dumps(dict(walls=len(spec['walls']), pictures=len(got), modes=modes, byReason=tally,
                                                  planned=len(rows), unseen=len(made['unseen']), parts=len(parts))))
    for reason, (asked, have) in sorted(tally.items()):
        print(f'{reason}: {have} z {asked} stien má výrez', flush=True)
    print('HOTOVO', flush=True)
    return True


# ---- v66: the whole building from the street ----------------------------------
# A cut-out of one wall misleads: joints read as boards, shade as paint, and the
# roof and the window frames are not in it. Here a panorama is turned into the
# ordinary picture a passer-by has of the whole house, and the manifest holds the
# camera exactly, so that the game can be rendered from the same place.
SIZE = (1280, 800)   # pixels of a street view
FOV = (32., 78.)     # degrees across; 78 is the widest the game shows at 54 up
SMALL = 20.          # a building narrower than this many degrees is too far
FAR_SMALL = 5.       # ... and for a building asked for by name that nothing else shows
FAR_STREET = 230.    # metres to such a building
FILL = .84           # part of the frame the building may take
STREET_PART = 30     # views of one ZIP


def street_axes(yaw, pitch):
    """Forward, right and up of a level camera. yaw from north over east, degrees."""
    a, p = np.radians(yaw), np.radians(pitch)
    f = np.array([np.sin(a)*np.cos(p), np.sin(p), -np.cos(a)*np.cos(p)])
    r = np.array([np.cos(a), 0., np.sin(a)])          # f x up, the horizon stays level
    return f, r, np.cross(r, f)


def street_focal(hfov, size=SIZE):
    return size[0]/2/np.tan(np.radians(hfov)/2)


def street_vfov(hfov, size=SIZE):
    return float(np.degrees(2*np.arctan(np.tan(np.radians(hfov)/2)*size[1]/size[0])))


def street_project(cam, yaw, pitch, hfov, pts, size=SIZE):
    """World points (x, y, z) to pixels and depth of the view. Pixel centres at .5."""
    f, r, u = street_axes(yaw, pitch)
    d = np.asarray(pts, float)-np.asarray(cam, float)
    depth = d @ f
    F = street_focal(hfov, size)
    with np.errstate(divide='ignore', invalid='ignore'):
        return np.stack([size[0]/2+F*(d @ r)/depth, size[1]/2-F*(d @ u)/depth], -1), depth


def street_rays(yaw, pitch, hfov, size=SIZE):
    """World direction of every pixel of the view, not normalised."""
    f, r, u = street_axes(yaw, pitch)
    F = street_focal(hfov, size)
    a, b = np.meshgrid((np.arange(size[0])+.5-size[0]/2)/F, (size[1]/2-np.arange(size[1])-.5)/F)
    return f+a[..., None]*r+b[..., None]*u


def pano_pixels(vec, W, H):
    """Where panorama axes `vec` fall in the equirectangular picture, as sample() reads it."""
    return ((.5+np.arctan2(vec[..., 0], vec[..., 2])/(2*np.pi))*W,
            (.5+np.arctan2(vec[..., 1], np.hypot(vec[..., 0], vec[..., 2]))/np.pi)*H)


def street_render(pano, R, yaw, pitch, hfov, size=SIZE):
    """The perspective picture of a panorama with rotation R. Nothing is retouched."""
    H, W = pano.shape[:2]
    # Twice the size and an area mean where the panorama holds more than the view.
    k = 2 if W/(2*np.pi) > 1.2*street_focal(hfov, size) else 1
    big = (size[0]*k, size[1]*k)
    i, j = pano_pixels(street_rays(yaw, pitch, hfov, big) @ np.linalg.inv(R).T, W, H)
    img = cv2.remap(pano, i.astype('f'), j.astype('f'), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    return cv2.resize(img, size, interpolation=cv2.INTER_AREA) if k > 1 else img


def street_frame(cam, pts, size=SIZE, fov=FOV, fill=FILL):
    """Direction and field of view that hold the points: yaw, pitch, hfov, fits, the field needed."""
    d = np.asarray(pts, float)-np.asarray(cam, float)
    mid = d.mean(0)
    az = np.arctan2(d[:, 0], -d[:, 2])
    rel = np.angle(np.exp(1j*(az-np.arctan2(mid[0], -mid[2]))))
    yaw = np.degrees(np.arctan2(mid[0], -mid[2])+(rel.max()+rel.min())/2)
    el = np.arctan2(d[:, 1], np.hypot(d[:, 0], d[:, 2]))
    pitch = float(np.clip(np.degrees((el.max()+el.min())/2), -12, 30))
    need = fov[0]
    for _ in range(3):      # the centre of a perspective frame is not the mean angle
        f, r, u = street_axes(yaw, pitch)
        z = np.maximum(d @ f, 1e-3)
        x, y = (d @ r)/z, (d @ u)/z
        yaw += np.degrees(np.arctan((x.max()+x.min())/2))*np.cos(np.radians(pitch))
        pitch = float(np.clip(pitch+np.degrees(np.arctan((y.max()+y.min())/2)), -12, 30))
    f, r, u = street_axes(yaw, pitch)
    z = d @ f
    if (z < .5).any():
        return float(yaw % 360), pitch, fov[1], False, 180.
    x, y = (d @ r)/z, (d @ u)/z
    need = np.degrees(2*np.arctan(max(abs(x).max(), abs(y).max()*size[0]/size[1])/fill))
    return float(yaw % 360), pitch, float(np.clip(need, *fov)), bool(need <= fov[1]+.01), float(need)


def street_buildings():
    """id -> outline for the views: walls (x0, z0, x1, z1), base and top with the roof.

    The outlines of public/data/rs-buildings-3d.json; a building the game draws
    by hand without an outline there has its drawn walls.
    """
    out = {}
    for q in json.loads((ROOT/'public/data/rs-buildings-3d.json').read_text()):
        p = np.array(q['p'], float)
        if len(p) < 3:
            continue
        nxt = np.roll(p, -1, 0)
        area = float((p[:, 0]*nxt[:, 1]-nxt[:, 0]*p[:, 1]).sum()/2)
        if area > 0:        # the outside on the left of every edge, as wall_of() has it
            p = p[::-1]
            nxt = np.roll(p, -1, 0)
        base = float(q.get('yg', q['y0']))
        # A pitched roof rises about a third of the short side over the eaves.
        w, v = np.linalg.eigh(np.cov((p-p.mean(0)).T))
        short = np.ptp((p-p.mean(0)) @ v[:, 0])
        rise = 0. if q.get('rf', {}).get('m', 'flat') == 'flat' else float(min(6., .35*short))
        out[q['i']] = dict(i=q['i'], seg=np.c_[p, nxt], base=base, eave=base+float(q['h']), top=base+float(q['h'])+rise, own=0)
    rows = defaultdict(list)
    for i, x0, z0, x1, z1, y0, y1 in json.loads(gzip.decompress((ROOT/'scripts/drawn-walls.json.gz').read_bytes())):
        rows[i if i < 1e6 else (i-10**6)//100].append((x0, z0, x1, z1, y0, y1))
    for i, r in rows.items():
        if i not in out:
            r = np.array(r)
            out[i] = dict(i=i, seg=r[:, :4], base=float(r[:, 4].min()), eave=float(r[:, 5].max()), top=float(r[:, 5].max()), own=1)
    for b in out.values():
        ends = b['seg'].reshape(-1, 2)
        b['c'] = (ends.min(0)+ends.max(0))/2
        b['r'] = float(np.hypot(*(ends-b['c']).T).max())
    return out


def street_points(b, step=1.5, most=90):
    """Sample points of the walls: place, outward normal, the wall each lies on, its area."""
    s = b['seg']
    seg = np.hypot(s[:, 2]-s[:, 0], s[:, 3]-s[:, 1])
    step = max(step, seg.sum()/most)
    rows = []
    for k, (x0, z0, x1, z1) in enumerate(s):
        if seg[k] < .3:
            continue
        n = max(1, int(round(seg[k]/step)))
        t = (np.arange(n)+.5)/n
        rows.append(np.c_[x0+t*(x1-x0), z0+t*(z1-z0), np.full(n, -(z1-z0)/seg[k]), np.full(n, (x1-x0)/seg[k]), np.full(n, k), np.full(n, seg[k]/n)])
    return np.concatenate(rows) if rows else np.empty((0, 6))


def street_block(cams, eye, pts, edges, skip, height, base):
    """True where an outline stands between a camera and a wall point.

    cams (K, 2), eye (K,) heights, pts (M, 2), edges (N, 5) x0, z0, x1, z1, top,
    skip (M,) the edge of the point itself or -1. As sightlines(): the line runs
    to the wall at four fifths of its height.
    """
    if not len(edges):
        return np.zeros((len(cams), len(pts)), bool)
    a, d, top = edges[:, :2], edges[:, 2:4]-edges[:, :2], edges[:, 4]
    out = np.zeros((len(cams), len(pts)), bool)
    for m, t in enumerate(pts):
        r = t-cams                                            # camera -> point
        den = r[:, None, 0]*d[None, :, 1]-r[:, None, 1]*d[None, :, 0]
        q = a[None]-cams[:, None]
        with np.errstate(divide='ignore', invalid='ignore'):
            i = (q[..., 0]*d[None, :, 1]-q[..., 1]*d[None, :, 0])/den
            j = (q[..., 0]*r[:, None, 1]-q[..., 1]*r[:, None, 0])/den
        line = eye[:, None]+i*(base+.8*height-eye[:, None])
        hit = (i > .01) & (i < .985) & (j > 0) & (j < 1) & (top[None] > line)
        if skip[m] >= 0:
            hit[:, int(skip[m])] = False
        out[:, m] = hit.any(1)
    return out


def street_laser(cam, pts, cloud):
    """Part of the wall points (x, y, z) with a laser return before them: trees, cars, fences."""
    if not len(cloud) or not len(pts):
        return 0.
    d = cloud-cam
    dist = np.linalg.norm(d, axis=1)
    t = pts-cam
    far = np.linalg.norm(t, axis=1)
    taz = np.arctan2(t[:, 0], -t[:, 2])
    mid = np.angle(np.exp(1j*taz).mean())
    az = np.degrees(np.angle(np.exp(1j*(np.arctan2(d[:, 0], -d[:, 2])-mid))))
    el = np.degrees(np.arcsin(np.clip(d[:, 1]/np.maximum(dist, 1e-6), -1, 1)))
    ok = (dist > 1.5) & (dist < far.max()) & (abs(az) < 89) & (abs(el) < 59)
    # Half a degree a cell. A return stands for some 0.2 m: wide when near.
    near = np.full((240, 360), np.inf, 'f')
    for lo, hi, grow in ((1.5, 8, 5), (8, 20, 3), (20, 1e9, 1)):
        q = ok & (dist >= lo) & (dist < hi)
        part = np.full_like(near, np.inf)
        np.minimum.at(part, ((2*el[q]+120).astype(int), (2*az[q]+180).astype(int)), dist[q])
        near = np.minimum(near, -maximum_filter(-part, grow) if grow > 1 else part)
    taz = np.degrees(np.angle(np.exp(1j*(taz-mid))))
    tel = np.degrees(np.arcsin(np.clip(t[:, 1]/far, -1, 1)))
    inside = (abs(taz) < 89) & (abs(tel) < 59)
    hit = near[(2*np.clip(tel, -59, 59)+120).astype(int), (2*np.clip(taz, -89, 89)+180).astype(int)] < far-1.5
    return float((hit & inside).mean())


def street_cloud(lo, hi):
    """Laser points of the tiles in a box (x, z), without the ground they lie on."""
    rows = []
    for i in range(int(lo[0]//80), int(hi[0]//80)+1):
        for j in range(int(lo[1]//80), int(hi[1]//80)+1):
            p = tile(i, j)
            rows.append(p[(p[:, 0] > lo[0]) & (p[:, 0] < hi[0]) & (p[:, 2] > lo[1]) & (p[:, 2] < hi[1])])
    return np.concatenate(rows) if rows else np.empty((0, 3), 'f')


def street_top(b):
    """Top of a building by the laser: the outline often holds only the height of the walls.

    The 97th percentile of the returns inside the outline, not under the walls
    and at most 12 m over the guessed roof (streaks over a cornice and crowns
    over a roof only widen the frame); the guess where the laser has nothing.
    """
    ends = b['seg'].reshape(-1, 2)
    p = street_cloud(ends.min(0), ends.max(0))
    if not b['own'] and len(p):
        x, z, inside = p[:, 0], p[:, 2], np.zeros(len(p), bool)
        for x0, z0, x1, z1 in b['seg']:
            if z0 != z1:
                inside ^= ((z0 > z) != (z1 > z)) & (x < x0+(z-z0)*(x1-x0)/(z1-z0))
        p = p[inside]
    p = p[p[:, 1] > b['base']+1.5]
    if len(p) < 200:
        return b['top']
    return float(np.clip(np.percentile(p[:, 1], 97), b['eave']+.5, b['top']+12))


def street_ground(x, y, z):
    """Laser ground under a camera at height y, or None. Crowns overhead do not count."""
    p = tile(int(x//80), int(z//80))
    p = p[(abs(p[:, 0]-x) < 1.2) & (abs(p[:, 2]-z) < 1.2) & (p[:, 1] < y-1) & (p[:, 1] > y-4)]
    return float(np.percentile(p[:, 1], 20)) if len(p) > 30 else None


def street_study(job, far=90., near=3., keep=3, tried=16, size=SIZE, small=SMALL, fov=FOV):
    """The best positions for one building: the front and the sides that add to it.

    job = building, positions [(name, x, y, z)], edges of the outlines around.
    A position counts by the part of its frame that the walls it sees fill, so a
    frontal, near and unobstructed one wins; one too near to hold the whole
    building at 78 degrees counts for a twentieth, looking into the sun for a half,
    a sunlit front for a fifth more, and what the laser found before the walls
    is taken off. Returns the views in the
    order of choice, each with the exact camera of the picture.
    """
    if len(job) > 3:        # a building asked for by name and seen only from afar
        r = street_study(job[:3], far=job[3], near=near, keep=keep, tried=tried, size=size, small=FAR_SMALL, fov=(FAR_SMALL*1.6, FOV[1]))
        return dict(r, views=[v for v in r['views'] if v['clear'] >= .1])      # from afar the laser must not deny it
    b, cams, edges = job
    P = street_points(b)
    if not cams or not len(P):
        return dict(i=b['i'], views=[])
    C = np.array([c[1:] for c in cams], float)
    s = b['seg']
    # Not inside the outline and not closer than `near` to a wall.
    ab = s[:, 2:]-s[:, :2]
    t = np.clip(((C[:, None, [0, 2]]-s[None, :, :2])*ab[None]).sum(2)/np.maximum((ab**2).sum(1), 1e-9), 0, 1)
    gap = np.hypot(*np.moveaxis(C[:, None, [0, 2]]-(s[None, :, :2]+t[..., None]*ab[None]), 2, 0)).min(1)
    ok = (gap > near) & (np.hypot(C[:, 0]-b['c'][0], C[:, 2]-b['c'][1]) < b['r']+far)
    cams, C = [c for c, o in zip(cams, ok) if o], C[ok]
    if not len(C):
        return dict(i=b['i'], views=[])
    height = b['eave']-b['base']
    own = np.c_[s, np.full(len(s), b['eave'])] if not b['own'] else np.empty((0, 5))
    around = np.r_[own, edges] if len(edges) else own
    skip = P[:, 4] if not b['own'] else np.full(len(P), -1.)
    to = C[:, None, [0, 2]]-P[None, :, :2]
    dist = np.hypot(to[..., 0], to[..., 1])
    cos = (to[..., 0]*P[None, :, 2]+to[..., 1]*P[None, :, 3])/np.maximum(dist, 1e-6)
    seen = (cos > .12) & ~street_block(C[:, [0, 2]], C[:, 1], P[:, :2], around, skip, height, b['base'])
    area = P[:, 5]*height
    top = street_top(b)
    # Corners of the frame: every end of a wall at its base and at the top.
    ends = np.unique(s.reshape(-1, 2), axis=0)
    box = np.r_[np.c_[ends[:, 0], np.full(len(ends), b['base']), ends[:, 1]], np.c_[ends[:, 0], np.full(len(ends), top), ends[:, 1]]]
    rows = []
    for k in np.flatnonzero(seen.any(1)):
        yaw, pitch, hfov, fits, need = street_frame(C[k], box, size, fov)
        if need < small:
            continue
        mid = np.c_[P[:, 0], np.full(len(P), b['base']+.5*height), P[:, 1]]
        px, depth = street_project(C[k], yaw, pitch, hfov, mid, size)
        inside = seen[k] & (depth > 0) & (px[:, 0] > 0) & (px[:, 0] < size[0]) & (px[:, 1] > 0) & (px[:, 1] < size[1])
        if not inside.any():
            continue
        solid = area*np.clip(cos[k], 0, 1)/np.maximum(dist[k], 1.)**2
        frame = 4*np.tan(np.radians(hfov)/2)*np.tan(np.radians(street_vfov(hfov, size))/2)
        q = np.where(inside, solid, 0)/frame
        sn = sun(cams[k][0])
        f = street_axes(yaw, pitch)[0]
        lit = float((area*inside*((P[:, 2]*sn[0]+P[:, 3]*sn[2]) > .1)).sum()/max((area*inside).sum(), 1e-9)) if sn[1] > .03 else None
        glare_ = bool(sn[1] > .03 and f @ sn > np.cos(np.radians(hfov/2+8)))
        weight = (.5 if glare_ else 1.)*(1. if lit is None else .8+.4*lit)*(1. if fits else .05)
        rows.append(dict(k=int(k), yaw=yaw, pitch=pitch, hfov=hfov, fits=fits, q=q*weight, inside=inside, lit=lit, glare=glare_))
    if not rows:
        return dict(i=b['i'], views=[])
    rows.sort(key=lambda r: -r['q'].sum())
    # The best ones, four metres apart: neighbours stand behind the same tree.
    spread = []
    for r in rows:
        if all(np.hypot(*(C[r['k'], [0, 2]]-C[o['k'], [0, 2]])) > 4 for o in spread):
            spread.append(r)
        if len(spread) >= tried:
            break
    rows = spread
    # The laser knows the trees and cars near the route; the outlines do not.
    reach = np.r_[C[[r['k'] for r in rows]][:, [0, 2]], ends]
    cloud = street_cloud(reach.min(0)-1, reach.max(0)+1)
    for r in rows:
        c = C[r['k']]
        g = street_ground(*c)
        r['above'] = None if g is None else float(c[1]-g)
        m = np.flatnonzero(r['inside'])
        pts = np.concatenate([np.c_[P[m, 0]+.3*P[m, 2], np.full(len(m), b['base']+f*height), P[m, 1]+.3*P[m, 3]] for f in (.3, .6, .9)])
        part = cloud[cloud[:, 1] > (g if g is not None else c[1]-1.9)+.4] if len(cloud) else cloud
        r['clear'] = 1-street_laser(c, pts, part)
        r['q'] = r['q']*r['clear']
    chosen, best = [], np.zeros(len(P))
    first = None
    while rows and len(chosen) < keep:
        gain = [np.maximum(r['q']-best, 0).sum() for r in rows]
        k = int(np.argmax(gain))
        if first is None:
            first = gain[k]
        if gain[k] < .12*first or gain[k] <= 0:
            break
        if chosen and rows[k]['clear'] < .3:      # a side view through the trees adds nothing
            rows.pop(k)
            continue
        r = rows.pop(k)
        best = np.maximum(best, r['q'])
        chosen.append(r)
        # The next one from another side: at least 30 degrees around the building.
        at = np.arctan2(C[r['k'], 0]-b['c'][0], C[r['k'], 2]-b['c'][1])
        rows = [o for o in rows if abs(np.angle(np.exp(1j*(np.arctan2(C[o['k'], 0]-b['c'][0], C[o['k'], 2]-b['c'][1])-at)))) > np.radians(30)]
    views = []
    for r in chosen:
        c = C[r['k']]
        views.append(dict(name=cams[r['k']][0], cam=[round(float(v), 3) for v in c], above=None if r['above'] is None else round(r['above'], 3),
                          yaw=round(r['yaw'], 3), pitch=round(r['pitch'], 3), hfov=round(r['hfov'], 3), fits=r['fits'],
                          dist=round(float(np.hypot(c[0]-b['c'][0], c[2]-b['c'][1])), 1),
                          seen=round(float(area[r['inside']].sum()/area.sum()), 3), frame=round(float(r['q'].sum()), 4),
                          clear=round(r['clear'], 3), lit=None if r['lit'] is None else round(r['lit'], 2), glare=r['glare']))
    return dict(i=b['i'], top=round(top, 2), views=views)


def street_jobs(ids, poses, ground, lift=1.9, far=90., grid=2.5):
    """Jobs of street_study() for the buildings `ids`, in that order."""
    B = street_buildings()
    names = [n for n in poses if ground.get(poses[n][2]) is not None]
    C = np.array([poses[n][0] for n in names]).reshape(-1, 3)
    if len(names):
        C[:, 1] += lift-np.array([ground[poses[n][2]] for n in names])
    cell, taken = defaultdict(list), set()
    for k, c in enumerate(C):
        spot = (int(c[0]//grid), int(c[2]//grid))
        if spot not in taken:           # one position per step of the route
            taken.add(spot)
            cell[int(c[0]//40), int(c[2]//40)].append(k)
    edge = defaultdict(list)
    for b in B.values():
        if b['own']:
            continue
        for x0, z0, x1, z1 in b['seg']:
            for a in range(int(min(x0, x1)//40), int(max(x0, x1)//40)+1):
                for c in range(int(min(z0, z1)//40), int(max(z0, z1)//40)+1):
                    edge[a, c].append((b['i'], x0, z0, x1, z1, b['eave']))
    for i in ids:
        b = B.get(i)
        if b is None:
            yield None
            continue
        r = b['r']+far
        box = [(a, c) for a in range(int((b['c'][0]-r)//40), int((b['c'][0]+r)//40)+1) for c in range(int((b['c'][1]-r)//40), int((b['c'][1]+r)//40)+1)]
        cams = [(names[k], *C[k]) for q in box for k in cell.get(q, ())]
        around = {e for q in box for e in edge.get(q, ()) if e[0] != i}
        yield b, cams, np.array([e[1:] for e in around]).reshape(-1, 5)


def street_plan(ids, poses, ground, lift=1.9, workers=2, far=90., named=()):
    """id -> views for the buildings `ids` (None for an id without an outline).

    A building of `named` that no position sees within `far` is looked for
    again up to FAR_STREET, however small it is in the picture (its `dist`
    tells; the panorama holds 29 pixels per degree, the picture is enlarged).
    """
    jobs = list(street_jobs(ids, poses, ground, lift, far))
    out = {i: None for i, j in zip(ids, jobs) if j is None}
    todo = [j for j in jobs if j is not None]
    todo.sort(key=lambda j: (j[0]['c'][0]//80, j[0]['c'][1]//80))      # neighbours share their tiles
    with Pool(workers) as pool:
        for n, r in enumerate(pool.imap(street_study, todo, 8)):
            out[r['i']] = r['views']
            if n % 500 == 499:
                print(n+1, 'z', len(todo), flush=True)
        again = [i for i in named if i in out and out[i] == []]
        for r in pool.imap(street_study, [(*j, FAR_STREET) for j in street_jobs(again, poses, ground, lift, FAR_STREET) if j is not None]):
            out[r['i']] = r['views']
    return out


def street_view(row):
    """A view of the list as a record: the columns of `cols` in street-views66.json."""
    return dict(zip(('name', 'x', 'y', 'z', 'above', 'yaw', 'pitch', 'hfov', 'fits', 'dist', 'seen', 'frame', 'clear', 'lit', 'glare'), row))


def street_job(job):
    """One part of the street run to a ZIP: the views and their manifest."""
    n, rows, files, out, poses, size = job
    handles, lost, held, gone = {}, [], {}, set()

    def images(name):
        if name not in files or name in gone:
            return None
        if name in held:
            return held[name]
        archive, member = files[name]
        img = None
        for attempt in range(3):
            try:
                if archive not in handles:
                    handles[archive] = ZipFile(archive)
                img = cv2.imdecode(np.frombuffer(handles[archive].read(member), np.uint8), cv2.IMREAD_COLOR)
                break
            except (OSError, BadZipFile) as e:
                handles.pop(archive, None)
                if attempt == 2:
                    lost.append(f'{name}: {e}')
                else:
                    time.sleep(5)
        if img is None:
            gone.add(name)
            if not any(x.startswith(name) for x in lost):
                lost.append(f'{name}: nečitateľný obrázok')
            return None
        held[name] = img
        while len(held) > 3:            # a whole panorama is about 170 MB
            held.pop(next(iter(held)))
        return img
    try:
        result, buf = {}, io.BytesIO()
        with ZipFile(buf, 'w') as z:
            for key, i, why, v in rows:
                if len(lost) >= max(5, .3*len(files)):
                    break       # the Drive is gone, the next run does this part
                if v['name'] not in poses:
                    continue
                c, R, _ = poses[v['name']]
                pano = images(v['name'])
                if pano is None:
                    continue
                img = street_render(pano, R, v['yaw'], v['pitch'], v['hfov'], size)
                grey = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
                # The place of the list came from the same tables; a difference is reported.
                note = dict(id=i, why=why, name=v['name'], cam=[v['x'], v['y'], v['z']], above=v['above'], yaw=v['yaw'], pitch=v['pitch'],
                            hfov=v['hfov'], vfov=round(street_vfov(v['hfov'], size), 3), size=list(size), aspect=round(size[0]/size[1], 4),
                            fits=v['fits'], dist=v['dist'], seen=v['seen'], clear=v['clear'], lit=v['lit'], glare=v['glare'],
                            moved=round(float(np.hypot(c[0]-v['x'], c[2]-v['z'])), 3),
                            sharp=round(float(cv2.Laplacian(grey, cv2.CV_32F).var()), 1), lum=round(float(np.median(grey)), 1))
                result[key] = note
                z.writestr(f'views/{key}.webp', cv2.imencode('.webp', img, [cv2.IMWRITE_WEBP_QUALITY, 86])[1].tobytes())
            z.writestr('result.json', json.dumps(result))
            z.writestr('lost.json', json.dumps(lost))

        def damaged(name):
            try:
                with ZipFile(files[name][0]) as z:
                    try:
                        return cv2.imdecode(np.frombuffer(z.read(files[name][1]), np.uint8), cv2.IMREAD_REDUCED_COLOR_8) is None
                    except BadZipFile:
                        return True
            except (OSError, BadZipFile):
                return False
        if len(lost) < max(5, .3*len(files)) and all(damaged(name) for name in gone):
            for attempt in range(4):
                try:
                    tmp = out/f'.{n}.tmp'
                    tmp.write_bytes(buf.getvalue())
                    tmp.replace(out/f'{n}.zip')
                    break
                except OSError as e:
                    lost.append(f'zápis {n}: {e}')
                    time.sleep(15)
        elif not lost:
            lost.append('časť počká na ďalší beh')
        return n, len(result), lost
    except Exception as e:      # one bad part must not stop the others
        return n, -1, lost+[f'{type(e).__name__}: {e}']


def street_parts(spec, first=None, groups=None):
    """The parts of a street run: [name, [(key, id, group, view)]].

    The parts are cut over the whole list, whole buildings each, and a run
    takes the leading ones: every part that begins within the first `first`
    buildings and within the leading `groups`. So the last part of a short run
    may hold a few buildings more, and a longer run later keeps every finished
    part and only adds new ones.
    """
    parts, begin = [[]], [0]
    for n, b in enumerate(spec['buildings']):
        views = [street_view(v) for v in b['v']]
        if parts[-1] and len(parts[-1])+len(views) > STREET_PART:
            parts.append([])
            begin.append(n)
        parts[-1] += [(f"{b['i']}_{k}", b['i'], b['g'], v) for k, v in enumerate(views)]
    limit = len(spec['buildings']) if first is None else first
    if groups:
        limit = min(limit, next((n for n, b in enumerate(spec['buildings']) if b['g'] not in groups), limit))
    return [[f'street_{k:03d}', q] for k, (q, n) in enumerate(zip(parts, begin)) if q and n < limit]


def street(source, listing, out, first=None, groups=None, skip_bad=False):
    """Street views of the listed buildings from the survey ZIPs, in resumable parts.

    LIST = scripts/street-views66.json (scripts/street66/build_list66.py): the
    buildings by priority, each with its one to three views chosen beforehand
    from the tables of positions by street_study(). Writes street_NNN.zip with
    views/ID_K.webp (1280 x 800, untouched: people and number plates stay, the
    pictures are for the owner's Drive only), result.json and lost.json, and at
    the end HOTOVO.json and manifest.json (all result.json in one).

    result.json per view: `cam` = x, y, z of the camera in the game (x east,
    y up, z south), `above` = its height over the laser ground under it, `yaw`
    (from north over east) and `pitch` in degrees, `hfov`, `vfov`, `size`,
    `aspect`: a level pinhole camera, the optical axis in the middle of the
    picture. scripts/street66/pair.py renders the game with the same camera.
    `first` = only the first N buildings of the list, `groups` = only the
    leading buildings of these priority groups (a reported, b changed in
    v57-v64, c centre, d the rest).
    """
    out.mkdir(parents=True, exist_ok=True)
    spec = json.loads(listing.read_text(encoding='utf-8'))
    size = tuple(spec.get('size', SIZE))
    parts = street_parts(spec, first, groups)
    if not parts:
        print('V zozname nie je žiadna budova pre túto voľbu.', flush=True)
        return False
    files, poses, _, bad = archives(source, tries=3)
    if not poses:
        print('Žiadne panorámy s polohou. Je pripojený Disk a priečinok správny? Spusti znova.', flush=True)
        return False
    if bad and not skip_bad:
        print('Nečitateľné archívy:', ', '.join(bad), flush=True)
        print('Spusti znova; ak je archív naozaj poškodený, pridaj --skip-bad.', flush=True)
        return False
    rows = [r for _, q in parts for r in q]
    missing = sorted({r[3]['name'] for r in rows if r[3]['name'] not in poses})
    print('Budovy', len({r[1] for r in rows}), 'pohľady', len(rows), 'časti', len(parts), 'panorámy, ktoré v archívoch nie sú', len(missing), flush=True)
    todo = []
    for n, part in parts:
        if not (out/f'{n}.zip').exists():
            use = {r[3]['name'] for r in part}
            todo.append((n, part, {k: files[k] for k in use if k in files}, out, {k: poses[k] for k in use if k in poses}, size))
    done = len(parts)-len(todo)
    print('Hotové časti', done, flush=True)
    if todo:                    # the note of a shorter finished run is no longer true
        (out/'HOTOVO.json').unlink(missing_ok=True)
    with Pool(2) as pool:
        for n, count, lost in pool.imap_unordered(street_job, todo):
            done += 1
            print(f'{done}/{len(parts)} · {n}: ' + (f'{count} pohľadov' if count >= 0 else 'CHYBA') + (f' · problémy {len(lost)}: {lost[0]}' if lost else ''), flush=True)
    left = [n for n, _ in parts if not (out/f'{n}.zip').exists()]
    if left:
        print(f'Chýbajú časti {left}, spusti znova', flush=True)
        return False
    got = {}
    for n, _ in parts:
        with ZipFile(out/f'{n}.zip') as z:
            for key, note in json.loads(z.read('result.json')).items():
                got[key] = dict(note, part=n)
    (out/'manifest.json').write_text(json.dumps(dict(size=list(size), views=got)))
    have = {note['id'] for note in got.values()}
    (out/'HOTOVO.json').write_text(json.dumps(dict(buildings=len({r[1] for r in rows}), withView=len(have), views=len(got), planned=len(rows),
                                                  parts=len(parts), first=first, groups=groups, missingPanoramas=len(missing))))
    print(f'Budovy s pohľadom {len(have)} z {len({r[1] for r in rows})}, pohľady {len(got)} z {len(rows)}', flush=True)
    print('HOTOVO', flush=True)
    return True


def main():
    if len(sys.argv) > 1 and sys.argv[1] == 'pack':
        a = argparse.ArgumentParser()
        a.add_argument('works', nargs='+', type=Path)
        a.add_argument('--tone', default='level', choices=['level', 'true', 'raw'])
        o = a.parse_args(sys.argv[2:])
        return pack(o.works, tone=o.tone)
    if len(sys.argv) > 1 and sys.argv[1] == 'town':
        return town(Path(sys.argv[2]), Path(sys.argv[3]))
    if len(sys.argv) > 1 and sys.argv[1] == 'detail':
        a = argparse.ArgumentParser()
        a.add_argument('source', type=Path)
        a.add_argument('list', type=Path)
        a.add_argument('out', type=Path)
        a.add_argument('--ppm', type=int, default=48)
        a.add_argument('--skip-bad', action='store_true')
        o = a.parse_args(sys.argv[2:])
        return sys.exit(0 if detail(o.source, o.list, o.out, ppm=o.ppm, skip_bad=o.skip_bad) else 3)
    if len(sys.argv) > 1 and sys.argv[1] == 'street':
        a = argparse.ArgumentParser()
        a.add_argument('source', type=Path)
        a.add_argument('list', type=Path)
        a.add_argument('out', type=Path)
        a.add_argument('--first', type=int)
        a.add_argument('--groups')
        a.add_argument('--skip-bad', action='store_true')
        o = a.parse_args(sys.argv[2:])
        return sys.exit(0 if street(o.source, o.list, o.out, first=o.first, groups=o.groups, skip_bad=o.skip_bad) else 3)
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
    a.add_argument('--tone', default='level', choices=['level', 'true', 'raw'])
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
        img, share = bake(walls[rec['key']], rec, poses, o.lift, ground, images, tone=o.tone)
        if img is not None:
            cv2.imwrite(str(out/(rec['key']+'.png')), img)
            result[rec['key']] = round(share, 3)
    (o.work/'result.json').write_text(json.dumps(result))
    print('baked', len(result), 'over 85 %', sum(v > .85 for v in result.values()))


if __name__ == '__main__':
    main()
