#!/usr/bin/env python3
"""Project measured SRF1 returns onto previously untextured building facades.

Usage from repository root
  python3 scripts/extra_scan_walls.py ../scratch/laserV31
Use --support path/to/laser_support.json to accelerate discovery when the
coarse coverage table is already available. RGB comes from SRF1 only.
To repeat an earlier run after integration pass --keys candidates.json.
Each output is oriented left to right along the model edge and top down.
Dependencies: NumPy, OpenCV, SciPy, laspy, Pillow and pyproj.
"""
import argparse
from collections import defaultdict, Counter
import gzip
import json
import math
from pathlib import Path
import struct
import numpy as np
import cv2 as cv
from scipy.spatial import cKDTree
from bake_lidar_facades import load_walls, scanner_in_foreground

cv.setNumThreads(1)
root=Path(__file__).resolve().parents[1]
tiles=root/'public/scan-tiles'
data=root/'public/data'

def eligible(s):
    covered,wide,ratio,n=s
    return covered>=.70 and wide>=.75 and ratio>=.55 and n>=100

def read_tile(tile):
    buf=gzip.decompress((tiles/tile['file']).read_bytes())
    magic,n,*box=struct.unpack_from('<4sI7f',buf)
    if magic!=b'SRF1' or n!=tile['n'] or len(buf)!=36+10*n:
        raise ValueError(f"Bad SRF1 tile {tile['file']}")
    d=np.frombuffer(buf,'<u2',3*n,36).reshape(3,n)
    x,y,z=[lo+np.cumsum(delta,dtype=np.uint16).astype('f')*(size/65535)
           for delta,lo,size in zip(d,box[:3],box[3:6])]
    rgb=np.frombuffer(buf,'u1',3*n,36+6*n).reshape(3,n)
    return x,y,z,rgb

def extract(walls):
    manifest=json.loads((tiles/'index.json').read_text())
    cell=manifest['tileSize']
    grid=defaultdict(list)
    for w in walls:
        for i in range(math.floor(w['minx']/cell),math.floor(w['maxx']/cell)+1):
            for j in range(math.floor(w['minz']/cell),math.floor(w['maxz']/cell)+1):
                grid[i,j].append(w)
    # Release projected arrays as soon as the last intersecting tile is read.
    groups=defaultdict(list)
    last={}
    for t,tile in enumerate(manifest['tiles']):
        for w in grid[tile['gx'],tile['gz']]:last[w['key']]=t
    for t,tile in enumerate(manifest['tiles']):
        group=grid[tile['gx'],tile['gz']]
        if not group:continue
        x,y,z,rgb=read_tile(tile)
        for w in group:
            key=w['key']
            m=np.flatnonzero((x>=w['minx'])&(x<w['maxx'])&(z>=w['minz'])&(z<w['maxz'])&
                             (y>w['y0'])&(y<w['y0']+w['h']))
            if m.size:
                a,b=x[m]-w['x0'],z[m]-w['z0']
                u=a*w['tx']+b*w['tz']
                d=a*w['nx']+b*w['nz']
                valid=(u>=0)&(u<w['seg'])&(abs(d)<1.5)
                if valid.any():
                    idx=m[valid]
                    groups[key].append(np.vstack((u[valid],y[idx]-w['y0'],d[valid],rgb[:,idx])))
            if t==last[key] and key in groups:
                yield w,np.hstack(groups.pop(key))

def coarse(w,points):
    u,y,d=points[:3,points[1]>.5]
    if len(u)<100:return
    bins=np.clip(np.floor((d+1.5)*10).astype(int),0,29)
    freq=np.bincount(bins,minlength=30)
    idx=np.argmax(np.convolve(freq,np.ones(5,dtype='i'),mode='valid'))
    keep=(bins>=idx)&(bins<idx+5)
    nx=int(np.ceil(w['seg']/.5));ny=int(np.ceil((w['h']-.5)/.5))
    ix=np.floor(u[keep]/w['seg']*nx).astype('i')
    iy=np.floor((y[keep]-.5)/(w['h']-.5)*ny).astype('i')
    counts=np.bincount(iy*nx+ix,minlength=nx*ny)[:nx*ny].reshape(ny,nx)
    metrics=[round(float((counts>=2).mean()),3),round(float(((counts>=2).sum(0)>=ny*.35).mean()),3),
             round(float(keep.mean()),3),int(keep.sum())]
    if eligible(metrics):return float(np.median(d[keep])),metrics

def candidates(existing,support=None,keys=None):
    census=json.loads(support.read_text()) if support else None
    walls=[w for w in load_walls() if (w['key'] not in existing if keys is None else w['key'] in keys) and
           (census is None or eligible(census.get(w['key'],[0]*4)))]
    for w,p in extract(walls):
        stats=coarse(w,p)
        if stats:yield w,p,*stats

