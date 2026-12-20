"""SRF1 under a shared shed at Mlynská. Run from the repository root.
Separate two vertical layers of the drive by the gap above the courtyard.
The layer registered to the 3160 eave and 2107 high edge is the upper one.
"""
from house_evidence72 import sources, np, DATA, read
p = np.array(read(DATA/'rimavska-sobota-osm.json')['buildings'][2104]['p'])
x,y,z,red,green,blue=sources([{'p':p.tolist()}])[0].T
a,c=np.array([2.5,1.6])/np.hypot(2.5,1.6)
u,v=((np.c_[x,z]-[175.1,343.1])@np.array([[a,-c],[c,a]])).T
for left,right in [(.2,2.51),(3.1,6.45)]:
    for near,far in [(-.62,-3.65),(-3.94,-6.8)]:
        k=(u>left)&(u<right)&(v<near)&(v>far)&(y>.61)&(y<2.2)
        err=np.abs(y[k]-1.813-.12*v[k])
        print('roof',left,near,len(err),np.median(err))
        assert len(err)>80 and np.median(err)<.09

# Dark inset plane of the gate and the door. Check stations and offsets
# against the coloured returns rather than a vehicle or the courtyard fence.
for U,V,lo,hi,d in [(6.70-u,-v-7.02,1.16,3.67,.32),
                    (v+7.02,-u+.0555*v-.17,2.25,3.24,.25)]:
    k=(U>lo)&(U<hi)&(V>-.65)&(V<.21)&(y>-1.67)&(y<-.16)&(red<95)&(green<95)
    print('opening',k.sum(),np.median(U[k]),np.median(V[k]))
    assert k.sum()>=28 and abs(np.median(V[k])+d)<.11 and abs(np.median(U[k])-(lo+hi)/2)<.3
k=(v>-6.7)&(v<-.6)&(y>-1.61)&(y<.32)&(red>125)&(abs(u)<1)
print('west wall',k.sum(),np.median(abs(u[k]-.0555*v[k]+.17)))
assert k.sum()>250 and np.median(abs(u[k]-.0555*v[k]+.17))<.16
