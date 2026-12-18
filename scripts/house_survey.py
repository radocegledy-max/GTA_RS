"""Measure detached-house openings in street coordinates from SRF1 and the façade atlas.
Run after updating the wall alignments, calibrated eaves and model inventory.
Only measurements are written. No changes are made to images or point clouds.

Requires numpy, opencv-python-headless and Pillow. Run from the repository root
with python3 scripts/house_survey.py, then node scripts/house_survey_test.mjs.

Each output entry is [eave, [[left, sill, right, head], ...], entranceU | null]
in model metres above street level and along the oriented footprint edge.
The conservative coverage filters intentionally leave ambiguous or occluded
faces to the existing model, which handles unobserved bays.
"""
import json
from collections import Counter
from pathlib import Path
import cv2 as cv
import numpy as np
from wall_survey import edges, gather

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/'public/data'
SRC=ROOT/'src/data'
# Independently modelled houses and surveyedRows in facadePlan.js take precedence.
CUSTOM={1490,2812,2909,2924,2972,4048,4641,4642}
def read(p):
    return json.loads(p.read_bytes())

def inputs():
    rows=read(DATA/'rs-city-audit.json')['buildings']
    houses={r['id']:r['h'] for r in rows if r['category']=='house' and r['h'] and r['id'] not in CUSTOM}
    # Roof refinements do not enlarge the vertical field of a street photo.
    for key,roof in read(SRC/'house-roof-review.json').items():
        if int(key) in houses:houses[int(key)]=roof['previous'][0]
    models=[b for b in read(DATA/'rs-buildings-3d.json') if b['i'] in houses]
    bx,bz=read(DATA/'rs-wall-alignment.json')['registration']['bias']
    walls={}
    for key,(x,z,a,c,L,Y,H,_) in edges(models).items():
        i=int(key.split('_')[0])
        if L>=2.25 and 2.3<=houses[i]<=12:
            walls[key]=(x+bx,z+bz,a+bx,c+bz,L,Y,houses[i]*1.065,'house')
    return walls,{b['i']:b['h'] for b in models}

def images(atlas,walls):
    size,last=atlas['atlasSize'],None
    for k,(page,u,v,r,t) in sorted(atlas['facades'].items(),key=lambda x:x[1][0]):
        if k not in walls:continue
        if last!=page:
            file=ROOT/'public/textures/scan-atlases'/atlas['atlases'][page]
            layer=cv.imread(str(file),cv.IMREAD_GRAYSCALE)
            assert layer.shape==(size,size)
            last=page
        yield k,layer[int((1-t)*size):int((1-v)*size)+1,int(u*size):int(r*size)+1]

def field(p,L,H):
    # Fit the near-vertical plaster plane and ignore cars, shrubs and roof.
    if p is None or p.shape[1]<180:return
    u,v,d,r,g,b=p
    u=u*L
    y=v*H*1.065
    ok=(y>.75)&(y<H-.21)
    hist=np.histogram(d[ok],np.linspace(-1.4,1.4,57))[0]
    depth=(np.convolve(hist,np.ones(6),'valid').argmax()+3)*.05-1.4
    m=np.abs(d-depth)<.28
    if m.sum()<max(95,.25*len(d)) or np.ptp(u[m])<.46*L:return
    X=u-L/2
    for radius in (.29,.21,.17):
        xx=X[m];yy=d[m]
        slope=np.mean((xx-xx.mean())*(yy-yy.mean()))/max(.01,xx.var())
        if abs(slope)>.14:return
        residual=d-(slope*X+np.median(yy-slope*xx))
        m=ok&(np.abs(residual)<radius)
        if m.sum()<84:return
    # Regular metric samples. Dark glazing and missing returns in the same
    # recess contribute independently. Missing returns alone are not glass.
    m=(residual>-.35)&(residual<.16)&(y<H)
    rows,cols=round(H*8),round(L*8)
    keys=(rows-1-np.floor(y[m]*rows/H).astype(int))*cols+np.floor(u[m]*cols/L).astype(int)
    lum=.27*r[m]+.58*g[m]+.15*b[m]
    shade=np.maximum(0,-residual[m]-.04)*132.
    def grid(val):
        o=np.bincount(keys,weights=val,minlength=rows*cols).reshape(rows,cols)
        return cv.GaussianBlur(o.astype('f'),(5,5),.74)
    count=grid(None)
    support=count>.08
    if support.mean()<.47:return
    med=np.median(lum)
    intensity=np.where(support,grid(lum-shade)/np.maximum(count,.08),med)
    # Continuous, flat unbroken masonry on the main storey can also rule
    # out an automatically generated grid or a door.
    floor=(y>1.)&(y<min(3.,H-.3))&(np.abs(residual)<.17)
    blank=False
    if H<4.8 and floor.sum()>=125 and support[4:-7,2:-2].mean()>.96:
        l=(.27*r+.58*g+.15*b)[floor]
        blank=np.percentile(l,97)-np.percentile(l,3)<36 and np.std(residual[floor])<.058
    return np.clip(intensity,0,255).astype('uint8'),blank

