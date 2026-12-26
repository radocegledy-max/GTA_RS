# Round 67b: the roof as the planes the scan itself shows. Cells of the 0.5 m DSM over the plan are grouped into
# planes (RANSAC on connected cells, at least 3 m2), neighbouring planes meet in their intersection line (ridge,
# valley) or, where they do not meet, in a straight step; the lines cut the plan into faces, each face takes the
# plane most of its cells belong to. mesh(): vertices [x, z, y above base], triangles, the last `n` of them vertical.
import numpy as np
from scipy.ndimage import label, distance_transform_edt
from shapely.geometry import Polygon, LineString
from shapely.ops import polygonize, unary_union
import shapely

MINC=12            # 3 m2 of 0.5 m cells
def _comp(mask2d,seed):
    L,_=label(mask2d);k=L[seed]
    return L==k if k else np.zeros_like(mask2d)

def segment(r,seed=1,MINC=MINC):
    """labels of the cells of r (fit67.Roof) and plane coefficients [c0,cx,cy] about (x0,y0)"""
    rng=np.random.default_rng(seed);n=r.n;x0,y0=float(r.x.mean()),float(r.y.mean())
    X=np.c_[np.ones(n),r.x-x0,r.y-y0];z=r.z;sh=r.M.shape
    idx=-np.ones(sh,int);idx[r.rr,r.cc]=np.arange(n)
    def grid(m):
        g=np.zeros(sh,bool);g[r.rr[m],r.cc[m]]=True;return g
    rem=r.keep.copy();lab=-np.ones(n,int);PL=[]
    for _ in range(12):
        cand=np.flatnonzero(rem)
        if len(cand)<MINC:break
        best=None
        for s in rng.choice(cand,min(len(cand),140),replace=False):
            d=rem&(np.abs(r.x-r.x[s])<=1.01)&(np.abs(r.y-r.y[s])<=1.01)
            if d.sum()<6:continue
            c=np.linalg.lstsq(X[d],z[d],rcond=None)[0]
            if np.hypot(c[1],c[2])>1.8 or abs(X[s]@c-z[s])>.15:continue
            g=_comp(grid(rem&(np.abs(X@c-z)<.15)),(r.rr[s],r.cc[s]));k=int(g.sum())
            if best is None or k>best[0]:best=(k,g)
        if best is None or best[0]<MINC:break
        m=best[1][r.rr,r.cc]
        for _ in range(2):
            c=np.linalg.lstsq(X[m],z[m],rcond=None)[0]
            L,_=label(grid(rem&(np.abs(X@c-z)<.18)));ids=np.bincount(L[r.rr[m],r.cc[m]],minlength=2);ids[0]=0
            if ids.max()==0:break
            m=(L==ids.argmax())[r.rr,r.cc]
        if m.sum()<MINC or np.hypot(c[1],c[2])>1.8:rem&=~m;continue
        c=np.linalg.lstsq(X[m],z[m],rcond=None)[0]
        lab[m]=len(PL);PL.append(c);rem&=~m
    if not PL:return None
    PL=np.array(PL);R=np.abs(X@PL.T-z[:,None])
    # cells left over join the neighbouring plane they lie nearest to, the rest the nearest plane in plan
    for _ in range(40):
        G=-np.ones(sh,int);G[r.rr,r.cc]=lab;ch=0
        for k in np.flatnonzero((lab<0)&r.keep):
            nb=G[max(0,r.rr[k]-1):r.rr[k]+2,max(0,r.cc[k]-1):r.cc[k]+2];nb=np.unique(nb[nb>=0])
            if len(nb):
                j=nb[np.argmin(R[k,nb])]
                if R[k,j]<.5:lab[k]=j;ch+=1
        if not ch:break
    G=-np.ones(sh,int);G[r.rr,r.cc]=lab
    _,(ii,jj)=distance_transform_edt(G<0,return_indices=True);F=G[ii,jj]
    return F,PL,(x0,y0),idx

