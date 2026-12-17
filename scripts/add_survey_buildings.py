"""Append measured ZBGIS features to the active model without reassigning RS IDs.

python3 scripts/add_survey_buildings.py /path/to/rs-zbgis.png [--write]
Run from a checkout with npm dependencies, Python 3, Shapely 2, NumPy and
OpenCV. Requires the aligned local 8192² comparison image from roofs_ortho.py.
No imagery is embedded. Repeating the operation checks stable assignments.

Stavby: Geodetický a kartografický ústav Bratislava, ZBGIS, INSPIRE Buildings,
CC BY 4.0, https://data.gov.sk/set/data/gmd/4d6b8451-7fb1-4783-98d7-da2eecf97244
Parcely: ÚGKK SR, INSPIRE CP, registre C a E, CC BY 4.0.
https://creativecommons.org/licenses/by/4.0/
Ortofotomozaika SR © GKÚ Bratislava, NLC. OSM © OpenStreetMap contributors.
The appended footprints come from ZBGIS, not OSM. Links to parcels are spatial.
Public measured heights do not imply known facade style or actual roof shape.
"""
from pathlib import Path
import argparse
import csv
from collections import Counter, defaultdict
import json
import math
import subprocess

import cv2 as cv
import numpy as np
import shapely as sh
from shapely.geometry import Polygon, Point, LineString, shape, box
from shapely.geometry.polygon import orient

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'public/data'
BASE = 5664
WIDTH = dict(trunk=10.2, primary=9.2, secondary=8, tertiary=7.2, residential=6,
             unclassified=5.2, service=4.2, pedestrian=5.4)
cv.setNumThreads(1)
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('ortho', type=Path)
parser.add_argument('--write',action='store_true')
args=parser.parse_args()
ortho=cv.imread(str(args.ortho))
assert ortho is not None and ortho.shape==(8192,8192,3)


def read(name):
    return json.loads((DATA/(name+'.json')).read_text())


osm=read('rimavska-sobota-osm')
models=read('rs-buildings-3d')
dem=read('rimavska-sobota-dem')
survey=read('rs-bu')
links=read('rs-building-parcels')
parcels=read('rs-parcels')
source=json.loads((DATA/'rs-stavby.geojson').read_text())
origin=osm['origin']
east=111320*math.cos(math.radians(origin['lat']))
original=osm['buildings'][:BASE]
assert len(original)==BASE and not any('zbgis' in b for b in original)
extra=osm['buildings'][BASE:]
assert all(b.get('zbgis') for b in extra)
current=[b for b in models if b['i']<BASE]
assert all(b.get('zbgis') for b in models if b['i']>=BASE)
old_links={v['ref'] for k,v in survey.items() if int(k)<BASE}
assert len(current)==5528
byref=defaultdict(list)
for parcel in parcels:
    for s in parcel['stavby']:
        byref[s['ref']].append(parcel)
grid=np.asarray(dem['h'],dtype='f').reshape((dem['res'],)*2)
half=dem['span']/2


def altitude(p):
    u,v=((a+half)*(dem['res']-1)/dem['span'] for a in p)
    i,j=int(u),int(v)
    u,v=u-i,v-j
    a,b,c,d=map(float,grid[j:j+2,i:i+2].ravel())
    return ((1-u)*a+u*b)*(1-v)+((1-u)*c+u*d)*v


def blockers():
    # Use the same hand-built landmark colliders and amended perimeter as
    # the game. Node synthesises only the drawing context for canvas signs.
    script="""
    import * as THREE from 'three';
    import {buildRimavskaSobotaLandmarks} from './src/engine/landmarks.js';
    import {fitFronts} from './src/engine/photoGeometry.js';
    import {DemField} from './src/engine/dem.js';
    import fs from 'node:fs';
    const load=k=>JSON.parse(fs.readFileSync('public/data/'+k+'.json'));
    const ctx=new Proxy({}, {get:(t,k)=>t[k]??(()=>ctx)});
    globalThis.document={createElement:()=>({getContext:()=>ctx})};
    const m=new THREE.MeshStandardMaterial({map:new THREE.Texture()});
    const mats=new Proxy({}, {get:()=>m});
    const dem=new DemField(load('rimavska-sobota-dem'));
    const {colliders}=buildRimavskaSobotaLandmarks(new THREE.Scene(),dem,mats);
    const b=load('rs-buildings-3d').filter(b=>b.i===2795);
    fitFronts(b,null,()=>{});
    console.log(JSON.stringify({colliders,outline:b[0].p}));
    """
    js=json.loads(subprocess.check_output(['node','--input-type=module','-e',script],cwd=ROOT))
    areas=[Polygon(js['outline'])]
    for c in js['colliders']:
        if c['type']=='circle':
            areas.append(Point(c['x'],c['z']).buffer(c['r']))
        else:
            assert c['type']=='obox'
            co,si=math.cos(c['rotY']),math.sin(c['rotY'])
            areas.append(Polygon([(c['cx']+x*co+z*si,c['cz']-x*si+z*co)
                                  for x,z in box(-c['hw'],-c['hd'],c['hw'],c['hd']).exterior.coords]))
    # Include the 136 editor-only records and the generated walls. Existing
    # source footprints and simplified wall outlines can differ.
    areas.extend(Polygon(b['p']).buffer(0) for b in original+current)
    return sh.STRtree(areas)


