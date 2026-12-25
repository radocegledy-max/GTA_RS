import numpy as np,json,sys,collections
from scipy import ndimage as nd
from scipy.spatial import cKDTree
O=sys.argv[1];W='/tmp/claude-0/s/895844480482/scratchpad/work'
X0,Z0,NC,NR,P=-3300,-2060,11264,9216,.5
Nm=np.load(W+'/ndsm.npy',mmap_mode='r');B=np.load(O+'/bld.npy',mmap_mode='r');RD=np.load(O+'/road.npy',mmap_mode='r');SW=np.load(O+'/sw.npy',mmap_mode='r')
FE=np.load(O+'/fence.npy',mmap_mode='r');WT=np.load(O+'/water.npy',mmap_mode='r');BH=np.load(O+'/bh.npy',mmap_mode='r');rgb=np.load(O+'/rgb.npy',mmap_mode='r')
T=json.load(open(O+'/audit.json'))
OLD={'plaza','amph','city','sobotka','extra','g90'}
def ji(x,z):return int((z-Z0)/P),int((x-X0)/P)
K=16
yy,xx=np.mgrid[-K:K+1,-K:K+1];DD=np.hypot(yy,xx)*P
def win(x,z):
    j,i=ji(x,z)
    if not(K<=j<NR-K and K<=i<NC-K):return None
    s=(slice(j-K,j+K+1),slice(i-K,i+K+1))
    n=np.nan_to_num(np.array(Nm[s])).clip(0,60);b=np.array(B[s]);nb=np.where(nd.binary_dilation(b),0,n)
    return dict(n=n,b=b,nb=nb,rd=np.array(RD[s]),sw=np.array(SW[s]),fe=np.array(FE[s]),wt=np.array(WT[s]),bh=np.array(BH[s])/4.,rgb=np.array(rgb[s]).astype('f4'))
def crownR(nb,pk):
    for r in np.arange(1,7.1,.5):
        m=np.abs(DD-r)<.3
        if np.mean(nb[m]<.5*pk)>.5:return float(r)
    return 7.5
def hmax(nb,r):return float(nb[DD<=r].max())
def free(w):return (~w['b'])&(w['rd']==0)&(~w['sw'])&(w['wt']<2)&(~nd.binary_dilation(w['fe']))
def nearest_free(w,maxd,need_canopy=0):
    f=free(w)&(DD<=maxd)
    if need_canopy:f&=w['nb']>=need_canopy
    if not f.any():return None
    d=np.where(f,DD,99);k=np.unravel_index(d.argmin(),d.shape);return (k[1]-K)*P,(k[0]-K)*P,float(d.min())
def kfac(t):  # rendered crown radius per metre of height at w=1
    if t['s']=='g90':return None
    return .437
def rv(t,h,w):
    if t['s']=='g90':
        return 1.2*min(3.4,.24*h)*1.05*w if t.get('c') else 1.15*min(4.8,.36*h)*w
    return .437*h*w
def wfor(t,h,R):
    return R/rv(t,h,1.0)
C=np.load(W+'/treecand.npy');C=C[C[:,2]>=3.5];CK=cKDTree(C[:,:2])
allxy=np.array([[t['x'],t['z']] for t in T]);AK=cKDTree(allxy)
taken=set();log=collections.Counter();res=[]
def claimed(pi,self_idx):
    if pi in taken:return True
    for q in AK.query_ball_point(C[pi,:2],2.5):
        if q!=self_idx:return True
    return False
