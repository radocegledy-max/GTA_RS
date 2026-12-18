"""Compile the western extension without changing the existing IDs.

Run at the repo root with the OSM JSON from sobotka_roads.py and the MV SR
address register for Banskobystrický kraj. INSPIRE BU and parcels are local.
Usage: python3 scripts/sobotka_buildings.py west.json mvsr-bb.csv
"""
import json
import math
import sys
from pathlib import Path
from collections import Counter, defaultdict

import numpy as np
from PIL import Image
import shapely as sh
from shapely.geometry import shape, Polygon, LineString, Point
from shapely.geometry.polygon import orient

import building_addresses as ad

DATA = Path('public/data')
SRC = Path('src/data')
FIRST = 6058
EXTENT = sh.box(-3200,-1950,-1880,1950)
# One aggregate outline bridges the open aisle between two facing rows.
# Keep the first garage (5808) at the aggregate's old ID on migration.
AGGREGATE = '16033FB9-C2EF-49FB-B20B-AA3E763709B0'
FIRST_GARAGE = 'osm/789938329'

# Ortofotomozaika SR 2024 © GKÚ Bratislava, NLC (Ortofoto_hres).
# Roof outline used as a footprint proxy. On the 3900² sample spanning
# [-2860,-1170] to [-1990,-300] in game metres, isolate the connected
# white roof at (-2704,-1078), min(R,G,B)>225. Its minimum rotated
# rectangle is 49.72 x 13.62 m. Both short ends are visible. A second
# observation in RS_Sobotka_Ortho.jpg gives 48.8 x 12.9 m. The parcel
# lines cross this roof; neither OSM nor INSPIRE BU has a footprint here.
# The two shadow bands (3.3 and 3.6 m) do not determine construction
# height without sun and image geometry. Keep a low industrial proxy.
WAREHOUSE = 'ortho/GKU-NLC-2024/Sobotka-2885'
WAREHOUSE_ROOF = [[-2725.72,-1092.76],[-2693.10,-1055.24],
                  [-2682.82,-1064.18],[-2715.44,-1101.70]]


def read(path):
    return json.loads(path.read_bytes())


def save(path,data):
    path.write_text(json.dumps(data,ensure_ascii=False,allow_nan=False,separators=(',',':'))+'\n')


def new_records(path):
    return {k:v for k,v in read(path).items() if int(k)<FIRST}


