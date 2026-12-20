"""Reproduce the two-tone covers in Sobôtka from GKÚ/NLC Ortofoto_hres.

Pass directory of local EPSG:3857 ortho-X-Z-side.jpg exports (12 px/m).
Origin X,Z and width in px are given below. Corners are NW, NE, SE, SW
on the upper rectangle only. No raw image data is distributed.
"""
import json
from pathlib import Path
import subprocess
import sys
script=Path(__file__).with_name('sobotkaCovers104_test.mjs')
models=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
from PIL import Image
import numpy as np
from shapely.geometry import Polygon
from shapely.ops import unary_union

fields={
 6275:(-2490,-759,576,[(259,125),(398,160),(344,347),(208,309)]),
 6277:(-2371,-666,864,[(266,451),(399,486),(354,660),(221,627)]),
 6430:(-2371,-666,864,[(356,116),(494,153),(444,338),(308,303)]),
 6373:(-2494,-730,720,[(138,383),(278,416),(227,590),(91,556)]),
 6417:(-2555,-741,768,[(334,117),(468,150),(422,326),(284,293)]),
 6418:(-2555,-741,768,[(246,450),(390,483),(335,668),(196,634)]),
 6451:(-2522,-703,624,[(183,319),(357,359),(326,496),(147,456)])
}
def linear(rgb):
    x=rgb/255
    return np.where(x < .04045, x/12.92, ((x+.055)/1.055)**2.4)
def tint(rgb):
    # Mean RGB of T_HF_Plaster_Stucco.jpg and dcdedf, sobotka_homes.tint.
    base=linear(np.array([241.05112743,237.64252567,230.12153339]))*linear(np.array([220,222,223]))
    x=255*(1.055*base**(1/2.4)-.055)
    target=np.clip(rgb+(rgb-rgb.mean())*.12,41,222)
    return np.rint(1000*np.clip(linear(.24*x+.76*target)/base,.22,10)).astype(int).tolist()

for m in models:
    i=m['id']
    union=unary_union([Polygon(p) for p,_ in m['faces']])
    assert union.symmetric_difference(Polygon(m['p'])).area<1e-5
    x,z,l,corners=fields[i]
    im=np.asarray(Image.open(Path(sys.argv[1])/f'ortho-{x}-{z}-{l}.jpg'))
    assert im.shape==(l,l,3)
    _,t,*tones=m['site']
    A,B,C,D=np.array(corners)
    depth,width=round(np.linalg.norm(D-A)),round(np.linalg.norm(B-A))
    yy,xx=np.mgrid[0:depth,0:width]
    u,v=xx[:,:,None]/width,yy[:,:,None]/depth
    idx=np.rint((1-v)*(u*B+(1-u)*A)+v*(u*C+(1-u)*D)).astype(int)
    rgb=im[idx[:,:,1],idx[:,:,0]].astype(float)
    y0=round(t*depth)
    samples=[rgb[8:y0-8,12:-12],rgb[y0+8:-8,12:-12]]
    if i==6373:
        samples.append(im[382:397,234:263])
    if i==6451:
        samples=[im[379:401,234:312],im[429:451,176:235]]
    observed=[np.median(s,axis=(0,1)) for s in samples]
    assert [tint(s) for s in observed]==tones
    # Look for the seam in four independent transects. On #6451 the
    # lighter section is confined to the western half of the south strip.
    bands=np.array_split(rgb[:,12:-12],4,axis=1)
    if i==6451:
        bands=bands[:2]
    offsets=[]
    for band in bands:
        p=np.median(band,axis=1)
        grad=np.max(abs(p[4:]-p[:-4]),axis=1)
        j=grad[y0-19:y0+17].argmax()+y0-17
        assert abs(j-y0)<=3 and grad[j-2]>=25
        offsets.append(int(j-y0))
    print(i,'seam offsets (px)',offsets,'sRGB medians',np.rint(observed).astype(int).tolist())
