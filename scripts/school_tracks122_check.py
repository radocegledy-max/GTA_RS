"""Recheck the occluded canopy between the Dobšinského school buildings.

Usage: python3 scripts/school_tracks122_check.py /path/to/units [ortho-directory]

Optional independent paint check on two GKÚ Bratislava/NLC HRES tiles,
local origin x,z in the filename and square coverage 30 m at 480 px.
Neither the tiles nor the original point clouds are redistributed.
"""
from pathlib import Path
import numpy as np
import sys
import json

root = Path(sys.argv[1])
data = Path(__file__).resolve().parents[1] / 'public/data'
models = json.loads((data/'rs-buildings-3d.json').read_text())
datum = next(m['yg'] for m in models if m['i'] == 1286) + .14
for run in (48,8):
    parts = []
    for i in (-11,-10):
        path = root / str(run) / f't_{i}_4.npz'
        if path.exists():
            with np.load(path,allow_pickle=False) as t:
                parts.append(t['p'].astype(float))
    x,y,z = np.concatenate(parts).T
    h = y-datum
    # Stay away from the adjacent walls, particularly the high school
    # end wall immediately north of the crown.
    U = (9.5*(x+807.3)+6.4*(z-341.5))/np.hypot(9.5,6.4)
    V = (9.5*(z-341.5)-6.4*(x+807.3))/np.hypot(9.5,6.4)
    d = np.hypot(x+802.82,z-351.56)
    area = (d<7.8)&(V>1.3)&(U>2)&(U<19)&(V<15)
    crown = area & (h>8.5)
    top = np.percentile(h[crown],99)
    assert abs(top-15.01)<.11
    if run == 48:
        stem = area & (h>.5)&(h<2.9)
        assert stem.sum()>=85 and np.median(d[stem])<1.6
        assert crown.sum()>=119 and np.ptp(x[crown])>5 and np.ptp(z[crown])>5
    else:
        # Only the crest is visible from pass 8.
        assert crown.sum()>=6
    print('1286',run,'high points',crown.sum(),'P99',round(top,3))

if len(sys.argv)>2:
    from PIL import Image
    refs=[
        ('--817-340-480',[(404,268),(413,274),(424,281),(393,215),(296,332),(287,375),(135,279),(380,289),(414,311),(283,436)],
          [(409,271),(418,278),(95,253)]),
        ('--327-661-480',[(279,299),(279,303),(279,327),(278,376),(278,404),(215,295),(215,331),(246,372),(214,313),(186,238),(58,247),(154,269),(152,349),(137,269)],
          [(278,351),(236,313),(163,237)])]
    for key,bright,dark in refs:
        samples=np.array(Image.open(Path(sys.argv[2])/f'Ortofoto_hres{key}.jpg'))
        assert samples.shape[:2]==(480,480)
        def value(u,v):
            return samples[v-1:v+1,u-1:u+1].mean()
        assert min(value(*q) for q in bright)>210
        assert max(value(*q) for q in dark)<198
        print(key, len(bright),'painted', len(dark),'unpainted')
