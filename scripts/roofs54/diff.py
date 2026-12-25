# python3 diff.py M.npy out.jpg id [pad]  -> ortho | lidar | model | model-lidar (red: model higher, blue: lower; +-4 m)
import sys,json,numpy as np,os
W='/tmp/claude-0/s/895844480482/scratchpad/work';sys.path.insert(0,W);os.chdir(W)
from oimg import ortho
from PIL import Image,ImageDraw
O='/tmp/claude-0/s/895844480482/scratchpad/ag/strechy2.out'
B={b['i']:b for b in json.load(open(O+'/m0.json'))};D=np.load('dsm.npy',mmap_mode='r')
def tile(M,i,pad=5,px=420,poly=None):
    b=B[i];P=np.array(poly or b['p']);x0,z0=P.min(0)-pad;size=max(np.ptp(P[:,0]),np.ptp(P[:,1]))+2*pad
    c0=int((x0+3300)*2);r0=int((z0+2060)*2);n=int(size*2)
    d=np.asarray(D[r0:r0+n,c0:c0+n],float)-252.217;m=np.asarray(M[r0:r0+n,c0:c0+n],float)
    lo=np.nanpercentile(d,3);hi=max(np.nanpercentile(d,99.5),np.nanmax(np.nan_to_num(m,nan=lo)))
    def heat(a):
        t=np.clip((np.nan_to_num(a,nan=lo)-lo)/(hi-lo+1e-6),0,1);return Image.fromarray(np.stack([t*255,255*(1-abs(t-.5)*2),(1-t)*255],-1).astype(np.uint8)).resize((px,px),Image.NEAREST)
    e=np.clip(np.nan_to_num(m-d,nan=0)/4,-1,1);dm=Image.fromarray(np.stack([255*(1-np.clip(-e,0,1)),255*(1-abs(e)),255*(1-np.clip(e,0,1))],-1).astype(np.uint8)).resize((px,px),Image.NEAREST)
    ims=[ortho(float(x0),float(z0),float(size),px).convert('RGB'),heat(d),heat(m),dm]
    out=Image.new('RGB',(px*4,px+14))
    for k,im in enumerate(ims):
        ImageDraw.Draw(im).polygon([((x-x0)/size*px,(z-z0)/size*px) for x,z in P],outline=(255,255,0) if k<3 else (0,0,0));out.paste(im,(k*px,0))
    ok=np.isfinite(m)&np.isfinite(d)
    ImageDraw.Draw(out).text((3,px+1),f"{i} {b['c']} scale {lo:.1f}..{hi:.1f} (abs y)  base {b.get('yg',0)+.14:.2f}",fill=(255,255,255))
    return out
if __name__=='__main__':
    M=np.load(O+'/'+sys.argv[1],mmap_mode='r');ids=sys.argv[3:]
    ts=[tile(M,int(a.split(':')[0]),float(a.split(':')[1]) if ':' in a else 5) for a in ids]
    S=Image.new('RGB',(ts[0].width,sum(t.height for t in ts)));y=0
    for t in ts:S.paste(t,(0,y));y+=t.height
    S.save(sys.argv[2],quality=85)
