"""Reproject each measured BU and validate reciprocal parcel links in one pass.

Run node scripts/city_map.mjs, then python3 -B scripts/outer_halls_links.py --write.
Without --write this only verifies the committed datasets.
"""
import argparse
from collections import defaultdict
import csv
import io
import json
import math
from pathlib import Path
from tempfile import NamedTemporaryFile

from west_hall_links import read, compact, DATA


def main(write=False):
    records = read(DATA.parents[1] / 'src/data/outer-halls.json')
    records += read(DATA.parents[1] / 'src/data/hall-revisions.json')
    ids = {q['i']: q for q in records}
    refs = {q['ref']: q['i'] for q in records}
    assert len(records) == len(ids) == len(refs)
    source = {f['properties']['localId']: f for f in read('rs-stavby.geojson')['features']}
    scene = read('rs-city-map.json')
    o = scene['origin']
    scale = 111320 * math.cos(math.radians(o['lat']))
    bu = read('rs-bu.json')
    links = read('rs-building-parcels.json')
    expected = defaultdict(list)
    for i, b in enumerate(scene['buildings']):
        if b.get('zbgis') in refs:
            assert i == refs[b['zbgis']]
    for key, row in bu.items():
        if row.get('ref') in refs:
            assert int(key) == refs[row['ref']]
    for i, r in ids.items():
        ref = r['ref']
        f = source[ref]
        prop = f['properties']
        assert prop['id'] == r['label']
        for k, v in [('status','measured'), ('heightReference','topOfConstruction'),
                     ('lowReference','lowestgroundPoint'), ('currentUse',r['use'])]:
            assert prop[k].endswith('/' + v)
        assert prop['heightAboveGround_uom'] == 'm' and prop['heightAboveGround'] == r['height']
        geo, = f['geometry']['coordinates']
        assert geo[0] == geo[-1]
        p = [[round((x-o['lon'])*scale,4),round((o['lat']-z)*111320,4)] for x,z in geo[:-1]]
        b = scene['buildings'][i]
        ordered = [p[0],*p[:0:-1]]
        iou = 1
        if i == 6565:
            # C 3713/5: the second short spur on the southwest edge
            # is absent in the orthophoto. Do not invent a 22 m² roof.
            from shapely import Polygon
            assert r['omitted'] == [6,7]
            source_plan = Polygon(ordered)
            ordered = [pt for k,pt in enumerate(ordered) if k not in r['omitted']]
            plan = Polygon(ordered)
            iou = round(plan.intersection(source_plan).area / plan.union(source_plan).area,4)
            assert iou == .9789
        if i == 6566:
            # Join to facade 4104_4 without overlapping its footprint.
            from shapely import Polygon
            source_plan = Polygon(ordered)
            parent = scene['buildings'][4104]['p']
            assert [-907.1,-313.2] in parent and [-883.2,-348.5] in parent
            ordered = [[-907.1,-313.2],*ordered[1:3],[-883.2,-348.5]]
            plan = Polygon(ordered)
            assert plan.intersection(Polygon(parent)).area < .001
            iou = round(plan.intersection(source_plan).area / plan.union(source_plan).area,4)
            assert iou == .9414
        if i == 6569:
            # Roof confirmed over the siding. The northern return of the
            # BU envelope has no visible roof. Do not cover the whole plot.
            from shapely import Polygon
            source_plan, plan = Polygon(ordered), Polygon(r['p'])
            iou = round(plan.intersection(source_plan).area / plan.union(source_plan).area,4)
            assert .61 < iou < .62 and plan.difference(source_plan).area < .001
            ordered = r['p']
        if 'sourceStart' in r:
            from shapely import Polygon
            source_plan, plan = Polygon(ordered), Polygon(r['p'])
            iou = round(plan.intersection(source_plan).area / plan.union(source_plan).area,4)
            assert iou == r['iou']
            ordered = r['p']
        if i == 6560:
            assert prop['buildingNature'].endswith('/silo')
        assert b['zbgis'] == ref and b['p'] == r['p'] == ordered, i
        row = dict(ref=ref, use=r['use'], h=prop['heightAboveGround'], iou=iou)
        previous = bu.get(str(i), row)
        if previous != row:
            assert previous == dict(row, iou=r['previousIoU'])
        bu[str(i)] = row
        old = links.get(str(i), r['lots'])
        # 4123 used to cover both 2730/55 and 2730/56. The west
        # wing has its own measured BU (697605) wholly on 2730/56.
        if i == 4123 and old != r['lots']:
            assert sorted(old) == ['852422_2730/55.C','852422_2730/56.C']
            assert r['lots'] == ['852422_2730/55.C']
            assert ids[6572]['lots'] == ['852422_2730/56.C']
        elif old != r['lots']:
            assert old == [{
                3862: '852422_3778/9.C',
                4132: '852422_2780/18.C',
                4130: '852422_2903/146.C',
                4161: '852422_2830/8.C',
                4229: '852422_2830/7.C',
                4493: '852422_2711/7.C',
                4133: '852422_2903/24.C',
                5131: '852422_483/10.C',
            }[i]]
            assert set(old) < set(r['lots'])
        links[str(i)] = r['lots']
        for lot in r['lots']:
            expected[lot].append(i)

    def repair(rows, get_refs):
        found = set()
        for row in rows:
            lot = row['id']
            if lot not in expected:
                assert not any(i in ids for i in row['buildings'])
                continue
            assert lot not in found
            found.add(lot)
            # Multiple measured structures can share C or E parcels.
            # Keep current occupants and add only missing references.
            assert sorted(refs[r] for r in get_refs(row) if r in refs) == sorted(expected[lot])
            if lot == '852422_2730/56.C' and 4123 in row['buildings']:
                assert expected[lot] == [6572]
                row['buildings'].remove(4123)
            assert all(i not in ids or i in expected[lot] for i in row['buildings'])
            for i in expected[lot]:
                if i not in row['buildings']:
                    row['buildings'].append(i)
        assert found == set(expected)

    out = {'rs-bu.json': compact(bu)+b'\n', 'rs-building-parcels.json':compact(links)+b'\n'}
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
    print(len(records),'measured structures on',len(expected),'parcels')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    main(parser.parse_args().write)
