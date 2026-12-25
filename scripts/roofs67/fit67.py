# Roof of one footprint from the 0.5 m airborne height raster (DMP 1.0, flown 2019-2020).
# A roof is the upper envelope of parts; a part is the lower envelope of planes (flat, single
# pitch, gable, hip with a free ridge length = gable / half-hip / hip), optionally bounded by
# vertical faces. Same model as src/engine/roofFixes53.js; continues scripts/roofs53/rf3.py.
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_erosion, binary_dilation, label, uniform_filter
from scipy.optimize import least_squares
X0,Z0,P=-3300,-2060,.5;OFF=252.217

def frame(p):
    p=np.asarray(p,float);best=None;n=len(p)
    for i in range(n):
        d=p[(i+1)%n]-p[i];l=np.hypot(*d)
        if l<.3:continue
        u=d/l;v=np.array([-u[1],u[0]]);a=p@u;b=p@v
        ar=(a.max()-a.min())*(b.max()-b.min())
        if best is None or ar<best[0]-1e-9:best=(ar,u,v)
    return best[1],best[2],best[0]

def raster(p,pad=4):
    c=(np.asarray(p,float)-[X0,Z0])/P;a0=np.floor(c.min(0)).astype(int)-pad;a1=np.ceil(c.max(0)).astype(int)+pad+1
    I=Image.new('L',tuple(int(t) for t in a1-a0));ImageDraw.Draw(I).polygon([tuple(q) for q in c-a0],fill=1)
    return a0,a1,np.array(I)>0

class Roof:
    """cells of one footprint in its own frame (A along the longer side, B across)"""
    def __init__(s,p,dsm,dtm,green=None,shift=(0.,0.)):
        s.p=np.asarray(p,float);u,v,ar=frame(p);a=s.p@u;b=s.p@v;s.shift=shift;p=s.p+np.asarray(shift,float)
        if np.ptp(b)>np.ptp(a):u,v=v,-u
        s.u,s.v=u,v;s.ok=False
        a0,a1,M=raster(p);s.a0=a0;s.M=M
        if a0.min()<0 or a1[0]>=dsm.shape[1] or a1[1]>=dsm.shape[0]:return
        sl=(slice(a0[1],a1[1]),slice(a0[0],a1[0]))
        Z=np.asarray(dsm[sl],float)-OFF;G=np.asarray(dtm[sl],float)-OFF
        s.Z=Z;s.G=G;E=binary_erosion(M,iterations=1)
        if E.sum()<24:E=M
        s.E=E;fin=np.isfinite(Z)
        # roughness: canopies are not planar. second differences along both grid axes
        Zf=np.where(fin,Z,np.nanmedian(Z[fin]) if fin.any() else 0)
        lap=np.abs(Zf[1:-1,1:-1]-.25*(Zf[:-2,1:-1]+Zf[2:,1:-1]+Zf[1:-1,:-2]+Zf[1:-1,2:]))
        rough=np.zeros(Z.shape,bool);rough[1:-1,1:-1]=lap>.3
        dens=uniform_filter(rough.astype(float),5)
        s.tree=(dens>.42)
        s.green=np.asarray(green[sl])==1 if green is not None else np.zeros(Z.shape,bool)
        s.low=(Z-G)<1.5
        use=E&fin
        s.rr,s.cc=np.nonzero(use);s.n=len(s.rr)
        if s.n<24:return
        s.x=X0+(a0[0]+s.cc+.5)*P-shift[0];s.y=Z0+(a0[1]+s.rr+.5)*P-shift[1];s.z=Z[s.rr,s.cc]
        s.A=s.x*u[0]+s.y*u[1];s.B=s.x*v[0]+s.y*v[1]
        s.g=float(np.median(G[M&np.isfinite(G)]))
        s.istree=s.tree[s.rr,s.cc];s.isgreen=s.green[s.rr,s.cc];s.islow=s.low[s.rr,s.cc]
        s.keep=~s.istree&~s.islow
        s.area=float(M.sum()*P*P);s.L=float(np.ptp(s.p@u));s.W=float(np.ptp(s.p@v))
        s.ok=s.keep.sum()>=24

# ---- primitives. q = dict(t, ax, P, cut); ax 0: ridge along A, 1: ridge along B; cut = [(ax, sign, value)]: exists where sign*(coord-value)<=0
NP=dict(f=1,s=2,g=4,h=7)
def ST(r,q):
    return (r.B,r.A) if q['ax']==0 else (-r.A,r.B)   # S across (right-handed with T), T along the ridge