def detect(gray,L,H,laser):
    h,w=gray.shape
    scale=min(w/L,h/H,20.)
    if scale<6:return []
    w,h=round(L*scale),round(H*scale)
    a=cv.resize(gray,(w,h),interpolation=cv.INTER_AREA)
    if not laser:a=cv.GaussianBlur(a,(3,3),.65)
    a=a.astype('f')
    local=cv.boxFilter(a,-1,(round(scale*4.5)|1,round(scale*3.5)|1))
    candidates=[]
    pad=max(2,round(scale*.24))
    kernel=np.ones((max(2,round(.22*scale)),max(2,round(.23*scale))),np.uint8)
    for sign,steps in [(1,[15,29,53]),(-1,[22,40])]:
        for step in steps:
            mask=cv.morphologyEx(((local-a)*sign>step).astype('uint8'),cv.MORPH_CLOSE,kernel)
            _,_,stats,_=cv.connectedComponentsWithStats(mask)
            for x,y,sw,sh,area in stats[1:].tolist():
                if not (.67<=sw/scale<=3 and .74<=sh/scale<=2.45 and
                        .44<=sw/sh<=2.48 and area>.65*sw*sh):continue
                l,t=x+sw,y+sh
                if x<pad or y<pad or l>w-pad or t>h-.5*scale:continue
                core=a[y:t,x:l]
                inside=(core[:,:pad],core[:,-pad:],core[:pad].T,core[-pad:].T)
                outside=(a[y:t,x-pad:x],a[y:t,l:l+pad],a[y-pad:y,x:l].T,a[t:t+pad,x:l].T)
                contrast=[sign*(g.mean()-core.mean()) for g in outside]
                if min(contrast)<6 or sum(contrast)<72:continue
                support=[np.mean(sign*(g.mean(axis=1)-z.mean(axis=1))>6) for g,z in zip(outside,inside)]
                if min(support)<.23 or sum(support)<2.06:continue
                if core.mean()<18 or (sign<0 and core.std()<8):continue
                strong=(min(contrast)>19 and sum(contrast)>135 and min(support)>.47 and
                        sum(support)>2.94 and area>.79*sw*sh and sw>.8*scale and sh>.93*scale and core.std()>7)
                score=(min(contrast)+sum(contrast)/4)*sum(support)*area/(sw*sh)
                candidates.append((score,(x*L/w,(h-t)*H/h,l*L/w,(h-y)*H/h),strong))
    keep=[]
    for score,rect,strong in sorted(candidates,reverse=True):
        if not any(touch(rect,other) for other,_ in keep):
            keep.append((rect,strong))
    return [(rect,strong,any(peer(rect,q) for q,_ in keep if q!=rect)) for rect,strong in keep]

def touch(a,b):
    return min(a[2],b[2])-max(a[0],b[0])>-.13 and min(a[3],b[3])-max(a[1],b[1])>-.13

