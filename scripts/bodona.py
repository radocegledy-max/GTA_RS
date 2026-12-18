"""Rebuild or verify the three-section block at Tomášová C 833/70.

python3 -B scripts/bodona.py [--check]
Source: GKÚ Bratislava, ZBGIS INSPIRE Buildings and ÚGKK SR, INSPIRE CP,
CC BY 4.0, locally projected with the same convention as zbgis_heights.py.
Requires Shapely 2 and NumPy. Uses only checked-in data.
"""
import argparse
import gzip
import json
import math

import numpy as np
import shapely as sh
from shapely.geometry import shape

from audit_returns import DATA, HEADER, ROOT, TILES, read

TARGET = ROOT / 'src/data/bodona.json'
PARCEL = '852473_833/70.C'
BLOCK = 5783


def returns(bounds):
    """Registered SRF1 points for this small window, in game metres."""
    left, top, right, bottom = bounds
    dx, dz = read(DATA / 'rs-wall-alignment.json')['registration']['bias']
    for tile in read(TILES / 'index.json')['tiles']:
        if not (left-45 < tile['cx'] < right+45 and top-45 < tile['cz'] < bottom+45):
            continue
        with gzip.open(TILES / tile['file'], 'rb') as stream:
            magic, n, x, y, z, sx, sy, sz, _ = HEADER.unpack(stream.read(HEADER.size))
            assert magic == b'SRF1' and n == tile['n']
            deltas = np.frombuffer(stream.read(6*n), '<u2').reshape((3, n))
        yield np.array([x-dx,y,z-dz]) + np.cumsum(deltas.T, axis=0, dtype=np.uint16) * (
            np.array([sx,sy,sz])/65535)


def build():
    osm = read(DATA / 'rimavska-sobota-osm.json')
    origin = osm['origin']
    lat, lon = origin['lat'], origin['lon']
    scale = np.array([111320*math.cos(math.radians(lat)), -111320])
    parcel, = [p for p in read(DATA / 'rs-parcels.json') if p['id'] == PARCEL]
    assert parcel['buildings'] == [BLOCK]
    keys = sorted(a['ref'] for a in parcel['stavby'])
    assert len(keys) == 3 and osm['buildings'][BLOCK]['zbgis'] in keys
    parts = {}
    for feature in read(DATA / 'rs-stavby.geojson')['features']:
        props = feature['properties']
        key = props['localId']
        if key not in keys:
            continue
        for field, value in [('status','measured'), ('heightReference','topOfConstruction'),
                             ('lowReference','lowestgroundPoint'), ('currentUse','residential')]:
            assert props[field].split('/')[-1] == value
        assert props['heightAboveGround'] == 29 and props['heightAboveGround_uom'] == 'm'
        parts[key] = sh.transform(shape(feature['geometry']), lambda a:(a-[lon,lat])*scale)
    assert sorted(parts) == keys
    outline = sh.union_all(list(parts.values()))
    assert outline.geom_type == 'Polygon' and outline.is_valid and not outline.interiors
    assert 1269 < outline.area < 1273 and len(outline.exterior.coords) == 13
    # The cadastral boundary is offset from the facades. Check the relationship,
    # then retain the measured building geometry, including the two offsets.
    lot = sh.Polygon(parcel['rings'][0])
    assert outline.intersection(lot).area > outline.area*.85
    for i,b in enumerate(osm['buildings']):
        if i != BLOCK:
            assert outline.intersection(sh.Polygon(b['p']).buffer(0)).area < .01, i
    for road in osm['roads']:
        line = sh.LineString(road['p'])
        assert not outline.intersects(line), road
    x,y,z = np.vstack(list(returns(outline.bounds))).T
    for key in keys:
        g = parts[key]
        m = (y>7)&(y<27)&sh.contains_xy(g.buffer(1.6),x,z)&~sh.contains_xy(g.buffer(-1.6),x,z)
        print(key, f'{g.area:.1f} m², {m.sum()} registered samples along the upper walls')
        assert m.sum() > 5000
    p = np.array(outline.exterior.coords)[:-1].round(4)
    if sh.is_ccw(outline.exterior):
        p = p[::-1]
    p = np.roll(p,-p[:,0].argmax(),axis=0)
    return dict(id=BLOCK,parcel=PARCEL,refs=keys,height=29,p=p.tolist())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    result = build()
    if parser.parse_args().check:
        assert read(TARGET) == result, 'Rebuild src/data/bodona.json'
    else:
        TARGET.write_text(json.dumps(result,indent=2)+'\n')
