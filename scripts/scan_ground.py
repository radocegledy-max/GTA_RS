"""Reconstruct local ground colour and confidence from near-ground SRF1 returns."""
import gzip,json,struct
from pathlib import Path
import cv2
import numpy as np
from build_scan_surfels import dem_height_vec

root = Path(__file__).resolve().parents[1] / 'public'
tiles = root/'scan-tiles'
cv2.setNumThreads(1)
size = 4096
img = np.zeros((size,size,4),np.uint8)
for tile in json.loads((tiles/'index.json').read_text())['tiles']:
    buf = gzip.decompress((tiles/tile['file']).read_bytes())
    magic, n, *box = struct.unpack_from('<4sI7f',buf)
    assert magic == b'SRF1' and n == tile['n']
    deltas = np.frombuffer(buf,'<u2',3*n,36).reshape(3,n)
    x,y,z = [lo+np.cumsum(d,dtype=np.uint16).astype('f')*(span/65535)
             for d,lo,span in zip(deltas,box[:3],box[3:6])]
    colour = np.frombuffer(buf,'u1',3*n,36+6*n).reshape(3,n)
    delta = y-dem_height_vec(x,z)
    # Estimate a local ground level within each 2 m cell. The coarse 31.5 m
    # terrain alone misses sloped streets and accumulates wheels/facades.
    keep = (delta>-.85)&(delta<1.05)
    if not keep.any(): continue
    ix = np.floor(x[keep]+2048).astype(int)
    iz = np.floor(z[keep]+2048).astype(int)
    valid = (ix>=0)&(ix<size)&(iz>=0)&(iz<size)
    ix,iz,delta = ix[valid],iz[valid],delta[keep][valid]
    _,groups = np.unique((iz//2)*size+(ix//2),return_inverse=True)
    order = np.lexsort((delta,groups))
    counts = np.bincount(groups)
    ground = delta[order[np.cumsum(counts)-counts+(counts*.18).astype(int)]]
    near = np.abs(delta-ground[groups]) < .16
    ids,inv,counts = np.unique((iz*size+ix)[near],return_inverse=True,return_counts=True)
    target = img.reshape(-1,4)
    for i,channel in enumerate(colour[::-1]):
        target[ids,i] = np.bincount(inv,weights=channel[keep][valid][near])/counts
    target[ids,3] = np.clip(counts*21,0,255)
# Feather survey boundaries using normalised convolution, without black fringes.
confidence = img[:,:,3].astype('f')/255
blur = cv2.GaussianBlur(confidence,(5,5),.85)
for i in range(3):
    channel = img[:,:,i]
    smooth = cv2.GaussianBlur(channel*confidence,(5,5),.85)/np.maximum(blur,.0001)
    channel[:] = np.clip(smooth+(channel-smooth)*confidence*.7,0,255)
img[:,:,3] = blur*255
print('observed m²',np.count_nonzero(confidence),'high confidence',np.count_nonzero(blur>.5))
assert cv2.imwrite(str(root/'textures/rs-ground.webp'),img,[cv2.IMWRITE_WEBP_QUALITY,90])

# Forecourt of RS_2795, projected along the facade at 0.5106 rad.
# Reference survey coordinates at 7 px/m, origin (-75,-75) from (46,304.3).
# Reconstruct the visible bay patterns at ~7 cm/px from the painted dividers
# in the scan, excluding parked vehicle silhouettes from the ground texture.
h,w=1050,2100
v,u=np.mgrid[:h,:w].astype('f')/14-75
c,s=np.cos(.5106),np.sin(.5106)
x=(46+c*u-s*v+2047.5).astype('f')
z=(304.3+s*u+c*v+2047.5).astype('f')
sample=cv2.remap(img,x,z,cv2.INTER_LINEAR)
p=np.zeros((h,w,4),np.uint8)
def fill(points,bgra):
    cv2.fillPoly(p,[np.round(np.array(points)*2).astype('i')],bgra)
def line(a,b,width=2):
    cv2.line(p,tuple(np.round(np.array(a)*2).astype('i')),
        tuple(np.round(np.array(b)*2).astype('i')),(218,224,225,255),width,cv2.LINE_AA)
fill([(178,88),(693,87),(685,454),(154,450),(178,415)],(133,140,146,255))
fill([(182,91),(604,91),(606,441),(184,441)],(151,166,178,255))
fill([(181,221),(620,217),(620,245),(181,249)],(140,148,156,255))
fill([(177,340),(620,335),(620,362),(177,368)],(140,148,156,255))
for start,end,top,bottom in [(237,595,141,209),(237,595,259,328),(190,595,377,447)]:
    # Rows separated by the 6–7 m through lanes.
    for px in np.linspace(start,end,round((end-start)/17)+1):
        skew=(px-237)*-.009
        for y in (top,bottom):
            line((px,y+skew),(px,y+skew+(30 if y==top else -30)))
    for i in range(5):
        line((end+3,top+7+i*10),(end+17,top+21+i*10))
    for px in range(start,581,36):
        line((px,top-12),(px+12,top-12))
for py in range(344,434,8):
    line((656,py),(681,py),6)
for py in range(150,442,34):
    line((637,py),(637,py+13))
# Retain a little local value variation without projecting dark car shadows.
value = np.clip((sample[:,:,1].astype('f')-163)*.28,-7,8)
p[:,:,:3]=np.clip(p[:,:,:3]+value[:,:,None],0,255)
assert cv2.imwrite(str(root/'textures/rs-ground-2795.webp'),p,[cv2.IMWRITE_WEBP_QUALITY,96])
