"""Estimate horizontal building translations from independent vertical laser facades.

Default: evaluate current meshes and write rs-wall-alignment.json without
modifying any city data. --apply is an explicit, one-time operation on that
report and requires the same input geometries. Use Shapely 2.x and the
dependencies of extra_scan_walls.py. Project units are metres, +Z south.
"""
from pathlib import Path
from collections import Counter, defaultdict
from hashlib import sha256
import argparse
import json
import math
import os
import numpy as np
import shapely as sh
from shapely.affinity import translate
from extra_scan_walls import load_walls, extract

DATA=Path(__file__).resolve().parents[1]/'public/data'
REPORT=DATA/'rs-wall-alignment.json'
PROTECTED={2972,2795,2802,2351,4529}
WIDTH=dict(trunk=10.2,primary=9.2,secondary=8.,tertiary=7.2,residential=6.,
           unclassified=5.2,service=4.2,pedestrian=5.4)
def read(name):return json.loads((DATA/(name+'.json')).read_text())

def eligible(b):
    return (b['i']<5664 and b['i'] not in PROTECTED and b.get('c')!='canopy'
            and not b.get('zbgis') and not b.get('calibrated')
            and not any(flag&1 for flag in b.get('f',[])))

def observations(models):
    ids={b['i'] for b in models if eligible(b)}
    return extract([w for w in load_walls() if w['b_idx'] in ids and w['seg']>=3])

def plane(w,points):
    """Estimate translation in a fixed outward normal, validating on alternate strips."""
    u,y,d=points[:3]
    length=w['seg']
    sel=(u>.35)&(u<length-.35)&(y>.45)&(y<w['h']-.18)
    if sel.sum()<75:return
    u,y,d=u[sel],y[sel],d[sel]
    strips=max(4,2*int((length-.70)/1.5))
    ids=np.minimum(((u-.35)/(length-.70)*strips).astype('i'),strips-1)
    train=(ids%2)==0
    if train.sum()<32 or (~train).sum()<32:return
    def mode(values):
        bins=np.bincount(np.clip(((values+1.5)*20).astype('i'),0,59),minlength=60)
        peak=np.argmax(np.convolve(bins,np.ones(8,dtype='i'),mode='valid'))*.05-1.30
        for radius in (.24,.19):
            core=values[np.abs(values-peak)<radius]
            if core.size<18:return
            peak=float(np.median(core))
        return peak
    a,b=mode(d[train]),mode(d[~train])
    if a is None or b is None or abs(a-b)>.085:return
    depth=(a+b)*.5
    if abs(depth)>1.16:return
    keep=np.abs(d-depth)<.205
    count=int(keep.sum())
    if count<65 or keep.mean()<.61:return
    x=u[keep];v=y[keep];z=d[keep]
    mad=float(np.median(np.abs(z-depth)))
    if mad>.084:return
    # Reject diagonal fences, slanted surfaces and narrow clusters. The
    # plane must occupy both horizontal and vertical ranges of this edge.
    if np.ptp(np.percentile(v,[8,92]))<1.12:return
    if np.ptp(np.percentile(x,[8,92]))<.50*(length-.70):return
    width=float((np.bincount(ids[keep],minlength=strips)>=3).mean())
    if width<.68:return
    cols=math.ceil((length-.70)/.65)
    rows=math.ceil((w['h']-.63)/.65)
    ix=((x-.35)/(length-.70)*cols).astype('i').clip(0,cols-1)
    iy=((v-.45)/(w['h']-.63)*rows).astype('i').clip(0,rows-1)
    bins=np.bincount(iy*cols+ix,minlength=rows*cols)
    coverage=float((bins>=2).mean())
    if coverage<.40:return
    slope=np.linalg.lstsq(np.c_[x-x.mean(),v-v.mean()],z-z.mean(),rcond=None)[0]
    if abs(slope[0])>.040 or abs(slope[1])>.045:return
    return dict(edge=w['e_idx'],normal=[w['nx'],w['nz']],train=a,check=b,points=count,
                coverage=coverage,ratio=float(keep.mean()),mad=mad)

