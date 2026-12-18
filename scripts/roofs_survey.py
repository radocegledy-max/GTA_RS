"""Estimate roof colour only, from the aerial survey and SRF1 returns.

python3 scripts/roofs_ortho.py ../scratch
python3 scripts/roofs_survey.py ../scratch/rs-zbgis.png
Orthophoto credits: GKÚ Bratislava, NLC. Only the derived roof colours are
bundled. Omit the argument for the lower-resolution local reference.

Run after city import. A footprint-to-image edge correlation estimates the
map span and translation. No walls, parapets or roof pitches are inferred.
"""
from pathlib import Path
import gzip,json,struct,sys
from collections import Counter
import cv2 as cv
import numpy as np

cv.setNumThreads(1)
root=Path(__file__).resolve().parents[1]
public=root/'public'
models=json.loads((public/'data/rs-buildings-3d.json').read_text())
image=cv.imread(str(public/'textures/RS_Orthophoto_2048.jpg'))[:,:,::-1]
size=len(image)
reference=None
tiles=public/'scan-tiles'

def coords(row):
    return [np.asarray(p) for p in (row['p'], *row.get('ho',[]))]

def lidar():
    # Keep one sample per square metre, requiring several returns per cell.
    # An inward buffer excludes the vertical facade and roof trim.
    side=4096
    ids=np.zeros((side,side),np.uint16)
    tops=np.zeros(65536,'f')
    for b in models:
        key=b['i']+1
        cv.fillPoly(ids,[np.int32(np.rint((p+2047.5)*16)) for p in coords(b)],key,shift=4)
        tops[key]=b.get('yg',b['y0'])+b['h']+.14
    kernel=np.ones((5,5),np.uint8)
    ids[cv.erode(ids,kernel)!=cv.dilate(ids,kernel)]=0
    data=[]
    for tile in json.loads((tiles/'index.json').read_text())['tiles']:
        buf=gzip.decompress((tiles/tile['file']).read_bytes())
        _,n,*box=struct.unpack_from('<4sI7f',buf)
        deltas=np.frombuffer(buf,'<u2',3*n,36).reshape(3,n)
        x,y,z=[lo+np.cumsum(d,dtype=np.uint16).astype('f')*(span/65535)
               for d,lo,span in zip(deltas,box[:3],box[3:6])]
        ix,iz=np.floor(x+2048).astype(int),np.floor(z+2048).astype(int)
        idx=ids[iz.clip(0,side-1),ix.clip(0,side-1)]
        keep=(idx!=0)&(y>tops[idx]-.65)&(y<tops[idx]+3.6)&(ix>=0)&(ix<side)&(iz>=0)&(iz<side)
        if not keep.any():continue
        color=np.frombuffer(buf,'u1',3*n,36+6*n).reshape(3,n)
        data.append(np.c_[idx[keep],iz[keep]*side+ix[keep],color[:,keep].T])
    if not data:return {}
    obs=np.concatenate(data)
    _,first,inv,cnt=np.unique(obs[:,1],return_index=True,return_inverse=True,return_counts=True)
    colors=np.stack([np.bincount(inv,weights=c)/cnt for c in obs[:,2:].T],1)
    ids=obs[first,0]-1
    return {i: colors[(ids==i)&(cnt>=4)] for i in np.unique(ids)}

def alignment():
    # Optimise using edge overlap rather than assuming the DEM's 4032 m bounds.
    edge=cv.GaussianBlur(cv.Canny(image,40,90).astype('f'),(5,5),.9)
    base=np.zeros((size,size),np.uint8)
    for b in models:
        cv.fillPoly(base,[np.int32(np.rint((p*(size/4000)+(size-1)/2)*16)) for p in coords(b)],255,shift=4)
    best=(-1,None,None)
    for span in range(3960,4041,4):
        scale=4000/span
        warped=cv.warpAffine(base,cv.getRotationMatrix2D(((size-1)/2,)*2,0,scale),(size,size))
        mask=cv.Canny(warped,40,90)[16:-16,16:-16].astype('f')
        score=cv.matchTemplate(edge,mask,cv.TM_CCOEFF_NORMED)
        _,val,_,loc=cv.minMaxLoc(score)
        if val>best[0]:best=(val,span,np.array(loc)-16)
    print('registration score, span (m), offset (px):',best)
    assert best[0]>.1, 'Check orthophoto registration'
    return size/best[1],(size-1)/2+best[2]

def core(row,scale,origin,new=False):
    src=reference if new else image
    polygons=[p*scale+origin for p in coords(row)]
    low=np.floor(polygons[0].min(0)).astype(int)-2
    high=np.ceil(polygons[0].max(0)).astype(int)+3
    if low.min()<0 or high.max()>len(src):return np.zeros((0,3))
    mask=np.zeros(tuple((high-low)[::-1]),np.uint8)
    cv.fillPoly(mask,[np.int32(np.rint((p-low)*16)) for p in polygons],255,shift=4)
    dist=cv.distanceTransform(mask,cv.DIST_L2,5)
    # Increase the setback for wide blocks and for taller buildings, where
    # a roof can be displaced from its footprint by camera perspective.
    setback=1.55
    if new:
        setback=max(1.75,min(dist.max()*.65,(1.25+.11*row['h'])*scale))
    interior=dist>setback
    return src[low[1]:high[1], low[0]:high[0]][interior].astype('f')

