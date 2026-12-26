"""v68: the aerial mosaic used as the terrain texture is not a true orthophoto. Roofs lean out of
their plans (and plans sit a little off the picture), so every house leaves a pale or red print of
its roof on the ground beside its walls. Here the print of each building is measured and painted
over with the ground next to it.

  python3 scripts/nalezy68/ground_imprint.py PLANS.json [--check ID ...]

PLANS.json comes from `node scripts/nalezy68/plans.mjs`. For each building:
  1. the two roof colours are taken from the picture inside its plan,
  2. the plan is slid over the picture (0.25 m steps) to where it covers the most roof-coloured
     ground and its 2 m surround the least: that offset is the lean of this roof,
  2b. lean grows with height and changes slowly across one aerial frame, so the clear cases
     (median lean per metre of height of the 12 nearest) predict where the roof of a house
     lies; colours and offset are then measured again around that place. This is what finds a
     tall block whose roof lies 4 m beside its plan, where step 1 samples shadow instead of roof,
  3. roof-coloured pixels inside the slid plan (plus 1.25 m of eaves) and outside every drawn
     plan are the print. Nothing else is touched: paving that the picture really shows stays.
  4. small overexposed patches (white entrance canopies and the like, brightness over 215, under
     30 m2) within 3 m of the slid plan belong to the house as well. Grey paving is far darker
     and stays.
The print takes the colour of the ground around it (the mean within a few metres of whichever is
more common there, grass or paving), never of another print, a building, a shadow or a white roof.
Writes public/textures/<name>_68.webp and src/data/ground-imprint68.json (offset and area per building).
"""
import json,sys,os,math
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage,signal
Image.MAX_IMAGE_PIXELS=None
REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
SS=4            # sub-pixels per texture pixel
SIG=20.0        # colour spread of "roof-like", 0..255
EAVE=1.25       # metres
TEX=[('rs-ortho2024',-2016,-2016,2016,2016),('rs-ortho2024-west',-3276,-2016,-2016,2016),('rs-ortho2024-south',-3276,2016,2016,2205)]

def roof_model(px):
    """two colour centres of the roof (sunlit and shaded pitch)"""
    c=np.stack([np.percentile(px,25,axis=0),np.percentile(px,75,axis=0)])
    for _ in range(6):
        d=((px[:,None,:]-c[None])**2).sum(2);k=d.argmin(1)
        for j in range(2):
            if (k==j).sum()>3:c[j]=np.median(px[k==j],axis=0)
    return c

