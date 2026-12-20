"""SRF1 returns for the five workshop gates, roof step and rear wing."""
from house_evidence72 import sources, np, DATA, read

b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2780)
x,y,z,red,green,blue=sources([b])[0].T
h=y-b['yg']-.14
p=np.asarray(b['p'])
a,c=p[1]-p[0]
u,v=((np.c_[x,z]-p[0])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T
count=0
for x,depth in [(2.88,.16),(4.29,.18),(6.44,.70),(10.74,.71),(14.94,.72),(19.52,.71),(23.93,.70)]:
    first=x<4.8
    width=.46 if first else 1.4
    k=(abs(u-x)<width)&(abs(v)<.69)&(h>.9)&(h<(3.27 if first else 3.75))&(red<(70 if first else 105))
    if not first:k&=v<-.136
    print('opening',x,k.sum(),round(np.median(v[k]),3))
    assert k.sum()>12 and abs(np.median(v[k])-.30+depth)<.04
    count+=k.sum()

for a,b0,lo,hi,n in [(0,30.21,-9.4,-1.2,2050),(3.86,16.2,-18.53,-11.5,110)]:
    k=(u>a)&(u<b0)&(v>lo)&(v<hi)&(h>(4.44 if not a else 4.95))&(h<6.83)
    fit=5.22+(18.88+v[k])*1.82/9.25 if a else 4.68-v[k]*1.58/9.4
    err=abs(h[k]-fit)
    print('slope',lo,k.sum(),round(np.median(err),3))
    assert k.sum()>=n and np.median(err)<(.07 if a else .15)

# The rear wing is visible on the public orthophoto. Its back wall,
# side and ridge are distinct from the house at v=-19.5.
k=(u>4)&(u<13.7)&(v>-19.37)&(v<-18.5)&(h>2.7)&(h<4.96)
side=(u>16)&(u<16.6)&(v>-16.8)&(v<-11.5)&(h>4)&(h<6.8)
ridge=(u>16.2)&(u<30.2)&(v<-9.2)&(v>-10.1)&(h>6.36)&(h<7.8)
print(count,'openings, rear wall',k.sum(),np.median(v[k]),'side',side.sum(),np.median(u[side]),'ridge',ridge.sum())
assert k.sum()>410 and abs(np.median(v[k])+18.88)<.06
assert side.sum()>=6 and abs(np.median(u[side])-16.2)<.12
assert ridge.sum()>200 and abs(np.quantile(h[ridge],.95)-7.04)<.05
