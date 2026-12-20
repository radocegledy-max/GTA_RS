"""Reproduce the surveyed absolute heights at the Košická cesta station."""
import numpy as np
import shapely as sh
from house_evidence72 import sources, read, DATA


def review():
    ids = [5433,5152,5151,5359,5755]
    plans = {b['id']:b for b in read(DATA/'rs-city-audit.json')['buildings']}
    q = sources([plans[i] for i in ids])
    a = np.deg2rad(-67.56155)
    matrix = np.array([[np.cos(a),np.sin(a)],[np.sin(a),-np.cos(a)]])
    origin = np.array([34.13534687,-904.7542277])
    for index,name,u0,u1,v0,v1,y0,y1,expected in [
        (0,'canopy fascia',0,26.8,16.9,17.65,29.3,31.0,30.80),
        (0,'soffit',0,26.8,6,16.8,29.4,29.78,29.68),
        (0,'arch',8,24,.25,5.75,29.8,31.75,31.60),
        (1,'shop end',7.72,8.17,-19,-2,27.8,29.38,29.20),
        (1,'shop front',9,23,-.52,.04,29.28,29.78,29.68),
        (1,'upright 1',10,14,-17,-14,29.3,30.9,30.32),
        (1,'upright 2',8,10,-13,-10,29.3,30.9,30.00),
    ]:
        x,y,z = q[index][:,:3].T
        u,v = ((np.column_stack([x,z])-origin)@matrix).T
        m = (u>u0)&(u<u1)&(v>v0)&(v<v1)&(y>y0)&(y<y1)
        print(name,m.sum(),round(y[m].max(),2))
        assert m.sum()>=20 and abs(y[m].max()-expected)<.04
    for i,cloud in zip(ids[2:],q[2:]):
        x,y,z = cloud[:,:3].T
        m = sh.contains_xy(sh.Polygon(plans[i]['p']),x,z)
        print(i, 'inside',m.sum())
        if i==5755:
            assert not m.any()
        elif i==5359:
            assert m.sum()>100 and 26.35<y[m].max()<26.55


if __name__ == '__main__':
    review()
