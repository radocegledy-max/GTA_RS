"""SRF1 returns at Školská 2A and 4. Run from the project root.
The street and rear slopes occur on several vertically separated passes.
Select the upper red roof layer per cell, before testing against the model.
The lower observations differ by up to 1.18 m on the same roof.
"""
from house_evidence72 import sources, np, DATA, read

b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2021)
x,y,z,red,green,blue=sources([b])[0].T
h=y-b['yg']-.14
p=np.asarray(b['p'])
a,c=p[4]-p[3]
u,v=((np.c_[x,z]-p[3])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T
for lo,hi in [(-8.86,-5.12),(-4.55,-.60)]:
    k=(u> -5.7)&(u<20.4)&(v>lo)&(v<hi)&(h>5.3)&(h<11)&(red>1.14*green)&(red>.97*blue)
    if lo> -5:
        k&=(abs(u-.47)>2)&(abs(u-14.53)>2)
    pts=np.column_stack((u[k],v[k],h[k]))
    pts=pts[(-pts[:,2]).argsort()]
    _,first=np.unique(np.floor(pts[:,:2]/.27),return_index=True,axis=0)
    x0,z0,y0=pts[first].T
    err=abs(y0-10.26+abs(z0+4.87)*3.79/4.87)
    print('slope',lo,k.sum(),len(first),np.median(err))
    assert len(first)>700 and np.median(err)<.12
for x in [.47,14.53]:
    k=(abs(u-x)<1.07)&(h>1.8)&(h<3.33)&(v>.15)&(v<1.78)
    a=h[k][v[k]<.5]
    b=h[k][v[k]>1.44]
    print('canopy',x,k.sum(),np.quantile(a,.9),np.quantile(b,.9))
    assert k.sum()>165 and len(a)>32 and len(b)>29
    assert abs(np.quantile(a,.9)-2.99)<.11 and abs(np.quantile(b,.9)-2.54)<.15
    k=(abs(u-x)<.27)&(h>7.72)&(h<9.5)&(v> -3.32)&(v< -1.65)&(red>1.14*green)
    print('hip',x,k.sum(),np.quantile(h[k],.95))
    assert k.sum()>54 and abs(np.quantile(h[k],.95)-9.19)<.20
    k=(abs(u-x)>1.0)&(abs(u-x)<1.53)&(h>.9)&(h<5.4)&(v>-.41)&(v<.04)
    print('stair',x,k.sum(),np.median(v[k]))
    assert k.sum()>70 and abs(np.median(v[k])+.11)<.08
for x,lower,upper in [(-3.79,.41,.33),(4.81,.29,.41),(10.34,.30,.43),(18.95,.28,.34)]:
    for s,t,d in [(1.13,2.4,lower),(4.33,5.35,upper)]:
        k=(v> -1.2)&(v<-.57)&(abs(u-x)<1.45)&(h>s)&(h<t)
        print('window',x,s,k.sum(),np.median(u[k]),np.median(v[k]))
        assert k.sum()>63 and abs(np.median(u[k])-x)<.19 and abs(np.median(v[k])+.42+d)<.07
for x in (8.83,17.27):
    k=(abs(u-x)<.39)&(abs(v+5.01)<.36)&(h>10.65)
    print('aerial',x,k.sum(),np.max(h[k]))
    assert k.sum()>=4 and abs(np.max(h[k])-11.38)<.19
