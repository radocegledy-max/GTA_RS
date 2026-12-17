"""Rebuild from Colab intermediate archives, supplementing LiDAR with posed panoramas."""
import hashlib
import io
import json
from pathlib import Path
from zipfile import ZipFile
from collections import defaultdict

import cv2
import numpy as np
from photo_wall import camera
import bake_lidar_facades as walls


def views(names, read):
    files = {str(Path(n).parent.parent / Path(n).name).lower(): n for n in names
             if Path(n).parent.name.lower() in ('pano', 'panoramicimage') and n.lower().endswith('.jpg')}
    for n in sorted(names):
        if Path(n).name.lower() != 'panoramicposes.csv':
            continue
        for line in read(n).decode('utf-8-sig').splitlines():
            row = line.replace(',', ' ').split()
            if len(row) < 9 or line.startswith('#'):
                continue
            photo = files.get(str(Path(n).parent / Path(row[1]).name).lower())
            if photo and Path(photo).name.lower() not in walls.EXCLUDED_PANORAMAS and row[2].startswith('-3'):
                yield photo, *camera(row)


def select_views(frames, candidates):
    if not frames:
        return
    positions = np.array([f[1] for f in frames])
    for key, w in candidates.items():
        delta = positions[:, [0, 2]] - [w['x0'], w['z0']]
        along = delta @ [w['tx'], w['tz']]
        distance = delta @ [w['nx'], w['nz']]
        off = np.abs(along - .5*w['seg'])
        ok = (distance > 4) & (distance < 45) & (off + w['seg']*.5 < 1.15*distance)
        score = distance + 1.7*off
        valid = np.flatnonzero(ok)
        for i in valid[np.argsort(score[valid])[:2]]:
            yield key, frames[i]


def match(w, center, rotation, image, acc):
    # Reject occluded or misregistered views against the LiDAR colour raster.
    with np.load(acc / ('w_' + w['key'] + '.npz')) as d:
        h, width = int(d['ph']), int(d['pw'])
        valid = d['cnt'].reshape(h, width) > 0
        if valid.mean() < .5:
            return
        ref = np.stack([d[k] / np.maximum(d['cnt'], 1) for k in ('sr','sg','sb')], -1).reshape(h,width,3)
    u, v = np.meshgrid(np.linspace(0,w['seg'],width), np.linspace(w['h'],0,h))
    x, z = w['x0'] + u*w['tx'] - center[0], w['z0'] + u*w['tz'] - center[2]
    best = .45
    result = None
    inv = np.linalg.inv(rotation).T
    for depth in (0, -.6, .6):
        for height in (1.6, 2.0, 2.4):
            vec = np.stack([x+w['nx']*depth, v-height, z+w['nz']*depth], -1)
            a,b,c = (vec @ inv).transpose(2,0,1)
            i = (.5+np.arctan2(a,c)/(2*np.pi))*image.shape[1]
            j = (.5+np.arctan2(b,np.hypot(a,c))/np.pi)*image.shape[0]
            photo = cv2.remap(image,i.astype('f'),j.astype('f'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)
            first, second = ref[valid].mean(1), photo[valid].mean(1)
            if min(first.std(), second.std()) < 10:
                continue
            score = np.corrcoef(first,second)[0,1]
            if score > best and not walls.scanner_in_foreground(photo):
                best = score
                # Preserve depth-supported pixels where cars or pedestrians differ.
                good = (valid & (np.abs(ref-photo).mean(2)<48)).astype('f')
                alpha = cv2.GaussianBlur(good,(5,5),1)[:,:,None]
                base, _ = walls.restore_and_grade_wall(*(ref[:,:,k].flatten() * valid.flatten()
                    for k in range(3)), valid.flatten().astype(int), width, h)
                result = best, np.clip(photo*alpha+base*(1-alpha),0,255).astype('uint8')
    return result


def supplement(source, acc, log, cache):
    cache.mkdir(parents=True, exist_ok=True)
    candidates = {w['key']: w for w in walls.load_walls()
                  if (acc / ('w_'+w['key']+'.npz')).exists()}
    scores = {}

    def process(names, read, version):
        selected = defaultdict(list)
        for key, (photo, center, rotation) in select_views(list(views(names, read)), candidates):
            selected[photo].append((key, center, rotation))
        photos = sorted(selected)
        print('Vybrané panorámy', len(photos), flush=True)
        for start in range(0, len(photos), 40):
            group = photos[start:start+40]
            token = hashlib.sha256(repr(('screen-vest-1', version, group)).encode()).hexdigest()[:24]
            path = cache / (token + '.npz')
            if not path.exists():
                best, images, issues = {}, {}, []
                for photo in group:
                    try:
                        img = cv2.imdecode(np.frombuffer(read(photo), np.uint8), cv2.IMREAD_REDUCED_COLOR_2)
                        img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
                        for key, center, rotation in selected[photo]:
                            result = match(candidates[key], center, rotation, img, acc)
                            if result and result[0] > best.get(key, 0):
                                best[key], images[key] = result
                    except OSError:
                        raise
                    except (cv2.error, ValueError) as exc:
                        issues.append(f'{photo}: {exc}')
                buf = io.BytesIO()
                np.savez_compressed(buf, info=json.dumps([best, issues]), **images)
                tmp = path.with_suffix('.partial')
                tmp.write_bytes(buf.getvalue())
                tmp.replace(path)
            with np.load(io.BytesIO(path.read_bytes()), allow_pickle=False) as data:
                best, issues = json.loads(data['info'].item())
                log.extend(issues)
                for key, score in best.items():
                    if score > scores.get(key, 0):
                        scores[key] = score
                        np.save(acc / ('photo_'+key+'.npy'), data[key])
            print(f'{min(start+40,len(photos))}/{len(photos)} · fasády {len(scores)}', flush=True)

    def fail(err):
        raise err

    import os
    for p in sorted(source.iterdir()):
        print('Fotografie', p.name, flush=True)
        stat = p.stat()
        if p.is_dir():
            names = [str((Path(root)/n).relative_to(p)) for root, _, files in os.walk(p, onerror=fail)
                     for n in files if n.lower().endswith(('.csv','.jpg'))]
            process(names, lambda n: (p/n).read_bytes(), (p.name, stat.st_mtime_ns))
        elif p.suffix.lower() == '.zip':
            with ZipFile(p) as z:
                process(z.namelist(), z.read, (p.name, stat.st_size, stat.st_mtime_ns))
    print('Fasády s panorámou', len(scores), flush=True)
    return scores
