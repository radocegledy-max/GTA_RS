"""Reproject the openings at Novosadská 3705/44. Optional argument: Colab photo directory."""
from pathlib import Path
import sys, subprocess, hashlib, json
from house_evidence72 import np, sources, read, DATA

render=json.loads(subprocess.check_output(['node',str(Path(__file__).with_name('novosadska95_test.mjs')),'--report'],text=True).splitlines()[-1])
b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==1420)
row={'id':1420,'p':b['p'],'area':150.69,'baseY':render['base']}
q=sources([row])[0]
x,y,z,red,green,blue=q.T
(x0,z0),(a,d)=b['p'][:2]
L=np.hypot(a-x0,d-z0)
u=((x-x0)*(a-x0)+(z-z0)*(d-z0))/L
v=((z-z0)*(a-x0)-(x-x0)*(d-z0))/L
h=y-row['baseY']
def band(l,r,s,t,d,e):
    return (u>=l)&(u<r)&(h>=s)&(h<t)&(v>=d)&(v<e)
# The BU edge is slightly behind the plaster. Compare depths relative
# to light wall returns on solid portions adjacent to the openings.
wall=band(.3,12,1.04,3.25,-.25,.4)&(red>226)&(green>203)&(blue>190)
ref=np.median(v[wall])
assert wall.sum()>170 and .04<ref<.19
left=band(1.7,3.8,1.49,2.77,-.7,.1)
right=band(7.01,7.53,1.53,2.78,-.7,.1)
door=band(4.84,5.91,.73,2.5,-.4,.15)
assert all(m.sum()>=25 and np.median(v[m])<ref-.15 for m in (left,right,door))
measure=[
    ('gate',band(8.2,10.8,.68,2.54,-.58,.08),130),
    ('loggia',band(2.67,5.64,4.27,5.17,-2,-.63),90),
    ('hood',band(7.75,11.3,2.48,2.82,.31,1.1),60)
]
for (name,m,n),depth in zip(measure,render['depths'],strict=True):
    # The hood projects from the wall. Test its outer edge.
    observed=np.percentile(v[m],90 if name=='hood' else 50)-ref
    print(name,m.sum(),'points, relative depth (m)',round(float(observed),3),'mesh',round(depth,3))
    assert m.sum()>=n and abs(observed-depth)<.10
# Coloured returns from the sunlit part of the garage leaf.
paint=band(8.2,10.8,.7,1.72,-.58,.08)
assert np.max(abs(np.median(q[paint,3:],axis=0)-[198,127,104]))<17
if len(sys.argv)>1:
    with np.load(Path(sys.argv[1])/'dd2cedaebb5be6f19b350185.npz',allow_pickle=False) as t:
        p=t['1420_0']
    assert hashlib.sha256(p.tobytes()).hexdigest()=='d2036190533c825ab5092cf94965b067d30367f387adb11bacb93b46376c6c35'
    for l,r,s,t,colour in [(4,26,16,25,[241,224,212]),(164,215,39,61,[198,127,104]),(231,239,36,46,[194,195,208])]:
        assert np.max(abs(np.median(p[s:t,l:r],axis=(0,1))-colour))<12
    print('1420_0 verified, plaster, garage and cabinet colour samples match.')
