"""Check BU references and restore reciprocal links for added structures.

node scripts/city_map.mjs
python3 scripts/west_hall_links.py --write
python3 scripts/west_hall_links.py --yard --write
python3 scripts/west_hall_links.py --chapel --write
python3 scripts/west_hall_links.py --shelter --write
python3 scripts/west_hall_links.py --rimava --write
python3 scripts/west_hall_links.py --warehouses --write
python3 scripts/west_hall_links.py
"""
from pathlib import Path
import argparse
import csv
import io
import json
import math
from tempfile import NamedTemporaryFile

DATA = Path(__file__).resolve().parents[1] / 'public/data'
REF = '6A9061C8-18FD-40C8-AC6C-F7535BE19FEF'
ID = 6536
LOTS = ['852473_833/142.C', '852473_833/143.C']


def read(file):
    return json.loads((DATA / file).read_bytes())


def compact(data):
    return json.dumps(data, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode()


def main(write, *, yard=False, chapel=False, shelter=False, rimava=False, hall=None):
    if hall == 6541:
        ref, index = '3A946611-EF84-4EC0-BF72-0E8CEE5F363A', 6541
        lots = ['852422_2730/115.C']
        label, use = 'Building.2424005', 'industrial'
    elif hall == 6542:
        ref, index = '43DD2B4D-FE62-49C7-882D-E9757C4CBF39', 6542
        lots = ['852422_2730/116.C']
        label, use = 'Building.2426524', 'industrial'
    elif rimava:
        ref, index = 'E1460BF2-FBB9-48AC-BBF0-974CB7BACA67', 6540
        lots = ['852422_1670/13.C']
        label, use = 'Building.1063313', 'trade'
    elif shelter:
        ref, index = '351580F8-5080-45AC-9368-4C40ED69A4D1', 6539
        lots = ['852473_895/3.C']
        label, use = 'Building.1064324', 'industrial'
    elif chapel:
        ref, index = '5C645957-8C1E-4F7F-B3FF-50A4E4D510F1', 6538
        lots = ['852422_494/36.C', '852422_502.E']
        label, use = 'Building.1394192', 'publicServices'
    elif yard:
        ref, index, lots = 'FC4C7CF2-5198-4623-86D3-B87128A76780', 6537, ['852422_428.C']
        label, use = 'Building.22724', 'ancillary'
    else:
        ref, index, lots = REF, ID, LOTS
        label, use = 'Building.2419487', 'industrial'

    source, = [f for f in read('rs-stavby.geojson')['features'] if f['properties']['localId'] == ref]
    props = source['properties']
    assert props['id'] == label
    for k, v in [('status','measured'), ('heightReference','topOfConstruction'),
                 ('lowReference','lowestgroundPoint'), ('currentUse',use)]:
        assert props[k].endswith('/' + v)
    assert props['heightAboveGround_uom'] == 'm' and props['heightAboveGround'] == {6538:11, 6539:2, 6540:3, 6542:7}.get(index,6)
    geo = source['geometry']['coordinates'][0][:-1]
    origin = read('rimavska-sobota-osm.json')['origin']
    cx, cz = origin['lon'], origin['lat']
    scale = 111320 * math.cos(math.radians(cz))
    ring = [[round((x-cx)*scale,4), round((cz-z)*111320,4)] for x,z in geo]
    assert len(ring) == {6536:5, 6538:6, 6539:9}.get(index,4)
    ordered = [ring[0], *ring[:0:-1]] if index != ID else [ring[1], ring[0], *ring[:1:-1]]
    p = read('rs-city-map.json')['buildings']
    assert p[6535]['zbgis'] == 'FF5E9FA8-3A47-4F4A-9270-6FDF24964AA7'
    iou = 1
    if shelter:
        from shapely.geometry import Polygon
        assert p[index]['zbgis'] == ref and len(p[index]['p']) == 9
        assert ordered[3:] == p[index]['p'][3:]
        assert p[60]['zbgis'] == '8B7902D6-70E4-469B-AA40-5C9F1776A9B6'
        assert p[60]['p'][1:3] == [ordered[5], ordered[4]]
        plan, surveyed = Polygon(p[index]['p']), Polygon(ordered)
        assert plan.is_valid and not plan.intersection(Polygon(p[60]['p'])).area
        iou = round(plan.intersection(surveyed).area / plan.union(surveyed).area, 4)
        assert iou == .9341
    elif chapel:
        from shapely.geometry import Polygon
        assert props['buildingNature'].endswith('/chapel')
        assert ordered == [[579.2541,-639.0364],[581.1921,-634.4435],[586.3671,-636.6252],
                           [588.4625,-637.5095],[586.5338,-642.113],[583.6782,-640.91]]
        # The curved end and both long walls come from SRF1, so a
        # perfect overlap with the smaller BU rectangle is incorrect.
        assert p[index]['zbgis'] == ref and len(p[index]['p']) == 17
        plan, surveyed = Polygon(p[index]['p']), Polygon(ordered)
        assert plan.is_valid and abs(plan.area - 60.01345) < .001
        iou = round(plan.intersection(surveyed).area / plan.union(surveyed).area, 4)
        assert .515 < iou < .517
    elif not write or len(p) > index:
        assert p[index]['zbgis'] == ref and p[index]['p'] == ordered
    assert all(i == index or b.get('zbgis') != ref for i,b in enumerate(p))

    # Check every input before writing. Retain the existing file formats
    # and avoid reassigning a slot reserved by another source.
    out = {}
    bu = read('rs-bu.json')
    assert all(k == str(index) or v['ref'] != ref for k,v in bu.items())
    survey = dict(ref=ref, use=use, h=props['heightAboveGround'], iou=iou)
    assert bu.get(str(index), survey) == survey
    bu[str(index)] = survey
    out['rs-bu.json'] = compact(bu) + b'\n'
    links = read('rs-building-parcels.json')
    assert links.get(str(index), lots) == lots
    links[str(index)] = lots
    out['rs-building-parcels.json'] = compact(links) + b'\n'

    def repair(rows, refs):
        found = []
        for obj in rows:
            if obj['id'] in lots:
                assert refs(obj) == [ref] and obj['buildings'] in ([], [index])
                obj['buildings'] = [index]
                found.append(obj['id'])
            else:
                assert index not in obj['buildings']
        assert sorted(found) == lots

    compact_rows = read('rs-parcels.json')
    repair(compact_rows, lambda r: [s['ref'] for s in r['stavby']])
    out['rs-parcels.json'] = compact(compact_rows) + b'\n'
    cat = read('rs-kataster.geojson')
    repair((f['properties'] for f in cat['features']), lambda r: r['bu_refs'])
    out['rs-kataster.geojson'] = compact(cat)
    csv_file = DATA / 'rs-kataster.csv'
    text = csv_file.read_bytes().decode('utf-8-sig')
    rows = list(csv.DictReader(io.StringIO(text, newline=''), delimiter=';'))
    original = {r['id']:r['buildings'] for r in rows}
    for r in rows:
        r['buildings'] = json.loads(r['buildings'])
    repair(rows, lambda r: json.loads(r['bu_refs']))
    buf = io.StringIO(newline='')
    emit = csv.DictWriter(buf, fieldnames=rows[0].keys(), delimiter=';')
    emit.writeheader()
    for r in rows:
        r['buildings'] = str([index]) if r['id'] in lots else original[r['id']]
        emit.writerow(r)
    payload = buf.getvalue()
    assert len(payload.splitlines()) == len(text.splitlines())
    assert sum(a != b for a,b in zip(payload.splitlines(),text.splitlines())) <= len(lots)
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
    print('Verified', index, ref, *lots)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    which = parser.add_mutually_exclusive_group()
    which.add_argument("--warehouses", action="store_true", help="Haly C 2730/115 a 2730/116")
    which.add_argument("--rimava", action="store_true", help="Prestrešenie C 1670/13")
    which.add_argument("--shelter", action="store_true", help="Priemyselný dvor C 895/3")
    which.add_argument("--chapel", action="store_true", help="Kaplnka C 494/36 a E 502")
    which.add_argument("--yard", action="store_true", help="Dostojevského C 428")
    args = parser.parse_args()
    if args.warehouses:
        for i in [6541,6542]:
            main(args.write, hall=i)
    else:
        main(args.write, yard=args.yard, chapel=args.chapel, shelter=args.shelter, rimava=args.rimava)
