import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
# deeper partition for the buildings whose levels differ from the scan
import sys;ids_=None
import fit as FT
from fit import *
def cutbest(pl,u,v,h):
    a=pl.bounds;base=np.minimum(abs(h-np.median(h)),4).sum();best=None
    co=np.array(pl.exterior.coords)
    for ax in(0,1):
        s=u if ax==0 else v;lo,hi=(a[0],a[2]) if ax==0 else(a[1],a[3])
        if hi-lo<5:continue
        cand=set(np.round(co[:,ax],2));g=list(cand)+list(np.arange(lo+2,hi-1.99,.5))
        for q in g:
            if q<lo+1.9 or q>hi-1.9:continue
            L=s<q
            if L.sum()<24 or (~L).sum()<24:continue
            t=sum(np.minimum(abs(h[M]-np.median(h[M])),4).sum() for M in(L,~L))*(.985 if q in cand else 1)
            if best is None or t<best[0]:best=(t,ax,q)
    return base,best
from scipy.ndimage import label,binary_opening
def tower(g,u,v,h):
    a=g.bounds;st=1.;n,m=int((a[3]-a[1])/st)+2,int((a[2]-a[0])/st)+2;G=np.zeros((n,m));N=np.zeros((n,m));i=((v-a[1])/st).astype(int).clip(0,n-1);j=((u-a[0])/st).astype(int).clip(0,m-1)
    md=np.median(h);np.add.at(G,(i,j),h);np.add.at(N,(i,j),1);Z=np.where(N>0,G/np.maximum(N,1),md)-md;best=None
    for K in(Z>1.8,Z<-1.8):
        L,c=label(binary_opening(K,np.ones((2,2))))
        for k in range(1,c+1):
            q=L==k;ar=q.sum()
            if ar<14:continue
            y=np.nonzero(q.sum(1)>=.4*np.median(q.sum(1)[q.sum(1)>0]))[0];x=np.nonzero(q.sum(0)>=.4*np.median(q.sum(0)[q.sum(0)>0]))[0]
            if len(x)<3 or len(y)<3:continue
            f=q[y[0]:y[-1]+1,x[0]:x[-1]+1].mean()
            if f<.6:continue
            w=abs(Z[q]).sum()
            if best is None or w>best[0]:best=(w,[a[0]+x[0]*st,a[1]+y[0]*st,a[0]+(x[-1]+1)*st,a[1]+(y[-1]+1)*st])
    if not best:return None
    r=best[1]
    for k,s in((0,a[0]),(1,a[1]),(2,a[2]),(3,a[3])):
        if abs(r[k]-s)<1.6:r[k]=s
    return r
def split2(pl,u,v,h,depth):
    L=[(pl,np.ones(len(u),bool))];done=[]
    while L and len(L)+len(done)<26:
        n=max(range(len(L)),key=lambda k:np.minimum(abs(h[L[k][1]]-np.median(h[L[k][1]])),4).sum());g,M=L.pop(n)
        base,b=cutbest(g,u[M],v[M],h[M]);lf=leaf(g,u[M],v[M],h[M]);k=M.sum()
        if lf[0]<.2:done.append((g,M));continue
        bb=tower(g,u[M],v[M],h[M])
        weak=b is None or base-b[0]<max(18,.3*base)
        if weak and bb is None and (b is None or base-b[0]<max(18,.12*base)):done.append((g,M));continue
        if weak and bb is not None:
            A,B_,C,D_=bb;I=9e3;bx=[box(A,B_,C,D_),box(-I,-I,A,I),box(C,-I,I,I),box(A,-I,C,B_),box(A,D_,C,I)]
        else:
            t,ax,q=b;bx=(box(-9e3,-9e3,q,9e3),box(q,-9e3,9e3,9e3)) if ax==0 else(box(-9e3,-9e3,9e3,q),box(-9e3,q,9e3,9e3))
        ad=[]
        for B in bx:
            c=g.intersection(B)
            for G in getattr(c,'geoms',[c]):
                if G.geom_type!='Polygon' or G.area<.3:continue
                m=M&sh.contains_xy(sh.buffer(G,.02),u,v)
                if m.sum()<8:
                    m=M&(np.hypot(u-G.centroid.x,v-G.centroid.y)<=np.sort(np.hypot(u[M]-G.centroid.x,v[M]-G.centroid.y))[min(7,k-1)])
                ad.append((G,m))
        L+=ad
    ps=[(g,leaf(g,u[M],v[M],h[M])) for g,M in done+L];return 0,ps
FT.split=split2;FT.STEPN=9000
if __name__=='__main__':
    os.environ['OMP_NUM_THREADS']='1';c={}
    for n in('HIGH','LOW'):
        for r in json.load(open(W+f'/upper_{n}.json')):
            if r[3]<.62 and r[1]>=30:c[r[0]]=c.get(r[0],0)+r[1]*abs(r[2])
    NO={2166,3213,59,3092,3094,3098,3091,3189,4290,6045}
    ids=[i for i,s in c.items() if s>=90 and i in FT.MOD and i not in NO and FT.MOD[i]['c'] not in('canopy','bridge')];print(len(ids))
    with ProcessPoolExecutor(4) as ex:o={i:r for i,r in ex.map(FT.work,ids,chunksize=2) if r}
    json.dump(o,open(W+'/fit2.json','w'))
    A=json.load(open(REPO+'/src/data/aerial-buildings.json'))['roofs'];V=json.load(open(W+'/veg.json'))
    M6=np.load(W+'/m1_6.npy',mmap_mode='r')
    for i,r in sorted(o.items(),key=lambda t:t[1]['fit80']):print(i,FT.MOD[i]['c'][:5],'now' if str(i) in A else '-','cur80 %.1f fit50 %.2f fit80 %.2f in %.2f'%(r['cur80'],r['fit'],r['fit80'],r['in3']),len(r['parts']),'g',round((V.get(str(i)) or {}).get('green',0),1),sep=' ')
