"""Tržná 5. Compare both actual roof meshes to the same SRF1 returns."""
import json,subprocess
from pathlib import Path
from house_evidence72 import np,sh,sources,roof_height
script=Path(__file__).with_name('trzna117_test.mjs')
r=json.loads(subprocess.check_output(['node',str(script),'--report']))
p=np.asarray(r['p'])
d=p[7]-p[6]
x,z=d/np.linalg.norm(d)
q=sources([r])[0]
u,v=((q[:,[0,2]]-p[6])@np.array([[x,z],[z,-x]])).T
y=q[:,1]-r['base']
inner=sh.contains_xy(sh.Polygon(p).buffer(-.18),q[:,0],q[:,2])
old,new=[roof_height(q,np.asarray(r[k]))-r['base']for k in ('legacy','roof')]
assert np.all(np.isfinite(new[inner]))
allroof=np.zeros(len(q),bool)
for name,area in [
    ('front',(v<2.22)&(y>4)),
    ('rear',(v>20)&(y>4)),
    ('centre',(u>2.6)&(v>3)&(v<19.2)&(y>6.9)),
]:
    mask=inner&area
    assert np.isfinite(old[mask]).all()
    allroof|=mask
    med=[np.median(abs(y[mask]-h[mask]))for h in (old,new)]
    print(name,mask.sum(),np.round(med,3))
    assert med[1]<.14 and med[1]<med[0]/2
for cx,cz in [(5.37,8.22),(5.34,13.63),(7.17,6.73),(7.17,15.10)]:
    group=(abs(u-cx)<.66)&(abs(v-cz)<.66)&(y>new+.4)
    assert group.sum()>=25
    print('stack',cx,cz,group.sum(),round(np.percentile(y[group],90),2))
for cx in [1.08,6.12]:
    stairs=(abs(u-cx)<.8)&(v<-.65)&(v>-2.25)&(y>.24)&(y<1.6)
    assert stairs.sum()>15
    canopy=(abs(u-cx)<.98)&(v<-.35)&(v>-1.45)&(y>3.18)&(y<3.89)
    assert canopy.sum()>7
    print('steps and cover',cx,stairs.sum(),canopy.sum())
print('all',allroof.sum(),np.round([np.median(abs(y[allroof]-h[allroof]))for h in (old,new)],3))