def plane(u,y,d,depth,w):
    # Robustly track digitisation yaw over the wall. A vertical model has
    # no height-dependent displacement. Use the extra slope only as a check.
    x=u-w['seg']/2
    v=y-w['h']/2
    xyz=np.column_stack([np.ones(len(x)),x,v])
    params=np.array([depth,0.,0.])
    for radius in (.33,.29,.26,.23):
        residual=d-xyz@params
        weights=np.maximum(0,1-(residual/radius)**2)**2
        weights[y<.35]*=.12
        if weights.sum()<30:return
        try:params=np.linalg.solve((xyz.T*weights)@xyz,(xyz.T*weights)@d)
        except np.linalg.LinAlgError:return
    if abs(params[1])>.135 or abs(params[2])>.085:return
    return d-(params[0]+params[1]*x),params

def straight_edges(img):
    # cos(4θ), weighted by gradient energy. Positive responses indicate
    # axis-aligned cornices, doors, window jambs or building corners. An
    # irregular cloud of differently coloured points averages near zero.
    gray=cv.cvtColor(img,cv.COLOR_RGB2GRAY).astype('f')
    low=cv.GaussianBlur(gray,(0,0),2.5)
    gx=cv.Sobel(low,cv.CV_32F,1,0,ksize=3)**2
    gy=cv.Sobel(low,cv.CV_32F,0,1,ksize=3)**2
    m=gx+gy
    alignment=float((m-8*gx*gy/(m+1e-4)).sum()/(m.sum()+1e-4))
    return alignment,float(gray.std())

