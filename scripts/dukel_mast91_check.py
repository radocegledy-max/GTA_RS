"""Verify the high returns over Dukelských hrdinov 977/40. Input is pass15.zip."""
from pathlib import Path

import io
import json
import sys
import zipfile

import numpy as np


from build_scan_surfels import tile_voxel_size, unpack_voxel_key

def main(source):
    data = Path('public/data')
    models = {b['i']: b for b in json.loads((data/'rs-buildings-3d.json').read_text())}
    bias = json.loads((data/'rs-wall-alignment.json').read_text())['registration']['bias']
    ring = np.array(models[2876]['p'])
    base = models[2876]['yg']+.14
    axis = ring[2]-ring[1]
    axis /= np.linalg.norm(axis)
    parts = []
    with zipfile.ZipFile(source) as archive:
        for i,j in [(4,10),(3,10)]:
            with np.load(io.BytesIO(archive.read(f't_{i}_{j}.npz'))) as unit:
                x,y,z = unpack_voxel_key(unit['vk'])
                step = tile_voxel_size(i,j)
                parts.append(np.c_[80*i-bias[0]+(x+.5)*step,80*j-bias[1]+(z+.5)*step,-100+(y+.5)*step])
    xyz = np.vstack(parts)
    x,z,y = xyz.T
    u,v = ((xyz[:,:2]-ring[1]) @ np.c_[axis, [-axis[1],axis[0]]]).T
    h = y-base
    # Isolate all points above the north-west end of the roof. Do not select
    # points by distance to the wires. Test both levels against entire runs.
    inside = (u>0)&(u<8)&(v>-12)&(v<0)&(h>10.2)
    cloud = np.c_[u,v,h][inside]
    nodes = np.array([[4.6,-6.47,8.73],[4.6,-6.47,14.4],[4.56,-6.35,18.3],[4.31,-6.11,20.649],
                      [4.6,-6.47,12.91],[4.58,-6.42,16.05],
                      [.93,-11.24,9.12],[4.64,-.31,9.12],[8.48,-11.10,9.12]])
    a = nodes[[0,1,2,4,4,4,5,5,5]]
    d = nodes[[1,2,3,6,7,8,6,7,8]] - a
    q = cloud[:,None,:] - a
    t = np.clip((q*d).sum(-1)/(d*d).sum(-1),0,1)
    dist = np.linalg.norm(q-t[:,:,None]*d,axis=-1)
    error = dist.min(axis=1)
    samples = np.bincount(dist.argmin(axis=1),minlength=9)
    print('Mast and stay segments',samples.tolist(),'N',len(error),'p90, p99 (m)',
          np.quantile(error,[.9,.99]).round(3))
    assert len(error) == 317 and np.min(samples) >= 10 and abs(h[inside].max()-20.65)<.01
    assert np.quantile(error,.9)<.21 and np.quantile(error,.99)<.37
    # The short, separate return is not part of this system.
    other = (abs(u-16)<.63)&(abs(v+7.5)<.63)&(h>10.2)
    print('Other object: N',other.sum(),'H',h[other].max())
    assert other.sum() >= 10 and abs(h[other].max()-10.97)<.01

if __name__ == '__main__':
    main(Path(sys.argv[1]))
