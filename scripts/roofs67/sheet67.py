# python3 sheet67.py MODELS.json OUT.jpg id... – ortofoto 2024 | lidar | model | rozdiel pre každý pôdorys
import sys,json,numpy as np
sys.path.insert(0,__file__.rsplit('/',1)[0]);sys.path.insert(0,'/tmp/claude-0/s/895844480482/scratchpad/work')
import fit67,os
os.chdir('/tmp/claude-0/s/895844480482/scratchpad/work')
from oimg import ortho
from PIL import Image,ImageDraw
W='/tmp/claude-0/s/895844480482/scratchpad/work'
dsm=np.load(W+'/dsm.npy',mmap_mode='r');dtm=np.load(W+'/dtm.npy',mmap_mode='r')
green=np.load('/tmp/claude-0/s/895844480482/scratchpad/ag/strechy7.out/green.npy',mmap_mode='r')
def colour(v,lo,hi):
    t=np.clip((v-lo)/(hi-lo+1e-9),0,1);c=np.stack([np.clip(1.5-abs(4*t-3),0,1),np.clip(1.5-abs(4*t-2),0,1),np.clip(1.5-abs(4*t-1),0,1)],-1)
    return (c*255).astype(np.uint8)
def diffc(d):
    t=np.clip(d/1.5,-1,1);c=np.ones(d.shape+(3,));c[...,1]-=abs(t);c[...,0]-=np.clip(-t,0,1);c[...,2]-=np.clip(t,0,1)
    return (c*255).astype(np.uint8)
def tile(i,p,S=220,other=None):
    f,r=fit67.fit(p,dsm,dtm,green)
    q=np.array(p);s=max(np.ptp(q[:,0]),np.ptp(q[:,1]))+4;m=(q.min(0)+q.max(0))/2-s/2
    o=ortho(float(m[0]),float(m[1]),float(s),S).convert('RGB')
    n=int(round(s*2));c0=int(round((m[0]+3300)*2));r0=int(round((m[1]+2060)*2))
    sh=f['shift'] if f else [0,0];c0+=int(round(sh[0]*2));r0+=int(round(sh[1]*2));Z=np.asarray(dsm[r0:r0+n,c0:c0+n],float)-252.217;lo,hi=np.nanpercentile(Z,5),np.nanpercentile(Z,99.5)
    out=[o,Image.fromarray(colour(Z,lo,hi)).resize((S,S),0)]
    if f:
        yy,xx=np.mgrid[0:n,0:n];x=m[0]+(xx+.5)/2;y=m[1]+(yy+.5)/2
        class R2:pass
        g=R2();g.A=(x*r.u[0]+y*r.u[1]).ravel();g.B=(x*r.v[0]+y*r.v[1]).ravel();g.n=g.A.size
        H=fit67.height(g,f['parts']).reshape(n,n)
        I=Image.new('L',(n,n));ImageDraw.Draw(I).polygon([tuple((np.array(c)-m)*2) for c in p],fill=1);Mk=np.array(I)>0
        Hm=np.where(Mk,H,np.nan);out.append(Image.fromarray(colour(np.where(Mk,H,lo),lo,hi)).resize((S,S),0))
        out.append(Image.fromarray(diffc(np.where(Mk,np.nan_to_num(Z-H),0))).resize((S,S),0))
    T=Image.new('RGB',(S*4,S+16),(0,0,0))
    for k,im in enumerate(out):
        d=ImageDraw.Draw(im);d.polygon([tuple((np.array(c)-m)/s*S) for c in p],outline=(255,255,0))
        T.paste(im,(k*S,16))
    txt=str(i)+(' mae %.2f p90 %.2f tr %.2f sh %.1f,%.1f %s'%(f['mae'],f['p90'],f['tree'],f['shift'][0],f['shift'][1],'+'.join(fit67.kind(r,q)[:4]+('/'+str(q['ax'])) for q in f['parts'])) if f else ' -')
    ImageDraw.Draw(T).text((3,1),txt+(' '+other if other else ''),fill=(255,255,255),font_size=13)
    return T
if __name__=='__main__':
    B={b['i']:b for b in json.load(open(sys.argv[1]))};ids=[int(a) for a in sys.argv[3:]]
    ts=[tile(i,B[i]['p']) for i in ids];cols=2;rows=-(-len(ts)//cols)
    S=Image.new('RGB',(ts[0].width*cols,ts[0].height*rows))
    for k,t in enumerate(ts):S.paste(t,((k%cols)*t.width,(k//cols)*t.height))
    S.save(sys.argv[2],quality=88)
