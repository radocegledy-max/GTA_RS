"""Kúpeľná 5478. Check the original parcel and the missing rear bay
separately, using the upper return of the duplicate SRF1 drives.
The catenaries crossing the street end start above both roof surfaces.
"""
from house_evidence72 import sources, np, DATA, read
b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2753)
p=np.array(b['p'])
a,c=(p[3]-p[2])/np.linalg.norm(p[3]-p[2])
m=np.array([[a,-c],[c,a]])
box=p[2]+np.array([[-1,-5],[18,-5],[18,8],[-1,8]])@m.T
x,y,z,red,green,blue=sources([{'p':box.tolist()}])[0].T
u,v=((np.c_[x,z]-p[2])@m).T
h=y-b['yg']-.14
for lo,hi in [(1.2,6.91),(7.22,9.43)]:
    for s,t,slope in [(-1.81,-.19,.81),(-3.78,-2.14,-.401)]:
        k=(u>lo)&(u<hi)&(v>s)&(v<t)&(h>3.1)&(h<5.55)
        # Separate the drives halfway between their ridges.
        err=h[k]-5.1+slope*(v[k]+2)
        upper=abs(err[err>-.56])
        print('slope',lo,s,len(upper),np.median(upper))
        assert len(upper)>75 and np.median(upper)<.155
k=(u>11.1)&(u<17.3)&(h>2.65)&(h<4.2)&(v>-4.06)&(v<-.32)
err=abs(h[k]-2.55+.248*v[k])
print('lean-to',len(err),np.median(err))
assert len(err)>300 and np.median(err)<.11
k=(abs(v)<.52)&(u>8.31)&(u<9.33)&(h>.9)&(h<2.27)&(red<78)
print('third opening',k.sum(),np.median(u[k]),np.median(v[k]))
assert k.sum()>=31 and abs(np.median(u[k])-8.82)<.21 and np.median(v[k])<-.07
for lo,hi in [(.4,4.7),(5.12,7.26)]:
    k=(abs(u)<.48)&(v>lo)&(v<hi)&(h>.32)&(h<1.78)
    print('street wall and gate',k.sum(),np.median(u[k]),np.median(red[k]))
    assert k.sum()>65 and abs(np.median(u[k]))<.16
    assert (np.median(red[k])>78)==(lo<1)
