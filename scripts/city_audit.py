"""Rebuild the city audit offline, using the same JS constructors as the game.

python3 scripts/city_audit.py
Needs Node with project dependencies and Python with Shapely 2. Units in metres.
The summary describes the default game, excluding browser-local height edits.
"""
from pathlib import Path
import argparse
import collections
import csv
import json
import math
import subprocess

import shapely as sh

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'public/data'
OUTER_HALLS = {q['i'] for q in json.loads((ROOT/'src/data/outer-halls.json').read_bytes())}
FLAGS = {
    'open_basin':'Odkrytá nádrž podľa ortofotomapy, chýba meranie výšky',
    'open_shell':'Na ortofotomape vidno obvodové múry bez strechy, chýba meranie výšky',
    'ortho_shift':'Poloha strechy podľa ZBGIS a ortofotomapy sa líši od evidovanej parcely',
    'ortho_bu':'Rozsah strechy na ortofotomape sa líši od obrysu budovy v ZBGIS',
    'open_ground':'Na pôvodnom pôdoryse stavby je otvorená plocha',
    'outside':'Pôdorys presahuje terén hry',
    'small':'Drobný objekt bez samostatného modelu',
    'technical':'Technický objekt podľa ortofotomáp, chýba meranie výšky',
    'bridge':'Premostenie mimo modelov budov',
    'excluded':'Vynechané pri príprave modelov',
    'unmodelled':'Bez samostatného modelu',
    'shape':'Neplatný pôdorys',
    'duplicate':'Možný duplicitný pôdorys',
    'overlap':'Významný prienik pôdorysov',
    'mesh':'Chýbajúca alebo neplatná geometria',
    'higher_points':'Skupina bodov nad modelom, overiť pri pohľade',
    'roof_scan':'Odchýlka strechy od bodov uličného skenu',
    'height':'Výrazný rozdiel oproti výške ZBGIS',
}
HEIGHTS = {
    'ortho_proxy':'Poloha podľa ortofotomáp GKÚ a NLC, výška odhadnutá',
    'ortho':'Plocha terénu podľa ortofotomáp GKÚ a NLC',
    'fence':'Odhad výšky oplotenia podľa snímok',
    'airborne':'Strecha podľa leteckého LiDARu',
    'wall':'Odkvap odhadnutý zo skenu', 'peak':'Odvodená z výšky ZBGIS',
    'bu_group':'Odhad zo skupiny stavieb ZBGIS', 'bu':'Kalibrácia podľa ZBGIS',
    'partial':'Odhad z čiastočnej zhody so ZBGIS', 'square':'Podľa fasády na námestí',
    'zbgis':'Stavba ZBGIS', 'photo':'Odhad z panorámy',
    'model':'Modelový odhad', 'landmark':'Samostatný model',
    'scan':'Odhad zo skenu', 'none':'Bez modelu', 'outbuilding':'Odhad pre drobnú stavbu',
}


def read(name):
    return json.loads((DATA/(name+'.json')).read_text())


def polygon_parts(poly):
    if poly.geom_type == 'Polygon':
        yield poly
    elif hasattr(poly, 'geoms'):
        for g in poly.geoms:
            yield from polygon_parts(g)


def outline(b):
    shape = sh.Polygon(b['p'],b.get('ho'))
    if b.get('parts') and b['i']!=2182:
        # Primary solid volumes only. Exclude decorative trim, trees and stairs.
        volumes = sh.union_all([sh.MultiPoint(v).convex_hull for v in b['parts']])
        body = max(polygon_parts(volumes),key=lambda p:p.area,default=None)
        if body is not None and .45*shape.area < body.area < 1.65*shape.area:
            return body,'mesh'
    return shape, 'osm' if b.get('kind')=='landmark' and b['i'] not in (2099,2165,2182,6057) else 'plan'


def ring(r):
    return [[round(x,4),round(z,4)] for x,z in list(r.coords)[:-1]]