def render(w,points,depth,stats):
    # Fluorescent foreground flagged on the unsmoothed projection.
    if w['key']=='2500_3':return None,'scanner'
    # Review of the first batch showed trees, a washed-out projection
    # or pronounced foreground noise, even where planar coverage was high.
    if w['key'] in {'2310_82','2310_86','3823_3','5315_5','5142_2','2916_3','3829_2','5035_2'}:
        return None,'visual_review'
    u,y,d=points[:3]
    rgb=points[3:].T
    fit=plane(u,y,d,depth,w)
    if fit is None:return None,'nonvertical'
    residual,params=fit
    # Slightly deeper window recesses may belong to the same elevation.
    near=(residual>=-.34)&(residual<.23)
    near&=(y>=.12)|(abs(residual)<.10)
    r,g,b=rgb.T
    plants=(g>r*1.12)&(g>b*1.12)&(g>52)
    if plants[near].mean()>.115:return None,'foliage'
    # Reject broad skies and uncoloured surfels; keep dark windows.
    sky=(b>185)&(b>r*1.26)&(g>r*1.10)&(y>w['h']*.72)
    near&=~(sky|plants|(rgb.max(1)<=4))
    if near.sum()<100:return None,'few'
    u,y,rgb,residual=u[near],y[near],rgb[near],residual[near]
    if np.median(np.abs(residual))>.117:return None,'unstable'
    nx,ny=math.ceil(w['seg']/.50),math.ceil(w['h']/.50)
    ix=np.clip((u/w['seg']*nx).astype('i'),0,nx-1)
    iy=np.clip((y/w['h']*ny).astype('i'),0,ny-1)
    counts=np.bincount(iy*nx+ix,minlength=nx*ny).reshape(ny,nx)
    coverage=float((counts>=2).mean())
    # The first half-metre is regularly occluded by steps or a footpath.
    # Measure gaps in the actual vertical wall; keep the plinth as a separate test.
    interior=counts[1:] if ny>=6 else counts
    distance=cv.distanceTransform((interior==0).astype('u1'),cv.DIST_L2,5)*.5
    if (interior>=2).mean()<.63 or (interior==0).mean()>.185:return None,'sparse'
    if (distance>.9).mean()>.08 or distance.max()>2.2:return None,'gap'
    if (counts.sum(0)==0).mean()>.085 or (interior.sum(1)==0).mean()>.095:return None,'strip'
    pw,ph=w['pw'],w['ph']
    density=len(u)/(w['seg']*w['h'])
    if density<14:return None,'density'
    # Check colour consistency in physical space. A glazing edge has
    # several neighbouring returns of similar colour. A lone colour spike
    # in the same footprint, e.g. a surveyor or a tree, gets no weight.
    uv=np.column_stack([u,y])
    dist,nb=cKDTree(uv).query(uv,k=13,distance_upper_bound=.68)
    ok=nb<len(u)
    hood=rgb[np.minimum(nb,len(u)-1)]
    delta=np.abs(hood-rgb[:,None,:]).mean(2)
    nch=((delta<34)&ok).sum(1)-1
    # Highly variable colour without coherent edges indicates a failed
    # registration. Reject such walls instead of smoothing unrelated points.
    inconsistent=(nch<2).mean()
    if inconsistent>.065:return None,'incoherent'
    support=np.clip((nch/4)**1.65,.002,1)
    sim=np.exp(-.5*((dist/.23)**2+(delta/30)**2))*ok
    rgb=(hood*sim[:,:,None]).sum(1)/sim.sum(1,keepdims=True)
    # Orthographic projection with subpixel splats. At small holes, use
    # nearby measured colours. Broader gaps get the low-pass residual only.
    a=u*pw/w['seg']-.5
    c=(1-y/w['h'])*ph-.5
    ax,cy=np.floor(a).astype('i'),np.floor(c).astype('i')
    wa,wc=a-ax,c-cy
    weights=support*(.19+.81*np.exp(-.5*(residual/.15)**2))
    offsets=np.concatenate([(np.clip(ax+dx,0,pw-1)+np.clip(cy+dy,0,ph-1)*pw)
                            for dx,dy in [(0,0),(1,0),(0,1),(1,1)]])
    amp=np.concatenate([(1-wa)*(1-wc),wa*(1-wc),(1-wa)*wc,wa*wc])*np.tile(weights,4)
    channels=[]
    for val in [*rgb.T,np.ones(len(a))]:
        channels.append(np.bincount(offsets,weights=amp*np.tile(val,4),minlength=ph*pw))
    raster=np.stack(channels,-1).reshape(ph,pw,4).astype('f')
    sigma=np.clip(.65/math.sqrt(density),.071,.175)
    sx=max(.62,pw/w['seg']*sigma)
    sy=max(.62,ph/w['h']*sigma)
    pyramid=[cv.GaussianBlur(raster,(0,0),sigmaX=sx,sigmaY=sy)]
    while min(pyramid[-1].shape[:2])>2:
        pyramid.append(cv.pyrDown(pyramid[-1]))
    img=np.median(rgb,axis=0).astype('f').reshape(1,1,3)
    for level in reversed(pyramid):
        h,width=level.shape[:2]
        alpha=level[:,:,3:4]
        confidence=np.minimum(alpha/.035,1)
        under=cv.resize(img,(width,h),interpolation=cv.INTER_LINEAR)
        img=(level[:,:,:3]/np.maximum(alpha,1e-7))*confidence+under*(1-confidence)
    # SRF1 already stores graded RGB. Denoise isolated colour spikes without
    # generating new facade detail. A small luma-only boost retains edges.
    smooth=cv.medianBlur(img,3)
    img=smooth+np.clip(img-smooth,-24,24)
    blur=cv.GaussianBlur(img,(0,0),1.5)
    img+=np.clip((img-blur).mean(2,keepdims=True)*.36,-8,8)
    # Mild compensation for local averaging. No colour synthesis.
    broad=cv.GaussianBlur(img,(0,0),sigmaX=sx*2,sigmaY=sy*2)
    img+=np.clip((img-broad).mean(2,keepdims=True)*.47,-13,13)
    img=np.clip(img+.5,0,255).astype('u1')
    if scanner_in_foreground(img):return None,'scanner'
    if img.mean()<45 or img.mean()>240:return None,'exposure'
    alignment,contrast=straight_edges(img)
    if alignment<.165 or contrast<11:return None,'weak_edges'
    return img,dict(alignment=round(alignment,3),points=int(len(u)),coverage=round(coverage,3),max_gap_m=round(float(distance.max()),2),
                    depth_m=round(float(params[0]),3),yaw=round(float(params[1]),4),
                    density=round(density,2),inconsistent=round(float(inconsistent),3),coarse=stats)

def process(rows,output):
    output.mkdir(parents=True,exist_ok=True)
    records={}; rejected={}
    for w,p,d,s in rows:
        key=w['key']
        img,stats=render(w,p,d,s)
        if img is None:
            rejected[key]=stats
            continue
        if not cv.imwrite(str(output/(key+'.png')),img[:,:,::-1]):raise OSError(key)
        records[key]=stats
    files=[('candidates',sorted(set(records)|set(rejected))),('selection',sorted(records)),('stats',records),('rejected',rejected)]
    for name,obj in files:(output/(name+'.json')).write_text(json.dumps(obj,indent=2))
    print('Accepted',len(records),'walls on',len({k.split('_')[0] for k in records}),'buildings')
    print('Rejected',dict(Counter(rejected.values())))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output',type=Path)
    parser.add_argument('--support',type=Path)
    parser.add_argument('--keys',type=Path)
    args=parser.parse_args()
    keys=set(json.loads(args.keys.read_text())) if args.keys else None
    existing=json.loads((data/'rs-scan-facades.json').read_text())['facades']
    process(candidates(existing,args.support,keys),args.output)
