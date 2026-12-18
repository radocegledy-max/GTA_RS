"""Find repeated glazing and plain walls in school and workshop atlases.

Run from repository root with python3 scripts/civic_survey.py. Input is the
registered photographic and coloured LiDAR atlas, never rendered on a wall.
Output boxes are in local metres. Keep track of which source supports them.
"""
import cv2
import json
import math
import numpy as np
from opening_survey import ROOT, bounds

DATA = ROOT / 'public/data'
OUT = ROOT / 'src/data/civic-survey.json'


def read(path):
    return json.loads(path.read_text())


def measure():
    scans = read(DATA / 'rs-scan-facades.json')
    models = {b['i']: b for b in read(DATA / 'rs-buildings-3d.json')}
    usage = read(DATA / 'rs-bu.json')
    estimates = read(DATA / 'rs-height-estimates.json')
    eaves = read(ROOT / 'src/data/rs-photo-eaves.json')
    photos = set(scans['photoKeys'])
    n, last = scans['atlasSize'], None
    result = {}
    schools = set(read(ROOT / 'src/data/school-wings.json'))
    for key, (i,u0,v0,u1,v1) in sorted(scans['facades'].items(), key=lambda x:x[1][0]):
        index, edge = key.split('_')
        b, e = models[int(index)], int(edge)
        use = usage.get(index, {}).get('use')
        if not (index in schools or b['c'] in ('industrial','hall')
                or use in ('industrial','publicServices','agriculture')):
            continue
        p = b['p']
        width = math.dist(p[e], p[(e+1)%len(p)])
        height = eaves.get(index, estimates.get(index, {}).get('h', b['h']))
        if width < 1.8 or height < 2.5 or b['f'][e] & 1:
            continue
        if last != i:
            image = cv2.imread(str(ROOT/'public/textures/scan-atlases'/scans['atlases'][i]))
            if image is None or image.shape[:2] != (n,n):
                raise ValueError(f'Bad atlas {i}')
            last = i
        crop = image[int((1-v1)*n):int((1-v0)*n)+1, int(u0*n):int(u1*n)+1]
        gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
        h, w = gray.shape
        # A flat photograph without local relief need not be perforated.
        # Avoid treating holes filled in the LiDAR mosaic as solid walls.
        body = gray[h//10:8*h//10, w//16:15*w//16]
        plain = (key in photos and min(h,w) > 48 and body.std() < 12 and
                 np.percentile(body,95)-np.percentile(body,5)<37)
        boxes = []
        if not plain:
            for a,l,c,t in bounds(width,height,'house',crop):
                boxes.append([round(x,2) for x in (a*width,l*height,c*width,t*height)])
        if plain or boxes:
            result[key] = dict(source='photo' if key in photos else 'scan', boxes=boxes)
    return result


if __name__ == '__main__':
    cv2.setNumThreads(1)
    result = measure()
    print(len(result),'walls,',sum(len(v['boxes']) for v in result.values()),'openings')
    OUT.write_text(json.dumps(result,sort_keys=True,separators=(',',':'))+'\n')
