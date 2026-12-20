"""Reproject Sobôtka 4852's mesh into the registered SRF1 returns.

Optional argument: unmodified 640 px HRES JPG. GKÚ/NLC, MapServer/export,
EPSG:3857, square enclosing local x=-2448..-2384, z=-1412..-1348.
The four roof corners are marked in image coordinates to allow for building
lean. Do not equate sheet colours or projected shadows with facade photos.
"""
from pathlib import Path
import subprocess, json, sys

script=Path(__file__).with_name('sobotka4852_test.mjs')
model=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
from house_evidence72 import np, sources
q=sources([model])[0]
x,y,z=q[:,:3].T
h=y-model['base']
def projection(j):
    (x1,z1),(x2,z2)=model['p'][j],model['p'][(j+1)%4]
    dx,dz=x2-x1,z2-z1
    L=np.hypot(dx,dz)
    u=((x-x1)*dx+(z-z1)*dz)/L
    v=((z-z1)*dx-(x-x1)*dz)/L
    return (L-u if j==3 else u),v,L

s,v,L=projection(3)
a,b,c=np.array(model['strip'][:3])
span=np.linalg.solve(np.array([[x,z,1] for x,y,z in (a,b,c)]),[a[1],b[1],c[1]])
candidates=(s>=-.2)&(s<=6.5)&(v>=-1.6)&(v<=4.7)&(h>3.60)&(h<5.)
error=np.abs(h-span[0]*s-span[1]*v-span[2])[candidates]
print('West soffit',len(error),'points',sum(error<.2),'within .2m, median and P90',np.quantile(error,[.5,.9]).round(4))
assert sum(error<.2)>800 and np.median(error)<.075 and np.quantile(error,.9)<.16
for u,d in model['supports']:
    k=(np.abs(s-u)<.14)&(np.abs(v-d)<.19)&(h>1.10)&(h<3.65)
    print('Support',round(u,2),k.sum(),'returns',round(np.ptp(h[k]),2),'m span')
    assert k.sum()>=16 and np.ptp(h[k])>2.1
    end=1.93 if u<2 else 3.93
    t=(s-u)/(end-u)
    brace=2.62+t*(span[0]*end+span[1]*d+span[2]-2.68)
    support=(t>.1)&(t<.9)&(np.abs(v-d)<.25)&(np.abs(h-brace)<.23)
    print('Brace returns',support.sum())
    assert support.sum()>=6

# Test each row in the scan frame, before snapping the edge to BU.
# The opening above each low wall has almost no returns between uprights.
# Foliage near s=30 occludes two intervals. Test both rows for all posts.
high=(h>3)&(h<6.45)
front=high&(v>-3.3)&(v<-1.7)
rear=high&(v>-18.5)&(v<-16.3)
for u,t in zip(model['posts'],model['inner']):
    a=front&(np.abs(s-u)<.31)
    b=rear&(np.abs(s-t)<.34)
    print('Outer / inner upright',round(u,2),a.sum(),b.sum(),'returns')
    assert a.sum()>=10 and b.sum()>=3
for l,r in [(14.8,18),(19,22.55),(23.55,27.05),(37,39.7)]:
    k=(s>=l)&(s<r)
    assert (k&front).sum()<=3
    if l>23:
        assert (k&(v>-3.3)&(v<-1.7)&(h>1.4)&(h<2.6)).sum()>=60

u,v,W=projection(0)
k=(u>=4)&(u<15)&(h>.8)&(h<5.6)&(v>-1)&(v<1)
rgb=np.median(q[k,3:],0)
print('Gable',k.sum(),'returns, RGB',rgb)
assert k.sum()>750 and np.max(np.abs(rgb-[120,78,85]))<8
a,b,c=np.array(model['side'][:3])
err=[]
for x0 in np.arange(0,4,.25):
    k=(u>=W+x0)&(u<W+x0+.25)&(v>-.6)&(v<.3)&(h>.7)&(h<4.6)
    assert k.sum()>6
    err.append(abs(h[k].max()-np.interp(x0+.125,[a[2],c[2]],[a[1],c[1]])))
print('East sloping end',len(err),'bins, median and max deviation',np.round([np.median(err),max(err)],3))
assert np.median(err)<.13 and max(err)<.27

if len(sys.argv)>1:
    from PIL import Image
    image=np.asarray(Image.open(sys.argv[1]))
    assert image.shape==(640,640,3)
    A,B,C,D=np.array([[316.,561.],[480.,467.],[261.,73.],[97.,158.]])
    def sample(x,y):
        x=x/18.08
        y=y/45.9
        col,row=np.rint((1-y)*((1-x)*A+x*B)+y*((1-x)*D+x*C)).astype(int)
        return image[row,col,:]
    rows=np.array([[np.median([sample(x+u,y+w) for x in range(i,i+9)
            for u in (.12,.4,.6,.87) for w in (.14,.43,.68,.78)]) for i in (0,9)] for y in range(46)])
    print('West sheet rows > 180',np.flatnonzero(rows[:,0]>180))
    assert np.min(rows[10:37,0])>180 and np.max(rows[10:37,1])<135
    assert np.max(rows[:9,0])<180 and np.max(rows[42:,0])<180
