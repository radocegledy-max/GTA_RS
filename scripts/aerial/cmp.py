import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
from load import *
T=os.environ.get('T','');OFF=float(os.environ.get('OFF','252.4'))
import shapely as sh
from PIL import Image,ImageDraw
m=np.load(W+'/m1'+T+'.npy',mmap_mode='r');t=np.load(W+'/m3'+T+'.npy',mmap_mode='r');nh=np.load(W+'/ndsm.npy',mmap_mode='r');dtm=np.load(W+'/dtm.npy',mmap_mode='r')
d=np.asarray(dtm[::8,::8])-np.asarray(t[::8,::8])-OFF
im=np.zeros(d.shape+(3,),np.uint8);v=np.nan_to_num(np.clip(d/8,-1,1));im[...,0]=255*(1-np.clip(-v,0,1));im[...,2]=255*(1-np.clip(v,0,1));im[...,1]=255*(1-abs(v));im[np.isnan(d)]=0
Image.fromarray(im).save(W+'/terr'+T+'.png')
print('abs>1m',np.nanmean(abs(d)>1),'>2',np.nanmean(abs(d)>2),'>4',np.nanmean(abs(d)>4))
ms=json.load(open(AERIAL+'/models.json'));out=[]
for b in ms:
    p=np.array(b['p'],float);c=((p-[X0,Z0])/P)
    a0=np.floor(c.min(0)).astype(int)-1;a1=np.ceil(c.max(0)).astype(int)+2
    if a0.min()<0 or a1[0]>=NC or a1[1]>=NR:continue
    w,h=a1-a0;I=Image.new('L',(int(w),int(h)));D=ImageDraw.Draw(I);D.polygon([tuple(q) for q in (c-a0)],fill=1)
    for q in b.get('ho') or []:D.polygon([tuple(z) for z in (np.array(q)-[X0,Z0])/P-a0],fill=0)
    M=np.array(I)>0
    from scipy.ndimage import binary_erosion
    E=binary_erosion(M,iterations=2)
    if E.sum()<8:E=binary_erosion(M,iterations=1)
    if E.sum()<4:E=M
    sl=np.s_[a0[1]:a1[1],a0[0]:a1[0]]
    ab=np.asarray(m[sl])-np.asarray(t[sl]);R=np.asarray(nh[sl]);mm=ab[E];rr=R[E];ok=~(np.isnan(mm)|np.isnan(rr));mm,rr=mm[ok],rr[ok]
    if len(mm)<3:continue
    # height above real vs model using absolute tops needs terrain; use per-own-ground
    out.append(dict(i=b['i'],c=b['c'],src=b['source'],kind=b['kind'],x=float(p[:,0].mean()),z=float(p[:,1].mean()),n=len(mm),area=float(sh.Polygon(p).buffer(0).area),
     m50=float(np.median(mm)),m90=float(np.percentile(mm,90)),r50=float(np.median(rr)),r90=float(np.percentile(rr,90)),r10=float(np.percentile(rr,10)),low=float((rr<1.2).mean()),mad=float(np.median(abs(mm-rr))),
     g=float(np.nanmedian(np.asarray(dtm[sl])-np.asarray(t[sl]))-OFF)))
json.dump(out,open(W+'/cmp'+T+'.json','w'))
a=lambda k:np.array([o[k] for o in out])
e=a('m50')-a('r50');print(len(out),'median err',np.median(e),'abs>1',(abs(e)>1).sum(),'>2',(abs(e)>2).sum(),'>3',(abs(e)>3).sum(),'gone',(a('low')>.7).sum())
import collections
for s in set(a('src')):
    k=a('src')==s;print(s,k.sum(),'medabs %.2f'%np.median(abs(e[k])),'p90 %.2f'%np.percentile(abs(e[k]),90),'gone',(a('low')[k]>.7).sum())
