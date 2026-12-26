# python3 fit77.py STATE OUT.pkl [id...] – a plain roof for every building whose model roof carries steps (find77.py) or a
# corner/patch far from the scan. The forms tried: single pitch, saddle, hip and half-hip (free ridge length) over the whole
# plan; a main roof with one or two cross wings that end on its ridge (L, T and cross plans); a flatter skirt under one of
# the slopes; the same with an annex of its own height split off along a line of the plan. All are upper envelopes of the
# parts of roofFixes53.js, so slopes meet in valleys; a vertical face can only stand along a split.
import sys,os,json,pickle,copy,numpy as np,shapely,signal
sys.path.insert(0,os.path.abspath(__file__).rsplit('/',2)[0]+'/roofs67');sys.path.insert(0,os.path.abspath(__file__).rsplit('/',1)[0])
import lib67,fit67,planes67b
from fit67 import refine,single,part_h,height,ST,sane
from scipy.ndimage import label
from shapely.geometry import Polygon

def score(r,parts,sel):
    return float(np.minimum(np.abs(r.z[sel]-height(r,parts)[sel]),1.).mean())
def recut(parts):
    """wings and skirts end on the ridge of the roof they lean on"""
    for q in parts:
        if 'on' in q:
            m=parts[q['on']]['P'][1];ax=parts[q['on']]['ax']
            # ax 0: S=B; ax 1: S=-A
            fixed=[c for c in q['cut'] if not (len(c)>3)]
            q['cut']=fixed+[((1,-q['sd'],float(m),'r') if ax==0 else (0,q['sd'],float(-m),'r'))]
    return parts
def inside(r,q):
    m=np.ones(r.n,bool)
    for c in q.get('cut',[]):m&=c[1]*((r.A if c[0]==0 else r.B)-c[2])<=1e-9
    return m
fit67.inside=inside
def tune(r,parts,sel):
    for _ in range(2):
        parts=recut(refine(r,[dict(q) for q in parts],sel))
    return parts
