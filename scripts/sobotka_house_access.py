"""Reproject Register adries points onto unambiguous exposed Sobôtka walls.

Run after sobotka_buildings.py, using the same regional CC0 CSV:
  python3 -B scripts/sobotka_house_access.py ../scratch/mvsr-bb.csv --check
  python3 -B scripts/sobotka_house_access.py mvsr-bb.csv --write
The axes are estimates from the addresses, not measured door frames.
The source CSV and personal data are not included. Coordinates are local
metres along existing edges. Static blockers come from ZBGIS/OSM outlines.
"""
from collections import Counter, defaultdict
from pathlib import Path
import argparse
import json

import numpy as np
import shapely as sh
import building_addresses as ad

SRC=ad.ROOT/'src/data'
DATA=ad.ROOT/'public/data'
OUT=SRC/'sobotka-access.json'
# Keep the separate surveyed slab and stepped row conventions.
RESERVED={6059,6232,6244,6312,6185,6278,6442,6452}


def read(path):
    return json.loads(path.read_bytes())


def axes(plan,points,blocked,shapes):
    p=np.asarray(plan['p'])
    delta=np.roll(p,-1,axis=0)-p
    length=np.linalg.norm(delta,axis=1)
    u=delta/length[:,None]
    n=u[:,::-1]*[-1,1]
    result=defaultdict(list)
    for point in points:
        a=np.array(point.coords[0])-p
        t=np.sum(a*u,axis=1)
        d=np.sum(a*n,axis=1)
        cost=np.hypot(d,t-np.clip(t,0,length))
        j,k=np.argsort(cost)[:2]
        s=t[j]
        if (min(s,length[j]-s)<.89 or plan['f'][j]&1 or length[j]<2.5 or
            cost[k]-cost[j]<.32 or not -2.12<=d[j]<=.75):
            continue
        if d[j]<-1.6 and not plan['f'][j]&2:
            continue
        if any(s+.85>left and s-.85<right for left,right in blocked.get(int(j),[])):
            continue
        # A door must have room for a person outside it. Reject returns
        # into the same building as well as gates facing a neighbouring wall.
        center=p[j]+s*u[j]
        space=sh.Polygon([center+r*u[j]+w*n[j] for r,w in
                          [(-.72,.05),(.72,.05),(.72,1.55),(-.72,1.55)]])
        if len(shapes.query(space,predicate='intersects')):
            continue
        result[int(j)].append(round(float(s),2))
    if any(len(a)>1 and min(np.diff(sorted(a)))<1.6 for a in result.values()):
        return {}
    # Do not replace a site with multiple addresses by a single partial hit.
    if sum(map(len,result.values()))!=len(points):
        return {}
    return {k:sorted(v) for k,v in sorted(result.items())}


def obstructions(b,shapes):
    """Project the union of actual obstructions onto each exposed wall."""
    p=np.asarray(b['p'])
    blocked={}
    for j,(a,c) in enumerate(zip(p,np.roll(p,-1,axis=0))):
        length=np.linalg.norm(c-a)
        if length<2.45 or b['f'][j]&1:
            continue
        u=(c-a)/length
        n=u[::-1]*[-1,1]
        strip=sh.Polygon([a+n*.035,c+n*.035,c+n*.85,a+n*.85])
        spans=[]
        for k in shapes.query(strip,predicate='intersects'):
            for poly in sh.get_parts(shapes.geometries[k].intersection(strip)):
                if poly.area<.04:
                    continue
                t=(sh.get_coordinates(poly)-a)@u
                if np.ptp(t)>.15:
                    spans.append([round(float(t.min()),2),round(float(t.max()),2)])
        if spans:blocked[j]=sorted(spans)
    return blocked


def compile_access(csv):
    plans=read(SRC/'sobotka.json')
    city=read(DATA/'rimavska-sobota-osm.json')
    labels=read(SRC/'addresses.json')
    surveys=read(DATA/'rs-bu.json')
    properties={b['properties']['localId']:b['properties'] for b in read(DATA/'rs-stavby.geojson')['features']}
    polygons=[sh.Polygon(b['p'],b.get('ho',[])).buffer(0) for b in plans+city['buildings']
              if len(b['p'])>2 and min(q[0] for q in b['p']) < -1740]
    tree=sh.STRtree(polygons)
    pts,names=ad.read_points(csv,city['origin'],Counter())
    lookup=defaultdict(list)
    for point,label in zip(pts,names):
        lookup[ad.format_address(label)].append(point)
    result={}
    for b in plans:
        i=b['i']
        if b['c']!='house' or i in RESERVED:
            continue
        plan={}
        survey=surveys.get(str(i))
        if survey and b['ref']=='bu/'+survey['ref'] and survey['iou']==1:
            plan['top']=survey['h']
        blocked=obstructions(b,tree)
        if blocked:
            plan['blocked']=blocked
        use=properties.get(b['ref'][3:],{}).get('currentUse')
        if (use or '').endswith('/ancillary'):
            plan['ancillary']=True
        address=labels.get(str(i))
        if address:
            selected=[lookup[name] for name in address.split(' · ')]
            if all(len(values)==1 for values in selected):
                doors=axes(b,[group[0] for group in selected],blocked,tree)
                if doors:plan['axes']=doors
        if plan:
            result[i]=plan
    return result


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('csv',type=Path)
    action=parser.add_mutually_exclusive_group()
    action.add_argument('--check',action='store_true')
    action.add_argument('--write',action='store_true')
    args=parser.parse_args()
    records=compile_access(args.csv)
    print(len(records),'plans',Counter(k for item in records.values() for k in item))
    print(sum(len(v) for item in records.values() for v in item.get('axes',{}).values()),'estimated door axes')
    text=json.dumps(records,separators=(',',':'),sort_keys=True,allow_nan=False)+'\n'
    if args.write:OUT.write_text(text)
    if args.check and OUT.read_text()!=text:
        raise ValueError('Sobôtka wall data differ. Review updated records before writing.')
