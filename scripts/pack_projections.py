"""Pack approved multi-camera projections above the base Drive export."""
from pathlib import Path
import cv2,json,sys
import numpy as np
from bake_lidar_facades import EXCLUDED_PANORAMAS, scanner_in_foreground
root=Path(__file__).resolve().parents[1]
src=Path(sys.argv[1])
meta=root/'public/data/rs-scan-facades.json'
a=json.loads(meta.read_text())
base=a.setdefault('beforeProjection',{})
for key,old in base.items():
    if old is None:a['facades'].pop(key,None)
    else:a['facades'][key]=old
a['atlases']=[n for n in a['atlases'] if not n.startswith('detail_')]
keys=json.loads((root/'scripts/selected_views.json').read_text())
if any(Path(n).name.lower() in EXCLUDED_PANORAMAS for names in keys.values() for n in names):
    raise ValueError('V zozname je vylúčená snímka operátora')
imgs=[]
for key in keys:
    img=cv2.imread(str(src/(key+'.png')))
    if img is None or scanner_in_foreground(img[:,:,::-1]):
        raise ValueError(f'Skontroluj projekciu {key} pred zaradením')
    h,w=img.shape[:2]
    # Reject fluorescent occlusions, not neutral grey glazing or foliage.
    b,g,r=cv2.split(img.astype('f'))
    hi=np.uint8((g>165)&(g-r>18)&(g>b*1.72)&(r>b*1.24))
    n,_,stats,_=cv2.connectedComponentsWithStats(hi)
    assert n==1 or stats[1:,4].max()<max(w*h*.003,150),key
    imgs.append((h,w,key,img))
size=2048
pad=6
def save():
    name='detail_%02d.jpg'%len(a['atlases'])
    assert cv2.imwrite(str(root/'public/textures/scan-atlases'/name),atlas,[cv2.IMWRITE_JPEG_QUALITY,96])
    a['atlases'].append(name)
x=y=row=0
atlas=np.full((size,size,3),150,np.uint8)
for h,w,key,img in sorted(imgs,reverse=True):
    assert max(h,w)+2*pad<=size
    if x+w+2*pad>size:
        x=0
        y+=row
        row=0
    if y+h+2*pad>size:
        save()
        x=y=row=0
        atlas.fill(150)
    atlas[y:y+h+2*pad,x:x+w+2*pad]=cv2.copyMakeBorder(img,pad,pad,pad,pad,cv2.BORDER_REPLICATE)
    u,v=x+pad,y+pad
    base.setdefault(key,a['facades'].get(key))
    a['facades'][key]=[len(a['atlases']),(u+.5)/size,1-(v+h-.5)/size,(u+w-.5)/size,1-(v+.5)/size]
    row=max(row,h+2*pad)
    x+=w+2*pad
save()
a['version']=2
a['surveyViews']=keys
meta.write_text(json.dumps(a,separators=(',',':')))
print(len(keys),len(a['facades']),len(a['atlases']))
