"""SRF1 checks for Q-Service reception, using the adjacent workshop axes."""
from house_evidence72 import sources, np, DATA, read

buildings={b['i']:b for b in read(DATA/'rs-buildings-3d.json')}
p=np.asarray(buildings[2792]['p'])
x,y,z,red,green,blue=sources([buildings[2786]])[0].T
h=y-buildings[2792]['yg']-.14
a,c=p[4]-p[3]
u,v=((np.c_[x,z]-p[3])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T
for j,d in [(3.15,.21),(5.30,.18),(8.48,.14)]:
    cut=(abs(v-j)<.61)&(abs(u+6.2)<.55)
    k=cut&(h>2.32)&(h<2.95)
    wall=cut&(h>3.32)&(h<4.2)
    inset=np.median(u[k])-np.median(u[wall])
    print('street',j,k.sum(),round(inset,3))
    assert k.sum()>=16 and abs(inset-d)<.03
for j,d in [(-4.56,.30),(-1.58,.35)]:
    cut=(abs(u-j)<(.68 if j<-2 else .33))&(abs(v-10.95)<.41)
    k=cut&(h>1.30)&(h<2.89)&(red<89)
    wall=cut&(h>4.1)&(h<4.44)
    inset=np.median(v[wall])-np.median(v[k])
    print('front',j,k.sum(),round(inset,3))
    assert k.sum()>=7 and abs(inset-d)<.03
front=(u>-6)&(u<.21)&(abs(v-10.96)<.53)&(h>4.25)&(h<5.55)
side=(abs(u-.4)<.64)&(v>1.55)&(v<10.22)&(h>4.45)&(h<5.25)
awning=(v>11.26)&(v<13)&(abs(h-3.93)<.14)&(u>-6)&(u<.21)
print('front, side, awning',front.sum(),side.sum(),awning.sum())
assert abs(np.median(v[front])-10.96)<.08
assert abs(np.median(u[side])-.4)<.08
assert awning.sum()>=40 and 11.89<np.percentile(v[awning],95)<12.09
