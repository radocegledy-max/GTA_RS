#!/usr/bin/env python3
"""Regenerate the Sobôtka extension with Python 3 and Shapely 2.

Run python3 scripts/sobotka_roads.py [--source west.json]. A local snapshot
must be the raw OSM /map.json response for the bbox below. Without --source
fetch the current extract (the map can change between runs).

OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright
"""
import argparse
import json
import math
from collections import defaultdict
from pathlib import Path
from urllib.request import Request, urlopen

from shapely.geometry import LineString, box

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'https://api.openstreetmap.org/api/0.6/map.json?bbox=19.974,48.362,20.003,48.404'
DEST = ROOT / 'src/data/sobotka-roads.json'
# Select ways crossing the western strip. Its eastern edge overlaps the
# original map. Keep complete approaches across that seam, cut only at
# playable boundaries, and let shared nodes identify existing segments.
STRIP = box(-3276, -1920, -1690, 1920)
PLAY = box(-3276, -1920, 1920, 1920)
ROADS = {'trunk', 'primary', 'secondary', 'tertiary', 'residential',
         'unclassified', 'living_street', 'service'}
WATER = {'river', 'stream', 'canal'}


def connected_roads(old, new):
    # Exclude isolated access stubs served only by off-road trails.
    graph = defaultdict(set)
    for way in old + new:
        points = list(map(tuple, way['p']))
        for a, b in zip(points, points[1:]):
            graph[a].add(b)
            graph[b].add(a)
    pending = [tuple(way['p'][0]) for way in old]
    visited = set()
    while pending:
        pt = pending.pop()
        if pt not in visited:
            visited.add(pt)
            pending.extend(graph[pt] - visited)
    result = [way for way in new if tuple(way['p'][0]) in visited]
    if any(way['n'] == 'Sobôtka' and way not in result for way in new):
        raise ValueError('Sobôtka disconnected from the city')
    return result


def align_access(result, base):
    """Align the rendered centre lines without modifying the source OSM."""
    # The gap between BU 6381 and 6440 measures 5.2 m. The original
    # centreline clips the 6440 corner. Fit the shared lane halfway through.
    # A second lane hugs the east facade of 6183 within 0.79 m of its wall.
    # Retain all junctions and store the original points for comparison.
    edits = [
        (109511086, [(-2472.9, -855.1), (-2450.7, -850.2), (-2427.8, -851.2)],
         [(-2459.6, -848.95), (-2455.6, -848.8), (-2443.4, -848.1), (-2438, -848.8)], 4.4),
        (109540999, [(-2251.5, -683.4), (-2250.4, -685.3), (-2244.8, -686.3),
                     (-2236.0, -686.8), (-2234.3, -684.8), (-2231.3, -652.0),
                     (-2232.5, -647.6), (-2247.5, -646.0)],
         [(-2250.4, -686.3), (-2244.8, -687.6), (-2234, -688.5), (-2231.8, -686.5),
          (-2228.7, -651.4), (-2232.5, -648.3)], 3.5),
    ]
    for osm_id, source, interior, width in edits:
        for way in result['roads']:
            if source[0] not in way['p']:
                continue
            i = way['p'].index(source[0])
            if way['p'][i:i+len(source)] == source:
                way.update(sourceP=way['p'].copy(), sourceWay=osm_id, width=width, sidewalk=False)
                way['p'][i+1:i+len(source)-1] = interior
                break

    # Púpavová is a dead end. Stop before the wall of house 4293,
    # leaving room for a bumper behind the final point on the axis.
    # Insert the access junction on L. Svobodu. The original road data
    # stays untouched for source reconstruction and keeps stable indices.
    result['adjustments'] = []
    # Stay between the pairs of canopy posts found in the SRF1 slices.
    # Preserve both junctions of the service lanes and their original IDs.
    loop = base['roads'][279]['p']
    if loop[9:11] == [[-222.7, 806.6], [-211.8, 816.5]]:
        result['adjustments'].append(dict(id=279, p=loop[:9]+[[-223.61, 807.6], [-212.71, 817.5]]+loop[11:]))
    lane = base['roads'][702]['p']
    if lane == [[-1501.1, -420.3], [-1491.0, -435.5]]:
        result['adjustments'].append(dict(id=702, p=[lane[0], [-1497.5, -423.9], [-1492.8, -431.0], lane[-1]]))
    pup = base['roads'][845]['p']
    if pup == [[-10.7, -1199.6], [69.4, -1079.0]]:
        result['adjustments'].append(dict(id=845, p=[[-8.4, -1196.1], pup[1]]))
    street = base['roads'][639]['p']
    if street[6:8] == [[-1907.5, -137.1], [-1878.9, -160.8]]:
        joint = [-1896.16, -146.49]
        result['adjustments'].append(dict(id=639, p=street[:7]+[joint]+street[7:]))
        # SRF1 returns in the third garage aisle, nearest doors 3.74 m
        # and 3.79 m from centre. This is a local survey, not an OSM way.
        result['roads'].append(dict(p=[[-1943.9, -191.7], joint], n='', t='service',
                                    width=5.5, lanes=0, oneway=False, bridge=False,
                                    roundabout=False, source='SRF1'))

    # OSM garage rows split from BU 6098 have ten doors on each side.
    # Join their 7.1 m aisle to the existing access road on the exact
    # centreline rather than leaving an overlapping, disconnected endpoint.
    for road in result['roads']:
        points = road['p']
        if points[1:3] != [(-1934.5, -129.1), (-1965.7, -157.4)]:
            continue
        joint = (-1951.99, -144.965)
        road['sourceP'] = points.copy()
        points.insert(2, joint)
        result['roads'].append(dict(p=[(-1972.65, -108.32), joint], n='', t='service',
                                    lanes=0, oneway=False, bridge=False, roundabout=False,
                                    source='garage-aisle-6098'))
        break


