"""Cross-check the lantern, slab edges and freestanding stacks in the SRF1 pass tiles.

Run python3 scripts/hurbanova2629_runs.py /path/to/units
"""
import sys
import json
from pathlib import Path
import numpy as np

source = Path(sys.argv[1])
data = Path(__file__).resolve().parents[1] / 'public' / 'data'
b = next(m for m in json.loads((data/'rs-buildings-3d.json').read_text()) if m['i']==2105)
a,c = np.array(b['p'])[3]
dx,dz = np.array(b['p'])[0]-[a,c]
length = np.hypot(dx,dz)


def measurements(run):
    tiles = []
    for i in [3,4]:
        for j in [-3,-2]:
            tile = source / str(run) / f't_{i}_{j}.npz'
            if tile.exists():
                with np.load(tile,allow_pickle=False) as t:
                    tiles.append(t['p'])
    x,y,z = np.concatenate(tiles).astype(float).T
    return ((x-a)*dx+(z-c)*dz)/length, ((z-c)*dx-(x-a)*dz)/length, y-b['yg']-.14


for run in (30,44,47):
    u,d,h = measurements(run)
    # Use the same visible rim in each pass to compare lantern heights.
    mask = (u>3)&(u<22)&(np.abs(d+22.21)<1.17)&(h>8)
    rim = np.percentile(h[mask],99)
    lantern = (u>2.7)&(u<6.9)&(d<0)&(d> -15)&(h>rim+.36)
    print(run,'lantern',lantern.sum(),'rim',round(rim,2),'peak',round(h[lantern].max(),2))
    assert lantern.sum()>=20 and abs(h[lantern].max()-rim-2.13)<.27
    if run==30:
        assert abs(np.median(d[lantern])+13.11)<.18
        continue
    if run==44:
        assert abs(np.median(d[lantern])+.25)<.2
        # The gable at the street end is solid. All points lie under
        # its pitched boundary, allowing for the 16 cm voxel spacing.
        limit = 12.32-np.abs(u[lantern]-4.75)*2.02/1.91
        assert np.percentile(h[lantern]-limit,97)<.25
        for direction,target in [(d,.64),(-d-22.21,.84),(-u,.84)]:
            face = (h>8.52)&(h<9.21)&(np.abs(direction)<1.1)
            lip = (h>10.01)&(h<10.21)&(np.abs(direction)<1.1)
            assert face.sum()>350 and abs(np.median(direction[face])-target)<.13
            assert np.median(direction[face])-np.median(direction[lip])>.48
        for axis in (13.81,16.74,19.65):
            branch = (np.abs(u-axis)<1.05)&(d>.42)&(d<2.31)&(h>6.36)&(h<7.64)
            assert branch.sum()>44 and np.ptp(d[branch])>1.3
    # Pass 47 is shifted in plan. Compare its independent horizontal
    # sections, not their absolute elevations, to the closer pass 44.
    circles = ([(13.81,3.39,.815),(16.74,3.36,.779),(19.65,3.28,.823)] if run==44 else
               [(12.59,3.01,.736),(15.55,2.95,.741),(18.36,2.90,.786)])
    for index,(U,D,R) in enumerate(circles):
        rho = np.hypot(u-U,d-D)
        side = (rho<1.24)&(h>4)&(h<19.7)
        error = np.percentile(np.abs(rho[side]-R),75)
        print(run,index+1,'shaft',side.sum(),'P75 error',round(error,3))
        assert side.sum()>130 and error<.19 and np.ptp(h[side])>10
        if run==44:
            top = h[(rho<1.22)&(h>20)]
            assert len(top)>50 and abs(max(top)-[21.71,21.71,21.87][index])<.12