def by_id(keys):
    return collections.Counter(int(k.split('_')[0]) for k in keys)


def report(models):
    osm = read('rimavska-sobota-osm')
    schools = json.loads((ROOT/'src/data/school-wings.json').read_text())
    aerial = sh.Polygon(json.loads((ROOT/'public/airborne/index.json').read_text())['region'])
    raw = osm['buildings']
    atlas = read('rs-scan-facades')
    bu = read('rs-bu')
    addresses = json.loads((ROOT/'src/data/addresses.json').read_text())
    returns_path = ROOT/'src/data/return-counts.json'
    returns = json.loads(returns_path.read_text()) if returns_path.exists() else None
    plans_west = {b['i']:b['ref'].split('/')[0] for b in
                  json.loads((ROOT/'src/data/sobotka.json').read_text())}
    coverage = json.loads((ROOT/'src/data/sobotka-coverage.json').read_text())
    nearest = coverage['nearestM']
    if set(plans_west) != set(map(int,nearest)):
        raise ValueError('Refresh Sobôtka distances using scripts/sobotka_coverage.py')
    origin = osm['origin']
    lon_scale = 111320*math.cos(math.radians(origin['lat']))
    # Rectified photo crops use separately measured SRF1 planes and are
    # only shown for comparison. Count each wall once across both sources.
    crops = json.loads((ROOT/'src/data/wall-reviews.json').read_text())
    blends = json.loads((ROOT/'src/data/wall-blends.json').read_text())
    if crops.keys() & blends.keys():
        raise ValueError('Choose a single review source per wall')
    crops.update(blends)
    edges = collections.defaultdict(list)
    for key in crops:
        i, edge = map(int,key.split('_'))
        edges[i].append(edge)
        assert (ROOT/'public/textures/wall-reviews'/(key+'.jpg')).is_file(), key
    scans = by_id(set(atlas['facades']).union(crops))
    photos = by_id(set(atlas['photoKeys']).union(crops))
    instances = {b['i']:b for b in models}
    assert len(instances)==len(models), 'Multiple models sharing the same ID'
    rows,plans = [],[]
    for i in range(max(max(instances)+1,len(raw))):
        original = raw[i] if i<len(raw) else instances[i]
        b = instances.get(i,dict(original,i=i,kind='missing',source='none'))
        shape,plan = outline(b)
        flags = []
        if not shape.is_valid or shape.area<.01:
            flags.append('shape')
            shape = max(polygon_parts(sh.make_valid(shape)),key=lambda g:g.area)
        shape = max(polygon_parts(sh.set_precision(shape,1e-4)),key=lambda g:g.area)
        center = shape.centroid if shape.covers(shape.centroid) else shape.representative_point()
        x,z = center.coords[0]
        if b['kind']=='missing':
            flags.append('outside' if max(map(abs,shape.bounds))>2016 else
                         'bridge' if b.get('t')=='bridge' else
                         'excluded' if i in (941,3195) else
                         'small' if shape.area<14 else 'unmodelled')
        elif (b.get('top') is None or (not b['top'] and b['c']!='openSite')
              or b.get('bad')) or b.get('triangles')==0:
            flags.append('mesh')
        tag = bu.get(str(i),{})
        reference = None
        if (b['kind']=='model' and b['c']!='canopy' and b.get('top') and
                tag.get('iou',0)>=.8 and tag.get('h',0)>0):
            # Express the top in the same local datum as the model (street).
            reference = round(tag['h']-max(0,b['yg']-b['y0']),2)
            delta = abs(b.get('structureTop',b['top'])-reference)
            if delta>max(3.5,.4*tag['h']):
                flags.append('height')
        points = returns.get(str(i),{}) if returns is not None else None
        count = points.get('count',0) if points is not None else None
        high = points.get('highCells',0) if points is not None else None
        if b.get('top') and high and high>=5:
            flags.append('higher_points')
        street = sum((flag&3)==2 for flag in b['f']) if b.get('f') else None
        row = dict(id=i,address=addresses.get(str(i),''),referenceTop=reference,
                   baseY=round(b['baseY'],3) if 'baseY' in b else None,count=count,highCells=high,
                   name=b.get('n') or original.get('n',''),category='school' if str(i) in schools else b.get('c') or original.get('t',''),
                   kind=b['kind'],x=round(x,3),z=round(z,3),lat=round(origin['lat']-z/111320,7),
                   lon=round(origin['lon']+x/lon_scale,7),area=round(shape.area,2),
                   h=b.get('h'),top=round(b['top'],2) if b.get('top') else None,
                   heightSource=b['source'],streetWalls=street,scan=scans[i]>0,
                   scanWalls=scans[i],photoWalls=photos[i],renderPhotos=b.get("renderPhotos",0),
                   p=ring(shape.exterior),ho=[ring(r) for r in shape.interiors],
                   plan=plan,flags=flags,overlaps=[])
        if b.get('siteFlag'):
            flags.append(b['siteFlag'])
        elif row['category'] in ('openCourt','openSite'):
            flags.append('open_ground')
        if points and 'rawCount' in points:
            row.update(rawCount=points['rawCount'],rawHighCells=points['rawHighCells'])
        if i in edges:
            row['photoCrops'] = sorted(edges[i])
            mixed = [e for e in row['photoCrops'] if f'{i}_{e}' in blends]
            if mixed:
                row['blendedCrops'] = mixed
        if b.get('buFootprint') or i in OUTER_HALLS or i in (6535,6536,6537,6540,6541,6542):
            # Preserve the renderer's wall order for LiDAR projection.
            # GEOS normalises the first vertex when snapping coordinates.
            # Snap each original vertex with GEOS as for shape above.
            # Python round and GEOS disagree on half-grid ties (1837).
            ordered = ring(sh.set_precision(sh.LinearRing(b['p']),1e-4,mode='pointwise'))
            assert len(ordered) == len(b['p']), i
            assert sorted(row['p']) == sorted(ordered), i
            row['p'] = ordered
            if b.get('buFootprint'):
                row['buFootprint'] = b['buFootprint']
        if i in plans_west:
            row.update(westPlan=plans_west[i],nearestCameraM=nearest[str(i)])
        if aerial.intersects(shape):
            row['aerial'] = 'full' if aerial.covers(shape) else 'partial'
        if 'storeys' in b:
            row['storeys'] = b['storeys']
        if 'structureTop' in b:
            assert 0 < b['structureTop'] < b['top']
            row['structureTop'] = round(b['structureTop'], 2)
        rows.append(row)
        plans.append(shape)
    tree = sh.STRtree(plans)
    overlap_count = duplicates = 0
    for i,p in enumerate(plans):
        a = rows[i]
        if a['kind']=='missing' or a['category']=='canopy': continue
        for j in sorted(map(int,tree.query(p,predicate='intersects'))):
            b = rows[j]
            if j<=i or b['kind']=='missing' or b['category']=='canopy': continue
            q = plans[j]
            overlap = p.intersection(q)
            area = overlap.area
            ratio = area/min(p.area,q.area)
            # Ignore plan rounding, party-wall tolerances and narrow joints.
            if area<.5 or ratio<.025 or overlap.buffer(-.14).is_empty: continue
            duplicate = area/(p.area+q.area-area) >= .9
            overlap_count += 1
            duplicates += int(duplicate)
            for record,other in [(a,b),(b,a)]:
                flag = 'duplicate' if duplicate else 'overlap'
                if flag not in record['flags']: record['flags'].append(flag)
                record['overlaps'].append(dict(id=other['id'],area=round(area,2),ratio=round(ratio,4)))
    # Compare the live fitted surfaces against the same registered cloud.
    # A sparse sample is not a measured disagreement, nor a verification.
    from cloud_roofs90_check import score_roofs
    scores = score_roofs()
    for r in rows:
        fit = scores.pop(r['id'], None)
        if fit is not None:
            reasons = fit['flags']
            r.update(roofSamples=fit['n'], roofMedianCm=fit['med_cm'],
                     roofWithin30Pct=fit['pct30'], roofChecks='|'.join(reasons))
            if ('footprint' in reasons or 'uncovered' in reasons or
                    (reasons and 'sparse' not in reasons)):
                r['flags'].append('roof_scan')
        r['status'] = 'missing' if r['kind']=='missing' else 'review' if r['flags'] else 'ok'
    from atlas_edges import index_references
    index_references(rows, set(atlas['photoKeys']).union(crops), set(atlas['facades']).union(crops))
    assert not scores, f'Missing cloud roof IDs: {list(scores)}'
    for r in rows:
        assert r['area']>0 and sh.Polygon(r['p'],r['ho']).is_valid, r['id']
        assert 0<=r['photoWalls']<=r['scanWalls'], r['id']
        assert r['heightSource'] in HEIGHTS, r['heightSource']
        assert not instances.get(r['id'],{}).get('added') or not set(r['flags'])-{'higher_points'}, r
        for other in r['overlaps']:
            assert dict(other,id=r['id']) in rows[other['id']]['overlaps']
    kinds = collections.Counter(r['kind'] for r in rows)
    checks = collections.Counter(r['status'] for r in rows)
    summary = dict(total=len(rows),models=kinds['model'],landmarks=kinds['landmark'],
                   added=sum(bool(b.get('added')) for b in models),addresses=sum(bool(r['address']) for r in rows),
                   higherPoints=sum('higher_points' in r['flags'] for r in rows),
                   missing=checks['missing'],review=checks['review'],ok=checks['ok'],
                   scan=len(scans),photo=len(photos),overlapPairs=overlap_count,duplicatePairs=duplicates)
    return dict(version=1,summary=summary,westCameras={k:coverage[k] for k in ('frames','tracks')},flagLabels=FLAGS,heightLabels=HEIGHTS,buildings=rows)


