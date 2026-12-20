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
        if i in (4130,4132,4147,4150,4151,6567,6568):
            rail = min(p.distance(LineString(q['p'])) for q in scene['railways'] if len(q['p'])>1)
            assert rail > 2.5, (i,rail)
            print(i, 'rail axis clearance',round(rail,2),'m')
        lane = p.distance(roads.geometries[roads.nearest(p)])
        walk = p.distance(walks.geometries[walks.nearest(p)])
        # These service roads are 4.2 m wide. Check their actual
        # asphalt edge and retain a positive gap to the nearest wall.
        if i in (4163,6563,6564,5553,540,3884,2023):
            road_id = roads.nearest(p)
            road = read(DATA/'rimavska-sobota-osm.json')['roads'][road_id]
            assert road_id == {4163:689,6563:69,6564:739,5553:1035,540:69,3884:594,2023:493}[i] and road['t']=='service'
            assert lane > 2.2
        else:
            assert lane > 3
        assert walk > .45
        x,y,z,r,g,b = q.T
        above = y-dem.height(x,z)
        near = contains_xy(p.buffer(2),x,z) & (above>.65) & (above<record['height']+1)
        near &= ~((g>1.08*r)&(g>1.1*b))
        if i in (3080,5584):
            corners = np.array(record['p'])
            a,c = corners[:2]
            dx,dz = (c-a)/np.linalg.norm(c-a)
            u,v = np.array([[dx,dz],[dz,-dx]]) @ np.array([x-a[0],z-a[1]])
            t = y-np.min(dem.height(*corners.T))
            peak = record['scanTop']
            eave = peak-record['rise']
            offset,v1,v2 = record['hip']
            if i == 3080:
                skin = (u>-.9)&(u<-.2)&(v>1)&(v<13)&(t>2.9)&(t<6.9)
                end = (v>13.65)&(v<14.4)&(u>.1)&(u<5.5)&(t>3)&(t<6.4)
                rgb = np.median([r[end],g[end],b[end]],axis=1)
                assert end.sum()==831 and record['gableWall']=='#%02x%02x%02x'%tuple(rgb.astype(int))
                slope = (u>.12)&(u<3.1)&(v>2)&(v<11)&(t>7)&(t<10)
                tilt = (corners[3]-a) @ [dx,dz] / np.linalg.norm(corners[3]-a)
                fit = eave+(peak-eave)*(u[slope]-tilt*v[slope])/offset
                err = np.median(abs(t[slope]-fit))
                assert slope.sum()==569 and err<.1
                print(i,'slope samples',slope.sum(),'median absolute error',round(float(err),3),'m')
                # The wall plane is offset from the parcel edge. Compare
                # each recess with its two immediately adjacent faces.
                a,c = corners[[3,0]]
                dx,dz = (c-a)/np.linalg.norm(c-a)
                station,depth = np.array([[dx,dz],[dz,-dx]]) @ np.array([x-a[0],z-a[1]])
                band = (t>4.32)&(t<5.22)&(depth>-1.27)&(depth<.1)
                for l,h in record['returns']:
                    mid = (l+h)/2
                    inset = band & (abs(station-mid)<.46)
                    side = band & (abs(station-mid)>1)&(abs(station-mid)<1.9)
                    change = np.mean(depth[inset])-np.mean(depth[side])
                    assert inset.sum()>45 and .07<change<.18, (mid,change)
                    print(i,'wall station',round(mid,2),'m, recess depth',round(float(change),3),'m')
            else:
                skin = (u>-.25)&(u<.4)&(v>.1)&(v<10)&(t>1.5)&(t<5)
                high = (u>-.5)&(u<3.5)&(v>.1)&(v<10)&(t>4)&(t<8.6)
                top = []
                for j in np.arange(0,10,.5):
                    s = high & (v>j)&(v<j+.5)
                    top.append((np.median(v[s]),t[s].max()))
                pos,obs = np.array(top).T
                err = np.median(abs(obs-np.interp(pos,[0,v1,10.26],[eave,peak,eave])))
                assert err<.16 and abs(obs.max()-peak)<.03
                middle = (abs(u)<.27)&(v>2.2)&(v<7.7)
                ends = (abs(u)<.27)&((v<2)|(v>8))&(v>.2)&(v<10)
                assert abs(t[middle].max()-6.98)<.4 and abs(t[ends].max()-eave)<.4
                print(i,'upper edge slices',len(top),'median absolute error',round(float(err),3),'m')
            rgb = np.median([r[skin],g[skin],b[skin]],axis=1)
            assert skin.sum()==(7386 if i==3080 else 362)
            assert record['wall']=='#%02x%02x%02x'%tuple(rgb.astype(int))
        if i in (5013,5131,4100,3834,4046,4389):
            corners = np.array(record['p'])
            a,c = corners[[5,4]] if i==5013 else corners[:2]
            dx,dz = (c-a)/np.linalg.norm(c-a)
            u,v = np.array([[dx,dz],[dz,-dx]]) @ np.array([x-a[0],z-a[1]])
            t = y-np.min(dem.height(*corners.T))
            skin = None
            if i in (5131,4100):
                # Estimate each rising plane from the main cluster only.
                # 4100 has another diagonal row of returns *above* the
                # industrial roof. The far eaves are less well observed.
                if i == 5131:
                    slope = (v>1)&(v<27)&(u>.6)&(u<4.2)&(t>3.9)&(t<5.4)
                    skin = (u>-.4)&(u<.55)&(v>3)&(v<27)&(t>1.6)&(t<3.96)
                else:
                    slope = (v>.5)&(v<9)&(u>1.3)&(u<8.5)&(t>6.75)&(t<8.5)
                left,peak,right,crest = record['measured']
                err = np.median(abs(t[slope]-left-(peak-left)*u[slope]/crest))
                assert slope.sum()==(4276 if i==5131 else 1068) and err<.08
                print(i,'slope samples',slope.sum(),'median absolute error',round(float(err),3),'m')
            else:
                axis = u
                if i == 5013:
                    high = (v>-1)&(v<.5)&(u>1)&(u<14)&(t>2)&(t<9.5)
                    skin = high & (t>5.5)&(t<8.8)
                    lower = (v>-1)&(v<.5)&(u>1)&(u<14)&(t>1)&(t<5)
                    rgb = np.median([r[lower],g[lower],b[lower]],axis=1)
                    assert lower.sum()==3047 and record['lowTint']=='#%02x%02x%02x'%tuple(rgb.astype(int))
                elif i == 3834:
                    high = (v>5.5)&(v<6.4)&(u>.4)&(u<14)&(t>2)&(t<7)
                    skin = high & (t>3)&(t<5.7)
                elif i == 4046:
                    axis = v
                    high = (u>5.5)&(u<6.2)&(v>.5)&(v<9)&(t>1)&(t<5)
                    skin = high & (t>1.6)&(t<3.9)
                else:
                    high = (v>10.9)&(v<11.9)&(u>0)&(u<8)&(t>5)&(t<8)
                    skin = high & (t>6)&(t<7.6)
                top = []
                for j in np.arange(0,20,.6):
                    section = high & (axis>j)&(axis<j+.6)
                    if section.sum()>=3:
                        top.append(t[section].max())
                assert len(top)=={5013:23,3834:24,4046:14,4389:13}[i]
                assert abs(np.median(top)-record['scanTop']) < .01
                print(i,'upper edge slices',len(top),'height',round(float(np.median(top)),3),'m')
            if skin is not None:
                rgb = np.median([r[skin],g[skin],b[skin]],axis=1)
                assert skin.sum()=={5131:2991,5013:2933,3834:1123,4046:188,4389:266}[i]
                assert record['wall']=='#%02x%02x%02x'%tuple(rgb.astype(int))
        if i in (5459,3888,3252):
            # Retain registry height in BU. Use only one wall trace at a
            # time. Trees over 5459 reach 12 m. Only the vertical plane at
            # u=12.34 m is supported. At 3888 the upper lip projects by
            # about 0.3 m. Do not mix it into the recessed wall samples.
            corners = np.array(record['p'])
            a,c = corners[:2]
            if i == 3252:
                # The west tip is clipped against 3848. Reconstruct the
                # reference axis from the actual registered corner.
                a = np.array([664.6548,982.1967])
            dx,dz = (c-a)/np.linalg.norm(c-a)
            u,v = np.array([[dx,dz],[dz,-dx]]) @ np.array([x-a[0],z-a[1]])
            t = y-np.min(dem.height(*corners.T))
            if i == 5459:
                axis = v
                skin = high = (u>12)&(u<12.6)&(v>1)&(v<7.8)&(t>1)&(t<7)
            elif i == 3888:
                axis = u
                skin = (u>3)&(u<15)&(v>-.1)&(v<.3)&(t>2)&(t<6)
                high = (u>3)&(u<15)&(v>-.7)&(v<-.1)&(t>2)&(t<10)
            else:
                axis = u
                trace = (u>1)&(u<14)&(v>4.5)&(v<5.7)
                high = trace & (t>1)&(t<5)
                skin = trace & (t>1.55)&(t<3.86)
            top = []
            for j in np.arange(0,20,.6):
                m = high & (axis>j)&(axis<j+.6)
                if m.sum()>=3:
                    top.append(t[m].max())
            rgb = np.median([r[skin],g[skin],b[skin]],axis=1)
            print(i, 'roof slices',len(top),'height',round(float(np.median(top)),3),
                  'm, wall samples',skin.sum(),rgb)
            assert len(top) == {5459:12,3888:14,3252:23}[i]
            assert abs(np.median(top)-record['scanTop']) < .01
            assert skin.sum() == {5459:263,3888:56,3252:970}[i]
            assert record['wall']=='#%02x%02x%02x' % tuple(rgb.astype(int))
        if i in (3670,4112,1126,5132,5128,5553):
            corners = np.array(record['p'])
            a,c = corners[:2]
            dx,dz = (c-a)/np.linalg.norm(c-a)
            u,v = np.array([[dx,dz],[dz,-dx]]) @ np.array([x-a[0],z-a[1]])
            t = y-np.min(dem.height(*corners.T))
            if i in (4112,1126):
                u,v = v,u
            # Keep each registered trace separate. The western gable
            # of 5132 is about a metre west of the BU end wall.
            lo,hi = {5132:(-1.6,-.5), 4112:(.5,1.8), 1126:(37.5,39.5),
                     3670:(2,45), 5128:(3,54), 5553:(17,50)}[i]
            end = (u>lo)&(u<hi)&(t>1)
            if i == 3670:
                q = end & (v>-.9)&(v<4)&(t>3)
                radius = record['radius']
                span = 11.269
                assert abs(radius-span**2/(8*record['rise'])-record['rise']/2) < .003
                err = np.median(abs(np.hypot(v[q]-span/2,t[q]-record['scanTop']+radius)-radius))
                assert q.sum()==9082 and err < .08
                print(i,'barrel samples',q.sum(),'median radial error',round(float(err),3),'m')
            elif i == 5128:
                q = end & (t>3.4)&(v>.3)&(v<10.5)
                fit = record['scanTop']-record['rise']*v[q]/10.9
                err = np.median(abs(fit-t[q]))
                assert q.sum()==16340 and err < .06
                print(i,'shed samples',q.sum(),'median absolute error',round(float(err),3),'m')
                skin = end & (t>1.3)&(t<3.35)&(v>10.9)&(v<11.4)
            elif i == 5553:
                # The upper sheet is largely hidden. Use only a measured
                # strip of the long wall and keep the BU height.
                skin = end & (v>-.86)&(v<-.3)&(t>4)&(t<6.7)
            else:
                width = {5132:12.24,4112:11.97,1126:12.86}[i]
                samples = []
                for j in np.arange(.15,width-.65,.4):
                    subset = end & (v>=j)&(v<j+.4)
                    if subset.sum()>=3:
                        samples.append([np.median(v[subset]),t[subset].max()])
                pos,h = np.array(samples).T
                left,peak,right,crest = record['measured']
                err = np.median(abs(np.interp(pos,[0,crest,width],[left,peak,right])-h))
                assert len(h)>=28 and err < .1
                print(i,'gable slices',len(h),'median absolute error',round(float(err),3),'m')
                skin = end & (v>2)&(v<10)&(t>left-.42)&(t<left+.22)
            if i != 3670:
                assert skin.sum() == {5132:223,4112:165,1126:96,5128:2804,5553:1373}[i]
                rgb = np.median([r[skin],g[skin],b[skin]],axis=1)
                assert record['wall']=='#%02x%02x%02x' % tuple(rgb.astype(int))
        if i == 4164:
            # One duplicate pass places the same wall at u=5.3 m.
            # Only the outer pass at u=11.3 m is close to the BU edge.
            coords = np.array(record['p'])
            a,c = coords[:2]
            dx,dz = (c-a)/np.linalg.norm(c-a)
            u,v = np.array([[dx,dz],[dz,-dx]]) @ np.array([x-a[0],z-a[1]])
            t = y-np.min(dem.height(*coords.T))
            skin = (u>10.9)&(u<11.95)&(v>1)&(v<11)&(t>3)&(t<9)
            sample = np.median([r[skin],g[skin],b[skin]],axis=1)
            assert skin.sum()==1611 and record['wall']=='#%02x%02x%02x' % tuple(sample.astype(int))
            assert abs(np.median(u[skin])-11.3)<.03
            eave = record['height']+.14-record['rise']
            hits = 0
            for j in range(12):
                mask = (u>10.9)&(u<11.95)&(v>j)&(v<j+1)
                assert np.any(mask & (abs(t-9.83)<.02))
                hits += int(np.any(mask & (abs(t-eave)<.02)))
            assert hits == 10
            print('4164_1 SRF1 RGB samples',skin.sum(),'eave return in 10 of 12 cells')
        if i in (4493,3841):
            coords = np.array(record['p'])
            a,c = coords[7:9] if i == 4493 else coords[5:7]
            dx,dz = (c-a)/np.linalg.norm(c-a)
            u,v = np.array([[dx,dz],[dz,-dx]]) @ np.array([x-a[0],z-a[1]])
            if i == 4493:
                y0 = np.min(dem.height(*coords.T))
                heights = []
                for j in np.arange(1.2,13,.4):
                    mask = (v>=j)&(v<j+.4)&(u>-1)&(u<1)
                    if mask.sum()>3:
                        heights.append((np.median(v[mask]),np.max(y[mask])-y0))
                d,h = np.array(heights).T
                error = np.median(abs(np.interp(d,*np.array(record['section']).T)-h))
                assert len(heights)==27 and error < .1
                lip = (u<-2.25)&(u>-2.6)&(v>6)&(v<9)&(y-y0>7)
                assert lip.sum()>=3 and abs(np.median(y[lip])-y0-7.83)<.02
                print('4493 sections',len(h),'median absolute error',round(float(error),3),'m')
            else:
                mask = (u>7.5)&(u<9)&(v>3)&(v<9)&(y>-4.4)&(y<-2.5)
                color = np.median([r[mask],g[mask],b[mask]],axis=1)
                assert mask.sum()==212 and record['patch']=='#%02x%02x%02x' % tuple(color.astype(int))
                print('3841_6 SRF1 RGB samples',mask.sum())
        if i == 4163:
            # Outer end of the east wall, excluding the gap at 3977.
            coords = np.array(record['p'])
            a,c = coords[1:3]
            dx,dz = (c-a)/np.linalg.norm(c-a)
            u,v = np.array([[dx,dz],[dz,-dx]]) @ np.array([x-a[0],z-a[1]])
            mask = (u>14.1)&(u<14.4)&(v>1)&(v<4.8)&(above>1.3)&(above<7)
            assert mask.sum() == 253
            color = np.median([r[mask],g[mask],b[mask]],axis=1)
            assert record['face'] == 2 and record['wall'] == '#%02x%02x%02x' % tuple(color.astype(int))
            y0 = np.min(dem.height(*coords.T))
            tops = []
            for j in np.arange(.8,20,.2):
                k = (v>=j)&(v<j+.2)&(u>13.95)&(u<14.5)&(y>4.)
                if k.sum() >= 2:
                    tops.append(np.max(y[k])-y0)
            assert len(tops) == 28 and round(np.median(tops),2) == record['scanTop']
            assert np.median(abs(np.array(tops)-record['scanTop'])) < .23
            print('4163_2 SRF1',mask.sum(),'RGB samples,',len(tops),'sections, top',record['scanTop'],'m')
        if i == 3977:
            # The close returns fall on 4163 and 4165. Do not copy
            # either wall finish to this intervening light cover.
            assert not contains_xy(p.buffer(-1),x,z).any()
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
