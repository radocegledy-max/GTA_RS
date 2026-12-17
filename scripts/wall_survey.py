"""Measure wall paint from SRF1 returns and rectified walls, without editing images.

Usage: python scripts/wall_survey.py
Requires numpy, Pillow. Data coordinates are those of the original footprint,
before subdivision for panorama projection. Outputs display sRGB hex values.
"""
import collections
import gzip
import json
import math
from pathlib import Path
import struct
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'


def edges(models):
    result = {}
    for b in models:
        if b['c'] == 'canopy':
            continue
        p = b['p']
        for k, (x,z) in enumerate(p):
            x1,z1 = p[(k+1)%len(p)]
            seg = math.hypot(x1-x,z1-z)
            if seg < 1.65 or (k < len(b.get('f',[])) and b['f'][k]&1):
                continue
            result[f"{b['i']}_{k}"] = (x,z,x1,z1,seg,b['yg']+.14,b['h'],b['c'])
    return result


def gather(walls):
    grid = collections.defaultdict(list)
    for key, (x,z,x1,z1,seg,y0,height,kind) in walls.items():
        xlo, xhi = min(x,x1)-1.5,max(x,x1)+1.5
        zlo, zhi = min(z,z1)-1.5,max(z,z1)+1.5
        for i in range(math.floor(xlo/80),math.floor(xhi/80)+1):
            for j in range(math.floor(zlo/80),math.floor(zhi/80)+1):
                grid[i,j].append((key,xlo,xhi,zlo,zhi,x,z,(x1-x)/seg,(z1-z)/seg,seg,y0,height,kind))
    samples = collections.defaultdict(list)
    tile_dir = PUBLIC / 'scan-tiles'
    for tile in json.loads((tile_dir/'index.json').read_bytes())['tiles']:
        nearby = grid[tile['gx'],tile['gz']]
        if not nearby:
            continue
        buf = gzip.decompress((tile_dir/tile['file']).read_bytes())
        magic,n,*box = struct.unpack_from('<4sI7f',buf)
        if magic != b'SRF1' or len(buf)!=36+10*n:
            raise ValueError(tile['file'])
        xyz = np.frombuffer(buf,'<u2',3*n,36).reshape(3,n)
        x,y,z = [lo+np.cumsum(d,dtype=np.uint16).astype('f')*(size/65535)
                 for d,lo,size in zip(xyz,box[:3],box[3:6])]
        rgb = np.frombuffer(buf,'u1',3*n,36+6*n).reshape(3,n)
        order = np.argsort(x)
        x,y,z = x[order],y[order],z[order]
        for key,xlo,xhi,zlo,zhi,x0,z0,tx,tz,seg,y0,height,kind in nearby:
            a,b = np.searchsorted(x,[xlo,xhi])
            valid = (z[a:b]>=zlo)&(z[a:b]<=zhi)&(y[a:b]>y0+.62)&(y[a:b]<y0+height*.94)
            if valid.sum()<12:
                continue
            dx,dz = x[a:b][valid]-x0,z[a:b][valid]-z0
            u,d = dx*tx+dz*tz,-dx*tz+dz*tx
            keep = (u>.1)&(u<seg-.1)&(abs(d)<1.4)
            if keep.sum()<12:
                continue
            yp = y[a:b][valid][keep]-y0
            ids = order[a:b][valid][keep]
            samples[key].append(np.vstack((u[keep]/seg,yp/height,d[keep],rgb[:,ids])))
    return samples


def plane_samples(chunks):
    """Select the main vertical plane; exclude recesses, eaves and foreground."""
    u,v,d,r,g,b = np.hstack(chunks)
    if len(u)<65:
        return
    hist,bins = np.histogram(d, np.linspace(-1.4,1.4,57))
    smooth = np.convolve(hist,np.ones(6),'valid')
    peak = smooth.argmax()
    if smooth[peak]<max(48,.17*len(u)):
        return
    centre = bins[peak]+.15
    plane = abs(d-centre)<.19
    if np.ptp(u[plane])<.36 or np.ptp(v[plane])<.22:
        return
    # Cap oversampling on overlapping sweeps.
    idx = np.flatnonzero(plane)
    if len(idx)>5000:
        idx=idx[np.linspace(0,len(idx)-1,5000,dtype=int)]
    return np.array([u[idx],v[idx],r[idx],g[idx],b[idx]])