def measure(T,b,to_px,scale,check=None,pred=None):
    """-> (dx,dz in metres, coverage array at texture resolution, its origin) or None"""
    P=np.array([to_px(x,z) for x,z in b['p']]);m=1/scale            # metres per pixel
    R=min(6.0,2.0+.35*b['h']) if pred is None else 1.5+.08*b['h'];pad=int(math.ceil((R+3+(0 if pred is None else math.hypot(*pred)))/m))+1
    c0,r0=np.floor(P.min(0)).astype(int)-pad;c1,r1=np.ceil(P.max(0)).astype(int)+pad
    H,W=T.shape[:2]
    if c1<=0 or r1<=0 or c0>=W or r0>=H:return None
    c0,r0,c1,r1=max(c0,0),max(r0,0),min(c1,W),min(r1,H)
    if c1-c0<4 or r1-r0<4:return None
    crop=T[r0:r1,c0:c1];h,w=crop.shape[:2]
    big=np.asarray(Image.fromarray(crop.astype('uint8')).resize((w*SS,h*SS),Image.BILINEAR)).astype(np.float32)
    im=Image.new('L',(w*SS,h*SS),0);ImageDraw.Draw(im).polygon([((x-c0)*SS,(y-r0)*SS) for x,y in P],fill=1)
    F=np.asarray(im).astype(bool)
    if F.sum()<16*SS*SS:return None                                  # under about 16 m2 of picture
    k=max(1,int(round(1.0/m*SS)))                                    # one metre in sub-pixels
    py,px=(0,0) if pred is None else (int(round(pred[1]/m*SS)),int(round(pred[0]/m*SS)))   # predicted lean in sub-pixels
    F0=F if pred is None else ndimage.shift(F.astype(np.float32),(py,px),order=0)>.5
    core=ndimage.binary_erosion(F0,iterations=k)
    if core.sum()<40:core=F0
    if core.sum()<40:return None
    cen=roof_model(big[core])
    L=np.exp(-((big[:,:,None,:]-cen[None,None])**2).sum(3).min(2)/(2*SIG*SIG)).astype(np.float32)
    ring=ndimage.binary_dilation(F,iterations=2*k)&~F
    A=signal.fftconvolve(L,F[::-1,::-1].astype(np.float32),mode='same')/F.sum()
    B=signal.fftconvolve(L,ring[::-1,::-1].astype(np.float32),mode='same')/ring.sum()
    S=A-B
    cy,cx=(h*SS-1)//2,(w*SS-1)//2                                    # zero shift of mode='same' for the flipped kernel
    cy,cx=h*SS//2-(1-(h*SS)%2),w*SS//2-(1-(w*SS)%2)
    # locate zero shift exactly: correlate F with itself
    Z=signal.fftconvolve(F.astype(np.float32),F[::-1,::-1].astype(np.float32),mode='same');cy,cx=np.unravel_index(Z.argmax(),Z.shape)
    rmax=int(R/m*SS);yy,xx=np.mgrid[-rmax:rmax+1,-rmax:rmax+1]
    yy+=py;xx+=px
    ok=((yy-py)**2+(xx-px)**2<=rmax*rmax)&(cy+yy>=0)&(cy+yy<h*SS)&(cx+xx>=0)&(cx+xx<w*SS)
    sc=np.full(yy.shape,-9.0);sc[ok]=S[(cy+yy)[ok],(cx+xx)[ok]]-.01*np.hypot(yy-py,xx-px)[ok]*m/SS
    j=np.unravel_index(sc.argmax(),sc.shape);dy,dx=int(yy[j]),int(xx[j])
    s0=S[cy,cx];s1=S[cy+dy,cx+dx]
    if pred is None and (s1-s0<.03 or A[cy+dy,cx+dx]<.4):dy=dx=0    # no clear lean: only the eaves
    if pred is not None and A[cy+dy,cx+dx]<.4:return None            # the roof is not where its neighbours say
    Fs=ndimage.shift(F.astype(np.float32),(dy,dx),order=0)>.5
    M=ndimage.binary_dilation(Fs,iterations=max(1,int(round(EAVE/m*SS))))&(L>.35)
    lum=big@np.array([.299,.587,.114],np.float32)
    lab,cnt=ndimage.label((lum>215)&~F)
    if cnt:
        reach=ndimage.binary_dilation(Fs,iterations=int(round(3/m*SS)))
        size=ndimage.sum(np.ones_like(lab),lab,range(1,cnt+1));touch=ndimage.maximum(Fs|M,lab,range(1,cnt+1));inside=ndimage.minimum(reach,lab,range(1,cnt+1))
        keep=np.zeros(cnt+1,bool);keep[1:]=(size<30/(m/SS)**2)&(touch>0)&(inside>0)
        M=M|ndimage.binary_dilation(keep[lab],iterations=1)
    M=ndimage.binary_dilation(M,iterations=max(1,int(round(.6/m*SS))))    # the blurred rim of the print, 0.6 m
    if check is not None:check.update(big=big,F=F,Fs=Fs,L=L,M=M,S=sc,cen=cen,s=(dx*m/SS,dy*m/SS),gain=float(s1-s0),inside=float(A[cy+dy,cx+dx]))
    return dx*m/SS,dy*m/SS,M,(r0,c0,h,w),float(s1-s0),float(s1)   # ..., gain over no lean, contrast roof/surround

