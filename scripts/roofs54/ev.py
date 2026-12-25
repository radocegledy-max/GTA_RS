# python3 ev.py ID [pad]  -> ev/ID.jpg : ortho | lidar height (y model) with outline ; prints grid of heights
import sys,json,numpy as np
sys.path.insert(0,'/tmp/claude-0/s/895844480482/scratchpad/work')
import os;os.chdir('/tmp/claude-0/s/895844480482/scratchpad/work')
from oimg import ortho
from PIL import Image,ImageDraw
O='/tmp/claude-0/s/895844480482/scratchpad/ag/strechy2.out'
B={b['i']:b for b in json.load(open(O+'/m0.json'))}
D=np.load('dsm.npy',mmap_mode='r');T=np.load('dtm.npy',mmap_mode='r')
def ev(i,pad=6,step=2,quiet=False):
    b=B[i];P=np.array(b['p']);x0,z0=P.min(0)-pad;x1,z1=P.max(0)+pad;size=max(x1-x0,z1-z0)
    px=700;im=ortho(x0,z0,size,px).convert('RGB')
    c0=int((x0+3300)*2);r0=int((z0+2060)*2);n=int(size*2)
    d=np.asarray(D[r0:r0+n,c0:c0+n],float)-252.217
    lo,hi=np.nanpercentile(d,2),np.nanpercentile(d,99.5)
    g=np.clip((d-lo)/(hi-lo+1e-6),0,1);g=np.nan_to_num(g)
    rgb=np.stack([g*255,255*(1-abs(g-.5)*2),(1-g)*255],-1).astype(np.uint8)
    hm=Image.fromarray(rgb).resize((px,px),Image.NEAREST)
    for img in (im,hm):
        dr=ImageDraw.Draw(img)
        for bb in B.values():
            Q=np.array(bb['p'])
            if Q[:,0].max()<x0 or Q[:,0].min()>x1+size or Q[:,1].max()<z0 or Q[:,1].min()>z0+size:continue
            pts=[((x-x0)/size*px,(z-z0)/size*px) for x,z in Q]
            dr.polygon(pts,outline=(255,255,0) if bb['i']==i else (255,255,255))
            if bb['i']!=i:dr.text(((Q[:,0].mean()-x0)/size*px,(Q[:,1].mean()-z0)/size*px),str(bb['i']),fill=(255,255,255))
        for k,(x,z) in enumerate(P):dr.text(((x-x0)/size*px+2,(z-z0)/size*px+2),str(k),fill=(255,0,255))
    out=Image.new('RGB',(px*2,px));out.paste(im,(0,0));out.paste(hm,(px,0));out.save(f'{O}/ev/{i}.jpg',quality=85)
    if not quiet:
        print(i,b['c'],b.get('m'),'h',b['h'],'yg',b.get('yg'),'y0',b.get('y0'),'rise',b.get('rise'),'sr',b.get('sr'),'p',b['p'])
        print('x0',round(x0,1),'z0',round(z0,1),'size',round(size,1),'lo/hi',round(lo,1),round(hi,1))
        t=np.asarray(T[r0:r0+n,c0:c0+n],float)-252.217
        print('     '+' '.join(f'{x0+(c+.5)/2:6.0f}' for c in range(0,n,step*2)))
        for r in range(0,n,step*2):print(f'{z0+(r+.5)/2:6.1f} '+' '.join(f'{np.nanmedian(d[r:r+step*2,c:c+step*2]):6.1f}' for c in range(0,n,step*2)))
        print('terrain med',round(float(np.nanmedian(t)),2),'min',round(float(np.nanmin(t)),2),'max',round(float(np.nanmax(t)),2))
if __name__=='__main__':
    ev(int(sys.argv[1]),float(sys.argv[2]) if len(sys.argv)>2 else 6,int(sys.argv[3]) if len(sys.argv)>3 else 2)
