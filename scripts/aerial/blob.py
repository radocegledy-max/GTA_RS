from miss import *
from shapely.ops import unary_union,polygonize
from shapely import affinity
from scipy.ndimage import binary_fill_holes,grey_dilation
S2=[b for i,b in S.items() if i not in REM];GG=[Polygon(b['p']).buffer(0) for b in S2];TT=sh.STRtree(GG)
I=Image.new('L',(NC,NR));D=ImageDraw.Draw(I)
for b in S2:D.polygon([((x-X0)/P,(z-Z0)/P) for x,z in b['p']],fill=1)
M1=binary_dilation(np.array(I)>0,iterations=1)
C=(H>1.9)&~M1;sm=binary_opening(C&(L<.35),np.ones((3,3)));lb,n=label(sm);print(n)
# merge pieces across a crease of one roof
par=np.arange(n+1)
def fd(a):
    while par[a]!=a:par[a]=par[par[a]];a=par[a]
    return a
from collections import defaultdict
cnt=defaultdict(int)
Ln=np.where(C,L,9)
for gap in(1,2,3,4):
    for ax in(0,1):
        A=lb[:-gap] if ax==0 else lb[:,:-gap];B=lb[gap:] if ax==0 else lb[:,gap:];ha=H[:-gap] if ax==0 else H[:,:-gap];hb=H[gap:] if ax==0 else H[:,gap:];mid=C
        k=(A>0)&(B>0)&(A!=B)&(abs(ha-hb)<.5);u,c=np.unique(np.minimum(A[k],B[k]).astype(np.int64)*10**7+np.maximum(A[k],B[k]),return_counts=True)
        for q,w in zip(u,c):cnt[int(q)]+=int(w)
ar=np.bincount(lb.ravel())
for q,w in cnt.items():
    a,b=q//10**7,q%10**7
    if min(ar[a],ar[b])>=20 and w>=12:par[fd(a)]=fd(b)
rt=np.array([fd(i) for i in range(n+1)]);lb=rt[lb]
ob=find_objects(lb);out=[]
for j,s in enumerate(ob):
    if s is None or ar[rt==j+1].sum()*P*P<12:continue
    pad=5;r0,c0=max(0,s[0].start-pad),max(0,s[1].start-pad);sl=np.s_[r0:s[0].stop+pad,c0:s[1].stop+pad];q=lb[sl]==j+1
    q=binary_closing(np.pad(q,4),iterations=2)[4:-4,4:-4]|q;q=binary_fill_holes(q);q=q|(binary_dilation(q)&C[sl]);q&=~(M1[sl]&~q)
    jj,ii=np.nonzero(q);x=X0+(ii+c0+.5)*P;z=Z0+(jj+r0+.5)*P;xz=np.c_[x,z];h=H[sl][q]
    if not(-3270<x.mean()<2010 and -2010<z.mean()<2200):continue
    mr=MultiPoint(xz).minimum_rotated_rectangle;p=np.array(mr.exterior.coords);e=p[1]-p[0];th=math.atan2(e[1],e[0]);c=xz.mean(0);cs,sn=math.cos(th),math.sin(th);uv=np.c_[(xz-c)@[cs,sn],(xz-c)@[-sn,cs]]
    a=len(x)*P*P;lo,hi=np.percentile(uv,1.5,0)-.25,np.percentile(uv,98.5,0)+.25;wd,ln=sorted(hi-lo);fill=a/((hi-lo).prod())
    if fill>.8:g=sh.box(*lo,*hi)
    else:
        u0=np.floor(uv.min(0));n2=(np.ceil(uv.max(0)-u0).astype(int)+1)
        # one-metre staircase in the building's own axes
        G=np.zeros(n2);np.add.at(G,tuple((uv-u0).astype(int).T),1);g=unary_union([sh.box(*(u0+[a_,b_]),*(u0+[a_+1,b_+1])) for a_,b_ in np.argwhere(G>=2)]).buffer(1,join_style=2).buffer(-2,join_style=2).buffer(1,join_style=2)
        if g.is_empty:continue
        if g.geom_type!='Polygon':g=max(g.geoms,key=lambda t:t.area)
        g=Polygon(g.exterior).simplify(1.01);
    g=affinity.affine_transform(g,[cs,-sn,sn,cs,c[0],c[1]])
    nb=unary_union([GG[k].buffer(.02,join_style=2) for k in TT.query(g)])
    ov=g.intersection(nb).area/g.area;g=g.difference(nb)
    if g.is_empty:continue
    if g.geom_type!='Polygon':g=max((t for t in g.geoms if t.geom_type=='Polygon'),key=lambda t:t.area)
    g=Polygon(g.exterior).buffer(-.4,join_style=2).buffer(.4,join_style=2)
    if g.is_empty or g.geom_type!='Polygon' or g.area<10:continue
    out.append(dict(p=[[round(a,2),round(b,2)] for a,b in list(g.exterior.coords)[:-1]],a=float(g.area),h=float(np.median(h)),h9=float(np.percentile(h,92)),fill=float(fill),rough=float(np.median(L[sl][q])),wd=float(wd),ov=float(ov)))
print(len(out));json.dump(out,open(W+'/blob.json','w'))
