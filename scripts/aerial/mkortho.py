import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
import math,os,numpy as np
from PIL import Image
D=AERIAL+'/ot17';O=REPO+'/public/textures/';K=111320*math.cos(math.radians(48.3827));n=2**17
def px(x,z):
    la=math.radians(48.3827-z/111320);return ((20.0222+x/K+180)/360*n*256,(1-math.asinh(math.tan(la))/math.pi)/2*n*256)
def cut(x0,z0,x1,z1,w,h):
    a,b=px(x0,z0),px(x1,z1);X,Y=int(a[0]//256),int(a[1]//256);W,H=int(b[0]//256)-X+1,int(b[1]//256)-Y+1
    im=Image.new('RGB',(W*256,H*256))
    for i in range(W):
        for j in range(H):im.paste(Image.open(f'{D}/{X+i}_{Y+j}.jpg').convert('RGB').resize((256,256)),(i*256,j*256))
    return im.transform((w,h),Image.EXTENT,(a[0]-X*256,a[1]-Y*256,b[0]-X*256,b[1]-Y*256),Image.BICUBIC)
G=np.array([1.136,.92,.968])  # asphalt of the driven streets is neutral grey
c=np.arange(256)/255;lin=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def balance(im):
    a=np.asarray(im);o=np.empty_like(a)
    for k in range(3):
        v=np.clip(lin*G[k],0,1);v=np.where(v<=.0031308,v*12.92,1.055*v**(1/2.4)-.055);o[...,k]=np.round(v*255).astype('uint8')[a[...,k]]
    return Image.fromarray(o)
for name,*r in(('rs-ortho2024',-2016,-2016,2016,2016,4096,4096),('rs-ortho2024-west',-3276,-2016,-2016,2016,1280,4096),('rs-ortho2024-south',-3276,2016,2016,2205,4096,160),('rs-ortho2024-kurinec',-1800,2205,1800,4880,2048,1522)):
    im=balance(cut(*r));im.save(O+name+'.webp',quality=72,method=6);print(name,os.path.getsize(O+name+'.webp')/1e6)
