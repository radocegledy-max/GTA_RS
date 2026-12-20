"""Check the two low roofs against scan 15 and the registered street-side SRF1.

Run from repository root with the original pass15.zip. The street return test
reads the registered tile through audit_returns without changing any counts.
"""
from pathlib import Path
import io
import sys
import zipfile

import numpy as np
import shapely as sh

import audit_returns as audit
from build_scan_surfels import tile_voxel_size, unpack_voxel_key, film_grade_rgb


def main(source):
    data = Path('public/data')
    models = {b['i']: b for b in audit.read(data/'rs-buildings-3d.json')}
    bias = audit.read(data/'rs-wall-alignment.json')['registration']['bias']
    def frame(i,j,xyz):
        b = models[i]
        p = np.array(b['p'])
        t = p[(j+1)%len(p)]-p[j]
        t /= np.linalg.norm(t)
        u,v = ((xyz[:,:2]-p[j]) @ np.c_[t, [-t[1],t[0]]]).T
        return u,v,xyz[:,2]-b['yg']-.14

    with zipfile.ZipFile(source) as archive:
        with np.load(io.BytesIO(archive.read('t_5_6.npz'))) as unit:
            x,y,z = unpack_voxel_key(unit['vk'])
            step = tile_voxel_size(5,6)
            raw = np.c_[400-bias[0]+(x+.5)*step,480-bias[1]+(z+.5)*step,-100+(y+.5)*step]
            r,g,b = film_grade_rgb(*(unit[k]/unit['cnt'] for k in ('sr','sg','sb')))
    u,v,h = frame(2599,9,raw)
    lean = (u>-5.9)&(u<-.4)&(v>.15)&(v<3.12)&(h>3.1)&(h<4.2)
    slope,intercept = np.polyfit(v[lean],h[lean],1)
    p90 = np.quantile(abs(h[lean]-4.145+.31*v[lean]),.90)
    print('rear lean-to',lean.sum(),round(slope,3),round(intercept,3),'p90 (m)',round(p90,3))
    assert lean.sum()>900 and abs(slope+.31)<.025 and p90<.14
    rear = (abs(v)<.39)&(u>.1)&(u<6.8)&(h>4.49)&(h<8.5)
    lower = (u>-9.3)&(u<-6.35)&(v>2.65)&(v<3.4)&(h>3.8)&(h<5.4)
    for label,mask,top in [('rear fascia',rear,4.93),('left annex',lower,4.21)]:
        upper = np.quantile(h[mask],.95)
        print(label,mask.sum(),round(upper,3))
        assert mask.sum()>=85 and abs(upper-top)<.09
    wall = (abs(v)<.39)&(r>1.3*g)
    clay = wall&(u>1.5)&(u<3.36)&(h>2.15)&(h<3.83)
    cabinet = wall&(u>3.15)&(u<4.35)&(h>1.48)&(h<2.58)
    for label,mask,centre in [('clay',clay,2.48),('cabinet',cabinet,3.76)]:
        print(label,mask.sum(),round(np.median(u[mask]),3))
        assert mask.sum()>10 and abs(np.median(u[mask])-centre)<.15
    wires = (u>-9.2)&(u<8.05)&(abs(v)<.6)&(h>10.9)&(h<13.3)
    print('high, narrow traces above rear',wires.sum())
    assert wires.sum()>500 and np.quantile(abs(v[wires]-.04*u[wires]-.16),.95)<.17

    registration = audit.read(audit.ROOT/'src/data/scan-registration.json')['tiles']
    tile = next(t for t in audit.read(audit.TILES/'index.json')['tiles'] if t['id']=='t_5_6')
    bounds = [sh.box(432,492,471,525)]
    dem = audit.Dem(audit.read(data/'rimavska-sobota-dem.json'))
    rows = []
    audit.sample_tile(tile,bias,bounds,sh.STRtree(bounds),[float('inf')],dem,[0],{},
                      lambda j,x,y,z: rows.append(np.c_[x,z,y]),registration.get(tile['file']))
    for i,j,right,top in [(2599,1,21.8,4.61),(3159,7,5.1,4.80)]:
        u,v,h = frame(i,j,np.vstack(rows))
        street = (u>2.55)&(u<right)&(abs(v)<.80)&(h>3.9)&(h<10)
        upper = np.quantile(h[street],.95)
        print(i, 'street',street.sum(),round(upper,3))
        assert street.sum()>25 and abs(upper-top)<.12
    panel = (u>1)&(u<2.8)&(v>-3.5)&(v<-.3)&(h>5.45)&(h<8)
    print('roof sign',panel.sum(),np.quantile(v[panel],[.02,.98]).round(3),
          np.quantile(h[panel],[.02,.98]).round(3))
    assert panel.sum()>65 and abs(np.median(u[panel])-1.69)<.12
    assert np.quantile(abs(u[panel]-1.69),.9)<.25
    assert abs(max(h[panel])-7.03)<.18 and np.ptp(v[panel])>1.85


if __name__ == '__main__':
    main(Path(sys.argv[1]))
