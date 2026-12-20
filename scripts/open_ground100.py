"""Look for near-ground returns deep inside building polygons.

No edit to any source or review state. Some buildings have interior
walkthroughs, terraces, passageways, multiple ground levels, or returns
from another campaign in a different datum. These are inspection leads,
never instructions to delete buildings. Output one row per city record.
"""
import csv
import gzip
import sys
import numpy as np
import shapely as sh
from audit_returns import DATA,TILES,ROOT,HEADER,read,registration_offsets,Dem


def survey(records):
    bias=read(DATA/'rs-wall-alignment.json')['registration']['bias']
    index=read(TILES/'index.json')
    registration=read(ROOT/'src/data/scan-registration.json')['tiles']
    zones=[sh.Polygon(r['p'],r.get('ho')).buffer(-1.25,join_style='mitre') for r in records]
    tree=sh.STRtree(zones)
    dem=Dem(read(DATA/'rimavska-sobota-dem.json'))
    floor=[{} for _ in records]
    high=np.zeros(len(zones),int)
    points=np.zeros(len(zones),int)
    counts=np.zeros(len(zones),int)
    total=0
    for tile in index['tiles']:
        with gzip.open(TILES/tile['file'],'rb') as f:
            header=f.read(HEADER.size)
            magic,n,x0,y0,z0,sx,sy,sz,_=HEADER.unpack(header)
            if magic!=b'SRF1' or n!=tile['n']:raise ValueError(tile['file'])
            x0-=bias[0];z0-=bias[1]
            hits=tree.query(sh.box(x0,z0,x0+sx,z0+sz))
            if not len(hits):continue
            payload=f.read()
        if len(payload)!=n*10:raise ValueError(tile['file'])
        total+=n
        x,y,z=[lo+np.cumsum(delta,dtype=np.uint16)*(size/65535.)
               for delta,lo,size in zip(np.frombuffer(payload,'<u2',3*n).reshape(3,n),
                                        (x0,y0,z0),(sx,sy,sz))]
        if tile['file'] in registration:
            if n!=registration[tile['file']]['n']:raise ValueError(tile['file'])
            y-=registration_offsets(registration[tile['file']],header+payload)/100.
        for j in hits:
            a,b,c,d=zones[j].bounds
            sel=np.flatnonzero((x>a)&(x<c)&(z>b)&(z<d))
            if not len(sel):continue
            sel=sel[sh.contains_xy(zones[j],x[sel],z[sel])]
            if not len(sel):continue
            u,v=x[sel],z[sel]
            dz=y[sel]-dem.height(u,v)
            points[j]+=len(sel)
            high[j]+=int((dz>2.2).sum())
            near=(abs(dz)<.55)
            counts[j]+=near.sum()
            idx=np.floor(u[near]).astype('int64')*65536 + np.floor(v[near]).astype('int64')
            cells,freq=np.unique(idx,return_counts=True)
            for cell,k in zip(cells,freq):floor[j][cell]=floor[j].get(cell,0)+k
    print(len(records),'footprints',total,'points in intersecting tiles',file=sys.stderr)
    for j,r in enumerate(records):
        area=zones[j].area
        n=sum(int(k>=6) for k in floor[j].values())
        # Density, not a percent. A cell straddling a boundary may
        # partially cover one or both zones.
        yield [r['id'],r['category'],r['address'],r['status'],r['photoWalls'],r['area'],round(area,2),
               points[j],counts[j],high[j],n,round(n/area,4) if area else 0]


if __name__=='__main__':
    out=csv.writer(sys.stdout)
    out.writerow(['id','category','address','status','photoWalls','area','interiorArea','points',
                  'nearGrade','above2m20','gradeCells','cellsPerM2'])
    out.writerows(survey(read(DATA/'rs-city-audit.json')['buildings']))
