"""Reproduce the SRF1 sections for the chapel without changing review state."""
import numpy as np
from shapely import Polygon, LineString
from house_evidence72 import DATA, Dem, read, sources


def check():
    scene = read(DATA/'rs-city-map.json')
    chapel = scene['buildings'][6538]
    assert chapel['zbgis'] == '5C645957-8C1E-4F7F-B3FF-50A4E4D510F1'
    p = np.array(chapel['p'])
    plan = Polygon(p)
    nearest = min((plan.distance(Polygon(b['p'])), i) for i, b in enumerate(scene['buildings'])
                  if i != 6538 and len(b['p']) >= 3)
    assert nearest[0] > 6, nearest
    road = plan.distance(LineString(scene['roads'][889]['p']))
    assert road > 2.7
    a, b = p[0], p[1]
    dx, dz = (b-a) / np.linalg.norm(b-a)
    x, y, z, red, green, blue = sources([chapel])[0].T
    # Reconstruct the scan datum independently of model eave/peak values.
    dem = Dem(read(DATA/'rimavska-sobota-dem.json'))
    y = y - 20.03237
    u, v = np.array([[dx, dz], [dz, -dx]]) @ np.array([x-a[0], z-a[1]])
    approach = (u>2.42)&(u<3.72)&(v<-1)&(v>-2.4)&(y<.51)
    shift = np.median((y+20.03237-dem.height(x,z)-.14)[approach])
    assert abs(shift-.53)<.1
    vertical = (y>.9)&(y<5.4)
    side = vertical&(v>.55)&(v<8.05)
    arc = np.hypot((u-3.05)/2.6, (v-8.21)/2.46)
    upper = (abs(u-3.09)<.98)&(abs(v-.22)<.98)
    hits = {
        'front': vertical&(u>.18)&(u<5.92)&(abs(v)<.25),
        'north': side&(abs(u)<.25),
        'south': side&(abs(u-6.1)<.25),
        'apse': vertical&(v>8.38)&(abs(arc-1)<.10),
        'door': (u>2.4)&(u<3.78)&(v>.01)&(v<.4)&(y>.6)&(y<3)&(green<75),
        'ridge': (abs(u-3.05)<.3)&(v>1.3)&(v<8.1)&(abs(y-9.66)<.25),
        'tower': upper&(y>9.9)&(y<11.5),
        'spire': upper&(y>11.5)&(y<15.5),
        'tip': upper&(y>14.9)&(y<15.5)
    }
    counts = {k:int(m.sum()) for k,m in hits.items()}
    print('SRF1', counts, 'offset', round(float(shift),2), 'nearest', nearest)
    for k,n in dict(front=240,north=120,south=300,apse=100,door=30,
                    ridge=20,tower=65,spire=75,tip=6).items():
        assert counts[k]>=n, k


if __name__ == '__main__':
    check()
