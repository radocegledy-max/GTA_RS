"""Reproject the two roof sections and seven west openings of Sobôtka 4450.

Optional HRES GKÚ/NLC JPG, 640×640. Ortofoto_hres/MapServer/export with
EPSG:3857 square around x=-2444..-2380, z=-1334..-1270 in local metres.
Do not infer panel use, pole function, or the east wall from the aerial view.
"""
from pathlib import Path
import subprocess, json, sys

script=Path(__file__).with_name('sobotka4450_test.mjs')
model=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
from house_evidence72 import np, sources
q=sources([model])[0]
x,y,z=q[:,:3].T
h=y-model['base']
(x0,z0),(x1,z1)=model['p'][3],model['p'][0]
dx,dz=x1-x0,z1-z0
L=model['L']
u=((x-x0)*dx+(z-z0)*dz)/L
v=((z-z0)*dx-(x-x0)*dz)/L

# Edge 3 is measured along the west side from the front office gable.
# Corners in the scan are at u=1.26 and 38.22. Interpolate the slow
# lateral drift independently for the eave and ridge of this trace.
def station(x):
    return 1.26+x/L*(38.22-1.26)
step=station(model['cut'])
returns=(u>9)&(u<10)&(v<-9.3)&(v>-13.4)&(h>5.3)&(h<8.4)
print('Step at',round(step,2),'m, gable returns',returns.sum(),'median',round(np.median(u[returns]),3))
assert returns.sum()>160 and abs(step-np.median(u[returns]))<.18
eave=-3+.022*u
ridge=-8.82+.016*u
m=(v-eave)/(ridge-eave)
for key,lo,hi in [('tiles',1.8,8.85),('sheets',10,37.5)]:
    k=(u>=lo)&(u<hi)&(h>3.32)&(v<-3.42)&(v>-8.15)
    ys=np.array(model[key])[:,:,1]
    error=np.abs(h-ys.min()-m*np.ptp(ys))[k]
    prev=np.abs(h-5.1-3.3*m)[k]
    print(key,len(error),'points, median before/after, P90',np.round([np.median(prev),np.median(error),np.quantile(error,.9)],3))
    assert len(error)>850 and np.median(error)<.10 and np.quantile(error,.9)<.19
    if key=='sheets': assert np.median(prev)>1.9

for cut in model['holes']:
    l,b,_=np.min(cut,axis=0)
    r,t,_=np.max(cut,axis=0)
    l,r=station(l),station(r)
    k=(u>=l)&(u<r)&(v>-3.5)&(v<-1.6)
    window=k&(h>b)&(h<t)
    control=k&((h>2.65)&(h<3.41) if l<9 else (h>.85)&(h<1.38))
    depth=np.median(v[control])-np.median(v[window])
    contrast=np.median(q[control,3:])-np.median(q[window&(h>t-.59),3:])
    print('Opening',round(l,2),'m',window.sum(),'returns, recess and contrast',round(depth,3),round(contrast,1))
    assert window.sum()>=19 and control.sum()>=10 and depth>.08 and contrast>15
for cap in model['rods']:
    pos,tip,_=np.mean(cap,axis=0)
    k=(np.abs(u-station(pos))<.22)&(np.abs(v-ridge)<.47)&(h>tip-.92)
    print('Upright',round(station(pos),2),'returns',k.sum(),'tip',round(max(h[k]),2))
    assert k.sum()>=5 and np.ptp(h[k])>.6 and abs(max(h[k])-tip)<.1

if len(sys.argv)>1:
    from PIL import Image
    image=np.asarray(Image.open(sys.argv[1]))
    assert image.shape==(640,640,3)
    # Front roof corners identified independently in the ortho.
    A,B,C,D=np.array([[129.,171.],[237.,110.],[278.,186.],[164.,246.]])
    def sample(x,t):
        col,row=np.rint((1-t)*((1-x)*A+x*B)+t*((1-x)*D+x*C)).astype(int)
        return image[row,col,:]
    sides=np.array([[302,504],[416,441]])
    for p,q,end in [(A,D,sides[0]),(B,C,sides[1])]:
        a=np.linalg.norm(q-p)
        fraction=a/(a+np.linalg.norm(end-q))
        assert abs(fraction-model['cut']/L)<.02
    for patch in model['patches']:
        def paint(delta):
            vals=[]
            for j in np.linspace(.08,.92,9):
                for i in np.linspace(.08,.92,9):
                    u,y,v=np.array([(1-j)*(1-i),(1-j)*i,j*i,j*(1-i)])@np.array(patch)
                    vals.append(sample(-v/13.33+delta,u/model['cut']))
            return np.median(vals,axis=0)
        left,panel=paint(-.13),paint(0)
        print('Roof and rectangular field',left,panel)
        assert panel[2]-panel[0]>5 and left[0]-panel[0]>10
