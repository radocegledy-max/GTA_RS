"""Measure the Skolska 4B hip and valley against three unmerged drives.

Run from repository root with the pre-merge voxel ZIPs of drives 26, 45
and 47, in that order. A directory of exported t_*.npz point units
(p[:,0:3] in registered game metres) is accepted for either format.
No pass corrections or building data are written.
"""
import argparse
import io
import json
from pathlib import Path
import zipfile

import numpy as np
from build_scan_surfels import tile_voxel_size, unpack_voxel_key


def points(source, base):
    bias = json.loads(Path('public/data/rs-wall-alignment.json').read_text())['registration']['bias']
    blocks = []
    for tx in (2, 3):
        name = f't_{tx}_4.npz'
        if source.is_dir():
            with np.load(source / name) as unit:
                blocks.append(unit['p'].astype(float))
        else:
            with zipfile.ZipFile(source) as archive, np.load(io.BytesIO(archive.read(name))) as unit:
                grid = np.column_stack(unpack_voxel_key(unit['vk']))
            xyz = (grid + .5) * tile_voxel_size(tx, 4)
            xyz += [tx * 80 - bias[0], -100, 320 - bias[1]]
            blocks.append(xyz)
    x, y, z = np.vstack(blocks).T
    return np.column_stack((x, z)), y - base


def measure(source, model, number):
    horizontal, h = points(source, model['yg'] + .14)
    origin, end = np.array(model['p'][3:5])
    axis = end - origin
    axis /= np.linalg.norm(axis)
    u, v = ((horizontal - origin) @ np.column_stack((axis, [-axis[1], axis[0]]))).T
    # Hold the 26 pavement datum fixed. Do not infer shifts from the roof.
    street = (u > 0) & (u < 7.6) & (v > 2) & (v < 5.4) & (h < 1.6)
    assert street.sum() >= 45, 'Insufficient pavement coverage'
    shift = np.median(h[street]) + .1
    h -= shift
    intersect = np.maximum(-1.38 - v, np.minimum(.4 - v, 8.2 - u))
    hip = np.minimum.reduce([u + .4, 10.64 - u, v + 12.42, intersect])
    roof = 4.5 + .725 * hip
    # All upper points in plan, no distance-to-roof filter.
    inside = (h > 4.45) & (hip >= 0)
    err = h[inside] - roof[inside]
    med, p90 = np.percentile(np.abs(err), [50, 90])
    assert len(err) >= 2100 and med < .09 and p90 < .18
    print(f'{number}: ground={street.sum()} offset={shift:.2f}m '
          f'roof={len(err)} absMedian={med:.3f}m absP90={p90:.3f}m')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('passes', nargs=3, type=Path)
    model = next(m for m in json.loads(Path('public/data/rs-buildings-3d.json').read_text()) if m['i'] == 2788)
    for path, number in zip(parser.parse_args().passes, [26, 45, 47]):
        measure(path, model, number)