def rigid(faces,bias=(0.,0.),control=False):
    """Fit translation only. Each observed edge has one vote, regardless of point count."""
    normals=np.array([p['normal'] for p in faces])
    # At least two sufficiently different normals, with a well-conditioned system.
    if np.linalg.cond(normals)>2.1:return
    train=np.array([p['train'] for p in faces])
    check=np.array([p['check'] for p in faces])
    train-=normals@bias
    check-=normals@bias
    travel=np.linalg.lstsq(normals,train,rcond=None)[0].round(3)
    magnitude=float(np.linalg.norm(travel))
    if (not control and magnitude<.17) or magnitude>1.0:return
    if len(faces)==2:
        if magnitude>.80 or min(p['ratio'] for p in faces)<.68:return
        if min(p['coverage'] for p in faces)<.48:return
        if max(p['mad'] for p in faces)>.073:return
    residual=normals@travel
    if np.max(np.abs(train-residual))>.135:return
    if np.max(np.abs(check-residual))>.155:return
    before=float(np.sqrt(np.mean(check**2)))
    after=float(np.sqrt(np.mean((check-residual)**2)))
    if after>.090 or (not control and (before-after<.095 or after>before*.45)):return
    # Check that validation alone locates the same building.
    validation=np.linalg.lstsq(normals,check,rcond=None)[0]
    if np.linalg.norm(validation-travel)>.095:return
    shift=dict(offset=travel.tolist(),before=round(before,4),after=round(after,4),
               points=sum(p['points'] for p in faces),walls=[])
    for p in faces:
        shift['walls'].append(dict(edge=p['edge'],train=round(p['train'],4),check=round(p['check'],4),
            points=p['points'],coverage=round(p['coverage'],3),ratio=round(p['ratio'],3),mad=round(p['mad'],4)))
    return shift

def proposals(records):
    measured=defaultdict(list)
    for w,p in records:
        fac=plane(w,p)
        if fac:measured[w['b_idx']].append(fac)
    print('Observed plane counts per building',dict(Counter(len(f) for f in measured.values())))
    # Keep control buildings disjoint from all candidates. Their close
    # footprint agreement with ZBGIS constrains a common scan-frame bias.
    official=read('rs-bu')
    controls={i:fit['offset'] for i,faces in measured.items() if len(faces)>=2
              and official.get(str(i),{}).get('iou',0)>=.85 and (fit:=rigid(faces,control=True))}
    if len(controls)<25:raise ValueError('Too few independent registration controls')
    values=np.asarray(list(controls.values()))
    bias=np.median(values,axis=0).round(3)
    mad=np.median(abs(values-bias),axis=0).round(3)
    if max(mad)>.22:raise ValueError('Unstable registration')
    registration=dict(bias=bias.tolist(),mad=mad.tolist(),controls=sorted(controls))
    fits={i:fit for i,faces in measured.items() if i not in controls and len(faces)>=2 and (fit:=rigid(faces,bias))}
    return fits,registration

def fixed_barriers(osm):
    """Use the game road widths and the actual non-OSM landmark colliders."""
    import subprocess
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
    lookup=json.loads(subprocess.check_output(['node','--input-type=module','-e',script],cwd=DATA.parents[1]))
    areas=[sh.Polygon(lookup['outline']).buffer(.3)]
    for c in lookup['colliders']:
        if c['type']=='circle':
            areas.append(sh.Point(c['x'],c['z']).buffer(c['r']+.30))
        else:
            assert c['type']=='obox'
            co,si=math.cos(c['rotY']),math.sin(c['rotY'])
            areas.append(sh.Polygon([(c['cx']+x*co+z*si,c['cz']-x*si+z*co)
                                  for x,z in sh.box(-c['hw'],-c['hd'],c['hw'],c['hd']).exterior.coords]).buffer(.30))
    for road in osm['roads']:
        margin=WIDTH.get(road['t'],4.6)*.5+.55
        areas.append(sh.LineString(road['p']).buffer(margin))
    for layer,pad in [('cycleways',1.8),('railways',3),('waterways',4),('waterAreas',.5)]:
        for record in osm[layer]:
            geom=(sh.Polygon if layer=='waterAreas' else sh.LineString)(record['p'])
            areas.append(geom.buffer(pad))
    return sh.STRtree(areas)