def atlas_samples(layer,uv):
    _,u,v,U,V = uv
    height,width = layer.shape[:2]
    region=layer[int((1-V)*height):int((1-v)*height)+1,int(u*width):int(U*width)+1]
    h,w=region.shape[:2]
    if min(h,w)<8:
        return
    # Analyze a regular grid, never rewrite or resample the texture.
    step=max(1,int(math.sqrt(w*h/3700)))
    yy,xx=np.mgrid[1:h-1:step,1:w-1:step]
    rgb=region[yy,xx].astype('f')
    span=np.maximum(np.abs(rgb-region[yy-1,xx]),np.abs(rgb-region[yy,xx+1]))
    flat=span.max(axis=2)<30
    return np.vstack([xx[flat]/w,1-yy[flat]/h,rgb[flat].T]).astype('f')


def measure(sample,kind):
    """Choose a spatially distributed paint mode in exposure-normalized RGB."""
    if sample is None:
        return
    u,v,r,g,b=sample
    garage=kind=='garage'
    highrise=kind in ('tower','cinziak')
    stripe=(v>.18)&(v<(.89 if garage else .81 if highrise else .73))&(u>.04)&(u<.96)
    if garage:
        # Keep the header and jambs rather than the face of the shutter.
        stripe &= (v>.71)|(u<.17)|(u>.83)
    y=.299*r+.587*g+.114*b
    # Deep shadows, glare, grass, foliage, blue sky and blue glass.
    ok=(stripe&(y>69)&(y<244)&(g-r<36)&(g-b<57)&(b-r<43)&(b-g<40)
        &(r-g<108)&(r-b<139)&(r>63)&(b>44))
    if ok.sum()<max(25,.22*stripe.sum()):
        return
    x,z,y,r,g,b=[a[ok] for a in (u,v,y,r,g,b)]
    # Compare chromaticity independently of the shadow cast on a given wall.
    red=160*(r-g)/np.maximum(y,96)
    blue=160*(b-g)/np.maximum(y,96)
    weight=np.clip((y-60)/95,.12,1.)**1.4
    if garage:
        weight*=np.where(z>.74,1.5,.75)
    # Isolate a strong colored surface even when the frame is pale limestone.
    paint=(np.maximum(abs(red),abs(blue))>26)&(red>=-32)&(red<116)&(blue<35)
    spread=(np.ptp(x[paint])>.33 and np.ptp(z[paint])>.12) if paint.any() else False
    if not garage and spread and paint.mean()>.19:
        weight*=np.where(paint,3.8,.58)
    rows=30
    ix=np.clip(np.rint((red+70)/8).astype(int),0,rows-1)
    iy=np.clip(np.rint((blue+115)/8).astype(int),0,rows-1)
    density=np.bincount(ix*rows+iy,weights=weight,minlength=rows*rows).reshape(rows,rows)
    padded=np.pad(density,1)
    smooth=sum(padded[i:i+rows,j:j+rows] for i in range(3) for j in range(3))
    px,py=divmod(smooth.argmax(),rows)
    core=(abs(ix-px)<=1)&(abs(iy-py)<=1)
    if core.sum()<max(18,.16*len(x)) or np.ptp(x[core])<.31 or np.ptp(z[core])<.10:
        return
    dx,dz=np.median(red[core]),np.median(blue[core])
    lum=np.percentile(y[core],68)
    # Omit dark recesses and highly clipped or unbalanced colours.
    if lum<89 or dx < -33 or dz>34 or dx>112:
        return
    if dx<0 and dz>0:
        # Blue cast is common in deep shadows, favor a near-neutral surface.
        dx*=.54
        dz*=.54
    luminance=np.clip(lum*.65+67,139,220)
    if max(abs(dx),abs(dz))>36:
        luminance=np.clip(lum*.62+54,125,208)
    chroma=np.array([dx,0,dz])*(luminance/160)
    rgb=luminance+chroma-chroma@[.299,.587,.114]
    score=min(1.,core.sum()/120)*min(1.,np.ptp(x[core])/.7)*np.sqrt(core.mean())
    return np.clip(rgb,72,247),score


