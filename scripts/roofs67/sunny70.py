import json,sys,os,numpy as np,cv2
from multiprocessing import Pool
W='/tmp/claude-0/s/895844480482/scratchpad/work';sys.path.insert(0,W)
from oimg import ortho
G='/home/user/gta_rs/'
D=np.load(W+'/dsm.npy',mmap_mode='r');N=np.load(W+'/ndsm.npy',mmap_mode='r');Gr=np.load('/tmp/claude-0/s/895844480482/scratchpad/ag/strechy7.out/green.npy',mmap_mode='r')
B={b['i']:b for b in json.load(open(G+'public/data/rs-buildings-3d.json'))}
R={}
for f in ('roof-fixes67','roof-fixes67b'):
    for k,v in json.load(open(G+f'src/data/{f}.json'))['roofs'].items():
        if 'rgb' in v:R[int(k)]=(f,v)
sun=np.array([.55,.64,.55]);sun/=np.linalg.norm(sun)   # x, up, z : from the south-east
def cells(x0,z0,n):
    c=int(round((x0+3300)*2));r=int(round((z0+2060)*2));s=np.s_[r:r+n,c:c+n]
    return np.array(D[s],float),np.array(N[s],float)
def run(i):
    try:
        p=np.array(B[i]['p'],float);c=p.mean(0);half=max(18,np.ptp(p,0).max()/2+6);n=int(half*4)
        x0=np.round((c[0]-half)*2)/2;z0=np.round((c[1]-half)*2)/2
        d,h=cells(x0,z0,n)
        if d.shape!=(n,n):return i,None
        a=np.asarray(ortho(x0-4,z0-4,n/2+8,(n+16)*2)).astype(np.float32)   # 0.25 m
        miss=(a[:,:,0]==60)&(a[:,:,1]==0)
        if miss.mean()>.02:return i,None
        d=cv2.medianBlur(np.nan_to_num(d).astype(np.float32),3);gx=cv2.Sobel(d,cv2.CV_32F,1,0,scale=.25);gz=cv2.Sobel(d,cv2.CV_32F,0,1,scale=.25)
        ndl=(-gx*sun[0]+sun[1]-gz*sun[2])/np.sqrt(gx*gx+gz*gz+1);steep=np.hypot(gx,gz)
        roof=(np.nan_to_num(h)>2)&(steep<1.6);roof=cv2.erode(roof.astype(np.uint8),np.ones((3,3)))>0
        L=cv2.resize(a.mean(2),(n+16,n+16),interpolation=cv2.INTER_AREA)
        g=cv2.resize(a,(n+16,n+16),interpolation=cv2.INTER_AREA)
        q=((p-[x0,z0])*2).astype(np.int32);m=np.zeros((n,n),np.uint8);cv2.fillPoly(m,[q],1);own=(cv2.dilate(m,np.ones((3,3)))>0)&roof
        if own.sum()<24 :return i,None
        best=(-9,);green=lambda v:(v[:,1]>v[:,0]*1.04)&(v[:,1]>v[:,2]*1.1)
        sc={}
        for dz in range(-6,7):
            for dx in range(-6,7):
                w=L[8+dz:8+dz+n,8+dx:8+dx+n];v=np.log(w[roof]+8);t=ndl[roof]
                s1=np.corrcoef(v,t)[0,1];vo=np.log(w[own]+8);to=ndl[own];s2=np.corrcoef(vo,to)[0,1] if to.std()>.05 else 0
                sc[dx,dz]=np.nan_to_num(s1)+np.nan_to_num(s2)-.01*np.hypot(dx,dz)
        (dx,dz)=max(sc,key=sc.get)
        v=g[8+dz:8+dz+n,8+dx:8+dx+n][own];t=ndl[own];k=~green(v);v=v[k];t=t[k]
        if len(v)<16:return i,None
        hi=t>=max(np.percentile(t,65),.0);lum=v.mean(1)
        hv=v[hi];hl=hv.mean(1);hv=hv[hl>=np.percentile(hl,35)]          # drop shadow inside the sunny pitch
        lo=v[t<=np.percentile(t,35)]
        return i,dict(s=[dx/2,dz/2],r=round(float(sc[dx,dz]),2),lit=np.median(hv,0).round().tolist(),dark=np.median(lo,0).round().tolist(),rng=round(float(np.percentile(t,90)-np.percentile(t,10)),2),sp=round(float(np.abs(hv-np.median(hv,0)).mean()),1),n=len(hv))
    except Exception as e:return i,str(e)
if __name__=='__main__':
    ids=[int(x) for x in sys.argv[1:]] or sorted(R)
    with Pool(3) as P:out=dict(P.imap_unordered(run,ids,4))
    if len(sys.argv)>1:
        for i in ids:print(i,out[i],R.get(i,(0,{}))[1].get('rgb'))
    else:
        json.dump(out,open(os.path.dirname(__file__)+'/out.json','w'));ok=[v for v in out.values() if isinstance(v,dict)];print(len(out),len(ok),[v for v in out.values() if isinstance(v,str)][:3])
        s=np.array([v['s'] for v in ok if v['r']>.8]);print(len(s),'shift median',np.median(s,0),np.percentile(s,[10,90],0))
