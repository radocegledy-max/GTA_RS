"""SRF1 audit of #1127. Pass the Colab cache directory to check the original banner field."""
from pathlib import Path
import sys, subprocess, hashlib, json
from house_evidence72 import np, sources, read, DATA, roof_height

render=json.loads(subprocess.check_output(['node',str(Path(__file__).with_name('barrel94_test.mjs')),'--report'],text=True).splitlines()[-1])
b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==1127)
row={'id':1127,'p':b['p'],'area':213.72,'baseY':render['base']}
q=sources([row])[0]
x,y,z,red,green,blue=q.T
(x0,z0),(a,d)=b['p'][:2]
L=np.hypot(a-x0,d-z0)
u=((x-x0)*(a-x0)+(z-z0)*(d-z0))/L
v=((z-z0)*(a-x0)-(x-x0)*(d-z0))/L
h=y-row['baseY']
# Compare all the high interior returns, including points above the crest.
m=(v<-1)&(v>-19)&(u>-1)&(u<11)&(h>1.5)
pred=roof_height(q[m],np.asarray(render['roof']))
errs=abs(pred-y[m])
assert (np.isfinite(errs)).all() and len(errs)>3500
assert np.percentile(errs,50)<.07 and np.mean(errs<.30)>.95
print('Arch',len(errs),'points, median cm',round(float(np.median(errs)*100),2))
# Wall depth varies over the BU edge. The mesh remains on the BU ring.
front=(u>0)&(u<L)&(v+.0307*u>-.61)&(v+.0307*u<-.25)&(h>.3)&(h<5.35)
rgb=q[:,3:]
metal=front&(blue>red+40)
plate=front&(rgb.min(axis=1)>110)&(np.ptp(rgb,axis=1)<30)&(h<4)
assert metal.sum()>1000 and plate.sum()>500
assert np.max(abs(np.median(rgb[metal],axis=0)-[23,81,113]))<10
assert np.max(abs(np.median(rgb[plate],axis=0)-[145,143,150]))<9
print('Blue sheet',metal.sum(),'light panel',plate.sum(),'wall setback relative to BU (m)',round(float(-np.median(v[metal])),2))
if len(sys.argv)>1:
    with np.load(Path(sys.argv[1])/'842ef860da9b57a6e2d06b3d.npz',allow_pickle=False) as t:
        p=t['1127_0']
    assert hashlib.sha256(p.tobytes()).hexdigest()=='b0abef1b9c4529332ce972af1ff430e74df220a33bb4da5244efd23b1897942d'
    l,r,t,b=map(round,render['bounds'])
    assert np.max(abs(np.median(p[t:b,l:r],axis=(0,1))-[145,143,150]))<15
    assert np.max(abs(np.median(p[15:50,25:45],axis=(0,1))-[23,81,113]))<15
    strip=p[41:54,24:193].mean(axis=2)
    freq=np.fft.rfftfreq(strip.shape[1])
    power=abs(np.fft.rfft(strip,axis=1)).mean(0)
    pitch=.05/freq[np.argmax(power*(freq>.15))]
    assert .10<pitch<.11
    print('1127_0 projection checked, photo-based rib pitch estimate',round(float(pitch),3),'m')
