"""Registered SRF1 t_1_4, cross-checked against GKÚ/NLC HRES and panoramas
1778491044.513854, 1778491037.518204 and 1778491048.811181. The canopy
does not represent a 12 m hip roof. Photographs stay outside the release.
"""
from house_evidence72 import np, sources, Dem, DATA, read

b = next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2797)
x,y,z,r,g,blue = sources([b])[0].T
h = y - Dem(read(DATA/'rimavska-sobota-dem.json')).height(x,z)
ux,uz = np.array([10.2,6])/np.hypot(10.2,6)
u = (x-125.5)*ux + (z-350.8)*uz
v = (z-350.8)*ux - (x-125.5)*uz
ground = (u>0)&(u<11.85)&(v>0)&(v<6.87)&(abs(h)<.46)
cells = np.histogram2d(u[ground],v[ground],bins=(12,7),range=((0,11.85),(0,6.87)))[0]
green = (g[ground]>1.24*blue[ground])&(g[ground]>.9*r[ground])
print('Grade',ground.sum(),'minimum samples per cell',int(cells.min()),'grass ratio',green.mean())
assert ground.sum()>=775 and cells.min()>=6 and green.mean()>.93
for j,a,b,H in [(.2,126.11,350.4,14.55),(3.8,129.15,352,14.68),(7.3,132.19,353.92,14.24)]:
    stem = (abs(u-j)<.68)&(abs(v+.67)<.6)&(h>.65)&(h<2.1)
    crown = (abs(u-j)<1.8)&(abs(v+.67)<3.2)&(h>8)&(h<17)
    assert stem.sum()>=50 and crown.sum()>2400
    assert np.hypot(np.median(x[stem])-a,np.median(z[stem])-b)<.08
    top = np.percentile(h[crown],99)
    print(a,b,'low samples',stem.sum(),'upper',crown.sum(),'p99',round(top,2))
    assert abs(top-H+.15)<.06
s = (u-6.45)*.881-(v-7.53)*.472
d = (u-6.45)*.472+(v-7.53)*.881
slide = (s>.20)&(s<1.88)&(abs(d)<.37)&(r>100)&(blue>90)&(abs(h-(.28+.624*s))<.19)
print('Slide',slide.sum(),'bright samples along chute')
assert slide.sum()>=16 and np.ptp(s[slide])>1.3
