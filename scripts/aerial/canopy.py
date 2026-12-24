import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
# Canopy mask of the Kurinec valley from the 2024 photo, calibrated on the
# area where the airborne surface model is available.
import json,math,base64,numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter as uf
from load import *
import os
K=111320*math.cos(math.radians(48.3827));n=2**17
def T(x,z):
    lon=20.0222+x/K;la=math.radians(48.3827-z/111320);return (lon+180)/360*n*256,(1-math.asinh(math.tan(la))/math.pi)/2*n*256
def grid(x0,x1,z0,z1,s=1.):
    X,Z=np.meshgrid(np.arange(x0,x1,s)+s/2,np.arange(z0,z1,s)+s/2);lon=20.0222+X/K;la=np.radians(48.3827-Z/111320)
    u=((lon+180)/360*n*256).astype(int);v=((1-np.arcsinh(np.tan(la))/np.pi)/2*n*256).astype(int);out=np.zeros(X.shape+(3,),np.uint8)
    for a in np.unique(u//256):
        for b in np.unique(v//256):
            f=W+f'/ot17/{a}_{b}.jpg'
            if not os.path.exists(f):continue
            m=(u//256==a)&(v//256==b)
            if m.any():out[m]=np.asarray(Image.open(f).convert('RGB'))[v[m]%256,u[m]%256]
    return X,Z,out
def feat(rgb):
    c=rgb.astype(float);l=c.mean(2);m=uf(l,7);sd=np.sqrt(np.maximum(uf(l*l,7)-m*m,0));g=uf(c[...,1]-(c[...,0]+c[...,2])/2,7);return m,sd,g
dsm=np.load(W+'/dsm.npy',mmap_mode='r');dtm=np.load(W+'/dtm.npy',mmap_mode='r')
X,Z,I=grid(-1600,1600,1300,2500);m,sd,g=feat(I)
i=((X-X0)/P).astype(int);j=((Z-Z0)/P).astype(int);h=dsm[j,i]-dtm[j,i];t=uf((h>3).astype(float),7)>.6;no=uf((h>1.5).astype(float),7)<.1
best=None
for a in range(70,150,5):
    for s in(0,4,6,8,10,12):
        for gg in(0,4,8,12):
            p=(m<a)&(sd>s)&(g>gg);sc=(p&t).sum()/t.sum()-(p&no).sum()/no.sum()
            if best is None or sc>best[0]:best=(sc,a,s,gg,(p&t).sum()/t.sum(),(p&no).sum()/no.sum())
print(best)
_,a,s,gg,*_=best;C=8
X,Z,I=grid(-1800,1800,2205,4885);m,sd,g=feat(I);p=(m<a)&(sd>s)&(g>gg)
q=p[:p.shape[0]//C*C,:p.shape[1]//C*C].reshape(p.shape[0]//C,C,-1,C).mean((1,3))>.6;print(q.shape,q.mean())
json.dump(dict(source='Ortofotomozaika SR 2024 © GKÚ Bratislava, NLC, CC BY 4.0',x0=-1800,z0=2205,cell=C,cols=q.shape[1],rows=q.shape[0],bits=base64.b64encode(np.packbits(q.ravel()).tobytes()).decode()),open(REPO+'/src/data/kurinec-canopy.json','w'),ensure_ascii=False)
v=I[::4,::4].copy();r=np.kron(q,np.ones((2,2),bool));v[:r.shape[0],:r.shape[1]][r]=(v[:r.shape[0],:r.shape[1]][r]*.5+np.array([120,0,0])).astype(np.uint8);Image.fromarray(np.hstack([I[::4,::4],v])).save('can.png')
