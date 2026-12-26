# python3 sheet77.py OUT.jpg DIRS(comma) id... – height of the scan and of the model(s) over each plan, hill shaded with 0.5 m contours
import sys,json,os,numpy as np
sys.path.insert(0,os.path.abspath(__file__).rsplit('/',2)[0]+'/roofs67');import lib67
from PIL import Image,ImageDraw
out,ds,ids=sys.argv[1],sys.argv[2].split(','),[int(i) for i in sys.argv[3:]]
dsm,dtm,_=lib67.load();T=[lib67.top(d+'/top.f32') for d in ds];M={b['i']:b for b in json.load(open(ds[0]+'/m.json')) if b.get('partOf') is None}
K=int(os.environ.get('K',300));cols=int(os.environ.get('C',2));w=K*(1+len(ds));I=Image.new('RGB',(w*cols,(K+14)*((len(ids)+cols-1)//cols)))
def shade(A,lo,hi):
    A=np.array(Image.fromarray(np.nan_to_num(A,nan=lo).astype(np.float32)).resize((K,K),Image.BILINEAR));s=K/A0;gy,gx=np.gradient(A*s*2)
    h=np.clip(.62-.28*gx/np.sqrt(1+gx*gx+gy*gy)-.28*gy/np.sqrt(1+gx*gx+gy*gy),0,1);t=np.clip((A-lo)/(hi-lo+.01),0,1)
    c=np.stack([h*(90+165*t),h*(140+60*np.sin(3*t)),h*(255-170*t)],-1);c[(np.floor(A*2)!=np.floor(np.roll(A,1,0)*2))|(np.floor(A*2)!=np.floor(np.roll(A,1,1)*2))]*=.55
    return Image.fromarray(c.clip(0,255).astype(np.uint8))
for n,i in enumerate(ids):
    if i not in M:continue
    p=np.array(M[i]['p']);m=(p.min(0)+p.max(0))/2;s=max(np.ptp(p[:,0]),np.ptp(p[:,1]))+4;A0=int(s*2)+1;c0=int((m[0]-s/2+3300)*2);r0=int((m[1]-s/2+2060)*2);sl=np.s_[r0:r0+A0,c0:c0+A0]
    L=np.asarray(dsm[sl],float)-252.217;G=np.nanmedian(np.asarray(dtm[sl],float))-252.217;lo,hi=G+1,np.nanpercentile(L,99.5)
    x=(n%cols)*w;y=n//cols*(K+14)
    for j,A in enumerate([L]+[np.asarray(t[sl],float) for t in T]):
        im=shade(A,lo,hi);ImageDraw.Draw(im).polygon([tuple(((q-[c0*.5-3300,r0*.5-2060])*2/A0*K)) for q in p],outline='black');I.paste(im,(x+j*K,y+14))
    ImageDraw.Draw(I).text((x+4,y+1),f"{i} {M[i]['c']} {s-4:.0f} m  sken | "+' | '.join(os.path.basename(d) for d in ds),fill='yellow')
I.save(out,quality=88)
