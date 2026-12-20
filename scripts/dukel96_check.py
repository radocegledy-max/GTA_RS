"""Measure Dukel. hrdinov 947/5 using emitted triangles and registered SRF1 returns.

Optional argument: Colab photo directory. The private side views are XGRIDS
1776945968.604879 and 1776945958.810978. The far side is partly hidden by
foliage and is not certified. The rear pitch was interpolated from the last
returns on the front and sides. GKÚ/NLC ortho confirms the short ridge.
"""
from pathlib import Path
import sys, subprocess, hashlib, json
from house_evidence72 import np, sources, read, DATA, roof_height, sh

render=json.loads(subprocess.check_output(['node',str(Path(__file__).with_name('dukel96_test.mjs')),'--report'],text=True).splitlines()[-1])
b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2729)
poly=sh.Polygon(b['p'])
row={'id':2729,'p':b['p'],'area':poly.area,'baseY':render['base']}
q=sources([row])[0]
x,y,z,red,green,blue=q.T
h=y-row['baseY']

def frame(i):
    (x0,z0),(a,d)=b['p'][i:i+2]
    L=np.hypot(a-x0,d-z0)
    return ((x-x0)*(a-x0)+(z-z0)*(d-z0))/L,((z-z0)*(a-x0)-(x-x0)*(d-z0))/L

def band(l,r,s,t,d,e):
    return (u>=l)&(u<r)&(h>=s)&(h<t)&(v>=d)&(v<e)

# The global roof checker excludes green points as potential vegetation.
# Also report the full interior sample here. It includes both chimneys,
# the lights and the green sheet roof in 1776945963.308176.
u,v=frame(0)
elevated=q[sh.contains_xy(poly.buffer(-.4),x,z)&(h>3.89)]
mesh=np.asarray(render['roof'])
err=np.abs(roof_height(elevated,mesh)-elevated[:,1])
print('All interior returns above the eave:',len(err),'median m',np.median(err),'within 30 cm',np.mean(err<.30))
assert len(err)>2800 and np.isfinite(err).all() and np.median(err)<.073 and np.mean(err<.30)>.93
roof=band(2.6,7.2,4.5,6.6,-2.61,-.39)
assert np.max(abs(np.median(q[roof,3:],axis=0)-[119,140,114]))<6
for j,pane in enumerate(render['lights']):
    l,s,d=np.min(pane,axis=0)
    r,t,e=np.max(pane,axis=0)
    m=band(l-.06,r+.06,s-.23,t+.10,d-.07,e+.07)&(q[:,3:].min(axis=1)>145)&(np.ptp(q[:,3:],axis=1)<50)
    print('Bright skylight returns',j,m.sum())
    assert m.sum()>=8 and np.ptp(u[m])>.54 and np.ptp(v[m])>.83
for i,centre in enumerate([2.53,6.05]):
    m=band(centre-.42,centre+.42,6.8,9.5,-5.7,-4.8)
    above=m&(y>roof_height(q,mesh)+.45)
    cap=float(np.percentile(h[above],98))
    print('Stack',i,above.sum(),'returns, measured cap height m',cap)
    assert above.sum()>=46 and abs(cap-render['caps'][i])<.04

wall=band(4,5.6,1.8,3.1,-.7,.35)
for group in np.array(render['cuts'][0]).reshape(2,4,3):
    l,s,_=group.min(axis=0)
    r,t,_=group.max(axis=0)
    m=band(l+.05,r-.05,s,t,-.7,.35)
    assert m.sum()>=65 and np.median(v[m])<np.median(v[wall])-.18

dish=np.array(render['dish']).reshape(-1,3)
l,s,d=dish.min(axis=0)
r,t,e=dish.max(axis=0)
m=band(l-.05,r+.05,s-.06,t+.05,d-.13,e+.12)&(q[:,3:].min(axis=1)>204)
assert m.sum()>=19 and np.ptp(u[m])>.52 and np.ptp(h[m])>.45
u,v=frame(1)
l,s,_=np.min(render['cuts'][1],axis=0)
r,t,_=np.max(render['cuts'][1],axis=0)
m=band(l,r,s,t,-.72,-.3)&(q[:,3:].mean(axis=1)<89)
assert m.sum()>=10 and np.median(v[m])<-.34
if len(sys.argv)>1:
    with np.load(Path(sys.argv[1])/'e91fe53fecba2912f39d2ee3.npz',allow_pickle=False) as t:
        p=t['2729_0']
    assert hashlib.sha256(p.tobytes()).hexdigest()=='0183f58445dcbcd5800e4f5e47ebab96ae3d9bad97452216a229143c1b8c3b94'
    for l,r,s,t,colour in [(65,103,54,94,[240,197,172]),(171,184,45,56,[225,219,223])]:
        assert np.max(abs(np.median(p[s:t,l:r],axis=(0,1))-colour))<13
    print('2729_0 checked against the Colab projection.')
