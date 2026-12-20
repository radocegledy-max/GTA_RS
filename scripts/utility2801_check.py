"""Street level and edge checks of súp. č. 2425 in the registered public SRF1.

XGRIDS 1778490768.885340, 1778490765.787268, 1776946934.203855 and
1778490787.973465. Do not copy the panorama frames to the public site.
"""
from house_evidence72 import np, sources, DATA, read

b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2801)
x,y,z,r,g,blue=sources([b])[0].T
ux,uz=np.array([5.8,3.15])/np.hypot(5.8,3.15)
u=(x-100.7)*ux+(z-422.5)*uz
v=(z-422.5)*ux-(x-100.7)*uz
street=(u>.15)&(u<6.28)&(v>-2)&(v<-.6)
front=(u>.16)&(u<6.3)&(abs(v)<.35)
west=(v>.16)&(v<5.31)&(abs(u)<.35)
for layer,mask in [(-3.44,west),(-2.32,front)]:
    ground=street&(abs(y-layer)<.03)
    top=mask&(y>layer+3.46)&(y<layer+4.65)
    h=np.percentile(y[top],98)-np.median(y[ground])
    print('Grade',layer,ground.sum(),'upper band',top.sum(),'height',round(h,2))
    assert ground.sum()>=65 and top.sum()>40 and abs(h-4.16)<.04

sign=front&(u>.18)&(u<6.14)&(y>-1.92)&(y<-.56)
assert sign.sum()>170 and np.median(blue[sign]-r[sign])>5
print('Banner',sign.sum())
for a,c in [(2.14,3.01),(3.48,4.87)]:
    gate=west&(v>a)&(v<c)&(y>-3.20)&(y<-1.78)
    print('Door',a,c,gate.sum(),np.median(blue[gate]-r[gate]))
    assert gate.sum()>=15 and np.median(blue[gate]-r[gate])>14
