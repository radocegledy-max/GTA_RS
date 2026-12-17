"""Cross-check roof shapes and heights outside the individually modelled square.

Run python3 -B scripts/roof_sections.py [--write] from repository root with
NumPy, Shapely 2, OpenCV, Node and the project earcut dependency. Input scans: SRF1 in the registered game frame.
Building records: GKÚ Bratislava, ZBGIS INSPIRE Buildings, CC BY 4.0
https://data.gov.sk/set/data/gmd/4d6b8451-7fb1-4783-98d7-da2eecf97244

Values are estimates above the local street, not new official measurements.
Do not change rs-bu.json or conflate these secondary links with its 1:1 IDs.
"""
import argparse
from collections import Counter, defaultdict
import json
import math
import subprocess
from pathlib import Path

import numpy as np
from shapely import STRtree, transform, union_all
from shapely.geometry import Point, Polygon, shape

from estimate_heights import load, roof_height
from ridge_survey import collect, ridge

DATA = Path(__file__).resolve().parents[1] / 'src' / 'data'


def survey_index():
    origin = load('rimavska-sobota-osm.json')['origin']

    def local(p):
        return (p - [origin['lon'], origin['lat']]) * [
            111320 * math.cos(math.radians(origin['lat'])), -111320]

    outlines, records = [], []
    for feature in load('rs-stavby.geojson')['features']:
        p = feature['properties']
        if (feature['geometry']['type'] == 'Polygon' and p.get('heightAboveGround')
                and p.get('heightAboveGround_uom') == 'm' and p['status'].endswith('/measured')
                and p['heightReference'].endswith('/topOfConstruction')
                and p['lowReference'].endswith('/lowestgroundPoint')
                and (p.get('verticalGeometryEstimatedAccuracy') or 99) <= 1):
            outlines.append(transform(shape(feature['geometry']), local))
            records.append((p['localId'], p['heightAboveGround'],
                            (p.get('currentUse') or '').rsplit('/', 1)[-1]))
    return STRtree(outlines), records


def matching_outline(poly, index, records):
    # A footprint may cover part of another building. Require a reciprocal
    # majority and reject a near tie with a second structure of another height.
    overlaps = []
    for j in index.query(poly):
        geom = index.geometries[j]
        common = poly.intersection(geom).area
        if common > .12 * poly.area:
            overlaps.append((common / poly.area, common / geom.area, records[j]))
    if not overlaps:
        return
    support, share, record = max(overlaps)
    if min(support, share) < .60 or max(support, share) < .76:
        return
    if any(other != record and abs(other[1] - record[1]) > 2
           for _, _, other in overlaps):
        return
    return record


def split_blocks(rows, index, records):
    # Housing estates split the same block differently in the two surveys.
    # Require either the combined game parts to cover the official outline,
    # or the combined official sections to cover the game block. Every part
    # still requires its own independent LiDAR check.
    groups, matches = defaultdict(list), {}
    for b, poly, section, _ in rows:
        if (b['c'] not in ('cinziak', 'commercial', 'industrial') or b.get('zbgis')
                or poly.area < 350 or section):
            continue
        parts = []
        for j in index.query(poly):
            ref, height, use = records[j]
            if use != 'residential' or height < 18:
                continue
            outline = index.geometries[j]
            area = poly.intersection(outline).area
            support, share = area / poly.area, area / outline.area
            if support >= .75 and .20 <= share < .80:
                groups[j].append((b, poly))
            if support >= .14 and share >= .9:
                parts.append((support, j))
        if len(parts) < 2:
            continue
        heights = [records[j][1] for _, j in parts]
        outlines = union_all([index.geometries[j] for _, j in parts])
        if max(heights)-min(heights) <= 1 and poly.intersection(outlines).area >= .70*poly.area:
            matches[b['i']] = (records[max(parts)[1]], b['y0'],
                               sorted(records[j][0] for _, j in parts))
    for j, blocks in groups.items():
        outline = index.geometries[j]
        footprint = union_all([p for _, p in blocks])
        if len(blocks) < 2 or footprint.intersection(outline).area < .90 * outline.area:
            continue
        base = min(b['y0'] for b, _ in blocks)
        if max(b['yg'] for b, _ in blocks) - base > 2.5:
            continue
        for b, _ in blocks:
            matches[b['i']] = (records[j], base, [records[j][0]])
    return matches


