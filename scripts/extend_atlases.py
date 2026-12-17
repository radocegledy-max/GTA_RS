"""Append accepted survey results to the existing 2026 base atlas collection.
Usage: python scripts/extend_atlases.py laserV31 photosV31 driveV31
Inputs include selection.json plus the approved KEY.png files for each layer.
The fixed basemap, including the two corrected 2802 walls, is never resampled.
"""
import json,sys,math
from pathlib import Path
import cv2 as cv
import numpy as np
from bake_lidar_facades import EXCLUDED_PANORAMAS,scanner_in_foreground

public=Path(__file__).resolve().parents[1]/'public'
path=public/'data/rs-scan-facades.json'
meta=json.loads(path.read_text())
layers=meta['atlases']
facades=meta['facades']
frames=meta['surveyViews']
original=set(meta['photoKeys'])
# Rebuild only this extension if the script was run previously.
prev=meta.pop('extensions',None)
if prev:
    del layers[prev['start']:]
    for key,old in prev['replaced'].items():
        if old is None:facades.pop(key,None)
        else:facades[key]=old
    for key in prev['photos']:
        frames.pop(key,None)
        original.discard(key)
start=len(layers)
selected={}
newframes={}
for batch,name in enumerate(sys.argv[1:]):
    p=Path(name)
    entries=json.loads((p/'selection.json').read_text())
    for key in entries:
        if key in original or key in ('2802_9','2802_11'):raise ValueError(key)
        if batch==0 and key in facades:raise ValueError(key)
        if batch:
            if key in newframes or not entries[key] or set(entries[key])&EXCLUDED_PANORAMAS:raise ValueError(key)
            newframes[key]=entries[key]
        selected[key]=p/(key+'.png')
replaced={k:facades.get(k) for k in selected}
n=meta['atlasSize']
pad=5
imgs=[]
cv.setNumThreads(1)
for k,f in selected.items():
    img=cv.imread(str(f))
    if img is None or scanner_in_foreground(img[:,:,::-1]):raise ValueError(k)
    h,w=img.shape[:2]
    # Keep exceptionally broad façades readable while bounding texture memory.
    factor=min(1.,math.sqrt(420000/(h*w)),(n-2*pad)/max(w,h))
    if factor<1:
        img=cv.resize(img,(round(w*factor),round(h*factor)),interpolation=cv.INTER_AREA)
        h,w=img.shape[:2]
    imgs.append((h,w,k,img))
# First-fit decreasing height shelves with edge padding for linear filtering.
pages=[]
for h,w,k,img in sorted(imgs,reverse=True):
    size=w+2*pad
    hn=h+2*pad
    choice=None
    for page in pages:
        for shelf in page['shelves']:
            if shelf['height']>=hn and shelf['x']+size<=n:
                choice=(page,shelf);break
        if choice:break
    if not choice:
        page=next((x for x in pages if x['top']+hn<=n),None)
        if page is None:
            page=dict(buf=np.full((n,n,3),146,'uint8'),idx=start+len(pages),top=0,shelves=[])
            pages.append(page)
        shelf=dict(x=0,y=page['top'],height=hn)
        page['shelves'].append(shelf)
        page['top']+=hn
    else:page,shelf=choice
    x,y=shelf['x'],shelf['y']
    page['buf'][y:y+hn,x:x+size]=cv.copyMakeBorder(img,pad,pad,pad,pad,cv.BORDER_REPLICATE)
    u,v=x+pad,y+pad
    facades[k]=[page['idx'],(u+.5)/n,1-(v+h-.5)/n,(u+w-.5)/n,1-(v+.5)/n]
    shelf['x']+=size
for p in pages:
    name='survey_%02d.jpg'%p['idx']
    assert cv.imwrite(str(public/'textures/scan-atlases'/name),p['buf'],[cv.IMWRITE_JPEG_QUALITY,94])
    layers.append(name)
meta['version']=3
meta['extensions']=dict(start=start,photos=sorted(newframes),replaced=replaced)
frames.update(newframes)
meta['photoKeys']=sorted(original|set(newframes))
path.write_text(json.dumps(meta,separators=(',',':')))
print('added atlas pages',len(pages),'extra photos',len(newframes),'laser only',len(selected)-len(newframes))
for d in [facades,meta['photoKeys']]:print('walls',len(d),'buildings',len({k.split('_')[0] for k in d}))
