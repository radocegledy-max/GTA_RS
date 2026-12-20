"""Build the separate, untextured photo comparisons from locally held surveys.

    python scripts/project_reviews.py /path/to/survey /path/to/staging

Keep the original frames private. Visually check each rectified view in staging
for occlusions and personal information before copying to textures/wall-reviews.
"""
import json
from pathlib import Path
import sys
import cv2
import select_drive_views as sv

ROOT = Path(__file__).resolve().parents[1]


def wall_eye(w, spec, pose, datum):
    """Camera centre in metres relative to the measured wall plane.

    Along is expressed in the original plan axis units used to make the
    photo crop. Depth remains metric and positive towards the street.
    """
    x,y,z = pose[0]
    dx,dz = x-w['x0'], z-w['z0']
    u = dx*w['tx'] + dz*w['tz']
    d = dx*w['nx'] + dz*w['nz'] - spec['offset']
    slope = spec['slope']
    scale = (1+slope*slope)**.5
    eye = ((u+slope*d)/(scale*scale), y-datum-w['y0']-spec.get('groundLift',0),
           (d-slope*u)/scale)
    return [round(float(c),4) for c in eye]


def rectify(key, w, spec, panorama, pose, datum):
    left, right, base, top = [spec[k] for k in ('left','right','base','top')]
    before = spec.get('extensionBefore', 0)
    after = spec.get('extensionAfter', 0)
    if not (0 <= before <= w['seg'] and 0 <= after <= w['seg']
            and -before/w['seg'] <= left < right <= 1 + after/w['seg'] and top > base):
        raise ValueError(f'Invalid geometry for {key}')
    if 'modelPlane' in spec:
        # Locate a street wing outside the rear cadastral footprint.
        # Refit on the original raw tiles, independently of model geometry.
        _, shift = spec['modelPlane']
        dx, dz = w['nx'] * shift, w['nz'] * shift
        street = dict(w, x0=w['x0']+dx, z0=w['z0']+dz,
                      minx=w['minx']+dx, maxx=w['maxx']+dx,
                      minz=w['minz']+dz, maxz=w['maxz']+dz)
        slope, residual, _, n = sv.surface(street)
        offset = residual + shift
    else:
        slope, offset, _, n = sv.surface(w)
    if n < 50 or abs(slope) > .16 or abs(slope-spec['slope']) > .015 or abs(offset-spec['offset']) > .07:
        raise ValueError(f'Check plane fit for {key}')
    # The source height is in Bpv, while the reference rectangle starts
    # at street level. Older atlases assumed a constant camera height.
    # At 2864 the survey lawn and cornice are both elevated by 2.10 m
    # relative to the game's local ground. Keep the same image rays.
    cam_height = pose[0][1] - datum - w['y0'] - spec.get('groundLift',0)
    if 'eye' in spec and spec['eye'] != wall_eye(w, spec, pose, datum):
        raise ValueError(f'Check camera position for {key}')
    if not 0 < cam_height < 5:
        raise ValueError(f'Unexpected camera level for {key}')
    plane = dict(spec, cameraHeight=float(cam_height), span=right-left)
    image = sv.project(dict(w, h=top-base), plane, panorama, pose, 63)
    if sv.blocked(image):
        raise ValueError(f'Possible foreground obstruction in {key}')
    return image


def produce(specs, paths, poses, dest):
    dest.mkdir(exist_ok=True, parents=True)
    datum = json.loads((ROOT/'public/data/rimavska-sobota-dem.json').read_text())['center_m']
    walls = {w['key']: w for w in sv.load_walls() if w['key'] in specs}
    for key, spec in specs.items():
        name = spec['image']
        if name in sv.EXCLUDED_PANORAMAS or name not in poses:
            raise ValueError(f'No eligible pose for {key}')
        panorama = cv2.imread(str(paths[name]))
        if panorama is None or abs(panorama.shape[1]/panorama.shape[0]-2) > .05:
            raise ValueError(f'Unusable panoramic camera image {name}')
        image = rectify(key, walls[key], spec, panorama, poses[name], datum)
        if not cv2.imwrite(str(dest/(key+'.jpg')), image, [cv2.IMWRITE_JPEG_QUALITY,94]):
            raise OSError(key)
        print(key, image.shape[:2], flush=True)


if __name__ == '__main__':
    source = Path(sys.argv[1])
    specs = json.loads((ROOT/'src/data/wall-reviews.json').read_text())
    names = {s['image'] for s in specs.values()}
    paths = {f.name:f for f in source.rglob('*.jpg') if f.name in names}
    produce(specs, paths, sv.read_poses(source), Path(sys.argv[2]))
