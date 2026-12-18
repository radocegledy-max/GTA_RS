"""Check B. Bartóka 8/20 against the original per-run SRF1 arrays."""
import json
from pathlib import Path
import sys
import numpy as np

root = Path(sys.argv[1])
data = Path(__file__).resolve().parents[1] / 'public' / 'data'
b = next(b for b in json.loads((data / 'rs-buildings-3d.json').read_text()) if b['i']==2128)
p = np.array(b['p'])
for run in (25,26,43):
    tiles = []
    for i in (-4,-3):
        with np.load(root / str(run) / f't_{i}_1.npz',allow_pickle=False) as t:
            tiles.append(np.c_[t['p'], t['rgb']])
    x,h,z,r,g,blue = np.concatenate(tiles).T
    h = h - b['yg'] - .14
    def axes(j):
        a,c = p[(j+1)%6]-p[j]
        a,c = np.array([a,c])/np.hypot(a,c)
        X,Z = x-p[j,0],z-p[j,1]
        return X*a+Z*c,Z*a-X*c
    # The return of the middle projecting course is about half a metre
    # higher in 43 than in 25 and 26. Check the same offset at the eave.
    u,v = axes(4)
    k = (u>3)&(u<20.7)&(abs(v)<1)&(h>10)&(h<13.9)
    d = v-np.polyval(np.polyfit(u[k],v[k],1),u)
    def projecting_course(lo,hi):
        sel = (u>3)&(u<20.7)&(abs(d)<.6)&(h>lo)&(h<hi)
        levels = np.unique(h[sel])
        return max(levels,key=lambda y:np.median(d[sel&(h==y)]) if (sel&(h==y)).sum()>16 else -1)
    offset = .52 if run==43 else 0
    middle,eave = projecting_course(7.44,8.48),projecting_course(12.45,13.43)
    print(run,'projecting courses',round(float(middle),2),round(float(eave),2))
    assert abs(middle-7.77-offset)<.15 and abs(eave-12.77-offset)<.16
    h -= offset
    # The fourth small opening sits to the right of the upper window.
    if run in (26,43):
        center = (abs(u-16.73)<.26)&(h>.3)&(h<1.38)&(abs(v)<.8)
        flank = (abs(abs(u-16.73)-.91)<.2)&(h>.3)&(h<1.38)&(abs(v)<.8)
        assert min(center.sum(),flank.sum())>32
        assert np.median(d[center]) < np.median(d[flank])-.09
        assert np.mean((r+g+blue)[center]) < .79*np.mean((r+g+blue)[flank])
    u,v = axes(0)
    def trace(a,c,dx,dz,lo,hi):
        return h[(abs(u-a)<dx)&(abs(v+c)<dz)&(h>lo)&(h<hi)]
    main = trace(13.02,22.99,.86,.61,16.62,17.81)
    assert len(main)>50 and abs(np.percentile(main,95)-17.66)<.16
    if run==26:
        short = trace(4.13,11.45,.54,.42,15.51,16.5)
        assert short.size>60 and abs(np.percentile(short,95)-16.34)<.14
    for a,c,top,seen in [(8.08,1.2,18.55,(26,43)),(7.79,12.58,18.55,(26,)),
                         (14.68,21.02,18.44,(25,43)),(13.84,23.01,18.84,(43,))]:
        if run in seen:
            rod = trace(a,c,.15,.15,17.75,19)
            assert len(rod)>=4 and np.ptp(rod)>.19 and abs(max(rod)-top)<.17
