"""Recheck the roof enclosure and two slender columns in registered SRF1.

Use the original view 2405_22 as a metric frame. Loading uncapped returns
here is for local geometry verification only. No audit files are written.
"""
import numpy as np
from audit_returns import DATA, audit, read


def measure():
    model = next(q for q in read(DATA/'rs-buildings-3d.json') if q['i'] == 2405)
    x, z = model['p'][22]
    a, c = model['p'][23]
    length = np.hypot(a-x, c-z)
    dx, dz = (a-x)/length, (c-z)/length
    origin = model['yg'] + .14
    chunks = []

    def observe(_, xx, yy, zz):
        chunks.append(np.array([(xx-x)*dx+(zz-z)*dz, (xx-x)*dz-(zz-z)*dx, yy-origin]))

    audit([dict(id=2405, p=model['p'], top=None, baseY=origin)], observe)
    u, v, h = np.hstack(chunks)
    # Each edge must be supported along most of its actual length.
    for along, lo, hi, across, centre, top in [
        (u, 19.8, 32.5, v, 9.41, 19.04),
        (v, 10.1, 16.1, u, 31.23, 20.48),
        (u, 21.7, 25.4, v, 16.62, 20.48),
        (u, 25.8, 30.9, v, 16.12, 20.48),
    ]:
        mask = (along>lo)&(along<hi)&(abs(across-centre)<.34)&(h>17.61)&(h<20.85)
        coverage = len(np.unique(np.floor((along[mask]-lo)*2)))/(2*(hi-lo))
        crest = np.percentile(h[mask], 95)
        assert coverage > .84 and abs(crest-top)<.22, (lo, hi, coverage, crest)
        print(f'Edge {lo:.1f}–{hi:.1f}, {mask.sum()} samples, p95 {crest:.2f} m')
    for x, z, tip in [(22.8, 9.15, 32.32), (24.24, 9.11, 30.72)]:
        mask = (np.hypot(u-x, v-z)<.37)&(h>22)
        assert mask.sum()>=30 and abs(h[mask].max()-tip)<.1
        assert np.unique(np.floor(h[mask])).size>=8
        print(f'Axis {x:.2f}, {z:.2f}, {mask.sum()} samples, top {h[mask].max():.2f} m')


if __name__ == '__main__':
    measure()
