"""SRF1 checks for the open courtyard behind Mlynská 1B and the two roof traces."""
from house_evidence72 import sources, np, DATA, read
b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2789)
p=np.asarray(b['p'])
x,y,z,red,green,blue=sources([b])[0].T
h=y-b['yg']-.14
a,c=p[2]-p[1]
u,v=((np.c_[x,z]-p[1])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T
wall=(u>4)&(u<26.9)&(abs(v+5.6)<.39)&(h>.3)&(h<3.6)
print('wall',wall.sum(),np.quantile(v[wall],[.1,.5,.9]))
assert wall.sum()>430 and abs(np.median(v[wall])+5.60)<.06
side=(u>33.24)&(u<33.92)&(v>-5.2)&(v<-.84)&(h>.28)&(h<3.3)
print('return',side.sum(),np.median(u[side]))
assert side.sum()>25 and abs(np.median(u[side])-33.59)<.16
gauge=(u>.4)&(u<8.5)&(v>-12.48)&(v<-5.86)&(h>3.74)&(h<7)
plane=5.62-np.where(v[gauge]<-9.06,.604,.642)*abs(v[gauge]+9.06)
err=h[gauge]-plane
for offset in [0,1.12]:
    sample=err[abs(err-offset)<.56]
    print('west slope',offset,sample.size,np.quantile(abs(sample-offset),[.5,.9]))
    assert sample.size>290 and np.median(abs(sample-offset))<.14
for u0,v0,peak in [(13.81,-8.13,6.09),(27.43,-9.32,6.41),(37.64,-5.92,7.37)]:
    cap=(abs(u-u0)<.8)&(abs(v-v0)<.65)&(h>peak+.57)
    print('stack',u0,cap.sum(),np.max(h[cap])-1.12)
    assert cap.sum()>5 and abs(np.max(h[cap])-peak-1.12)<.09