def peer(a,b):
    return (abs(a[1]-b[1])<.23 and abs(a[3]-b[3])<.26 and abs((a[2]-a[0])/(b[2]-b[0])-1)<.23)

def combine(H,L,photo,laser,old,blank):
    out=[]
    def add(rect):
        l,b,r,t=rect
        if t>H-.15 or b<.47 or l<.14 or r>L-.14 or b>H*.8:return
        if any(touch(rect,q) for q in out):return
        out.append([round(float(x),2) for x in rect])
    # Original measurements in the original projection frame. The camera
    # view doesn't become taller when the model gets another storey.
    for rect in old:add(rect)
    for obs,aux in ((photo,laser),(laser,photo)):
        for rect,strong,pair in obs:
            match=any(abs((r[0]+r[2])-(rect[0]+rect[2]))<.97 and
                      abs((r[1]+r[3])-(rect[1]+rect[3]))<.86 for r,_,_ in aux)
            if strong or pair or match or any(peer(rect,r) for r in out):add(rect)
    if not out:
        if blank:return [H,[],None]
        return
    if len(out)==1 and (L>9 or H>5.1):return
    if H>5.35 and max(r[3] for r in out)<H*.59:return
    if min(r[1] for r in out)>3.25:return
    if max(r[2] for r in out)-min(r[0] for r in out)<L*.33 and L>6.25:return
    return [H,sorted(out),None]

def run(samples,walls,reference):
    cv.setNumThreads(1)
    atlas=read(DATA/'rs-scan-facades.json')
    old=read(SRC/'opening-survey.json')
    photo={}
    for key,gray in images(atlas,walls):
        L=walls[key][4];H=reference[int(key.split('_')[0])]
        photo[key]=detect(gray,L,H,False)
    result={}
    for k,w in walls.items():
        L=w[4];H=round(w[6]/1.065,2)
        p=field(samples.get(k),L,H)
        laser=detect(p[0],L,H,True) if p else []
        orig=reference[int(k.split('_')[0])]
        original=[(l*L,b*orig,r*L,t*orig) for l,b,r,t in old.get(k,[])]
        match=combine(H,L,photo.get(k,[]),laser,original,p and p[1])
        if match:result[k]=match
    # Hand readings take priority when occlusion splits a single window
    # or joins two neighbouring openings in an automatic measurement.
    for line in (ROOT/'scripts/house_review.txt').read_text().splitlines():
        terms=line.split('#')[0].split()
        if not terms:continue
        k=terms.pop(0)
        if k.startswith('!'):
            result.pop(k[1:],None)
            continue
        L=walls[k][4];H=round(walls[k][6]/1.065,2)
        door=float(terms.pop()[1:]) if terms and terms[-1].startswith('d') else None
        row=[]
        while terms:
            y,w,h=map(float,terms[:3])
            for x in map(float,terms[3].split(',')):
                rect=[round(a,2) for a in (x-w/2,y-h/2,x+w/2,y+h/2)]
                assert rect[0]>=.1 and rect[2]<=L-.1 and rect[3]<=H, (k,rect,L,H)
                assert not any(touch(rect,q) for q in row), (k,rect,row)
                row.append(rect)
            terms=terms[4:]
        result[k]=[H,sorted(row),door]
    dest=SRC/'house-openings.json'
    dest.write_text(json.dumps(result,sort_keys=True,separators=(',',':'),allow_nan=False)+'\n')
    print(len(result),'walls',len({k.split('_')[0] for k in result}),'buildings',
          sum(len(r[1]) for r in result.values()),'windows',sum(not r[1] and r[2] is None for r in result.values()),'blank')
    print(Counter(("photo" if k in atlas["photoKeys"] else "scan", k in old) for k in result))

if __name__=='__main__':
    walls,reference=inputs()
    samples={k:np.hstack(v) for k,v in gather(walls).items() if sum(chunk.shape[1] for chunk in v)>65}
    run(samples,walls,reference)