existing=blockers()
roads=[LineString(r['p']) for r in osm['roads']]
road_index=sh.STRtree(roads)
clearance=[road.buffer(WIDTH.get(r['t'],4.6)*.5+2)
           for road,r in zip(roads,osm['roads'])]
for layer,margin in [('waterways',12),('railways',5),('cycleways',3),('waterAreas',2)]:
    for entry in osm[layer]:
        axis=Polygon(entry['p']) if layer=='waterAreas' else LineString(entry['p'])
        clearance.append(axis.buffer(margin))
clearance.extend(Point(x,z).buffer(2) for x,z in osm['trees'])
clearance.extend([Point(-355.5,-73).buffer(5),Point(-327,-86.5).buffer(62)])
exclude=sh.STRtree(clearance)
playable=box(-1919,-1919,1919,1919)


def roof_check(poly):
    # A predominance of foliage can indicate a displaced outline or a tree
    # over the structure. Defer these ambiguous cases. Do not copy pixels.
    pts=(np.array(poly.exterior.coords)+half)*(8192/dem['span'])-.5
    low=np.floor(pts.min(axis=0)).astype(int)-2
    high=np.ceil(pts.max(axis=0)).astype(int)+3
    mask=np.zeros(tuple((high-low)[::-1]),np.uint8)
    cv.fillPoly(mask,[np.int32(np.rint((pts-low)*16))],255,shift=4)
    d=cv.distanceTransform(mask,cv.DIST_L2,5)
    pixels=ortho[low[1]:high[1],low[0]:high[0]][d>min(2,d.max()*.45)]
    if len(pixels)<8:return None
    b,g,r=pixels.astype('f').T
    foliage=(g>r*1.05)&(g>b*1.06)&(2*g-r-b>13)
    if foliage.mean()>.48:return None
    b,g,r=np.median(pixels[~foliage],axis=0)
    if max(b,g,r)<18:return None
    if r>g*1.22 and r>b*1.28 and r>90:return 'roofTerra'
    if (r+g+b)/3>157:return 'roofFlatWhite'
    return 'roofBitumen' if (r+g+b)/3<90 else 'roofSlate'


def flags(pts):
    result=[]
    for a,b in zip(pts,pts[1:]+pts[:1]):
        dx,dz=b[0]-a[0],b[1]-a[1]
        length=math.hypot(dx,dz)
        mid=Point((a[0]+b[0])/2,(a[1]+b[1])/2)
        out=Point(mid.x-dz*6.5/length,mid.y+dx*6.5/length)
        inside=Point(mid.x+dz*4.5/length,mid.y-dx*4.5/length)
        near=road_index.query(out,predicate='dwithin',distance=16)
        def distance(q):
            return min((q.distance(roads[i]) for i in near),default=math.inf)
        result.append(2 if length>=2.6 and distance(mid)<22 and distance(out)<distance(inside)+3 else 0)
    return result


official=[]
for f in source['features']:
    geom=sh.transform(shape(f['geometry']),lambda xy:(xy-[origin['lon'],origin['lat']])*[east,-111320])
    official.append(geom)
siblings=sh.STRtree(official)
reject=Counter()
chosen=[]
for i,(f,geom) in enumerate(zip(source['features'],official)):
    p=f['properties']
    h=p['heightAboveGround']
    ref=p['localId']
    if not h or geom.geom_type!='Polygon' or not playable.covers(geom):continue
    if ref in old_links or geom.interiors or not byref[ref]:
        reject['linked_or_complex']+=1
        continue
    assert p['heightAboveGround_uom']=='m' and p['status'].endswith('/measured')
    assert p['heightReference'].endswith('/topOfConstruction') and p['lowReference'].endswith('/lowestgroundPoint')
    poly=orient(geom,sign=-1)
    if min(math.dist(a,b) for a,b in zip(poly.exterior.coords,poly.exterior.coords[1:]))<=.16:
        reject['short_edge']+=1
        continue
    if len(existing.query(poly,predicate='dwithin',distance=1.5)):
        reject['existing']+=1
        continue
    if len(exclude.query(poly,predicate='intersects')):
        reject['protected_corridor']+=1
        continue
    if any(j!=i and poly.intersection(official[j]).area>.001 for j in siblings.query(poly)):
        reject['overlap_official']+=1
        continue
    roof=roof_check(poly)
    if not roof:
        reject['ambiguous_ortho']+=1
        continue
    chosen.append((ref,p,poly,roof))

