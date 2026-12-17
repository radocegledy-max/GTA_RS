"""Estimate window rectangles on rectified survey walls, without modifying images.

Run from the repository with python3 scripts/opening_survey.py. Each rectangle
is [left, bottom, right, top] in the original wall's local bottom-up UV space.
These are visual observations, not surveyed masonry cutouts. Facade frames
containing a shutter can still be windows. Do not extrapolate into blank areas.
"""
from pathlib import Path
import math
import json

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/data/opening-survey.json'
STORES = {'commercial', 'retail', 'modern_office', 'historic'}


def walls():
    data = ROOT / 'public/data'
    scans = json.loads((data/'rs-scan-facades.json').read_text())
    models = {b['i']: b for b in json.loads((data/'rs-buildings-3d.json').read_text())}
    estimates = json.loads((data/'rs-height-estimates.json').read_text())
    eaves = json.loads((ROOT/'src/data/rs-photo-eaves.json').read_text())
    roofline = json.loads((ROOT/'src/data/eave-survey.json').read_text())
    n, last = scans['atlasSize'], None
    for key, (i, u0, v0, u1, v1) in sorted(scans['facades'].items(), key=lambda x:x[1][0]):
        index, edge = map(int, key.split('_'))
        b = models[index]
        # Independent segmented photographs on the custom building.
        if index == 2795 or b['c'] in ('garage', 'canopy', 'industrial', 'supermarket'):
            continue
        p = b['p']
        width = math.dist(p[edge], p[(edge+1) % len(p)])
        height = b['h']
        if width < 1.8 or height < 2.5 or b['f'][edge] & 1:
            continue
        if last != i:
            image = cv2.imread(str(ROOT/'public/textures/scan-atlases'/scans['atlases'][i]))
            if image is None or image.shape[:2] != (n, n):
                raise ValueError(f'Bad atlas {i}')
            last = i
        crop = image[int((1-v1)*n):int((1-v0)*n)+1, int(u0*n):int(u1*n)+1]
        height = eaves.get(str(index), estimates.get(str(index), {}).get('h', height))
        # The baked wall frame is older than the eave correction. Reject any
        # detected attic crossing the revised eave but keep the original UVs.
        limit = roofline.get(str(index), {}).get('h', height) / height
        yield key, width, height, b['c'], crop, min(1., limit)


