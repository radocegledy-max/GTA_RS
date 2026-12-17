"""Find repeated, well-defined window openings in registered façade images.

The output is a conservative estimate for decorative sills. Positions are
normalised to each wall's local UV frame, so a change of height retains alignment.
"""
import json
import math
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/data/rs-relief.json'


def facades():
    data = ROOT / 'public/data'
    scans = json.loads((data / 'rs-scan-facades.json').read_text())
    models = {b['i']: b for b in json.loads((data / 'rs-buildings-3d.json').read_text())}
    n = scans['atlasSize']
    last = None
    for key, (i, u0, v0, u1, v1) in sorted(scans['facades'].items(),key=lambda x:x[1][0]):
        index, edge = map(int, key.split('_'))
        b = models[index]
        # 2795 has its own independently registered and segmented photo walls.
        if index == 2795 or b['c'] in ('garage', 'canopy', 'industrial', 'supermarket'):
            continue
        p = b['p']
        width = math.dist(p[edge], p[(edge + 1) % len(p)])
        if width < 3 or b['h'] < 3:
            continue
        if i != last:
            img = cv2.imread(str(ROOT / 'public/textures/scan-atlases' / scans['atlases'][i]))
            if img is None or img.shape[:2] != (n,n):
                raise ValueError(f'Bad atlas {i}')
            last = i
        crop = img[int((1-v1)*n):int((1-v0)*n)+1, int(u0*n):int(u1*n)+1]
        yield key, width, b['h'], crop


def detect(width, height, image):
    h,w = image.shape[:2]
    dx,dy = w/width,h/height
    if min(dx,dy) < 7:
        return []
    mono = cv2.cvtColor(image,cv2.COLOR_BGR2GRAY)
    gray = cv2.GaussianBlur(cv2.medianBlur(mono,3),(3,3),0.75)
    ref = cv2.boxFilter(gray,-1,(round(3.8*dx)|1,round(3.3*dy)|1))
    # Local shadows alone are insufficient. Check geometry, contrast on all
    # sides and agreement with neighbouring openings before adding geometry.
    candidates=[]
    kernel = np.ones((round(.18*dy)|1,round(.23*dx)|1),np.uint8)
    pad_x,pad_y = max(2,round(.2*dx)),max(2,round(.2*dy))
    for threshold in (13,28,44):
        binary = (cv2.subtract(ref, gray) >= threshold).astype(np.uint8)
        mask = cv2.morphologyEx(binary,cv2.MORPH_CLOSE,kernel)
        count, _, stats, _ = cv2.connectedComponentsWithStats(mask)
        for x,y,a,b,area in stats[1:].tolist():
            if not (.73 <= a/dx <= 2.85 and .82 <= b/dy <= 2.45 and
                    .43 <= a/dx/(b/dy) <= 2.18 and area >= .77*a*b):
                continue
            r,t = x+a,y+b
            if x<pad_x or r+pad_x>w or y<pad_y or t>h-.5*dy:
                continue
            core = gray[y:t,x:r]
            lum = core.mean()
            if lum > 150:
                continue
            ring = [gray[y:t,x-pad_x:x], gray[y:t,r:r+pad_x],
                    gray[y-pad_y:y,x:r], gray[t:t+pad_y,x:r]]
            contrast = [s.mean()-lum for s in ring]
            if min(contrast)<12 or sum(contrast)<100:
                continue
            if (binary[y:t,x:r].mean() < .5 or np.std(core) < 6):
                continue
            quality = (area/(a*b)) * (min(contrast)+sum(contrast)/4) * math.sqrt(a/dx)
            candidates.append((quality,x,y,r,t))
    # Suppress duplicate detections at different exposure thresholds.
    chosen=[]
    for score,x,y,r,t in sorted(candidates,reverse=True):
        if any(min(r,u)>max(x,l) and min(t,b)>max(y,a) for _,l,a,u,b in chosen):
            continue
        chosen.append((score,x,y,r,t))
    result=[]
    for score,x,y,r,t in chosen:
        peers = sum(abs((u-l)/(r-x)-1)<.25 and abs((b-a)/(t-y)-1)<.24 and
                    (abs(b-t)<.18*dy or (abs(l-x)<.18*dx and abs(b-t)>2.1*dy))
                    for _,l,a,u,b in chosen)
        if peers < 2 or ((r-x) < dx and peers < 3):
            continue
        result.append([round(x/w,5),round(r/w,5),round(1-t/h,5)])
    return sorted(result)


if __name__ == '__main__':
    cv2.setNumThreads(1)
    records = {k: panels for k,w,h,img in facades() if (panels:=detect(w,h,img))}
    print('Buildings, walls, sills',len({k.split('_')[0] for k in records}),len(records),sum(map(len,records.values())))
    OUT.parent.mkdir(exist_ok=True,parents=True)
    OUT.write_text(json.dumps(records,separators=(',',':'))+'\n')
