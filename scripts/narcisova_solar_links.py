"""Reproject Building.2623216 and validate reciprocal parcel links in one pass.

Run node scripts/city_map.mjs, then python3 -B scripts/narcisova_solar_links.py --write.
Without --write this only verifies the committed datasets.
"""
import argparse
import csv
import io
import json
import math
from pathlib import Path
from tempfile import NamedTemporaryFile

from west_hall_links import read, compact, DATA


def main(write=False):
    from shapely import Polygon
    index = 6578
    ref = '9F843D73-8E14-4DEA-A5F9-3EE79B1D2651'
    lots = [f'852422_3177/{i}.C' for i in (33, 44, 42)]
    scene = read('rs-city-map.json')
    o = scene['origin']
    scale = 111320 * math.cos(math.radians(o['lat']))
    feature, = (f for f in read('rs-stavby.geojson')['features']
                if f['properties']['localId'] == ref)
    prop = feature['properties']
    assert prop['id'] == 'Building.2623216'
    assert prop['heightAboveGround'] is None and prop['currentUse'] is None
    # The roof was scanned. It is not a measured BU height.
    bu = read('rs-bu.json')
    assert str(index) not in bu and all(row.get('ref') != ref for row in bu.values())
    geo, = feature['geometry']['coordinates']
    assert geo[0] == geo[-1]
    official = Polygon([((x-o['lon'])*scale,(o['lat']-z)*111320) for x,z in geo[:-1]])
    buildings = scene['buildings']
    assert [i for i,b in enumerate(buildings) if b.get('zbgis') == ref] == [index]
    plan = Polygon(buildings[index]['p'])
    neighbour = Polygon(buildings[5267]['p'])
    assert plan.is_valid and round(plan.area,2) == 950.99
    assert round(plan.intersection(official).area / plan.union(official).area,4) == .9766
    assert plan.intersection(neighbour).area < .001
    assert plan.boundary.intersection(neighbour.boundary).length > 25
    links = read('rs-building-parcels.json')
    assert links.get(str(index),[]) in ([],lots)
    links[str(index)] = lots
    expected = {lot:[index] for lot in lots}
    refs = {ref:index}
    ids = {index}

    def repair(rows, get_refs):
        found = set()
        for row in rows:
            lot = row['id']
            if lot not in expected:
                assert ref not in get_refs(row)
                assert not any(i in ids for i in row['buildings'])
                continue
            assert lot not in found
            found.add(lot)
            # Multiple measured structures can share C or E parcels.
            # Keep current occupants and add only missing references.
            assert sorted(refs[r] for r in get_refs(row) if r in refs) == sorted(expected[lot])
            assert all(i not in ids or i in expected[lot] for i in row['buildings'])
            for i in expected[lot]:
                if i not in row['buildings']:
                    row['buildings'].append(i)
        assert found == set(expected)

    out = {'rs-building-parcels.json':compact(links)+b'\n'}
    rows = read('rs-parcels.json')
    repair(rows, lambda r: [s['ref'] for s in r['stavby']])
    out['rs-parcels.json'] = compact(rows)+b'\n'
    cat = read('rs-kataster.geojson')
    repair((f['properties'] for f in cat['features']), lambda r: r['bu_refs'])
    out['rs-kataster.geojson'] = compact(cat)
    text = (DATA/'rs-kataster.csv').read_bytes().decode('utf-8-sig')
    rows = list(csv.DictReader(io.StringIO(text, newline=''), delimiter=';'))
    original = {r['id']:r['buildings'] for r in rows}
    for r in rows:
        r['buildings'] = json.loads(r['buildings'])
    repair(rows, lambda r: json.loads(r['bu_refs']))
    buf = io.StringIO(newline='')
    emit = csv.DictWriter(buf, fieldnames=rows[0].keys(), delimiter=';')
    emit.writeheader()
    for r in rows:
        r['buildings'] = str(r['buildings']) if r['id'] in expected else original[r['id']]
        emit.writerow(r)
    payload = buf.getvalue()
    assert len(payload.splitlines()) == len(text.splitlines())
    assert sum(a != b for a,b in zip(payload.splitlines(),text.splitlines())) <= len(expected)
    out['rs-kataster.csv'] = payload.encode('utf-8-sig')
    for name, content in out.items():
        dest = DATA / name
        if dest.read_bytes() == content:
            continue
        if not write:
            raise ValueError(f'Stale reverse link in {name}, run --write')
        with NamedTemporaryFile(dir=DATA, delete=False) as tmp:
            tmp.write(content)
        path = Path(tmp.name)
        path.chmod(dest.stat().st_mode & 0o777)
        path.replace(dest)
        print('Updated', name)
    print('Solar annex',index,'linked to',len(expected),'parcels, no official BU height')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    main(parser.parse_args().write)
