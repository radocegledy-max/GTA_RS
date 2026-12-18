#!/usr/bin/env python3
"""Regenerate the Sobôtka extension with Python 3 and Shapely 2.

Run python3 scripts/sobotka_roads.py [--source west.json] [--check]. A local snapshot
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

from shapely.geometry import LineString, Polygon, box
from shapely.strtree import STRtree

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
# Interpret a mapped sidewalk once. The general urban renderer adds two
# kerbs to every residential road, even where an actual OSM sidewalk lies
# on only one side, crosses a verge or turns into a separate footpath.
WALKS = box(-3276, -1200, -2050, -80)
# OSM /map IDs. Widths are rendering fits in metres, not legal road
# boundaries. Check the 2024 GKÚ/NLC ortho and RS_Sobotka_Ortho.jpg against
# the BU outlines. Avoid painting shoulders across gardens or field margins.
LOCAL_WIDTHS = {
    22886248: 5.2, 22886249: 5.6, 22886250: 4.1, 22886251: 4.4,
    93304955: 4.1, 109530448: 3.5, 109535701: 3.7, 109541009: 4.1,
    554030317: 3.8, 554030323: 4.3, 1443593433: 4.6, 1458365795: 5.1,
    # Service approaches, min centre-to-wall distances 1.61, 2.00, 1.97 m.
    245328459: 3.10, 534564524: 3.80, 1273006863: 3.70,
}
# At three M. R. Štefánika cul-de-sacs, OSM traces a loop around an
# unobstructed turning surface. Lesná (31795950) has a real central island.
TURNING_AREAS = {31795982, 109551868, 31795957}


def street_details(tags, way_id, meta):
    sidewalk = tags.get('sidewalk:both', tags.get('sidewalk'))
    separate = all(tags.get('sidewalk:'+side) in ('no', 'separate') for side in ('left','right'))
    if (sidewalk in ('no','separate') or separate or way_id in LOCAL_WIDTHS or
            way_id in TURNING_AREAS or way_id in (31795950, 1273006868, 31795959, 1458365794)):
        meta.update(sidewalk=False, sourceWay=way_id)
    if way_id in LOCAL_WIDTHS:
        meta['width'] = LOCAL_WIDTHS[way_id]
    if way_id in TURNING_AREAS:
        meta['turningArea'] = True
    # The bypass junction is split by direction and by lane. Treating every
    # 1-lane way as a 9.2 m two-way highway obscures dividers and crossings.
    if meta['oneway'] and meta['lanes']==1 and tags['highway'] in ('primary','secondary'):
        meta.update(width=4.7 if meta['roundabout'] else 4.4, plain=True, sidewalk=False, sourceWay=way_id)


def add_walk(result, points, tags, way_id):
    """Keep the original centre lines and retain a source ID even after clipping."""
    line = LineString(points)
    if not WALKS.intersects(line) or tags.get('foot') in ('private','no'):
        return
    if tags.get('access') in ('no','private') or tags.get('area')=='yes':
        return
    kind = tags.get('footway', tags['highway'])
    # A mapped field trail or grass path is not a paved sidewalk. Do not
    # turn it into a car road or substitute the default 5.4 m plaza strip.
    earth = tags['highway']=='path' or kind=='path' or tags.get('surface') in ('ground','dirt','grass')
    width = 1.1 if earth else 1.5
    if kind=='crossing':
        width = 2.8
    clipped = line if PLAY.covers(line) else PLAY.intersection(line)
    for part in getattr(clipped,'geoms',[clipped]):
        if part.geom_type!='LineString':
            continue
        p = [(round(x,2),round(z,2)) for x,z in part.coords]
        walk = dict(p=p,sourceWay=way_id,kind=kind,width=width,
                    surface=tags.get('surface','earth' if earth else 'pavers'))
        if kind=='crossing':
            walk['zebra'] = tags.get('crossing:markings')=='zebra'
        # BU 6270 sits 20 cm from the OSM sidewalk centre. Fit the walk in
        # the 1.25 m gap to the asphalt, keeping every intersection intact.
        if way_id==1443593438 and (-2360.2,-699.9) in p:
            i = p.index((-2360.2,-699.9))
            if p[i+1]==(-2369.6,-692.2):
                walk.update(sourceP=p.copy(),width=1.2)
                p.insert(i+1,(-2365.88,-695.98))
        result['walks'].append(walk)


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
    # 2024 GKÚ/NLC ortho, local image extent (-2860,-1170) to (-1990,-300).
    # The last OSM node stops at the west edge of the surfaced forecourt.
    # Follow the bend to the NW gable. The access ends before the field.
    for way in result['roads']:
        if way['p'] == [(-2733.8,-1658.),(-2716.1,-1626.8)]:
            # Service 1443203074 ends just 0.98 m from BU 6497.
            # Leave bumper clearance at the gable, keeping the shared node.
            way.update(sourceP=way['p'].copy(), sourceWay=1443203074)
            way['p'][-1] = (-2717.87,-1629.92)
        if way.get('sourceWay')==109530448 and way['p'][-1]==(-2733.,-1097.1):
            way.update(sourceP=way['p'].copy(), source='OSM+GKÚ/NLC-2024')
            way['p'][-3:] = [(-2733.3,-1071.6),(-2733.4,-1085.6),(-2732.4,-1090.9),
                             (-2728.5,-1096.5),(-2721.4,-1103.1),(-2715.2,-1107.4),
                             (-2707.3,-1107.9),(-2701.0,-1110.7)]
            way['apron'] = [(-2734.,-1088.),(-2733.,-1096.4),(-2724.,-1105.4),
                            (-2716.,-1112.),(-2709.,-1111.),(-2697.,-1114.),
                            (-2698.,-1111.),(-2708.,-1101.3),(-2715.7,-1102.1),
                            (-2725.9,-1093.2),(-2731.2,-1089.1)]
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
    result = {'roads': [], 'waterways': [], 'trees': [], 'walks': []}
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
        if tags.get('highway') in ('footway','path'):
            add_walk(result, [pts[i] for i in w['nodes']], tags, w['id'])
            continue
        if tags.get('highway') in ROADS:
            if any(tags.get(k) in ('no', 'private') for k in ('motorcar', 'motor_vehicle', 'vehicle', 'access')):
                continue
            key = 'roads'
            lanes = tags.get('lanes', '')
            circle = tags.get('junction') == 'roundabout'
            meta.update(t=tags['highway'], lanes=int(lanes) if lanes.isdigit() else 0,
                        oneway=tags.get('oneway', 'yes' if circle else '') in ('yes', '1', 'true', '-1'),
                        bridge=tags.get('bridge', 'no') != 'no', roundabout=circle)
            street_details(tags, w['id'], meta)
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


def check_clearance(result, base):
    models = json.loads((DEST.parent/'sobotka.json').read_bytes())
    models += [m for m in base['buildings'] if min(x for x,z in m['p']) < -1700]
    footprints = STRtree([Polygon(m['p']).buffer(0) for m in models])
    gaps = []
    for path in result['walks']:
        axis = LineString(path['p'])
        i = footprints.nearest(axis)
        gap = axis.distance(footprints.geometries[i]) - path['width']/2
        if gap < 0:
            raise ValueError(f"Walk {path['sourceWay']} intersects footprint {i}")
        gaps.append(gap)
    for road in result['roads']:
        if not road.get('apron'):
            continue
        apron = Polygon(road['apron'])
        if not apron.is_valid or len(footprints.query(apron,predicate='intersects')):
            raise ValueError(f"Invalid forecourt at {road['sourceWay']}")
    print(f'Minimum footway-to-footprint clearance: {min(gaps):.3f} m')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, help='saved JSON response of the OSM map API')
    parser.add_argument('--output', type=Path, default=DEST)
    parser.add_argument('--check', action='store_true', help='check output and western footprints without writing')
    args = parser.parse_args()
    if args.source:
        data = json.loads(args.source.read_bytes())
    else:
        request = Request(SOURCE, headers={'User-Agent': 'GTA_RS-Sobotka/1.0 (github.com/radocegledy-max/GTA_RS)'})
        with urlopen(request, timeout=60) as response:
            data = json.load(response)
    main_map = json.loads((ROOT / 'public/data/rimavska-sobota-osm.json').read_bytes())
    extension = generate(data, main_map)
    encoded = json.dumps(extension, separators=(',', ':'), ensure_ascii=False) + '\n'
    if args.check:
        check_clearance(extension, main_map)
        if args.output.read_text(encoding='utf8') != encoded:
            raise SystemExit('Generated roads differ from saved snapshot')
    else:
        args.output.write_text(encoded, encoding='utf8')
    print({k: len(v) for k, v in extension.items()})