def run(name,x0,z0,x1,z1,plans,out):
    T=np.asarray(Image.open(f'{REPO}/public/textures/{name}.webp').convert('RGB')).astype(np.float32)
    H,W=T.shape[:2];sx,sz=W/(x1-x0),H/(z1-z0);scale=(sx+sz)/2
    to_px=lambda x,z:((x-x0)*sx,(z-z0)*sz)
    # every drawn plan at SS resolution would be huge; keep a full-resolution union at 1x4 strips instead
    U=Image.new('L',(W*2,H*2),0);d=ImageDraw.Draw(U)
    for b in plans:d.polygon([(to_px(x,z)[0]*2,to_px(x,z)[1]*2) for x,z in b['p']],fill=1)
    U2=np.asarray(U).astype(np.float32);built=(U2[0::2,0::2]+U2[1::2,0::2]+U2[0::2,1::2]+U2[1::2,1::2])/4   # share of each pixel under a building
    cov=np.zeros((H,W),np.float32);n=0
    first={b['i']:measure(T,b,to_px,scale) for b in plans}
    clear=[(b,first[b['i']]) for b in plans if first[b['i']] and first[b['i']][4]>=.1 and b['h']>=6 and (first[b['i']][0] or first[b['i']][1])]
    cxy=np.array([np.mean(b['p'],0) for b,_ in clear]);g=np.array([[r[0]/b['h'],r[1]/b['h']] for b,r in clear])
    for b in plans:
        r=first[b['i']]
        if len(clear)>=12:
            d=np.hypot(*(cxy-np.mean(b['p'],0)).T);near=np.argsort(d)[:12]
            if d[near[-1]]<600:
                pred=np.median(g[near],0)*b['h']
                r2=measure(T,b,to_px,scale,pred=tuple(pred))
                # the second reading stands where it sees more roof under the plan than the first
                if r2 is not None and (r is None or r2[5]>=r[5]-.02):r=r2
        if r is None:continue
        dx,dz,M,(r0,c0,h,w),gain,q=r
        a=M.reshape(h,SS,w,SS).mean((1,3))*(1-built[r0:r0+h,c0:c0+w])    # print outside every plan
        area=float(a.sum())/(scale*scale)
        if area<.5:continue
        cov[r0:r0+h,c0:c0+w]=np.maximum(cov[r0:r0+h,c0:c0+w],a);n+=1
        out[str(b['i'])]=[round(dx,2),round(dz,2),round(area,1)]
    # ground to copy from: no print, no building, no deep shadow, nothing overexposed
    lum=T@np.array([.299,.587,.114],np.float32)
    src=(ndimage.maximum_filter(cov,3)<.02)&(ndimage.maximum_filter(built,3)<.05)&(lum>45)&(lum<205)
    leaf=(T[...,1]-(.55*T[...,0]+.45*T[...,2]))/(lum+8)>.05          # the split the terrain shader makes
    def mean(mask,sig):
        w=ndimage.gaussian_filter(mask.astype(np.float32),sig)
        return np.stack([ndimage.gaussian_filter(T[...,k]*mask,sig) for k in range(3)],2)/np.maximum(w,1e-4)[...,None],w
    cg,wg=mean(src&leaf,3.0);cp,wp=mean(src&~leaf,3.0)
    fill=np.where((wg>=wp)[...,None],cg,cp);known=np.maximum(wg,wp)>.04
    idx=ndimage.distance_transform_edt(~known,return_distances=False,return_indices=True)   # wide prints: from their rim
    fill=fill[idx[0],idx[1]]
    N=T*(1-cov[...,None])+fill*cov[...,None]
    Image.fromarray(np.clip(np.round(N),0,255).astype('uint8')).save(f'{REPO}/public/textures/{name}_68.webp',quality=80,method=6)
    print(name,'buildings with a print',n,'painted m2',round(float(cov.sum())/(scale*scale)))
    return T,N,cov,to_px

if __name__=='__main__':
    plans=json.load(open(sys.argv[1]))
    if '--check' in sys.argv:
        ids=set(map(int,sys.argv[sys.argv.index('--check')+1:]));name,x0,z0,x1,z1=TEX[0]
        T=np.asarray(Image.open(f'{REPO}/public/textures/{name}.webp').convert('RGB')).astype(np.float32);sx=T.shape[1]/(x1-x0);to=lambda x,z:((x-x0)*sx,(z-z0)*sx)
        for b in plans:
            if b['i'] in ids:
                cx,cz=np.mean(b['p'],0);near=[q for q in plans if abs(q['p'][0][0]-cx)<250 and abs(q['p'][0][1]-cz)<250 and q['h']>=6]
                gs=[]
                for q in near:
                    r=measure(T,q,to,sx)
                    if r and r[4]>=.1 and (r[0] or r[1]):gs.append((math.hypot(q['p'][0][0]-cx,q['p'][0][1]-cz),r[0]/q['h'],r[1]/q['h']))
                gs=np.array(sorted(gs)[:12]);pred=np.median(gs[:,1:],0)*b['h']
                c={};r=measure(T,b,to,sx,c);c2={};r2=measure(T,b,to,sx,c2,pred=tuple(pred))
                print(b['i'],'h',b['h'],'first',c.get('s'),r and r[4:],'predicted',pred.round(2),'second',c2.get('s'),r2 and r2[4:])
                c=c2 if r2 is not None and (r is None or r2[5]>=r[5]-.02) else c
                if c:
                    g=c['big'].copy();g[c['M']&~c['F']]=(255,0,255);e=c['Fs']^ndimage.binary_erosion(c['Fs']);g[e]=(0,255,255);e=c['F']^ndimage.binary_erosion(c['F']);g[e]=(255,255,0)
                    Image.fromarray(np.concatenate([c['big'],g],1).astype('uint8')).resize((g.shape[1]*4,g.shape[0]*2),Image.NEAREST).save(os.environ.get('CHECK_DIR','.')+f'/chk_{b["i"]}.png')
        sys.exit()
    out={}
    for t in TEX:run(*t,plans,out)
    json.dump({'src':'scripts/nalezy68/ground_imprint.py: per building [lean east m, lean south m, painted m2] measured on the orthophoto mosaic 2024 (GKU, NLC, CC BY 4.0)','buildings':out},open(f'{REPO}/src/data/ground-imprint68.json','w'),separators=(',',':'))
    print('buildings',len(out))
