"""Sections of the 2026 ground scan through the house Tehlova 12 (building 1635).

Prints the numbers kept in src/data/house1635-60.json: wall lines, gable
envelopes (roof slopes and ridges), the annex, and an occupancy grid of every
wall in which openings show as holes. Reads public/scan-tiles only.
Usage: python3 scripts/house60/measure1635.py [path to dtm.npy]
(the DMR 5.0 raster is not in the repository; without it the zero of the data
file, 1.68, is used).
"""
import gzip, json, struct, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
T = ROOT/'public/scan-tiles'
H = struct.Struct('<4sI7f')
data = json.loads((ROOT/'src/data/house1635-60.json').read_text(encoding='utf-8'))
o, d, n = (np.array(data['frame'][k]) for k in 'odn')


def load(x0, z0, x1, z1):
    idx = json.loads((T/'index.json').read_text())
    bias = json.loads((ROOT/'public/data/rs-wall-alignment.json').read_text())['registration']['bias']
    reg = json.loads((ROOT/'src/data/scan-registration.json').read_text())['tiles']
    out = []
    for t in idx['tiles']:
        if t['cx']+41 < x0 or t['cx']-41 > x1 or t['cz']+41 < z0 or t['cz']-41 > z1:
            continue
        raw = gzip.open(T/t['file']).read()
        _, m, ox, oy, oz, sx, sy, sz, _ = H.unpack(raw[:H.size])
        p = raw[H.size:]
        q = np.frombuffer(p, '<u2', 3*m).reshape(3, m)
        x, y, z = [lo+np.cumsum(c, dtype=np.uint16)*(s/65535.) for c, lo, s in zip(q, (ox-bias[0], oy, oz-bias[1]), (sx, sy, sz))]
        r = reg.get(t['file'])
        if r:
            y = y-np.frombuffer(gzip.decompress((ROOT/'public/scan-registration'/(r['key'][:20]+'.bin.gz')).read_bytes()), '<i2')/100.
        rgb = np.frombuffer(p, 'u1', 3*m, 6*m).reshape(3, m).T
        k = (x >= x0) & (x <= x1) & (z >= z0) & (z <= z1)
        out.append(np.c_[x[k], y[k], z[k], rgb[k]])
    return np.vstack(out)


P = load(-1450, 765, -1385, 830)
s = (P[:, 0]-o[0])*d[0]+(P[:, 2]-o[1])*d[1]
t = (P[:, 0]-o[0])*n[0]+(P[:, 2]-o[1])*n[1]
zero = data['zero']
if len(sys.argv) > 1:
    dtm = np.load(sys.argv[1])
    g = dtm[((P[:, 2]+2060)/.5).round().astype(int), ((P[:, 0]+3300)/.5).round().astype(int)]-252.217
    zero = float(np.median(g[(s > -12) & (s < 24) & (t > -14) & (t < 16)]))
h = P[:, 1]-zero
print('points', int(((s > -12) & (s < 24) & (t > -14) & (t < 16)).sum()), 'zero', round(zero, 2))


def peak(name, a, lo, hi, m):
    c, e = np.histogram(a[m], bins=np.arange(lo, hi, .1))
    print(f'{name}: wall line at {e[c.argmax()]+.05:.2f} ({c.max()} points)')


peak('south wall of the west block, s', s, 9, 11.2, (t > -4.2) & (t < 0) & (h > 1) & (h < 9))
peak('south wall of the east block, s', s, 5.8, 8, (t > 1) & (t < 8) & (h > 4.2) & (h < 9))
peak('east gable, t', t, 7.5, 9.5, (s > .5) & (s < 6.3) & (h > 4) & (h < 9))
peak('west gable, t', t, -5.5, -3.5, (s > .5) & (s < 9.8) & (h > 1) & (h < 9))
peak('north wall, s', s, -1.5, 1, (t > -4) & (t < 8) & (h > 4) & (h < 9))
peak('annex south, s', s, 13, 15.5, (t > 4) & (t < 9.5) & (h > .8) & (h < 3.6))
peak('annex west, t', t, 3.5, 5.5, (s > 8) & (s < 13.8) & (h > .8) & (h < 3.6))
peak('annex east, t', t, 8, 10.5, (s > 7.5) & (s < 13.8) & (h > .8) & (h < 3.6))


def envelope(name, m, a, r0, r1, b):
    fit = []
    for lo, hi in ((a, r0), (r1, b)):
        xs, ys = [], []
        for c in np.arange(lo, hi, .25):
            k = m & (s >= c) & (s < c+.25)
            if k.sum() > 2:
                xs.append(c+.125)
                ys.append(h[k].max())
        fit.append(np.polyfit(xs, ys, 1))
    (k1, q1), (k2, q2) = fit
    r = (q2-q1)/(k1-k2)
    print(f'{name}: {k1:.3f}*s+{q1:.2f} and {k2:.3f}*s+{q2:.2f}, ridge at s {r:.2f}, h {k1*r+q1:.2f}')


envelope('west gable', (t > -4.6) & (t < -3.5) & (h > 9), -.5, 4.0, 4.4, 10.6)
envelope('east gable', (t > 8.3) & (t < 9.2) & (h > 9), -.2, 3.5, 3.9, 7.1)


def grid(name, a, m, lo, hi):
    c, _, _ = np.histogram2d(h[m], a[m], bins=[np.arange(.5, 12.5, .22), np.arange(lo, hi+.25, .25)])
    print(f'\n{name}: columns {lo} .. {hi} by 0.25 m, rows by 0.22 m')
    for i in range(c.shape[0]-1, -1, -1):
        print(f'{.5+i*.22:5.2f} '+''.join('#' if v >= 2 else '+' if v else '.' for v in c[i]))


grid('south wall of the west block (along t)', t, (s > 10.0) & (s < 10.7) & (t > -4.6) & (t < .8), -4.5, .75)
grid('south wall of the east block (along t)', t, (s > 6.5) & (s < 7.2) & (t > .3) & (t < 9.2), .25, 9.25)
grid('east gable (along s)', s, (t > 8.4) & (t < 9.1) & (s > 0) & (s < 7.3), 0, 7.25)
grid('west gable (along s)', s, (t > -4.5) & (t < -3.6) & (s > 0) & (s < 10.8), 0, 10.75)
grid('north wall (along t)', t, (s > .1) & (s < .9) & (t > -4.6) & (t < 9.2), -4.5, 9.25)
grid('annex south (along t)', t, (s > 14.0) & (s < 14.7) & (t > 4) & (t < 9.8), 4, 9.75)
grid('annex west (along s)', s, (t > 4.4) & (t < 5.2) & (s > 6.9) & (s < 14.7), 6.75, 14.75)
