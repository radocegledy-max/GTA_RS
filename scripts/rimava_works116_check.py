"""Control the two heating plants against the registered SRF1 data.
Run python3 -B scripts/rimava_works116_check.py from the repository root.
Coordinates here and in the two saved views are metres in the game frame.
Green stack height is constrained by pictures, not by laser points.
"""
from house_evidence72 import DATA, np, read, sources

models = read(DATA / 'rs-city-audit.json')['buildings']
west,east = models[2847],models[3123]
q = sources([dict(p=[[-27,718],[71,718],[71,786],[-27,786]])])[0]
x,y,z = q[:,:3].T

def plane(origin,axis):
    a,c = axis / np.linalg.norm(axis)
    return ((q[:,[0,2]]-origin) @ np.array([[a,-c],[c,a]])).T

# Test the tapered brick stack against all elevations, including the rim.
radius = np.hypot(x-1.17,z-731.97)
mask = (y>-2)&(radius<2.35)
h = y[mask]
pred = 1.49 + .48*(27.92-h)/(27.92-west['baseY']+1.6)
err = abs(radius[mask]-pred)
print('stack',len(h),h.max(),np.percentile(err,[50,90]))
assert len(h)>=925 and abs(h.max()-27.92)<.02
assert np.median(err)<.09 and np.percentile(err,90)<.22
u,v = plane([-10.9,731],[.8617,.5074])
tower = (u>24.9)&(u<31.68)&(abs(v+.28)<.4)
print('tower',tower.sum(),np.median(abs(v[tower]+.28)))
assert tower.sum()>=295 and np.median(abs(v[tower]+.28))<.12
assert abs(y[(u>23.65)&(u<31.7)&(abs(v+.28)<1)].max()-west['baseY']-14.41)<.15
u,v = plane([39.9,739.3],[.8585,.5128])
for name,axis,other,left,right,depth,count in [
    ('yellow annex',v,u,0,9,0,76),
    ('recess',v,u,1,16,6.0,126),
    ('gate elevation',u,v,6.4,11.3,.05,480)]:
    sel=(other>left)&(other<right)&(abs(axis-depth)<.38)
    error=np.median(abs(axis[sel]-depth))
    print(name,sel.sum(),error)
    assert sel.sum()>=count and error<.19
green = (abs(u-18.55)<.65)&(abs(v-24.12)<.65)&(y>8)
print('vessel',green.sum(),y[green].max())
assert green.sum()>=6 and abs(y[green].max()-9.2)<.04
