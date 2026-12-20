"""Školská 10. Identify the exposed portion of the party wall from SRF1.
The upper edge and logo profile come from 1776946582.822551 and
1776946584.221680. Occlusion starts below about 5 m at the right.
"""
from house_evidence72 import sources, np, DATA, read
b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2629)
x,y,z,r,g,blue=sources([b])[0].T
h=y-b['yg']-.14
p=np.array(b['p'])
a,c=(p[0]-p[16])/np.linalg.norm(p[0]-p[16])
u,v=((np.c_[x,z]-p[16])@np.array([[a,-c],[c,a]])).T
q=(v>0)&(v<.65)&(u>.6)&(u<11.8)&(h>5)&(h<11.1)
red=(r>1.45*g)&q&(h<9.5)
logo=(u>1.22)&(u<4.64)&(h>9)&(h<10.33)&q&(blue>1.22*r)&(blue>1.12*g)
print('party wall',q.sum(),'median V',round(np.median(v[q]),3),'m, blue paint',logo.sum())
assert q.sum()>2300 and abs(np.median(v[q])-.32)<.05 and logo.sum()>30
bounds=np.quantile(u[red],[.02,.98]);print('red paint',red.sum(),'extent',bounds)
assert red.sum()>320 and np.max(abs(bounds-[5.12,8.06]))<.23
for l,t in [(1.2,4.87),(5.16,7.91),(8.42,11.38)]:
    k=q&(u>l)&(u<t)&(h>6.1)&(h<8.51)
    ratio=np.mean(red[k]);print(l,t,k.sum(),round(ratio,2))
    assert k.sum()>165 and (ratio>.86 if l==5.16 else ratio<.11)