def _lines(r,F,PL,o,idx):
    """ridges/valleys and steps between neighbouring planes: (point, unit direction)"""
    x0,y0=o;out=[];pairs={}
    for dr,dc in ((0,1),(1,0)):
        a=idx[:F.shape[0]-dr,:F.shape[1]-dc];b=idx[dr:,dc:];m=(a>=0)&(b>=0)
        a=a[m];b=b[m];la=F[r.rr[a],r.cc[a]];lb=F[r.rr[b],r.cc[b]];d=la!=lb
        for i,j,p,q in zip(la[d],lb[d],a[d],b[d]):
            pairs.setdefault((min(i,j),max(i,j)),[]).append([(r.x[p]+r.x[q])/2,(r.y[p]+r.y[q])/2])
    axes=[r.u,r.v]
    for (i,j),M in pairs.items():
        M=np.array(M)
        if len(M)<3:continue
        d=PL[i]-PL[j];g=np.hypot(d[1],d[2])
        if g>.1:
            dist=np.abs(d[0]+d[1]*(M[:,0]-x0)+d[2]*(M[:,1]-y0))/g
            if np.median(dist)<.6:
                nrm=np.array([d[1],d[2]])/g;pt=np.array([x0,y0])-nrm*d[0]/g;out.append((pt,np.array([-nrm[1],nrm[0]])));continue
        left=np.ones(len(M),bool)
        for _ in range(2):
            if left.sum()<3:break
            Q=M[left];best=None;c=Q-Q.mean(0);w=np.linalg.svd(c,full_matrices=False)[2][0]
            for a,dirv in enumerate(axes+[w]):
                nrm=np.array([-dirv[1],dirv[0]]);off=Q@nrm
                for oc in off:
                    k=(np.abs(off-oc)<.4).sum()*(1. if a<2 else .75)
                    if best is None or k>best[0]:best=(k,dirv,nrm,float(off[np.abs(off-oc)<.4].mean()))
            if best[0]<3:break
            _,dirv,nrm,oc=best;out.append((nrm*oc,np.array(dirv)))
            t=np.flatnonzero(left);left[t[np.abs(Q@nrm-oc)<.4]]=False
    # one line for near duplicates
    keep=[]
    for pt,dv in out:
        nrm=np.array([-dv[1],dv[0]])
        if any(abs(abs(dv@d2)-1)<.002 and abs((pt-p2)@nrm)<.3 for p2,d2 in keep):continue
        keep.append((pt,dv))
    return keep

def _ears(ring):
    """triangles of a simple ring (indices), in the orientation of the ring"""
    P=np.asarray(ring,float);n=len(P);V=list(range(n));out=[]
    area=lambda a,b,c:(P[b][0]-P[a][0])*(P[c][1]-P[a][1])-(P[c][0]-P[a][0])*(P[b][1]-P[a][1])
    sgn=np.sign(sum(P[i][0]*P[(i+1)%n][1]-P[(i+1)%n][0]*P[i][1] for i in range(n))) or 1
    guard=0
    while len(V)>3 and guard<5000:
        guard+=1;m=len(V);done=False
        for k in range(m):
            a,b,c=V[k-1],V[k],V[(k+1)%m];ar=area(a,b,c)*sgn
            if ar<=1e-12:
                if abs(ar)<=1e-12:V.pop(k);done=True;break
                continue
            ok=True
            for t in V:
                if t in (a,b,c):continue
                if area(a,b,t)*sgn>=-1e-12 and area(b,c,t)*sgn>=-1e-12 and area(c,a,t)*sgn>=-1e-12:ok=False;break
            if ok:out.append((a,b,c));V.pop(k);done=True;break
        if not done:return None
    if len(V)==3 and abs(area(*V))>1e-12:out.append(tuple(V))
    return out