def generate(osm, base):
    origin = base['origin']
    east = 111320 * math.cos(math.radians(origin['lat']))
    # Match the original decimetre grid, including at mid-way junctions.
    pts = {n['id']: (round((n['lon'] - origin['lon']) * east, 1),
                     round((origin['lat'] - n['lat']) * 111320, 1))
           for n in osm['elements'] if n['type'] == 'node'}
    result = {'roads': [], 'waterways': [], 'trees': []}
    seen = {key: {frozenset((tuple(a), tuple(b))) for row in base[key]
                  for a, b in zip(row['p'], row['p'][1:])}
            for key in ('roads', 'waterways')}
    for w in osm['elements']:
        tags = w.get('tags', {})
        if w['type'] == 'node' and tags.get('natural') == 'tree':
            p = pts[w['id']]
            if -3276 <= p[0] < -1920 and abs(p[1]) <= 1920 and list(p) not in base['trees']:
                result['trees'].append(p)
        if w['type'] != 'way' or tags.get('area') == 'yes':
            continue
        meta = {'n': tags.get('name', '')}
        if tags.get('highway') in ROADS:
            if any(tags.get(k) in ('no', 'private') for k in ('motorcar', 'motor_vehicle', 'vehicle', 'access')):
                continue
            key = 'roads'
            lanes = tags.get('lanes', '')
            circle = tags.get('junction') == 'roundabout'
            meta.update(t=tags['highway'], lanes=int(lanes) if lanes.isdigit() else 0,
                        oneway=tags.get('oneway', 'yes' if circle else '') in ('yes', '1', 'true', '-1'),
                        bridge=tags.get('bridge', 'no') != 'no', roundabout=circle)
        elif tags.get('waterway') in WATER:
            key = 'waterways'
            meta.update(t=tags['waterway'])
        else:
            continue
        points = [pts[i] for i in w['nodes']]
        if tags.get('oneway') == '-1':
            points.reverse()
        # A long river in the base map can cross both clipping boundaries.
        # Check before clipping to avoid re-adding partial boundary segments.
        if all(frozenset((a, b)) in seen[key] for a, b in zip(points, points[1:]) if a != b):
            continue
        line = LineString(points)
        if not STRIP.intersects(line):
            continue
        clipped = line if PLAY.covers(line) else PLAY.intersection(line)
        for part in getattr(clipped, 'geoms', [clipped]):
            if part.geom_type != 'LineString':
                continue
            path = [(round(x, 1), round(z, 1)) for x, z in part.coords]
            run = []
            for a, b in zip(path, path[1:]):
                if a == b:
                    continue
                edge = frozenset((a, b))
                if edge in seen[key]:
                    if run:
                        result[key].append(dict(p=run, **meta))
                        run = []
                    continue
                seen[key].add(edge)
                if not run:
                    run.append(a)
                run.append(b)
            if run:
                result[key].append(dict(p=run, **meta))
    result['roads'] = connected_roads(base['roads'], result['roads'])
    if not any(w['n'] == 'Sobôtka' for w in result['roads']):
        raise ValueError('Missing Sobôtka roads, verify source bbox and base data')
    align_access(result, base)
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, help='saved JSON response of the OSM map API')
    parser.add_argument('--output', type=Path, default=DEST)
    args = parser.parse_args()
    if args.source:
        data = json.loads(args.source.read_bytes())
    else:
        request = Request(SOURCE, headers={'User-Agent': 'GTA_RS-Sobotka/1.0 (github.com/radocegledy-max/GTA_RS)'})
        with urlopen(request, timeout=60) as response:
            data = json.load(response)
    main_map = json.loads((ROOT / 'public/data/rimavska-sobota-osm.json').read_bytes())
    extension = generate(data, main_map)
    args.output.write_text(json.dumps(extension, separators=(',', ':'), ensure_ascii=False) + '\n', encoding='utf8')
    print({k: len(v) for k, v in extension.items()})