def wings(r,parts,sel,cut,maxn=3):
    """greedy: cross wings and skirts on the main part (parts[0])"""
    out=[parts]
    for n in range(maxn):
        base=out[-1];H=height(r,base);e0=float(np.minimum(np.abs(r.z-H),1.)[sel].mean());m=base[0]
        if m['t'] not in 'gh':break
        S,T=ST(r,m);yr,sm=m['P'][0],m['P'][1];ms=(m['P'][2]+m['P'][3])/2;cand=[]
        t0,t1=T[sel].min(),T[sel].max();z=r.z
        for sd in (1,-1):
            side=sd*(S-sm)>0
            if (side&sel).sum()<20:continue
            for tc in np.arange(t0+.75,t1-.7,max(.5,(t1-t0)/22)):
                for dy in (0,-.5,-1.1,-1.9):
                    for sl in {round(ms,2),.6,.9}:
                        h=yr+dy-sl*np.abs(T-tc);Hn=np.where(side,np.maximum(H,h),H)
                        cand.append((np.minimum(np.abs(z-Hn),1.)[sel].mean(),'w',sd,tc,yr+dy,sl))
            w=np.abs(S-sm)[side&sel].max()
            for k in (.35,.5,.65,.8):
                for s2 in (.05,.2,.35):
                    slope=m['P'][2] if sd>0 else m['P'][3];ye=yr-slope*k*w
                    h=ye-s2*(np.abs(S-sm)-k*w);Hn=np.where(side,np.maximum(H,h),H)
                    cand.append((np.minimum(np.abs(z-Hn),1.)[sel].mean(),'s',sd,k*w,ye+s2*k*w,s2))
        if not cand:break
        cand.sort(key=lambda c:c[0]);best=None;seen=[]
        for e,kd,sd,a,y,sl in cand:
            if len(seen)>=4:break
            if any(k==(kd,sd) and abs(a-b)<1.2 for k,b in seen):continue
            seen.append(((kd,sd),a))
            if e>e0+.02:break
            ax=1-m['ax']
            if kd=='w':
                # T of the main = S of the wing up to sign: ax0 T=A, S(ax1)=-A; ax1 T=B, S(ax0)=B
                s_=-a if m['ax']==0 else a;q=dict(t='g',ax=ax,P=np.array([y,s_,sl,sl]),on=0,sd=sd,cut=list(cut),kind='w')
            elif m['t']=='g':q=dict(t='s',ax=m['ax'],s0=float(sm),P=np.array([y,sl*sd]),on=0,sd=sd,cut=list(cut),kind='s')
            else:
                # under a hip the skirt runs round the corner with it
                c_=m['P'][4];q=dict(t='h',ax=m['ax'],P=np.array([y,float(sm),sl,sl,c_,m['P'][5],m['P'][6]+(yr-y)/c_]),on=0,sd=sd,cut=list(cut),kind='s')
            t=tune(r,recut([dict(p) for p in base]+[q]),sel)
            own=(np.argmax([part_h(r,p) for p in t],0)==len(t)-1)&sel
            if own.sum()<8 or not sane(t):continue
            w=t[-1]
            if kd=='w' and w['P'][0]>t[0]['P'][0]+.12:w['P'][0]=t[0]['P'][0]+.0
            c=score(r,t,sel)
            if best is None or c<best[0]:best=(c,t)
            if kd=='w':
                # hipped end of the wing
                Tw=ST(r,w)[1];out_=Tw[own];sgn=np.sign(np.median(out_)-(t[0]['P'][1] if m['ax']==0 else -t[0]['P'][1]));
                end=out_.max() if sgn>0 else -out_.min();inner=(t[0]['P'][1] if m['ax']==0 else -t[0]['P'][1])*sgn
                run=min(end-inner-.3,1.5*max(.3,(w['P'][0]-np.percentile(r.z[own],8))/max(.3,w['P'][2])))
                if run>.6:
                    h=dict(w,t='h',P=np.array([*w['P'],max(.4,(w['P'][2]+w['P'][3])/2),inner*sgn,max(.05,end-inner-run)]))
                    t2=tune(r,recut([dict(p) for p in t[:-1]]+[h]),sel)
                    if sane(t2):
                        c2=score(r,t2,sel)
                        if c2<c-.012 and c2<best[0]:best=(c2,t2)
        if not best or best[0]>e0-max(.008,.05*e0):break
        out.append(best[1])
    return out
def plain(r,sel,cut=()):
    """all plain forms on the cells sel"""
    cut=list(cut);res=[]
    for ty in 'sgh':
        for ax in (0,1):
            keepax=[q for q in one(r,sel,cut,ty) if q['ax']==ax]
            if not keepax:continue
            q=min(keepax,key=lambda q:q['mae']);res.append([q])
    q=single(r,sel,cut,'f')
    if q:res.append([q])
    main=sorted([p for p in res if p[0]['t'] in 'gh'],key=lambda p:p[0]['mae'])[:3];more=[]
    for p in main:more+=wings(r,p,sel,cut)[1:]
    # a main roof read on its upper half, so that wings do not pull its ridge
    hi=sel&(r.z>np.percentile(r.z[sel],45))
    if hi.sum()>30:
        for ax in (0,1):
            qs=[q for q in one(r,hi,cut,'g')+one(r,hi,cut,'h') if q['ax']==ax]
            if qs:more+=wings(r,[min(qs,key=lambda q:q['mae'])],sel,cut)[1:]
    return res+more
