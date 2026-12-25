# python3 sheet54.py fit.json ids.json out_prefix [per=15] — ortho with bodies | lidar | fitted roof, same colour scale
import sys,json,numpy as np,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))+'/..')
W='/tmp/claude-0/s/895844480482/scratchpad/work';sys.path.insert(0,W);os.chdir(W)
from oimg import ortho
import rf3
from PIL import Image,ImageDraw
O='/tmp/claude-0/s/895844480482/scratchpad/ag/strechy2.out'
D=np.load('dsm.npy',mmap_mode='r');OFF=252.217
def tile(i,b,r,c,px=230,note=''):
    P=np.array(b['p']);pad=4;x0,z0=P.min(0)-pad;size=max(np.ptp(P[:,0]),np.ptp(P[:,1]))+2*pad
    im=ortho(float(x0),float(z0),float(size),px).convert('RGB')
    c0=int((x0+3300)*2);r0=int((z0+2060)*2);n=int(size*2)
    d=np.asarray(D[r0:r0+n,c0:c0+n],float)-OFF
    g=r['base'] if r else (b.get('yg') or 0)
    lo=g-1;hi=max(np.nanpercentile(d,99),g+4)
    def heat(a):
        t=np.clip((np.nan_to_num(a,nan=lo)-lo)/(hi-lo),0,1);return Image.fromarray(np.stack([t*255,255*(1-abs(t-.5)*2),(1-t)*255],-1).astype(np.uint8)).resize((px,px),Image.NEAREST)
    hm=heat(d);fm=None
    if r:
        f=np.full((n,n),np.nan);rr,cc=np.mgrid[0:n,0:n];X=x0+(cc+.5)/2;Z=z0+(rr+.5)/2
        for q in r['bodies']:
            I=Image.new('L',(n,n));ImageDraw.Draw(I).polygon([((x-x0)*2,(z-z0)*2) for x,z in q['p']],fill=1);m=np.array(I)>0
            if m.any():f[m]=np.max([rf3.part_height(k,X[m],Z[m]) for k in q['parts']],0)
        fm=heat(f)
    T=lambda x,z:((x-x0)/size*px,(z-z0)/size*px)
    for img in (im,hm):
        dr=ImageDraw.Draw(img);dr.polygon([T(*q) for q in P],outline=(255,255,0))
    if r:
        for img in (im,fm):
            dr=ImageDraw.Draw(img)
            for q in r['bodies']:dr.polygon([T(*k) for k in q['p']],outline=(255,0,255))
    out=Image.new('RGB',(px*3,px+26),(0,0,0));out.paste(im,(0,0));out.paste(hm,(px,0))
    if fm:out.paste(fm,(px*2,0))
    dr=ImageDraw.Draw(out)
    t=f"{i} {b['c'][:5]} {b.get('m')} was{c.get('was',0):.1f} m{c.get('mEave',0)-g:.1f}-{c.get('mTop',0)-g:.1f} d{c.get('dEave',0)-g:.1f}-{c.get('dTop',0)-g:.1f}"
    dr.text((2,px),t,fill=(255,255,255))
    if r:dr.text((2,px+12),f"fit{r['mae']:.2f} p80 {r['p80']:.2f} gr{r['green']:.2f} {r['t']} "+' '.join(f"{q['eave']-g:.1f}/{q['top']-g:.1f}" for q in r['bodies'])+' '+note,fill=(120,255,120))
    return out
if __name__=='__main__':
    fit,ids,pre=sys.argv[1:4];per=int(sys.argv[4]) if len(sys.argv)>4 else 15
    R=json.load(open(fit));ids=json.load(open(ids));B={str(b['i']):b for b in json.load(open(O+'/m0.json'))};C=json.load(open(O+'/C0.json'))
    for k in range(0,len(ids),per):
        ts=[tile(i,B[str(i)],R.get(str(i)),C.get(str(i),{})) for i in ids[k:k+per]]
        w,h=ts[0].size;cols=2;rows=(len(ts)+cols-1)//cols
        S=Image.new('RGB',(w*cols,h*rows))
        for j,t in enumerate(ts):S.paste(t,((j%cols)*w,(j//cols)*h))
        S.save(f'{pre}{k//per:02d}.jpg',quality=80)
    print('sheets',(len(ids)+per-1)//per)
