# python3 sheet67b.py OUTDIR OUT.jpg id... – ortofoto 2024 | lidar | model predtým | model po 67b (tieňované výšky) | rozdiel po
import sys,json,os,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,'/tmp/claude-0/s/895844480482/scratchpad/work')
import lib67
from sheet67 import colour,diffc
os.chdir('/tmp/claude-0/s/895844480482/scratchpad/work')
from oimg import ortho
from PIL import Image,ImageDraw
O=sys.argv[1];dsm,dtm,green=lib67.load()
A,Bf=(sys.argv[sys.argv.index('-t')+1].split(',') if '-t' in sys.argv else ('r1_top1.f32','top2.f32'))
T1,T2=lib67.top(O+'/'+A),lib67.top(O+'/'+Bf)
B={b['i']:b for b in json.load(open(O+'/r1_m1.json'))}
def shade(Z,lo,hi):
    c=colour(Z,lo,hi).astype(float);gy,gx=np.gradient(np.nan_to_num(Z,nan=lo));s=np.clip(.75+.35*(gx+gy)/np.sqrt(1+gx*gx+gy*gy)*1.2,.35,1.15)
    return np.clip(c*s[...,None],0,255).astype(np.uint8)
def tile(i,S=200,txt=''):
    p=B[i]['p'];q=np.array(p);s=max(np.ptp(q[:,0]),np.ptp(q[:,1]))+4;m=(q.min(0)+q.max(0))/2-s/2
    o=ortho(float(m[0]),float(m[1]),float(s),S).convert('RGB')
    n=int(round(s*2));c0=int(round((m[0]+3300)*2));r0=int(round((m[1]+2060)*2))
    Z=np.asarray(dsm[r0:r0+n,c0:c0+n],float)-252.217;lo,hi=np.nanpercentile(Z,5),np.nanpercentile(Z,99.5)
    a=np.asarray(T1[r0:r0+n,c0:c0+n],float);b=np.asarray(T2[r0:r0+n,c0:c0+n],float)
    I=Image.new('L',(n,n));ImageDraw.Draw(I).polygon([tuple((np.array(c)-m)*2) for c in p],fill=1);Mk=np.array(I)>0
    out=[o]+[Image.fromarray(shade(x,lo,hi)).resize((S,S),0) for x in (Z,np.where(np.isfinite(a),a,lo),np.where(np.isfinite(b),b,lo))]
    out.append(Image.fromarray(diffc(np.where(Mk&np.isfinite(b),Z-b,0))).resize((S,S),0))
    T=Image.new('RGB',(S*5,S+16),(0,0,0))
    for k,im in enumerate(out):
        ImageDraw.Draw(im).polygon([tuple((np.array(c)-m)/s*S) for c in p],outline=(255,255,0));T.paste(im,(k*S,16))
    ImageDraw.Draw(T).text((3,1),'%d %s %s'%(i,B[i]['c'],txt),fill=(255,255,255),font_size=13)
    return T
if __name__=='__main__':
    ids=[int(a) for a in sys.argv[3:] if a.isdigit()]
    ch=json.load(open(O+'/check67b.json')) if os.path.exists(O+'/check67b.json') else {}
    ts=[tile(i,txt=' → '.join('%.2f'%e for e in ch[str(i)]['e']) if str(i) in ch else '') for i in ids];cols=2;rows=-(-len(ts)//cols)
    S=Image.new('RGB',(ts[0].width*cols,ts[0].height*rows))
    for k,t in enumerate(ts):S.paste(t,((k%cols)*t.width,(k//cols)*t.height))
    S.save(sys.argv[2],quality=88)
