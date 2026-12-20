"""SRF1 returns at Mlynská 6020/1C. The duplicate drive is 1.12 m
lower on the lane. Split the two layers halfway and check each roof
slope independently. Run at the project root without modifying data.
"""
from house_evidence72 import sources, np, DATA, read

b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==3160)
x,y,z,red,green,blue=sources([b])[0].T
h=y-b['yg']-.14
a,c=-.84811228,-.52981654
u,v=((np.c_[x,z]-[200.024015,350.206934])@np.array([[a,-c],[c,a]])).T
yard=(u>0)&(u<16.6)&(v>.81)&(v<3.41)&(h<.3)
print('yard',yard.sum(),np.quantile(h[yard],[.06,.5]))
assert yard.sum()>500 and abs(np.median(h[yard]))<.16 and np.quantile(h[yard],.06)<-.93

# Stop at the recessed gable plane. The projecting roof beyond u=14.75
# exposes its timber underside (brown as well) to the street scanner.
for lo,hi in [(-6.85,-3.76),(-3.4,-.27)]:
    k=(u>.2)&(u<14.75)&(h>8.5)&(h<13.8)&(red>1.14*green)&(red>.97*blue)&(v>lo)&(v<hi)
    err=h[k]-12.88+3.14/4.08*abs(v[k]+3.56)
    for layer in [err[err<-.56]+1.12,err[err>=-.56]]:
        print('slope',lo,len(layer),np.median(abs(layer)))
        assert len(layer)>300 and np.median(abs(layer))<.12
for s,t in [(1.13,2.44),(3.86,5.30),(6.80,8.21)]:
    for x0,d in [(2.35,.25),(14.04,.27)]:
        k=(abs(u-x0)<.69)&(v>-.72)&(v<-.17)&(h>s)&(h<t)
        print('opening',s,x0,k.sum(),np.median(u[k]),np.median(v[k]))
        assert k.sum()>=8 and abs(np.median(v[k])+d)<.068
for s in (3.76,6.74):
    k=(h>s)&(h<s+1.53)&(abs(v+4.94)<.63)&(u>16.13)&(u<16.87)
    print('end window',s,k.sum(),np.median(v[k]))
    assert k.sum()>50 and abs(np.median(v[k])+4.94)<.21
k=(abs(v+3.56)<1.07)&(u>14.45)&(u<15.13)&(h>9.87)&(h<10.46)
print('attic',k.sum(),np.median(u[k]))
assert k.sum()>=14 and abs(np.median(u[k])-14.75)<.16
