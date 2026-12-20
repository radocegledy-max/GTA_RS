"""Reproduce the local terrain in the industrial yard west of L. Svobodu.

python3 -B scripts/west_works_ground.py CACHE [--fetch] [--write]
Uses GKÚ DMR 5.0 locality 29 at 1 m spacing and the official Bpv geoid.
Registration and the original SRF1 data stay on the original grid.
"""
import argparse
import json
from pathlib import Path
import numpy as np
import shapely as sh
import dmr52
from audit_returns import DATA, ROOT, read, Dem

TARGET = ROOT / 'src/data/west-works-ground.json'
HALLS = [3991,3940,3958,3975]
YARDS = [3951,3960]


def smooth(target,blend,step,measured,near):
    directions = [(0,1),(0,-1),(1,0),(-1,0),(1,1),(1,-1),(-1,1),(-1,-1)]
    for _ in range(240):
        s = np.array([np.roll(target,direction,axis=(0,1)) for direction in directions])
        s[4:] = target+(s[4:]-target)/np.sqrt(2)
        mid = (s.max(0)+s.min(0))/2
        target = np.where(blend,(target+.97*mid+.03*s.mean(0))*.5,target)
    # Start with the DMR directly under the extended buildings too.
    # In the last few metres before the next hall, allow adjustment
    # to avoid a 0.53 gradient where the two survey grids meet.
    target = np.where(near&blend,measured,target)
    # Limit the steepest slopes in the transition. A triangle has
    # height differences a,c at its right angle. Project their norm
    # toward 27%, moving only unconstrained nodes along its gradient.
    for _ in range(400):
        for flip in [False,True]:
            z = target[::-1,::-1] if flip else target
            free = blend[::-1,::-1] if flip else blend
            a = z[1:,1:]-z[1:,:-1]
            c = z[:-1,:-1]-z[1:,:-1]
            dist = np.hypot(a,c)
            m = dist>step*.27
            j,i = np.nonzero(m)
            a,c,d = a[m],c[m],dist[m]
            w1,w2,w3 = free[j+1,i+1],free[j,i],free[j+1,i]
            factor = .4*(d*d-d*step*.27)/(1e-8+a*a*w1+c*c*w2+(a+c)**2*w3)
            z[j+1,i+1] -= factor*a*w1
            z[j,i] -= factor*c*w2
            z[j+1,i] += factor*(a+c)*w3
    return target


def make(cache, fetch):
    dmr52.W, dmr52.STEP, dmr52.COLS, dmr52.ROWS = 300, 1, 1, 1
    dmr52.X0, dmr52.N0 = 425750, 5359880
    dmr = dmr52.control(cache, fetch)
    raw = read(DATA/'rimavska-sobota-dem.json')
    dem = Dem(raw)
    sub = 8
    x0,z0,step = -113*15.75,-30*15.75,15.75/sub
    x,z = np.meshgrid(x0+step*np.arange(89),z0+step*np.arange(81))
    h = dem.height(x,z)
    measured = dmr(x.ravel(),z.ravel()).reshape(x.shape)-raw['center_m']
    assert np.isfinite(measured).all()
    points = sh.points(x,z)
    structures = read(DATA/'rs-buildings-3d.json')
    # Match the surveyed wider end wall without depending on the order
    # of audit generation. Leave open yards on the blending margin.
    profile = {q['i']:q['p'] for q in structures if q['i'] in HALLS}
    profile[3975] = [[-1671.7276,-379.9119],[-1668.5,-384],[-1672.4,-387],[-1675.7,-383]]
    site = sh.union_all([sh.Polygon(p) for p in profile.values()])
    nearby = [sh.Polygon(v['p']) for v in read(DATA/'rs-city-audit.json')['buildings']
              if v['id'] not in HALLS+YARDS and abs(v['x']+1695)<150 and abs(v['z']+389)<135]
    base = read(DATA/'rs-city-map.json')
    corridors = base['roads']+base['walks']+read(DATA/'rimavska-sobota-osm.json')['cycleways']
    streets = sh.union_all([sh.LineString(q['p'])for q in corridors
                            if len(q['p'])>=2 and sh.LineString(q['p']).distance(site)<60])
    d = sh.distance(points,site)
    # Fix all three vertices of any triangle intersecting an adjacent
    # structure. This retains the exact DEM offsets on those polygons.
    others = sh.union_all(nearby)
    sh.prepare(others)
    corners = [(0,0),(1,0),(1,1),(0,1)]
    cells = np.stack((x,z),axis=-1)
    groups = [cells[j:j+x.shape[0]-1,i:i+x.shape[1]-1] for j,i in corners]
    touched = np.zeros_like(x,dtype=bool)
    for indices in [(0,1,2),(0,2,3)]:
        triangles = sh.polygons(np.stack([groups[k] for k in indices],axis=2))
        inside = sh.intersects(others,triangles)
        for k in indices:
            j,i = corners[k]
            touched[j:j+x.shape[0]-1,i:i+x.shape[1]-1] |= inside
    keep = (touched|
            (sh.distance(points,streets)<=5+step*1.418)|(d>=38))
    keep[[0,-1],:] = keep[:,[0,-1]] = True
    core = (~keep)&(d<=step*.57)&(sh.distance(points,others)>14)
    blend = ~(core|keep)
    target = smooth(np.where(core,measured,h),blend,step,measured,d<=1.28*step)
    delta = np.rint(1000*(target-h)).astype(int)
    assert np.max(np.abs(target[core]-measured[core]))<1e-8
    assert np.all(delta[keep]==0)
    assert np.max(np.abs(np.diff(np.diff(h,axis=1),axis=0)))/4 < .002
    print(f'{core.sum()} controls, {blend.sum()} interpolated nodes, '
          f'{delta.min()/1000:.3f} to {delta.max()/1000:+.3f} m.')
    return dict(source='ÚGKK SR / GKÚ Bratislava, DMR 5.0, lokalita 29 Rimavská Sobota, CC BY 4.0',
                wcs=dmr52.WCS, geoid=dmr52.GEOID, x0=x0,z0=z0,step=step,sub=sub,ids=HALLS+YARDS,
                res=raw['res'],span=raw['span'],center_m=raw['center_m'],deltaMm=delta.tolist())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache',type=Path)
    parser.add_argument('--fetch',action='store_true')
    parser.add_argument('--write',action='store_true')
    args = parser.parse_args()
    args.cache.mkdir(exist_ok=True,parents=True)
    data = make(args.cache,args.fetch)
    if args.write:
        TARGET.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
    else:
        assert data==read(TARGET)
