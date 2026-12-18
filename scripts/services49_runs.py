"""Recheck front openings, the banner rectangle, roof rods and side panel.

Usage: python3 scripts/services49_runs.py /path/to/units
Read the SRF1 pass tiles in place. Keep their two vertical datums separate.
"""
from pathlib import Path
import json
import sys
import numpy as np

source = Path(sys.argv[1])
data = Path(__file__).resolve().parents[1] / 'public' / 'data'
models = {b['i']: b for b in json.loads((data/'rs-buildings-3d.json').read_text())}
for number in (2360,2364):
    b = models[number]
    p = np.array(b['p'])[[14,15,20,1] if number==2360 else [4,5,14,15]]
    for run in (41,42,24):
        tiles = []
        for j in (5,6):
            tile = source / str(run) / f't_-5_{j}.npz'
            if not tile.exists():
                continue
            with np.load(tile,allow_pickle=False) as t:
                tiles.append(np.c_[t['p'],t['rgb']])
        x,y,z,r,g,blue = np.concatenate(tiles).astype(float).T
        height = y-b['yg']-.14

        def local(edge):
            a,c = p[edge]
            dx,dz = p[(edge+1)%4]-p[edge]
            length = np.hypot(dx,dz)
            return ((x-a)*dx+(z-c)*dz)/length, ((z-c)*dx-(x-a)*dz)/length

        if run==24:
            # Run 24 is displaced vertically. Only use cross-wall
            # measurements of the river elevation at the observed end.
            u,v = local(2)
            inside = (np.abs(v)<.55)&(height>8.5)&(height<14.8)
            strip = v[inside&(u>7.23)&(u<9.78)]
            piers = v[inside&(((u>5)&(u<6))|((u>11)&(u<12.5)))]
            depth = np.median(piers)-np.median(strip)
            assert len(strip)>200 and .13<depth<.47
            print(number,run,'rear recess',len(strip),round(depth,2))
            continue
        datum = ({41:2,42:2.16} if number==2360 else {41:1.85,42:2.17})[run]
        h = height-datum
        u,v = local(0)
        near = (u>0)&(u<13.36)&(v>1.3)&(v<4)
        assert abs(np.percentile(h[near],5))<.19
        parapet = np.percentile(h[(u>8)&(u<13.36)&(np.abs(v)<.8)],99)
        assert abs(parapet-(8.83 if number==2360 else 8.96))<.2
        lights = [(2.44,2.1,3.3),(4.27,2.1,3.3),(8.21,6,7.2)] if number==2360 else [(2.57,1.8,3.4)]
        rgb = np.c_[r,g,blue]
        for center,lo,hi in lights:
            strip = (h>lo)&(h<hi)&(np.abs(v)<.5)
            middle = strip&(np.abs(u-center)<.25)
            jamb = strip&(np.abs(u-center)>.7)&(np.abs(u-center)<.97)
            assert middle.sum()>8 and np.median(v[middle])<np.median(v[jamb])
            assert np.median(rgb[middle])+12<np.median(rgb[jamb])
        if number==2360:
            s,d = local(3)
            wall = (s>2)&(s<24)&(np.abs(d)<1.1)
            panel = wall&(h>2.32)&(h<7.42)&(d>.3)
            above = wall&(h>7.59)&(h<8.23)
            projection = np.median(d[panel])-np.median(d[above])
            assert panel.sum()>4000 and .88<projection<1.17
            print(number,run,'raised panel',panel.sum(),round(projection,2))
        else:
            area = (u>7.5)&(u<13.36)&(np.abs(v)<.21)&(h>2.9)&(h<8.5)
            banner = area&(blue-r>24)
            edges = np.r_[np.percentile(u[banner],[1,99]),np.percentile(h[banner],[1,99])]
            assert banner.sum()>1100 and np.max(np.abs(edges-[7.87,13.25,3.72,8.16]))<.19
            print(number,run,'banner',banner.sum(),edges.round(2))
            for side,axis,v0,tip in [(0,2.5,-.27,10.4),(0,10.45,-.3,10.24),
                                      (1,5.87,.35,9.76),(1,19.58,.26,9.76),(3,19.18,-.21,9.76)]:
                # The two near tips are clear in both views. The
                # lower side tips are clipped in one view each.
                if (side==1 and run==42) or (side==3 and run==41):
                    continue
                s,d = local(side)
                points = h[(np.abs(s-axis)<.17)&(np.abs(d-v0)<.18)&(h>9)]
                assert len(points)>=4 and np.ptp(points)>.45 and abs(points.max()-tip)<.17
                print('rod',side,axis,len(points),round(points.max(),2))