def estimate(pixels,minimum,new=False):
    if len(pixels)<minimum:return
    r,g,b=pixels.T
    valid=(g>38)&(g<244)&(g<np.maximum(r,b)+3)&(g<(r+b)*.5+10)
    if new:
        valid=(g>40)&(g<254)&(g<np.maximum(r,b)+5)&(g<(r+b)*.5+10)
    if valid.sum()<max(minimum,.63*len(pixels)):return
    px=pixels[valid]
    mid=np.median(px,axis=0)
    residual=np.abs(px-mid).mean(1)
    if np.median(residual)>35:return
    return np.median(px[residual<=48],axis=0),min(1.,len(px)/(minimum*4))*(1-np.median(residual)/65)

# Material names and colour factors used in src/engine/materials.js.
materials={
    'roofTerra':('Roof_Terracotta','f4ece6'),
    'roofChurchTerra':('Roof_Terracotta','f8dcd0'),
    'roofBrownTile':('Roof_Terracotta','9e786a'),
    'roofSlate':('Roof_Slate','d6dce4'),
    'roofBitumen':('Asphalt_Road','626872'),
    'roofFlatWhite':('Plaster_Stucco','dcdedf'),
}

def linear(rgb):
    x=rgb/255
    return np.where(x<.04045,x/12.92,((x+.055)/1.055)**2.4)

def encode(rgb):
    return 255*np.where(rgb<.0031308,12.92*rgb,1.055*rgb**(1/2.4)-.055)

def bake(returns):
    scale,origin=alignment()
    albedo={}
    for k,(texture,tint) in materials.items():
        rgb=cv.imread(str(public/'textures'/('T_HF_'+texture+'.jpg')))[:,:,::-1].mean((0,1))
        albedo[k]=linear(rgb)*linear(np.array(list(bytes.fromhex(tint))))
    mean={k:np.round(rgb,7).tolist() for k,rgb in albedo.items()}
    (root/'src/data/roof-albedo.json').write_text(json.dumps(mean,indent=2)+'\n')
    records={}
    span=json.loads((public/'data/rimavska-sobota-dem.json').read_text())['span']
    for b in models:
        key=b.get('r')
        if key not in materials:continue
        aerial=None
        if reference is not None:
            aerial=estimate(core(b,len(reference)/span,(len(reference)-1)*.5,True),12,True)
        source='zbgis'
        if not aerial:
            source='ortho'
            aerial=estimate(core(b,scale,origin),6)
        if not aerial:continue
        rgb,quality=aerial
        if source=='ortho':rgb=rgb*np.array([1.02,1,.95])
        else:rgb=rgb*.89+7
        lidar_sample=estimate(returns.get(b['i'],[]),10)
        if lidar_sample:
            color,weight=lidar_sample
            # A high return may be a tree or a vertical surface. Only use
            # agreeing samples, never extrapolate from a street view alone.
            mismatch=np.abs(color-rgb)
            if mismatch.max()<44 and np.max(np.abs((color-color.mean())-(rgb-rgb.mean())))<20:
                rgb=rgb+(color-rgb)*weight*.4
                source+='+srf'
        base=albedo[key]
        target=rgb+(rgb-rgb.mean())*(.2 if source.startswith('ortho') else .035)
        amount=.38+.39*quality
        toned=(1-amount)*encode(base)+amount*target.clip(45,207)
        factor=(linear(toned)/base).clip(.34,14.0)
        records[b['i']]=[source,*np.round(factor,3).tolist()]
    print('roof colour sources',Counter(row[0] for row in records.values()))
    out=public/'data/rs-roof-survey.json'
    out.write_text(json.dumps(records,separators=(',',':')))
    # Keep the web and Node render paths synchronous without fetching a
    # manifest per editor selection. Store the generated multipliers as
    # thousandths of linear RGB to minimise script size.
    sky={i:[round(x*1000) for x in rgb[1:]] for i,rgb in records.items()}
    dst=root/'src/engine/roofSurvey.js'
    dst.write_text('// Generated by scripts/roofs_survey.py. Linear RGB multipliers per RS_ID. Ortofotomozaika SR © GKÚ Bratislava, NLC.\n'
                   +'export const roofSurvey = '+json.dumps(sky,separators=(',',':'))+';\n')

if __name__=='__main__':
    if len(sys.argv)>1:
        reference=cv.imread(sys.argv[1])[:,:,::-1]
        assert reference.shape==(8192,8192,3)
    bake(lidar())
