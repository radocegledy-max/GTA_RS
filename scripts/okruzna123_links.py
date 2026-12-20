"""Reproject two adjoining C parcels and roofs, with one measured BU height.

Run after city_map.mjs, okruzna121_links.py and tomasova122_links.py. The BU
without a height remains referenced in CP, with no manufactured survey entry.
"""
import argparse
import csv
import math
import json
from shapely import Polygon
from west_hall_links import read, compact, DATA


def main(write=False):
    rows=read(DATA.parents[1]/'src/data/okruzna123.json')
    scene=read('rs-city-map.json')
    origin=scene['origin']
    scale=111320*math.cos(math.radians(origin['lat']))
    bu=read('rs-bu.json')
    source={f['properties']['localId']:f for f in read('rs-stavby.geojson')['features']}
    links=read('rs-building-parcels.json')
    assert [r['i'] for r in rows]==[1710,1711]
    targets={1710:'852473_41/3.C',1711:'852473_46/2.C'}
    parcels={f['properties']['id']:f for f in read('rs-kataster.geojson')['features'] if f['properties']['id'] in targets.values()}

    def footprint(f,places):
        geo,=f['geometry']['coordinates']
        assert geo[0]==geo[-1]
        return Polygon([(round((x-origin['lon'])*scale,places),round((origin['lat']-y)*111320,places)) for x,y in geo[:-1]])

    for r in rows:
        i=r['i']
        ref=r['ref']
        f=source[ref]
        prop=f['properties']
        assert prop['id']==r['label'] and prop['currentUse'].endswith('/individualResidence')
        assert prop['heightAboveGround']==r['height']
        shape=footprint(f,4)
        assert shape.symmetric_difference(Polygon(r['official'])).area<.001
        assert footprint(parcels[targets[i]],5).symmetric_difference(Polygon(r['ground'])).area<.001
        assert scene['buildings'][i]['p']==r['p']
        assert links[str(i)]==r['lots']==[targets[i]]
        if i==1710:
            assert shape.symmetric_difference(Polygon(r['p'])).area<.001
            assert prop['heightAboveGround_uom']=='m' and prop['status'].endswith('/measured')
            assert [j for j,b in enumerate(scene['buildings']) if b.get('zbgis')==ref]==[i]
            expected=dict(ref=ref,h=r['height'],use='individualResidence',iou=1)
            assert bu.get(str(i),expected)==expected
            bu[str(i)]=expected
        else:
            assert r['height'] is None and str(i) not in bu
        assert not any(b['ref']==ref and k!=str(i) for k,b in bu.items())

    for table in (read('rs-parcels.json'),(f['properties'] for f in parcels.values()),
                  csv.DictReader((DATA/'rs-kataster.csv').open(encoding='utf-8-sig'),delimiter=';')):
        found=[]
        for row in table:
            ids=row['buildings']
            if isinstance(ids,str):
                ids=json.loads(ids)
            for i in ids:
                if i not in targets:
                    continue
                assert targets[i]==row['id']
                refs=[s['ref']for s in row['stavby']] if 'stavby' in row else row['bu_refs']
                if isinstance(refs,str):
                    refs=json.loads(refs)
                assert rows[i-1710]['ref'] in refs
                found.append(i)
        assert sorted(found)==sorted(targets)
    content=compact(bu)+b'\n'
    path=DATA/'rs-bu.json'
    if content!=path.read_bytes():
        if not write:
            raise ValueError('Run okruzna123_links.py --write after the map refresh')
        assert not path.is_symlink()
        path.write_bytes(content)
    print('Okružná: two C parcels, one measured height, three reverse indexes verified.')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write',action='store_true')
    main(parser.parse_args().write)