def prim(q,S,T,Pv=None):
    Pv=q['P'] if Pv is None else Pv;t=q['t']
    if t=='f':return Pv[0]+0*S
    if t=='s':return Pv[0]-Pv[1]*(S-q['s0'])
    g=np.minimum(Pv[0]-Pv[2]*(S-Pv[1]),Pv[0]+Pv[3]*(S-Pv[1]))
    if t=='g':return g
    return np.minimum(g,Pv[0]+Pv[4]*(Pv[6]-np.abs(T-Pv[5])))
def inside(r,q):
    m=np.ones(r.n,bool)
    for ax,sg,val in q.get('cut',[]):
        m&=sg*((r.A if ax==0 else r.B)-val)<=1e-9
    return m
def part_h(r,q,Pv=None):
    S,T=ST(r,q);h=prim(q,S,T,Pv)
    if q.get('cut'):h=np.where(inside(r,q),h,-1e3)
    return h
def height(r,parts):
    return np.max([part_h(r,q) for q in parts],0)
def bounds(q,r,sel):
    """ridge inside the cells of the part, ridge height near the highest returns"""
    t=q['t'];m=sel&inside(r,q)
    if m.sum()<3:m=sel
    z=r.z[m];S,T=ST(r,q);S=S[m];T=T[m];zl,zh=float(z.min())-.5,float(z.max())+1.5
    if t=='f':return [zl],[zh]
    if t=='s':return [zl-3,-1.2],[zh+3,1.2]
    lo=[zl,float(S.min()),.05,.05];hi=[zh,float(S.max()),1.5,1.5]
    if t=='h':lo+=[.1,float(T.min()),0];hi+=[1.9,float(T.max()),float(np.ptp(T))+1]
    return lo,hi
def refine(r,parts,sel,free=None,fs=.2):
    """joint robust least squares of the listed parts on cells sel"""
    free=list(range(len(parts))) if free is None else free
    x0=np.concatenate([parts[k]['P'] for k in free]);lo=[];hi=[]
    for k in free:
        a,b=bounds(parts[k],r,sel);lo+=a;hi+=b
    lo=np.array(lo);hi=np.array(hi);x0=np.clip(x0,lo+1e-6,hi-1e-6)
    fixed=[part_h(r,q)[sel] for k,q in enumerate(parts) if k not in free]
    base=np.max(fixed,0) if fixed else None
    STs=[ST(r,parts[k]) for k in free];ins=[inside(r,parts[k])[sel] for k in free];z=r.z[sel]
    def res(x):
        o=0;H=base
        for j,k in enumerate(free):
            n=NP[parts[k]['t']];h=prim(parts[k],STs[j][0][sel],STs[j][1][sel],x[o:o+n]);o+=n
            h=np.where(ins[j],h,-1e3);H=h if H is None else np.maximum(H,h)
        return H-z
    try:s=least_squares(res,x0,bounds=(lo,hi),loss='soft_l1',f_scale=fs,max_nfev=60)
    except Exception:return parts
    out=[dict(q) for q in parts];o=0
    for k in free:
        n=NP[parts[k]['t']];out[k]['P']=s.x[o:o+n].copy();o+=n
    return out
def mae(r,parts,sel):
    return float(np.mean(np.abs(r.z[sel]-height(r,parts)[sel]))) if sel.any() else 9.
RANK=dict(f=0,s=1,g=2,h=3)
def sane(parts):
    """no ridge made of two hip ends between near-vertical sides, no wall drawn as a roof plane"""
    for q in parts:
        Pv=q['P']
        if q['t']=='h' and max(Pv[2],Pv[3])>1.25*Pv[4]+.15:return False
        if q['t'] in 'gh' and (max(Pv[2],Pv[3])>1.45 or max(Pv[2],Pv[3])>6*min(Pv[2],Pv[3])+.3):return False
        if q['t']=='s' and abs(Pv[1])>1.15:return False
    return True
