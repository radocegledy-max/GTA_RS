import numpy as np,math,os,sys
from PIL import Image
O=sys.argv[1]
X0,Z0,NC,NR,P=-3300,-2060,11264,9216,.5
OT='/tmp/claude-0/s/895844480482/scratchpad/work/ot17';n=2**17;ml=111320*math.cos(math.radians(48.3827))
def px(x,z):
    la,lo=48.3827-z/111320,20.0222+x/ml
    return (lo+180)/360*n*256,(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n*256
def ortho(x0,z0,s,N):
    a,b=px(x0,z0),px(x0+s,z0+s);X,Y=int(a[0]//256),int(a[1]//256);W,H=int(b[0]//256)-X+1,int(b[1]//256)-Y+1
    im=Image.new('RGB',(W*256,H*256),(60,0,60))
    for i in range(W):
        for j in range(H):
            f=f'{OT}/{X+i}_{Y+j}.jpg'
            if os.path.exists(f):im.paste(Image.open(f).convert('RGB').resize((256,256)),(i*256,j*256))
    return im.transform((N,N),Image.EXTENT,(a[0]-X*256,a[1]-Y*256,b[0]-X*256,b[1]-Y*256),3)
rgb=np.load(O+'/rgb.npy',mmap_mode='r+');lo=np.zeros((NR,NC),bool);tot=0
for r in range(0,NR,512):
    for c in range(0,NC,512):
        a=rgb[r:r+512,c:c+512];m=(a[...,0]==60)&(a[...,1]==0)&(a[...,2]==60)
        if m.any():
            f=np.asarray(ortho(X0+c*P,Z0+r*P,256,512))[:a.shape[0],:a.shape[1]];a[m]=f[m];lo[r:r+512,c:c+512]=m;tot+=m.sum()
rgb.flush();np.save(O+'/lores.npy',lo)
m=(rgb[::8,::8,0]==60)&(rgb[::8,::8,1]==0);print('filled',tot/NR/NC,'still missing',m.mean())
