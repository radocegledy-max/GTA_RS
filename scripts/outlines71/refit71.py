# new plan from the scan outline: rectilinear in the direction of the old plan, as few corners as the scan allows
import sys,json,pickle,time,numpy as np,cv2
from multiprocessing import Pool
from scipy import ndimage as nd
from shapely.geometry import Polygon,box,MultiPolygon
from shapely.ops import unary_union
from shapely import affinity
import outline71 as o
G=.25;LAM=1.3
SH=dict(house=.75,garage=.55,ancillary=.55)
def frame(p):
    p=np.array(p,float);e=np.roll(p,-1,0)-p;l=np.hypot(*e.T);a=np.arctan2(e[:,1],e[:,0])
    best=min(np.linspace(0,np.pi/2,361)[:-1],key=lambda t:(l*np.minimum(np.abs(np.sin(2*(a-t))),.4)).sum())
    return best
def clust(v,tol,w=None):
    v=np.sort(np.array(v));out=[]
    for x in v:
        if out and x-out[-1][-1]<tol:out[-1].append(x)
        else:out.append([x])
    return [float(np.median(c)) for c in out]
def prep(k,pad=10,reach=8):
    b=o.M[k];r=o.region(k,pad)
    if r is None:return None
    sh=SH.get(b['c'],.55);p=np.array(b['p'],float);t=frame(p);c=p.mean(0);R=np.array([[np.cos(t),np.sin(t)],[-np.sin(t),np.cos(t)]])
    q=(p-c)@R.T;lo=np.floor(q.min(0))-reach;hi_=np.ceil(q.max(0))+reach;n,m=((hi_-lo)/G).astype(int)
    uu,vv=np.meshgrid(lo[0]+(np.arange(n)+.5)*G,lo[1]+(np.arange(m)+.5)*G);xy=np.stack([uu,vv],-1)@R+c
    mx=((xy[...,0]-r['x0'])*2-.5).astype(np.float32);my=((xy[...,1]-r['z0'])*2-.5).astype(np.float32)
    S=lambda a,f=cv2.INTER_LINEAR:cv2.remap(a.astype(np.float32),mx,my,f,borderMode=cv2.BORDER_REPLICATE)
    hi=r['hi'];oth0=r['oth'];solid=hi|oth0
    dist=nd.distance_transform_edt(solid)*.5-.25
    D=S(dist);h=S(r['h']);H=S(hi)>.5;pl=S(r['roof'])>.5
    def ras(pp,S4=1):
        a=np.zeros((m,n),np.uint8);cv2.fillPoly(a,[np.round((np.array(pp)-lo)/G*16-8).astype(np.int32)],1,shift=4);return a>0
    P=ras(q);H|=P&(h>1.3);oth=np.zeros((m,n),bool);ON=[]
    bb=o.CX[k]
    for j in np.flatnonzero((o.CX[:,0]<bb[2]+pad)&(o.CX[:,2]>bb[0]-pad)&(o.CX[:,1]<bb[3]+pad)&(o.CX[:,3]>bb[1]-pad)):
        if j!=k:
            z=(np.array(o.M[j]['p'],float)-c)@R.T;oth|=ras(z);ON.append(z)
    oth&=~P
    dp=nd.distance_transform_edt(~P)*G;do=nd.distance_transform_edt(~oth)*G if oth.any() else np.full(P.shape,99.)
    good=H&pl&(D>sh)&~oth&(dp<=do)&(h>=r['eave']-.8)&(dp<reach)&~P
    good=cv2.morphologyEx(good.astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5),np.uint8))>0
    T=(P&H)|good;L,nl=nd.label(T);keep=np.zeros(nl+1,bool);keep[np.unique(L[P&H])]=True;keep[0]=False;T&=keep[L]
    if reach==8 and (T&(dp>7)).any():return prep(k,34,32)
    # weights: unsure = plan cells under the eave band of the roof, trees
    W=np.ones(P.shape);W[P&H&(D<sh)]=0;W[(~P)&~T&H&(D>=sh)&~oth]=.25;W[P&H&~pl]=np.minimum(W[P&H&~pl],.5)
    return dict(b=b,p=p,q=q,c=c,R=R,lo=lo,n=n,m=m,P=P,T=T,W=W,oth=oth,ON=ON,h=h,D=D,H=H,ras=ras,t=t)
def bounds(T):
    """positions where the outline runs along the axes: run length per line"""
    out=[]
    for ax in (0,1):
        A=T if ax==0 else T.T;d=A[:,1:]!=A[:,:-1];s=d.sum(0)*G;s2=np.convolve(s,[1,1,1],'same')
        out.append([ (i+1)*G for i in range(len(s2)) if s2[i]>=1.0 and s2[i]>=s2[max(0,i-2):i+3].max()-1e-9])
    return out
