"""SRF1 returns at Školská 2. Compare the lower envelope per 32 cm
cell because the west roof is repeated in a second pass 1.12 m higher.
The outermost chimneys and west opening axes are checked separately.
"""
from house_evidence72 import sources, np, DATA, read

b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2784)
x,y,z,red,green,blue=sources([b])[0].T
h=y-b['yg']-.14
p=np.asarray(b['p'])
a,c=p[8]-p[7]
u,v=((np.c_[x,z]-p[7])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T
for lo,hi,m in [(-9.45,-6.76,.707),(-3.43,-1.03,-.719)]:
    k=(u>3)&(u<15.68)&(v>lo)&(v<hi)&(h>7.5)
    pts=np.column_stack((u[k],v[k],h[k]))
    pts=pts[pts[:,2].argsort()]
    _,first=np.unique(np.floor(pts[:,:2]/.32),return_index=True,axis=0)
    x0,z0,y0=pts[first].T
    err=abs(y0-(11.56+m*(z0+4.95)))
    print('slope',lo,k.sum(),len(first),np.median(err))
    assert len(first)>=220 and np.median(err)<.104
for x,z in [(5.74,-4.12),(10.53,-4.03),(15.24,-3.93),(9.05,-6.11),(11.86,-6.13)]:
    k=(abs(u-x)<.46)&(abs(v-z)<.46)&(h>12.54)
    print('stack',x,k.sum())
    assert k.sum()>=9
for x in [7.50,10.51,13.43,16.31]:
    k=(abs(u-x)<.82)&(h>1.2)&(h<7.3)&(v<-9.30)&(v>-9.72)
    print('west',x,k.sum(),np.median(u[k]))
    assert k.sum()>35 and abs(np.median(u[k])-x)<.19
for left,right,d in [(2.4,6.85,-.46),(7.13,13.79,-1.08),(14.2,17.1,-.46)]:
    k=(u>left)&(u<right)&(h>5)&(h<7.5)&(v>-1.6)&(v<.04)
    print('east',left,k.sum(),np.median(v[k]))
    assert k.sum()>=120 and abs(np.median(v[k])-d)<.10
