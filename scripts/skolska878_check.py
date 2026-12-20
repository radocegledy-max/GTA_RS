"""Školská 878 — independent SRF1 returns at wall 15.
Compare the two shallow entry wells with the wall, and the two passes
of both canopies with the corresponding pavement heights.
"""
from house_evidence72 import sources, np, DATA, read
b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2629)
x,y,z,r,g,blue=sources([b])[0].T
h=y-b['yg']-.14
p=np.array(b['p'])
a,c=(p[16]-p[15])/np.linalg.norm(p[16]-p[15])
u,v=((np.c_[x,z]-p[15])@np.array([[a,-c],[c,a]])).T
for axis in [2.07,21.34]:
    door=(abs(u-axis)<.67)&(v<-.35)&(v> -1.61)&(h>.9)&(h<2.66)
    wall=(abs(u-axis)<1.70)&(abs(u-axis)>1.05)&(abs(v)<.8)&(h>1.3)&(h<6.9)
    depth=np.median(v[wall])-np.median(v[door])
    print(axis,'entry',door.sum(),'wall',wall.sum(),'recess',round(depth,3))
    assert door.sum()>35 and wall.sum()>100 and abs(depth-.31)<.09
    for layer in (0,.63):
        pavement=(abs(u-axis)<1.9)&(abs(h-layer)<.18)&(v>.12)&(v<2.8)
        canopy=(abs(u-axis)<1.9)&(abs(h-2.85-layer)<.22)&(v>.12)&(v<1.6)
        rise=np.median(h[canopy])-np.median(h[pavement])
        reach=np.median(v[canopy])-np.median(v[wall])
        print(layer,'canopy',canopy.sum(),'pavement',pavement.sum(),'rise',round(rise,2),'reach',round(reach,2))
        assert canopy.sum()>=8 and pavement.sum()>74 and 2.68-.08<rise<2.96+.09 and abs(reach-.71)<.14
axes=[-4.7,-1.37,5.43,8.56,11.67,14.78,17.88,24.76,28.09]
hits=[]
for axis in axes:
    for row in range(3):
        q=(abs(u-axis)<.81)&(v> -1.32)&(v<-.6)&(abs(h-3.72-3*row)<.88)
        assert q.sum()>=10 and abs(np.median(u[q])-axis)<.32
        hits.append(q.sum())
print('27 residential windows',sum(hits),'points, min',min(hits))
