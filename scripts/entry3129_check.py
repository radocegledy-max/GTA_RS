"""Mlynská 1B. Measure the wall and open pavement at the south return."""
from house_evidence72 import sources, np, DATA, read
b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==3129)
p=np.asarray(b['p'])
x,y,z,red,green,blue=sources([b])[0].T
h=y-b['yg']-.14
a,c=p[0]-p[3]
u,v=((np.c_[x,z]-p[3])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T
for l,t in [(.15,3.6),(3.6,6.1),(6.1,9.75)]:
    face=(u>l)&(u<t)&(v>-2.25)&(v<-.4)&(h>.78)&(h<3.17)
    print('wall',l,t,face.sum(),np.quantile(v[face],[.1,.5,.9]))
    assert face.sum()>120 and abs(np.median(v[face])+1.62)<.12
lip=(u>.15)&(u<9.75)&(v>-1.27)&(v<-.75)&(h>3.49)&(h<3.98)
print('overhang',lip.sum(),np.median(v[lip]))
assert lip.sum()>40 and abs(np.median(v[lip])+1.17)<.07
for level in [-.8,.32]:
    lane=(u>.15)&(u<9.75)&(v>-1.22)&(v<-.17)&(abs(h-level)<.22)
    print('passage',level,lane.sum(),np.quantile(u[lane],[.05,.95]))
    assert lane.sum()>85 and np.ptp(u[lane])>8.6

a,c=p[2]-p[1]
u,v=((np.c_[x,z]-p[1])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T
for centre in [1.32,4.27]:
    rear=(abs(u-centre)<.95)&(v>-.7)&(v<-.05)&(h>.78)&(h<3.36)
    print('rear pair',centre,rear.sum(),np.median(v[rear]))
    assert rear.sum()>60 and abs(np.median(v[rear])+.32)<.06
