from load import *
import shapely as sh
from shapely.geometry import Polygon,LineString,box
from shapely import affinity
from PIL import Image,ImageDraw
from scipy.ndimage import binary_erosion
from concurrent.futures import ProcessPoolExecutor
OFF=252.217
dsm=np.load(W+'/dsm.npy',mmap_mode='r');m1=np.load(W+'/m1_2.npy',mmap_mode='r');m3=np.load(W+'/m3_2.npy',mmap_mode='r')
MOD={b['i']:b for b in json.load(open(W+'/mods.json'))}
def axis(p):
    e=np.roll(p,-1,0)-p;L=np.hypot(*e.T);a=np.arctan2(e[:,1],e[:,0])*4;return math.atan2((L*np.sin(a)).sum(),(L*np.cos(a)).sum())/4
def irls(A,y,n=8):
    w=np.ones(len(y))
    for _ in range(n):
        c=np.linalg.lstsq(A*w[:,None],y*w,rcond=None)[0];r=y-A@c;w=1/np.sqrt(np.maximum(abs(r),.06))
    return c
STEPN=1500
cost=lambda r:float(np.minimum(abs(r),2.0).mean())
def prim(u,v,h,ub,vb):
    """candidates: list of (score, kind, params, predict)"""
    out=[];o=np.ones_like(u);c=float(np.median(h));out.append((cost(h-c),'flat',[c]))
    if len(u)<14:return out
    s=irls(np.c_[o,u,v],h);sl=math.hypot(s[1],s[2])
    if .02<sl<1.3:out.append((cost(h-(s[0]+s[1]*u+s[2]*v))+.05,'shed',[float(q) for q in s]))
    for ax in(0,1):
        a,b=(v,u) if ax==0 else(u,v);(a0,a1),(b0,b1)=(vb,ub) if ax==0 else(ub,vb);w=a1-a0;l=b1-b0
        if w<3 or l<2.5:continue
        best=None
        for f in np.linspace(.3,.7,9):
            q=a0+f*w;d=a-q;A=np.c_[o,np.maximum(-d,0),np.maximum(d,0)];k=irls(A,h,5);r=cost(h-A@k)
            if min(-k[1],-k[2])<.08 or max(-k[1],-k[2])>2.2:continue
            if best is None or r<best[0]:best=(r,q,k)
        if best is None:continue
        r,q,k=best;R,sl,sr=float(k[0]),float(-k[1]),float(-k[2]);out.append((r+.06,'gable',[ax,float(q),R,sl,sr]))
        g=R-np.where(a<q,sl*(q-a),sr*(a-q));E=R-(sl*(q-a0)+sr*(a1-q))/2;mid=(b0+b1)/2
        for t in np.linspace(.0,.42,6)*l:
            run=l/2-t
            if run<.8:continue
            e=(R-E)/run
            if e>2.2:continue
            p=np.minimum(g,R-e*np.maximum(0,abs(b-mid)-t))
            for sg in(0,1,-1): # both ends or a single hipped end
                pp=p if sg==0 else np.where((b-mid)*sg>0,p,g)
                out.append((cost(h-pp)+.09,'hip',[ax,float(q),R,sl,sr,float(mid),float(t),float(e),sg]))
        # refit ridge height for hips
    return out
def pred(kind,k,u,v):
    if kind=='flat':return np.full_like(u,k[0])
    if kind=='shed':return k[0]+k[1]*u+k[2]*v
    ax=k[0];a,b=(v,u) if ax==0 else(u,v);q,R,sl,sr=k[1:5];g=R-np.where(a<q,sl*(q-a),sr*(a-q))
    if kind=='gable':return g
    mid,t,e,sg=k[5:];p=np.minimum(g,R-e*np.maximum(0,abs(b-mid)-t));return p if sg==0 else np.where((b-mid)*sg>0,p,g)
def leaf(pl,u,v,h):
    a=pl.bounds;c=prim(u,v,h,(a[0],a[2]),(a[1],a[3]));return min(c,key=lambda q:q[0])
