# python3 sheet81.py OUT.jpg STATE[,STATE2] TAG[,TAG2] id... – one row per building: photo | game (hra/KEY_TAG.jpg) | scan | model roofs | orthophoto.
# Contact sheets with photos stay out of the repository.
import sys,json,os,glob,collections,numpy as np
S='/tmp/claude-0/s/895844480482/scratchpad/';W=S+'work'
sys.path[:0]=[W,os.path.abspath(__file__).rsplit('/',2)[0]+'/roofs67']
import lib67
from oimg import ortho
from PIL import Image,ImageDraw
out,ds,tags,ids=sys.argv[1],sys.argv[2].split(','),sys.argv[3].split(','),[int(i) for i in sys.argv[4:]]
dsm,dtm,_=lib67.load();T=[lib67.top(d+'/top.f32') for d in ds];M={b['i']:b for b in json.load(open(ds[0]+'/m.json')) if b.get('partOf') is None}
D=collections.defaultdict(list)
for i,k,p in json.load(open(S+'prechod/list.json')):D[i].append((k,p))
H=270;w1=430;K=H;wid=w1*(1+len(tags))+K*(2+len(ds));I=Image.new('RGB',(wid,(H+16)*len(ids)))
CAM={v['key']:v['cam'] for f in glob.glob(S+'ag/tvarA81.out/v[0-9].json') for v in json.load(open(f))}
def shade(A,lo,hi,A0):
    A=np.array(Image.fromarray(np.nan_to_num(A,nan=lo).astype(np.float32)).resize((K,K),Image.BILINEAR));s=K/A0;gy,gx=np.gradient(A*s*2)
    h=np.clip(.62-.28*gx/np.sqrt(1+gx*gx+gy*gy)-.28*gy/np.sqrt(1+gx*gx+gy*gy),0,1);t=np.clip((A-lo)/(hi-lo+.01),0,1)
    c=np.stack([h*(90+165*t),h*(140+60*np.sin(3*t)),h*(255-170*t)],-1);c[(np.floor(A*2)!=np.floor(np.roll(A,1,0)*2))|(np.floor(A*2)!=np.floor(np.roll(A,1,1)*2))]*=.55
    return Image.fromarray(c.clip(0,255).astype(np.uint8))
for n,i in enumerate(ids):
    b=M[i];y=n*(H+16)+16;p=np.array(b['p']);k,ph=(D[i] or [(None,None)])[0];x=0
    for f in [ph]+[f'{S}ag/tvarA81.out/hra/{k}_{t}.jpg' for t in tags]:
        if f and os.path.exists(f):
            im=Image.open(f).convert('RGB');im.thumbnail((w1,H));I.paste(im,(x,y))
        x+=w1
    m=(p.min(0)+p.max(0))/2;s=max(np.ptp(p[:,0]),np.ptp(p[:,1]))+5;A0=int(s*2)+1;c0=int((m[0]-s/2+3300)*2);r0=int((m[1]-s/2+2060)*2);sl=np.s_[r0:r0+A0,c0:c0+A0]
    L=np.asarray(dsm[sl],float)-252.217;G=np.nanmedian(np.asarray(dtm[sl],float))-252.217;lo,hi=G+1,np.nanpercentile(L,99.5)
    ims=[shade(np.asarray(A,float),lo,hi,A0) for A in [L]+[t[sl] for t in T]]+[ortho(c0*.5-3300,r0*.5-2060,A0/2,K).convert('RGB')]
    for im in ims:
        d=ImageDraw.Draw(im);q=[tuple((v-[c0*.5-3300,r0*.5-2060])*2/A0*K) for v in p];d.polygon(q,outline='yellow' if im is ims[-1] else 'black')
        if im is ims[-1]:
            for e,u in enumerate(q):d.text(u,str(e),fill='cyan',stroke_width=1,stroke_fill='black')
            if k in CAM:
                c=(np.array([CAM[k][0],CAM[k][2]])-m);c=c/np.hypot(*c);d.line((K/2+c[0]*K*.36,K/2+c[1]*K*.36,K/2+c[0]*K*.49,K/2+c[1]*K*.49),fill='red',width=5)
        I.paste(im,(x,y));x+=K
    ImageDraw.Draw(I).text((4,y-14),f"{i} {k} {b['c']} h={b['h']:.2f} hrebeň {hi-G:.1f} nad terénom, {s-5:.0f} m, {b['k'] if 0 else ''} wings={bool(b.get('wings'))} mesh={bool(b.get('mesh'))} m={b.get('m')} fix67={b['fix']} f73={bool(b.get('f73'))} | foto | hra | sken | model | orto (červená = kamera)",fill='yellow',font_size=12)
I.save(out,quality=86)
