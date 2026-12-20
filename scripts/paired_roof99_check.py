"""SRF1 checks on the two joined cadastral rings. Never changes status.

On 4655_0, u runs towards the eastern end and D increases inwards. Front
and right pitches are robust linear fits to the registered cloud. The high
arc follows the observed front contour. Behind it, three nearly vertical
planes use orthogonal fits to the returns. The shallow strip behind the
crest and rear slope are interpolated between the last visible side returns
and GKÚ / NLC Ortofotomozaika SR. The rear and two faint western marks lack
independent vertical measurements. No additional shafts were inferred.

Also run cloud_roofs90_check.py for the usual vertical-cell diagnostic.
Here report distances to the actual emitted triangles in 3D because
near-vertical cheeks have many measured heights at almost identical X,Z.
"""
from pathlib import Path
import subprocess, json
from house_evidence72 import np, sources, read, DATA, sh, roof_height

render=json.loads(subprocess.check_output(['node',str(Path(__file__).with_name('paired_roof99_test.mjs')),'--report'],text=True).splitlines()[-1])
models=[b for b in read(DATA/'rs-buildings-3d.json') if str(b['i']) in render]
def distance(points,faces):
    nearest=np.full(len(points),np.inf)
    for a,b,c in faces:
        normal=np.cross(b-a,c-a)
        if np.linalg.norm(normal)<1e-8:continue
        normal/=np.linalg.norm(normal)
        plane=np.abs((points-a)@normal)
        inside=np.ones(len(points),bool)
        for p,q in ((a,b),(b,c),(c,a)):
            d=q-p
            v=points-p
            inside&=(v@np.cross(normal,d))>=0
            part=np.clip((v@d)/(d@d),0,1)
            nearest=np.minimum(nearest,np.linalg.norm(v-part[:,None]*d,axis=1))
        nearest[inside]=np.minimum(nearest[inside],plane[inside])
    return nearest

for b,q in zip(models,sources(models)):
    i=b['i']
    emitted=render[str(i)]
    poly=sh.Polygon(b['p'])
    base=emitted['base']
    x,y,z=q[:,:3].T
    # Common absolute height threshold for the two rings.
    sample=q[sh.contains_xy(poly.buffer(-.42),x,z)&(y>9.46),:3]
    roof=np.array(emitted['roof'])
    old=np.array(emitted['old'])
    assert len(sample)>1050 and np.isfinite(roof_height(sample,roof)).all()
    geometry=list(roof)
    if i==4655:
        (x0,z0),(a,d)=b['p'][:2]
        L=np.hypot(a-x0,d-z0)
        u=((x-x0)*(a-x0)+(z-z0)*(d-z0))/L
        D=((x-x0)*(d-z0)-(z-z0)*(a-x0))/L
        m=(u>2.31)&(u<3.36)&(D>5.8)&(D<7.6)&(y>base+10.2)
        stack=np.array(emitted['stack'])
        print('Measured east shaft',m.sum(),'returns, top m',np.max(y[m])-base)
        assert m.sum()>=45 and abs(np.max(y[m])-stack[:,:,1].max())<.025
        assert np.all(roof_height(stack[5],roof)>stack[5,:,1])
        for a,b,c,d in stack:geometry.extend(((a,b,c),(c,d,a)))
    before=distance(sample,old)
    after=distance(sample,geometry)
    print(i,len(sample),'3D median m',np.median(before),'to',np.median(after),
          'within .30 m',np.mean(before<.30),'to',np.mean(after<.30))
    assert np.median(after)<.09 and np.median(after)<.5*np.median(before)
    assert np.mean(after<.30)>.90