def fitrect(r):
    T,W,lo=r['T'],r['W'],r['lo'];pos=np.where(T,W,0.);neg=np.where(T,0.,W);pos_=np.pad(pos,((1,0),(1,0))).cumsum(0).cumsum(1)*G*G;neg_=np.pad(neg,((1,0),(1,0))).cumsum(0).cumsum(1)*G*G
    q=r['q']-lo;LU=[clust(q[:,a],.16) for a in (0,1)];bd=bounds(T)
    for a in (0,1):
        for x in clust(bd[a],.3):
            if min([abs(x-y) for y in LU[a]] or [9])>.4:LU[a].append(x)
    # neighbours' walls are natural stops
    for z in r['ON']:
        for a in (0,1):
            for x in (z[:,a]-lo[a]):
                if 0<x<(r['n'],r['m'])[a]*G and min([abs(x-y) for y in LU[a]] or [9])>.3:LU[a].append(x)
    LU=[sorted(v) for v in LU];lim=(r['n']*G,r['m']*G)
    def ev(U,V):
        iu=np.clip(np.round(np.array([0]+U+[lim[0]])/G).astype(int),0,r['n']);iv=np.clip(np.round(np.array([0]+V+[lim[1]])/G).astype(int),0,r['m'])
        A=lambda I:np.diff(np.diff(I[np.ix_(iv,iu)],axis=0),axis=1)
        a,b=A(pos_),A(neg_);s=a>b;s[0,:]=s[-1,:]=False;s[:,0]=s[:,-1]=False
        z=np.pad(s,1).astype(int);cr=z[:-1,:-1]+z[1:,:-1]+z[:-1,1:]+z[1:,1:]
        diag=(cr==2)&(z[:-1,:-1]==z[1:,1:]);nv=(cr==1).sum()+(cr==3).sum()+4*diag.sum()
        return float(np.where(s,b,a).sum()),int(nv),s
    U,V=LU;e,nv,s=ev(U,V);best=e+LAM*nv
    while True:
        c=[]
        for a,X in ((0,U),(1,V)):
            for i in range(len(X)):
                Y=X[:i]+X[i+1:];e,nv,_=ev(Y,V) if a==0 else ev(U,Y);c.append((e+LAM*nv,a,i))
        if not c:break
        m=min(c)
        if m[0]>best+1e-6:break
        best=m[0]
        if m[1]==0:U=U[:m[2]]+U[m[2]+1:]
        else:V=V[:m[2]]+V[m[2]+1:]
    # best position of the lines the plan does not give
    pl=[clust(q[:,a],.16) for a in (0,1)]
    for _ in range(2):
        for a,X in ((0,U),(1,V)):
            for i in range(len(X)):
                if min(abs(X[i]-y) for y in pl[a])<.2:continue
                for d in (-.75,-.5,-.25,.25,.5,.75):
                    Y=sorted(X[:i]+[X[i]+d]+X[i+1:]);e,nv,_=ev(Y,V) if a==0 else ev(U,Y)
                    if e+LAM*nv<best-1e-6:best=e+LAM*nv;X[:]=Y;break
    # a wall within 0.8 m of an old one is the old one unless the scan clearly says otherwise
    for a,X in ((0,U),(1,V)):
        for i in range(len(X)):
            y=min(pl[a],key=lambda y:abs(X[i]-y));
            if 1e-6<abs(X[i]-y)<.85:
                Y=sorted(X[:i]+[y]+X[i+1:]);e,nv,_=ev(Y,V) if a==0 else ev(U,Y)
                if e+LAM*nv<best+.3*min(12,(r['m'],r['n'])[a]*G/3)+1:best=e+LAM*nv;X[:]=Y
    U[:]=sorted(set(U));V[:]=sorted(set(V))
    e,nv,s=ev(U,V)
    uu=[0]+U+[lim[0]];vv=[0]+V+[lim[1]]
    L,nl=nd.label(s)
    if nl>1:
        ar=[sum((uu[j+1]-uu[j])*(vv[i+1]-vv[i]) for i,j in zip(*np.nonzero(L==x))) for x in range(1,nl+1)];s=L==1+int(np.argmax(ar))
    U_=unary_union([box(uu[j],vv[i],uu[j+1],vv[i+1]) for i,j in zip(*np.nonzero(s))])
    return U_,e,nv
