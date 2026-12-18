"""Check the Sídlisko Rimava garage grade against registered SRF1 road surfaces.

python3 -B scripts/garage_grade_test.py  (NumPy, Shapely 2 and Node)
"""
import json
import subprocess

import numpy as np
import shapely as sh

from audit_returns import DATA, ROOT, Dem, read
from bodona import returns


def road_cells(models):
    # The grade was fitted at native 31.5 m DEM nodes from the six garage
    # thresholds and nearby road samples. Screen out walls, trees, roofs
    # and vehicles independently using low relief within each 2 m cell.
    area = sh.box(-679,154,-584,243)
    structures = [sh.Polygon(b['p']) for b in models if area.buffer(20).intersects(sh.Polygon(b['p']))]
    garages = [sh.Polygon(b['p']) for b in models if b['c']=='garage' and area.contains(sh.Polygon(b['p']))]
    assert len(garages) == 117
    zone = sh.union_all(garages).buffer(5)
    roads = read(DATA/'rimavska-sobota-osm.json')['roads']
    lines = [sh.LineString(r['p']) for r in roads]
    asphalt = sh.union_all([g for g in lines if g.intersects(zone.buffer(2))]).buffer(2)
    x,y,z = np.vstack(list(returns(zone.bounds))).T
    m = (y>-8)&(y<4)&sh.contains_xy(zone.buffer(3),x,z)
    x,y,z = x[m],y[m],z[m]
    m = ~sh.contains_xy(sh.union_all([p.buffer(.22) for p in structures]),x,z)
    x,y,z = x[m],y[m],z[m]
    cells = np.floor(np.column_stack((x,z))/2).astype(int)
    _,index,n = np.unique(cells,axis=0,return_inverse=True,return_counts=True)
    order = np.lexsort((y,index.ravel()))
    quantile = lambda p: order[np.cumsum(n)-n+(n*p).astype(int)]
    q = quantile(.15)
    stable = (n>=8)&(y[quantile(.60)]-y[q]<.25)
    valid = stable&sh.contains_xy(zone,x[q],z[q])&sh.contains_xy(asphalt,x[q],z[q])
    idx = q[valid]
    return x[idx],y[idx],z[idx]


def main():
    source = read(DATA/'rimavska-sobota-dem.json')
    x,y,z = road_cells(read(DATA/'rs-buildings-3d.json'))
    original = Dem({**source, 'center_m':None})
    dem = Dem(source)
    before = np.abs(y-original.height(x,z)-.14)
    after = np.abs(y-dem.height(x,z)-.14)
    assert len(x)>150 and np.median(before)>2.4
    assert np.median(after)<.14 and np.percentile(after,95)<.26
    # The renderer triangulates quarter-cells. Bilinear interpolation and
    # its triangle plane differ at most |h00+h11-h01-h10|/16 in each cell.
    patch = dem.grid[66:75,40:48]
    gap = abs(np.diff(np.diff(patch,axis=1),axis=0)).max()/16
    assert gap<.07
    assert all(abs(np.diff(patch,axis=i)).max()/31.5 < .05 for i in [0,1])
    script = """
        import {DemField} from './src/engine/dem.js';
        import {readFileSync} from 'node:fs';
        import assert from 'node:assert/strict';
        const source = JSON.parse(readFileSync('public/data/rimavska-sobota-dem.json'));
        const original = source.h.slice(), field = new DemField(source);
        assert.deepEqual(source.h,original);
        console.log(JSON.stringify([...field.h]));
    """
    runtime = subprocess.check_output(['node','--input-type=module','-e',script],cwd=ROOT)
    np.testing.assert_array_equal(np.array(json.loads(runtime)),dem.grid.ravel())
    print(f'{len(x)} road cells, median absolute residual {np.median(before):.3f} → '
          f'{np.median(after):.3f} m, 95th percentile {np.percentile(after,95):.3f} m, '
          f'maximum triangle error {gap:.3f} m')


if __name__ == '__main__':
    main()
