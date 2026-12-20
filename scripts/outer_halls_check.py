"""Measure geometry conflicts, road clearance and actual sample support.

The BU top-of-construction value is independent of the modelled eave
height. A roof seen from above is not evidence for the design of a wall.
"""
import numpy as np
from shapely import contains_xy, Polygon, LineString, STRtree
from house_evidence72 import DATA, Dem, read, sources


def check():
    scene = read(DATA/'rs-city-map.json')
    records = read(DATA.parents[1]/'src/data/outer-halls.json')
    dem = Dem(read(DATA/'rimavska-sobota-dem.json'))
    all_plans = [Polygon(b['p']).buffer(0) if len(b['p'])>2 else None for b in scene['buildings']]
    model = STRtree(all_plans)
    roads = STRtree([LineString(b['p']) if len(b['p'])>=2 else None for b in scene['roads']])
    walks = STRtree([LineString(b['p']) if len(b['p'])>=2 else None for b in scene['walks']])
    for record,q in zip(records,sources(records)):
        i = record['i']
        p = all_plans[i]
        assert p.is_valid and not p.exterior.is_ccw
        assert scene['buildings'][i]['p'] == record['p']
        for j in model.query(p):
            if i != j:
                assert p.intersection(all_plans[j]).area < .001, (i,j)
        lane = p.distance(roads.geometries[roads.nearest(p)])
        walk = p.distance(walks.geometries[walks.nearest(p)])
        assert lane > 3 and walk > .45
        x,y,z,r,g,b = q.T
        above = y-dem.height(x,z)
        near = contains_xy(p.buffer(2),x,z) & (above>.65) & (above<record['height']+1)
        near &= ~((g>1.08*r)&(g>1.1*b))
        print(i,'BU',record['height'],'m, nearest street axis',round(lane,2),
              'm, nearby non-green elevated SRF1 returns',int(near.sum()))


if __name__ == '__main__':
    check()
