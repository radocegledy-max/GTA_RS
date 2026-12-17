"""Orthographic projections from original XGRIDS equirectangular survey views.

Provide a directory with the selected JPGs and panoramicPoses.csv files (one
subdirectory per recording is fine). Inspect results before packing the atlas.
"""
import json,gzip,struct,sys,functools
from pathlib import Path
import cv2,numpy as np
from photo_wall import camera,load_walls
from scipy.ndimage import gaussian_filter1d
cv2.setNumThreads(1)
root=Path(__file__).resolve().parents[1]
plan=json.loads((root/'scripts/selected_views.json').read_text())
walls={w['key']:w for w in load_walls() if w['key'] in plan}

@functools.lru_cache(maxsize=10)
def read(x,z):
    p=root/f'public/scan-tiles/t_{x}_{z}.srf.gz'
    if not p.exists():return np.empty((0,3))
    buf=gzip.decompress(p.read_bytes())
    _,n,*box=struct.unpack_from('<4sI7f',buf)
    deltas=np.frombuffer(buf,'<u2',3*n,36).reshape(3,n)
    return np.stack([lo+np.cumsum(d,dtype=np.uint16).astype('f')*(span/65535)
                     for d,lo,span in zip(deltas,box[:3],box[3:6])],axis=1)

def surface(w):
    pts=[]
    for i in range(int(w['minx']//80),1+int(w['maxx']//80)):
        for j in range(int(w['minz']//80),1+int(w['maxz']//80)):
            x,y,z=read(i,j).T
            m=(x>=w['minx'])&(x<w['maxx'])&(z>=w['minz'])&(z<w['maxz'])
            a,b=x[m]-w['x0'],z[m]-w['z0']
            pts.append(np.c_[a*w['tx']+b*w['tz'],a*w['nx']+b*w['nz'],y[m]-w['y0']])
    u,d,y=np.vstack(pts).T
    hist,edges=np.histogram(d[(u>0)&(u<w['seg'])&(y>.75)&(y<w['h']+.5)],bins=60,range=(-1.5,1.5))
    side=np.argmax(gaussian_filter1d(hist.astype(float),2))
    peak=edges[side]+.025
    # Fit the dominant plane, suppressing foreground clutter and recesses.
    k,m=0,peak
    for limit in (.6,.35,.23):
        valid=(u>0)&(u<w['seg'])&(y>.75)&(y<w['h']+.5)&(abs(d-(k*u+m))<limit)
        if valid.sum()<40:break
        k,m=np.polyfit(u[valid],d[valid],1)
    near=(u>0)&(u<w['seg'])&(y>.6)&(abs(d-(k*u+m))<.32)
    top=np.percentile(y[near],99) if near.any() else 0
    return k,m,top,near.sum()

def render(key,frames,ppm):
    w=walls[key]
    k,m,top,count=surface(w)
    width=min(2024,round(w['seg']*ppm))
    h=round(w['h']*ppm)
    u=np.linspace(0,w['seg'],width)
    normal=k*u+m
    x=w['x0']+u*w['tx']+normal*w['nx']
    z=w['z0']+u*w['tz']+normal*w['nz']
    rgb=np.zeros((h,width,3),'f')
    total=np.zeros(width)
    # Use one median elevation datum per recording to preserve level lintels.
    ref=np.median([f[1][1] for f in frames])
    params=adjust.get(key,{})
    base=params.get('base',0.15)
    cornice=params.get('top',w['h'])
    for path,c,r in frames:
        dx,dz=c[[0,2]]-[w['x0'],w['z0']]
        along=dx*w['tx']+dz*w['tz']
        dist=dx*w['nx']+dz*w['nz']-normal
        offset=(u-along)/np.maximum(dist,1.)
        weight=np.exp(-np.minimum(45,(offset**2)*13.))/np.maximum(dist,1)
        keep=weight>1e-14
        if not keep.any(): continue
        img=cv2.imread(str(path))
        v=np.linspace(cornice,base,h)[:,None]-(c[1]-ref+params.get('cam',1.9))
        vec=np.stack(np.broadcast_arrays(x[keep]-c[0],v,z[keep]-c[2]),-1)
        a,b,d=(vec@np.linalg.inv(r).T).transpose(2,0,1)
        i=(.5+np.arctan2(a,d)/(2*np.pi))*img.shape[1]
        j=(.5+np.arctan2(b,np.hypot(a,d))/np.pi)*img.shape[0]
        pixels=cv2.remap(img,i.astype('f'),j.astype('f'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)
        total[keep]+=weight[keep]
        rgb[:,keep]+=pixels*weight[keep,None]
    print(key,'depth',round(m,2),round(k*w['seg']+m,2),'top',round(top,2),'h',w['h'],'points',count,'empty',sum(total==0),flush=True)
    return np.clip(params.get('gain',1.)*rgb/np.maximum(total[None,:,None],1e-30),0,255).astype('uint8')

if __name__=='__main__':
    source,dest=map(Path,sys.argv[1:3])
    dest.mkdir(exist_ok=True,parents=True)
    files={p.name:p for p in source.rglob('*.jpg')}
    poses={}
    for csv in list(source.rglob('panoramicPoses.csv'))+list(source.glob('cams*.csv')):
        for line in csv.read_text().splitlines():
            if line.startswith('#') or not line:continue
            row=line.replace(',',' ').split()
            poses[Path(row[1]).name]=camera(row)
    adjust=json.loads((root/'scripts/view_crop.json').read_text())
    for key,names in plan.items():
        if len(sys.argv)>3 and key not in sys.argv[3:]:continue
        output=render(key,[(files[n],*poses[n]) for n in names],45)
        assert cv2.imwrite(str(dest/(key+'.png')),output)