def upper_surface(sample, area):
    # Equal weight per 55 cm cell. A dense vertical wall or a tree must not
    # be able to vote a roof up several storeys just by having more returns.
    x, z, y, green = sample
    valid = (green == 0) & (y > 1.75) & (y < 55)
    if valid.sum() < 120:
        return
    side = .55
    ix, iz = np.floor(np.array([x[valid], z[valid]]) / side).astype(int)
    x0, z0 = ix.min(), iz.min()
    ix -= ix.min()
    iz -= iz.min()
    stride = ix.max() + 1
    cells, values = iz * stride + ix, y[valid]
    order = np.lexsort((values, cells))
    ids, starts, counts = np.unique(cells[order], return_index=True, return_counts=True)
    mask = counts >= 3
    target = area / side**2
    if mask.sum() < max(24, .20 * target):
        return
    grid = np.zeros((iz.max()+1, stride), 'f')
    at = starts + ((counts-1)*.86).round().astype(int)
    grid.flat[ids[mask]] = values[order[at[mask]]]
    # Fit local planes. Require at least seven returns in neighbouring cells
    # and <15 cm vertical RMS. Discard steep surfaces and isolated chimneys.
    windows = np.lib.stride_tricks.sliding_window_view(np.pad(grid, 1), (3, 3))
    rows, cols = np.nonzero((grid > 0) & ((windows > 0).sum(axis=(2, 3)) >= 7))
    if len(rows) < 12:
        return
    h9 = windows[rows, cols].reshape(-1, 9)
    design = np.array([[x*side, z*side, 1.] for z in (-1, 0, 1) for x in (-1, 0, 1)])
    weights = (h9 > 0).astype(float)
    normal = design.T @ (weights[:, :, None] * design)
    fit = np.linalg.solve(normal, (h9 @ design)[:, :, None])[:, :, 0]
    residual = np.sqrt((((fit @ design.T - h9)**2) * weights).sum(1) / weights.sum(1))
    grade = np.linalg.norm(fit[:, :2], axis=1)
    good = (residual < .15) & (grade < 1.38)
    if good.sum() < max(12, .18 * target):
        return
    data = grid[rows[good], cols[good]]
    lo, mid, hi = np.percentile(data, [3, 50, 97])
    if np.mean(values > hi + 1) > .045:
        return
    cover = len(data) / target
    if np.mean(grade[good] > .25) >= .65 and 1 <= hi - lo <= 5.2:
        points = np.column_stack([(cols[good]+x0+.5)*side, (rows[good]+z0+.5)*side, data])
        return 'pitch', lo, hi, cover, points
    if np.mean(grade[good] < .15) >= .65 and hi - lo <= .65 and cover >= .30:
        return 'flat', mid, hi, cover


def corroborated(sample, peak, area, grouped=False):
    # Tall blocks are usually scanned from the ground, so no complete roof
    # plane is visible. Accept their official top only where a broad band of
    # high returns agrees and the cloud does not continue much higher.
    x, z, y, green = sample
    good = (green == 0) & (y > 1.3) & (y < 60)
    if good.sum() < max(350, area):
        return False
    q95, q98 = np.percentile(y[good], [95, 98])
    tolerance = 2.6 if grouped else 1.1
    if q95 > peak + 1.35 or q98 < peak - tolerance or q98 > peak + 3.1:
        return False
    near = good & (np.abs(y - peak) < max(1.25, tolerance))
    if near.sum() < 55:
        return False
    cells = np.floor(np.column_stack([x[near], z[near]]))
    return len(np.unique(cells, axis=0)) >= max(9, math.sqrt(area) * .8)


def roof_variants(rows, out, ridges, eaves, fallback):
    # A generic two-metre inset leaves a broad, level roof even on houses
    # where both sloping faces extend almost to the ridge. Fit only the top
    # ring on these roofs. Keep the existing eaves, overhangs and heights.
    jobs = []
    for b, poly, section, crest in rows:
        i = b['i']
        key = str(i)
        rf = b['rf']
        if (not crest or rf['m'] != 'mansard' or b['c'] != 'house' or b.get('ho')
                or section[3] < .25 or len(rf['k']) != 1 or rf['k'][0][1]):
            continue
        estimate = out.get(i, {})
        top = estimate.get('crest', ridges.get(key))
        eave = estimate.get('h', eaves.get(key, fallback.get(key, b))['h'])
        if (not top or abs(top-crest) > .45 or not 1 <= top-eave <= 5.4
                or key not in eaves and key not in fallback and 'crest' not in estimate):
            continue
        outer = rf.get('e') or b['p']
        outline = Polygon(outer)
        options = [rf['k']]
        for inset in np.arange(2.4, 7.01, .4):
            inner = poly.buffer(-inset, join_style='mitre', mitre_limit=2)
            if (not isinstance(inner, Polygon) or inner.area < 2 or inner.interiors
                    or inner.minimum_clearance < .13):
                continue
            rim = np.asarray(inner.simplify(.05).exterior.coords[:-1]).round(2).tolist()
            deck = Polygon(rim)
            if deck.is_valid and outline.contains(deck) and deck.minimum_clearance > .1:
                options.append([[rim, []]])
        if len(options) > 1:
            jobs.append(dict(id=i, outer=outer, options=options, h=eave, crest=top,
                             points=section[4].round(3).tolist()))
    process = subprocess.run(['node', str(Path(__file__).with_name('roof_decks.mjs'))],
                             input=json.dumps(jobs, allow_nan=False), text=True,
                             stdout=subprocess.PIPE, check=True)
    scores = json.loads(process.stdout)
    for job in jobs:
        match = scores.get(str(job['id']))
        if match:
            out.setdefault(job['id'], {})['deck'] = job['options'][match['best']][0][0]
    if scores:
        print('Roof decks, validation mean absolute error in metres', len(scores),
              *[round(np.mean([v[k] for v in scores.values()]), 3) for k in ('before', 'after')])


