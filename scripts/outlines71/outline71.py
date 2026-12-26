# lidar outline against plan for all houses and small buildings
import sys,json,numpy as np,cv2,pickle,time
from multiprocessing import Pool
from scipy import ndimage as nd
W='/tmp/claude-0/s/895844480482/scratchpad/work/';O='/tmp/claude-0/s/895844480482/scratchpad/ag/obrysy.out/'
N=np.load(W+'ndsm.npy',mmap_mode='r');D=np.load(W+'dsm.npy',mmap_mode='r');GR=np.load(O+'../strechy7.out/green.npy',mmap_mode='r')
M=[b for b in json.load(open(O+'mA.json')) if b.get('p') and b.get('partOf') is None]
X0,Z0=-3300,-2060;NR,NC=N.shape
CX=np.array([[min(q[0] for q in b['p']),min(q[1] for q in b['p']),max(q[0] for q in b['p']),max(q[1] for q in b['p'])] for b in M])
def rast(p,x0,z0,n,m,S=4):
    # share of each 0.5 m cell inside
    a=np.zeros((m*S,n*S),np.uint8);cv2.fillPoly(a,[np.round((np.array(p)-[x0,z0])*2*S-.5).astype(np.int32)],1)
    return a.reshape(m,S,n,S).mean((1,3))
def tile(x0,z0,x1,z1):
    c0=int(round((x0-X0)*2));r0=int(round((z0-Z0)*2));n=int(round((x1-x0)*2));m=int(round((z1-z0)*2))
    if c0<0 or r0<0 or c0+n>NC or r0+m>NR:return None
    s=np.s_[r0:r0+m,c0:c0+n];h=np.nan_to_num(np.array(N[s],np.float32),nan=0);d=np.array(D[s],np.float32);g=np.array(GR[s])==1
    return h,d,g,n,m
def roofmask(h,d,g):
    d=np.nan_to_num(d,nan=0);lap=np.abs(cv2.Laplacian(d,cv2.CV_32F)/4)
    rough=cv2.blur((lap>.3).astype(np.float32),(5,5))
    tree=(rough>.42)|(g&(rough>.25))
    return h>2.0,tree
_r=np.arange(-2,3,dtype=np.float32);_one=np.ones(5,np.float32)
def planar(d,lim=.10):
    """cell lies in a 5x5 window (centred up to 2 cells away) that is flat to lim (rms) and not a wall"""
    z=np.nan_to_num(d-np.nanmedian(d)).astype(np.float64);f=lambda a,kx,ky:cv2.sepFilter2D(a,cv2.CV_64F,kx,ky,borderType=cv2.BORDER_REPLICATE)
    s=f(z,_one,_one);sx=f(z,_r,_one);sy=f(z,_one,_r);q=f(z*z,_one,_one)
    res=np.maximum(q-s*s/25-sx*sx/50-sy*sy/50,0);g=np.hypot(sx,sy)/50*2
    ok=(np.sqrt(res/25)<lim)&(g<1.5)
    return cv2.dilate(ok.astype(np.uint8),np.ones((5,5),np.uint8))>0,g
def region(k,pad=9,full=False):
    b=M[k];p=b['p'];x0,z0,x1,z1=CX[k];x0=np.floor(x0)-pad;z0=np.floor(z0)-pad;x1=np.ceil(x1)+pad;z1=np.ceil(z1)+pad
    t=tile(x0,z0,x1,z1)
    if t is None:return None
    h,d,g,n,m=t;hi=h>1.9;pl,_=planar(d)
    P=rast(p,x0,z0,n,m)>.5
    if P.sum()<16:return None
    near=np.flatnonzero((CX[:,0]<x1)&(CX[:,2]>x0)&(CX[:,1]<z1)&(CX[:,3]>z0));oth=np.zeros((m,n),bool)
    for j in near:
        if j!=k:oth|=rast(M[j]['p'],x0,z0,n,m)>.5
    oth&=~P
    dp=nd.distance_transform_edt(~P);do=nd.distance_transform_edt(~oth) if oth.any() else np.full(P.shape,99.)
    ker=np.ones((3,3),np.uint8);op=lambda a:cv2.morphologyEx(a.astype(np.uint8),cv2.MORPH_OPEN,ker)>0
    ga=cv2.blur(g.astype(np.float32),(5,5))
    roof=op(hi&pl&(ga<.4))
    # roof seen by the scan less the eave and the smear of the raster (1 m), nothing off towards a neighbour
    er=cv2.erode((roof|(oth&hi)|(P&hi)).astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))>0
    # continuous roof: no jump of more than 1 m between cells
    Z=np.nan_to_num(d);jump=np.zeros(P.shape,bool)
    mis=op(er&roof&~oth&(dp<=do)&~P)
    eave=float(np.percentile(h[P&hi],15)) if (P&hi).any() else 0
    big=mis&(h>=eave-.8);low=mis&~big;big=op(big);low=op(low)
    L,nl=nd.label(big|(P&hi));k2=np.zeros(nl+1,bool);k2[np.unique(L[P&hi])]=True;k2[0]=False;big&=k2[L]
    exc=op(P&(h<1.3))
    return dict(P=P,oth=oth,h=h,d=d,big=big,low=low,exc=exc,hi=hi,roof=roof,eave=eave,x0=x0,z0=z0,g=g)
def run(k):
    r=region(k)
    if r is None:return M[k]['i'],None
    P=r['P'];h=r['h'];big=r['big'];low=r['low']
    return M[k]['i'],dict(A=P.sum()/4,mis=big.sum()/4,low=low.sum()/4,exc=r['exc'].sum()/4,dh=float(np.median(h[big])) if big.any() else 0,hP=float(np.median(h[P])),eave=r['eave'])
if __name__=='__main__':
    t0=time.time()
    ids=[k for k,b in enumerate(M) if b['c'] in ('house','garage','ancillary','shed')]
    with Pool(3) as P:R=dict(P.imap_unordered(run,ids,64))
    json.dump({str(k):v for k,v in R.items()},open(O+'cmpA.json','w'));C={b['i']:b['c'] for b in M}
    for c in ('house','garage','ancillary','shed'):
        v=[r for i,r in R.items() if r and C[i]==c];
        if not v:continue
        mis=[r for r in v if r['mis']>8 and r['mis']>.12*r['A']];ex=[r for r in v if r['exc']>8 and r['exc']>.12*r['A']]
        print(c,'nizke',sum(1 for r in v if r['low']>8 and r['low']>.12*r['A']),len(v),'chýba',len(mis),'prebýva',len(ex),'oboje',sum(1 for r in mis if r['exc']>8 and r['exc']>.12*r['A']))
    print(time.time()-t0)