def one(r,sel,cut,ty):
    """as fit67.single(), every axis of one type"""
    out=[];orig=fit67.RANK;z=r.z[sel]
    if sel.sum()<8:return out
    for ax in (0,1):
        S,T=ST(r,dict(ax=ax));S=S[sel];T=T[sel];s0,s1=S.min(),S.max();w=s1-s0;tm=(T.min()+T.max())/2;half=np.ptp(T)/2
        if w<1.5:continue
        st=[]
        if ty=='s':
            A=np.c_[np.ones(len(z)),-(S-(s0+s1)/2)];c=np.linalg.lstsq(A,z,rcond=None)[0];st.append(dict(t='s',ax=ax,s0=float((s0+s1)/2),P=np.array([c[0],c[1]])))
        else:
            if w<2.5:continue
            best=None
            for k in np.linspace(.2,.8,13):
                sm=s0+k*w;A=np.c_[np.ones(len(z)),-np.maximum(S-sm,0),-np.maximum(sm-S,0)];c=np.linalg.lstsq(A,z,rcond=None)[0];e=np.abs(z-A@c).mean()
                if best is None or e<best[0]:best=(e,sm,c)
            e,sm,c=best;p98,p5=float(np.percentile(z,98)),float(np.percentile(z,5))
            if c[1]<.03 or c[2]<.03:c=[p98,.3,.3];sm=(s0+s1)/2
            if ty=='g':st.append(dict(t='g',ax=ax,P=np.array([c[0],sm,c[1],c[2]])))
            elif half>1.5:
                sl=float(max(c[1],c[2],.2))
                for run in (min(half*.9,w/2),min(half*.9,w/4),.8):st.append(dict(t='h',ax=ax,P=np.array([c[0],sm,c[1],c[2],sl,tm,half-run])))
                sl=float(np.clip((p98-p5)/(w/2),.15,1.4));st.append(dict(t='h',ax=ax,P=np.array([p98+.1,(s0+s1)/2,sl,sl,sl,tm,max(half-w/2,0.)])))
        for q in st:
            q['cut']=list(cut);q=refine(r,[q],sel)[0]
            if sane([q]):q['mae']=score(r,[q],sel);out.append(q)
    return out
def splits(r,p):
    """lines of the plan (inner corners) along which an annex may start"""
    p=np.asarray(p);n=len(p);ar=np.sign(sum(p[i][0]*p[(i+1)%n][1]-p[(i+1)%n][0]*p[i][1] for i in range(n)));L=set()
    for i in range(n):
        a,b,c=p[i-1],p[i],p[(i+1)%n];cr=((b-a)[0]*(c-b)[1]-(b-a)[1]*(c-b)[0])*ar
        if cr<-.3*np.hypot(*(b-a))*np.hypot(*(c-b)) or 0:
            L.add((0,round(float(b@r.u),2)));L.add((1,round(float(b@r.v),2)))
    return L
def faces(r,parts,P,dsm):
    """vertical faces left in an envelope: area, area without a step in the scan"""
    lines={(c[0],round(c[2],3)) for q in parts for c in q['cut'] if len(c)<4};tot=bad=0
    lines|={(c[0],round(c[2],3)) for q in parts for c in q['cut'] if len(c)>3}
    for ax,v in lines:
        d=r.u if ax==0 else r.v;t=r.v if ax==0 else r.u;C=r.p@t;u=np.arange(C.min()+.125,C.max(),.25);pts=d*v+u[:,None]*t
        ok=shapely.contains_xy(P,*pts.T)&(shapely.distance(shapely.points(pts),P.boundary)>.3);pts=pts[ok]
        if not len(pts):continue
        J=[ev(r,parts,pts+d*.01*s) for s in (1,-1)];sg=np.sign(J[0]-J[1]);J=np.abs(J[0]-J[1])
        z=[samp(dsm,pts+d*k+np.array(r.shift)) for k in (.5,1.5,-.5,-1.5)];jl=sg*((1.5*z[0]-.5*z[1])-(1.5*z[2]-.5*z[3]))
        near=np.abs(u[ok][:,None]-u[ok][None])<.65;jl=np.array([np.nanmedian(jl[q]) for q in near])
        vis=J>.2;tot+=J[vis].sum()*.25;bad+=J[vis&(jl<.5*J)].sum()*.25
    return float(tot),float(bad)
def samp(A,q):
    c=np.round((q[:,0]+3300)/.5-.5).astype(int);k=np.round((q[:,1]+2060)/.5-.5).astype(int);return np.asarray(A[k,c],float)-fit67.OFF
class At:pass
def ev(r,parts,pts):
    o=At();o.A=pts@r.u;o.B=pts@r.v;o.n=len(pts);return height(o,parts)
