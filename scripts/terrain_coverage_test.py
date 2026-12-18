"""Cross-check the road, audit and export DEM over both terrain seams."""
import json
import subprocess
import numpy as np
from audit_returns import DATA, ROOT, Dem, read

dem = Dem(read(DATA/'rimavska-sobota-dem.json'))
assert dem.full.shape == (135,169)
x,z = np.meshgrid(np.arange(-3276,2017,31.5),np.arange(-2016,2206,31.5))
assert np.array_equal(dem.height(x,z),dem.full)
# Samples on either side of the boundaries, and a reproducible city-wide grid.
rng = np.random.default_rng(108)
coords = np.vstack([rng.uniform([-3276,-2016],[2016,2205],size=(3000,2)),
    np.array([[x,z] for x in (-3276,-2016.001,-2016,-2015.999,2016) for z in (-2016,2015.999,2016,2016.001,2205)])])
script = """
    import { DemField } from './src/engine/dem.js';
    import { mapX, mapZ, mapPoint } from './src/engine/westMap.js';
    import { readFileSync } from 'node:fs';
    import assert from 'node:assert/strict';
    const d = new DemField(JSON.parse(readFileSync('public/data/rimavska-sobota-dem.json')));
    console.log(JSON.stringify(JSON.parse(readFileSync(0)).map(([x,z])=>{
      const [a,b]=mapPoint(mapX(x),mapZ(z));
      assert.ok(Math.hypot(x-a,z-b)<1e-8);
      return d.heightAt(x,z);
    })));
"""
runtime = subprocess.check_output(['node','--input-type=module','-e',script],cwd=ROOT,input=json.dumps(coords.tolist()).encode())
np.testing.assert_allclose(json.loads(runtime),dem.height(*coords.T),rtol=0,atol=1e-5)
print('Verified',x.size,'terrain grid vertices and',len(coords),'map and elevation probes.')
