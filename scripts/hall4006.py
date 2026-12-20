"""Roof of súp. č. 4006. Run scripts/hall4006.py /tmp/rs63/units."""
import json
from pathlib import Path
import sys
import numpy as np


data=Path(__file__).resolve().parents[1]/'public/data'
model=next(m for m in json.loads((data/'rs-buildings-3d.json').read_text()) if m['i']==1608)
atlas=json.loads((data/'rs-scan-facades.json').read_text())
assert {'1608_2','1608_4','1608_6'}<=set(atlas['photoKeys'])
p=np.asarray(model['p'])


def wall(i):
    tx,tz=(p[i+1]-p[i])/np.linalg.norm(p[i+1]-p[i])
    return ((np.c_[x,z]-p[i])@np.array([[tx,-tz],[tz,tx]])).T


for run in [40,48]:
    with np.load(Path(sys.argv[1])/str(run)/'t_-9_5.npz',allow_pickle=False) as t:
        x,h,z=t['p'].astype(float).T
        rgb=t['rgb'].astype(int)
    h-=model['yg']+.14
    for i in [2,6]:
        u,v=wall(i)
        wallline=(u>1)&(u<8)&(h>1.3)&(h<2)&(abs(v)<.5)
        v-=np.median(v[wallline])
        roof=(u>1)&(u<8)&(h>3.64)&(h<5.14)&(v>-3)&(v<.3)
        slope,eave=np.polyfit(v[roof],h[roof],1)
        old=np.median(abs(h[roof]+2.7/5.33*v[roof]-4.06))
        new=np.median(abs(h[roof]+3.10/5.33*v[roof]-3.66))
        print(run,i,roof.sum(),'slope/eave',np.round([slope,eave],3),'median error cm',np.rint([100*old,100*new]))
        assert roof.sum()>=45 and -.58<slope<-.54 and abs(eave-3.66)<.06
        assert new<.10 and new<old*.4
    if run!=40:
        continue
    u,v=wall(1)
    # Eight uninterrupted scan rows bounded by returns above and below.
    aperture=(u>5.16)&(u<5.71)&(abs(v)<.25)
    opening=aperture&(h>3.66)&(h<4.94)
    borders=(h>3.66)&(h<4.94)&(abs(v)<.25)&((abs(u-5.06)<.09)|(abs(u-5.81)<.09))
    lip=(h>3.7)&(h<4.95)&(abs(v+.12)<.03)&(abs(u-5.07)<.03)
    assert opening.sum()==0 and borders.sum()>=20 and lip.sum()>=7
    assert (aperture&(abs(h-3.58)<.05)).sum()>=3
    assert (aperture&(abs(h-5.02)<.05)).sum()>=3
    print('gable',borders.sum(),'side returns',lip.sum(),'inset jamb')
    u,v=wall(4)
    paint=(u>9.2)&(u<10.15)&(abs(v)<.17)
    green=paint&(h>.61)&(h<1.09)&(rgb[:,1]-rgb[:,0]>10)
    grey=paint&(h>1.21)&(h<1.71)&(rgb[:,1]>175)&(abs(rgb[:,1]-rgb[:,0])<13)
    assert green.sum()>15 and grey.sum()>9
    print('corner colours',green.sum(),grey.sum())
