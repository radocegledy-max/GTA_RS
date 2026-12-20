"""Cross-check visible sites, legal records, nearby roads and SRF1 coverage.

The three Ortofotomozaika SR layers are from GKÚ Bratislava and NLC.
For interactive comparison use Ortofoto_hres and Ortofoto_2cyklus
MapServer/export with the ground centres and spans below, north up.
"""
import json
import subprocess
from pathlib import Path
import numpy as np
import shapely as sh
from house_evidence72 import DATA, Dem, read, sources


def check():
    root = Path(__file__).resolve().parents[1]
    shapes = json.loads(subprocess.check_output(
        ['node', 'scripts/industrial_sites106_test.mjs', '--plans'], cwd=root))
    ids = list(map(int,shapes))
    scene = read(DATA/'rs-city-map.json')
    roads = sh.STRtree([sh.LineString(b['p']) if len(b['p'])>=2 else None for b in scene['roads']])
    walks = sh.STRtree([sh.LineString(b['p']) if len(b['p'])>=2 else None for b in scene['walks']])
    rail = sh.STRtree([sh.LineString(b['p']) if len(b['p'])>=2 else None for b in scene['railways']])
    plans = [sh.Polygon(b['p']).buffer(0) if len(b['p'])>2 else None for b in scene['buildings']]
    surface = {i:sh.union_all([sh.Polygon(p) for p in shapes[str(i)]]) for i in ids}
    for i in ids:
        plans[i] = surface[i]
    model = sh.STRtree(plans)
    audit = {q['id']:q for q in read(DATA/'rs-city-audit.json')['buildings']}
    dem = Dem(read(DATA/'rimavska-sobota-dem.json'))
    rows = [audit[i] for i in ids]
    for b,q in zip(rows,sources(rows)):
        i = b['id']
        p = surface[i]
        assert p.is_valid
        for j in model.query(p):
            if i != j:
                assert p.intersection(plans[j]).area < .001,(i,j)
        lane = p.distance(roads.geometries[roads.nearest(p)])
        assert lane>3.7 and p.distance(walks.geometries[walks.nearest(p)])>2
        assert p.distance(rail.geometries[rail.nearest(p)])>2.5
        x,y,z = q.T[:3]
        legal = sh.Polygon(b['p'])
        if i==4368:
            assert 51.20<p.area<51.22 and 31.12<legal.area<31.14
            assert not sh.contains_xy(p,x,z).any()
            # Same neighbour to the west and same eastern roof in HRES
            # (44m) and cycle 2 (50m). The C polygon covers the west only.
            for left,north,scale,neighbour,roof in [
                    (-20,-1228,44/580,(139,290),(312,283)),
                    (-31,-1230,50/350,(154,172),(242,165))]:
                for j,uv in [(4293,neighbour),(4368,roof)]:
                    centre=np.array([left,north])+np.array(uv)*scale
                    assert plans[j].centroid.distance(sh.Point(centre))<1.2
                assert legal.centroid.distance(sh.Point(centre))>1.5
            r = next(q for q in read(DATA/'rs-stavby.geojson')['features']
                     if q['properties']['id']=='Building.1610980')
            assert r['properties']['heightAboveGround'] is None
            o = scene['origin']
            xy = np.array(r['geometry']['coordinates'][0])-[o['lon'],o['lat']]
            xy *= [111320*np.cos(np.deg2rad(o['lat'])),-111320]
            assert p.hausdorff_distance(sh.Polygon(xy))<.0001
        elif i==2069:
            assert 16.69<p.area<16.71 and 136<legal.area<137
            observed = sh.Point(107+267*46/580,466+214*46/580)
            assert p.centroid.distance(observed)<1
            r = next(q for q in read(DATA/'rs-stavby.geojson')['features']
                     if q['properties']['id']=='Building.1965533')
            assert r['properties']['heightAboveGround'] is None
            o = scene['origin']
            xy = np.array(r['geometry']['coordinates'][0])-[o['lon'],o['lat']]
            xy *= [111320*np.cos(np.deg2rad(o['lat'])),-111320]
            assert p.hausdorff_distance(sh.Polygon(xy))<.0001
            # Sparse vertical evidence is local to the small structure.
            inner = sh.contains_xy(p.buffer(-.5),x,z)
            assert inner.sum()==8
            assert abs(float(y[inner].max())-b['baseY']-3.59)<.005
        elif i==6475:
            mask = sh.contains_xy(legal.buffer(-.85,join_style='mitre'),x,z)
            h = (y-dem.height(x,z))[mask]
            assert len(h)==25 and min(h)>5.9 and max(h)<8.3
            # Preserve the uncertainty about a small cluster above
            # the eastern bay. It cannot support a full-span roof.
            assert np.ptp(x[mask])<2 and np.ptp(z[mask])<2
            assert p.area<.1*legal.area
        else:
            assert not sh.contains_xy(p,x,z).any()
        print(i, 'visible obstacle area',round(p.area,2),'road clearance',round(lane,2))

    # Local XZ reference pixels (not building addresses). Cross-check
    # the west garage and the southern wing against the same grid.
    for i,x,z,u,v in [(4142,-1434,-1012,173,174),(4147,-1442,-976,182,168)]:
        centre = np.array([x,z]) + (np.array([u,v])-175)*44/350
        assert plans[i].centroid.distance(sh.Point(centre))<1.2
    # Tank. HRES centre (142,155) on 350 px, 50 m around (-1408,-1006).
    # In cycle 2 the east edge of the water remains at x=185 px.
    observed = np.array([-1408,-1006]) + (np.array([142,155])-175)*50/350
    assert plans[4134].centroid.distance(sh.Point(observed))<.55
    assert plans[4134].centroid.distance(sh.Polygon(audit[4134]['p']).centroid)>5
    assert plans[4134].distance(plans[4130])>4
    # Shed. HRES centre (118,154) on 350 px, 44 m around (-1409,-990).
    # The same shed is visible at (120,156) px in Ortofoto_2cyklus.
    observed = np.array([-1409,-990]) + (np.array([118,154])-175)*44/350
    assert plans[3950].centroid.distance(sh.Point(observed))<1
    ref = next(q for q in read(DATA/'rs-stavby.geojson')['features']
               if q['properties']['id']=='Building.2274404')
    assert ref['properties']['heightAboveGround'] is None
    o = scene['origin']
    local = (np.array(ref['geometry']['coordinates'][0])-[o['lon'],o['lat']])
    local *= [111320*np.cos(np.deg2rad(o['lat'])),-111320]
    assert plans[3950].hausdorff_distance(sh.Polygon(local))<.0001
    assert plans[3950].centroid.distance(sh.Polygon(audit[3950]['p']).centroid)>7


if __name__=='__main__':
    check()
