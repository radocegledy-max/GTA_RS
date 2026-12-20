"""SRF1 regression checks for the two adjoining roofs at C 895/23 and C 895/3."""
import math
import numpy as np
from shapely import Point, Polygon
from house_evidence72 import DATA, read, sources


def check():
    scene = read(DATA/'rs-city-map.json')
    ref = read(DATA/'rs-bu.json')
    o = scene['origin']
    source = {f['properties']['localId']:f for f in read(DATA/'rs-stavby.geojson')['features']}
    for i in [60,6539]:
        model = scene['buildings'][i]
        assert model['zbgis'] == ref[str(i)]['ref']
        bu = source[model['zbgis']]
        assert bu['properties']['currentUse'].endswith('/industrial')
        assert bu['properties']['heightAboveGround'] == 2
        geo = np.array(bu['geometry']['coordinates'][0][:-1])
        ring = ((geo - [o['lon'],o['lat']])*[111320*math.cos(math.radians(o['lat'])),-111320]).round(4)
        if i == 60:
            assert sorted(map(list, ring)) == sorted(model['p'])
        else:
            assert Polygon(model['p']).distance(Point(-737.5,1312.5))>.48

    # West corner followed along the U and V axes normal/parallel to edge 5.
    plan = np.array(model['p'])
    start, end = plan[5:7]
    dx,dz = (end-start)/np.linalg.norm(end-start)
    x,y,z,*_ = sources([model])[0].T
    u,v = np.array([[dz,-dx],[dx,dz]]) @ np.array([x-start[0],z-start[1]])
    y -= 3.47193
    # Fit the undersides. Retain the main section, excluding trees, surfaces
    # beneath and the perimeter wall. Do not treat the sky as a roof.
    for name,q,area,z0,m,minimum in [
        ('light',v,(u>1)&(u<7)&(v>-6.7)&(v<-.4),2.29,-.18,275),
        ('west',v,(u>1)&(u<10)&(v>1)&(v<5.4),1.76,.15,125),
        ('east',u,(v>6.7)&(v<14)&(u>11.4)&(u<16.45),4.3525,-.15,190)
    ]:
        mask = area & (abs(y-z0-m*q)<.29)
        slope = np.polyfit(q[mask],y[mask],1)[0]
        print(name,int(mask.sum()),round(float(slope),3))
        assert mask.sum() >= minimum and abs(m-slope)<.04
    wall = (y>.1)&(y<1.6)
    east = wall & (u>16.5)&(u<17.6)&(v>0)&(v<16.6)
    south = wall & (u>11)&(u<17.5)&(v>15.5)&(v<16.85)
    assert east.sum()>480 and abs(np.median(u[east])-16.92)<.1
    assert south.sum()>70 and abs(np.median(v[south])-15.74)<.1
    print('Outside walls',int(east.sum()),int(south.sum()))


if __name__ == '__main__':
    check()