def bounds(width, height, kind, image):
    # Work in metric coordinates, correcting non-square texels in some atlases.
    rows, cols = image.shape[:2]
    scale = min(cols/width, rows/height, 24)
    if scale < 7:
        return []
    w, h = round(width*scale), round(height*scale)
    mono = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    gray = cv2.resize(mono, (w,h), interpolation=cv2.INTER_AREA)
    gray = cv2.GaussianBlur(cv2.medianBlur(gray, 3), (3,3), .66)
    ref = cv2.boxFilter(gray, -1, (round(4.5*scale)|1, round(3.8*scale)|1))
    shadow = cv2.subtract(ref, gray)
    # Restrict the search to the body of the wall. Avoid doors and shopfronts.
    floor = 2.95 if kind in STORES else .58
    cap = .15 if kind != 'house' or height < 5 else .41
    pad = max(2, round(.18*scale))
    kernel = np.ones((round(.22*scale)|1, round(.28*scale)|1), np.uint8)
    candidates = []
    for threshold in (12, 24, 40, 62):
        mask = cv2.morphologyEx((shadow >= threshold).astype('uint8'), cv2.MORPH_CLOSE, kernel)
        _, _, stats, _ = cv2.connectedComponentsWithStats(mask)
        for x,y,a,b,area in stats[1:].tolist():
            if not (.62*scale<=a<=2.96*scale and .78*scale<=b<=2.57*scale
                    and .42<=a/b<=2.12 and area>=.73*a*b):
                continue
            r,t = x+a,y+b
            if (x<pad or y<max(pad,cap*scale) or r>w-pad or t>h-floor*scale):
                continue
            core = gray[y:t,x:r]
            avg = core.mean()
            if avg>163 or core.std()<6 or (shadow[y:t,x:r]>=threshold).mean()<.45:
                continue
            # Mean contrast around each of four borders plus the fraction of
            # the border with a consistent step. Blurry vertical streaks and
            # irregular vegetation rarely have four straight, supported edges.
            surround = (gray[y:t,x-pad:x],gray[y:t,r:r+pad],
                        gray[y-pad:y,x:r].T,gray[t:t+pad,x:r].T)
            inside = (core[:,:pad],core[:,-pad:],core[:pad].T,core[-pad:].T)
            contrast = [s.mean()-avg for s in surround]
            if min(contrast)<7 or sum(contrast)<80:
                continue
            support = [float((s.mean(axis=1)-z.mean(axis=1)>7).mean())
                       for s,z in zip(surround,inside)]
            quality = (area/(a*b)) * (min(contrast)+sum(contrast)/4) * sum(support) * math.sqrt(a/scale)
            if min(support)<.28 or sum(support)<2.33:
                continue
            # A single isolated shape must pass stronger tests than a member
            # of a consistent row. Keep evidence for both until deduplication.
            isolated = (min(contrast)>18 and sum(contrast)>125 and min(support)>.53 and
                        sum(support)>2.94 and area>.81*a*b and .48<a/b<1.98 and
                        a>=.79*scale and b>=.94*scale and core.std()>11)
            candidates.append((quality,x,y,r,t,isolated))
    chosen = []
    for q,x,y,r,t,single in sorted(candidates, reverse=True):
        if any(min(r,u)>max(x,l) and min(t,b)>max(y,a) for l,a,u,b,_ in chosen):
            continue
        chosen.append((x,y,r,t,single))
    windows = []
    for x,y,r,t,single in chosen:
        peers = sum(abs((u-l)/(r-x)-1)<.25 and abs((b-a)/(t-y)-1)<.23 and
                    (abs(b-t)<.20*scale or (abs(l-x)<.18*scale and abs(b-t)>2.1*scale))
                    for l,a,u,b,_ in chosen)
        if not single and (peers<2 or ((r-x)<.82*scale and peers<3)):
            continue
        windows.append((x,y,r,t))

    # A directly observed pane can also establish the outlines of its neighbours
    # in shadow. Match actual image patches, including the surrounding reveal.
    # Limit the search to aligned rows and columns. Never infer a missing pane
    # from spacing alone, and never propagate a second-generation match.
    for x,y,r,t in windows[:5]:
        a,b = r-x,t-y
        if a<.78*scale or b<.98*scale:
            continue
        d = min(x,y,w-r,h-t,round(.31*scale))
        patch = gray[y-d:t+d, x-d:r+d]
        matches = cv2.matchTemplate(gray, patch, cv2.TM_CCOEFF_NORMED)
        peaks = (matches>.74) & (matches>=cv2.dilate(matches,np.ones((7,7),np.uint8)))
        for j,i in zip(*np.where(peaks)):
            u,v = int(i)+d,int(j)+d
            if (v+b>h-floor*scale or v<max(pad,cap*scale) or
                    (abs(u-x)>.24*scale and abs(v-y)>.18*scale)):
                continue
            if any(min(u+a,r1)>max(u,l1) and min(v+b,t1)>max(v,y1)
                   for l1,y1,r1,t1 in windows):
                continue
            c = gray[v:v+b,u:u+a]
            if c.std()<6 or c.mean()>170:
                continue
            contrasts = [s.mean()-c.mean() for s in (
                gray[v:v+b,u-pad:u],gray[v:v+b,u+a:u+a+pad],
                gray[v-pad:v,u:u+a],gray[v+b:v+b+pad,u:u+a])]
            if min(contrasts)>8 and sum(contrasts)>79:
                windows.append((u,v,u+a,v+b))
    return sorted([round(x/w,5),round(1-t/h,5),round(r/w,5),round(1-y/h,5)]
                  for x,y,r,t in windows)


# Reviewed directly on the original wall images. The white shutters and dark
# painted panels on 2972 invert the usual opening contrast. Exclude the attic
# above the cornice. 1379_10 is an air conditioner, not a window.
REVIEWED = {
    '1379_10': [],
    '2175_7': [],
    '3939_1': [],
    '1149_0': [],
    '5032_5': [],
    '4756_5': [[.571, .50, .759, .803]],
    '4929_0': [[.165, .364, .223, .576], [.339, .364, .408, .576],
               [.532, .373, .590, .585]],
    '1565_8': [[.194, .315, .370, .619], [.725, .315, .890, .619]],
    '2972_1': [[.222, .236, .607, .469]],
    '2972_3': [[.462, .236, .785, .465]],
    '2972_4': [[.094, .231, .409, .467]],
    '2972_6': [[.222, .244, .493, .467]],
}


if __name__ == '__main__':
    cv2.setNumThreads(1)
    result = {}
    for k,w,h,c,img,limit in walls():
        rects = REVIEWED[k] if k in REVIEWED else bounds(w,h,c,img)
        rects = [box for box in rects if box[3] <= limit]
        if rects:
            result[k] = rects
    print('Buildings, walls, windows',len({k.split('_')[0] for k in result}),len(result),sum(map(len,result.values())))
    OUT.write_text(json.dumps(result,separators=(',',':'),sort_keys=True)+'\n')