def parcel_test():
    """Match parcel_data.py including the holes and grouped polygons."""
    parcels=read('rs-parcels')
    feature_data=json.loads((DATA/'rs-kataster.geojson').read_bytes())['features']
    counts={}
    for feat in feature_data:
        geom=feat['geometry']
        counts[feat['id']]=[len(poly) for poly in geom['coordinates']] if geom['type']=='MultiPolygon' else [len(geom['coordinates'])]
    del feature_data
    polys=[]
    for p in parcels:
        parts=[]
        start=0
        for n in counts[p['id']]:
            parts.append(sh.Polygon(p['rings'][start],p['rings'][start+1:start+n]).buffer(0))
            start+=n
        assert start==len(p['rings'])
        polys.append(sh.union_all(parts) if len(parts)>1 else parts[0])
    ids=[p['id'] for p in parcels]
    tree=sh.STRtree(polys)
    def links(foot):
        result=set()
        for j in tree.query(foot):
            parcel=polys[j]
            if parcel.intersection(foot).area>max(3,.25*min(foot.area,parcel.area)):
                result.add(ids[j])
        return result
    return links

def measured_polygons(osm):
    origin=osm['origin']
    source=json.loads((DATA/'rs-stavby.geojson').read_bytes())
    scale=[111320*math.cos(math.radians(origin['lat'])),-111320]
    center=[origin['lon'],origin['lat']]
    return {f['properties']['localId']: sh.transform(sh.geometry.shape(f['geometry']),lambda xy:(xy-center)*scale)
            for f in source['features']}

def filter_spatial(osm,models,fits):
    by_id={m['i']:m for m in models}
    base=[sh.Polygon(record['p']).buffer(0) for record in osm['buildings']]
    envelopes=[]
    for i,area in enumerate(base):
        b=by_id.get(i)
        if b:
            area=area.union(sh.Polygon(b['p']).buffer(0))
            eave=b.get('rf',{}).get('e')
            if eave:area=area.union(sh.Polygon(eave).buffer(0))
        envelopes.append(area)
    tree=sh.STRtree(envelopes)
    fixed=fixed_barriers(osm)
    links=read('rs-building-parcels')
    districts=parcel_test()
    survey=read('rs-bu')
    measured=measured_polygons(osm)
    skipped=Counter()
    approved={}
    # Keep both the original and the final envelopes as blockers. A guarantee
    # against pairwise overlap also holds for any subset of the accepted shifts.
    moved=[]
    for i,shift in sorted(fits.items(),key=lambda item:(-len(item[1]['walls']),item[0])):
        x,z=shift['offset']
        old=envelopes[i]
        new=translate(old,x,z)
        foot=translate(base[i],x,z)
        if any(j!=i for j in tree.query(old,predicate='dwithin',distance=.35)):
            skipped['connected']+=1;continue
        if any(j!=i for j in tree.query(new,predicate='dwithin',distance=.35)) or any(
                other.distance(new)<.35 for other in moved):
            skipped['adjacent']+=1;continue
        if fixed.query(new,predicate='intersects').size:
            skipped['route_or_landmark']+=1;continue
        registered=set(links.get(str(i),[]))
        if districts(foot)!=registered or districts(base[i])!=registered:
            skipped['parcel_link_change']+=1;continue
        if str(i) in survey:
            official=measured[survey[str(i)]['ref']]
            def iou(shape):
                shared=official.intersection(shape).area
                return float(shared/(shape.area+official.area-shared))
            initial,final=iou(base[i]),iou(foot)
            if final<.65 or final<initial-.01:
                skipped['survey_conflict']+=1;continue
            shift['iou']=round(final,4)
        moved.append(new)
        approved[i]=shift
    return dict(sorted(approved.items())),dict(skipped)

