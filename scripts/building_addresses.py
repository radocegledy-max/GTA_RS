"""Spatial join of game footprints and address points from Register adries MV SR.

Run from the repository with Python 3, Shapely 2, Node and the app's npm packages:
    python3 -B scripts/building_addresses.py --write
    python3 -B scripts/building_addresses.py --csv /path/to/addresses.csv

Without --write this only verifies src/data/addresses.json. The second command
uses a local copy of the semicolon-delimited UTF-8 regional register. No account,
private data or address search queries are needed. The public CSV and address
point coordinates are not bundled. Values are strings separated by " · " for
several entrances. A missing key means no sufficiently clear match.

Source: Ministerstvo vnútra SR, Adresy podľa krajov (csv), Banskobystrický kraj.
https://data.slovensko.sk/datasety/b27f57f1-7e76-45e0-8968-631f9176b2e9
CC0 1.0, https://creativecommons.org/publicdomain/zero/1.0/
Snapshot 2026-12-10, SHA-256
5287f03aca304ef6a6e2860868212c1cecd8552a6fbfee0fd0d5b0f87cf60e6c
Footprints: © OpenStreetMap contributors (ODbL), GKÚ Bratislava, ZBGIS (CC BY 4.0),
and the local Čierny orol outline. Associations are derived, not certified.
"""
import argparse
from collections import Counter, defaultdict
import csv
import hashlib
import io
import json
import math
from pathlib import Path
import re
import subprocess
from urllib.request import urlopen

from shapely import Point, Polygon, STRtree, make_valid

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/data/addresses.json'
URL = 'https://data.slovensko.sk/download?id=fdcfac56-1ebc-46db-a2af-03707cbf115e'
CITY = 'Rimavská Sobota'


def footprints():
    # Use the editor's exact IDs including its one locally reconstructed building.
    osm = json.loads((ROOT/'public/data/rimavska-sobota-osm.json').read_text())
    rows = osm['buildings']
    models = json.loads((ROOT/'public/data/rs-buildings-3d.json').read_text())
    for item in models:
        rows[item['i']].update(p=item['p'], ho=item.get('ho', []))
    command = """
        import {OROL_ID, orolRaw} from './src/engine/ciernyOrol.js';
        console.log(JSON.stringify([OROL_ID, orolRaw]));
    """
    extra, record = json.loads(subprocess.check_output(
        ['node', '--input-type=module', '-e', command], cwd=ROOT))
    if extra != len(rows):
        raise ValueError('Review Čierny orol ID after a geometry update')
    rows.append(record)
    polygons = []
    for row in rows:
        geom = Polygon(row['p'], row.get('ho', []))
        if not geom.is_valid:
            geom = make_valid(geom)
        polygons.append(geom)
    return rows, polygons, osm['origin']


def read_points(source, origin, counts):
    data = source.read_bytes() if source else urlopen(URL, timeout=90).read()
    print('MV SR CSV SHA-256', hashlib.sha256(data).hexdigest())
    scale = 111320 * math.cos(math.radians(origin['lat']))
    points, labels = [], []
    for row in csv.DictReader(io.StringIO(data.decode('utf-8-sig')), delimiter=';'):
        if row['OBEC'] != CITY or row['OKRES'] != CITY:
            continue
        counts['city records'] += 1
        if not row['ADRBOD_X'] or not row['ADRBOD_Y'] or not row['SUPISNE_CISLO']:
            counts['missing coordinates or number'] += 1
            continue
        lon = float(row['ADRBOD_X'].replace(',', '.'))
        lat = float(row['ADRBOD_Y'].replace(',', '.'))
        x = (lon - origin['lon']) * scale
        z = (origin['lat'] - lat) * 111320
        points.append(Point(x, z))
        labels.append((row['ULICA'].strip(), row['SUPISNE_CISLO'].strip(),
                       row['ORIENTACNE_CISLO_CELE'].strip(), row['CAST_OBCE'].strip()))
    return points, labels


def natural(text):
    return [int(piece) if piece.isdigit() else piece for piece in re.split(r'(\d+)', text)]


def format_address(item):
    street, reg, number, part = item
    suffix = f'/{number}' if number else ''
    if street:
        return f'{street} {reg}{suffix}'
    return f'{part or CITY}, súp. č. {reg}{suffix}'


def match(source):
    rows, polys, origin = footprints()
    index = STRtree(polys)
    counts = Counter()
    points, labels = read_points(source, origin, counts)
    addresses = STRtree(points)
    matches = defaultdict(list)
    for pt, label in zip(points, labels):
        # Exclude placeholders where many records share the same coordinates.
        if len(addresses.query(pt, predicate='dwithin', distance=.15)) != 1:
            counts['coincident point'] += 1
            continue
        close = sorted((polys[i].distance(pt), int(i))
                       for i in index.query(pt, predicate='dwithin', distance=2))
        if not close or close[0][0] > .75:
            counts['outside or too far'] += 1
            continue
        dist, key = close[0]
        # Never choose between adjoining houses at the party wall. A point
        # just outside a plan needs a metre of separation from alternatives.
        if len(close)>1 and close[1][0] <= dist + (.35 if dist == 0 else 1.0):
            counts['ambiguous'] += 1
            continue
        if rows[key]['t'] in ('roof', 'bridge') or polys[key].area < 10:
            counts['not a building'] += 1
            continue
        if dist and any(Polygon(hole).covers(pt) for hole in rows[key].get('ho', [])):
            counts['courtyard'] += 1
            continue
        matches[key].append((dist, label))

    result = {}
    for key in sorted(matches):
        candidates = matches[key]
        # Multiple entrances are expected in apartment blocks. Multiple bare
        # registration numbers on the same plan may indicate merged outbuildings.
        if len(candidates) > 1 and any(not item[1][0] for item in candidates):
            named = [pair for pair in candidates if pair[1][0]]
            counts['mixed registration numbers'] += len(candidates)-len(named)
            candidates = named
        if not candidates:
            continue
        texts = sorted({format_address(label) for _,label in candidates}, key=natural)
        result[str(key)] = ' · '.join(texts)
        for dist,_ in candidates:
            counts['inside' if dist==0 else 'nearby'] += 1
        counts['entrances'] += len(texts)
        counts['multiple entrances'] += int(len(texts)>1)
        counts['houses with street name'] += int(bool(candidates[0][1][0]))
    if not result:
        raise ValueError('No matches, check the selected regional register and coordinates')
    print(len(result), 'identified buildings;', dict(counts))
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--csv', type=Path, help='MV SR Banskobystrický kraj snapshot')
    parser.add_argument('--write', action='store_true', help='update the editor lookup')
    args = parser.parse_args()
    output = match(args.csv)
    if args.write:
        OUT.write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n')
    elif json.loads(OUT.read_text()) != output:
        raise SystemExit('Address data differs from this snapshot')