def single(r,sel,cut=None,types='fsgh'):
    """best single primitive on cells sel; simplest one that is about as good as the best"""
    cut=cut or [];out=[];z=r.z[sel]
    if sel.sum()<8:return None
    hi=float(np.percentile(z,95));med=float(np.median(z))
    if 'f' in types:out.append(dict(t='f',ax=0,P=np.array([med]),cut=cut))
    for ax in (0,1):
        q0=dict(ax=ax);S,T=ST(r,q0);S=S[sel];T=T[sel];s0,s1=S.min(),S.max();w=s1-s0;tm=(T.min()+T.max())/2;half=(T.max()-T.min())/2
        if w<1.:continue
        if 's' in types:
            A=np.c_[np.ones(len(z)),-(S-(s0+s1)/2)];c,*_=np.linalg.lstsq(A,z,rcond=None)
            out.append(dict(t='s',ax=ax,s0=float((s0+s1)/2),P=np.array([c[0],c[1]]),cut=cut))
        if w<2.5 or not('g' in types or 'h' in types):continue
        best=None
        for k in np.linspace(.2,.8,13):
            sm=s0+k*w;A=np.c_[np.ones(len(z)),-np.maximum(S-sm,0),-np.maximum(sm-S,0)];c,*_=np.linalg.lstsq(A,z,rcond=None)
            e=np.abs(z-A@c).mean()
            if best is None or e<best[0]:best=(e,sm,c)
        e,sm,c=best
        if c[1]<.03 or c[2]<.03:
            c=[float(np.percentile(z,98)),.3,.3];sm=(s0+s1)/2
        g=dict(t='g',ax=ax,P=np.array([c[0],sm,c[1],c[2]]),cut=cut)
        if 'g' in types:out.append(g)
        if 'h' in types and half>1.5:
            sl=float(max(c[1],c[2]))
            for run in (min(half*.9,w/2),min(half*.9,w/4),.8):
                out.append(dict(t='h',ax=ax,P=np.array([c[0],sm,c[1],c[2],sl,tm,half-run]),cut=cut))
        if 'h' in types and half>1.5:
            # a hip does not need a good gable to start from (pyramids)
            p98,p5=float(np.percentile(z,98)),float(np.percentile(z,5));sl=float(np.clip((p98-p5)/(w/2),.15,1.4))
            out.append(dict(t='h',ax=ax,P=np.array([p98+.1,(s0+s1)/2,sl,sl,sl,tm,max(half-w/2,0.)]),cut=cut))
    fits=[]
    for q in out:
        q=refine(r,[q],sel)[0];q['mae']=mae(r,[q],sel)
        # a ridge is not made of two hip ends between near-vertical sides
        if not sane([q]):continue
        fits.append(q)
    if not fits:return None
    best=min(q['mae'] for q in fits)
    for q in sorted(fits,key=lambda q:(RANK[q['t']],q['mae'])):
        tol=best*1.15+.025
        if q['t']=='g':tol=best*1.1+.02
        if q['mae']<=tol:return q
    return min(fits,key=lambda q:q['mae'])

def overlay(r,parts,sel,maxn=2):
    """parts that stand above the others: cross gables, wings with their own ridge, dormers"""
    for _ in range(maxn):
        res=r.z-height(r,parts);e0=mae(r,parts,sel)
        img=np.zeros(r.M.shape,bool);hi=sel&(res>.35);img[r.rr[hi],r.cc[hi]]=True
        lab,n=label(img,structure=np.ones((3,3)))
        if not n:break
        sizes=np.bincount(lab.ravel())[1:];done=False
        for j in np.argsort(-sizes)[:2]:
            if sizes[j]<10:break
            comp=binary_dilation(lab==j+1,iterations=2);inc=comp[r.rr,r.cc]&sel;core=(lab==j+1)[r.rr,r.cc]
            if r.isgreen[core].mean()>.5:continue
            cand=[]
            for ax in (0,1):
                q0=dict(ax=ax);S,T=ST(r,q0);Sc,Tc=S[core],T[core]
                cuts=[]
                # ends of the part along its ridge, kept only where they lie inside the plan
                Tall=T[sel];tax=0 if ax==0 else 1
                # T equals A for ax 0 and B for ax 1
                for val,sg in ((Tc.min()-.5,-1),(Tc.max()+.5,1)):
                    if (sg>0 and val<Tall.max()-1.) or (sg<0 and val>Tall.min()+1.):cuts.append((tax,sg,float(val)))
                top=float(np.percentile(r.z[core],90));sm=float(Sc.mean())
                wS=max(float(np.ptp(Sc)),1.)
                cand.append(dict(t='g',ax=ax,P=np.array([top+.1,sm,.7,.7]),cut=cuts))
                # flat / single pitch need bounds across as well
                sax=1 if ax==0 else 0;c2=list(cuts)
                for val,sg in ((Sc.min()-.5,-1),(Sc.max()+.5,1)):
                    sgn=sg if ax==0 else -sg   # S = B for ax 0, S = -A for ax 1
                    v=val if ax==0 else -val
                    c2.append((sax,sgn,float(v)))
                if ax==0:
                    cand.append(dict(t='f',ax=0,P=np.array([float(np.median(r.z[core]))]),cut=c2))
                A_=np.c_[np.ones(core.sum()),-(Sc-sm)];c,*_=np.linalg.lstsq(A_,r.z[core],rcond=None)
                cand.append(dict(t='s',ax=ax,s0=sm,P=np.array([c[0],c[1]]),cut=c2))
            best=None
            for q in cand:
                trial=refine(r,parts+[q],sel,free=[len(parts)]);trial=refine(r,trial,sel);e=mae(r,trial,sel)
                hs=[part_h(r,t) for t in trial];own=(np.argmax(hs,0)==len(parts))&sel
                if own.sum()<8 or not sane(trial):continue
                eo=float(np.mean(np.abs(r.z[own]-hs[-1][own])))
                if eo>.22:continue
                pen=e+(.012 if q['t']=='g' else 0)
                if best is None or pen<best[0]:best=(pen,e,trial,int(own.sum()))
            if best and e0-best[1]>=max(.02,.08*e0):
                parts=best[2];parts[-1]['own']=best[3];done=True;break
        if not done:break
    return parts