def reconcile(scan,atlas):
    if scan is None or atlas is None:
        return scan or atlas
    rgb1,s1=scan
    rgb2,s2=atlas
    if np.max(abs(rgb1-rgb2))>53:
        # Prefer plane-selected observations to inpainted backgrounds.
        return scan if s1>.33 or s1>s2 else atlas
    a=1.5*s1/(1.5*s1+s2)
    # Separate observations of the same plane agreeing in colour.
    joint=max(s1,s2)+.55*min(s1,s2) if np.max(abs(rgb1-rgb2))<32 else max(s1,s2)
    return a*rgb1+(1-a)*rgb2,joint


def colorize(walls,planes):
    d=json.loads((PUBLIC/'data/rs-scan-facades.json').read_bytes())
    grouped=collections.defaultdict(list)
    for k,uv in d['facades'].items():
        if k in walls:
            grouped[uv[0]].append((k,uv))
    images={}
    for i,refs in grouped.items():
        with Image.open(PUBLIC/'textures/scan-atlases'/d['atlases'][i]) as image:
            layer=np.asarray(image)
            for k,uv in refs:
                images[k]=measure(atlas_samples(layer,uv),walls[k][-1])
    colors={}
    for key in walls:
        pick=reconcile(measure(planes.get(key),walls[key][-1]),images.get(key))
        if pick and pick[1]>=.23:
            colors[key]=pick
    return colors


def confirms(sample, tone):
    """Require independent paint support on a shaded face of the same object."""
    if sample is None:
        return False
    u,v,r,g,b=sample
    ok=(u>.045)&(u<.955)&(v>.15)&(v<.73)&(r>88)
    if ok.sum()<40:
        return False
    rgb=np.array([r,g,b])[:,ok]
    diff=rgb-rgb.mean(axis=0)
    hue=tone-tone.mean()
    strength=np.linalg.norm(diff,axis=0)
    similarity=(hue@diff)/(np.linalg.norm(hue)*np.maximum(1,strength))
    hit=(similarity>.95)&(strength>max(25.,np.linalg.norm(hue)*.45))
    return (hit.sum()>=max(22,.13*len(hit)) and np.ptp(u[ok][hit])>.31
            and np.ptp(v[ok][hit])>.13)


def harmonize(walls, planes, colors):
    """Reduce varying shadow casts; avoid bleeding distinct wall colours together."""
    groups=collections.defaultdict(list)
    for k in walls:
        groups[k.split('_')[0]].append(k)
    output={}
    for group in groups.values():
        strong=[k for k in group if k in colors]
        if not strong:
            continue
        rgb=np.array([colors[k][0] for k in strong])
        weight=np.array([colors[k][1]*min(12,walls[k][4]) for k in strong])
        paint=[i for i,tone in enumerate(rgb) if np.ptp(tone)>51 and tone.mean()>132]
        dominant=None
        if len(paint)>=2 and walls[strong[0]][-1]!='garage':
            # More than one wall must independently carry this paint.
            candidates=rgb[paint]
            distance=np.linalg.norm(candidates[:,None,:]-candidates[None,:,:],axis=2)
            matches=distance<39
            chosen=matches[np.argmax(matches@weight[paint])]
            if chosen.sum()>=2:
                dominant=np.average(candidates[chosen],axis=0,weights=weight[paint][chosen])
        for k in group:
            if dominant is not None and confirms(planes.get(k),dominant):
                if k not in colors or np.ptp(colors[k][0])<47:
                    output[k]=dominant
                    continue
            if k not in colors:
                continue
            tone=colors[k][0]
            diffs=rgb-tone
            similar=(np.linalg.norm(diffs-diffs.mean(axis=1,keepdims=True),axis=1)<25)&(abs(diffs.mean(axis=1))<63)
            ref=np.average(rgb[similar],axis=0,weights=weight[similar])
            output[k]=.35*tone+.65*ref
    return {k:'#%02x%02x%02x'%tuple(np.rint(output[k]).astype(int)) for k in sorted(output)}


def run(planes,walls):
    colors=colorize(walls,planes)
    output=harmonize(walls,planes,colors)
    if not output:
        raise ValueError('No valid samples')
    dest=ROOT/'src/data/wall-survey.json'
    dest.write_text(json.dumps(output,separators=(',',':'))+'\n')
    print(len(output),'walls across',len({k.split('_')[0] for k in output}),'buildings')


if __name__=='__main__':
    models=json.loads((PUBLIC/'data/rs-buildings-3d.json').read_bytes())
    walls=edges(models)
    planes={key:s for key,data in gather(walls).items() if (s:=plane_samples(data)) is not None}
    run(planes,walls)