def sections(models, polygons, hits):
    index, records = survey_index()
    eaves = json.loads((DATA / 'eave-survey.json').read_text())
    photos = json.loads((DATA / 'rs-photo-eaves.json').read_text())
    linked = load('rs-bu.json')
    fallback = load('rs-height-estimates.json')
    ridges = json.loads((DATA / 'ridge-survey.json').read_text())
    protected = {k.split('_')[0] for k in load('rs-scan-facades.json').get('surveyViews', {})}
    plaza = Point(-327, -86)
    rows, adjustments = [], []
    for b, poly in zip(models, polygons):
        i = b['i']
        key = str(i)
        if (i in (2182, 2795, 2972) or key in photos or key in protected or not hits.get(i)
                or poly.area < 12 or poly.distance(plaza) < 110):
            continue
        sample = np.hstack(hits[i])
        if sample.shape[1] < 120:
            continue
        section = upper_surface(sample, poly.area)
        crest = None
        if section and section[0] == 'pitch':
            crest = ridge(poly, hits[i], section[1] - .25, None)
            if crest and eaves.get(key, {}).get('source') == 'wall':
                adjustments.append(section[1] - eaves[key]['h'])
        rows.append((b, poly, section, crest))

    # Calibrate the missed roof margin against buildings with a measured
    # vertical wall break, using entirely separate known eaves as controls.
    if len(adjustments) < 100:
        raise ValueError('Insufficient independent eave controls')
    offset = np.median(adjustments)
    print('Wall controls', len(adjustments), 'median low roof offset', round(offset, 3))
    groups = split_blocks(rows, index, records)
    out = {}
    for b, poly, section, crest in rows:
        i = b['i']
        key = str(i)
        group = groups.get(i)
        record = group[0] if group else matching_outline(poly, index, records)
        direct = linked.get(key)
        if direct and (not record or record[0] != direct['ref']):
            continue
        low = group[1] if group else b['y0']
        peak = record[1] - max(0, b['yg'] - low) if record else None
        verified = record and corroborated(np.hstack(hits[i]), peak, poly.area, bool(group))
        # Repeated high-rise residential footprints were tagged as generic
        # factories in the input. Preserve the measured height on new IDs.
        block = (record and record[2] == 'residential' and record[1] >= 15
                 and poly.area >= 350 and b['c'] in ('house', 'commercial', 'industrial')
                 and (verified or b.get('zbgis')))
        if b.get('zbgis') or key in eaves or key in fallback:
            if block:
                out[i] = {'block': True}
            continue

        # A crest must be continuous and have support on opposite roof faces.
        # Avoid applying a single hip fan across concave buildings or holes.
        flat = b['rf']['m'] == 'flat'
        row = {}
        if crest and b['c'] not in ('garage', 'historic') and (
                not flat or (not b.get('ho') and poly.area > .94 * poly.convex_hull.area)):
            h = section[1] - offset
            if (2.55 <= h <= 24 and 1.0 <= crest - h <= 5.4 and abs(crest - section[2]) < .65
                    and (peak is None or abs(peak - crest) <= 1.6)
                    and (not direct or direct['iou'] < .75)
                    and (key not in ridges or abs(ridges[key] - crest) < .45)):
                row = dict(h=round(float(h), 2), source='scan', crest=crest)
        elif section and section[0] == 'flat' and key not in ridges:
            h = section[1] - .08
            if ((flat or section[3] >= .50) and 2.25 <= h <= 26
                    and (b['c'] != 'garage' or 2.3 <= h <= 3.7)
                    and (peak is None or abs(peak - h) <= 1.1)
                    and (not direct or direct['iou'] < .75)):
                row = dict(h=round(float(h), 2), source='scan', flat=True)
        if not row and verified and key not in ridges and b['c'] != 'garage':
            # Do not replace existing high-confidence direct calibrations,
            # except where changing the roof requires a different eave.
            flat_block = block and record[1] >= 20 and not section
            change = flat_block and not flat
            if not direct or direct['iou'] < .8 or change:
                h = peak - (.42 if flat_block else roof_height(b))
                if 2.5 <= h <= 45 and (change or abs(h - b['h']) > .20):
                    row = dict(h=round(float(h), 2), source='bu_group' if group else 'peak', ref=record[0])
                    if group and len(group[2]) > 1:
                        row['refs'] = group[2]
                    if change:
                        row['flat'] = True
        if block:
            row['block'] = True
        if row:
            out[i] = row
    roof_variants(rows, out, ridges, eaves, fallback)
    return out


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    models = [b for b in load('rs-buildings-3d.json') if b.get('rf') and 'yg' in b]
    polygons, hits = collect(models)
    result = sections(models, polygons, hits)
    print(len(result), Counter((v.get('source'), bool(v.get('crest')), bool(v.get('flat'))) for v in result.values()))
    if args.write:
        (DATA / 'roof-sections.json').write_text(
            json.dumps(result, sort_keys=True, separators=(',', ':'), allow_nan=False) + '\n')