def split(pl,u,v,h,depth):
    b=leaf(pl,u,v,h);best=(b[0],[(pl,b)])
    if depth==0 or b[0]<.24 or len(u)<40:return best
    a=pl.bounds;cs=[]
    for ax in(0,1):
        s=u if ax==0 else v;lo,hi=(a[0],a[2]) if ax==0 else(a[1],a[3])
        if hi-lo<5:continue
        co=np.array(pl.exterior.coords)[:,ax];cand=sorted(set(np.round(co[(co>lo+2)&(co<hi-2)],2)));g=np.arange(lo+2,hi-1.99,max(.5,(hi-lo)/40))
        for q in list(cand)+list(g):
            L=s<q;nL=L.sum()
            if nL<10 or len(s)-nL<10:continue
            # cheap: best of flat/plane per side
            t=0
            for M in(L,~L):
                y=h[M];x=abs(y-np.median(y));z=np.minimum(x,2).sum()
                if z>.3*len(y):
                    A=np.c_[np.ones(len(y)),u[M],v[M]];r=y-A@np.linalg.lstsq(A,y,rcond=None)[0];z=min(z,np.minimum(abs(r),2).sum())
                t+=z
            cs.append((t/len(h)-(.02 if q in cand else 0),ax,q))
    cs.sort()
    used=[]
    for t,ax,q in cs:
        if any(ax==A and abs(q-Q)<1.2 for A,Q in used):continue
        used.append((ax,q))
        if len(used)>4:break
        bx=(box(-9e3,-9e3,q,9e3),box(q,-9e3,9e3,9e3)) if ax==0 else(box(-9e3,-9e3,9e3,q),box(-9e3,q,9e3,9e3));s=u if ax==0 else v;ps=[];tot=0;ok=True
        for B,M in zip(bx,(s<q,s>=q)):
            c=pl.intersection(B);gs=[g for g in getattr(c,'geoms',[c]) if g.geom_type=='Polygon' and g.area>.3]
            if len(gs)!=1:ok=False;break
            r=split(gs[0],u[M],v[M],h[M],depth-1);tot+=r[0]*M.sum();ps+=r[1]
        if not ok:continue
        tot=tot/len(h)+.07
        if tot<best[0]:best=(tot,ps)
    return best
def work(i):
    b=MOD[i];p=np.array(b['p'],float);pl=Polygon(p,[q for q in b.get('ho') or [] if len(q)>2])
    if not pl.is_valid or pl.geom_type!='Polygon' or not np.isfinite(b.get('yg',np.nan)):return i,None
    a0=np.floor((p.min(0)-[X0,Z0])/P).astype(int)-1;a1=np.ceil((p.max(0)-[X0,Z0])/P).astype(int)+2
    if a0.min()<0 or a1[0]>=NC or a1[1]>=NR:return i,None
    w,h=a1-a0;I=Image.new('L',(int(w),int(h)));D=ImageDraw.Draw(I);D.polygon([tuple(q) for q in((p-[X0,Z0])/P-a0)],fill=1)
    for q in b.get('ho') or []:D.polygon([tuple(z) for z in(np.array(q)-[X0,Z0])/P-a0],fill=0)
    M=np.array(I)>0;E=binary_erosion(M,iterations=2)
    if E.sum()<16:E=binary_erosion(M)
    if E.sum()<8:return i,None
    sl=np.s_[a0[1]:a1[1],a0[0]:a1[0]];S=b['yg']+.14;H=np.asarray(dsm[sl]).astype(float)-OFF-S;C=np.asarray(m1[sl]).astype(float)-S
    jj,ii=np.nonzero(E&~np.isnan(H));x=(ii+a0[0]+.5)*P+X0;z=(jj+a0[1]+.5)*P+Z0;y=H[jj,ii];cur=C[jj,ii]
    th=axis(p);c=pl.centroid;cs,sn=math.cos(th),math.sin(th);dx,dz=x-c.x,z-c.y;u=dx*cs+dz*sn;v=-dx*sn+dz*cs
    R=lambda g:affinity.affine_transform(g,[cs,sn,-sn,cs,-c.x*cs-c.y*sn,c.x*sn-c.y*cs])
    pr=sh.make_valid(R(pl));
    if pr.geom_type!='Polygon':return i,None
    step=max(1,len(u)//STEPN);sel=slice(None,None,step)
    tot,ps=split(pr,u[sel],v[sel],y[sel],3 if pl.area>90 else(2 if pl.area>45 else 0))
    # evaluate
    f=np.full(len(u),np.nan)
    for g,q in ps:
        k=sh.contains_xy(sh.buffer(g,.02),u,v)&np.isnan(f);f[k]=pred(q[1],q[2],u[k],v[k])
    k=~np.isnan(f);r=y[k]-f[k];e=y-cur
    return i,dict(i=i,th=th,c=[c.x,c.y],parts=[dict(p=[[float(s) for s in t] for t in g.exterior.coords[:-1]],ho=[[[float(s) for s in t] for t in q.coords[:-1]] for q in g.interiors],k=q[1],a=q[2],s=q[0]) for g,q in ps],fit=float(np.median(abs(r))),fit80=float(np.percentile(abs(r),80)),cur=float(np.nanmedian(abs(e))),cur80=float(np.nanpercentile(abs(e),80)),bias=float(np.nanmedian(e)),in3=float((abs(r)<.35).mean()),n=int(len(u)))
if __name__=='__main__':
    ids=[int(q) for q in sys.argv[2:]] or list(MOD)
    os.environ['OMP_NUM_THREADS']='1'
    with ProcessPoolExecutor(os.cpu_count()) as ex:o={i:r for i,r in ex.map(work,ids,chunksize=8) if r}
    json.dump(o,open(sys.argv[1],'w'));print(len(o))
