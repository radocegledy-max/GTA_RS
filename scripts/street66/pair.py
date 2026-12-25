"""Pairs "photo | game" for the street views of v66.

    python3 scripts/street66/pair.py OUT [--photos DIR] [--manifest FILE] [--url URL]
            [--ids 4050,4270] [--first N] [--groups ab] [--outline] [--step views|sheets]

OUT       a folder OUTSIDE the repository: game/KEY.png and pairs/ID.jpg. The
          photographs show people and number plates and are never committed.
--photos  the folder of the street run (GTA_RS_street_v66 with street_NNN.zip
          and manifest.json), copied from the Drive. Without it the sheets hold
          the game only.
--manifest  the cameras: manifest.json of the run (default PHOTOS/manifest.json)
          or, without a run, scripts/street-views66.json.
--url     the running game (npm run dev), default http://127.0.0.1:5173/
--outline draws the outline of the building (base and eaves of its walls) into
          both pictures with the camera of the manifest: on the photograph it
          shows whether the picture was cut right, on the game whether the
          camera of the game agrees.
--y       `abs` (default): the camera of the game stands at the height y of the
          manifest, the frame of the laser scan in which the buildings are
          drawn. `above`: as high over the terrain of the game as the real
          camera was over the laser ground (needs window.__P.dem). On the
          three checked sites the terrain of the game lies 0.25-0.45 m under
          the laser ground, and `abs` is the one that agreed with the photos.
--step    `views` only writes OUT/views.json for shot66.cjs, `sheets` only
          puts the sheets together from the pictures at hand; default both
          with the render between them.

The camera of a view is a level pinhole camera: place `cam`, `yaw`, `pitch`,
`hfov` and the size of the picture, see street() in scripts/photo_facades.py.
The game is rendered by shot66.cjs with that camera; where the page does not
let the field of view be set, the game renders 54 degrees upright and the
middle is cut out here and enlarged (the optical axis is the same).
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path
from zipfile import ZipFile

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT/'scripts'))
GAME_VFOV = 54.


def cameras(path, size=None):
    """key -> view record from manifest.json of a run or from street-views66.json."""
    import photo_facades as pf
    d = json.loads(Path(path).read_text(encoding='utf-8'))
    if 'views' in d:
        return {k: dict(v, key=k) for k, v in d['views'].items()}
    size = tuple(d.get('size', pf.SIZE))
    out = {}
    for b in d['buildings']:
        for k, row in enumerate(b['v']):
            v = dict(zip(d['cols'], row))
            out[f"{b['i']}_{k}"] = dict(key=f"{b['i']}_{k}", id=b['i'], why=b['g'], name=v['name'], cam=[v['x'], v['y'], v['z']], above=v['above'],
                                       yaw=v['yaw'], pitch=v['pitch'], hfov=v['hfov'], vfov=round(pf.street_vfov(v['hfov'], size), 3),
                                       size=list(size), fits=v['fits'], dist=v['dist'], seen=v['seen'], clear=v['clear'], lit=v['lit'], glare=v['glare'])
    return out


def photos(folder):
    """key -> bytes of the photograph, from the ZIPs of the run or loose views/KEY.webp."""
    out = {}
    if not folder:
        return out
    for f in sorted(Path(folder).glob('street_*.zip')):
        with ZipFile(f) as z:
            for n in z.namelist():
                if n.startswith('views/') and n.endswith('.webp'):
                    out[Path(n).stem] = (f, n)
    for f in Path(folder).glob('views/*.webp'):
        out.setdefault(f.stem, (None, f))
    return out


def read_photo(ref):
    f, n = ref
    raw = ZipFile(f).read(n) if f else Path(n).read_bytes()
    return cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)


def crop_game(img, v, used):
    """The middle of a wider render of the game, as the view with its own field shows it."""
    W, H = v['size']
    img = cv2.resize(img, (W, H)) if img.shape[:2] != (H, W) else img
    if abs(used-v['vfov']) < .01:
        return img
    k = np.tan(np.radians(v['vfov'])/2)/np.tan(np.radians(used)/2)
    if k > 1:
        raise ValueError(f"{v['key']}: the view is wider than the game renders")
    w, h = W*k, H*k
    M = np.array([[1/k, 0, -(W-w)/2/k], [0, 1/k, -(H-h)/2/k]])
    return cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_CUBIC)


def outline(img, v, b, colour=(0, 255, 255)):
    """Base and eaves of the walls of building b drawn with the camera of view v."""
    import photo_facades as pf
    size = tuple(v['size'])
    f = pf.street_axes(v['yaw'], v['pitch'])[0]
    for x0, z0, x1, z1 in b['seg']:
        for y0, y1, both in ((b['base'], b['base'], 1), (b['eave'], b['eave'], 1), (b['base'], b['eave'], 0)):
            ends = np.array([[x0, y0, z0], [x1 if both else x0, y1, z1 if both else z0]], float)
            depth = (ends-v['cam']) @ f
            if (depth < .3).all():
                continue
            if (depth < .3).any():      # cut the edge at the plane before the camera
                near, far = (0, 1) if depth[0] < .3 else (1, 0)
                t = (.3-depth[near])/(depth[far]-depth[near])
                ends[near] = ends[near]+t*(ends[far]-ends[near])
            px, _ = pf.street_project(v['cam'], v['yaw'], v['pitch'], v['hfov'], ends, size)
            if np.isfinite(px).all() and abs(px).max() < 20000:
                cv2.line(img, tuple(int(round(c)) for c in px[0]), tuple(int(round(c)) for c in px[1]), colour, 2, cv2.LINE_AA)
    return img


def label(img, text):
    cv2.rectangle(img, (0, 0), (img.shape[1], 30), (0, 0, 0), -1)
    cv2.putText(img, text, (8, 21), cv2.FONT_HERSHEY_SIMPLEX, .55, (255, 255, 255), 1, cv2.LINE_AA)
    return img


def sheets(out, views, shots, draw, info, y):
    import photo_facades as pf
    B = pf.street_buildings() if draw else {}
    (out/'pairs').mkdir(parents=True, exist_ok=True)
    by = {}
    for v in views:
        by.setdefault(v['id'], []).append(v)
    made = 0
    for i, rows in by.items():
        cells = []
        for v in rows:
            W, H = v['size']
            if draw and info.get(v['key'], {}).get('y') is not None:
                # The outline over the game with the camera the game really had.
                g = dict(v, cam=[v['cam'][0], info[v['key']]['y'], v['cam'][2]])
            else:
                g = v
            photo = read_photo(shots[v['key']]) if v['key'] in shots else None
            if photo is None:
                photo = np.full((H, W, 3), 40, np.uint8)
                cv2.putText(photo, 'fotka chyba', (W//2-110, H//2), cv2.FONT_HERSHEY_SIMPLEX, 1, (200, 200, 200), 2, cv2.LINE_AA)
            elif draw and i in B:
                outline(photo, v, B[i])
            game = cv2.imread(str(out/'game'/f"{v['key']}.png"))
            if game is None:
                game = np.full((H, W, 3), 40, np.uint8)
                cv2.putText(game, 'hra chyba', (W//2-90, H//2), cv2.FONT_HERSHEY_SIMPLEX, 1, (200, 200, 200), 2, cv2.LINE_AA)
            else:
                game = crop_game(game, v, info.get(v['key'], {}).get('vfov', v['vfov']))
                if draw and i in B:
                    outline(game, g, B[i])
            photo = cv2.resize(photo, (W, H))
            lit = '' if v.get('lit') is None else f" slnko {v['lit']:.0%}"
            label(photo, f"{v['key']} FOTKA {v['name'][:-4]} {v['dist']} m, {v['hfov']:.0f} st{lit}" + ('' if v['fits'] else ' (cely dom sa nezmesti)'))
            label(game, f"{v['key']} HRA  kamera x {v['cam'][0]:.1f} z {v['cam'][2]:.1f}, y: {y}")
            cells.append(np.hstack([photo, np.full((H, 8, 3), 255, np.uint8), game]))
        sheet = np.vstack(cells)
        cv2.imwrite(str(out/'pairs'/f'{i}.jpg'), sheet, [cv2.IMWRITE_JPEG_QUALITY, 88])
        made += 1
    return made


def main():
    a = argparse.ArgumentParser()
    a.add_argument('out', type=Path)
    a.add_argument('--photos', type=Path)
    a.add_argument('--manifest', type=Path)
    a.add_argument('--url', default='http://127.0.0.1:5173/')
    a.add_argument('--ids')
    a.add_argument('--first', type=int)
    a.add_argument('--groups')
    a.add_argument('--outline', action='store_true')
    a.add_argument('--y', default='abs', choices=['abs', 'above'])
    a.add_argument('--step', choices=['views', 'sheets'])
    o = a.parse_args()
    out = o.out.resolve()
    if ROOT in out.parents or out == ROOT:
        sys.exit('OUT musí byť mimo repozitára: fotky sú súkromné.')
    manifest = o.manifest or (o.photos/'manifest.json' if o.photos and (o.photos/'manifest.json').exists() else ROOT/'scripts/street-views66.json')
    views = list(cameras(manifest).values())
    if o.groups:
        views = [v for v in views if v['why'] in o.groups]
    if o.ids:
        want = {int(i) for i in o.ids.split(',')}
        views = [v for v in views if v['id'] in want]
    if o.first:
        keep = list(dict.fromkeys(v['id'] for v in views))[:o.first]
        views = [v for v in views if v['id'] in keep]
    if not views:
        sys.exit('Žiadne pohľady pre túto voľbu.')
    (out/'game').mkdir(parents=True, exist_ok=True)
    listing = out/'views.json'
    if o.step != 'sheets':
        listing.write_text(json.dumps([dict(v, out=str(out/'game'/f"{v['key']}.png")) for v in views]))
        print(len(views), 'pohľadov ·', listing)
    if o.step is None:
        import os
        subprocess.run(['node', str(HERE/'shot66.cjs'), o.url, str(listing)], check=True, env=dict(os.environ, Y=o.y))
    if o.step != 'views':
        info = json.loads(Path(str(listing)+'.info.json').read_text()) if Path(str(listing)+'.info.json').exists() else {}
        n = sheets(out, views, photos(o.photos), o.outline, info, o.y)
        print(n, 'hárkov ·', out/'pairs')


if __name__ == '__main__':
    main()