def garage_profiles(plans,roads):
    """Fit the two garage courts from registered SRF1 returns, in world metres."""
    from audit_returns import Dem
    from bodona import returns

    # These three single- or double-sided blocks are outside scan coverage.
    # Preserve the measured BU outline and height. Count the underlying OSM
    # bays on each long face, including those without a separate address.
    # 5398–5400 extend the nine-bay row #6255 south by 9.91 metres.
    # On #6060 the MV SR points are 1.62, 5.44 and 8.78 m along edge 2.
    gate_counts={6060:{2:3},6222:{1:7,3:8},6239:{0:8,2:8},6255:{3:9}}
    for b in plans:
        if b['i'] in gate_counts:b['gateCounts']=gate_counts[b['i']]

    # For detached outbuildings beyond scan coverage, infer only a single
    # opening on a unique street edge with a clear 2 m approach. Keep this
    # estimate distinct from both the scanned doors and OSM bay counts.
    roadtree=sh.STRtree(roads)
    buildings=sh.STRtree([Polygon(b['p']) for b in plans])
    for j,b in enumerate(plans):
        if b['c']!='garage' or b['f'].count(2)!=1 or 'gateCounts' in b:continue
        if buildings.geometries[j].area<15:continue
        k=b['f'].index(2)
        edge=LineString([b['p'][k],b['p'][(k+1)%len(b['p'])]])
        if not 2.7<=edge.length<=7.5:continue
        mid=edge.interpolate(.5,normalized=True)
        target=sh.ops.nearest_points(mid,roads[roadtree.nearest(mid)])[1]
        drive=LineString([mid,target])
        if drive.length>25 or any(i!=j for i in buildings.query(drive.buffer(1),predicate='intersects')):continue
        b['inferredGate']=k

    court=sh.box(-1985,-203,-1895,-102)
    garages=[b for b in plans if b['c']=='garage' and court.contains(Polygon(b['p']).centroid)]
    if len(garages)!=81:raise ValueError('Review the seven garage rows and open aisles')
    shapes=[Polygon(b['p']) for b in garages]
    zone=sh.union_all(shapes)
    # Separate parallel rows in the two different local frames. The sign
    # gives the direction from the back wall towards the open court.
    rows=defaultdict(list)
    for j,(b,p) in enumerate(zip(garages,shapes)):
        x,z=p.centroid.coords[0]
        if b['ref'].startswith('osm/'):
            axis=np.array([.871,.491])
            row=5+int((x+1964.87)*axis[0]+(z+144.12)*axis[1]>10.8)
        else:
            axis=np.array([-.688,.726])
            v=(x+1942)*axis[0]+(z+169)*axis[1]
            row=int(np.argmin(abs(np.array([-22.2,-8.,-.4,12.,17.8])-v)))
        direction=axis*[1,-1,1,-1,1,1,-1][row]
        outline=np.array(b['p'])
        edges=np.roll(outline,-1,axis=0)-outline
        outward=edges[:,::-1]*[-1,1]/np.linalg.norm(edges,axis=1)[:,None]
        entry=int(np.argmax(outward@direction))
        if (outward@direction)[entry]<.96 or b['f'][entry]==1:
            raise ValueError(f"Check access for {b['i']}")
        b['garageEntry']=entry
        b.pop('inferredGate',None)
        b['f']=[2 if edge==entry else flag&1 for edge,flag in enumerate(b['f'])]
        rows[row].append(j)

    x,y,z=np.vstack(list(returns(zone.buffer(20).bounds))).T
    # Roof bands are continuous across adjacent units. Sample the median
    # roof surface in each 1 m cell and then the median across each row,
    # avoiding dense wall echoes and isolated objects above the roof.
    for row,indices in sorted(rows.items()):
        inner=sh.union_all([shapes[j] for j in indices]).buffer(-.72)
        m=sh.contains_xy(inner,x,z)&(y>3.45)&(y<6.)
        _,idx,n=np.unique(np.floor(np.c_[x[m],z[m]]),axis=0,return_inverse=True,return_counts=True)
        order=np.lexsort((y[m],idx.ravel()))
        heights=y[m][order[np.cumsum(n)-n+n//2]][n>=2]
        if len(heights)<15:raise ValueError(f'Recheck SRF1 support for garage row {row}')
        roof=round(float(np.median(heights)),2)
        for j in indices:garages[j]['roofY']=roof
        print(f'Row {row}: {len(indices)} plans, {len(heights)} roof cells, surface y={roof}')

    # Fit the 31.5 m grid directly so roads, thresholds, vehicles and
    # the audit interpolate exactly the same surface. Keep only low-relief
    # 2 m road cells. The 15–60% span rejects walls and parked cars.
    source=read(DATA/'rimavska-sobota-dem.json')
    gradefile=SRC/'garage-grade.json'
    grade=read(gradefile)
    if any(grade[k]!=source[k] for k in ('res','span','center_m')):raise ValueError('DEM datum changed')
    dem=Dem(dict(source,center_m=None))
    nearby=zone.buffer(14)
    lanes=sh.union_all([r for r in roads if r.intersects(nearby)]).buffer(2).intersection(nearby)
    m=sh.contains_xy(lanes.difference(zone.buffer(.55)),x,z)&(y>-3)&(y<3.5)
    x,y,z=x[m],y[m],z[m]
    _,idx,n=np.unique(np.floor(np.c_[x,z]/2),axis=0,return_inverse=True,return_counts=True)
    order=np.lexsort((y,idx.ravel()))
    def pick(q):
        return order[np.cumsum(n)-n+(q*n).astype(int)]
    keep=pick(.40)[(n>=8)&(y[pick(.60)]-y[pick(.15)]<.25)]
    x,y,z=x[keep],y[keep],z[keep]
    # The design matrix is the bilinear interpolation weight of each
    # local DEM vertex. Regularize poorly constrained perimeter nodes.
    scale=(grade['res']-1)/grade['span']
    u,v=(x+dem.span/2)*scale,(z+dem.span/2)*scale
    nodes=[(col,row) for row in range(58,62) for col in range(1,5)]
    A=np.stack([np.maximum(0,1-abs(u-i))*np.maximum(0,1-abs(v-j)) for i,j in nodes],axis=1)
    A[:,(A>.1).sum(axis=0)<10]=0
    before=y-dem.height(x,z)-.14
    weights=np.ones(len(x))
    for _ in range(6):
        delta=np.linalg.solve(A.T@(weights[:,None]*A)+np.eye(A.shape[1])*.45,A.T@(weights*before))
        weights=np.minimum(1,.18/(.001+abs(before-A@delta)))
    delta=delta.round(2)
    after=before-A@delta
    print('Garage roads',len(x),'cells, absolute residual (median, p95):',
          np.percentile(abs(before),[50,95]),'to',np.percentile(abs(after),[50,95]))
    if len(x)<150 or np.median(abs(after))>.18:raise ValueError('Review garage approach elevations')
    grade['sobotka']=dict(row=58,col=1,delta=delta.reshape(4,4).tolist())
    gradefile.write_text(json.dumps(grade,indent=2)+'\n')


def compile_west(osm_path, registry):
    city=read(DATA/'rimavska-sobota-osm.json')
    origin=city['origin']
    centre=np.array([origin['lon'],origin['lat']])
    scale=np.array([111320*math.cos(math.radians(origin['lat'])),-111320])
    def local(q):
        return (q-centre)*scale

    # OSM often records a single outline where INSPIRE splits the house
    # and its garage. Keep the official parts and fill gaps from OSM.
    source=read(osm_path)['elements']
    nodes={n['id']:(n['lon'],n['lat']) for n in source if n['type']=='node'}
    osm={}
    for w in source:
        tags=w.get('tags',{})
        if w['type']!='way' or tags.get('building','no') in ('no','roof'):continue
        ring=w['nodes']
        if len(ring)<4 or ring[0]!=ring[-1]:continue
        g=Polygon(local(np.array([nodes[n] for n in ring])))
        if EXTENT.intersects(g) and g.is_valid:osm[w['id']]=(g,tags)
    ways=list(osm)
    tree=sh.STRtree([osm[k][0] for k in ways])
    candidates=[]
    for f in read(DATA/'rs-stavby.geojson')['features']:
        if f['geometry']['type']!='Polygon':continue
        g=sh.transform(shape(f['geometry']),local)
        if not EXTENT.intersects(g):continue
        p=f['properties']
        measured=((p.get('status') or '').endswith('/measured') and p.get('heightAboveGround_uom')=='m'
                  and (p.get('heightReference') or '').endswith('/topOfConstruction')
                  and (p.get('lowReference') or '').endswith('/lowestgroundPoint'))
        meta={'ref':p['localId'],'use':(p.get('currentUse') or '').rsplit('/',1)[-1]}
        if p['localId']==AGGREGATE:continue
        if measured:meta['h']=p['heightAboveGround']
        overlaps=[(g.intersection(tree.geometries[j]).area/g.area,ways[j]) for j in tree.query(g)]
        ratio,way=max(overlaps,default=(0,None))
        tags=osm[way][1] if ratio>.6 else {}
        candidates.append((0 if measured else 1,p['localId'],g,tags,meta))
    candidates += [(2,str(k),p,t,{}) for k,(p,t) in osm.items()]
    existing=[Polygon(b['p']).buffer(0) for b in city['buildings'] if min(x for x,z in b['p'])<-1770]
    existing.append(Polygon(read(SRC/'bodona.json')['p']))
    west=read(SRC/'sobotka-roads.json')
    for edit in west.get('adjustments',[]):city['roads'][edit['id']]['p']=edit['p']
    roads=[LineString(r['p']) for r in city['roads']+west['roads']
           if r['t'] in ('residential','service','unclassified','primary','secondary','tertiary','living_street') and min(x for x,z in r['p'])<-1700]
    roadtree=sh.STRtree(roads)
    occupied=sh.STRtree(existing+[g for _,_,g,_,_ in candidates])
    accepted=set(range(len(existing)))
    found={}
    for j in sorted(range(len(candidates)),key=lambda i:candidates[i][:2]):
        rank,key,g,t,meta=candidates[j]
        if g.area<7 or not EXTENT.contains(g.representative_point()) or not g.is_valid:continue
        if not sh.box(-3240,-1980,-1750,1980).covers(g):continue
        if any(roads[m].intersects(g.buffer(-.15)) for m in roadtree.query(g)):continue
        g=sh.set_precision(g,.01).simplify(.035)
        if g.geom_type!='Polygon' or g.is_empty:continue
        if any(m in accepted and g.intersection(occupied.geometries[m]).area>.4 for m in occupied.query(g)):continue
        accepted.add(len(existing)+j)
        found['osm/'+key if rank==2 else 'bu/'+key]=(orient(g,sign=-1),t,meta)
    # Stable IDs across changes to the order in either source.
    file=SRC/'sobotka.json'
    if file.exists():
        old=[b['ref'] for b in read(file)]
    else:
        # Reconstruct the original sort order even on a clean regeneration.
        split={k for k in found if k.startswith('osm/') and 789938323<=int(k[4:])<=789938345}
        if len(split)!=20:raise ValueError('Check the split garage footprints')
        old=sorted((set(found)-split)|{'bu/'+AGGREGATE})
    old=[FIRST_GARAGE if k=='bu/'+AGGREGATE else k for k in old]
    # Append only after the stable BU and OSM IDs have been allocated.
    # Stop on any future overlap rather than duplicating a new survey.
    roof=Polygon(WAREHOUSE_ROOF)
    if any(roof.intersection(g).area>.4 for g in existing+[item[0] for item in found.values()]):
        raise ValueError('Reconcile the 2024 roof near parcel 2885/5 with the new footprints')
    if any(roads[j].intersects(roof) for j in roadtree.query(roof)):
        raise ValueError('Review access to the hall near parcel 2885/5')
    found[WAREHOUSE]=(roof,{}, {})
    if not set(old)<=set(found):raise ValueError(f'Review removed footprints before changing IDs: {set(old)-set(found)}')
    ids=old+sorted(set(found)-set(old)-{WAREHOUSE})
    if WAREHOUSE not in ids:ids.append(WAREHOUSE)
    polygons=[found[k][0] for k in ids]
    shapes=sh.STRtree(polygons)
    parceldata=read(DATA/'rs-parcels.json')
    parcels={a['id']:Polygon(a['rings'][0],a['rings'][1:]).buffer(0) for a in parceldata if a['rings'] and min(x for x,z in a['rings'][0])<-1750}
    keys=list(parcels)
    ptree=sh.STRtree(list(parcels.values()))
    by_part=defaultdict(list)
    for a in parceldata:a['buildings']=[i for i in a['buildings'] if i<FIRST]
    labels=defaultdict(list)
    points,addresses=ad.read_points(registry,origin,Counter())
    sites=sh.STRtree(points)
    for j in sites.query(EXTENT,predicate='intersects'):
        p=points[j]
        if len(sites.query(p,predicate='dwithin',distance=.15))!=1:continue
        near=sorted((polygons[k].distance(p),k) for k in shapes.query(p,predicate='dwithin',distance=2))
        if not near or near[0][0]>.75:continue
        dist,k=near[0]
        if len(near)>1 and near[1][0]<=dist+(.35 if dist==0 else 1):continue
        if polygons[k].area>=10:labels[k].append(ad.format_address(addresses[j]))
    refs=new_records(DATA/'rs-bu.json')
    links=new_records(DATA/'rs-building-parcels.json')
    names=new_records(SRC/'addresses.json')
    ortho=np.array(Image.open('public/textures/RS_Sobotka_Ortho.jpg'))
    result=[]
    for j,key in enumerate(ids):
        i=FIRST+j
        p,t,meta=found[key]
        if labels[j]:names[str(i)]=' · '.join(sorted(set(labels[j]),key=ad.natural))
        if meta.get('h'):refs[str(i)]=dict(meta,iou=1)
        for k in ptree.query(p):
            other=ptree.geometries[k]
            if p.intersection(other).area>max(3,.25*min(p.area,other.area)):
                by_part[keys[k]].append(i)
                links.setdefault(str(i),[]).append(keys[k])
        if str(i) in links:links[str(i)].sort()
        use=meta.get('use') or t.get('building')
        area=p.area
        if i in (6060,6199,6222,6239,6255):c='garage'
        elif i in (6278,6442):c='house'
        elif use in ('garage','garages') or (not labels[j] and area<38):c='garage'
        elif use in ('industrial','agriculture','farm_auxiliary','hangar') or area>470:c='industrial'
        elif use in ('commerceAndServices','retail','commercial','office','publicServices'):c='commercial'
        else:c='house'
        outline=[list(a) for a in p.exterior.coords[:-1]]
        flags=[]
        for a,b in zip(outline,outline[1:]+outline[:1]):
            line=LineString([a,b])
            if any(k!=j and polygons[k].intersection(line.buffer(.22)).area>line.length*.12 for k in shapes.query(line.buffer(.22))):
                flags.append(1)
                continue
            mid=line.interpolate(.5,normalized=True)
            nearest=sh.ops.nearest_points(mid,roads[roadtree.nearest(mid)])[1]
            dx,dz=b[0]-a[0],b[1]-a[1]
            dist=mid.distance(nearest)
            faces=(nearest.y-mid.y)*dx-(nearest.x-mid.x)*dz>dist*line.length*.66
            flags.append(2 if faces and dist<36 else 0)
        # Sample the roof interior in the geographic raster, avoiding eaves.
        x,z=p.representative_point().coords[0]
        col,row=int((x+3276)/1260*ortho.shape[1]),int((z+2016)/4032*ortho.shape[0])
        roof='roofSlate'
        if 5<=col<ortho.shape[1]-5:
            r,g,b=np.median(ortho[row-4:row+5,col-4:col+5],axis=(0,1))
            if r>g*1.14 and r>b*1.13:roof='roofTerra'
        record=dict(i=i,ref=key,p=outline,f=flags,c=c,r=roof)
        if key==WAREHOUSE:
            record.update(c='industrial',r='roofFlatWhite',proxyEave=5.4)
        if t.get('name'):record['n']=t['name']
        if t.get('building:levels','').isdigit():record['levels']=int(t['building:levels'])
        if p.interiors:record['ho']=[list(ring.coords)[:-1] for ring in p.interiors]
        if p.convex_hull.area>p.area*1.06:
            inset=p.buffer(-1.16,join_style=2)
            rings=[list(a.exterior.coords)[:-1] for a in sh.get_parts(inset) if a.area>1]
            if rings:record['deck']=rings
        result.append(record)
    for a in parceldata:a['buildings'].extend(by_part[a['id']])
    garage_profiles(result,roads)
    save(file,result)
    save(DATA/'rs-bu.json',refs)
    save(DATA/'rs-building-parcels.json',links)
    save(DATA/'rs-parcels.json',parceldata)
    (SRC/'addresses.json').write_text(json.dumps(names,indent=2,ensure_ascii=False)+'\n')
    print(len(result),Counter(b['c'] for b in result),Counter(b['ref'][:2] for b in result))
    print(len(names),'addresses',len(refs),'heights',len(links),'links')


if __name__=='__main__':
    import shapely.ops
    compile_west(*map(Path,sys.argv[1:]))