for n,t in enumerate(T):
    if t.get('out') or t.get('sv') or t['s'] not in OLD|{'aer'}:continue
    x,z,h,w=t['x'],t['z'],t['h'],t.get('w',1);act=[];why=[];pkh=None
    old=t['s'] in OLD
    wn=win(x,z)
    if wn is None:continue
    # ---- (2) presence / position under canopy (old lists only; aerial trees were placed on lidar peaks)
    if old:
        offc=t['h3']<2 or t['h1']<.5*t['h3']
        if offc:
            best=None
            for pi in CK.query_ball_point([x,z],4.5):
                if claimed(pi,n):continue
                d=np.hypot(C[pi,0]-x,C[pi,1]-z)
                if best is None or d<best[0]:best=(d,pi)
            if best:
                pi=best[1];taken.add(pi);x,z=float(C[pi,0]),float(C[pi,1]);h=round(float(C[pi,2]),1);pkh=h;act.append('move');why.append(f"off-crown lidar {t['h1']}/{t['h3']} m -> peak {C[pi,2]:.1f} m at {best[0]:.1f} m")
                wn=win(x,z)
            elif t['h2']<2:
                res.append(dict(n=n,act=['remove'],why=[f"lidar max {t['h3']} m within 3 m, ortho green {t['g']}"]));log[t['s']+' remove']+=1;continue
    nb=wn['nb'];h1,h2=hmax(nb,1.0),hmax(nb,2.0)
    # ---- (1) obstacles under the trunk
    c=wn['rd'][K,K];bad=wn['b'][K,K] or c in(1,2,3,4,5) or wn['sw'][K,K] or wn['wt'][K,K]==3
    if bad:
        hard=wn['b'][K,K] or c in(1,5) or wn['wt'][K,K]==3;riv=wn['wt'][K,K]==3
        q=nearest_free(wn,(6.0 if riv else 3.0) if hard else 1.6,need_canopy=2.0) or (nearest_free(wn,3.0) if hard and not riv else None)
        kind='building' if wn['b'][K,K] else {1:'road',2:'pedestrian street',3:'cycleway',4:'path',5:'railway'}.get(int(c),'river' if wn['wt'][K,K]==3 else 'sidewalk')
        if q:
            x+=q[0];z+=q[1];act.append('move');why.append(f"trunk on {kind}, shifted {q[2]:.1f} m to free ground");wn=win(x,z);nb=wn['nb'];h1,h2=hmax(nb,1.0),hmax(nb,2.0)
        elif hard:
            res.append(dict(n=n,act=['remove'],why=[f"trunk on {kind}, no free ground under canopy nearby"]));log[t['s']+' remove(obst)']+=1;continue
        else:why.append(f"trunk on {kind}, no free ground within 1.6 m - kept");log[t['s']+' kept on '+kind]+=1
    # fence
    fd=np.where(wn['fe'],DD,99).min()
    if fd<.45:
        f=free(wn)&(DD<=1.3)&(nd.distance_transform_edt(~wn['fe'])*P>=.7)
        if f.any():
            sc=np.where(f,nd.uniform_filter(nb,5)-DD,-99);k=np.unravel_index(sc.argmax(),sc.shape);x+=(k[1]-K)*P;z+=(k[0]-K)*P
            act.append('move');why.append(f"trunk {fd:.1f} m from fence line, shifted {DD[k]:.1f} m");wn=win(x,z);nb=wn['nb'];h1,h2=hmax(nb,1.0),hmax(nb,2.0)
    # ---- (3) height
    if old and pkh is None:
        if h2>=2 and h>1.3*h2:act.append('height');why.append(f"height {h} m vs lidar {h2:.1f} m");h=round(h2,1)
        elif h1>=3 and h<.7*h1 and wn['bh'][DD<=2.5].max()<h1-1:act.append('height');why.append(f"height {h} m vs lidar {h1:.1f} m");h=round(h1,1)
    # ---- (3) crown width
    R=crownR(nb,max(min(h2,h) if h2>=2 else h2,1e-3))
    if old and R<7 and h2>=2:
        cur=rv(t,h,w)
        if abs(cur-R)/R>.3:
            w2=float(np.clip(wfor(t,h,R),.35,1.6))
            if abs(w2-w)>.05:act.append('width');why.append(f"crown radius {cur:.1f} m vs lidar {R:.1f} m");w=round(w2,2)
    # ---- (1) crown through a wall / roof not covered by canopy on the orthophoto
    cur=rv(t,h,w);dBm=np.where(wn['b'],DD,99);dB=float(dBm.min())
    if dB<cur-1.0:
        m=wn['b']&(DD<=cur)
        bhm=float(np.median(wn['bh'][m]))
        r_,g_,b_=wn['rgb'][...,0],wn['rgb'][...,1],wn['rgb'][...,2];gi=(2*g_-r_-b_)/(r_+g_+b_+1)
        gf=float((gi[m]>.07).mean())
        if bhm>.4*h and gf<.3 and m.sum()>=6:
            w2=float(np.clip(w*(dB+.7)/cur,.35,1.6))
            if w2<w-.05:act.append('width');why.append(f"crown {cur:.1f} m reaches {cur-dB:.1f} m into building {bhm:.1f} m high, roof green fraction {gf:.2f}");w=round(w2,2)
    if act:
        res.append(dict(n=n,act=act,why=why,x=round(x,2),z=round(z,2),h=h,w=w))
        for a in set(act):log[t['s']+' '+a]+=1
    t['fx'],t['fz'],t['fh'],t['fw']=x,z,h,w
json.dump(res,open(O+'/decisions.json','w'))
for k in sorted(log):print(k,log[k])
print('trees changed',len(res))
