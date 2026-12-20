"""Mlynská 9. Reproject SRF1 points independently onto five wall planes.
The two panorama pairs disclose the small windows above the adjoining roof.
Only the upper pair and part of the lower left recess are sampled in depth.
"""
from house_evidence72 import sources, np, DATA, read
b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2147)
p=np.asarray(b['p'])
x,y,z,r,g,blue=sources([b])[0].T
h=y-b['yg']-.14
light=(r+g+blue)/3

def wall(i):
    a,c=(p[i+1]-p[i])/np.linalg.norm(p[i+1]-p[i])
    return ((np.c_[x,z]-p[i])@np.array([[a,-c],[c,a]])).T

u,v=wall(5)
for a,bottom,c,t,depth in [(1.0,.44,2.45,.90,-.43),(3.7,.44,5.11,.9,-.27),
                            (7.13,.44,9.42,.9,-.24),(1.2,2.52,2.26,3.54,-.2),
                            (3.76,2.52,5.05,3.54,-.16),(7.23,2.5,9.41,3.51,-.21),
                            (1.4,5.66,2.39,6.53,-.14),(3.78,5.68,5.0,6.53,-.11),
                            (6.47,5.9,6.90,6.88,-.85),(7.2,5.9,9.18,6.69,-1.13),
                            (9.67,5.9,10,6.69,-.91),(6.37,4.7,10.12,5.34,-.15)]:
    q=(u>a)&(u<c)&(v> -1.32)&(v<.35)&(h>bottom)&(h<t)
    print(a,bottom,q.sum(),round(np.median(v[q]),3),round(np.median(light[q])))
    assert q.sum()>=10 and abs(np.median(v[q])-depth)<.09 and np.median(light[q])<110
for i in [0,4]:
    u,v=wall(i)
    q=(u>.1)&(u<5)&(h>3.64)&(h<8.19)&(abs(v)<.6)
    print('upper wall',i,q.sum(),np.quantile(v[q],[.1,.9]))
    assert q.sum()>280 and np.quantile(v[q],.9)-np.quantile(v[q],.1)<.25
u,v=wall(2)
for y0 in [3.51,6.53]:
    q=(u>.23)&(u<.91)&(abs(h-y0)<.31)&(v<0)&(v>-.3)
    print('side recess',y0,q.sum())
    assert q.sum()>=3
u,v=wall(8)
for t in [1.71,2.77]:
    q=(u>1.72)&(u<2.51)&(abs(h-t)<.34)&(abs(v)<.33)
    print('south infill',t,q.sum(),np.median(light[q]))
    assert q.sum()>=7 and abs(np.median(light[q])-(135 if t<2 else 203))<24
