"""Reproduce the surveyed transverse span. Input is the original scan 15 ZIP.

Run from repository root. Read only the two source tiles. This check is
independent of the review status and does not change any audit output.
"""
from pathlib import Path
from collections import defaultdict
import io
import json
import sys
import zipfile

import numpy as np
import shapely as sh

import audit_returns as audit
from build_scan_surfels import tile_voxel_size, unpack_voxel_key


def main(source):
    data = Path('public/data')
    models = {b['i']: b for b in json.loads((data/'rs-buildings-3d.json').read_text())}
    bias = json.loads((data/'rs-wall-alignment.json').read_text())['registration']['bias']
    ring = np.array(models[2621]['p'])
    base = models[2621]['yg']+.14
    axis = ring[3]-ring[2]
    axis /= np.linalg.norm(axis)
    parts = []
    with zipfile.ZipFile(source) as archive:
        for i,j in [(4,5),(4,6)]:
            with np.load(io.BytesIO(archive.read(f't_{i}_{j}.npz'))) as unit:
                x,y,z = unpack_voxel_key(unit['vk'])
                step = tile_voxel_size(i,j)
                parts.append(np.c_[80*i-bias[0]+(x+.5)*step,80*j-bias[1]+(z+.5)*step,-100+(y+.5)*step])
    xyz = np.vstack(parts)
    x,z,y = xyz.T
    u,v = ((xyz[:,:2]-ring[2]) @ np.c_[axis, [-axis[1],axis[0]]]).T
    h = y-base
    # Whole rectangular volume above the three garages, apart from the two
    # supports. No distance-to-curve selection. Hold out the middle third.
    span = (u>1)&(u<8.6)&(v<-.6)&(v>-18.08)&(h>3.64)&(h<5.96)
    train = span & ((v < -12) | (v > -6))
    holdout = span & ~train
    plan = np.polyfit(v[train],u[train],1)
    elevation = np.polyfit(v[train],h[train],2)
    err = np.hypot(u[holdout]-np.polyval(plan,v[holdout]),h[holdout]-np.polyval(elevation,v[holdout]))
    print('span', span.sum(), 'holdout', len(err), 'p90 (m)', round(np.quantile(err,.9),3))
    assert span.sum() == 165 and holdout.sum() > 50 and np.quantile(err,.9) < .17
    distance = np.hypot(u-(1.022-.39525*v),h-(5.717+.2217*v+.007782*v*v))
    assert np.max(distance[span]) < .18
    for i,roof,expected in [(2621,2.793,36),(2617,2.77,35),(2628,2.75,11)]:
        top = models[i]['yg']+.14+roof
        inside = sh.contains_xy(sh.Polygon(models[i]['p']).buffer(-.60),x,z)
        high = inside & (y > top+1.50) & (y <= top+5)
        cells,counts = np.unique(np.floor(xyz[high,:2]),axis=0,return_counts=True)
        print(i,high.sum(),'raw samples,',sum(counts>=2),'repeated 1m cells, max residual (m)',
              round(np.max(distance[high]),3))
        assert high.sum()==expected and np.max(distance[high]) < .18
    # Repeat against the registered and merged SRF1 data. Only repeated
    # one-metre cells contribute to the public finding. Use the same decoder.
    ids = [2621,2617,2628]
    plans = [sh.Polygon(models[i]['p']) for i in ids]
    tree = sh.STRtree(plans)
    tops = [models[i]['yg']+.14+roof for i,roof in zip(ids,[2.793,2.77,2.75])]
    dem = audit.Dem(audit.read(data/'rimavska-sobota-dem.json'))
    registration = audit.read(audit.ROOT/'src/data/scan-registration.json')['tiles']
    cells,seen = defaultdict(list),defaultdict(list)
    counts = np.zeros(len(ids),dtype=int)
    def observe(j,x,y,z):
        sel = (y > tops[j]+1.5) & ~sh.dwithin(plans[j].boundary,sh.points(x,z),.60)
        if sel.any():
            seen[j].append(np.c_[x[sel],z[sel],y[sel]])
    for tile in audit.read(audit.TILES/'index.json')['tiles']:
        audit.sample_tile(tile,bias,plans,tree,tops,dem,counts,cells,observe,registration.get(tile['file']))
    for j,i in enumerate(ids):
        keys,n = np.unique(np.concatenate(cells[j]),return_counts=True)
        q = np.vstack(seen[j])
        sample = np.floor(q[:,0])*65536 + np.floor(q[:,1])
        q = q[np.isin(sample,keys[n>=2])]
        u1,v1 = ((q[:,:2]-ring[2]) @ np.c_[axis, [-axis[1],axis[0]]]).T
        delta = np.hypot(u1-(1.022-.39525*v1),q[:,2]-base-(5.717+.2217*v1+.007782*v1*v1))
        print(i, 'merged',len(q),'points,',sum(n>=2),'repeated cells, max residual (m)', round(max(delta),3))
        assert (len(q),sum(n>=2)) == [(25,5),(24,4),(7,2)][j] and max(delta) < .15
    for s,t,a,b in [(1.44,.09,3.14,5.55),(8.17,-18.16,2.71,4.14)]:
        post = (abs(u-s)<.17)&(abs(v-t)<.17)&(h>a)&(h<b)
        assert np.diff(np.sort(np.r_[h[post],a,b])).max()<.22


if __name__ == '__main__':
    main(Path(sys.argv[1]))
