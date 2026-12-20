"""Reproduce the two window rows on #2792 using public SRF1 returns."""
import numpy as np
from house_evidence72 import sources, DATA, read

b = next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2792)
x,y,z,red,green,blue = sources([b])[0].T
h=y-b['yg']-.14
p=np.asarray(b['p'])
a,c=p[2]-p[1]
u,v=((np.c_[x,z]-p[1])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T
count=0
for j,d in [(2.4,.39),(5.5,.34),(8.48,.31),(11.5,.22),(13.8,.14),(15.4,.28),(16.9,.34),(18.55,.17)]:
    door=j==13.8
    plot=(abs(u-j)<(.66 if j<13 else .30))&(abs(v)<.8)
    wall=plot&(h>1.0)&(h<1.8) if not door else (abs(u-j)<.34)&(h>2.66)&(h<3.86)&(abs(v)<.6)
    inset=plot&(h>(.6 if door else 3.1))&(h<(1.81 if door else 3.96))
    n=inset.sum()
    delta=np.median(v[wall])-np.median(v[inset])
    print("annex",j,n,round(delta,3))
    assert n>=20 and abs(delta-d)<.035 and np.median(red[inset])<100
    count+=n

for j in [2.78,5.75,8.65,11.55,14.46,17.4]:
    plot=(abs(u-j)<.92)&(abs(v+5.52)<.48)
    wall=plot&(h>7.5)&(h<8.05)
    inset=plot&(h>6.36)&(h<7.32)
    delta=np.median(v[wall])-np.median(v[inset])
    print("upper",j,inset.sum(),round(delta,3))
    assert inset.sum()>30 and abs(delta-.23)<.035
    count+=inset.sum()

# Use the skyline of the short return as an independent pitch check.
stations=np.arange(-5.1,.04,.5)
trace=[]
for station in stations:
    trace.append(h[(abs(u-.54)<.17)&(abs(v-station)<.26)&(h>4.1)&(h<6.56)].max())
old=np.median(np.abs(np.asarray(trace)-5.23))
new=np.median(np.abs(np.asarray(trace)-(4.68-stations*(5.94-4.68)/5.44)))
print(count,'opening samples, median skyline error (m)',round(old,3),'to',round(new,3))
assert new<.18 and new<old
