"""Dukelských hrdinov 946/3. Compare the surveyed deck to the old roof.
The 45 cm cells retain the highest hit, including the terrace rails,
chimney and dormers. These are descriptive residuals on the same scan.
No point is discarded because of disagreement with the fitted surface.
"""
from house_evidence72 import sources, np, DATA, ROOT, read, roof_height
b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2770)
new=read(ROOT/'src/data/house-sections55.json')['2770']
old={'v':[[90.07414,552.32903,3.93],[85.66939,554.27858,7.2829],[99.92644,562.6769,7.1668],
          [101.83347,559.38726,3.93],[87.6,550.9,3.9709],[83.71931,557.69122,3.93],
          [98.02347,565.95952,3.93],[83.6,557.9,3.93],[98,566,3.93],[102,559.1,3.93],[99.2,557.6,3.93]],
     't':[[0,1,2],[2,3,0],[1,0,4],[2,5,6],[5,2,1],[5,7,8],[8,6,5],[3,9,10],[10,0,3]]}
p=np.asarray(b['p'])
a,c=(p[2]-p[1])/np.linalg.norm(p[2]-p[1])
r=sources([b])[0]
u,v=((r[:,[0,2]]-p[1])@np.array([[a,-c],[c,a]])).T
h=r[:,1]-b['yg']-.14

def pitch(s):
    return roof_height(r,np.array(s['v'])[:,[0,2,1]][s['t']])

prior,now=pitch(old),pitch(new)
k=(h>3.64)&(h<7.7)&np.isfinite(prior)&np.isfinite(now)&(u>0)&(u<18)
i=np.unique(np.floor(np.c_[u[k],v[k]]/.45).astype(int),axis=0,return_inverse=True)[1]
peak=np.array([np.where(i==j)[0][np.argmax(h[k][i==j])] for j in range(i.max()+1)])
bd=abs(h[k]-prior[k])
ad=abs(h[k]-now[k])
counts=[k.sum(),(bd<.30).sum(),(ad<.30).sum(),len(peak),(bd[peak]<.30).sum(),(ad[peak]<.30).sum()]
print('roof',list(map(int,counts)),bd[peak].mean(),ad[peak].mean())
assert counts==[new[key] for key in ('raw','rawBefore','rawAfter','cells','prior','within')]
assert abs(new['after']-ad[peak].mean())<.0001 and abs(new['before']-bd[peak].mean())<.0001
assert ad[peak].mean()<bd[peak].mean()-.03
for l,t,d,a,c,y,n in [(1.48,5.78,5.65,.019,-.126,2.931,535),(13.07,16.11,1.26,0,-.328,3.41,80)]:
    q=(v>.08)&(v<d)&(u>l)&(u<t)&(abs(h-a*u-c*v-y)<.23)
    err=abs(h[q]-a*u[q]-c*v[q]-y)
    print('canopy',q.sum(),np.median(err))
    assert q.sum()>n and np.median(err)<.10
q=(u>14.1)&(u<16.45)&(h>3.95)&(h<4.85)&(abs(v)<.26)
print('front rail',q.sum(),np.quantile(h[q],[.1,.9]))
assert q.sum()>=35 and np.percentile(h[q],90)>4.5
q=(u>0)&(u<5)&(abs(v-3.765-.343*u)<.27)&(h>.3)&(h<2.1)
print('fence and gate',q.sum(),np.median(abs(v[q]-3.765-.343*u[q])))
assert q.sum()>260 and np.median(abs(v[q]-3.765-.343*u[q]))<.10
