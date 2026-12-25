# Roof of one footprint from a 0.5 m height raster.
# A roof is the upper envelope of parts; a part is the lower envelope of planes (flat, single pitch, gable, hip, barrel),
# optionally cut off by vertical faces. Mirrors src/engine/roofFixes53.js.
import numpy as np, json, math
from PIL import Image, ImageDraw
from scipy.ndimage import binary_erosion
X0,Z0,P=-3300,-2060,.5;STEEP=200.
def frame(p):
    p=np.asarray(p,float);best=None;n=len(p)
    for i in range(n):
        d=p[(i+1)%n]-p[i];l=np.hypot(*d)
        if l<.3:continue
        u=d/l;v=np.array([-u[1],u[0]]);a=p@u;b=p@v
        ar=(a.max()-a.min())*(b.max()-b.min())
        if best is None or ar<best[0]-1e-9:best=(ar,u,v,a.min(),a.max(),b.min(),b.max())
    ar,u,v,a0,a1,b0,b1=best
    if (b1-b0)>(a1-a0):u,v,a0,a1,b0,b1=v,-u,b0,b1,-a1,-a0
    return u,v,a0,a1,b0,b1,ar
def cells(p,erode=1):
    c=(np.asarray(p,float)-[X0,Z0])/P;a0=np.floor(c.min(0)).astype(int)-2;a1=np.ceil(c.max(0)).astype(int)+3
    I=Image.new('L',tuple(int(t) for t in a1-a0));ImageDraw.Draw(I).polygon([tuple(q) for q in c-a0],fill=1);M=np.array(I)>0
    E=binary_erosion(M,iterations=erode) if erode else M
    return a0,a1,M,E
def sample(p,H,erode=2,minc=20):
    a0,a1,M,E=cells(p,erode)
    if a0.min()<0 or a1[0]>=H.shape[1] or a1[1]>=H.shape[0]:return None
    if E.sum()<minc:
        a0,a1,M,E=cells(p,1)
        if E.sum()<minc:return None
    sub=np.asarray(H[a0[1]:a1[1],a0[0]:a1[0]],float)
    rr,cc=np.nonzero(E);z=sub[rr,cc];ok=np.isfinite(z)
    rr,cc,z=rr[ok],cc[ok],z[ok]
    if len(z)<minc:return None
    return X0+(a0[0]+cc+.5)*P,Z0+(a0[1]+rr+.5)*P,z,float(M.sum()*P*P)
def lsq(A,z):
    c,*_=np.linalg.lstsq(A,z,rcond=None);return c,z-A@c
def planes(f):
    """planes [y,gx,gz] about f['o']"""
    if f['t']=='f':out=[[f['y'],0,0]]
    else:
        ux,uz=f['a'];vx,vz=-uz,ux
        if f['t']=='s':out=[[f['y'],-f['s'][0]*vx,-f['s'][0]*vz]]
        elif f['t']=='b':
            n=10;d=f['s'][0];out=[]
            for k in range(n):
                q=-1+(2*k+1)/n;g=-2*d*q/f['w'];out.append([f['y']+d*q*q,g*vx,g*vz])
        else:
            out=[[f['y'],-f['s'][0]*vx,-f['s'][0]*vz],[f['y'],f['s'][1]*vx,f['s'][1]*vz]]
            if f['t']=='h':
                c,half=f['hip'];out+=[[f['y']+c*half,-c*ux,-c*uz],[f['y']+c*half,c*ux,c*uz]]
    for nx,nz,d in f.get('cut',[]):   # valid where nx*x+nz*z<=d (about o)
        out.append([f.get('top',f['y'])+.02+STEEP*d,-STEEP*nx,-STEEP*nz])
    return out
def part_height(f,x,z):
    o=f.get('o',[0,0]);x=np.asarray(x,float)-o[0];z=np.asarray(z,float)-o[1]
    return np.min([p[0]+p[1]*x+p[2]*z for p in planes(f)],0)
def height(parts,x,z):
    if isinstance(parts,dict):parts=[parts]
    return np.max([part_height(f,x,z) for f in parts],0)
