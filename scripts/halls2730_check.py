"""Reproduce the BU and registered point evidence without approving facades."""
import math
import numpy as np
from shapely import contains_xy, Polygon
from house_evidence72 import DATA, Dem, read, sources


def check():
    scene = read(DATA/'rs-city-map.json')
    o = scene['origin']
    source = {f['properties']['localId']:f for f in read(DATA/'rs-stavby.geojson')['features']}
    ids = [6541,6542,4119,4121]
    buildings = [scene['buildings'][i] for i in ids]
    dem = Dem(read(DATA/'rimavska-sobota-dem.json'))
    all_plans = [Polygon(b['p']).buffer(0) if len(b['p'])>2 else None for b in scene['buildings']]
    for i,b,q in zip(ids, buildings, sources(buildings)):
        bu = source[b['zbgis']]
        props = bu['properties']
        assert props['currentUse'].endswith('/industrial')
        assert props['status'].endswith('/measured')
        assert props['heightAboveGround'] == (6 if i==6541 else 7)
        geo = np.array(bu['geometry']['coordinates'][0][:-1])
        ring = ((geo - [o['lon'],o['lat']])*[111320*math.cos(math.radians(o['lat'])),-111320]).round(4)
        assert sorted(map(list, ring)) == sorted(b['p'])
        p = all_plans[i]
        assert p.is_valid
        assert all(j==i or poly is None or p.intersection(poly).area<.001
                   for j,poly in enumerate(all_plans))
        x,y,z,r,g,blue = q.T
        above = y-dem.height(x,z)
        nearby = contains_xy(p.buffer(2),x,z) & (above>.65) & (above<props['heightAboveGround']+1)
        nearby &= ~((g>1.08*r)&(g>1.1*blue))
        print(i, 'BU height',props['heightAboveGround'], 'samples within 2 m buffer',int(nearby.sum()))
        if i!=6542:
            continue
        a,c = np.array(b['p'][1:3])
        dx,dz = (c-a)/np.linalg.norm(c-a)
        u,v = np.array([[dx,dz],[dz,-dx]]) @ np.array([x-a[0],z-a[1]])
        y = y - np.mean(dem.height(*ring.T)) - .14
        # The east gable is only sampled on its northern half. Compare
        # the upper envelope across 12 slices to determine the direction
        # of fall, not a purported independent precision height.
        positions = np.arange(7.7,12.7,.45)
        heights = []
        for pos in positions:
            patch = (abs(u-35.7)<.5)&(abs(v-pos)<.28)
            assert patch.sum()>7
            heights.append(float(np.percentile(y[patch],95)))
        fall = -np.polyfit(positions,heights,1)[0]
        print('East half gable, fitted fall',round(float(fall),3))
        assert abs(fall*6.14-1.58)<.08


if __name__ == '__main__':
    check()
