"""Reproject the two court houses into the BU, CP and SRF1 sources.

Run python3 -B scripts/north_courts62_check.py from the repository root.
GKÚ INSPIRE Buildings, ÚGKK INSPIRE CP, CC BY 4.0. No data are edited.
"""
from pathlib import Path
import sys
import json
import subprocess
import numpy as np
import shapely as sh
sys.path.insert(0,str(Path.cwd()/'scripts'))
from audit_returns import read, DATA
from bodona import returns
from west_sections55_check import counts


def check(row,lots,features,osm):
    i,b=row['i'],row['b']
    parcel_ids=['2625/2','2625/4'] if i==4673 else ['2718/21']
    keys=[b['zbgis']]+([b['rearBu62']] if i==4673 else [])
    cp=[sh.Polygon(lots['852422_'+k+'.C']['rings'][0]) for k in parcel_ids]
    shape=sh.Polygon(b['p'])
    assert shape.is_valid and shape.equals(sh.union_all(cp))
    lon,lat=osm['origin']['lon'],osm['origin']['lat']
    for key,part in zip(keys,cp):
        ring=np.asarray(features[key]['geometry']['coordinates']).reshape(-1,2)
        projected=(ring-[lon,lat])*[111320*np.cos(np.deg2rad(lat)),-111320]
        bu=sh.Polygon(projected)
        iou=part.intersection(bu).area/part.union(bu).area
        print(i,'CP %.2f BU %.2f IoU %.3f'%(part.area,bu.area,iou),key)
        assert iou>.8
    roof=[sh.Polygon(np.asarray(t)[:,[0,2]]) for t in row['triangles']]
    assert shape.symmetric_difference(sh.union_all(roof)).area<.00001
    if i==4673:
        for j in range(2):
            assert sh.union_all(roof[3*j:3*j+3]).symmetric_difference(cp[j]).area<.00001
    x,z=shape.centroid.coords[0]
    for q in read(DATA/'rs-city-audit.json')['buildings']:
        if q['id']!=i and max(abs(q['x']-x),abs(q['z']-z))<65:
            assert shape.intersection(sh.Polygon(q['p']).buffer(0)).area<.001
    assert not any(sh.LineString(road['p']).intersects(shape) for road in osm['roads'])
    cloud=np.vstack(list(returns(shape.bounds)))
    xyz=cloud[:,[0,2]]
    y=cloud[:,1]-row['base']
    p=np.asarray(b['p'])
    walls=[(1,2,7.33),(2,3,7.81),(3,4,7.97),(4,5,7.97),(5,6,3.49)] if i==4673 else [
        (0,1,7.51),(1,2,8.15),(2,3,7.03)]
    for j,k,h in walls:
        axis=p[k]-p[j]
        length=np.linalg.norm(axis)
        a,c=axis/length
        u,v=((xyz-p[j])@np.array([[a,-c],[c,a]])).T
        near=(u>.10)&(u<length-.10)&(abs(v)<.70)&(y>1.3)&(y<h+.6)
        heights=[]
        for start in np.arange(.35,length-.35,.4):
            cut=near&(u>=start)&(u<start+.4)
            if cut.any():heights.append(y[cut].max())
        peak=np.median(heights)
        print('Edge',j,'hits',int(near.sum()),'peak %.2f m (%d profiles)'%(peak,len(heights)))
        assert len(heights)>=4 and abs(peak-h)<.21
    for cap in row['caps']:
        cap=np.array(cap)
        pad=sh.Polygon(cap[:,[0,2]]).buffer(.19)
        h=cap[0,1]
        m=sh.contains_xy(pad,*xyz.T)&(y>h-.95)&(y<h+.20)
        print('Flue %.2f m: %d points, max %.2f m'%(h,m.sum(),y[m].max()))
        assert m.sum()>=12 and abs(y[m].max()-h)<.21
    if i==4673:
        # The upper row was absent from the model. Compare the recesses
        # and adjacent pier in separate 1 m high bands below and above.
        axis=p[4]-p[3]
        a,c=axis/np.linalg.norm(axis)
        u,v=((xyz-p[3])@np.array([[a,-c],[c,a]])).T
        for l,r in [(.72,4.38),(5.7,9.42)]:
            sel=(u>l)&(u<r)&(abs(v+.35)<.46)
            light=sel&(y>5.56)&(y<6.39)
            sill=sel&(y>4.42)&(y<5.25)
            print('Front %.2f–%.2f: aperture %d, sill %d'%(l,r,light.sum(),sill.sum()))
            assert light.sum()<sill.sum()*.15 and sill.sum()>=50
    old=5.59 if i==4237 else 5.83
    before,paired=counts(dict(x=x,z=z,p=b['buFootprint'],baseY=row['base']),[old,row['top']])
    after=counts(dict(x=x,z=z,p=b['p'],baseY=row['base']),[row['top']]*2)[0]
    print('Old area %.2f m², updated %.2f m²'%(sh.Polygon(b['buFootprint']).area,shape.area),
          'returns and high cells',before,'->',paired,'->',after)


if __name__=='__main__':
    out=subprocess.check_output(['node','scripts/north_courts62_test.mjs','--report'],text=True)
    lots={p['id']:p for p in read(DATA/'rs-parcels.json')}
    features={f['properties']['localId']:f for f in read(DATA/'rs-stavby.geojson')['features']}
    osm=read(DATA/'rimavska-sobota-osm.json')
    for row in json.loads(out.splitlines()[-1]):check(row,lots,features,osm)
