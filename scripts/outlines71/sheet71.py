import sys,json,os,numpy as np,cv2
W='/tmp/claude-0/s/895844480482/scratchpad/work/';O='/tmp/claude-0/s/895844480482/scratchpad/ag/obrysy.out/'
sys.path.insert(0,W);sys.path.insert(0,O);os.chdir(W)
from oimg import ortho
import outline71 as o7
IX={b['i']:k for k,b in enumerate(o7.M)}
def tilei(i,S=230,new=None,txt=''):
    b=o7.M[IX[i]];q=np.array(b['p']);s=max(np.ptp(q[:,0]),np.ptp(q[:,1]))+14;s=np.ceil(s);m=np.floor((q.min(0)+q.max(0))/2-s/2)
    a=np.asarray(ortho(float(m[0]),float(m[1]),float(s),S).convert('RGB'))[:,:,::-1].copy()
    h,d,g,n,mm=o7.tile(m[0],m[1],m[0]+s,m[1]+s);hi,tree=o7.roofmask(h,d,g);r=o7.region(IX[i]);dz=int(round((m[1]-r['z0'])*2));dx=int(round((m[0]-r['x0'])*2));B=np.zeros((mm,n),bool);Lw=B.copy();E=B.copy()
    for arr,src in ((B,'big'),(Lw,'low'),(E,'exc')):
        zz,xx=np.nonzero(r[src]);zz-=dz;xx-=dx;q2=(zz>=0)&(xx>=0)&(zz<mm)&(xx<n);arr[zz[q2],xx[q2]]=1
    H=np.clip(h/9*255,0,255).astype(np.uint8);c=cv2.applyColorMap(H,cv2.COLORMAP_VIRIDIS)
    gy,gx=np.gradient(np.nan_to_num(d));sh=np.clip(.8+.35*(gx+gy)/np.sqrt(1+gx*gx+gy*gy),.4,1.15);c=np.clip(c*sh[...,None],0,255).astype(np.uint8)
    c[~hi]=(60,60,60);c[hi&~o7.planar(d)[0]]=(0,90,0);c[B]=(80,80,255);c[Lw]=(255,160,255);c[E]=(0,140,255)
    c=cv2.resize(c,(S,S),interpolation=cv2.INTER_NEAREST)
    f=lambda p:[np.round((np.array(p)-m)/s*S*8).astype(np.int32)]
    for im in (a,c):
        for bb in o7.M:
            pp=bb['p'][0]
            if abs(pp[0]-m[0]-s/2)<s and abs(pp[1]-m[1]-s/2)<s:cv2.polylines(im,f(bb['p']),True,(0,255,255) if bb['i']==i else (255,120,0),1,cv2.LINE_AA,3)
        for z in new or []:cv2.polylines(im,f(z),True,(0,0,255),2,cv2.LINE_AA,3)
    t=np.zeros((S+14,2*S+4,3),np.uint8);t[14:,:S]=a;t[14:,S:2*S]=c;cv2.putText(t,'%d %s %s'%(i,b['c'][:3],txt),(2,11),0,.38,(255,255,255),1,cv2.LINE_AA);return t
def sheet(ts,cols,f):
    r=-(-len(ts)//cols);h,w=ts[0].shape[:2];A=np.zeros((r*h,cols*w,3),np.uint8)
    for k,t in enumerate(ts):A[k//cols*h:k//cols*h+h,k%cols*w:k%cols*w+w]=t
    cv2.imwrite(f,A)
if __name__=='__main__':
    R=json.load(open(O+'cmpA.json'));ids=[int(x) for x in sys.argv[2:]]
    sheet([tilei(i,txt='A%.0f m%.0f l%.0f e%.0f'%tuple(R[str(i)][k] for k in ('A','mis','low','exc'))) for i in ids],4,sys.argv[1])
