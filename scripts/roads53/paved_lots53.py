import numpy as np,json,math,sys
from cls import *
import cv2
pref=sys.argv[1]
m,H,M,T=load(pref);Nd=lidar(m,'ndsm')
A=np.load('ortho05.npy');miss=(A[...,0]==60)&(A[...,1]==0)&(A[...,2]==60)
mx=A.max(-1).astype(np.int16);sat=mx-A.min(-1)
grey=(sat<24)&(mx>95)&(mx<240)&~miss
B=ndi.binary_dilation(bmask(m),iterations=2)
ids=m['ids'];ID=lambda *n:[ids.index(q) for q in n if q in ids]
road=np.isin(M,ID('roadPlain','roadMarked','hlavneRoadGranite','parkingLot','cobble'))
free=(M==0)
cand=grey&(Nd<0.35)&free&~B
cand=ndi.binary_opening(cand,structure=np.ones((5,5),bool))
nearroad=ndi.binary_dilation(road,iterations=6)
lab,n=ndi.label(cand)
objs=ndi.find_objects(lab)
out=[]
for k,sl in enumerate(objs,1):
    msk=lab[sl]==k;area=msk.sum()*.25
    if area<150: continue
    if not (nearroad[sl]&msk).any(): continue
    ys,xs=np.nonzero(msk);pts=np.stack([xs,ys],1).astype(np.float32)
    (cx,cy),(w,h),ang=cv2.minAreaRect(pts)
    fill=msk.sum()/max(1,w*h)
    if fill<.72 or min(w,h)<8: continue   # 4 m
    x=m['X0']+(sl[1].start+cx)*.5;z=m['Z0']+(sl[0].start+cy)*.5
    bright=float(np.median(mx[sl][msk]));s=float(np.median(sat[sl][msk]))
    out.append(dict(x=round(x,1),z=round(z,1),w=round(w*.5-.6,1),d=round(h*.5-.6,1),rot=round(-math.radians(ang),4),area=round(area),fill=round(float(fill),2),bright=round(bright)))
print(len(out),'rect lots; total area',sum(o['area'] for o in out))
json.dump(out,open(pref+'_lots.json','w'))
import collections
print(collections.Counter(int(o['area']//250)*250 for o in out).most_common(12))
print(sorted(out,key=lambda o:-o['area'])[:12])
