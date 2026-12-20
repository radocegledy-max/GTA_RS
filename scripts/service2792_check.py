"""Reproduce the workshop roof step, gates, side return and yard corner."""
import numpy as np
from house_evidence72 import sources, DATA, read

b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2792)
x,y,z,red,green,blue=sources([b])[0].T
h=y-b['yg']-.14
p=np.asarray(b['p'])
a,c=p[4]-p[3]
u,v=((np.c_[x,z]-p[3])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T
count=0
for x,depth in [(2.78,.66),(7.23,.68),(11.67,.70),(17.92,.69)]:
    k=(abs(u-x)<1.07)&(abs(v)<.95)&(h>1.82)&(h<4.2)&(red<60)
    print('gate',x,k.sum(),round(np.median(v[k]),3))
    assert k.sum()>60 and abs(np.median(v[k])-.33+depth)<.035
    count+=k.sum()

for x,d in [(2.97,.16),(7.4,.20),(11.8,.23)]:
    k=(abs(u-x)<1.94)&(abs(v)<.96)&(h>5.8)&(h<7.6)&(red<84)
    print('upper window',x,k.sum(),round(np.median(v[k]),3))
    assert k.sum()>50 and abs(np.median(v[k])-.33+d)<.04
    count+=k.sum()

for x in [-3.64,2.4,6.5,10.9]:
    for l,t in [(2.42,3.98),(6.16,7.44)]:
        if x<0 and l>6:continue
        k=(abs(u-x)<(1 if x<0 else 1.86))&(v>-20.2)&(v<-17.52)&(h>l)&(h<t)&(red<164)
        print('rear window',x,l,k.sum(),round(np.median(v[k]),3))
        assert k.sum()>=12
        count+=k.sum()

# A wall at u=15.46 extends along the full depth of the taller hall.
side=(u>15)&(u<16.2)&(v>-19)&(v<0)&(h>6.56)&(h<8.48)
assert side.sum()>380 and abs(np.median(u[side])-15.46)<.11
k=(u>16.5)&(u<19.9)&(v>-9.55)&(v<-1.35)&(h>4.45)&(h<6.56)
err=abs(h[k]-(4.68-v[k]*(6.27-4.68)/9.48))
print(count,'opening samples, side',side.sum(),'lower pitch',k.sum(),round(np.median(err),3))
assert k.sum()>200 and np.median(err)<.16
# HRES orthophoto (GKÚ Bratislava, NLC) shows the ground between
# the service and the adjacent rear frontage. The side and end of
# this yard are also visible in the vertical returns.
end=(u>16)&(u<20.1)&(v>-14.45)&(v<-13)&(h>3.1)&(h<6.44)
print('yard return',end.sum(),round(np.median(v[end]),3))
assert end.sum()>60 and abs(np.median(v[end])+13.84)<.2
