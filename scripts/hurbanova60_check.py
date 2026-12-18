"""Verify C 1058/3, the registered SRF1 outer walls and the two roof levels.

Run from repository root with python3 -B scripts/hurbanova60_check.py.
The independent BU envelope is deliberately kept in the source layer.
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


def check(row):
    b=row['b']
    parcel,=[q for q in read(DATA/'rs-parcels.json') if q['id']=='852422_1058/3.C']
    parcel_shape=sh.Polygon(parcel['rings'][0])
    shape=sh.Polygon(b['p'])
    assert shape.is_valid and shape.equals(parcel_shape)
    roof=sh.union_all([sh.Polygon(t) for t in row['triangles']])
    assert shape.symmetric_difference(roof).area<.00001
    x,z=shape.centroid.coords[0]
    for q in read(DATA/'rs-city-audit.json')['buildings']:
        if q['id']!=5057 and max(abs(q['x']-x),abs(q['z']-z))<65:
            assert shape.intersection(sh.Polygon(q['p']).buffer(0)).area<.001
    osm=read(DATA/'rimavska-sobota-osm.json')
    assert not any(sh.LineString(road['p']).intersects(shape) for road in osm['roads'])
    cloud=np.vstack(list(returns((x-17,z-17,x+17,z+17))))
    p=np.asarray(b['p'])
    y=cloud[:,1]-3.89
    for j in range(4):
        axis=p[(j+1)%4]-p[j]
        length=np.linalg.norm(axis)
        a,c=axis/length
        u,v=((cloud[:,[0,2]]-p[j])@np.array([[a,c],[c,-a]])).T
        near=(u>.10)&(u<length-.10)&(abs(v)<.55)&(y>1.3)&(y<5.55)
        span=np.ptp(u[near])
        print('Edge',j,'returns',int(near.sum()),'span %.2f m, median depth %.2f m'%(span,np.median(v[near])))
        assert near.sum()>=45 and span>6.0 and abs(np.median(v[near]))<.42
    # Lower reference pass. The opposite sweep shows displaced edges
    # about 1.5 m higher, use heights from the continuous lower pitches.
    old=np.array(b['buFootprint'])
    center=np.array([310.528,-165.885])
    a,c=(old[4]-old[3])/np.linalg.norm(old[4]-old[3])
    u,v=((cloud[:,[0,2]]-center)@np.array([[a,c],[c,-a]])).T
    for sign,offset,slope in [(-1,7.868,.329),(1,7.227,-.279),(1,8.70,-.34)]:
        hit=(u*sign>1.5)&(u*sign<6.7)&(v>-4.3)&(v<8.7)&(abs(y-offset-u*slope)<.12)
        print('Profile %.2f %+.3f * u'%(offset,slope),'supported by',int(hit.sum()),'returns')
        assert hit.sum()>55
    low=(u>-6.7)&(u< -2.35)&(v>6.0)&(v<8.4)&(y>1.5)
    print('Rear annex cap %.2f m'%np.percentile(y[low],98))
    assert abs(np.percentile(y[low],98)-3.87)<.19
    before=counts(dict(x=x,z=z,p=b['buFootprint'],baseY=3.89),[6.85]*2)[0]
    after=counts(dict(x=x,z=z,p=b['p'],baseY=row['base']),[row['top']]*2)[0]
    print('Old area %.2f m², updated %.2f m²'%(sh.Polygon(old).area,shape.area),
          'returns and high cells',before,'->',after)


if __name__=='__main__':
    out=subprocess.check_output(['node','scripts/hurbanova60_test.mjs','--report'],text=True)
    check(json.loads(out.splitlines()[-1]))
