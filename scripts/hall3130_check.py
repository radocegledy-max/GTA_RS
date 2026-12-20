"""Reproduce the two physical height checks for the parking wall of 3130."""
from house_evidence72 import sources, np, DATA, read

b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==3130)
p=np.asarray(b['p'])
x,y,z,red,green,blue=sources([b])[0].T
h=y-b['yg']-.14
a,c=p[3]-p[2]
u,v=((np.c_[x,z]-p[2])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T
span=(u>.4)&(u<9.5)
surface=span&(abs(v)<.21)&(h>.45)&(h<4.)
print('3130_2 grey render',surface.sum(),np.median(red[surface]),np.median(blue[surface]))
assert surface.sum()>690 and abs(np.median(v[surface]))<.09
assert 118<np.median(red[surface])<137 and 115<np.median(blue[surface])<134
soffit=span&(v<-2)&(v>-16)&(h>3.6)&(h<5.4)
err=abs(h[soffit]-(5.04-.102*u[soffit]))
print('underside',soffit.sum(),'median and 90% error m',np.quantile(err,[.5,.9]))
assert soffit.sum()>570 and np.median(err)<.09 and np.quantile(err,.9)<.3
assert -.124<np.polyfit(u[soffit],h[soffit],1)[0]<-.078
for level in [0,1.12]:
    apron=span&(v>1)&(v<3)&(abs(h-level)<.28)
    trim=span&(v>-.88)&(v<.3)&(abs(h-5.22-level+.102*u)<.29)&(red<75)&(blue>red+10)
    elevation=np.median(h[trim]+.102*u[trim])-np.median(h[apron])
    print('parking / metal trim samples',apron.sum(),trim.sum(),'height',elevation)
    assert apron.sum()>300 and trim.sum()>25 and abs(elevation-5.18)<.09
