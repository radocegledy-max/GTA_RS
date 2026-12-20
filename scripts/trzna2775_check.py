"""Check the real red lean-to, street boundary and foliage envelopes."""
from house_evidence72 import sources, np, DATA, read
b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2775)
p=np.asarray(b['p'])
a,c=p[1]-p[0]
frame=np.array([[a,-c],[c,a]])/np.hypot(a,c)
zone={**b,'p':(p[0]+np.array([[-12,-23],[-12,0],[12,0],[12,-23]])@frame.T).tolist()}
x,y,z,R,G,B=sources([zone])[0].T
h=y-b['yg']-.14
u,v=((np.c_[x,z]-p[0])@frame).T
pitch=(u>0)&(u<7)&(v>-7.65)&(v<0)&(h>2.5)&(h<5.7)&(R>90)&(R-G>40)&(R-B>25)
residual=abs(h[pitch]-4.57-.271*v[pitch])
print('pitch',pitch.sum(),np.quantile(residual,[.5,.9]))
assert pitch.sum()>900 and np.median(residual)<.07
wall=(u>-5)&(u<6.9)&(abs(v+20)<.32)&(h>.3)&(h<2.1)
gate=(u>-6.10)&(u<-5.08)&(abs(v+20)<.32)&(h>.3)&(h<2.1)
print('fence and gate',wall.sum(),gate.sum(),np.quantile(v[wall],[.5]),np.median(R[wall]),np.median(R[gate]))
assert wall.sum()>570 and abs(np.median(v[wall])+20)<.06
assert gate.sum()>38 and np.median(R[gate])+20<np.median(R[wall])
for u0,v0,expected in [(1,-14,5.23),(6.9,-19.2,6.99)]:
    k=(abs(u-u0)<3)&(abs(v-v0)<3)&(h>3)
    print('crown',k.sum(),np.quantile(h[k],.99))
    assert k.sum()>1300 and abs(np.quantile(h[k],.99)-expected)<.09
