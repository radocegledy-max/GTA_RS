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
    records += read(DATA.parents[1]/'src/data/hall-revisions.json')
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
        # Two short service roads are 4.2 m wide. Check their actual
        # asphalt edge and retain a positive gap to the nearest wall.
        if i in (6563,6564):
            road_id = roads.nearest(p)
            road = read(DATA/'rimavska-sobota-osm.json')['roads'][road_id]
            assert road_id == {6563:69,6564:739}[i] and road['t']=='service'
            assert lane > 2.2
        else:
            assert lane > 3
        assert walk > .45
        x,y,z,r,g,b = q.T
        above = y-dem.height(x,z)
        near = contains_xy(p.buffer(2),x,z) & (above>.65) & (above<record['height']+1)
        near &= ~((g>1.08*r)&(g>1.1*b))
        if i == 6566:
            # Frame 4104_4 confirms an open strip along the wall. The
            # rising underside and bracket positions come from SRF1.
            atlas = read(DATA/'rs-scan-facades.json')
            assert '4104_4' in atlas['photoKeys']
            a,c = np.array(record['p'])[::3]
            dx,dz = (c-a)/np.linalg.norm(c-a)
            u,v = np.array([[dx,dz],[-dz,dx]]) @ np.array([x-a[0],z-a[1]])
            height = y+1.74
            soffit = (u>1)&(u<40)&(v>1.3)&(v<4.6)&(height>4.1)&(height<5.55)
            err = np.median(abs(height[soffit]-(4.54+.154*v[soffit])))
            assert soffit.sum()>5000 and err<.1
            arms = (v>1.3)&(v<3.8)&(height>3.7)&(height<4.64)
            for axis in [.46,6.43,12.47,18.53,24.62,30.66,36.48,42.45]:
                assert (arms & (abs(u-axis)<.45)).sum()>=5
            print('4104_4 roof samples',int(soffit.sum()),'median absolute error',round(float(err),3),'m')
        if i in (4413,5142):
            # The height reference in BU is descriptive history. Two
            # actual gable sections supersede it on the rendered model.
            left,peak,right,crest = record['measured']
            bounds = np.array(record['p'])
            a,c = bounds[:2]
            dx,dz = (c-a)/np.linalg.norm(c-a)
            u,v = np.array([[dx,dz],[dz,-dx]]) @ np.array([x-a[0],z-a[1]])
            if i == 4413:
                u,v = v,u
            width = np.linalg.norm(bounds[2]-bounds[1]) if i == 4413 else np.linalg.norm(c-a)
            section = (v>39)&(v<41.6)&(u>.65)&(u<11.5) if i == 4413 else (v>71)&(v<74.5)&(u>.5)&(u<11.6)
            y0 = np.min(dem.height(*bounds.T))
            top = []
            for slot in np.unique(np.floor(u[section]/.35)):
                mask = section & (np.floor(u/.35) == slot)
                if mask.sum() >= 3:
                    top.append((np.median(u[mask]), np.max(y[mask])-y0))
            assert len(top) >= 30
            pos,obs = np.array(top).T
            fit = np.interp(pos,[0,crest,width],[left,peak,right])
            err = np.median(abs(obs-fit))
            print(i, 'gable slices',len(top),'median absolute error',round(float(err),3),'m')
            assert err < .13
        if i == 6564:
            # BU height is rounded to metres. Check SRF1 in the same
            # neighbourhood; report the plan discrepancy independently.
            a,c = np.array(record['p'][2:4])
            dx,dz = (c-a)/np.linalg.norm(c-a)
            normal = dz*(x[near]-a[0])-dx*(z[near]-a[1])
            assert near.sum() == 450 and abs(above[near].max()-6)<.02
            assert 1.2 < np.median(normal) < 1.5
            print('6564_2 SRF1 median inward offset',round(float(np.median(normal)),3),'m')
        print(i,'BU',record['height'],'m, nearest street axis',round(lane,2),
              'm, nearby non-green elevated SRF1 returns',int(near.sum()))


if __name__ == '__main__':
    check()
