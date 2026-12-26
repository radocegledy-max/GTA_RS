# Buildings that carry an advertising surface: no roof overhang above it.
import json
R='public/data/'
ads=json.load(open(R+'rs-ad-surfaces90.json'));b=json.load(open(R+'rs-buildings-3d.json'));out=set()
for a in ads:
    for m in b:
        P=m['p']
        for (x,z),(u,v) in zip(P,P[1:]+P[:1]):
            L=((u-x)**2+(v-z)**2) or 1e-9;t=max(0,min(1,((a['x']-x)*(u-x)+(a['z']-z)*(v-z))/L))
            if ((x+t*(u-x)-a['x'])**2+(z+t*(v-z)-a['z'])**2)**.5<1.2:out.add(m['i']);break
json.dump({'note':'Buildings with an advertising surface within 1.2 m of a wall (scripts/sokle80/ads80.py).','none':sorted(out)},open('src/data/overhang80.json','w'))
print(len(ads),len(out))
