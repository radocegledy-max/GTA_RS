"""Reproject the bevel at Trhové námestie 788/4 from raw SRF1 tiles."""
from pathlib import Path
import json
import sys
import numpy as np


data = Path(__file__).resolve().parents[1] / 'public/data'
model = next(b for b in json.loads((data/'rs-buildings-3d.json').read_text()) if b['i']==2825)
p = np.array(model['p'])


def frame(points, start, end):
    a,c = p[end]-p[start]
    return (((points-p[start]) @ np.array([[a,-c],[c,a]]))/np.hypot(a,c)).T


for run in (16,26,44):
    with np.load(Path(sys.argv[1])/str(run)/'t_1_2.npz',allow_pickle=False) as t:
        x,h,z = t['p'].astype(float).T
    h -= model['yg']+.14
    xy = np.c_[x,z]
    u,v = frame(xy,2,4)
    street = (u>-.15)&(u<2.6)&(v>.65)&(v<1.6)&(abs(h)<1.02)
    assert street.sum()>15
    grade = np.median(h[street])
    print('run',run,'grade',round(grade,2))
    assert abs(grade-{16:-.60,26:-.10,44:.57}[run])<.17
    y = h-grade
    for axis in (-.27,.71,1.63):
        # The raw returns start ~.65 m left of the mapped bevel. Fit
        # the two planes locally on each axis to avoid baking this
        # lateral registration offset into the building footprint.
        row = (abs(u-axis)<.235)&(abs(v)<.95)
        for low,high in ((2.12,3.76),(6.14,8.06)):
            centre = row&(y>low+.18)&(y<high-.18)
            before = row&(y<low-.14)&(y>low-.60)
            after = row&(y>high+.14)&(y<high+.4)
            assert centre.sum()>8 and before.sum()>2 and after.sum()>1
            face = np.median(v[before])
            recess = face-np.median(v[centre])
            print(axis,low,centre.sum(),round(recess,3),round(np.median(v[after])-face,3))
            assert .115<recess<.67
            assert np.median(v[after])-face>-.13
    # Wing openings. The posts in between are clear of both recesses.
    edge = 4 if run==44 else 1
    u,v = frame(xy,edge,edge+1)
    for axis in ((5.09,8.33) if edge==4 else (2.64,8.4)):
        row = (abs(u-axis)<.59)&(abs(v)<1.1)
        centre = row&(y>2.42)&(y<3.48)
        undisturbed = row&(((y>1.34)&(y<1.89))|((y>3.97)&(y<4.38)))
        assert centre.sum()>10 and undisturbed.sum()>10
        recess = np.median(v[undisturbed])-np.median(v[centre])
        print('wing',edge,axis,centre.sum(),round(recess,3))
        assert .19<recess<.75
    # The upper termination covers the same two horizontal cells on
    # every run despite a 1.12 m difference in the measured pavement.
    ridge = (np.hypot(x-95.29,z-214.57)<.65)&(y>11.24)&(y<13)
    tip = np.max(y[ridge])
    axis = np.median(xy[ridge],axis=0)
    print('upright',ridge.sum(),np.round(axis,3),round(tip,3))
    assert ridge.sum()>6 and np.linalg.norm(axis-[95.29,214.57])<.13
    assert abs(tip-12)<.09
