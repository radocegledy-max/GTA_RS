"""Recompute the crowns from per-pass SRF1 inputs without modifying them.

Run python3 scripts/court_trees67_check.py /path/to/units.
Each tree axis comes from the registered colour cloud and GKÚ/NLC
orthophoto. The estimated axes are not property or land survey points.
The two visible trunk locations at 3079 can be checked in three passes.
"""
import json
from pathlib import Path
import sys
import numpy as np


source = Path(sys.argv[1])
data = Path(__file__).resolve().parents[1] / 'public/data'
models = {b['i']: b for b in json.loads((data/'rs-buildings-3d.json').read_text())}
bias = np.asarray(json.loads((data/'rs-wall-alignment.json').read_text())['registration']['bias'])

# x, z, search radius, observed P99 above the building datum
crowns = {
    (1286,48): [(-787.85,383.35,3.8,19.27),(-777.78,384.21,4,18.31),(-767.68,391.58,4,16.87)],
    (1282,48): [(-725.5,375.83,4,15.37),(-707.17,331.83,4.4,17.45),(-706.18,344.55,3.8,20.01),
                (-702.05,347.75,4.1,20.17),(-692.25,373.65,4.4,17.77),(-689.83,398.83,4.3,17.29)],
    (3082,39): [(-378.17,703.83,3.8,12.63),(-369.17,703.17,3.6,14.39),(-347.72,682.15,5.7,21.59),
                (-333.5,670.83,4.6,20.63),(-331.83,664.5,3.8,12.63),(-325.83,708.17,4.5,18.71),
                (-325.17,687.5,4.5,13.75),(-321.17,688.17,3.6,14.23),(-310.83,671.5,4.8,18.07)],
    # Check the three best exposed crowns separately in pass 40.
    (3082,40): [(-369.17,703.17,3.6,14.39),(-347.72,682.15,5.7,21.91),(-333.5,670.83,4.6,21.11)],
    (1608,40): [(-706.17,461.83,4.21,13.98),(-701.15,456.50,5.75,14.78),
                (-696.38,446.75,4.80,16.38)],
    (1608,48): [(-701.15,456.50,5.75,14.78),(-696.38,446.75,4.80,16.06)],
    (1610,40): [(-751.5,560.83,3.6,12.59),(-745.5,542.5,4.3,11.95),
                (-737,523.2,4.2,11.31),(-733.5,508.83,4.2,13.07)],
    (1610,48): [(-751.5,560.83,3.6,12.43),(-745.5,542.5,4.3,11.63),
                (-737,523.2,4.2,11.15),(-733.5,508.83,4.2,13.07)],
    (1628,40): [(-649.83,530.83,3.5,19.58)],
    (1628,48): [(-649.83,530.83,3.5,19.58)],
    (2151,20): [(-62.8,269.8,6,20.01),(-65.6,276.8,5.5,19.79),(-69.4,282.7,5.1,17.6)],
    (2070,20): [(-67.45,296.55,5.5,14.74)],
    (3079,16): [(-10.1,169.7,6.6,17.08),(-4.95,174.89,3.8,14.43),(2.96,175.02,3.8,11.48)],
    (3174,20): [(148.3,24.8,3.7,12.3),(146.6,29,2.1,17.98)],
    (5053,30): [(135.5,-255,3.6,20.77)],
    (2473,17): [(392.25,-136.1,4.6,14.99),(390.45,-128.6,4.3,14.03),(384.5,-126.25,3.6,14.03)],
    (5434,30): [(369.7,-252.55,5.9,11.98)],
    (2160,15): [(112.75,532.28,4.4,10.56),(105.18,538.57,6.1,14.72)],
    (1428,49): [(-1127.69,746.76,6.0,12.68)],
    (1503,48): [(-809.45,667.8,4.82,17.21)],
    # 5018. Only 32 fully captures the stem. Report the other two
    # profiles separately, without mixing their vertical datums.
    (5018,32): [(-206.68,-684.0,6.55,20.16)],
    (5018,31): [(-206.68,-684.0,6.55,20.48)],
    (5018,28): [(-206.68,-684.0,6.55,21.92)],
    (1448,48): [(-772.58,539.62,6.8,14.38)],
    (1034,10): [(-1382.77,366.58,6.1,10.97)],
    (3086,39): [(-313.67,627.84,6.25,14.82),(-307.2,629.49,4.35,14.18)],
    # Same three positions in two independent surveys. Pass 48 sees
    # the north side and the complete outline of the first tree.
    (3046,40): [(-639.51,448.97,6.25,14.98),(-646.59,445.56,4.4,14.02),
                (-622.18,468.34,4.2,17.38)],
    (3046,48): [(-639.51,448.97,6.25,14.66),(-646.59,445.56,4.4,13.86),
                (-622.18,468.34,4.2,17.38)],
    (4637,28): [(-584.85,-422.78,5.25,14.12),(-579.06,-417.78,6.6,15.88)],
    (1059,10): [(-1170.24,255.6,5.4,18.28)],
    (1061,10): [(-1164.42,243.15,5.45,15.86),(-1154.23,254.17,3.8,24.34),
                (-1158.68,260.15,4,19.86)],
    (1828,49): [(-1277.22,822.63,4.05,20.11),(-1281.01,820.22,5.65,17.91)],
    (5043,47): [(133.8,-202.3,7.6,19.84),(159.3,-207.4,6.8,16.16)]
}


