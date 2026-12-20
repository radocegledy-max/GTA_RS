"""SRF1 facade evidence at Mlynská 5712/1A. From the project root run
python3 -B scripts/mlynska3195_check.py. The deep entry is an independent
recess, not an alley. Only the roof edge is captured by the street scanner.
"""
from house_evidence72 import sources, np, DATA, read

p=np.asarray(read(DATA/'rimavska-sobota-osm.json')['buildings'][3195]['p'])
if p[3,0]!=191:
    p=p[::-1]
assert p[3].tolist()==[191,313.9] and p[4].tolist()==[183,328.4]
x,y,z,red,green,blue=sources([dict(p=p.tolist())])[0].T
h=y+2.34035
def local(j):
    a,c=p[j+1]-p[j]
    return ((np.c_[x,z]-p[j])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T

u,v=local(3)
for centre,depth in [(.99,1.68),(11.23,.39),(15.52,.42)]:
    k=(abs(u-centre)<.42)&(v<-.18)&(v> -2.22)&(h>.3)&(h<2.32)
    print('entry',centre,k.sum(),np.median(v[k]))
    assert k.sum()>=28 and abs(np.median(v[k])+depth)<.09
for u0,u1,top in [(.25,3.22,6.90),(3.8,16.3,6.45)]:
    k=(u>u0)&(u<u1)&(v>-.7)&(v<.7)&(h>5.9)&(blue<150)
    print('lip',k.sum(),np.quantile(h[k],.95))
    assert k.sum()>=55 and abs(np.quantile(h[k],.95)-top)<.19
for side,centres,offset in [(3,[4.72,8.49,13.46],0),(2,[3.51,5.99],.20)]:
    u,v=local(side)
    for centre in centres:
        depths={4.72:(.30,.16),8.49:(.25,.12),13.46:(.26,.20)}.get(centre,(.20,.19))
        for bottom,depth in zip([.83,4.32],depths):
            in_band=(h>bottom)&(h<bottom+1.6)&(v>offset-.65)&(v<offset+.42)
            k=in_band&(abs(u-centre)<.78)&(red<125)
            print('window',side,centre,bottom,k.sum(),np.median(u[k]),np.median(v[k])-offset)
            assert k.sum()>=13 and abs(np.median(v[k])-offset+depth)<.035
            assert abs(np.median(u[k])-centre)<.34
