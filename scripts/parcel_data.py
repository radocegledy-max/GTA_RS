"""Build city data from both regional INSPIRE archives for LAU 514462.

ÚGKK SR, INSPIRE CP, CC BY 4.0. Export date 5 Oct 2026.
https://opendata.skgeodesy.sk/static/INSPIRE/Cadastral_parcels/BanskobystrickyC.zip
https://opendata.skgeodesy.sk/static/INSPIRE/Cadastral_parcels/BanskobystrickyE.zip
IDN4=514462 via https://zbgis.skgeodesy.sk/zbgis/rest/services/Uzemnospravne_clenenie/MapServer/4
"""
import sys,math,csv,json,zipfile,collections
from pathlib import Path
import xml.etree.ElementTree as ET
import shapely as sh
import numpy as np
root=Path(__file__).resolve().parents[1]/'public/data'
territories={852473:'Tomášová',800601:'Bakta',813940:'Dúžava',871265:'Vyšná Pokoradz',838161:'Mojín',852422:'Rimavská Sobota',840874:'Nižná Pokoradz'}
source=Path(sys.argv[1])
osm=json.loads((root/'rimavska-sobota-osm.json').read_text())
origin=osm['origin']
buildings=[sh.Polygon(b['p']).buffer(0) for b in osm['buildings']]
index=sh.STRtree(buildings)
lon_scale=111320*math.cos(math.radians(origin['lat']))
def project(x,y):
    return [round((x-origin['lon'])*lon_scale,2),round((origin['lat']-y)*111320,2)]
def overlaps(p):
    for i in index.query(p):
        common=p.intersection(buildings[i]).area
        if common>min(p.area,buildings[i].area)*.25 and common>3:
            yield int(i)
bu=json.loads((root/'rs-stavby.geojson').read_text())['features']
footprints=[sh.transform(sh.geometry.shape(f['geometry']), lambda xy: (xy-[origin['lon'],origin['lat']])*[lon_scale,-111320]) for f in bu]
spatial=sh.STRtree(footprints)
def bu_matches(p):
    for i in sorted(spatial.query(p)):
        g=footprints[i]
        if (p.contains(g) if g.geom_type=='Point' else p.intersection(g).area>max(3,min(g.area,p.area)*.25)):
            info=bu[i]['properties']
            yield dict(ref=info['localId'],h=info.get('heightAboveGround'),use=(info.get('currentUse') or '').split('/')[-1])

def data():
    for reg in 'CE':
        with zipfile.ZipFile(source/('Banskobystricky'+reg+'.zip')) as z:
            for code,ku in territories.items():
                with z.open(f'{code}.gml') as f:
                    for _,a in ET.iterparse(f):
                        if not a.tag.endswith('}CadastralParcel'):continue
                        def field(n):
                            return a.findtext('.//{*}'+n) or ''
                        def link(n):
                            obj=a.find('{*}'+n)
                            return obj.get('{http://www.w3.org/1999/xlink}href','') if obj is not None else ''
                        ref=field('nationalCadastralReference')
                        assert ref.startswith(f'{code}_') and ref.endswith('.'+reg),ref
                        patches=a.findall('.//{*}PolygonPatch')
                        patches+=a.findall('.//{*}Polygon')
                        assert patches,ref
                        groups=[len(patch.findall('.//{*}posList')) for patch in patches]
                        rings=[]
                        for loop in a.findall('.//{*}posList'):
                            vals=list(map(float,loop.text.split()))
                            rings.append(list(zip(vals[1::2],vals[::2])))
                        assert rings and len(rings[0])>=4
                        point=list(reversed(list(map(float,field('pos').split()))))
                        attrs=dict(id=ref,ku=ku,code=code,register=reg,number=field('label'),
                            area=int(float(field('areaValue'))) if field('areaValue') else None,validFrom=field('validFrom'),validTo=field('validTo'),
                            refPoint=point,version=field('versionId') or '2026-10-05',namespace=field('namespace'),
                            localId=field('localId'),featureId=a.get('{http://www.opengis.net/gml/3.2}id'),
                            administrativeUnit=link('administrativeUnit'),zoning=link('zoning'))
                        a.clear()
                        yield attrs,rings,groups
features=[]
compact=[]
links=collections.defaultdict(list)
stats=collections.Counter()
for attrs,rings,groups in data():
    coords=[[project(*pt) for pt in loop] for loop in rings]
    ends=list(np.cumsum(groups))
    polygons=[rings[i:j] for i,j in zip([0]+ends,ends)]
    p=sh.union_all([sh.Polygon(coords[i],coords[i+1:j]).buffer(0) for i,j in zip([0]+ends,ends)])
    ids=sorted(overlaps(p))
    for idx in ids:links[idx].append(attrs['id'])
    attrs['buildings']=ids
    matches=list(bu_matches(p))
    attrs['bu_refs']=[b['ref'] for b in matches]
    stats[attrs['ku'],attrs['register']]+=1
    features.append(dict(type='Feature',id=attrs['id'],properties=attrs,geometry=dict(type='Polygon',coordinates=rings) if len(groups)==1 else dict(type='MultiPolygon',coordinates=polygons)))
    compact.append(dict(rings=coords,stavby=matches,**{k:attrs[k] for k in ('id','ku','buildings','area','validFrom','refPoint','version')}))
print(len(features),stats,len(links),flush=True)
assert len(features)==len(set(f['id'] for f in features))
assert len(stats)==14
print(next(p for p in compact if p['id']=='852422_1670/237.C'))
def dump(file,content):
    (root/file).write_text(json.dumps(content,ensure_ascii=False,separators=(',',':')))
dump('rs-parcels.json',compact)
dump('rs-building-parcels.json',links)
dump('rs-kataster.geojson',dict(type='FeatureCollection',name='Rimavská Sobota – ÚGKK SR INSPIRE CP, CC BY 4.0',features=features))
with (root/'rs-kataster.csv').open('w',newline='',encoding='utf-8-sig') as file:
    writer=csv.writer(file,delimiter=';')
    writer.writerow([*features[0]['properties'].keys(),'longitude','latitude'])
    for f in features:
        a=f['properties']
        writer.writerow([*(json.dumps(v,ensure_ascii=False) if isinstance(v,list) else v for v in a.values()),*a['refPoint']])