def samples(unit, row, datum):
    limits = np.array([[x-r,z-r,x+r,z+r] for x,z,r,_ in row])
    low = np.floor((limits[:,:2].min(axis=0)+bias)/80).astype(int)
    high = np.floor((limits[:,2:].max(axis=0)+bias)/80).astype(int)
    points = []
    for i in range(low[0],high[0]+1):
        for j in range(low[1],high[1]+1):
            path = source/str(unit)/f't_{i}_{j}.npz'
            if path.exists():
                with np.load(path,allow_pickle=False) as t:
                    points.append(t['p'].astype(float))
    x,h,z = np.concatenate(points).T
    return x,z,h-datum


total = 0
for (id_,unit), row in crowns.items():
    for run in ([16,20,26] if id_==3079 else [unit]):
        x,z,h = samples(run,row,models[id_]['yg']+.14)
        if id_==5043:
            # Same 1.60 m along-wall offset as scripts/clinic5043.py.
            p = np.asarray(models[id_]['p'])
            dx,dz = 1.60*(p[1]-p[0])/np.linalg.norm(p[1]-p[0])
            x -= dx
            z -= dz
        # Disjoint catchments inside each site. A neighbouring taller
        # crown does not determine the height of its shorter companion.
        nearest = np.argmin([(x-a)**2+(z-b)**2 for a,b,_,_ in row],axis=0)
        for k,(a,b,r,target) in enumerate(row):
            d = np.hypot(x-a,z-b)
            # At 2160 the surveyed ridge is 6.68 m and crown returns
            # begin below 8.5 m. Keep at least 0.8 m of roof clearance.
            above = 7.5 if id_==2160 else 8.5
            # Omit roofs up to 12.36 m in the two school courtyards.
            if id_ in (1282,1286):above=12.5
            if id_==5018:above=10.65  # ridge at 9.76
            cover = (nearest==k)&(d<r)&(h>above)
            top = np.percentile(h[cover],99)
            assert cover.sum()>1100 and abs(top-target)<(.36 if id_==3079 else .10)
            assert np.ptp(h[cover])>2.65 and np.ptp(x[cover])>2.4 and np.ptp(z[cover])>2.4
            if (id_==3079 and k) or (id_==1061 and k==1) or id_ in (1503,3086) or (id_==5018 and run==32):
                stem = (d<.48)&(h>1.3)&(h<3.2)
                assert stem.sum()>50 and np.ptp(h[stem])>1.45
            if (id_==1282 and k in (1,2,3,4)) or (id_==3082 and run==39 and k in (2,4)):
                stem = (d<.48)&(h>1.3)&(h<3.2)
                assert stem.sum()>50 and np.ptp(h[stem])>1.45
            if id_==1286:
                stem=(d<.48)&(h>1.3)&(h<3.2)
                assert stem.sum()>=30 and np.ptp(h[stem])>1.2
            print(id_,run,k,'samples',cover.sum(),'P99',round(top,2))
            total+=int(cover.sum())
print('Total elevated samples',total)