def split(r,sel,cut):
    """best division of the cells by one line across each axis of the frame"""
    out=[];n=sel.sum()
    for ax in (0,1):
        best=None
        C=(r.A if ax==0 else r.B);c0,c1=C[sel].min(),C[sel].max()
        for t in np.arange(c0+2.,c1-1.99,1.):
            a=sel&(C<t);b=sel&(C>=t)
            if a.sum()<16 or b.sum()<16:continue
            e=0
            for m in (a,b):
                z=r.z[m];x=np.c_[np.ones(m.sum()),r.A[m]-r.A[m].mean(),r.B[m]-r.B[m].mean()]
                c,*_=np.linalg.lstsq(x,z,rcond=None);e1=np.abs(z-x@c).mean()
                for ax2 in (0,1):
                    S=(r.B if ax2==0 else r.A)[m];s0,s1=S.min(),S.max()
                    if s1-s0<2.5:continue
                    for k in (.3,.4,.5,.6,.7):
                        sm=s0+k*(s1-s0);A_=np.c_[np.ones(len(z)),-np.maximum(S-sm,0),-np.maximum(sm-S,0)];cc,*_=np.linalg.lstsq(A_,z,rcond=None)
                        if cc[1]>.03 and cc[2]>.03:e1=min(e1,np.abs(z-A_@cc).mean())
                e+=e1*m.sum()
            e/=n
            if best is None or e<best[0]:best=(e,ax,float(t))
        if best:out.append(best)
    return out

def solve(r,sel,cut,depth):
    q=single(r,sel,cut)
    if q is None:return None
    parts=overlay(r,[q],sel);e=mae(r,parts,sel);best=(e,parts)
    if depth>0 and e>.14 and sel.sum()>=60:
        for e0,ax,t in split(r,sel,cut):
            if e0>e*.85:continue
            C=(r.A if ax==0 else r.B)
            pa=solve(r,sel&(C<t),cut+[(ax,1,t)],depth-1);pb=solve(r,sel&(C>=t),cut+[(ax,-1,t)],depth-1)
            if pa and pb and len(pa)+len(pb)<=5:
                two=refine(r,pa+pb,sel);e2=mae(r,two,sel)
                if not sane(two):two=pa+pb;e2=mae(r,two,sel)
                # every further part has to pay for itself
                if e2<e*.78 and e-e2>.04 and e2+.015*(len(two)-len(parts))<best[0]:best=(e2+.015*(len(two)-len(parts)),two)
    return best[1]

def kind(r,q):
    """sedlová / polvalbová / valbová / pultová / plochá for one part"""
    t=q['t']
    if t=='f':return 'plocha'
    if t=='s':return 'plocha' if abs(q['P'][1])<.06 else 'pultova'
    if t=='g':return 'sedlova'
    S,T=ST(r,q);m=inside(r,q)&r.keep
    if not m.any():return 'sedlova'
    Pv=q['P'];ends=[]
    for te in (T[m].min()-.25,T[m].max()+.25):
        drop=Pv[4]*(abs(te-Pv[5])-Pv[6])   # how far the end plane cuts below the ridge at the wall
        full=max(Pv[2]*(S[m].max()-Pv[1]),Pv[3]*(Pv[1]-S[m].min()))
        ends.append(0 if drop<.35 else 2 if drop>.75*full else 1)
    if max(ends)==0:return 'sedlova'
    if min(ends)==2:return 'valbova'
    return 'polvalbova'

