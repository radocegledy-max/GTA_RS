"""Check the wall of súp. č. 630 in unmerged registered SRF1 drives.
python3 scripts/shop630_runs.py /path/to/units
View 2397_3 is a colour section. Only 2397_0 and 2397_6 have atlas photos.
"""
import json
from pathlib import Path
import sys
import numpy as np


def section(path, plan, bias):
    lo = np.floor((plan.min(axis=0)-4+bias)/80).astype(int)
    hi = np.floor((plan.max(axis=0)+4+bias)/80).astype(int)
    rows = []
    for i in range(lo[0],hi[0]+1):
        for j in range(lo[1],hi[1]+1):
            tile = path/f't_{i}_{j}.npz'
            if tile.exists():
                with np.load(tile,allow_pickle=False) as t:
                    rows.append(t['p'].astype(float))
    return np.concatenate(rows).T


def check(source):
    data = Path(__file__).resolve().parents[1]/'public/data'
    b = next(b for b in json.loads((data/'rs-buildings-3d.json').read_text()) if b['i']==2397)
    plan = np.asarray(b['p'])
    bias = np.asarray(json.loads((data/'rs-wall-alignment.json').read_text())['registration']['bias'])
    # Drive 24 is displaced in height and plan. Use only 25 and 43.
    for run in (25,43):
        x,h,z = section(source/str(run),plan,bias)
        h -= b['yg']+.14
        a,c = plan[6]-plan[1]
        m = np.array([[a,-c],[c,a]])/np.hypot(a,c)
        u,v = ((np.c_[x,z]-plan[1])@m).T
        old = ((plan[3:5]-plan[1])@m)[:,1]
        assert old.min()>1.27
        # The wall strip above the doors does not follow the 1.3 m return.
        strip = (h>3.74)&(h<4.4)&(v>-.3)&(v<1.6)
        for start in range(19,29):
            face = v[strip&(u>start)&(u<start+1)]
            assert len(face)>50 and .32<np.median(face)<.58
        samples = []
        for pos in [7.49,11.44,13.47,17.41,19.43,23.38,25.39,29.37,1.32,2.52,4.52,5.08,21.8,27.26]:
            k = abs(u-pos)<.49
            high = v[k&(h>5.09)&(h<6.57)&(v>-.3)&(v<1.6)]
            lower = v[k&strip]
            assert len(high)>120 and len(lower)>60
            depth = np.median(lower)-np.median(high)
            if pos<6 or pos in (21.8,27.26):
                assert abs(depth)<.06
            else:
                assert .18<depth<.30
                samples.append((depth,len(high)))
        print(run,'upper recesses (cm)',np.rint(np.array(samples)[:,0]*100).astype(int),sum(n for _,n in samples),'returns')
        # Reverse edge 7 for roof details. The second pass is lower by
        # about .4 m, so use 43 for the tops and 25 as a position check.
        a,c = plan[7]-plan[0]
        u,v = ((np.c_[x,z]-plan[0])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T
        for X,Z,top in [(24.5,10,11.11),(19.8,12.25,10.59)]:
            high = h[(abs(u-X)<.84)&(abs(v-Z)<.83)&(h>8.22)]
            assert len(high)>50 and abs(np.percentile(high,99)-top+(run==25)*.38)<.17
        if run==43:
            third = h[(abs(u-14)<1)&(abs(v-1.3)<.97)&(h>8.22)]
            assert len(third)>250 and abs(np.percentile(third,99)-10.36)<.12
            for rail in (27.97,28.51):
                k = (abs(u-rail)<.18)&(v>-.87)&(v<0)&(h>8.3)&(h<9.3)
                assert k.sum()>15 and abs(np.median(u[k])-rail)<.04 and abs(h[k].max()-9.15)<.1


if __name__=='__main__':
    check(Path(sys.argv[1]))
