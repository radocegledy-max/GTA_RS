"""Reproject Sedliacka 1177/44 onto SRF1. Optional argument: Colab photo directory.

The roof is fitted to two main planes and eight transverse saddle roofs.
Ortofotomozaika SR (GKÚ Bratislava, NLC) shows the same sequence of eight.
The street picture ends at 4.60 m. Side walls and dormer fronts lack images.
This test does not certify unseen views or change the city audit thresholds.
"""
import json, sys, hashlib, subprocess
from pathlib import Path
from house_evidence72 import np, sources, read, DATA, roof_height, sh

render=json.loads(subprocess.check_output(['node',str(Path(__file__).with_name('sedliacka97_test.mjs')),'--report'],text=True).splitlines()[-1])
b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==1038)
q=sources([b])[0]
x,y,z,red,green,blue=q.T
h=y-render['base']
(x0,z0),(a,d)=b['p'][2:4]
L=np.hypot(a-x0,d-z0)
u=((x-x0)*(a-x0)+(z-z0)*(d-z0))/L
v=((z-z0)*(a-x0)-(x-x0)*(d-z0))/L

core=sh.Polygon(b['p']).buffer(-.4)
pts=q[sh.contains_xy(core,x,z)&(h>4.05)]
err=np.abs(roof_height(pts,np.asarray(render['roof']))-pts[:,1])
print('All interior returns above the eave:',len(pts),'median m',np.median(err),'within 30 cm',np.mean(err<.30))
assert len(pts)>2300 and np.isfinite(err).all() and np.median(err)<.11 and np.mean(err<.30)>.93
for _,height,station in render['peaks']:
    # The original returns have a vertical sampling interval of 22 cm.
    m=(abs(v-station)<.25)&(u>-.68)&(u<1.6)&(h>5.8)&(h<6.85)
    peak=np.percentile(h[m],65)
    assert m.sum()>=6 and abs(peak-height)<.24
    print('Dormer at',round(-station,2),'m',m.sum(),'returns, measured height',round(peak,2))
stack=(v < -3.25)&(v > -4.67)&(h>7.47)&(h<10)&(u>1)&(u<2.8)
assert stack.sum()>=18 and abs(np.percentile(h[stack],98)-render['stack'])<.04
wall=(h>2.05)&(h<2.65)&(u>.82)&(u<4.2)&(v>.15)&(v<.8)
for pane in render['glass']:
    l,s,d=np.min(pane,axis=0)
    r,t,e=np.max(pane,axis=0)
    m=(u>l)&(u<r)&(h>s)&(h<t)&(v>-.3)&(v<.6)
    depth=np.median(v[m])-np.median(v[wall])
    print('Window at',round(s,2),'m',m.sum(),'returns, depth',round(depth,2))
    assert m.sum()>=45 and abs(depth-d)<.07
green_band=(u>.04)&(u<4.6)&(h>3.18)&(h<4.32)&(v>.35)&(v<.68)
assert np.max(abs(np.median(q[green_band,3:],axis=0)-[62,123,127]))<12
if len(sys.argv)>1:
    with np.load(Path(sys.argv[1])/'87c97da706a6c450f55a4853.npz',allow_pickle=False) as t:
        p=t['1038_2']
    assert hashlib.sha256(p.tobytes()).hexdigest()=='a2c353d601f40301557ce4660c36f328f7174a66298cfb8debc1f4659478c675'
    for l,r,s,t,colour in [(5,25,11,30,[62,123,127]),(10,95,40,52,[182,178,187]),(27,64,10,26,[27,110,85])]:
        assert np.max(abs(np.median(p[s:t,l:r],axis=(0,1))-colour))<5
    print('1038_2 checked against the Colab projection.')
