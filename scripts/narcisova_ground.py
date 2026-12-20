"""Reproduce the local terrain inset for the seven Narcisová buildings.

python3 -B scripts/narcisova_ground.py CACHE [--fetch] [--write]
Uses GKÚ DMR 5.0 locality 29 at 1 m spacing and the official Bpv geoid.
This modifies only a city rendering layer. Keep the point registration,
existing SRF1 heights and scan filters on the original datum.
"""
import argparse
import json
from pathlib import Path
import numpy as np
import shapely as sh
import dmr52
from audit_returns import DATA, ROOT, read, Dem

TARGET = ROOT / 'src/data/narcisova-ground.json'
IDS = [4296,4334,5260,5264,5265,5387,5782]


def make(cache, fetch):
    dmr52.W, dmr52.STEP, dmr52.COLS, dmr52.ROWS = 300, 1, 1, 1
    dmr52.X0, dmr52.N0 = 427900, 5360400
    dmr = dmr52.control(cache, fetch)
    raw = read(DATA/'rimavska-sobota-dem.json')
    dem = Dem(raw)
    x0,z0,step = 315,-1086.75,3.9375
    x,z = np.meshgrid(x0+step*np.arange(57),z0+step*np.arange(57))
    h = dem.height(x,z)
    measured = dmr(x.ravel(),z.ravel()).reshape(x.shape)-raw['center_m']
    assert np.isfinite(measured).all()
    points = sh.points(x,z)
    # The inset predates the higher extension on 5273. Only the
    # street-registered rectangle anchors the coarse grid there.
    # Including its newly modelled roof would pull the neighbouring
    # DMR controls back towards the old elevation error at hall 5260.
    def anchor(v):
        return v.get('buFootprint',v['p']) if v['id']==5273 else v['p']
    nearby = {v['id']:sh.Polygon(anchor(v)) for v in read(DATA/'rs-city-audit.json')['buildings']
              if abs(v['x']-403)<170 and abs(v['z']+957)<165}
    site = sh.union_all([nearby[i]for i in IDS])
    others = sh.union_all([v for i,v in nearby.items() if i not in IDS])
    base = read(DATA/'rimavska-sobota-osm.json')
    paths = read(ROOT/'src/data/rs-paths.json')
    corridors = base['roads']+base['cycleways']+paths['roads']+paths['walks']
    streets = sh.union_all([sh.LineString(q['p'])for q in corridors
                            if len(q['p'])>=2 and sh.LineString(q['p']).distance(site)<60])
    d = sh.distance(points,site)
    keep = (sh.distance(points,others)<=5.6)|(sh.distance(points,streets)<=10)|(d>=38)
    keep[[0,-1],:] = keep[:,[0,-1]] = True
    # Surrounding structures retain their exact anchors. Use a shorter
    # apron in the narrow gap between the two north halls.
    core = (~keep)&(d<=np.where(z<-1000,3.8,4.5))
    blend = ~(core|keep)
    target = np.where(core,measured,h)
    # Relax only the collar between the measurements and the coarse terrain.
    # Average the mean and midrange to avoid sharp local gradients.
    for _ in range(160):
        s = np.array([np.roll(target,direction,axis=(0,1))
                      for direction in [(0,1),(0,-1),(1,0),(-1,0)]])
        mid = (s.max(0)+s.min(0))/2
        target = np.where(blend,(target+.5*mid+.5*s.mean(0))*.5,target)
    delta = np.rint(1000*(target-h)).astype(int)
    assert np.max(np.abs(target[core]-measured[core]))<1e-8
    assert np.all(delta[keep]==0)
    assert np.max(np.abs(np.diff(np.diff(h,axis=1),axis=0)))/4 < .007
    print(f'{core.sum()} controls, {blend.sum()} interpolated nodes, '
          f'{delta.min()/1000:.3f} to {delta.max()/1000:+.3f} m.')
    return dict(source='ÚGKK SR / GKÚ Bratislava, DMR 5.0, lokalita 29 Rimavská Sobota, CC BY 4.0',
                wcs=dmr52.WCS, geoid=dmr52.GEOID, x0=x0,z0=z0,step=step,ids=IDS,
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
