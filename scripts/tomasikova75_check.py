"""Tomášikova 396/1. Check the stack on four separate SRF1 pass extracts.

python3 scripts/tomasikova75_check.py PATH_TO_UNITS

XYZ uses registered world coordinates in PATH_TO_UNITS/<pass>/t_*_*.npz['p'].
The local offsets are for comparing these sections only.
"""
import json
from pathlib import Path
import sys
import numpy as np


def section(path, b):
    p = np.asarray(b['p'])
    tx, tz = (p[1]-p[0])/np.linalg.norm(p[1]-p[0])
    samples = []
    for f in sorted(path.glob('t_*.npz')):
        with np.load(f, allow_pickle=False) as arrays:
            x, y, z = arrays['p'].astype(float).T
        x -= p[0,0]
        z -= p[0,1]
        u, v = x*tx+z*tz, z*tx-x*tz
        keep = (u>-.5)&(u<12.5)&(v>-16)&(v<3)
        if keep.any():
            samples.append(np.c_[u[keep],v[keep],y[keep]-b['yg']-.14])
    return np.vstack(samples).T


def check(path):
    records = json.loads(Path('public/data/rs-buildings-3d.json').read_text())
    b = next(r for r in records if r['i']==4542)
    for n, du, dv, dy in [(36,.19,-.02,-.11),(50,.77,.20,-.11),
                          (52,.62,.20,1.33),(54,.14,.05,1.43)]:
        u,v,h = section(path/str(n), b)
        u -= du
        v -= dv
        h += dy
        wall = (h>9)&(h<9.8)
        front = (u>.3)&(u<9.2)
        assert abs(np.median(v[wall&front&(abs(v)<.5)])) < .07
        # Run 52 does not show enough of the side wall to check its shift.
        if n!=52:
            side = (v<-2)&(v>-13)&(abs(u-10.83)<.5)
            assert abs(np.median(u[wall&side])-10.83) < .08
        cornice = front&(v>.12)&(v<.77)&(h>8.6)&(h<10.82)
        assert abs(np.median(h[cornice])-10.32) < .10
        x = (u-7.84)*.731354-(v+3.15)*.681998
        z = (u-7.84)*.681998+(v+3.15)*.731354
        near = (abs(x)<1.1)&(abs(z)<.5)
        body = near&(h>13)&(h<13.68)
        cap = near&(h>13.7)&(h<14.19)
        flue = near&(h>14.27)&(h<15.15)
        assert body.sum()>=12 and cap.sum()>=7 and flue.sum()>=2
        assert np.median(abs(z[body]-.04))<.15
        assert np.median(abs(z[cap]))<.13
        assert np.quantile(x[cap],.9)-np.quantile(x[cap],.1)>.55
        assert abs(np.median(x[flue])-.49)<.13
        assert np.median(abs(z[flue]-.07))<.09
        assert 14.32<h[flue].max()<14.91
        print(n, dict(body=int(body.sum()), cap=int(cap.sum()), flue=int(flue.sum()),
                      tip=round(float(h[flue].max()),2)))


if __name__=='__main__':
    check(Path(sys.argv[1]))
