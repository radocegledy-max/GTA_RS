"""Recheck RS_2383 against the individual registered SRF1 inputs.
Run python3 scripts/service4620_runs.py /path/to/units.
Uses the original outline, never the shortened model or a merged point cloud.
"""
import json
from pathlib import Path
import sys
import numpy as np


def section(path, model, bias):
    plan = np.asarray(model['p'])
    low = np.floor((plan.min(axis=0)-5+bias)/80).astype(int)
    high = np.floor((plan.max(axis=0)+5+bias)/80).astype(int)
    points = []
    for i in range(low[0],high[0]+1):
        for j in range(low[1],high[1]+1):
            tile = path/f't_{i}_{j}.npz'
            if tile.exists():
                with np.load(tile,allow_pickle=False) as t:
                    points.append(t['p'].astype(float))
    x,h,z = np.concatenate(points).T
    dx,dz = plan[5]-plan[2]
    dx,dz = (dx,dz)/np.hypot(dx,dz)
    u,v = ((np.c_[x,z]-plan[2])@np.array([[dx,-dz],[dz,dx]])).T
    return u,v,h-model['yg']-.14


def check(source):
    data = Path(__file__).resolve().parents[1]/'public/data'
    b = next(b for b in json.loads((data/'rs-buildings-3d.json').read_text()) if b['i']==2383)
    bias = np.asarray(json.loads((data/'rs-wall-alignment.json').read_text())['registration']['bias'])
    old = np.linalg.norm(np.subtract(b['p'][5],b['p'][2]))
    end,edge = {},{}
    for run in (43,25,24):
        u,v,h = section(source/str(run),b,bias)
        # Longitudinal position and top of the end wall, excluding isolated returns.
        band = (v>.3)&(v<11.5)&(u>36.5)&(u<37.8)&(h>(11.9 if run==24 else 7.5))
        assert band.sum()>120
        end[run] = np.median(u[band])
        edge[run] = np.percentile(h[band],98)
        print(f'{run}: end {end[run]:.3f}, top {edge[run]:.3f} m ({band.sum()} points)')
        if run==24:
            # This run is high AND displaced in plan. Use a relative elevation
            # only for the visible half of the T pair on the orthomosaic.
            dh = edge[24]-edge[43]
            du = end[24]-end[43]
            assert 4.0<dh<4.4 and .48<du<.73
            raised = (abs(u-du-11.53)<2)&(abs(v-5.84)<1.3)&(h>13)
            assert raised.sum()>=8
            peak = np.percentile(h[raised],95)-dh
            print(f'24 relative T top {peak:.3f} m, offsets {du:.3f} m and {dh:.3f} m')
            assert abs(peak-9.49)<.14
            continue
        assert abs(end[run]-36.85)<.05 and 2.73<old-end[run]<2.84
        if run==43:
            assert abs(edge[43]-8.48)<.1
        # Compare each bay with the unbroken wall strip directly above it.
        face = (u>35.9)&(u<37.13)&(v>.12)&(v<12)
        for offset,width in [(1.46,2.32),(4.32,2.36),(6.98,2.08),(9.36,1.26)]:
            k = face&(abs(v-(12.2-offset))<width*.4)
            low,middle,high = [u[k&(h>a)&(h<c)] for a,c in [(2,3.3),(4.2,5),(5.5,7.25)]]
            assert min(map(len,[low,middle,high]))>=8
            reference = np.median(middle)
            assert abs(reference-36.85)<.055
            assert reference-np.median(low)>.04 and reference-np.median(high)>.10
        # Independent views of the narrow upright. Run 25 clips the top.
        pole = (abs(u-2.03)<.9)&(abs(v-7.84)<.9)&(h>12)
        assert pole.sum()>=6
        print(f'{run}: two rows of four recesses, narrow high return {h[pole].max():.3f} m')
        if run==43:
            head = (abs(u-19.08)<.85)&(abs(v+.57)<.85)&(h>8.5)
            stub = (abs(u-33.91)<.5)&(abs(v-6.43)<.5)&(h>9)
            assert abs(np.percentile(h[pole],98)-12.99)<.08
            assert head.sum()>800 and abs(np.percentile(h[head],99.5)-10.16)<.10
            assert stub.sum()>=7 and abs(np.percentile(h[stub],98)-10.37)<.09


if __name__=='__main__':
    check(Path(sys.argv[1]))
