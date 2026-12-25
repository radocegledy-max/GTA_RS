# python3 gx.py ID edge [u0 u1] -> ev/gx_ID_E.jpg : cross-section across a wall (v from -6 outside to +14 inside, y), terrestrial scan (rgb) + airborne lidar (red) + model top (magenta)
import sys,json,numpy as np
import gs
from PIL import Image,ImageDraw
W='/tmp/claude-0/s/895844480482/scratchpad/work'
D=np.load(W+'/dsm.npy',mmap_mode='r')
def run(i,e,u0=None,u1=None,M=None,out=None,vin=16,top=22):
    b=gs.B[i];Pg=np.array(b['p']);a=Pg[e];c=Pg[(e+1)%len(Pg)];L=np.hypot(*(c-a));t=(c-a)/L;n=np.array([-t[1],t[0]])
    cen=Pg.mean(0)
    if (cen-a)@n<0:n=-n   # n points inside
    u0=L*.3 if u0 is None else u0;u1=L*.7 if u1 is None else u1
    C=gs.cloud(Pg[:,0].min()-10,Pg[:,0].max()+10,Pg[:,1].min()-10,Pg[:,1].max()+10)
    u=(C[:,[0,2]]-a)@t;v=(C[:,[0,2]]-a)@n;y=C[:,1]-b['yg'];m=(u>u0)&(u<u1)&(v>-8)&(v<vin)&(y>-1)&(y<top)
    s=20;im=np.zeros((int((top+1)*s),int((vin+8)*s),3),np.uint8);im[:]=(25,25,40)
    im[((top-y[m])*s).astype(int),((v[m]+8)*s).astype(int).clip(0,im.shape[1]-1)]=C[m,3:6]
    I=Image.fromarray(im);d=ImageDraw.Draw(I)
    um=(u0+u1)/2
    for A,col in ((D,(255,60,60)),(M,(255,0,255))):
        if A is None:continue
        pts=[]
        for vv in np.arange(-8,vin,.25):
            x,z=a+t*um+n*vv;val=float(A[int((z+2060)*2),int((x+3300)*2)]);val=val-252.217 if A is D else val
            if np.isfinite(val):pts.append(((vv+8)*s,(top-(val-b['yg']))*s))
        for p in pts:d.ellipse([p[0]-2,p[1]-2,p[0]+2,p[1]+2],fill=col)
    for h in range(0,top,2):d.line([(0,(top-h)*s),(8,(top-h)*s)],fill=(255,255,0));d.text((10,(top-h)*s-5),str(h),fill=(255,255,0))
    d.line([(8*s,0),(8*s,im.shape[0])],fill=(90,90,90))
    d.text((60,2),f'{i} edge {e} u {u0:.1f}..{u1:.1f} of {L:.1f}; scan rgb, airborne red, model magenta; wall line grey, inside to the right',fill=(255,255,255))
    I.save(out or f'{gs.O}/ev/gx_{i}_{e}.jpg',quality=90)
if __name__=='__main__':
    M=np.load(gs.O+'/M0.npy',mmap_mode='r')
    run(int(sys.argv[1]),int(sys.argv[2]),*(float(q) for q in sys.argv[3:5]),M=M)