def miscl(r,poly):
    """weighted area on the wrong side for a polygon in the frame (relative to lo)"""
    A=np.zeros((r['m'],r['n']),bool)
    for g in (poly.geoms if hasattr(poly,'geoms') else [poly]):
        if g.geom_type=='Polygon':A|=r['ras'](np.array(g.exterior.coords[:-1])+r['lo'])
    return float((r['W']*(A!=r['T'])).sum()*G*G),float((A&r['oth']).sum()*G*G)
def run(k):
    try:
        r=prep(k)
        if r is None:return None
        b=r['b'];P0=Polygon(r['q']-r['lo']).buffer(0);e0,_=miscl(r,P0);n0=len(b['p'])
        if P0.geom_type!='Polygon':return None
        U,e,nv=fitrect(r)
        if U.is_empty:return None
        # translation of the whole plan
        bt=(e0,0,0)
        Tw=np.where(r['T'],r['W'],-r['W']);A=r['P'];
        for dv in range(-14,15):
            for du in range(-14,15):
                if du*du+dv*dv>200 or (du,dv)==(0,0):continue
                B=np.roll(np.roll(A,dv,0),du,1);c=float((r['W']*(B!=r['T'])).sum()*G*G)+.15*np.hypot(du,dv)*G
                if c<bt[0]:bt=(c,du*G,dv*G)
        kind='nový';new=U
        ov=0
        if bt[0]+LAM*n0<=e+LAM*nv+1.5 and np.hypot(bt[1],bt[2])>=.75:
            kind='posun';new=affinity.translate(P0,bt[1],bt[2]);e=bt[0]
        else:
            # keep oblique plans: only add and take away
            rect=sum(1 for a,b2 in zip(r['q'],np.roll(r['q'],-1,0)) if min(abs(a-b2))>.35)
            if rect:
                kind='doplnený';op=lambda g:g.buffer(-.3,join_style=2).buffer(.3,join_style=2)
                new=P0.union(op(U.difference(P0))).difference(op(P0.difference(U))).buffer(.05,join_style=2).buffer(-.05,join_style=2)
                if new.geom_type!='Polygon':new=max(new.geoms,key=lambda g:g.area)
                e,_=miscl(r,new)
        if new.interiors:new=Polygon(new.exterior)
        for z in r['ON']:
            N=Polygon(z-r['lo']).buffer(0)
            if new.intersects(N):ov+=new.intersection(N).area-P0.intersection(N).area
        q=np.array(new.exterior.coords[:-1])
        # snap to the old corners
        if kind!='posun':
            old=r['q']-r['lo']
            for i,x in enumerate(q):
                d=np.hypot(*(old-x).T);j=d.argmin()
                if d[j]<.35:q[i]=old[j]
        else:pass
        w=(q+r['lo'])@r['R']+r['c']
        # orientation of the plans in the data
        sg=lambda p:np.sign(np.sum(p[:,0]*np.roll(p[:,1],-1)-np.roll(p[:,0],-1)*p[:,1]))
        if sg(w)!=sg(r['p']):w=w[::-1]
        d=dict(i=b['i'],c=b['c'],kind=kind,e0=e0,e=e,ov=ov,p=np.round(w,2).tolist(),A0=P0.area,A=float(new.area),nv=len(q),n0=n0)
        if kind=='posun':
            s=np.array([bt[1],bt[2]])@r['R'];d['d']=[round(float(s[0]),2),round(float(s[1]),2)];d['p']=np.round(r['p']+s,2).tolist()
        return d
    except Exception as ex:
        import traceback;return dict(i=o.M[k]['i'],err=traceback.format_exc()[-300:])
if __name__=='__main__':
    C=json.load(open(o.O+'cmpA.json'));IX={b['i']:k for k,b in enumerate(o.M)}
    if sys.argv[1:]:ids=[int(x) for x in sys.argv[1:]]
    else:ids=[int(i) for i,r in C.items() if r and ((max(r['mis'],r['exc'])>8 and max(r['mis'],r['exc'])>.12*r['A']) or (r['mis']+r['exc']>12 and r['mis']+r['exc']>.15*r['A']))]
    t=time.time()
    with Pool(3) as p:R=[x for x in p.imap_unordered(run,[IX[i] for i in ids],4) if x]
    er=[x for x in R if 'err' in x];print(len(ids),len(R),'chyby',len(er),er[:1],time.time()-t)
    R={x['i']:x for x in R if 'err' not in x}
    if sys.argv[1:]:
        for x in R.values():print(x)
    else:json.dump({str(k):v for k,v in sorted(R.items())},open(o.O+'refit.json','w'))