def est_shift(p,dsm,dtm,K=6):
    """offset [dx,dz] of the building seen by the scan against the plan (plans are up to a few metres off)"""
    a0,a1,M=raster(p,pad=3)
    if a0.min()<K+2 or a1[0]>=dsm.shape[1]-K-2 or a1[1]>=dsm.shape[0]-K-2 or M.sum()<24:return (0.,0.),None
    sl=(slice(a0[1]-K,a1[1]+K),slice(a0[0]-K,a1[0]+K))
    big=np.nan_to_num(np.asarray(dsm[sl],float)-np.asarray(dtm[sl],float),nan=0);inn=binary_erosion(M,iterations=1)
    if inn.sum()<12:inn=M
    hi=big>max(2.,.55*float(np.median(big[K:-K,K:-K][M])));h,w=M.shape;sc={}
    for dz in range(-K,K+1):
        for dx in range(-K,K+1):
            if dx*dx+dz*dz>K*K:continue
            sc[(dx,dz)]=float(hi[K+dz:K+dz+h,K+dx:K+dx+w][inn].mean())
    top=max(sc.values());i0=sc[(0,0)]
    if i0>=.97*top or top<.6:return (0.,0.),dict(inside0=i0,inside=i0)
    d,v,k=min((np.hypot(*k),-v,k) for k,v in sc.items() if v>=.97*top)
    return (k[0]*.5,k[1]*.5),dict(inside0=i0,inside=-v)

def fit(p,dsm,dtm,green=None,shift=None):
    info=None
    if shift is None:shift,info=est_shift(p,dsm,dtm)
    r=Roof(p,dsm,dtm,green,shift)
    if not r.ok:return None,r
    sel=r.keep.copy()
    q=single(r,sel)
    # returns far above the first surface are aerials, wires and branches
    res=r.z-height(r,[q]);spike=(res>1.6)&(r.isgreen|(res>3.))
    if spike.mean()<.3:sel&=~spike
    parts=solve(r,sel,[],2)
    if parts is None:return None,r
    H=height(r,parts);res=r.z-H
    out=dict(parts=parts,n=int(sel.sum()),cells=int(r.n),mae=float(np.abs(res[sel]).mean()),rms=float(np.sqrt((res[sel]**2).mean())),
             p90=float(np.percentile(np.abs(res[sel]),90)),maeAll=float(np.abs(res).mean()),
             tree=float(r.istree.mean()),green=float(r.isgreen.mean()),low=float(r.islow.mean()),spike=float((~sel&r.keep).mean()),
             hi=float((res[sel]>.8).mean()),lo=float((res[sel]<-.8).mean()),shift=[float(shift[0]),float(shift[1])],reg=info,g=r.g,area=r.area,L=r.L,W=r.W)
    return out,r

def export(r,q,base):
    """a part in the form of roof-fixes53.json; heights above base"""
    u,v=r.u,r.v;t=q['t'];Pv=q['P']
    if q['ax']==0:a=u;n=v          # T along u, S along v
    else:a=v;n=-u                  # T along v, S along -u
    cm=np.array([r.A[r.keep].mean(),r.B[r.keep].mean()])
    if t=='f':o=cm[0]*u+cm[1]*v;d=dict(t='f',o=o,y=Pv[0])
    elif t=='s':
        # centre of the cells along the ridge direction, s0 across
        T=ST(r,q)[1];tc=float(T[r.keep].mean());o=a*tc+n*q['s0'];sl=float(Pv[1])
        d=dict(t='s',o=o,a=a if sl>=0 else -a,y=Pv[0],s=[abs(sl),abs(sl)])
    else:
        T=ST(r,q)[1];m=inside(r,q)&r.keep;tc=float(Pv[5]) if t=='h' else float(T[m].mean() if m.any() else T.mean())
        o=a*tc+n*Pv[1];d=dict(t=t,o=o,a=a,y=Pv[0],s=[float(Pv[2]),float(Pv[3])])
        if t=='h':d['hip']=[float(Pv[4]),float(Pv[6])]
    o=d['o'];d['o']=[round(float(o[0]),2),round(float(o[1]),2)];d['y']=round(float(d['y']-base),2)
    if 'a' in d:d['a']=[round(float(d['a'][0]),4),round(float(d['a'][1]),4)]
    if 's' in d:d['s']=[round(x,3) for x in d['s']]
    if 'hip' in d:d['hip']=[round(d['hip'][0],3),round(d['hip'][1],2)]
    if q.get('cut'):
        cuts=[]
        for ax,sg,val in q['cut']:
            nrm=(u if ax==0 else v)*sg;cuts.append([round(float(nrm[0]),4),round(float(nrm[1]),4),round(float(sg*val-nrm@np.array(o)),2)])
        d['cut']=cuts
    return d
