import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
import math,os,sys
from PIL import Image
OT=AERIAL+'/ot';n=2**19;ml=111320*math.cos(math.radians(48.3827))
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
