#!/usr/bin/env python3
"""Add previously absent Sobôtka SRF1 tiles, never replace city scans.

Pass the directory containing sha256.json and GTA_RS.zip.0001, ... from one
Colab export. The default checks everything that would be added, without
writing. --apply stages tiles and publishes the index last. Run on a local
POSIX filesystem supporting hard links and with no other scan compiler running.

The old 19.7M-point overview is deliberately preserved. scanSurfels.js skips
overviews above 1M points and streams detailed tiles. The western export alone
cannot replace the overview. totalBytes includes it once, totalSurfels excludes it.
"""
import argparse
from bisect import bisect_right
from contextlib import ExitStack
import fcntl
import gzip
import hashlib
import io
import json
import math
import os
from pathlib import Path
import shutil
import struct
import tempfile
from zipfile import ZipFile

import numpy as np

TARGET = Path(__file__).resolve().parents[1] / 'public/scan-tiles'
PREFIX = 'public/scan-tiles/'
BOUNDS = [-3276, -2016, 2016, 2205]
HEADER = struct.Struct('<4sI7f')


def require(ok, message):
    if not ok:
        raise ValueError(message)


def unique_pairs(items):
    result = dict(items)
    require(len(items) == len(result), 'Duplicate JSON key')
    return result


class Parts(io.RawIOBase):
    """Seek in the verified split ZIP without storing another copy on disk."""
    def __init__(self, folder, stack):
        sums = json.loads((folder / 'sha256.json').read_bytes(), object_pairs_hook=unique_pairs)
        names = [f'GTA_RS.zip.{i+1:04d}' for i in range(len(sums))]
        require(names and isinstance(sums, dict) and set(names) == set(sums)
                and set(names) == {p.name for p in folder.glob('GTA_RS.zip.*')},
                'Expected a complete, consecutively numbered export matching sha256.json')
        self.files, self.ends, self.pos = [], [], 0
        for name in names:
            path = folder / name
            require(path.is_file() and not path.is_symlink() and 0 < path.stat().st_size <= 24 << 20,
                    f'Invalid part: {name}')
            f = stack.enter_context(path.open('rb'))
            require(hashlib.sha256(f.read()).hexdigest() == sums[name], f'SHA-256 mismatch: {name}')
            self.files.append(f)
            self.ends.append((self.ends[-1] if self.ends else 0) + f.tell())

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, offset, whence=0):
        pos = (0, self.pos, self.ends[-1])[whence] + offset
        if pos < 0:
            raise OSError('Negative seek')
        self.pos = pos
        return pos

    def readinto(self, buf):
        i = bisect_right(self.ends, self.pos)
        if i >= len(self.files):
            return 0
        f = self.files[i]
        f.seek(self.pos - (self.ends[i-1] if i else 0))
        n = f.readinto(buf)
        require(n, 'Truncated ZIP part')
        self.pos += n
        return n