def patches(r,d,sel,lim=.55):
    """largest connected patch (cells) further than lim from the scan"""
    g=np.zeros(r.M.shape,bool);k=sel&(np.abs(d)>lim);g[r.rr[k],r.cc[k]]=True;L,n=label(g);return int(np.bincount(L.ravel())[1:].max()) if n else 0
def clutter(r,H0,H,sel):
    """small things that stand above both roofs (stacks, aerials, dormers neither of them has)"""
    g=np.zeros(r.M.shape,bool);k=sel&(r.z-H0>.4)&(r.z-H>.4);g[r.rr[k],r.cc[k]]=True;L,n=label(g,np.ones((3,3)));out=np.zeros(r.n,bool)
    if n:
        c=np.bincount(L.ravel());big=c<=28;big[0]=False;out=big[L][r.rr,r.cc]
    return out
def stat(r,H,sel):
    a=np.abs(r.z-H)[sel&np.isfinite(H)];return [round(float(np.median(a)),3),round(float(np.percentile(a,90)),3),round(float(np.minimum(a,1.5).mean()),3)]
def dd(p):
    q=[p[0]]
    for a in p[1:]:
        if np.hypot(a[0]-q[-1][0],a[1]-q[-1][1])>.015:q.append(a)
    if np.hypot(q[0][0]-q[-1][0],q[0][1]-q[-1][1])<.015:q.pop()
    return q
G={}
def work(i):
    b=G['M'][i];p=dd(b['p']);sh=tuple(G['shift'].get(str(i),(0.,0.)));r=fit67.Roof(p,G['dsm'],G['dtm'],G['green'],sh)
    if not r.ok:return i,None
    P=shapely.make_valid(Polygon(p));H0=lib67.model_cells(G['T'],r);sel=r.keep&~(r.isgreen&(np.abs(r.z-H0)>.8))
    # aerials, wires and stacks: far above their surroundings and small
    if sel.sum()<24:return i,None
    base=b['yg']+.14;S0=G['W'].get(str(i),[0,0])[0];uv=(r.u,r.v);out=[]
    signal.signal(signal.SIGALRM,_to);signal.alarm(40)
    try:
        def add(C,tilt,t=0):
            for c in C:
                H=height(r,c);tot,bad=faces(r,c,P,G['dsm']);cl=clutter(r,H0,H,sel);k=sel&~cl
                o=dict(st=stat(r,H,k),old=stat(r,H0,k),n=int(k.sum()),patch=patches(r,r.z-H,k),oldpatch=patches(r,r.z-H0,k),tot=round(tot,2),bad=round(bad,2),sc=score(r,c,k)+.014*len(c)+.03*bad+(.02 if tilt else 0),tilt=tilt,turn=round(float(np.degrees(t)),1))
                o['ok']=passes(o,S0);o['q']=[fit67.export(r,dict(q,cut=[x[:3] for x in q['cut']]),base) for q in c];out.append(o)
        add(plain(r,sel),0)
        if not any(o['ok'] for o in out):
            for H,c,reg,np_ in lattice(r,sel):
                cl=clutter(r,H0,H,sel);k=sel&~cl
                o=dict(st=stat(r,H,k),old=stat(r,H0,k),n=int(k.sum()),patch=patches(r,r.z-H,k),oldpatch=patches(r,r.z-H0,k),tot=0,bad=0,sc=score_(r,H,k)+.012*np_+.02*(1-reg)+.03,tilt=2+(1-reg),turn=0)
                o['ok']=passes(o,S0);o['q']=[dict(t='p',o=[round(float(t),2) for t in q['o']],y=round(float(max(np.array(q['pl'])[:,0])-base),2),pl=[[round(float(a[0]+a[1]*(round(float(q['o'][0]),2)-q['o'][0])+a[2]*(round(float(q['o'][1]),2)-q['o'][1])-base),3),round(float(a[1]),4),round(float(a[2]),4)] for a in q['pl']]) for q in c];out.append(o)
        if not any(o['ok'] for o in out):
            C=[]
            for ax,v in splits(r,p):
                if not jump(r,ax,v,P,G['dsm']):continue
                X=r.A if ax==0 else r.B
                for sg in (1,-1):
                    a=sel&(sg*(X-v)<=0);c=sel&~a
                    if a.sum()<30 or c.sum()<10 or c.sum()>1.3*a.sum():continue
                    A=plain(r,a,[(ax,sg,v)]);B=[]
                    for ty in 'sg':B+=[[x] for x in one(r,c,[(ax,-sg,v)],ty)]
                    f=single(r,c,[(ax,-sg,v)],'f');B+=[[f]] if f else []
                    if not A or not B:continue
                    x=min(A,key=lambda x:score(r,x,a)+.01*len(x));y=min(B,key=lambda x:score(r,x,c)+.01*len(x))
                    C.append(x+y)
            add(C,0)
    except TimeoutError:pass
    signal.alarm(0)
    if not out:return i,None
    out.sort(key=lambda o:(not o['ok'],o['sc']))
    return i,dict(tree=round(float(r.istree.mean()),2),low=round(float(r.islow.mean()),2),shift=sh,new=out[:3])
