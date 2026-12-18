"""Reproduce the two independent end profiles of #1837 from SRF1.

Run python3 -B scripts/west_gable60_check.py from the repository root.
GKÚ INSPIRE Buildings, CC BY 4.0. The independent 6 m BU height is
retained. There are no direct pavement or doorway returns on these ends.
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
    feature,=[f for f in read(DATA/'rs-stavby.geojson')['features']
              if f['properties']['localId']==b['zbgis']]
    ring=np.asarray(feature['geometry']['coordinates']).reshape(-1,2)
    osm=read(DATA/'rimavska-sobota-osm.json')
    lon,lat=osm['origin']['lon'],osm['origin']['lat']
    projected=(ring-[lon,lat])*[111320*np.cos(np.deg2rad(lat)),-111320]
    bu=sh.Polygon(projected)
    shape=sh.Polygon(b['p'])
    assert shape.is_valid and shape.symmetric_difference(bu).area<.001
    roof=sh.union_all([sh.Polygon(t) for t in row['triangles']])
    assert shape.symmetric_difference(roof).area<.00001
    x,z=shape.centroid.coords[0]
    for q in read(DATA/'rs-city-audit.json')['buildings']:
        if q['id']!=1837 and max(abs(q['x']-x),abs(q['z']-z))<65:
            assert shape.intersection(sh.Polygon(q['p']).buffer(0)).area<.001
    assert not any(sh.LineString(road['p']).intersects(shape) for road in osm['roads'])
    cloud=np.vstack(list(returns((x-17,z-17,x+17,z+17))))
    p=np.asarray(b['p'])
    axis=p[4]-p[2]
    a,c=axis/np.linalg.norm(axis)
    center=p[[0,1,2,4]].mean(axis=0)
    u,v=((cloud[:,[0,2]]-center)@np.array([[a,c],[c,-a]])).T
    y=cloud[:,1]-row['base']
    for side in (-1,1):
        m=(u*side>6.25)&(u*side<7.8)&(abs(v)<4)&(y>4)
        print('Gable',side,'points',int(m.sum()),'peak %.2f m'%(y[m].max()+row['base']+3.14))
        assert m.sum()>=245 and abs(y[m].max()-row['top'])<.2
        for direction in (-1,1):
            # One point on the upper envelope per 40 cm strip, separately
            # on each side so dense gable interiors do not bias the fit.
            pairs=[]
            for cut in np.arange(0,3.8,.4):
                sel=m&(v*direction>=cut)&(v*direction<cut+.4)
                if sel.sum()>=2:
                    j=np.argmax(y[sel])
                    pairs.append([v[sel][j]*direction,y[sel][j]])
            t,h=np.array(pairs).T
            slope,peak=np.polyfit(t,h,1)
            err=np.median(abs(h-(row['top']-t*b['rise']/3.405)))
            print('Pitch',direction,'strips',len(t),'slope %.3f, residual %.3f m'%(slope,err))
            assert len(t)>=9 and abs(slope+1)<.09 and abs(peak-row['top'])<.21 and err<.22
    before,paired=counts(dict(x=x,z=z,p=b['buFootprint'],baseY=-3.14),[5.89,row['top']+row['base']+3.14])
    print('Same original plan, different roof only',before,'->',paired)
    assert before[0]==paired[0] and before[1]>=5 and paired[1]==0
    after=counts(dict(x=x,z=z,p=b['p'],baseY=row['base']),[row['top']]*2)[0]
    print('Old area %.2f m², updated %.2f m²'%(sh.Polygon(b['buFootprint']).area,shape.area),
          'returns and high cells',before,'->',after)
    print('Independent BU height %.2f m'%feature['properties']['heightAboveGround'])


if __name__=='__main__':
    out=subprocess.check_output(['node','scripts/west_gable60_test.mjs','--report'],text=True)
    check(json.loads(out.splitlines()[-1]))