def validate_index(index, size_of):
    require((index['version'], index['tileSize'], index['covCell']) == (1, 80, 10),
            'Incompatible scan grid')
    ov = index['overview']
    require(ov['file'] == 'overview.srf.gz' and ov['vs'] == .70
            and ov['bytes'] == size_of(ov['file']), 'Invalid overview metadata')
    tiles = {}
    for tile in index['tiles']:
        gx, gz = key = tile['gx'], tile['gz']
        require(type(gx) is int and type(gz) is int and -41 <= gx <= 25 and -26 <= gz <= 27,
                f'Invalid grid coordinate: {key}')
        name = f't_{gx}_{gz}'
        require(key not in tiles and tile['id'] == name and tile['file'] == name + '.srf.gz',
                f'Duplicate tile or noncanonical name: {name}')
        require(tile['cx'] == gx*80+40 and tile['cz'] == gz*80+40 and
                type(tile['n']) is int and 300 <= tile['n'] <= 260_000 and
                type(tile['bytes']) is int and 0 < tile['bytes'] <= 3_000_000 and
                tile['bytes'] == size_of(tile['file']), f'Invalid metadata: {name}')
        tiles[key] = tile
    require(index['totalSurfels'] == sum(t['n'] for t in tiles.values()) and
            index['totalBytes'] == ov['bytes'] + sum(t['bytes'] for t in tiles.values()),
            'Wrong index totals')
    cells = set()
    for x, z in index['cov']:
        require(type(x) is int and type(z) is int and (x, z) not in cells and
                (x//8, z//8) in tiles, f'Duplicate or orphan coverage cell: {x}, {z}')
        cells.add((x, z))
    return tiles, cells


def check_srf(tile, data, cells):
    name = tile['file']
    expected = HEADER.size + tile['n'] * 10
    with gzip.GzipFile(fileobj=io.BytesIO(data)) as gz:
        raw = gz.read(expected+1)  # Bound expansion and force gzip CRC validation.
    require(len(raw) == expected, f'Wrong SRF1 length: {name}')
    magic, n, x, y, z, sx, sy, sz, vs = HEADER.unpack_from(raw)
    require(magic == b'SRF1' and n == tile['n'] and tile['vs'] == .22 and
            abs(vs-.22) < 1e-6 and all(math.isfinite(v) and v > 0 for v in (sx, sy, sz))
            and abs(tile['minY'] - y) < .0051 and abs(tile['maxY'] - (y+sy)) < .0061,
            f'Invalid SRF1 header: {name}')
    # Recover voxel centres before checking 10m boundaries (SRF1 is quantised).
    # Retain the export's elevated mask: the DEM may have changed since Colab.
    coords = []
    axes = [(x, sx, tile['gx']*80), (y, sy, -100.), (z, sz, tile['gz']*80)]
    for axis, (lo, span, base) in enumerate(axes):
        deltas = np.frombuffer(raw, '<u2', n, HEADER.size + axis*2*n)
        q = np.cumsum(deltas, dtype=np.uint16)
        require(q.min() == 0 and q.max() == (0 if span < .002 else 65535),
                f'Inconsistent SRF1 bounds: {name}')
        local = lo - base + q * (span / 65535.)
        centres = (np.rint(local / .22 - .5) + .5) * .22
        require(np.all(np.abs(local-centres) < .002), f'Off-grid SRF1 coordinates: {name}')
        if axis != 1:
            require(centres.min() >= 0 and centres.max() < 80, f'Outside tile: {name}')
            coords.append((centres // 10).astype(np.int32))
    counts = np.bincount(coords[0]*8 + coords[1], minlength=64)
    for i, count in enumerate(counts):
        cell = tile['gx']*8+i//8, tile['gz']*8+i%8
        require(count >= 25 or cell not in cells, f'Unsupported coverage cell: {cell}')


def publish(target, stage, additions, old_bytes, merged):
    staged = stage / 'index.json'
    staged.write_text(json.dumps(merged, separators=(',', ':'), allow_nan=False))
    index = target / 'index.json'
    linked = []
    try:
        for tile in additions.values():
            path = target / tile['file']
            os.link(stage / path.name, path)  # Atomic, never clobber an existing file.
            linked.append(path)
        require(index.read_bytes() == old_bytes, 'City index changed during merge')
        os.replace(staged, index)
    except BaseException:
        if staged.exists():
            for path in linked:
                if path.exists() and path.samefile(stage / path.name):
                    path.unlink()
        raise


def merge(folder, target=TARGET, apply=False):
    with ExitStack() as stack:
        fd = os.open(target, os.O_RDONLY | os.O_DIRECTORY)
        stack.callback(os.close, fd)
        fcntl.flock(fd, fcntl.LOCK_EX if apply else fcntl.LOCK_SH)

        def disk_size(name):
            path = target / name
            require(path.is_file() and not path.is_symlink(), f'Missing or linked: {name}')
            return path.stat().st_size

        disk_size('index.json')
        old_bytes = (target / 'index.json').read_bytes()
        city = json.loads(old_bytes, object_pairs_hook=unique_pairs)
        old, coverage = validate_index(city, disk_size)
        stream = stack.enter_context(io.BufferedReader(Parts(folder, stack)))
        archive = stack.enter_context(ZipFile(stream))
        require(len(archive.namelist()) == len(set(archive.namelist())), 'Duplicate ZIP member')

        def zip_size(name):
            return archive.getinfo(PREFIX + name).file_size

        require(zip_size('index.json') < 8 << 20, 'Oversized index')
        source = json.loads(archive.read(PREFIX+'index.json'), object_pairs_hook=unique_pairs)
        require(source.get('scanBounds') == BOUNDS, 'Unexpected Colab scan bounds')
        incoming, cells = validate_index(source, zip_size)
        additions = {k: t for k, t in incoming.items() if k[0] <= -26 and k not in old}
        extra = {(x, z) for x, z in cells if (x//8, z//8) in additions}
        new_bytes = sum(t['bytes'] for t in additions.values())
        new_points = sum(t['n'] for t in additions.values())
        if apply and additions:
            require(shutil.disk_usage(target).free > new_bytes + len(old_bytes) + (8 << 20),
                    'Not enough free space to stage west tiles')
            stage = Path(stack.enter_context(tempfile.TemporaryDirectory(dir=target)))
        for tile in additions.values():
            name = tile['file']
            require(not os.path.lexists(target / name), f'Unindexed tile already on disk: {name}')
            data = archive.read(PREFIX + name)
            check_srf(tile, data, extra)
            if apply:
                (stage / name).write_bytes(data)
        merged = dict(city, tiles=city['tiles'] + list(additions.values()),
                      cov=sorted(coverage | extra), totalSurfels=city['totalSurfels']+new_points,
                      totalBytes=city['totalBytes']+new_bytes)
        if apply and additions:
            publish(target, stage, additions, old_bytes, merged)
        return dict(applied=bool(apply and additions), addedTiles=len(additions),
                    addedSurfels=new_points, addedBytes=new_bytes, addedCells=len(extra),
                    skippedTiles=len(incoming)-len(additions), totalTiles=len(merged['tiles']),
                    totalSurfels=merged['totalSurfels'], totalBytes=merged['totalBytes'],
                    overview='unchanged')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('export', type=Path, help='Directory containing sha256.json and ZIP parts')
    parser.add_argument('--target', type=Path, default=TARGET, help='Existing scan-tiles directory')
    parser.add_argument('--apply', action='store_true', help='Write changes (default is dry run)')
    args = parser.parse_args()
    print(json.dumps(merge(args.export, args.target, args.apply), indent=2))