def jump(r,ax,v,P,dsm):
    """does the scan step along at least 2 m of this line of the plan"""
    d=r.u if ax==0 else r.v;t=r.v if ax==0 else r.u;C=r.p@t;u=np.arange(C.min()+.25,C.max(),.5);pts=d*v+u[:,None]*t
    ok=shapely.contains_xy(P,*pts.T)&(shapely.distance(shapely.points(pts),P.boundary)>.5);pts=pts[ok]
    if len(pts)<4:return False
    z=[samp(dsm,pts+d*k+np.array(r.shift)) for k in (.75,1.75,-.75,-1.75)]
    return int((np.abs((1.5*z[0]-.5*z[1])-(1.5*z[2]-.5*z[3]))>.5).sum())>=4
def lattice(r,sel):
    """the planes of the scan put together without steps. A continuous roof of planes L is max over i of min over S(i) with
    S(i) = planes that lie on or above L(i) where L(i) is the roof, so each plane is read on its own cells and the roof
    follows from where they meet. Slopes within 7 degrees of an axis of the plan are first tried parallel to it."""
    out=[]
    for mc in (12,24,40,64):
        for seed in (1,2):
            q=planes67b.segment(r,seed,mc)
            if q is None:continue
            F,PL,(x0,y0),_=q;lab=F[r.rr,r.cc];ks=[k for k in range(len(PL)) if (lab==k).sum()>=8]
            if not 2<=len(ks)<=9:continue
            for reg in (1,0):
                L=[]
                for k in ks:
                    m=(lab==k)&sel;a=PL[k]
                    if m.sum()<8:m=lab==k
                    if reg:
                        g=np.array(a[1:]);gl=np.hypot(*g);best=max((r.u,-r.u,r.v,-r.v),key=lambda d:d@g)
                        if gl<.09:a=np.array([np.median(r.z[m]),0,0])
                        elif best@g>.9925*gl:
                            t=(r.x[m]-x0)*best[0]+(r.y[m]-y0)*best[1];X=np.c_[np.ones(m.sum()),t];w=np.ones(m.sum())
                            for _ in range(5):
                                c=np.linalg.lstsq(X*w[:,None],r.z[m]*w,rcond=None)[0];w=1/np.sqrt(1+((r.z[m]-X@c)/.12)**2)
                            a=np.array([c[0],c[1]*best[0],c[1]*best[1]])
                    L.append(a)
                L=np.array(L);V=L[:,0]+np.outer(r.x-x0,L[:,1])+np.outer(r.y-y0,L[:,2])
                for tol in (.12,.35):
                    G_=[]
                    for i,k in enumerate(ks):
                        m=lab==k;g=tuple(j for j in range(len(ks)) if j==i or (V[m,j]>=V[m,i]-tol).mean()>.93)
                        if len(g)>1 or len(ks)==1:G_.append(g)
                    G_=list(dict.fromkeys(G_))
                    if not G_:continue
                    # groups that carry nothing are left out
                    h=np.array([V[:,list(g)].min(1) for g in G_])
                    while len(G_)>1:
                        e=[score_(r,np.delete(h,j,0).max(0),sel) for j in range(len(G_))];j=int(np.argmin(e))
                        if e[j]>score_(r,h.max(0),sel)+.004:break
                        G_.pop(j);h=np.delete(h,j,0)
                    out.append((h.max(0),[dict(t='p',o=(x0,y0),pl=[L[j] for j in g]) for g in G_],reg,len({j for g in G_ for j in g})))
    return out