def digest(osm,models,survey):
    # Fingerprint horizontal geometry without pinning unrelated material
    # changes or independently estimated heights.
    fields=('i','p','ho','f','rf')
    reference=[osm, [{k:b[k] for k in fields if k in b} for b in models], survey]
    return sha256(json.dumps(reference,sort_keys=True,separators=(',',':')).encode()).hexdigest()

def translated_ring(ring,offset):
    return [[round(x+offset[0],6),round(z+offset[1],6)] for x,z in ring]

def move_record(record,offset):
    record['p']=translated_ring(record['p'],offset)
    if record.get('ho'):
        record['ho']=[translated_ring(hole,offset) for hole in record['ho']]
    roof=record.get('rf',{})
    if roof.get('e'):
        roof['e']=translated_ring(roof['e'],offset)
    for deck in roof.get('k',[]):
        deck[0]=translated_ring(deck[0],offset)
        if deck[1]:
            deck[1]=[translated_ring(hole,offset) for hole in deck[1]]

def apply_report(report,osm,models,survey):
    if digest(osm,models,survey)!=report['sourceHash']:
        raise ValueError('Different source geometry or shifts already applied')
    ids={b['i']:b for b in models}
    fits={int(i):s for i,s in report['shifts'].items()}
    allowed,skipped=filter_spatial(osm,models,fits)
    if skipped or len(allowed)!=len(fits):raise ValueError(f'Spatial constraints changed: {skipped}')
    for i,shift in allowed.items():
        if not eligible(ids[i]) or not (.16<math.hypot(*shift['offset'])<=1):
            raise ValueError(f'Unexpected shift at {i}')
        move_record(osm['buildings'][i],shift['offset'])
        move_record(ids[i],shift['offset'])
        if 'iou' in shift:survey[str(i)]['iou']=shift['iou']
    files={'rimavska-sobota-osm':osm,'rs-buildings-3d':models,'rs-bu':survey}
    # Stage all three serializations before replacing any input file.
    from tempfile import NamedTemporaryFile
    staged={}
    try:
        for name,value in files.items():
            dest=DATA/(name+'.json')
            with NamedTemporaryFile(mode='w',encoding='utf8',dir=DATA,delete=False) as f:
                staged[dest]=Path(f.name)
                json.dump(value,f,ensure_ascii=False,separators=(',',':'),allow_nan=False)
            staged[dest].chmod(dest.stat().st_mode & 0o777)
        if digest(*(read(name) for name in files))!=report['sourceHash']:
            raise ValueError('Inputs changed during verification')
        for dest,tmp in staged.items():os.replace(tmp,dest)
    finally:
        for tmp in staged.values():tmp.unlink(missing_ok=True)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply',action='store_true',help='Apply the current dry-run report once')
    args=parser.parse_args()
    osm,models,survey=map(read,['rimavska-sobota-osm','rs-buildings-3d','rs-bu'])
    if args.apply:
        apply_report(json.loads(REPORT.read_text()),osm,models,survey)
        return
    fits,calibration=proposals(observations(models))
    accepted,skipped=filter_spatial(osm,models,fits)
    report=dict(version=1,sourceHash=digest(osm,models,survey),
                units='m, +X east, +Z south',registration=calibration,
                method='Offsets from SRF1 normals on alternate wall strips. Subtract registration.bias from SRF1 first. Before/after are RMS plane residuals on withheld strips in that registered frame, not absolute positioning accuracy.',
                proposals=len(fits),excluded=skipped,shifts=accepted)
    REPORT.write_text(json.dumps(report,ensure_ascii=False,separators=(',',':'),allow_nan=False)+'\n')
    print('Accepted',len(accepted),'of',len(fits),'registered fits. Excluded',skipped)
    print('Median RMS before and after (m)',[float(np.median([s[k] for s in accepted.values()])) for k in ['before','after']])

if __name__=='__main__':main()
