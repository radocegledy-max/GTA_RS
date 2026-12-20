"""Compare the SRF1 fascia, sign and each of the two pavement levels at #2791."""
from house_evidence72 import sources, np, DATA, read

b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2791)
x,y,z,red,green,blue=sources([b])[0].T
h=y-b['yg']-.14
p=np.asarray(b['p'])
a,c=p[1]-p[0]
u,v=((np.c_[x,z]-p[0])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T
k=(u>0)&(u<5.4)&(v>.12)&(v<.7)&(h>.3)&(h<3.51)&(green>blue*1.8)&(red>green*1.16)&(red>90)
print('yellow panel',k.sum(),np.quantile(h[k],[.05,.95]))
assert k.sum()>=70 and np.quantile(h[k],.05)<1 and np.quantile(h[k],.95)>2.94
levels=[]
for i in [0,1,2]:
    a,c=p[(i+1)%4]-p[i]
    U,V=((np.c_[x,z]-p[i])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T
    span=(U>.4)&(U<np.hypot(a,c)-.4)
    pavement=span&(V>.8)&(V<3)
    trim=span&(V>-1)&(V<.7)&(red<105)&(green<116)&(blue>red+3)&(red>12)
    levels=[]
    for offset in [0,1.12]:
        apron=pavement&(abs(h+.32-offset)<.25)
        roof=trim&(abs(h-2.57-offset)<.54)
        print(i,offset,'pavement',apron.sum(),np.median(h[apron]),'fascia',roof.sum(),np.quantile(h[roof],.95))
        assert apron.sum()>45 and roof.sum()>=12
        levels.append(np.median(h[apron]))
        assert 3<np.quantile(h[roof],.95)-levels[-1]<3.56
    assert abs(levels[1]-levels[0]-1.12)<.03
