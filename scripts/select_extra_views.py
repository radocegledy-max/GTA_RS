"""Reproject vetted views directly onto their measured walls.

Usage: python3 scripts/select_extra_views.py SOURCE_DIR DEST_DIR [CROP_PLAN.json]
SOURCE_DIR contains panoramicPoses.csv or cams*.csv plus the referenced JPGs.
The review plan records source names and crop limits. Never pack an entire
candidate list automatically, as an unobstructed footprint ray cannot exclude
trees, foreground people, vehicles, signage or missing returns on glass.
"""
from pathlib import Path
import json
import sys
import cv2
import numpy as np
from bake_lidar_facades import EXCLUDED_PANORAMAS, scanner_in_foreground
from project_facades import camera, load_walls, surface


def project(wall, params, image, pose):
    center, rotation = pose
    k, m, _, hits = surface(wall)
    if abs(k) > .16 or hits < 35 or hits < .55 * wall['seg'] * wall['h']:
        raise ValueError(f"{wall['key']}: insufficient laser plane support")
    first, last = params.get('left', 0), params.get('right', 1)
    top, base = params['top'], params['base']
    if not (0 <= first < last <= 1 and top > base):
        raise ValueError('Invalid projection bounds')
    # Aim for 45 px/m and use a single original per wall to avoid double edges.
    ppm = min(45, 2024/max(wall['seg'], wall['h']))
    width, height = round(ppm * wall['seg']), round(ppm * wall['h'])
    u = np.linspace(first, last, width) * wall['seg']
    n = k*u + m
    x = wall['x0'] + wall['tx']*u + wall['nx']*n - center[0]
    z = wall['z0'] + wall['tz']*u + wall['nz']*n - center[2]
    v = np.linspace(top, base, height)[:, None] - params.get('cam', 1.9)
    rays = np.stack(np.broadcast_arrays(x, v, z), axis=-1)
    a, b, d = (rays @ np.linalg.inv(rotation).T).transpose(2, 0, 1)
    i = (.5 + np.arctan2(a, d)/(2*np.pi)) * image.shape[1]
    j = (.5 + np.arctan2(b, np.hypot(a, d))/np.pi) * image.shape[0]
    rect = cv2.remap(image, i.astype('f'), j.astype('f'), cv2.INTER_CUBIC,
                     borderMode=cv2.BORDER_WRAP)
    rect = np.clip(rect.astype('f') * params.get('gain', 1), 0, 255).astype('uint8')
    if scanner_in_foreground(rect[:, :, ::-1]):
        raise ValueError(f"{wall['key']}: fluorescent object in projection")
    return rect


def main(src, dst, plan_path=Path(__file__).with_name('extra_views.json')):
    plan = json.loads(plan_path.read_text())
    names = {p['image'] for p in plan.values()}
    if not names.isdisjoint(EXCLUDED_PANORAMAS):
        raise ValueError('Excluded panorama in the crop plan')
    walls = {w['key']: w for w in load_walls() if w['key'] in plan}
    images = {p.name: p for p in src.rglob('*.jpg') if p.name in names}
    poses = {}
    for csv in [*src.rglob('panoramicPoses.csv'), *src.rglob('cams*.csv')]:
        for line in csv.read_text(encoding='utf-8-sig').splitlines():
            row = line.replace(',', ' ').split()
            if len(row) >= 9 and Path(row[1]).name in names and row[2].startswith('-3'):
                poses[Path(row[1]).name] = camera(row)
    dst.mkdir(exist_ok=True, parents=True)
    selection = {}
    for name in sorted(names):
        image = cv2.imread(str(images[name]))
        if image is None or abs(image.shape[1]/image.shape[0]-2) > .05:
            raise ValueError(f'{name}: expected an equirectangular image')
        for key, params in plan.items():
            if params['image'] != name:
                continue
            rect = project(walls[key], params, image, poses[name])
            if not cv2.imwrite(str(dst/(key+'.png')), rect):
                raise IOError(key)
            selection[key] = [name]
    (dst/'selection.json').write_text(json.dumps(selection, indent=2)+'\n')
    print(len(selection), 'walls from', len(names), 'original views')


if __name__ == '__main__':
    cv2.setNumThreads(1)
    main(*map(Path,sys.argv[1:]))
