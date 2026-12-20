"""Measure both rendered roof surfaces against the same NE section of SRF1."""
import json,subprocess
from pathlib import Path
from house_evidence72 import np, sources, roof_height

script=Path(__file__).with_name('dukel8a_test.mjs')
r=json.loads(subprocess.check_output(['node',str(script),'--report']))
q=sources([r])[0]
p=np.asarray(r['p'])
d=p[1]-p[0]
x,z=d/np.linalg.norm(d)
u,v=((q[:,[0,2]]-p[0])@np.array([[x,z],[z,-x]])).T
y=q[:,1]-r['base']
old,new=[roof_height(q,np.asarray(r[k]))-r['base'] for k in ('legacy','roof')]
# Include returns below the hip as well. Split the whole visible depth
# into three strips so the dense eave cannot outweigh the upper slope.
roof=(u>11.8)&(u<15.65)&(v>.12)&(v<5.2)&(y>4.65)&(y<7.7)
for a,b in [(11.8,13.4),(13.4,14.4),(14.4,15.65),(11.8,15.65)]:
    sel=roof&(u>=a)&(u<b)
    assert np.isfinite(old[sel]).all() and np.isfinite(new[sel]).all()
    med=np.array([np.median(abs(y[sel]-h[sel]))for h in (old,new)])
    print(a,b,sel.sum(),med.round(3))
    assert sel.sum()>40 and med[1]<.2 and med[1]<med[0]/4
