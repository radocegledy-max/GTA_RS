"""Reproject the BU on 852422_2461.C and compare its walls to SRF1.

Run python3 -B scripts/cukrovarska59_check.py. This also runs the Node
geometry test. The interpolation at the back is excluded from accuracy
claims. The building envelope excludes the antenna, as in city_audit.mjs.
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


def measure(report):
    b=report['b']
    parcel,=[q for q in read(DATA/'rs-parcels.json') if q['id']=='852422_2461.C']
    assert parcel['buildings']==[4189]
    ref,=parcel['stavby']
    assert ref['ref']==b['zbgis'] and ref['use']=='individualResidence'
    feature,=[f for f in read(DATA/'rs-stavby.geojson')['features']
              if f['properties']['localId']==ref['ref']]
    ring=np.asarray(feature['geometry']['coordinates']).reshape(-1,2)
    origin=read(DATA/'rimavska-sobota-osm.json')['origin']
    lon,lat=origin['lon'],origin['lat']
    projected=(ring-[lon,lat])*[111320*np.cos(np.deg2rad(lat)),-111320]
    bu=sh.Polygon(projected)
    plan=sh.Polygon(b['p'])
    old=sh.Polygon(b['buFootprint'])
    adjacent=sh.Polygon(next(row['p'] for row in read(DATA/'rs-city-audit.json')['buildings']
                             if row['id']==5921))
    print('area old/BU/new',old.area,bu.area,plan.area,'garage shared length',
          plan.intersection(adjacent).length)
    assert plan.is_valid and sh.hausdorff_distance(bu,plan)<.0001
    assert bu.symmetric_difference(plan).area<.003
    assert plan.intersection(adjacent).area<.000001
    assert abs(plan.intersection(adjacent).length-5.17)<.02
    roof=sh.union_all([sh.Polygon(tri) for tri in report['triangles']])
    assert roof.symmetric_difference(plan).area<.00001
    x,z=plan.centroid.coords[0]
    cloud=np.vstack(list(returns((x-20,z-20,x+20,z+20))))
    start,end=np.asarray(b['p'])[:2]
    dx,dz=(end-start)/np.linalg.norm(end-start)
    s,d=((cloud[:,[0,2]]-start)@np.array([[dx,dz],[dz,-dx]])).T
    y=cloud[:,1]+2.81
    wall=(abs(d)<.48)&(y>2.7)&(y<4.6)&(s>.3)&(s<8.3)
    print('street wall samples',int(wall.sum()),'median depth',round(float(np.median(d[wall])),3))
    assert wall.sum()>300 and abs(np.median(d[wall]))<.30
    # Street gable. Omit the eave return and the two narrow pipe lines.
    strips=[]
    for u in np.arange(2.6,8.48,.20):
        if 3.18<u<4.05:continue
        m=(abs(s-u)<.1)&(abs(d)<.64)&(y>4.5)
        if m.any():strips.append([u,y[m].max()])
    t,cap=np.array(strips).T
    residual=abs(cap-np.interp(t,[1.81,5.33,8.59],[5.03,7.93,5.05]))
    print('gable',len(t),'strips, median residual',round(float(np.median(residual)),3))
    assert len(t)>18 and np.median(residual)<.29
    for u,v,peak in [(3.82,3.43,8.65),(5.28,10.18,8.65),(3.21,10.39,10.73)]:
        m=(abs(s-u)<.4)&(abs(d-v)<.4)&(y>7.72)
        print('roof feature',u,v,int(m.sum()),'peak',round(float(y[m].max()),2))
        assert m.sum()>=12 and abs(y[m].max()-peak)<.18
    prior=counts(dict(x=x,z=z,p=b['buFootprint'],baseY=-2.81),[5.40,5.40])[0]
    revised=counts(dict(x=x,z=z,p=b['p'],baseY=-2.81),[8.65,8.65])[0]
    print('(returns, high cells) original/updated:',prior,revised)


if __name__=='__main__':
    out=subprocess.check_output(['node','scripts/cukrovarska59_test.mjs','--report'],text=True)
    measure(json.loads(out.splitlines()[-1]))