def write(payload,check=False):
    rows = payload['buildings']
    print(payload['summary'])
    print(collections.Counter(k for r in rows for k in r['flags']))

    fields = ['id','name','address','category','kind','status','x','z','lat','lon','area','h','top','referenceTop','heightSource',
              'baseY','count','highCells','streetWalls','scan','scanWalls','photoWalls','renderPhotos','flags','overlaps','aerial','westPlan','nearestCameraM','structureTop','rawCount','rawHighCells',
              'roofSamples','roofMedianCm','roofWithin30Pct','roofChecks','oldPhotoEdges','oldScanEdges']
    import io
    with io.StringIO(newline='') as f:
        writer=csv.DictWriter(f,fieldnames=fields,extrasaction='ignore')
        writer.writeheader()
        for row in rows:
            writer.writerow(dict(row,flags=' | '.join(FLAGS[k] for k in row['flags']),
                                 heightSource=HEIGHTS[row['heightSource']],
                                 overlaps=' | '.join(f"{r['id']} ({r['area']} m²)" for r in row['overlaps'])))

        files = {
            'rs-city-audit.csv': f.getvalue().encode('utf-8-sig'),
            'rs-city-audit.json': (json.dumps(payload,ensure_ascii=False,separators=(',',':'),allow_nan=False)+'\n').encode()
        }
        for name,data in files.items():
            path = DATA/name
            if check:
                if path.read_bytes()!=data:
                    raise SystemExit(f'{name} is stale, regenerate with python3 scripts/city_audit.py')
            else:
                path.write_bytes(data)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true',help='check both reports without rewriting them')
    args = parser.parse_args()
    models = json.loads(subprocess.check_output(['node','scripts/city_audit.mjs'],cwd=ROOT))
    write(report(models),args.check)
