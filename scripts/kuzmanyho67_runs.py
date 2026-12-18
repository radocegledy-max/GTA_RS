"""Kuzmányho 627/9 courtyard tree and entrance in separate SRF1 passes."""
import json
from pathlib import Path
import sys
import numpy as np


source = Path(sys.argv[1])
data = Path(__file__).resolve().parents[1] / 'public/data'
model = next(b for b in json.loads((data/'rs-buildings-3d.json').read_text()) if b['i']==2457)
p = np.asarray(model['p'])
tx,tz = (p[10]-p[9])/np.linalg.norm(p[10]-p[9])
matrix = np.array([[tx,tz],[tz,-tx]])


for n in (20,30):
    with np.load(source/str(n)/'t_0_-2.npz',allow_pickle=False) as t:
        x,h,z = t['p'].astype(float).T
    h -= model['yg']+.14
    u,v = ((np.c_[x,z]-p[9])@matrix).T
    # Pavement at the entrance, select the visible strip in each pass.
    pavement = (u>11)&(u<17.3)&(h<2.31)&(v<0)&(v>-1.55)
    level = np.median(h[pavement])
    assert pavement.sum()>20
    # The crown spreads across and beyond the low courtyard range.
    crown = (u>11)&(u<25)&(v>14)&(v<29)&(h>13)
    assert crown.sum()>500
    trunk = (np.array([8,-133.19])-p[9])@matrix
    assert trunk[0]>u[crown].min() and trunk[0]<u[crown].max()
    assert trunk[0]>17.45 and 20<trunk[1]<24
    top = np.percentile(h[crown],99)-level+.82
    print(n,'pavement',pavement.sum(),round(level,2),'crown',crown.sum(),'corrected top',round(top,2))
    assert 15.75<top<16.95
    if n==20:
        # The condenser stands out by half a metre above the ochre wall.
        unit = (u>10.9)&(u<12.1)&(h>3.32)&(h<5)&(v<-.2)&(v>-1)
        assert unit.sum()>90 and abs(np.median(v[unit])+.45)<.04
        road = (u>14.94)&(u<16.14)&(h<2.3)&(v>-.7)&(v<-.24)
        step = (u>14.94)&(u<16.14)&(h<2.3)&(v>-.117)&(v<-.02)
        sill = (u>14.94)&(u<16.14)&(h<2.3)&(v>.04)&(v<.3)
        levels = np.array([np.median(h[k]) for k in (road,step,sill)])
        assert all(k.sum()>16 for k in (road,step,sill))
        assert np.all(np.abs(np.diff(levels)-.21)<.04)
        print(n,'unit',unit.sum(),'entrance',levels.round(2))
