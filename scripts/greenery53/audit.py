import numpy as np,json,sys,collections
from scipy import ndimage as nd
O=sys.argv[1];W='/tmp/claude-0/s/895844480482/scratchpad/work'
X0,Z0,NC,NR,P=-3300,-2060,11264,9216,.5
Nm=np.load(W+'/ndsm.npy',mmap_mode='r')
Bm=np.load(O+'/bld.npy',mmap_mode='r');RDm=np.load(O+'/road.npy',mmap_mode='r');SWm=np.load(O+'/sw.npy',mmap_mode='r');FEm=np.load(O+'/fence.npy',mmap_mode='r');WTm=np.load(O+'/water.npy',mmap_mode='r')
rgbm=np.load(O+'/rgb.npy',mmap_mode='r');LOm=np.load(O+'/lores.npy',mmap_mode='r')
T=json.load(open(sys.argv[2] if len(sys.argv)>2 else O+'/trees.json'))
def disk(r):
    k=int(np.ceil(r/P));y,x=np.mgrid[-k:k+1,-k:k+1];return (np.hypot(x,y)*P<=r)
yy,xx=np.mgrid[-14:15,-14:15];d=np.hypot(yy,xx)*P
rings=[(r,yy[np.abs(d-r)<.3],xx[np.abs(d-r)<.3]) for r in np.arange(1,7.1,.5)]
TS=1024;MG=64
bins=collections.defaultdict(list)
for t in T:
    j=int((t['z']-Z0)/P);i=int((t['x']-X0)/P)
    if not(16<=j<NR-16 and 16<=i<NC-16):t['out']=1;continue
    bins[(j//TS,i//TS)].append((t,j,i))
for (bj,bi),lst in bins.items():
    j0=max(0,bj*TS-MG);j1=min(NR,(bj+1)*TS+MG);i0=max(0,bi*TS-MG);i1=min(NC,(bi+1)*TS+MG)
    N=np.nan_to_num(np.array(Nm[j0:j1,i0:i1])).clip(0,60);B=np.array(Bm[j0:j1,i0:i1]);RD=np.array(RDm[j0:j1,i0:i1]);SW=SWm[j0:j1,i0:i1];FE=np.array(FEm[j0:j1,i0:i1]);WT=WTm[j0:j1,i0:i1]
    rgb=np.array(rgbm[j0:j1,i0:i1]).astype('f4')
    Nb=np.where(nd.binary_dilation(B,iterations=1),0,N)
    dB=nd.distance_transform_edt(~B)*P;dR=nd.distance_transform_edt(~(RD==1))*P;dF=nd.distance_transform_edt(~FE)*P
    M1=nd.maximum_filter(Nb,footprint=disk(1.0));M2=nd.maximum_filter(Nb,footprint=disk(2.0));M3=nd.maximum_filter(Nb,footprint=disk(3.0))
    r_,g_,b_=rgb[...,0],rgb[...,1],rgb[...,2];gi=(2*g_-r_-b_)/(r_+g_+b_+1);br=(r_+g_+b_)/3
    G2=nd.uniform_filter((gi>.04).astype('f4'),9);BR=nd.uniform_filter(br,9);SD=np.sqrt(np.maximum(nd.uniform_filter(br*br,9)-BR**2,0))
    miss=(r_==60)&(g_==0)
    for t,j,i in lst:
        j-=j0;i-=i0
        t['lo']=int(LOm[j+j0,i+i0])+2*int(miss[j,i])
        h2=float(M2[j,i]);pk=max(h2,1e-3);R=7.5
        for r,a,b in rings:
            if np.mean(Nb[j+a,i+b]<.5*pk)>.5:R=float(r);break
        t.update(h1=round(float(M1[j,i]),2),h2=round(h2,2),h3=round(float(M3[j,i]),2),rl=R,inB=bool(B[j,i]),dB=round(float(dB[j,i]),2),rd=int(RD[j,i]),dR=round(float(dR[j,i]),2),
          sw=bool(SW[j,i]),dF=round(float(dF[j,i]),2),wt=bool(WT[j,i]),g=round(float(G2[j,i]),2),br=round(float(BR[j,i]),1),sd=round(float(SD[j,i]),1),nraw=round(float(N[j,i]),2))
json.dump(T,open(sys.argv[3] if len(sys.argv)>3 else O+'/audit.json','w'))
for s in sorted(set(t['s'] for t in T)):
    a=[t for t in T if t['s']==s];v=[t for t in a if 'h2' in t]
    c=collections.Counter()
    for t in v:
        c['inB']+=t['inB'];c['road']+=(t['rd']==1 and not t['inB']);c['sw']+=(t['sw'] and t['rd']!=1 and not t['inB']);c['walk']+=t['rd'] in(2,3,4);c['rail']+=t['rd']==5;c['water']+=t['wt']
        c['h3<2']+=t['h3']<2;c['h2<2']+=t['h2']<2;c['hi>30%']+=(t['h3']>=2 and t['h']>1.3*t['h3']);c['lo>30%']+=(t['h2']>=2 and t['h']<.7*t['h2']);c['fence<.4']+=t['dF']<.4
    print(s,len(a),'out',len(a)-len(v),dict(c))
