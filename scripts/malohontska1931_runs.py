"""Street side of Malohontská 1931/16A, checked against atlas keys 2396_1 and 2396_2.
python3 scripts/malohontska1931_runs.py /path/to/units
"""
import json
from pathlib import Path
import sys
import numpy as np


def check(source):
    data = Path(__file__).resolve().parents[1]/'public/data'
    b = next(b for b in json.loads((data/'rs-buildings-3d.json').read_text()) if b['i']==2396)
    plan = np.asarray(b['p'])
    for run in (25,43):
        # Both photographed faces are inside the same registered tile.
        with np.load(source/str(run)/'t_-6_0.npz',allow_pickle=False) as t:
            x,h,z = t['p'].astype(float).T
            red,green,blue = t['rgb'].astype(float).T
        h -= b['yg']+.14

        def edge(i):
            a,c = plan[i+1]-plan[i]
            return ((np.c_[x,z]-plan[i])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T

        u,v = edge(1)
        low = (h>.9)&(h<3.12)&(v>-.3)&(v<.35)
        colour = low&(red>145)&(green<85)&(blue<100)
        tint = (u>2.6)&(u<7.2)&colour
        assert tint.sum()>225 and ((u>8.5)&(u<11.2)&colour).sum()<25
        strip = (u>2)&(u<13.2)&(v>-1.2)&(v<1.2)
        glass,wall,upper = [np.median(v[strip&(abs(h-y)<.29)]) for y in [2,3.8,5.25]]
        print(run,int(tint.sum()),'red returns, offsets',np.round([glass,wall,upper],3))
        assert .38<wall-glass<.52 and .14<wall-upper<.25
        if run==43:
            u,v = edge(2)
            inside = (v>.12)&(v<.76)
            for x0,y0,halfW,halfH in [(3.49,3.91,.083,.46),(5.05,3.91,.08,.46),
                                     (4.25,4.44,.63,.08),(4.25,3.34,.63,.08)]:
                frame = inside&(abs(u-x0)<halfW)&(abs(h-y0)<halfH)
                assert frame.sum()>15 and np.median(green[frame])<185
            centre = inside&(abs(u-4.25)<.5)&(abs(h-3.91)<.32)
            assert centre.sum()>60 and np.median(green[centre])>210
            assert .6<np.median(v[centre])<.7


if __name__=='__main__':
    check(Path(sys.argv[1]))
