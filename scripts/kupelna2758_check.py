"""Kúpeľná 1. SRF1 pitched roof, loggia and projecting canopy.
Exclude suspended cables above U=8.7, the second drive a metre lower,
and returns from the truncated ends when fitting the long pitches.
"""
from house_evidence72 import sources, np, DATA, read
b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2758)
p=np.array(b['p'])
a,c=(p[0]-p[3])/np.linalg.norm(p[0]-p[3])
x,y,z,red,green,blue=sources([b])[0].T
u,v=((np.c_[x,z]-p[3])@np.array([[a,-c],[c,a]])).T
h=y-b['yg']-.14
planes=[]
for lo,hi,a0,c0 in [(.2,4.55,.65,4.9),(5.5,8,-.64,11.38)]:
    k=(u>lo)&(u<hi)&(v>-9.1)&(v<-1)&(abs(h-a0*u-c0)<.68)
    for _ in range(3):
        a,d,c=np.linalg.lstsq(np.c_[u[k],v[k],np.ones(k.sum())],h[k],rcond=None)[0]
        k&=abs(h-u*a-v*d-c)<.28
    err=abs(h[k]-u[k]*a-v[k]*d-c)
    print('slope',k.sum(),np.median(err))
    assert k.sum()>600 and np.median(err)<.09
    planes.append((a,c-5*d))
(a,b),(c,d)=planes
ridge=(d-b)/(a-c)
crest=ridge*a+b
print('ridge',ridge,crest)
assert abs(crest-8.44)<.09 and abs(ridge-5.06)<.12
k=(v>-3.24)&(v<-2.13)&(u>4.12)&(u<5.24)&(h>8.69)
print('chimney',k.sum(),np.median(u[k]),np.median(v[k]),np.quantile(h[k],.95))
assert k.sum()>=30 and abs(np.median(v[k])+2.63)<.15 and abs(np.quantile(h[k],.95)-9.48)<.15
k=(v>-1.55)&(v<-.49)&(u>4.78)&(u<9.5)&(h>3.64)&(h<5.4)
print('balcony return',k.sum(),np.median(v[k]))
assert k.sum()>240 and abs(np.median(v[k])+1)<.09
k=(u>2)&(u<4.64)&(v>.58)&(v<1.78)&(h>2.65)&(h<4.21)
print('canopy',k.sum(),np.quantile(v[k],.83),np.quantile(h[k],.95))
assert k.sum()>95 and abs(np.quantile(v[k],.83)-1.51)<.12 and abs(np.quantile(h[k],.95)-3.83)<.18