def candidates(u,v,X,Y,Z,full=True,margin=1.):
    one=np.ones(len(Z));U=X*u[0]+Y*u[1];V=X*v[0]+Y*v[1]
    ua,ub,va,vb=U.min()-margin,U.max()+margin,V.min()-margin,V.max()+margin
    cx,cy=np.array([ua+ub,va+vb])/2@np.array([u,v])
    out=[dict(t='f',o=[float(cx),float(cy)],y=float(np.median(Z)))]
    c,r=lsq(np.c_[one,X-cx,Y-cy],Z);g=np.hypot(c[1],c[2])
    if g>1e-4:
        d=np.array([c[1],c[2]])/g;a=np.array([-d[1],d[0]])
        out.append(dict(t='s',o=[float(cx),float(cy)],a=[float(a[0]),float(a[1])],y=float(c[0]),s=[float(g),float(g)]))
    for du,dv,s0,s1,t0,t1 in ((u,v,va,vb,ua,ub),(v,-u,-ub,-ua,va,vb)):
        S=X*dv[0]+Y*dv[1];T=X*du[0]+Y*du[1];w=s1-s0;tm=(t0+t1)/2;half=(t1-t0)/2;best=None
        if w<2.5:continue
        for k in np.linspace(.2,.8,25 if full else 9):
            s=s0+k*w;c,r=lsq(np.c_[one,-np.maximum(S-s,0),-np.maximum(s-S,0)],Z);e=float(np.mean(np.abs(r)))
            if best is None or e<best[0]:best=(e,s,c)
        e,s,c=best
        if c[1]>.03 and c[2]>.03:
            o=du*tm+dv*s
            g=dict(t='g',o=[float(o[0]),float(o[1])],a=[float(du[0]),float(du[1])],y=float(c[0]),s=[float(c[1]),float(c[2])])
            out.append(g)
            if full:
                hb=None
                for run in np.linspace(.75,min(half,1.4*w),14):
                    Lr=half-run;a_,b1,b2,cc=c[0],c[1],c[2],max(c[1],c[2]);ok=True
                    for it in range(5):
                        side=np.where(S>=s,b1*(S-s),b2*(s-S));end=cc*(np.abs(T-tm)-Lr);hm=end>side
                        if hm.sum()<4 or (~hm).sum()<4:ok=False;break
                        cf,r=lsq(np.c_[one,np.where(~hm&(S>=s),-(S-s),0),np.where(~hm&(S<s),-(s-S),0),np.where(hm,-(np.abs(T-tm)-Lr),0)],Z);a_,b1,b2,cc=cf
                        if cc<=.05 or b1<=.03 or b2<=.03:ok=False;break
                    if not ok:continue
                    h=dict(t='h',o=g['o'],a=g['a'],y=float(a_),s=[float(b1),float(b2)],hip=[float(cc),float(Lr)])
                    e2=float(np.mean(np.abs(Z-part_height(h,X,Y))))
                    if hb is None or e2<hb[0]:hb=(e2,h)
                if hb:out.append(hb[1])
        if full:
            q=(S-(s0+s1)/2)/(w/2);c2,r=lsq(np.c_[one,-q*q],Z)
            if c2[1]>.15:
                o=du*tm+dv*(s0+s1)/2
                out.append(dict(t='b',o=[float(o[0]),float(o[1])],a=[float(du[0]),float(du[1])],y=float(c2[0]),s=[float(c2[1])],w=float(w/2)))
    for f in out:
        r=Z-part_height(f,X,Y);f['mae']=float(np.mean(np.abs(r)));f['rms']=float(np.sqrt(np.mean(r*r)))
    return out
RANK=dict(f=0,s=1,g=2,b=3,h=3)
def choose(c):
    best=min(f['mae'] for f in c);by={}
    for f in c:
        if f['t'] not in by or f['mae']<by[f['t']]['mae']:by[f['t']]=f
    if by['f']['mae']<=max(best*1.18+.03,.12):return by['f']
    if 'b' in by and 'g' in by and by['b']['mae']<.5*by['g']['mae'] and by['g']['mae']-by['b']['mae']>.025 and by['b']['mae']<=best*1.1+.01:return by['b']
    for f in sorted(c,key=lambda f:(RANK[f['t']],f['mae'])):
        if f['t']=='b':continue
        tol=best*1.18+.03
        if f['t']=='g':tol=best*1.3+.03
        if f['mae']<=tol:return f
    return min(c,key=lambda f:f['mae'])
