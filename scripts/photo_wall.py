"""Orthorectify selected XGRIDS panoramas against a surveyed facade."""
import argparse
from pathlib import Path
import cv2
import numpy as np
from scipy.spatial.transform import Rotation
from bake_lidar_facades import load_walls, krovak_to_game_fast


def camera(row):
    e, n, z = map(float, row[2:5])
    x, y = krovak_to_game_fast(e, n)
    # Derivative accounts for grid convergence and the game's south-positive Z.
    jac = np.array([np.subtract(krovak_to_game_fast(e+i, n+j), (x, y))
                    for i, j in [(1, 0), (0, 1)]]).T
    axes = np.array([[*jac[0], 0], [0, 0, 1], [*jac[1], 0]])
    return np.array([x, z, y]), axes @ Rotation.from_quat(np.array(row[5:9], float)).as_matrix()


def project(wall, poses, photos, profile, height, ppm):
    width = round(wall['seg'] * ppm)
    h = round(wall['h'] * ppm)
    u = np.linspace(0, wall['seg'], width)
    offset = np.interp(u, *profile.T)
    x = wall['x0'] + u * wall['tx'] + offset * wall['nx']
    z = wall['z0'] + u * wall['tz'] + offset * wall['nz']
    rgb = np.zeros((h, width, 3), np.float32)
    weights = np.zeros((h, width))
    for path in photos:
        center, rotation = camera(poses[path.stem])
        delta = center[[0, 2]] - [wall['x0'], wall['z0']]
        along = delta @ [wall['tx'], wall['tz']]
        distance = delta @ [wall['nx'], wall['nz']] - offset
        # Prefer near-normal views, avoiding the operator behind the rig.
        score = np.exp(-0.5 * ((u - along) / np.maximum(distance*.34, .1))**2)
        mask = (score > .000000001) & (distance > 2)
        if not mask.any():
            continue
        img = cv2.imread(str(path))
        if img is None:
            raise ValueError(path)
        v = np.linspace(13.45, .96, h)[:, None] - height
        vectors = np.stack(np.broadcast_arrays(x[mask]-center[0], v, z[mask]-center[2]), -1)
        a, b, c = (vectors @ np.linalg.inv(rotation).T).transpose(2, 0, 1)
        i = (.5 + np.arctan2(a, c)/(2*np.pi)) * img.shape[1]
        j = (.5 + np.arctan2(b, np.hypot(a, c))/np.pi) * img.shape[0]
        pixels = cv2.remap(img, i.astype('f'), j.astype('f'), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
        weight = np.broadcast_to(score[mask], (h, mask.sum())).copy()
        # The parked cars in these two frames obscure the lower left windows.
        if path.stem in ('1778491080.891227', '1778491085.988058'):
            weight *= np.clip((v - .32) / .55, 0, 1)
        rgb[:, mask] += pixels * weight[..., None]
        weights[:, mask] += weight
    if not weights.all():
        raise ValueError('Missing views along this wall')
    return np.clip(rgb / weights[..., None], 0, 255).astype('uint8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('poses', type=Path)
    parser.add_argument('output')
    parser.add_argument('photos', type=Path, nargs='+')
    args = parser.parse_args()
    rows = {Path(r[1]).stem: r for line in args.poses.read_text().splitlines()
            if not line.startswith('#') and len(r := line.split()) >= 9}
    wall = next(w for w in load_walls() if w['key'] == '2795_3')
    # Billa, May 11. Median wall depths in metres from the registered LiDAR tiles.
    depths = [-.68, -.61, -.50, -.34, -.17, -.13, .06, -.17, -.25, -.12]
    profile = np.c_[np.arange(5, 105, 10), depths]
    result = project(wall, rows, args.photos, profile, 2, 36)
    if not cv2.imwrite(args.output, result, [cv2.IMWRITE_JPEG_QUALITY, 94]):
        raise IOError(args.output)
