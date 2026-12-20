"""Check the full Tržná house and its adjoining rear section against BU and CP."""
import argparse
import csv
import json
import math
from shapely import Polygon
from west_hall_links import read, compact, DATA


def main(write=False):
    a,b=read(DATA.parents[1]/'src/data/trzna125.json')
    scene=read('rs-city-map.json')
    origin=scene['origin']
    scale=111320*math.cos(math.radians(origin['lat']))
    bu=read('rs-bu.json')
    source=next(f for f in read('rs-stavby.geojson')['features'] if f['properties']['localId']==a['ref'])
    prop=source['properties']
    assert prop['id']==a['label']
    assert prop['currentUse'].endswith('/individualResidence')
    assert prop['heightAboveGround']==a['height'] and prop['heightAboveGround_uom']=='m'
    assert prop['status'].endswith('/measured')
    links=read('rs-building-parcels.json')
    lots=['852422_1276.C','852422_1277.C']
    assert sorted(links['2727'])==lots and links['2721']==lots[:1]
    assert [a['i'],b['i']]==[2727,2721]

    def footprint(f):
        geo,=f['geometry']['coordinates']
        assert geo[0]==geo[-1]
        return Polygon([(round((x-origin['lon'])*scale,4),round((origin['lat']-y)*111320,4)) for x,y in geo[:-1]])

    shape=footprint(source)
    assert shape.symmetric_difference(Polygon(a['official'])).area<.001
    assert scene['buildings'][2727]['p']==a['p']
    assert Polygon(scene['buildings'][2721]['p']).symmetric_difference(Polygon(b['p'])).area<.001
    assert [j for j,row in enumerate(scene['buildings']) if row.get('zbgis')==a['ref']]==[2727]
    main=Polygon(a['p'])
    site=main.union(Polygon(b['p']))
    assert shape.difference(site).area<1.6
    iou=round(main.intersection(shape).area/main.union(shape).area,4)
    assert iou>.88
    expected=dict(ref=a['ref'],h=a['height'],use='individualResidence',iou=iou)
    assert bu.get('2727',expected)==expected
    assert not any(row['ref']==a['ref'] and k!='2727' for k,row in bu.items())
    bu['2727']=expected
    lotdata={f['properties']['id']:f for f in read('rs-kataster.geojson')['features'] if f['properties']['id'] in lots}
    building=footprint(lotdata[lots[0]])
    ground=Polygon(a['ground']).union(Polygon(b['ground']))
    assert ground.intersection(building).area/building.area>.92
    assert Polygon(b['ground']).difference(building).area<.001
    for table in (read('rs-parcels.json'),(f['properties'] for f in lotdata.values()),
                  csv.DictReader((DATA/'rs-kataster.csv').open(encoding='utf-8-sig'),delimiter=';')):
        found=[]
        for row in table:
            ids=row['buildings']
            if isinstance(ids,str):
                ids=json.loads(ids)
            for i in ids:
                if i not in (2721,2727):
                    continue
                assert row['id'] in links[str(i)]
                refs=[s['ref']for s in row['stavby']] if 'stavby' in row else row['bu_refs']
                if isinstance(refs,str):
                    refs=json.loads(refs)
                if row['id']==lots[0]:
                    assert a['ref'] in refs
                found.append(i)
        assert sorted(found)==[2721,2727,2727]
    content=compact(bu)+b'\n'
    path=DATA/'rs-bu.json'
    if content!=path.read_bytes():
        if not write:
            raise ValueError('Run trzna125_links.py --write after the map refresh')
        assert not path.is_symlink()
        path.write_bytes(content)
    print('Tržná 988/21: one BU, two registered IDs, two C parcels, three reverse indexes verified.')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write',action='store_true')
    main(parser.parse_args().write)
