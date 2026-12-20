"""SRF1 checks for Školská 4A. Pass the exported drives 26, 44 and 45,
in order. Use the same pavement patch as the datum on each drive.
"""
from pathlib import Path
import sys
from house_evidence72 import sources, np, DATA, read
from workwear85_check import points

b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2781)
p=np.asarray(b['p'])
a,c=p[1]-p[0]
def local(xy):
    return ((xy-p[0])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T

assert len(sys.argv)==4
for n,root in zip((26,44,45),sys.argv[1:]):
    xy,h=points(Path(root),b['yg']+.14)
    u,v=local(xy)
    street=(u>0)&(u<5.2)&(v>.78)&(v<4)&(h<1.6)
    assert street.sum()>35
    offset=np.median(h[street])-.4
    h-=offset
    k=(u>2)&(u<5.1)&(v>1-u)&(v<-.29)&(h>8)
    err=abs(h[k]-8.39+.707*v[k])
    print(n,'pavement',street.sum(),offset,'street plane',k.sum(),np.median(err))
    assert k.sum()>365 and np.median(err)<.094
    top=(abs(u-3.40)<.47)&(abs(v+3.15)<.47)&(h>10.9)
    print(n,'housing',top.sum(),np.quantile(h[top],.94))
    assert top.sum()>28 and abs(np.quantile(h[top],.94)-12.25)<.19
    if n==44:continue
    k=(u>.62)&(u<3.86)&(v>-7)&(v< -u-.35)&(h>8)
    err=abs(h[k]-8.38-.708*u[k])
    print(n,'side hip',k.sum(),np.median(err))
    assert k.sum()>=330 and np.median(err)<.088

x,y,z,red,green,blue=sources([b])[0].T
h=y-b['yg']-.14
u,v=local(np.c_[x,z])
for centre in [1.55,3.90,6.00,9.51,13.71]:
    k=(abs(u-centre)<.78)&(v>-.7)&(v<-.12)&(h>4.8)&(h<8.05)&(red<112)
    print('upper window',centre,k.sum(),np.median(u[k]),np.median(v[k]))
    assert k.sum()>35 and abs(np.median(u[k])-centre)<.14 and abs(np.median(v[k])+.22)<.055
for centre in [1.46,5.63,8.52,9.95,13.08]:
    k=(abs(u-centre)<.68)&(v>-.65)&(v<.35)&(h>.9)&(h<2.66)
    print('entrance or glazing',centre,k.sum(),np.median(v[k]))
    assert k.sum()>=65 and np.median(v[k])<-.035
for d,low,high in [(-10.52,1.5,4.36),(-8.72,5.36,8.42)]:
    k=(abs(v-d)<.28)&(u>8.5)&(u<15.2)&(h>low)&(h<high)
    print('yard wall',d,k.sum(),np.median(v[k]))
    assert k.sum()>59 and abs(np.median(v[k])-d)<.1
