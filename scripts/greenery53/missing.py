import numpy as np,json,sys,collections
from scipy import ndimage as nd
from scipy.spatial import cKDTree
O=sys.argv[1];W='/tmp/claude-0/s/895844480482/scratchpad/work';CAP=int(sys.argv[2])
X0,Z0,NC,NR,P=-3300,-2060,11264,9216,.5
Nm=np.load(W+'/ndsm.npy',mmap_mode='r');B=np.load(O+'/bld.npy',mmap_mode='r');RD=np.load(O+'/road.npy',mmap_mode='r');SW=np.load(O+'/sw.npy',mmap_mode='r')
FE=np.load(O+'/fence.npy',mmap_mode='r');WT=np.load(O+'/water.npy',mmap_mode='r');rgb=np.load(O+'/rgb.npy',mmap_mode='r');LO=np.load(O+'/lores.npy',mmap_mode='r')
T=json.load(open(O+'/audit.json'));D={d['n']:d for d in json.load(open(O+'/decisions.json'))}
xy=[];rvs=[]
for n,t in enumerate(T):
    d=D.get(n)
    if d and d['act']==['remove']:continue
    xy.append([d['x'],d['z']] if d else [t['x'],t['z']])
    h,w=(d['h'],d['w']) if d else (t['h'],t.get('w',1))
    rvs.append(1.15*min(4.8,.36*h)*w if t['s']=='g90' else .437*h*w)
xy=np.array(xy);rvs=np.array(rvs);TK=cKDTree(xy)
C=np.load(W+'/treecand.npy');C=C[C[:,2]>=4.0]
dd,_=TK.query(C[:,:2]);C=C[dd>3.0];print('peaks >=4 m with no model tree within 3 m',len(C))
K=16;yy,xx=np.mgrid[-K:K+1,-K:K+1];DD=np.hypot(yy,xx)*P
# distance to car road (coarse, 2 m grid)
rc=np.array(RD[::4,::4])==1;dR=nd.distance_transform_edt(~rc)*2
out=[];rej=collections.Counter()
for x,z,h,rg in C:
    j=int((z-Z0)/P);i=int((x-X0)/P)
    if not(K<=j<NR-K and K<=i<NC-K):rej['edge']+=1;continue
    s=(slice(j-K,j+K+1),slice(i-K,i+K+1))
    b=np.array(B[s])
    if nd.binary_dilation(b,iterations=2)[K,K]:rej['building']+=1;continue
    rd=np.array(RD[s]);wt=np.array(WT[s]);sw=np.array(SW[s]);fe=np.array(FE[s])
    if rd[K,K] in(1,5) or wt[K,K]==3:rej['road/rail/river']+=1;continue
    n=np.nan_to_num(np.array(Nm[s])).clip(0,60);nb=np.where(nd.binary_dilation(b),0,n)
    px=np.array(rgb[s]).astype('f4');gi=(2*px[...,1]-px[...,0]-px[...,2])/(px.sum(2)+1)
    if px[K,K,0]==60 and px[K,K,1]==0:rej['no ortho']+=1;continue
    g=float((gi[DD<=2.0]>.07).mean())
    if g<.5:rej['not green']+=1;continue
    if float(n[K-2:K+3,K-2:K+3].mean())<.45*h:rej['not solid (pole/wire)']+=1;continue
    R=7.5
    for r in np.arange(1,7.1,.5):
        m=np.abs(DD-r)<.3
        if np.mean(nb[m]<.5*h)>.5:R=float(r);break
    if R<max(1.5,.2*h):rej['too slim (pole/mast)']+=1;continue
    cm=(nb>=.5*h)&(DD<=R)
    if cm.sum()<8 or float((gi[cm]>.07).mean())<.65 or (R<=2 and g<.6) or float(np.median(px.sum(2)[cm]))/3>150:rej['crown cells not green']+=1;continue
    near=TK.query_ball_point([x,z],R+1.0)
    dn,kn=TK.query([x,z])
    if len(near)>=2 or dn<.8*rvs[kn]:rej['crown already covered by model trees']+=1;continue
    dx=dz=0.
    if rd[K,K] or sw[K,K] or nd.binary_dilation(fe)[K,K]:
        f=(~b)&(rd==0)&(~sw)&(wt<2)&(~nd.binary_dilation(fe))&(DD<=1.6)&(nb>=2)
        if not f.any():rej['sidewalk/path/fence, no free ground']+=1;continue
        k=np.unravel_index(np.where(f,DD,99).argmin(),DD.shape);dx=(k[1]-K)*P;dz=(k[0]-K)*P
    out.append([x+dx,z+dz,h,min(R,6.5),g,float(dR[j//4,i//4]),int(LO[j,i]),rg])
print(dict(rej));out=np.array(out);print('valid',len(out))
# greedy spacing between additions (tallest first)
o=np.argsort(-out[:,2]);KT=cKDTree(out[:,:2]);keep=np.ones(len(out),bool)
for i in o:
    if keep[i]:
        for j in KT.query_ball_point(out[i,:2],max(3.0,min(.35*out[i,2],.9*out[i,3]+.6))):
            if j!=i and out[j,2]<=out[i,2]:keep[j]=False
out=out[keep];print('spaced',len(out))
town=(np.abs(out[:,0]+300)<1500)&(np.abs(out[:,1])<1300)
print('town',town.sum(),'dR<30',(out[:,5]<30).sum(),'dR<60',(out[:,5]<60).sum(),'town&dR<40',(town&(out[:,5]<40)).sum())
# priority: visible from streets (distance to a car road), then town core, then height
pri=out[:,5]+np.where(town,0,25)-np.minimum(out[:,2],20)*.5
o=np.argsort(pri)[:CAP];sel=out[o];print('selected',len(sel),'max road distance',sel[:,5].max(),'heights',np.percentile(sel[:,2],[5,50,95]))
np.save(O+'/missing_all.npy',out);np.save(O+'/missing_sel.npy',sel)
