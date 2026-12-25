# Multi-part roof of one footprint from the 0.5 m airborne height raster.
# The plan is divided by straight cuts along its own axes into leaves, each with one
# primitive of rf3 (flat, single pitch, gable, hip, barrel). Neighbouring leaves whose
# primitives describe one continuous roof (upper envelope) form one body; a body with
# its own eave becomes its own block with its own walls. Mirrors roofFixes54.js.
import numpy as np, json, math
import rf3
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
from shapely import affinity
BIG=1e4
def sane(f):
    if f['t']=='s':return f['s'][0]<=.9
    if f['t'] in 'gh':return max(f['s'])<=1.3 and (f['t']=='g' or f['hip'][0]<=1.5)
    return True
def prim(u,v,x,y,z,full=False):
    return rf3.choose([f for f in rf3.candidates(u,v,x,y,z,full) if sane(f)])
def one(u,v,x,y,z):
    f=prim(u,v,x,y,z,True)
    r=z-rf3.part_height(f,x,y);keep=np.abs(r)<max(.45,2.2*f['rms']);out=1-keep.mean()
    if .02<out<.3 and keep.sum()>=16:f=prim(u,v,x[keep],y[keep],z[keep],True)
    return f,keep
def cost(f,x,y,z):return float(np.abs(z-rf3.part_height(f,x,y)).sum())
def search(u,v,x,y,z,U,V,idx,extra,minc=24,cap=700):
    """best single cut of the cells idx: (gain, axis, t)"""
    if len(idx)<2*minc:return None
    sub=idx if len(idx)<=cap else idx[np.linspace(0,len(idx)-1,cap).astype(int)]
    sc=len(idx)/len(sub)
    f0=prim(u,v,x[sub],y[sub],z[sub]);c0=cost(f0,x[sub],y[sub],z[sub]);best=None
    for ax,T in ((0,U),(1,V)):
        t0,t1=T[sub].min(),T[sub].max()
        ts=set(np.round(np.arange(t0+1.5,t1-1.49,1.),2))|{round(t,2) for t in extra[ax] if t0+1.<t<t1-1.}
        for t in sorted(ts):
            A=sub[T[sub]<t];B=sub[T[sub]>=t]
            if len(A)<minc/sc or len(B)<minc/sc or len(A)<8 or len(B)<8:continue
            fa=prim(u,v,x[A],y[A],z[A]);fb=prim(u,v,x[B],y[B],z[B])
            c=cost(fa,x[A],y[A],z[A])+cost(fb,x[B],y[B],z[B])
            if best is None or c<best[0]:best=(c,ax,t)
    if not best:return None
    return (c0-best[0])*sc,best[1],best[2]
