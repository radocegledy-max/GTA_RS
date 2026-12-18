#!/usr/bin/env python3
"""Append selected LiDAR wall references from an unpacked *Sobotka* export.

    python3 scripts/merge_west_facades.py /dev/shm/westExport --preview /dev/shm/review.png
    python3 scripts/merge_west_facades.py /dev/shm/westExport 6082_4 6219_0 --apply

Default: dry run, all available walls from the seven-key allow-list. A named
subset must be present. Existing keys and images are always left alone.
Use the early Sobotka bundle from reimport_city.py. The full Mesto export
may contain photos baked into the same v1 format without a provenance flag.
"""
import argparse
import io
import json
import math
import os
from pathlib import Path
import re
import tempfile

import numpy as np
from PIL import Image

from bake_lidar_facades import scanner_in_foreground

ROOT = Path(__file__).resolve().parents[1]
INDEX = Path('data/rs-scan-facades.json')
IMAGES = Path('textures/scan-atlases')
WALLS = ('6082_4', '6219_0', '6219_1', '6258_2', '6364_0', '6364_2', '6375_3')
SIZE = 2048


def require(ok, message):
    if not ok:
        raise ValueError(message)


def unique(items):
    result = dict(items)
    require(len(items) == len(result), 'Duplicate JSON key')
    return result


def source_file(folder, relative):
    path = folder / 'public' / relative
    require(path.is_file() and path.resolve() == path, f'Invalid export file: {relative}')
    return path


def bounds(uv):
    """Inverse of pack_atlases' half-texel coordinates rounded to five places."""
    page, u0, v0, u1, v1 = uv
    require(type(page) is int and page >= 0 and 0 <= u0 < u1 <= 1 and 0 <= v0 < v1 <= 1,
            'Invalid UV rectangle')
    limits = [u0*SIZE-.5, (1-v1)*SIZE-.5, u1*SIZE+.5, (1-v0)*SIZE+.5]
    require(all(abs(x-round(x)) < .011 for x in limits), 'Unexpected pixel alignment')
    return tuple(map(round, limits))


def extract(folder, source, keys):
    plans = {p['i']:p for p in json.loads((ROOT/'src/data/sobotka.json').read_bytes())}
    pages = source['atlases']
    refs = source['facades']
    require(len(set(pages)) == len(pages), 'Duplicate source atlas name')
    images = {}
    for key in keys:
        building, edge = map(int, key.split('_'))
        plan = plans[building]
        ring = plan['p']
        require(edge < len(ring) and not plan['f'][edge] & 1, f'Unknown or shared wall: {key}')
        x,y,r,b = bounds(refs[key])
        page = refs[key][0]
        width = min(512, max(32, round(20*math.dist(ring[edge],ring[(edge+1)%len(ring)]))))
        require(r-x == width and 32 <= b-y <= 256, f'Unexpected wall dimensions: {key}')
        require(page < len(pages) and re.fullmatch(r'atlas_[0-9]+\.jpg', pages[page]),
                f'Unexpected source page: {key}')
        for other, uv in refs.items():
            if other == key or uv[0] != page:
                continue
            l,t,u,v = bounds(uv)
            require(r <= l or x >= u or b <= t or y >= v, f'Overlapping source wall: {key}')
        path = source_file(folder, IMAGES/pages[page])
        with Image.open(path) as atlas:
            require(atlas.format == 'JPEG' and atlas.size == (SIZE,SIZE), f'Wrong atlas: {key}')
            wall = np.array(atlas.crop((x,y,r,b)).convert('RGB'))
        require(not scanner_in_foreground(wall), f'Check scanner jacket: {key}')
        images[key] = wall
    return images