def score_(r,H,sel):return float(np.minimum(np.abs(r.z[sel]-H[sel]),1.).mean())
def turn(r):
    """angle between the plan and the slopes the scan shows (plans lie up to a few degrees off)"""
    Z=np.where(np.isfinite(r.Z),r.Z,0);gx=np.zeros(Z.shape);gy=gx.copy();gx[:,2:-2]=(Z[:,4:]-Z[:,:-4])/2;gy[2:-2]=(Z[4:]-Z[:-4])/2
    k=r.keep;x=gx[r.rr,r.cc][k];y=gy[r.rr,r.cc][k];g=np.hypot(x,y);m=(g>.2)&(g<1.5)
    if m.sum()<40:return None
    d=np.arctan2(y[m],x[m])-np.arctan2(r.u[1],r.u[0]);d=np.degrees((d+np.pi/4)%(np.pi/2)-np.pi/4);best=max(np.arange(-9,9.1,.5),key=lambda t:np.exp(-((d-t)/2.)**2).sum())
    return np.radians(best) if 1<=abs(best)<=8.5 else None
def passes(c,st):
    """as near to the scan as the present roof (5 cm in the median, 8 cm in the 90th percentile are within what the scan
    repeats) and rid of its steps; where only a corner is wrong it has to be nearer"""
    n,o=c['st'],c['old']
    if st>.3:return n[0]<=o[0]+.05 and n[1]<=o[1]+.08 and n[2]<=o[2]+.035 and (c['patch']<=max(c['oldpatch']+6,10) or c['patch']<=16 and n[1]<=o[1] and n[2]<=o[2]) and c['tot']<=max(.2,.8*st) and c['bad']<=max(.2,.1*st)
    return n[0]<=o[0]+.01 and n[1]<=o[1]-.15 and n[2]<=o[2]-.04 and c['patch']<=.5*c['oldpatch'] and c['bad']<=.2 and n[2]<.25
def _to(*a):raise TimeoutError()
def init(D):
    dsm,dtm,green=lib67.load();G.update(W=json.load(open(D+'/candwhy.json')) if os.path.exists(D+'/candwhy.json') else {},dsm=dsm,dtm=dtm,green=green,T=lib67.top(D+'/top.f32'),M={b['i']:b for b in json.load(open(D+'/m.json')) if b.get('partOf') is None},shift=json.load(open(D+'/shift.json')) if os.path.exists(D+'/shift.json') else {})
if __name__=='__main__':
    D,O=sys.argv[1:3];ids=[int(i) for i in sys.argv[3:]] or json.load(open(D+'/cand.json'))
    from multiprocessing import Pool
    old=pickle.load(open(O,'rb')) if os.path.exists(O) else {}
    todo=[i for i in ids if i not in old or len(sys.argv)>3]
    with Pool(3,init,(D,)) as P:
        for n,(i,x) in enumerate(P.imap_unordered(work,todo)):
            old[i]=x
            if n%25==24:pickle.dump(old,open(O,'wb'));print(n+1,flush=True)
    pickle.dump(old,open(O,'wb'))
    if len(sys.argv)>3:
        for i in ids:
            x=old[i];print(i,x and (x['tree'],x['low']),*[(o['ok'],o['tilt'],o['n'],o['old'],o['oldpatch'],o['st'],o['patch'],o['tot'],o['bad'],round(o['sc'],3),[(q['t'],q['y'],q['s'] if 's' in q else len(q.get('pl',[]))) for q in o['q']]) for o in (x or {}).get('new',[])],sep='\n   ')
