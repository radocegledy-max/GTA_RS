"""Reproject the two observed elevations of Sobôtka 4846 into each SRF1 trace.

Edge 1 starts at the southern end of the long wall, edge 2 at its northern
corner. Translations are estimated independently at the lower and upper
corner returns. The long wall of the upper trace also drifts down ~2 cm/m.
Do not merge the passes as vertical levels. Camera views of this site are
not present in the atlas. The check cannot establish ground-level access.
"""
from pathlib import Path
import subprocess, json
from house_evidence72 import np, sources

script=Path(__file__).with_name('sobotka4846_test.mjs')
model=json.loads(subprocess.check_output(['node',str(script),'--report'],text=True).splitlines()[-1])
q=sources([model])[0]
x,y,z=q[:,:3].T
light=q[:,3:].mean(1)
def projection(j,upper):
    (x1,z1),(x2,z2)=model['p'][j:j+2]
    dx,dz=x2-x1,z2-z1
    L=np.hypot(dx,dz)
    u=((x-x1)*dx+(z-z1)*dz)/L
    v=((z-z1)*dx-(x-x1)*dz)/L
    h=y-model['base']
    if j==1:
        if upper:return u+3.43,v-1.31,h-7.08+.02*(u+3.43)
        return u+1.40,v+1.58,h-1.30
    if upper:return u+1.31,v+3.43,h-6.48
    return u-1.58,v+1.40,h-1.30

def region(l,r,s,t):
    return (u>=l)&(u<r)&(h>=s)&(h<t)&(v>-.7)&(v<.35)

for upper in (False,True):
    u,v,h=projection(1,upper)
    print('Upper trace' if upper else 'Lower trace')
    for cut in model['cuts']['1']:
        l,s,_=np.min(cut,axis=0)
        r,t,_=np.max(cut,axis=0)
        sample=region(l,r,s,t)
        wall=region(l,r,s-.65,s-.16)
        depth=np.median(v[wall])-np.median(v[sample])
        contrast=np.median(light[wall])-np.median(light[sample])
        print('Window',round(l,2),'returns',sample.sum(),'depth',round(depth,2),'contrast',round(contrast,1))
        assert sample.sum()>=32 and wall.sum()>=13 and depth>.12 and contrast>25
    blank=region(16.6,18.1,3.91,4.78)
    under=region(16.6,18.1,3.26,3.75)
    assert blank.sum()>=28 and abs(np.median(v[blank])-np.median(v[under]))<.09
    assert np.median(light[blank])>144

    u,v,h=projection(2,upper)
    gate,window=model['cuts']['2']
    l,s,_=np.min(gate,axis=0)
    r,t,_=np.max(gate,axis=0)
    for post in model['posts']:
        k=region(post-.19,post+.19,1.35,t-.26)
        print('Post',round(post,2),'returns',k.sum(),'span m',round(np.ptp(h[k]),2))
        assert k.sum()>=10 and np.ptp(h[k])>2.1
    lintel=region(l,r,t+.18,t+.59)
    a,b=model['posts']
    gap=region(a+.21,b-.21,1.35,t-.26)
    assert lintel.sum()>24 and gap.sum()<=3
    l,s,_=np.min(window,axis=0)
    r,t,_=np.max(window,axis=0)
    inside=region(l+.2,r-.2,s+.13,t-.15)
    below=region(l+.2,r-.2,s-1.16,s-.35)
    above=region(l+.2,r-.2,t+.18,t+.87)
    print('High opening, inside / below / above',inside.sum(),below.sum(),above.sum())
    assert inside.sum()<=2 and below.sum()>=16 and above.sum()>10
