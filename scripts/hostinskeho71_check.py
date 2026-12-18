"""Cross-check seven uprights in two separate source extracts.

Run python3 -B scripts/hostinskeho71_check.py PATH_TO_UNITS, where the
per-pass t_*.npz files store registered world coordinates in p[:, (x,y,z)].
"""
import json
from pathlib import Path
import sys
import numpy as np


def check(path):
    records=json.loads(Path('public/data/rs-buildings-3d.json').read_text())
    b=next(r for r in records if r['i']==3208)
    rods=[(-2.61,353.74,10.26),(-2.69,350.94,9.78),(4.25,358.08,8.98),
          (11.46,362.10,8.98),(17.34,365.62,8.98),(1.87,341.92,8.66),(5.25,335.93,8.34)]
    # Mutual registration is used only to compare the same local columns.
    # No point from run 24 defines a height or position in the city.
    for n,dx,dz,dy in [(20,0,0,0),(24,.88,.62,5.0)]:
        clouds=[]
        for i in [-1,0]:
            f=path/str(n)/f't_{i}_4.npz'
            with np.load(f,allow_pickle=False) as data:
                clouds.append(data['p'].astype(float))
        x,h,z=np.vstack(clouds).T
        h-=b['yg']+.14+dy
        count=0
        for u,v,tip in rods:
            d=np.hypot(x-u-dx,z-v-dz)
            m=(d<.27)&(h>tip-(2.54 if tip>9 else 1.53))
            levels=np.unique(h[m])
            assert len(levels)>=7 and np.diff(levels).max()<.17
            assert np.ptp(levels)>.94
            assert np.hypot(x[m].mean()-u-dx,z[m].mean()-v-dz)<.10
            assert abs(levels.max()-tip)<(.01 if n==20 else .33)
            count+=int(m.sum())
        print(n,len(rods),'uprights,',count,'returns')


if __name__=='__main__':
    check(Path(sys.argv[1]))