def one(u,v,x,y,z,full=True):
    """one primitive, refitted without outliers; returns (part, inlier mask)"""
    f=choose(candidates(u,v,x,y,z,full))
    r=z-part_height(f,x,y);keep=np.abs(r)<max(.45,2.2*f['rms']);out=1-keep.mean()
    if .02<out<.3 and keep.sum()>=16:
        f=choose(candidates(u,v,x[keep],y[keep],z[keep],full))
    else:keep=np.ones(len(z),bool)
    return f,keep
def split(u,v,x,y,z,depth=1):
    """best division by one straight line across an axis; returns list of parts or None"""
    best=None;n=len(z)
    for du in (u,v):
        T=x*du[0]+y*du[1];t0,t1=T.min(),T.max()
        for t in np.arange(t0+2.,t1-1.99,1.):
            A=T<t;B=~A
            if A.sum()<16 or B.sum()<16:continue
            fa=choose(candidates(u,v,x[A],y[A],z[A],False));fb=choose(candidates(u,v,x[B],y[B],z[B],False))
            e=(fa['mae']*A.sum()+fb['mae']*B.sum())/n
            if best is None or e<best[0]:best=(e,du,t)
    if not best:return None
    e,du,t=best;T=x*du[0]+y*du[1];A=T<t;parts=[]
    for m,sign in((A,1.),(~A,-1.)):
        f,_=one(u,v,x[m],y[m],z[m])
        f=dict(f);o=np.array(f['o']);f['cut']=[[float(sign*du[0]),float(sign*du[1]),float(sign*(t-o@du))]]
        f['n']=int(m.sum());parts.append(f)
    return parts
def tops(parts,p):
    pp=np.asarray(p,float)
    for f in parts:
        if f.get('cut'):
            g={k:v for k,v in f.items() if k!='cut'};f['top']=float(max(part_height(g,pp[:,0],pp[:,1]).max(),f['y']))
def fit(p,H,erode=2,deep=True):
    s=sample(p,H,erode)
    if not s:return None
    x,y,z,area=s;u,v,ua,ub,va,vb,ar=frame(p)
    f,keep=one(u,v,x,y,z);parts=[f]
    r=z-height(parts,x,y);mae=float(np.mean(np.abs(r[keep])))
    res=dict(single=f['t'],mae1=mae)
    if deep and mae>.18 and len(z)>=60:
        sp=split(u,v,x,y,z)
        if sp:
            tops(sp,p)
            # a part may run on under/through the other (cross gable) or stop at the line
            best=None
            for ka in (1,0):
                for kb in (1,0):
                    q=[dict(sp[0]),dict(sp[1])]
                    if not ka:q[0].pop('cut');q[0].pop('top',None)
                    if not kb:q[1].pop('cut');q[1].pop('top',None)
                    rr=z-height(q,x,y);e=float(np.mean(np.abs(rr)))
                    if best is None or e<best[0]-.01:best=(e,q)
            e2,q=best
            if e2<mae*.7 and mae-e2>.08:
                parts=q;r=z-height(parts,x,y);keep=np.abs(r)<max(.45,2.2*np.sqrt(np.mean(r*r)))
                if keep.mean()<.7:keep=np.ones(len(z),bool)
                mae=float(np.mean(np.abs(r[keep])))
    res.update(parts=parts,n=int(len(z)),mae=mae,maeAll=float(np.mean(np.abs(r))),out=round(float(1-keep.mean()),3),hi=round(float(np.mean(r>.8)),3),lo=round(float(np.mean(r<-.8)),3),
               area=area,L=float(ub-ua),W=float(vb-va),fill=float(area/max(ar,1e-6)))
    pp=np.asarray(p,float);hc=height(parts,pp[:,0],pp[:,1]);res['eave']=float(hc.min());res['eaveHi']=float(hc.max())
    res['ridge']=float(max(height(parts,x,y).max(),hc.max()))
    res['t']='+'.join(q['t'] for q in parts)
    return res,(x,y,z,keep)