def pack(images, page):
    # Keep a 5 px replicated border on every side of each wall.
    # Fresh pixels only: no EXIF, source JPEG blocks, padding, adjacent
    # images or other files from the export survive this operation.
    target = np.full((SIZE,SIZE,3),146,dtype=np.uint8)
    refs = {}
    x=y=5
    row=0
    for key,wall in images.items():
        h,w = wall.shape[:2]
        if x+w+5>SIZE:
            x,y,row=5,y+row+10,0
        require(y+h+5<=SIZE,'Not enough space in the survey atlas')
        row=max(row,h)
        target[y-5:y+h+5, x-5:x+w+5] = np.pad(wall, ((5,5),(5,5),(0,0)), 'edge')
        refs[key] = [page,(x+.5)/SIZE,1-(y+h-.5)/SIZE,(x+w-.5)/SIZE,1-(y+.5)/SIZE]
        x+=w+10
    stream = io.BytesIO()
    Image.fromarray(target).save(stream, format='PNG')
    return refs, stream.getvalue()


def publish(target, before, city, name, data):
    # Stage on the same filesystem, create the new atlas exclusively, then
    # atomically replace the index. Never write into an old atlas file.
    index = target / INDEX
    dest = target / IMAGES / name
    with tempfile.TemporaryDirectory(dir=index.parent) as tmp:
        staged = Path(tmp) / index.name
        staged.write_text(json.dumps(city, separators=(',',':'), allow_nan=False))
        image = Path(tmp) / name
        image.write_bytes(data)
        os.link(image, dest)
        try:
            require(index.read_bytes() == before, 'Target index changed during merge')
            staged.replace(index)
        except Exception:
            if image.samefile(dest):
                dest.unlink()
            raise


def merge(folder, target=ROOT/'public', apply=False, keys=(), preview=None):
    folder, target = Path(folder).resolve(), Path(target).resolve()
    require(folder/'public' != target, 'Source and target must be separate')
    source = json.loads(source_file(folder, INDEX).read_bytes(), object_pairs_hook=unique)
    before = (target/INDEX).read_bytes()
    city = json.loads(before, object_pairs_hook=unique)
    require(source['version'] == 1 and city['version'] == 3 and
            source['atlasSize'] == city['atlasSize'] == SIZE, 'Unexpected atlas format')
    require(not source.get('photoKeys') and not source.get('surveyViews'),
            'Expected the early scan-only Sobotka export')
    requested = set(keys or WALLS)
    require(requested <= set(WALLS), 'Only approved western wall keys are permitted')
    missing = requested - source['facades'].keys()
    require(not keys or not missing, f'Explicitly requested walls absent: {sorted(missing)}')
    existing = requested & city['facades'].keys()
    selected = sorted(requested - missing - existing)
    result = dict(applied=False, selected=selected, missing=sorted(missing),
                  existing=sorted(existing), ignored=len(source['facades'])-len(selected))
    if not selected:
        return result

    images = extract(folder, source, selected)
    page = len(city['atlases'])
    refs, data = pack(images, page)
    name = f'survey_{page:02d}_west.png'
    require(name not in city['atlases'] and not (target/IMAGES/name).exists(),
            f'Atlas already exists: {name}')
    # Keep check_facades and extend_atlases conventions. None means this
    # wall had no previous entry. Photo metadata remains untouched.
    replaced = city['extensions']['replaced']
    require(not set(selected).intersection(replaced), 'Conflicting extension entry')
    replaced.update(dict.fromkeys(selected))
    city['facades'].update(refs)
    city['atlases'].append(name)
    result.update(atlas=name, pixels={k:[a.shape[1],a.shape[0]] for k,a in images.items()})
    if preview:
        path = Path(preview).resolve()
        require(not path.is_relative_to(target) and not path.is_relative_to(folder/'public'),
                'Preview must be outside public directories')
        with path.open('xb') as f:
            f.write(data)
    if apply:
        publish(target, before, city, name, data)
        result['applied'] = True
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('export', type=Path, help='Unpacked Sobotka directory containing public/')
    parser.add_argument('keys', nargs='*', help='Optional subset: '+', '.join(WALLS))
    parser.add_argument('--target', type=Path, default=ROOT/'public', help='Existing app public/ directory')
    parser.add_argument('--preview', type=Path, help='Save the isolated PNG to a new file outside public/')
    parser.add_argument('--apply', action='store_true', help='Publish selected views (default: dry run)')
    args = parser.parse_args()
    print(json.dumps(merge(args.export, args.target, args.apply, args.keys, args.preview), indent=2))
