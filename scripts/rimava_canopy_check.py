"""Independent SRF1 sections in front of Rimava, C 1670/13."""
import numpy as np
from shapely import Polygon
from house_evidence72 import DATA, Dem, read, sources


def check():
    scene = read(DATA/'rs-city-map.json')
    b = scene['buildings'][6540]
    assert b['zbgis'] == 'E1460BF2-FBB9-48AC-BBF0-974CB7BACA67'
    q = Polygon(b['p'])
    shop = Polygon(scene['buildings'][2312]['p'])
    assert .60 < q.distance(shop) < .61
    p = np.array(b['p'])
    x,y,z,*_ = sources([b])[0].T
    dx,dz = (p[1]-p[0])/np.linalg.norm(p[1]-p[0])
    u,v = np.array([[dx,dz],[dz,-dx]]) @ np.array([x-p[0,0],z-p[0,1]])
    dem = Dem(read(DATA/'rimavska-sobota-dem.json'))
    street = y - dem.height(x,z) - .14
    apron = (u>0)&(u<11)&(v>4.5)&(v<6.2)&(street<1.96)
    offset = np.median(street[apron])
    assert abs(offset-1.74)<.05 and apron.sum()>140
    local = street-offset
    # In each successive band, the cover retreats farther from the street.
    front = (u>1.3)&(u<10.5)&(v>3.1)&(v<4.5)
    readings = []
    for h in [1.98,2.28,2.62,2.88,3.09]:
        seg = front & (abs(local-h)<.14)
        assert seg.sum()>=12
        readings.append(round(float(np.median(v[seg])),2))
    print('Arc sections from lower to upper',readings,'shift',round(float(offset),2))
    assert np.all(np.diff(readings)<0)
    assert 4.0 < readings[0] < 4.32 and 3.3 < readings[-1] < 3.75
    # The low wall is not continuous at head height. Narrow vertical
    # clusters coincide with supports. The far edge is partly obscured.
    posts = []
    for a,c in [(1.6,4.2),(6,4.06),(10.69,4.05),(1.5,.04),(5.82,-.07),(10.67,-.1)]:
        sel = (abs(u-a)<.21)&(abs(v-c)<.31)&(local>.38)&(local<1.85)
        posts.append(int(sel.sum()))
    print('Narrow sections, front and rear',posts)
    assert min(posts)>=2


if __name__ == '__main__':
    check()
