#!/usr/bin/env python3
"""Regenerate the city path overlay. Python 3, Shapely 2.
Use --source DIR to cache or replay numbered OSM map.json extracts.
OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright
"""
import argparse
import json
import math
from pathlib import Path
from urllib.request import Request, urlopen

from shapely import LineString, Polygon, STRtree, box, union_all

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/data/rs-paths.json'
BOXES = ['19.976,48.362,20.003,48.402','20.001,48.362,20.026,48.384',
         '20.001,48.383,20.026,48.402','20.025,48.362,20.051,48.384',
         '20.025,48.383,20.051,48.402']
PLAY = box(-3180,-1920,1920,2109)
ROAD = {'secondary':7.,'unclassified':4.3,'service':3.3,'primary':8.,
        'tertiary':6.2,'residential':5.3,'living_street':4.3}
FOOT = {'path','footway','steps','track'}
EARTH = {'grass','ground','unpaved','dirt','earth','sand','gravel','fine_gravel','compacted'}


def read(path):
    return json.loads(path.read_bytes())


def extract(folder):
    nodes, ways = {}, {}
    for i,b in enumerate(BOXES):
        file = folder / f'{i}.json' if folder else None
        if file and file.exists():
            data = read(file)
        else:
            req = Request('https://api.openstreetmap.org/api/0.6/map.json?bbox='+b,
                          headers={'User-Agent':'GTA_RS-City/1.0 (github.com/radocegledy-max/GTA_RS)'})
            with urlopen(req, timeout=100) as response:
                raw = response.read()
            data = json.loads(raw)
            if file:
                folder.mkdir(parents=True, exist_ok=True)
                file.write_bytes(raw)
        for obj in data['elements']:
            if obj['type']=='node':
                nodes[obj['id']] = obj
            elif obj['type']=='way' and obj.get('tags',{}).get('highway'):
                ways[obj['id']] = obj
    return nodes,ways


def edges(path):
    return [frozenset((tuple(a),tuple(b))) for a,b in zip(path,path[1:])]


def pieces(geom):
    for line in getattr(geom,'geoms',[geom]):
        if line.geom_type=='LineString' and line.length>.45:
            p = []
            for x,z in line.coords:
                q = (round(x,2),round(z,2))
                if not p or q!=p[-1]:
                    p.append(q)
            if len(p)>1:
                yield p


def generate(folder):
    base = read(ROOT/'public/data/rimavska-sobota-osm.json')
    west = read(ROOT/'src/data/sobotka-roads.json')
    old = base['roads'] + west['roads']
    plans = base['buildings'] + read(ROOT/'src/data/sobotka.json')
    solids = STRtree([Polygon(b['p']).buffer(0) for b in plans])
    existing = {}
    for j,r in enumerate(old+base['cycleways']+west['walks']):
        for p in (r['p'],r.get('sourceP',[])):
            for e in edges(p):
                existing[e]=j
    prior = {w['sourceWay'] for w in west['walks']}
    nodes,ways = extract(folder)
    origin = base['origin']
    sx = 111320*math.cos(math.radians(origin['lat']))
    loc = {i:(round((n['lon']-origin['lon'])*sx,1),round((origin['lat']-n['lat'])*111320,1))
           for i,n in nodes.items()}
    walks, roads, sides = [], [], {}
    for i,w in sorted(ways.items()):
        t=w['tags']
        h=t['highway']
        if h not in FOOT and h not in ROAD or i in prior or t.get('area')=='yes':
            continue
        limits = ('access','foot') if h in FOOT else ('access','vehicle','motor_vehicle','motorcar')
        if any(t.get(k) in ('no','private') for k in limits) or t.get('tunnel') or t.get('indoor')=='yes':
            continue
        p=[loc[n] for n in w['nodes']]
        g=LineString(p)
        if not PLAY.intersects(g):
            continue
        known={existing[e] for e in edges(p) if e in existing}
        if known:
            # Replace procedural shoulders only for roads tagged as having
            # separately mapped sidewalks. Keep raised concrete on bridges.
            both=t.get('sidewalk:both',t.get('sidewalk'))
            lr=[t.get('sidewalk:'+s,both) for s in ('left','right')]
            separate='separate' in lr and all(a in ('no','separate') for a in lr)
            for k in sorted(known):
                if k>=len(base['roads']) or h!=old[k]['t'] or old[k].get('bridge'):
                    continue
                if separate or h in ('primary','secondary','tertiary'):
                    sides[k]=dict(id=k,sourceWay=i,separate=separate)
            continue
        clipped=g.intersection(PLAY) if not PLAY.covers(g) else g
        if h in ROAD:
            if i==1453149307:
                continue  # Isolated beyond the SW edge of the road network.
            if i==108324185:
                # The last 10 m of the Sabová driveway terminate inside
                # BU 5858. Stop at its preceding shared access junction.
                clipped=LineString(p[:-1])
            width=ROAD[h]
            for part in pieces(clipped):
                line=LineString(part)
                if line.distance(solids.geometries[solids.nearest(line)])<width/2+.03:
                    raise ValueError(f'Footprint conflict, review motor way {i}')
                item=dict(p=part,t=h,n=t.get('name',''),width=width,sidewalk=False,
                          sourceWay=i,bridge=t.get('bridge','no')!='no',
                          oneway=t.get('oneway')=='yes',lanes=int(t.get('lanes') or 0),roundabout=False)
                if i==108324185:
                    item['sourceP']=p
                roads.append(item)
            continue
        kind=t.get('footway',h)
        earthy=h in ('path','track') or kind=='path'
        surface=t.get('surface','earth' if earthy else 'pavers')
        bridge=t.get('bridge','no')!='no'
        width=2.4 if h=='track' else 1.15 if surface in EARTH else 1.5
        marked=kind=='crossing' and t.get('crossing:markings')=='zebra'
        if kind=='crossing':
            width=2.8
        ford=any(nodes[n].get('tags',{}).get('ford')=='yes' for n in w['nodes'])
        # The visual mesh uses two half-width offsets and flat ends.
        # Cut back only places which would pass through a solid footprint.
        pad=width*.5+.03
        near=solids.query(clipped,predicate='dwithin',distance=pad)
        if len(near):
            clipped=clipped.difference(union_all([solids.geometries[k].buffer(pad) for k in near]))
        for part in pieces(clipped):
            walk=dict(p=part,sourceWay=i,kind=kind,surface=surface,width=width)
            if bridge:
                walk['bridge']=True
            if ford:
                walk['ford']=True
            if marked and 2<LineString(part).length<26:
                walk['zebra']=True
            walks.append(walk)
    return dict(roads=roads,walks=walks,roadSources=list(sides.values()))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source',type=Path)
    parser.add_argument('--check',action='store_true')
    args=parser.parse_args()
    out=generate(args.source)
    encoded=json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n'
    if args.check:
        if OUT.read_text(encoding='utf8')!=encoded:
            raise SystemExit('Regenerate '+OUT.name)
    else:
        OUT.write_text(encoded,encoding='utf8')
    for key in ('roads','walks'):
        parts=out[key]
        print(key,len(parts),'parts',len({r['sourceWay'] for r in parts}),'ways',
              round(sum(LineString(r['p']).length for r in parts),1),'m')
    print('separate',sum(r['separate'] for r in out['roadSources']),
          'zebra',sum(bool(r.get('zebra')) for r in out['walks']))
