# python3 gs.py ID [edge...] -> ev/gs_ID.jpg : terrestrial scan points within 1.5 m of each wall, elevation view (u along wall, y above street), 10 px/m
import sys,json,gzip,struct,numpy as np,os
from PIL import Image,ImageDraw
R='/tmp/claude-0/s/895844480482/scratchpad/ag/modely';O='/tmp/claude-0/s/895844480482/scratchpad/ag/modely.out'
B={b['i']:b for b in json.load(open(O+'/m0.json'))}
bx,bz=json.load(open(R+'/public/data/rs-wall-alignment.json'))['registration']['bias']
def tile(a,d):
    p=f'{R}/public/scan-tiles/t_{a}_{d}.srf.gz'
    if not os.path.exists(p):return np.empty((0,6))
    buf=gzip.decompress(open(p,'rb').read());n=struct.unpack_from('<I',buf,4)[0];box=struct.unpack_from('<6f',buf,8)
    q=np.frombuffer(buf,'<u2',3*n,36).reshape(3,n)
    xyz=np.stack([lo+np.cumsum(c,dtype=np.uint16).astype('f')*(s/65535) for c,lo,s in zip(q,box[:3],box[3:6])],1)
    rgb=np.frombuffer(buf,'u1',3*n,36+6*n).reshape(3,n).T
    return np.hstack([xyz,rgb])
def cloud(x0,x1,z0,z1):
    o=[tile(a,d) for a in range(int((x0+bx)//80),int((x1+bx)//80)+1) for d in range(int((z0+bz)//80),int((z1+bz)//80)+1)]
    p=np.concatenate(o);p[:,0]-=bx;p[:,2]-=bz
    return p[(p[:,0]>x0)&(p[:,0]<x1)&(p[:,2]>z0)&(p[:,2]<z1)]
def wall(P,a,b,yg,top=20,near=1.5,far=None):
    (x,z),(x1,z1)=a,b;L=np.hypot(x1-x,z1-z);tx,tz=(x1-x)/L,(z1-z)/L
    u=(P[:,0]-x)*tx+(P[:,2]-z)*tz;v=(P[:,2]-z)*tx-(P[:,0]-x)*tz;y=P[:,1]-yg
    m=(u>0)&(u<L)&(abs(v)<near)&(y>-1)&(y<top)
    im=np.zeros((int(top*10)+10,int(L*10)+1,3),np.uint8);im[:]=(25,25,40)
    im[np.clip(((top-y[m])*10).astype(int),0,im.shape[0]-1),(u[m]*10).astype(int)]=P[m,3:6]
    return Image.fromarray(im),int(m.sum()),(float(np.percentile(y[m],99.5)) if m.sum()>50 else None)
if __name__=='__main__':
    i=int(sys.argv[1]);b=B[i];Pg=np.array(b['p']);P=cloud(Pg[:,0].min()-4,Pg[:,0].max()+4,Pg[:,1].min()-4,Pg[:,1].max()+4)
    yg=b['yg'];es=[int(a) for a in sys.argv[2:]] or range(len(Pg));ims=[]
    print(i,'points',len(P),'yg',round(yg,2),'h',b['h'])
    for e in es:
        im,n,t=wall(P,Pg[e],Pg[(e+1)%len(Pg)],yg)
        if n<300:continue
        d=ImageDraw.Draw(im);
        for h in range(0,20,2):d.line([(0,(20-h)*10),(8,(20-h)*10)],fill=(255,255,0));d.text((10,(20-h)*10-5),str(h),fill=(255,255,0))
        d.line([(0,(20-b['h'])*10),(im.width,(20-b['h'])*10)],fill=(255,0,255));d.text((40,2),f'{i} edge {e} n{n} top99.5 {t and round(t,1)} L{im.width/10:.1f} model h {b["h"]}',fill=(255,255,255))
        print(' edge',e,'n',n,'top',t and round(t,2),'L',round(im.width/10,1));ims.append(im)
    if ims:
        Wd=max(k.width for k in ims);S_=Image.new('RGB',(Wd,sum(k.height for k in ims)));y=0
        for k in ims:S_.paste(k,(0,y));y+=k.height
        S_.save(f'{O}/ev/gs_{i}.jpg',quality=88)