def mesh(r,p,base,seed=1,minc=MINC,floor=None):
    """dict(v,t,n,h,top,planes,fit,p90) or (None, reason)"""
    S=segment(r,seed,minc)
    if S is None:return None,'no plane'
    F,PL,(x0,y0),idx=S
    Fp=Polygon(p).buffer(0)
    if Fp.geom_type!='Polygon' or Fp.interiors:return None,'plan'
    P0=np.asarray(Fp.exterior.coords[:-1]);sg=1 if Polygon(p).exterior.is_ccw else -1
    segs=[Fp.exterior]
    for pt,dv in _lines(r,F,PL,(x0,y0),idx):
        # the whole line: clipped ends would not be noded with the outline
        t=(np.asarray(Fp.centroid.coords[0])-pt)@dv;c=pt+dv*t;segs.append(LineString([c-dv*300,c+dv*300]))
    cells=[c for c in polygonize(unary_union(segs)) if c.area>1e-4 and Fp.buffer(1e-6).contains(c.representative_point())]
    if not cells or abs(sum(c.area for c in cells)-Fp.area)>.01*Fp.area:return None,'cells'
    lab=F[r.rr,r.cc];cl=-np.ones(len(cells),int);own=-np.ones(r.n,int)
    for k,c in enumerate(cells):
        m=shapely.contains_xy(c,r.x,r.y);own[m]=k
        if m.any():cl[k]=np.bincount(lab[m]).argmax()
    for _ in range(len(cells)):
        todo=np.flatnonzero(cl<0)
        if not len(todo):break
        for k in todo:
            best=(0,-1)
            for j in np.flatnonzero(cl>=0):
                l=cells[k].boundary.intersection(cells[j].boundary).length
                if l>best[0]:best=(l,cl[j])
            cl[k]=best[1]
    if (cl<0).any():return None,'label'
    if floor is not None:
        # a measured wall head: where a plane runs below it the roof stays flat at the wall head
        PL=np.vstack([PL,[floor+base,0,0]]);nc=[];nl=[];BIG=Fp.buffer(50).envelope
        for c,j in zip(cells,cl):
            a=PL[j];g=np.hypot(a[1],a[2]);ys=[a[0]+a[1]*(x-x0)+a[2]*(y-y0)-base for x,y in c.exterior.coords]
            if min(ys)>=floor-.02:nc.append(c);nl.append(j);continue
            if max(ys)<=floor+.02 or g<1e-6:nc.append(c);nl.append(len(PL)-1);continue
            n2=np.array([a[1],a[2]])/g;pt=np.array([x0,y0])+n2*(floor+base-a[0])/g;t=np.array([-n2[1],n2[0]])
            half=Polygon([pt-t*400,pt+t*400,pt+t*400+n2*400,pt-t*400+n2*400])
            for piece,lab2 in ((c.intersection(half),j),(c.difference(half),len(PL)-1)):
                for q in (piece.geoms if hasattr(piece,'geoms') else [piece]):
                    if q.geom_type=='Polygon' and q.area>1e-4:nc.append(q);nl.append(lab2)
        cells=nc;cl=np.array(nl);own=-np.ones(r.n,int)
        for k,c in enumerate(cells):own[shapely.contains_xy(c,r.x,r.y)]=k
    faces=[]
    for j in np.unique(cl):
        mine=[cells[k] for k in np.flatnonzero(cl==j)];u=unary_union(mine)
        gs=list(u.geoms) if u.geom_type=='MultiPolygon' else [u]
        if any(g.geom_type!='Polygon' or g.interiors for g in gs):gs=mine
        for g in gs:
            ring=[tuple(float(t) for t in np.round(c,4)) for c in g.exterior.coords[:-1]]
            ring=[c for k,c in enumerate(ring) if c!=ring[k-1]]
            if len(ring)<3 or Polygon(ring).area<1e-5:continue
            if (1 if g.exterior.is_ccw else -1)!=sg:ring=ring[::-1]
            faces.append([ring,PL[j]])
    # shared vertices on every edge they lie on
    V=np.array(sorted({c for f in faces for c in f[0]}))
    for f in faces:
        ring=f[0];new=[]
        for a,b in zip(ring,ring[1:]+ring[:1]):
            new.append(a);A=np.array(a);d=np.array(b)-A;l=np.hypot(*d)
            if l<1e-9:continue
            t=((V-A)@d)/l/l;off=np.abs((V[:,0]-A[0])*d[1]-(V[:,1]-A[1])*d[0])/l
            for k in np.argsort(t):
                if 1e-6<t[k]<1-1e-6 and off[k]<2e-4:new.append(tuple(V[k]))
        f[0]=[c for k,c in enumerate(new) if c!=new[k-1]]
    # a plane carried beyond its cells is held within what the scan has (0.3 m of play); how far it went is reported
    zs=r.z[r.keep]-base;zlo,zhi=float(np.percentile(zs,.5))-.3,float(np.percentile(zs,99.5))+.3;raw=[]
    def hgt(c,pt):
        y=float(c[0]+c[1]*(pt[0]-x0)+c[2]*(pt[1]-y0)-base);raw.append(y);return min(zhi,max(zlo,y))
    edge={}
    for k,(ring,c) in enumerate(faces):
        for a,b in zip(ring,ring[1:]+ring[:1]):edge[(a,b)]=k
    vs=[];vi={}
    def vid(pt,y):
        key=(pt[0],pt[1],round(y,3))
        if key not in vi:vi[key]=len(vs);vs.append([pt[0],pt[1],round(y,3)])
        return vi[key]
    # contour: boundary edges along each plan edge in the order of the edge, so that walls follow each face
    cont=[[] for _ in P0];low=1e9
    for (a,b),k in edge.items():
        if (b,a) in edge:continue
        for e in range(len(P0)):
            A=P0[e];d=P0[(e+1)%len(P0)]-A;l=np.hypot(*d)
            if l<1e-6:continue
            ta,tb=((np.array(a)-A)@d)/l,((np.array(b)-A)@d)/l
            oa=abs((a[0]-A[0])*d[1]-(a[1]-A[1])*d[0])/l;ob=abs((b[0]-A[0])*d[1]-(b[1]-A[1])*d[0])/l
            if oa<3e-4 and ob<3e-4 and -1e-3<min(ta,tb) and max(ta,tb)<l+1e-3:
                s=sorted([(ta,a),(tb,b)]);cont[e].append((s[0][0],s[0][1],s[1][1],k));break
        else:
            # millimetre edges of a plan with doubled corners carry no wall
            if np.hypot(a[0]-b[0],a[1]-b[1])>.02:return None,'contour %s %s'%(a,b)
    start=0
    for e in range(len(P0)):
        if cont[e] and cont[e-1]:
            c1=max(cont[e-1])[2:];c0=min(cont[e])
            if abs(hgt(faces[c1[1]][1],c1[0])-hgt(faces[c0[3]][1],c0[1]))<.02:start=e;break
    for e in list(range(start,len(P0)))+list(range(start)):
        for _,a,b,k in sorted(cont[e]):
            ya,yb=hgt(faces[k][1],a),hgt(faces[k][1],b);low=min(low,ya,yb);vid(a,ya);vid(b,yb)
    tris=[];steep=[]
    for ring,c in faces:
        e=_ears(ring)
        if e is None:return None,'ears'
        ids=[vid(pt,hgt(c,pt)) for pt in ring]
        tris+=[(ids[a],ids[b],ids[d]) for a,b,d in e]
    for (a,b),k in edge.items():
        j=edge.get((b,a))
        if j is None or j<k:continue
        fa,fb,ga,gb=hgt(faces[k][1],a),hgt(faces[k][1],b),hgt(faces[j][1],a),hgt(faces[j][1],b)
        if max(abs(fa-ga),abs(fb-gb))<.03:continue
        q=[vid(a,fa),vid(b,fb),vid(b,gb),vid(a,ga)]
        for t in ((q[0],q[1],q[2]),(q[0],q[2],q[3])):
            if len(set(t))==3:steep.append(t)
    # the roof on the cells of the scan
    H=np.full(r.n,np.nan)
    for k,c in enumerate(cells):
        m=own==k;H[m]=PL[cl[k]][0]+PL[cl[k]][1]*(r.x[m]-x0)+PL[cl[k]][2]*(r.y[m]-y0)
    sel=r.keep&np.isfinite(H);res=(r.z-H)[sel]
    if sel.sum()<24:return None,'cells'
    top=max(v[2] for v in vs)
    over=float(max(raw)-zhi+.3);under=float(zlo+.3-min(raw))
    return dict(v=vs,t=tris+steep,n=len(steep),h=round(low,3),top=round(top,3),planes=int(len(np.unique(cl))),faces=len(faces),
                over=over,under=under,fit=float(np.abs(res).mean()),p90=float(np.percentile(np.abs(res),90)),H=H-base,area=float(sum(Polygon(f[0]).area for f in faces)/Fp.area)),None

def mesh_height(m,x,z):
    """height of a mesh dict at points (pitched triangles only); nan outside"""
    x=np.asarray(x,float);z=np.asarray(z,float);out=np.full(x.shape,np.nan);V=np.array(m['v']);T=m['t'][:len(m['t'])-m['n']]
    for a,b,c in T:
        A,B,C=V[a],V[b],V[c];d=(B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1])
        if abs(d)<1e-12:continue
        u=((x-A[0])*(C[1]-A[1])-(C[0]-A[0])*(z-A[1]))/d;w=((B[0]-A[0])*(z-A[1])-(x-A[0])*(B[1]-A[1]))/d
        k=(u>=-1e-9)&(w>=-1e-9)&(u+w<=1+1e-9);out[k]=A[2]+u[k]*(B[2]-A[2])+w[k]*(C[2]-A[2])
    return out