# Prefer the larger record if the gap would not allow a pedestrian through.
approved=[]
for ref,p,poly,roof in sorted(chosen,key=lambda r:(-r[2].area,r[0])):
    if any(poly.distance(other[2])<1.0 for other in approved):
        reject['adjacent']+=1
        continue
    pts=[[round(x,4),round(z,4)] for x,z in poly.exterior.coords[:-1]]
    assert Polygon(pts).is_valid and not Polygon(pts).exterior.is_ccw
    use=(p.get('currentUse') or '').split('/')[-1]
    h=p['heightAboveGround']
    heights=[altitude(q) for q in pts]
    y0=round(min(heights),3)
    front=flags(pts)
    ground=[altitude(((a[0]+b[0])/2,(a[1]+b[1])/2)) for a,b,flag in zip(pts,pts[1:]+pts[:1],front) if flag==2]
    yg=round(float(np.mean(ground or heights)),3)
    if h-(max(heights)-y0)<1.55:
        reject['slope']+=1
        continue
    cat='house'
    wall='svHouse'
    if use=='ancillary' or h<=2.5:
        cat,wall='garage','garageWall'
    elif use in ('industrial','agriculture'):
        cat,wall='hall','industrialWall'
    elif use in ('commerceAndServices','trade','publicServices','office'):
        cat,wall='civic','svCommercial'
    # Flat caps rise .08 m, other categories have a .42 m parapet.
    # Game ground is DEM + .14. Save the wall height relative to that plane.
    rise=.08 if cat=='garage' else .42
    wall_height=round(h-rise-(yg-y0),3)
    if wall_height<1:
        reject['slope']+=1
        continue
    appearance=dict(c=cat,w=wall,r=roof,x='#e7e4dc',l=0,p=pts,f=front,
                    y0=y0,yg=yg,h=wall_height,rf={'m':'flat'},calibrated=True,zbgis=ref)
    approved.append((ref,p,poly,appearance,use))

approved.sort(key=lambda r:r[0])
assert approved
if extra:
    assert [b['zbgis'] for b in extra]==[r[0] for r in approved], 'Existing external ID assignments would change'
print('Accepted',len(approved),'reasons for review',reject)
print('Uses',Counter(r[-1] for r in approved))
for index,(ref,p,poly,appearance,use) in enumerate(approved,BASE):
    if index<BASE+len(extra):continue
    h=p['heightAboveGround']
    osm['buildings'].append(dict(p=appearance['p'],h=h,t=use or 'yes',r='',n=p.get('geographicalName') or '',
                                 s='',c='',rc='',zbgis=ref))
    models.append(dict(i=index,**appearance))
    survey[str(index)]=dict(h=h,use=use,ref=ref,iou=1.0)
    links[str(index)]=[item['id'] for item in byref[ref]]
    for item in byref[ref]:
        assert index not in item['buildings']
        item['buildings'].append(index)
osm['zbgisSource']={'name':source['source'],'license':source['license'],'metadata':source['metadata'],
                   'description':'Odvodené pôdorysy a merané výšky. Typové materiály. Ortofotomozaika SR © GKÚ Bratislava, NLC.'}
if args.write:
    for name,obj in [('rimavska-sobota-osm',osm),('rs-buildings-3d',models),('rs-bu',survey),
                     ('rs-building-parcels',links),('rs-parcels',parcels)]:
        path=DATA/(name+'.json')
        text=json.dumps(obj,ensure_ascii=False,separators=(',',':'),allow_nan=False)
        if path.read_bytes().endswith(b'\n'):text+='\n'
        if text != path.read_text():
            path.write_text(text)

    # Preserve all source fields, include new RS IDs in the downloadable data.
    cadastre_path = DATA / 'rs-kataster.geojson'
    cadastre = json.loads(cadastre_path.read_text())
    features = cadastre['features']
    assert len(features)==len(parcels)
    for feature, parcel in zip(features,parcels):
        props=feature['properties']
        assert feature['id']==parcel['id']==props['id']
        assert [i for i in props['buildings'] if i<BASE]==[i for i in parcel['buildings'] if i<BASE]
        props['buildings']=parcel['buildings']
    cadastre_path.write_text(json.dumps(cadastre,ensure_ascii=False,separators=(',',':'),allow_nan=False))
    with (DATA/'rs-kataster.csv').open('w',newline='',encoding='utf-8-sig') as file:
        writer=csv.writer(file,delimiter=';')
        columns=list(features[0]['properties'])
        writer.writerow([*columns,'longitude','latitude'])
        for feature in features:
            props=feature['properties']
            values=(props[k] for k in columns)
            writer.writerow([*(json.dumps(v,ensure_ascii=False) if isinstance(v,list) else v for v in values),*props['refPoint']])
