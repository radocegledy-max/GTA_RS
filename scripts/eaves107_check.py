"""Check actual 3666 roof facets against the three separate drive passes.

Usage: python3 scripts/eaves107_check.py /path/to/units
Pass 46 covers all three pitches and was used for the roof dimensions.
Passes 44 and 47 each see the west pitch. Compare raw heights and use
the same pavement strip for vertical registration, without using the
roof itself to derive the shift.
"""
import json
from pathlib import Path
import subprocess,sys

import numpy as np
from house_evidence72 import roof_height

unit=Path(sys.argv[1])
model=json.loads(subprocess.check_output(
    ['node',str(Path(__file__).with_name('eaves107_test.mjs')),'--report'],text=True))
p=np.asarray(model['p'])
d=p[2]-p[1]
dx,dz=d/np.linalg.norm(d)
frame=np.array([[dx,-dz],[dz,dx]])
origin=((p-p[1])@frame).min(axis=0)
roof=np.asarray(model['triangles'])
base=model['base']
for k in (46,44,47):
    with np.load(unit/str(k)/'t_6_0.npz') as data:
        raw=data['p'].astype(float)
    q=raw[(abs(raw[:,0]-547.7)<15)&(abs(raw[:,2]-24.2)<15)]
    u,v=(((q[:,[0,2]]-p[1])@frame)-origin).T
    y=q[:,1]-base
    ground=(v>-4.)&(v<-.9)&(u>1)&(u<11)&(y<1.6)&(y>-1.)
    assert ground.sum()>400
    floor=np.percentile(y[ground],10)
    if k==46:datum=floor
    dz0=floor-datum
    mask=(u>.4)&(u<11.)&(v>.4)&(v<10.0)&(y-dz0>5.04)&(y-dz0<8.30)
    # Pass 47 sees the gable wall, not the far roof. Restrict its test
    # (and that of pass 44) to the independently observed west slope.
    if k!=46:mask&=(u>6.1)&(v>5.4)
    old=5.02+np.minimum.reduce([u*2.84/5.74,(11.42-u)*2.84/5.68,.575*v])
    new=roof_height(q,roof)-base
    def error(h,shift=dz0,m=mask):
        return np.median(np.abs(h[m]+shift-y[m]))
    before=error(old)
    after=error(new)
    print(k,'samples',mask.sum(),'ground shift',round(dz0,2),'median cm',
          round(before*100,1),'->',round(after*100,1),'raw',
          round(error(old,0)*100,1),'->',round(error(new,0)*100,1))
    assert mask.sum()>=500 and after<.16 and after<before*.7
    if k==46:
        for edge in [(u<-.1)&(v>1)&(v<9),(u>11.6)&(v>1)&(v<9),
                     (v<-.1)&(u>1)&(u<10),(v>10.4)&(u>1)&(u<10)]:
            outside=edge&np.isfinite(new)&(abs(new-y)<.22)
            print('overhang within 22 cm',outside.sum())
            assert outside.sum()>50