def fit(p,H,green=None,maxleaves=6,erode=1,shift=(0,0)):
    P0=np.asarray(p,float);P=P0+np.asarray(shift,float)
    a0,a1,M,E=rf3.cells(P,erode)
    if E.sum()<24:a0,a1,M,E=rf3.cells(P,0)
    sub=np.asarray(H[a0[1]:a1[1],a0[0]:a1[0]],float)
    ok=E&np.isfinite(sub)
    ng=0
    if green is not None:
        g=np.asarray(green[a0[1]:a1[1],a0[0]:a1[0]])==1;ng=float((ok&g).sum())/max(1,ok.sum());ok&=~g
    rr,cc=np.nonzero(ok)
    if len(rr)<24:return None
    z=sub[rr,cc];x=rf3.X0+(a0[0]+cc+.5)*rf3.P;y=rf3.Z0+(a0[1]+rr+.5)*rf3.P
    u,v,ua,ub,va,vb,ar=rf3.frame(P);U=x*u[0]+y*u[1];V=x*v[0]+y*v[1]
    extra=[list(P@u),list(P@v)];n=len(z)
    leaves=[dict(idx=np.arange(n),b=[-BIG,BIG,-BIG,BIG])]
    f1,_=one(u,v,x,y,z);mae1=float(np.mean(np.abs(z-rf3.part_height(f1,x,y))))
    while len(leaves)<maxleaves:
        best=None
        for k,L in enumerate(leaves):
            if 's' not in L:L['s']=search(u,v,x,y,z,U,V,L['idx'],extra)
            if L['s'] and (best is None or L['s'][0]>best[1][0]):best=(k,L['s'])
        if not best or best[1][0]/n<.05:break
        k,(gain,ax,t)=best;L=leaves.pop(k);T=(U,V)[ax];i=L['idx']
        for lo in (True,False):
            b=list(L['b']);b[2*ax+(1 if lo else 0)]=t
            leaves.append(dict(idx=i[T[i]<t] if lo else i[T[i]>=t],b=b))
    for L in leaves:
        i=L['idx'];L['f'],_=one(u,v,x[i],y[i],z[i])
    # bodies: join neighbours whose joint upper envelope is as good as the cut roof
    grp=list(range(len(leaves)))
    def touch(a,b):
        A,B=leaves[a]['b'],leaves[b]['b']
        for ax in (0,1):
            o=1-ax
            if (abs(A[2*ax+1]-B[2*ax])<1e-6 or abs(B[2*ax+1]-A[2*ax])<1e-6) and min(A[2*o+1],B[2*o+1])-max(A[2*o],B[2*o])>1.:return True
        return False
    def model(members,i):
        return np.max([rf3.part_height(leaves[m]['f'],x[i],y[i]) for m in members],0)
    def cutcost(members):
        return sum(cost(leaves[m]['f'],x[leaves[m]['idx']],y[leaves[m]['idx']],z[leaves[m]['idx']]) for m in members)
    changed=True
    while changed:
        changed=False
        gs=sorted(set(grp))
        for a in gs:
            for b in gs:
                if a>=b:continue
                ma=[k for k,g in enumerate(grp) if g==a];mb=[k for k,g in enumerate(grp) if g==b]
                if not any(touch(i,j) for i in ma for j in mb):continue
                mem=ma+mb;i=np.concatenate([leaves[m]['idx'] for m in mem])
                cu=float(np.abs(z[i]-model(mem,i)).sum());cc_=cutcost(ma)+float(np.abs(z[np.concatenate([leaves[m]['idx'] for m in mb])]-model(mb,np.concatenate([leaves[m]['idx'] for m in mb]))).sum()) if len(mb)>1 else None
                ca=float(np.abs(z[np.concatenate([leaves[m]['idx'] for m in ma])]-model(ma,np.concatenate([leaves[m]['idx'] for m in ma]))).sum())
                ib=np.concatenate([leaves[m]['idx'] for m in mb]);cb=float(np.abs(z[ib]-model(mb,ib)).sum())
                if cu<=ca+cb+.04*len(i):
                    # one primitive instead of several when it is as good
                    for k in mb:grp[k]=a
                    changed=True;break
            if changed:break
    bodies=[]
    foot=Polygon(P0).buffer(0)
    for g in sorted(set(grp)):
        mem=[k for k,q in enumerate(grp) if q==g];i=np.concatenate([leaves[m]['idx'] for m in mem])
        parts=[leaves[m]['f'] for m in mem]
        if len(mem)>1:
            f,_=one(u,v,x[i],y[i],z[i])
            if cost(f,x[i],y[i],z[i])<=float(np.abs(z[i]-model(mem,i)).sum())+.03*len(i):parts=[f]
        rects=[]
        for m in mem:
            b=leaves[m]['b'];c=[(b[0],b[2]),(b[1],b[2]),(b[1],b[3]),(b[0],b[3])]
            rects.append(Polygon([(a*u[0]+w*v[0]-shift[0],a*u[1]+w*v[1]-shift[1]) for a,w in c]))
        geom=foot.intersection(unary_union(rects))
        hz=np.max([rf3.part_height(f,x[i],y[i]) for f in parts],0)
        bodies.append(dict(parts=parts,geom=geom,n=int(len(i)),mae=float(np.mean(np.abs(z[i]-hz))),idx=i))
    hz=np.empty(n)
    for b in bodies:hz[b['idx']]=np.max([rf3.part_height(f,x[b['idx']],y[b['idx']]) for f in b['parts']],0)
    r=z-hz
    out=[]
    for b in bodies:
        geoms=[b['geom']] if b['geom'].geom_type=='Polygon' else [q for q in getattr(b['geom'],'geoms',[]) if q.geom_type=='Polygon']
        for gm in geoms:
            if gm.area<1.5:continue
            ring=[list(c) for c in gm.exterior.coords[:-1]]
            if Polygon(ring).exterior.is_ccw!=Polygon(P0).exterior.is_ccw:ring=ring[::-1]
            pts=np.array(ring)+np.asarray(shift,float)
            parts=[]
            for f in b['parts']:
                f=dict(f);f['o']=[f['o'][0]-shift[0],f['o'][1]-shift[1]];parts.append(f)
            hc=np.max([rf3.part_height(f,pts[:,0]-shift[0],pts[:,1]-shift[1]) for f in parts],0)
            out.append(dict(p=ring,parts=parts,n=b['n'],mae=b['mae'],eave=float(hc.min()),top=float(max(hc.max(),hz[b['idx']].max())),holes=len(gm.interiors)))
    return dict(bodies=out,n=n,mae=float(np.mean(np.abs(r))),mae1=mae1,p80=float(np.percentile(np.abs(r),80)),hi=float(np.mean(r>.8)),lo=float(np.mean(r<-.8)),green=ng,leaves=len(leaves),
                t='|'.join('+'.join(f['t'] for f in b['parts']) for b in out))
def edges(ring,P0,tol=.03):
    """for each edge of the ring: index of the plan edge that carries it (+1000 when only a share), -1 for a cut"""
    P0=np.asarray(P0,float);n=len(P0);out=[]
    for j in range(len(ring)):
        A=np.array(ring[j]);B=np.array(ring[(j+1)%len(ring)]);hit=-1
        for k in range(n):
            C=P0[k];D=P0[(k+1)%n];d=D-C;l=np.hypot(*d)
            if l<1e-6:continue
            t=d/l;nn=np.array([-t[1],t[0]])
            if abs((A-C)@nn)>tol or abs((B-C)@nn)>tol:continue
            a,b=(A-C)@t,(B-C)@t
            if min(a,b)<-tol or max(a,b)>l+tol or b<a:continue
            hit=k if (a<tol and b>l-tol) else 1000+k;break
        out.append(hit)
    return out
