"""Reproduce the two editable parts of Dostojevského 1665/1.

python3 -B scripts/dostojevskeho60_check.py from the repository root.
GKÚ INSPIRE BU and ÚGKK INSPIRE CP, CC BY 4.0. No parcel layer is edited.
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


def check(report):
    rows={r['b']['i']:r for r in report}
    refs={r['b']['zbgis'] for r in report}
    key,=refs
    feature,=[f for f in read(DATA/'rs-stavby.geojson')['features']
              if f['properties']['localId']==key]
    ring=np.asarray(feature['geometry']['coordinates']).reshape(-1,2)
    osm=read(DATA/'rimavska-sobota-osm.json')
    lon,lat=osm['origin']['lon'],osm['origin']['lat']
    projected=(ring-[lon,lat])*[111320*np.cos(np.deg2rad(lat)),-111320]
    bu=sh.Polygon(projected)
    lots=read(DATA/'rs-parcels.json')
    parts=[]
    x,z=bu.centroid.coords[0]
    for i,lot,old_base,old_top in [(4952,'852422_418/3.C',6.27,5.25),(4954,'852422_418/4.C',6.36,6.51)]:
        row=rows[i]
        parcel,=[q for q in lots if q['id']==lot]
        assert parcel['buildings']==[i]
        ref,=parcel['stavby']
        assert ref['ref']==key and ref['use']=='individualResidence' and ref['h']==8
        shape=sh.Polygon(row['b']['p'])
        projected=bu.intersection(sh.Polygon(parcel['rings'][0]))
        assert shape.is_valid and shape.symmetric_difference(projected).area<.003
        assert sh.hausdorff_distance(shape,projected)<.0001
        roof=sh.union_all([sh.Polygon(t) for t in row['triangles']])
        assert shape.symmetric_difference(roof).area<.00001
        old_plan=row['b']['buFootprint']
        before=counts(dict(x=x,z=z,p=old_plan,baseY=old_base),[old_top]*2)[0]
        after=counts(dict(x=x,z=z,p=row['b']['p'],baseY=row['base']),[row['top']]*2)[0]
        print(i,'old area %.2f m², BU inside CP %.2f m²'%(sh.Polygon(old_plan).area,shape.area),
              'returns and high cells',before,'->',after)
        assert before[1]>after[1] and after[1]<5
        parts.append(shape)
    assert parts[0].intersection(parts[1]).area<.00001
    print('Shared seam %.3f m, BU area %.3f m²'%(parts[0].intersection(parts[1]).length,bu.area))
    assert parts[0].intersection(parts[1]).length>14.8
    assert bu.symmetric_difference(sh.union_all(parts)).area<.003
    for b in read(DATA/'rs-city-audit.json')['buildings']:
        if b['id'] not in rows and max(abs(b['x']-x),abs(b['z']-z))<60:
            assert bu.intersection(sh.Polygon(b['p']).buffer(0)).area<.001
    assert not any(sh.LineString(road['p']).intersects(bu) for road in osm['roads'])
    cloud=np.vstack(list(returns((x-17,z-17,x+17,z+17))))
    p=np.asarray(rows[4954]['b']['p'])
    a,c=(p[2]-p[1])/np.linalg.norm(p[2]-p[1])
    u,v=((cloud[:,[0,2]]-p[1])@np.array([[a,c],[c,-a]])).T
    y=cloud[:,1]-6.36
    for l,r,lo,hi,expected in [(2,5.7,1.4,6.7,.36),(6.1,8.35,5.6,6.5,1.2),(9.6,12.1,3.8,6.5,1.36)]:
        mask=(u>l)&(u<r)&(v>-.7)&(v<1.8)&(y>lo)&(y<hi)
        depth=np.median(v[mask])
        print('Street wall, u=%.2f to %.2f, %d returns, median depth %.2f m'%(l,r,mask.sum(),depth))
        assert mask.sum()>=12 and abs(depth-expected)<.19
    for cx,cz,peak,n in [(3.14,3.22,13.03,20),(8.81,1.69,8.44,12),(7.2,6.2,8.28,5)]:
        mask=(abs(u-cx)<.50)&(abs(v-cz)<.44)&(y>7.72)
        print('Top feature',cx,cz,int(mask.sum()),'highest %.2f m'%y[mask].max())
        assert mask.sum()>=n and abs(y[mask].max()-peak)<.17


if __name__=='__main__':
    out=subprocess.check_output(['node','scripts/dostojevskeho60_test.mjs','--report'],text=True)
    check(json.loads(out.splitlines()[-1]))
