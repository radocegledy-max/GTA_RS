"""Re-register only SRF1 samples identified in a separately calibrated capture.

Input is a set of original pre-merge voxel archives and independently fitted
terrain controls. No model tops, discrepancy flags or photo labels enter the
fit or the sample selection. Export signed centimetres, positive if the
capture is too high. Keep the immutable SRF1 and the original density.
"""
from pathlib import Path
import argparse
import gzip
import hashlib
import io
import json
import re
import struct
import zipfile

import numpy as np
from build_scan_surfels import film_grade_rgb, pack_voxel_key, tile_voxel_size
from scan_datum import decode, TILES, DATA, ROOT, read
from scan_control import sample


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def match(source, raw_xyz, colors, tx, tz):
    """Match the 3D source key AND the three stored RGB bytes after grading.

    Another scan may share a voxel. A mixed colour usually reveals this.
    Never use a nearest-neighbour or a building-dependent tolerance.
    """
    vs = tile_voxel_size(tx, tz)
    origin = (tx * 80., -100., tz * 80.)
    ijk = [np.floor((v-lo)/vs).astype(np.int64)
           for v, lo in zip(raw_xyz, origin)]
    exact = np.logical_and.reduce([
        np.abs(lo + (i+.5)*vs - v) < .0015
        for v, i, lo in zip(raw_xyz, ijk, origin)])
    keys = source['vk']
    if np.any(keys[1:] <= keys[:-1]):
        raise ValueError('Pass voxels must be sorted and unique')
    wanted = pack_voxel_key(*ijk)
    ix = np.searchsorted(keys, wanted)
    loc = np.flatnonzero(exact & (ix < len(keys)))
    loc = loc[wanted[loc] == keys[ix[loc]]]
    sel = ix[loc]
    count = source['cnt'][sel]
    rgb = film_grade_rgb(*(source[k][sel] / count for k in ('sr','sg','sb')))
    same = np.all(colors[:,loc] == rgb, axis=0)
    return loc[same], len(loc)


def details(raw, tile, bias):
    x,y,z,_ = decode(raw,tile,(0,0))
    n = tile['n']
    colors = np.frombuffer(raw, 'u1', 3*n, 36+6*n).reshape(3,n)
    return (x,y,z), colors, (x-bias[0],z-bias[1])


def make(source, output, numbers):
    bias = read(DATA/'rs-wall-alignment.json')['registration']['bias']
    table = {r['file']:r for r in read(TILES/'index.json')['tiles']}
    output.mkdir(parents=True, exist_ok=True)
    records, work, controls = {}, {}, {}
    for number in numbers:
        path = source/f'pass{number}.zip'
        grid = read(source/f'grid{number}.json')
        if not grid['report']['accepted']:
            raise ValueError(f'No independent control for pass {number}')
        controls[number] = dict(sha256=hashlib.file_digest(path.open('rb'),'sha256').hexdigest(),
                                grid=digest((source/f'grid{number}.json').read_bytes()),
                                n=0, xyz=0, rgb=0, corrected=0)
        if controls[number]["sha256"] != grid["sourceSha256"]:
            raise ValueError(f"Grid and pass {number} are not a pair")
        with zipfile.ZipFile(path) as archive:
            for name in archive.namelist():
                m = re.fullmatch(r't_(-?\d+)_(-?\d+)\.npz',name)
                if m is None:
                    continue
                fname = name[:-4]+'.srf.gz'
                if fname not in table:
                    continue
                tile = table[fname]
                raw = gzip.decompress((TILES/fname).read_bytes())
                xyz, colors, (x,z) = details(raw,tile,bias)
                with np.load(io.BytesIO(archive.read(name)), allow_pickle=False) as acc:
                    loc, n = match(acc,xyz,colors,*map(int,m.groups()))
                row = controls[number]
                row['n'] += tile['n']
                row['xyz'] += n
                row['rgb'] += len(loc)
                if not len(loc):
                    continue
                corrected = sample(grid,x[loc],z[loc],reference='game')
                valid = np.isfinite(corrected)
                if not valid.any():
                    continue
                delta = np.rint(corrected[valid]*100)
                if np.any(np.abs(delta)>1000):
                    raise ValueError('Unexpected elevation correction')
                idx = loc[valid]
                # Always treat multiple assignments as ambiguous, even if
                # they both suggest the same direction of correction.
                if fname not in work:
                    work[fname] = np.zeros(tile['n'], '<i2')
                arr = work[fname]
                arr[idx] = np.where(arr[idx]!=0, -32768, delta)
                row['corrected'] += len(idx)
        print(number,row,flush=True)
    for fname,arr in sorted(work.items()):
        arr[arr==-32768] = 0
        count = int(np.count_nonzero(arr))
        if not count:
            continue
        data = arr.tobytes()
        key = digest(data)
        (output/(key[:20]+'.bin.gz')).write_bytes(gzip.compress(data,compresslevel=6,mtime=0))
        records[fname] = dict(source=digest(gzip.decompress((TILES/fname).read_bytes())),
                              key=key,n=len(arr),changed=count,
                              minCm=int(arr.min()),maxCm=int(arr.max()))
    report = dict(version=1,passes=controls,tiles=records)
    (output/'index.json').write_text(json.dumps(report,indent=2,default=lambda value: value.item())+'\n')
    print(len(records),'tiles',sum(r['changed'] for r in records.values()),'samples')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('numbers',nargs='+',type=int)
    args = parser.parse_args()
    make(args.source,args.output,args.numbers)
