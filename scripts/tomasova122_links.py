"""Verify INSPIRE BU, CP and both directions of links for Novosadská and Lipová.

Run after city_map.mjs and okruzna121_links.py. Only rs-bu.json needs two
associations. The parcel files already contain the correct scene identifiers.
"""
import argparse
import csv
import math
import json
from pathlib import Path
from shapely import Polygon
from west_hall_links import read, compact, DATA


def main(write=False):
    rows=read(DATA.parents[1]/'src/data/tomasova122.json')
    scene=read('rs-city-map.json')
    origin=scene['origin']
    scale=111320*math.cos(math.radians(origin['lat']))
    bu=read('rs-bu.json')
    source={f['properties']['localId']:f for f in read('rs-stavby.geojson')['features']}
    links=read('rs-building-parcels.json')
    assert [r['i'] for r in rows]==[1425,1512]
    targets={1425:'852473_493/1.C',1512:'852473_675/1.C'}
    for r in rows:
        i=r['i']
        ref=r['ref']
        f=source[ref]
        prop=f['properties']
        assert prop['id']==r['label']
        assert prop['heightAboveGround_uom']=='m' and prop['heightAboveGround']==r['height']
        for k,v in [('status','measured'),('heightReference','topOfConstruction'),
                    ('lowReference','lowestgroundPoint'),('currentUse','individualResidence')]:
            assert prop[k].endswith('/'+v)
        geo,=f['geometry']['coordinates']
        assert geo[0]==geo[-1]
        shape=Polygon([(round((x-origin['lon'])*scale,4),round((origin['lat']-y)*111320,4)) for x,y in geo[:-1]])
        assert shape.symmetric_difference(Polygon(r['official'])).area<.001
        plan=Polygon(r['p'])
        # At Novosadská coalesce two collinear street segments (1 cm² per m²).
        assert shape.symmetric_difference(plan).area<.014
        assert scene['buildings'][i]['p']==r['p']
        assert [j for j,b in enumerate(scene['buildings']) if b.get('zbgis')==ref]==[i]
        assert links[str(i)]==r['lots']==[targets[i]]
        iou=round(shape.intersection(plan).area/shape.union(plan).area,4)
        expected=dict(ref=ref,h=r['height'],use='individualResidence',iou=iou)
        assert bu.get(str(i),expected)==expected
        assert not any(b['ref']==ref and k!=str(i) for k,b in bu.items())
        bu[str(i)]=expected
    for table in (read('rs-parcels.json'),(f['properties'] for f in read('rs-kataster.geojson')['features']),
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
                assert bu[str(i)]['ref'] in refs
                found.append(i)
        assert sorted(found)==sorted(targets)
    content=compact(bu)+b'\n'
    path=DATA/'rs-bu.json'
    if content!=path.read_bytes():
        if not write:
            raise ValueError('Run tomasova122_links.py --write after the map refresh')
        assert not path.is_symlink()
        path.write_bytes(content)
    print('Two residential BU, two original parcel links, three reverse indexes verified.')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write',action='store_true')
    main(parser.parse_args().write)
