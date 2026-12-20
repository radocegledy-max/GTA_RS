"""Reproject SRF1 through the two perpendicular volumes of ATHENA/SFOS."""
from house_evidence72 import sources, np, DATA, read

b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==3131)
p=np.asarray(b['p'])
x,y,z,red,green,blue=sources([b])[0].T
h=y-b['yg']-.14

def frame(i):
    a,c=p[(i+1)%len(p)]-p[i]
    return ((np.c_[x,z]-p[i])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T

u,v=frame(2)
for u0,v0,n,height in [(2.49,-.13,5,7.47),(4.71,-9.51,9,8.94)]:
    pipe=(abs(u-u0)<.31)&(abs(v-v0)<.29)&(h>8.22)
    print('pipe or mast',pipe.sum(),h[pipe].max()-1.12)
    assert pipe.sum()>=n and abs(h[pipe].max()-1.12-height)<.09
u,v=frame(3)
main=(u>1)&(u<32)&(v>-8.67)&(v<-1.18)&(h>6.04)&(h<7.2)
depth=np.minimum(-v[main],9.5+v[main])
error=abs(h[main]-(6.3+.048*depth))
print('main soffit',main.sum(),np.quantile(error,[.5,.9]))
assert main.sum()>1300 and np.median(error)<.09
for centre in [6.39,11.12,15.87,20.45]:
    opening=(abs(u-centre)<.78)&(v>-.83)&(v<-.04)&(h>.3)&(h<1.6)&(red<122)
    print('main',centre,opening.sum(),np.median(v[opening]))
    assert opening.sum()>42
    if centre==11.12:assert np.median(v[opening])<-.49
u,v=frame(4)
for centre in [1.53,4.52,7.44,10.36]:
    opening=(abs(u-centre)<.74)&(v>-.68)&(v<-.04)&(h>2.31)&(h<3.52)&(red<125)
    print('arch',centre,opening.sum(),np.median(v[opening]))
    assert opening.sum()>35 and -.51<np.median(v[opening])<-.21
    if centre==4.52:continue
    sign=(abs(u-centre)<1.07)&(abs(v)<.26)&(abs(h-4.19)<.34)&(red>100)&(red>green*1.25)&(green>1.5*blue)
    print('yellow sign',centre,sign.sum(),np.median(h[sign]))
    assert sign.sum()>=18 and abs(np.median(h[sign])-4.19)<.18
u,v=frame(5)
wing=(u>.75)&(u<10.75)&(v>-11.6)&(v<-1)&(h>4.42)&(h<5.55)
error=abs(h[wing]-(4.53+.099*np.minimum(u[wing],11.5-u[wing])))
print('SFOS soffit',wing.sum(),np.quantile(error,[.5,.9]))
assert wing.sum()>900 and np.median(error)<.1
for offset in [0,1.12]:
    apron=(u>.5)&(u<11)&(v>1)&(v<3)&(abs(h+.8-offset)<.25)
    print('parking ground trace',apron.sum(),np.median(h[apron]))
    assert apron.sum()>140 and abs(np.median(h[apron])+.8-offset)<.04
for centre in [2.34,8.91]:
    opening=(abs(u-centre)<.78)&(v>-.6)&(v<-.03)&(h>.27)&(h<1.62)&(red<120)
    print('lower window',centre,opening.sum(),np.median(v[opening]))
    assert opening.sum()>60
