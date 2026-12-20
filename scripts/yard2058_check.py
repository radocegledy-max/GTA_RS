"""SRF1 checks for the two recesses in XGRIDS 1776946095.226041 and 1776946280.110954."""
import json,subprocess
from pathlib import Path
from house_evidence72 import sources,np
model=json.loads(subprocess.check_output(['node',str(Path(__file__).with_name('yard2058_test.mjs')),'--report']))
p=np.array(model['p'])
q=sources([model])[0]
d=p[1]-p[0]
x,z=d/np.linalg.norm(d)
u,v=((q[:,[0,2]]-p[0])@np.array([[x,-z],[z,x]])).T
y=q[:,1]-model['base']
grey=q[:,3:].mean(axis=1)
surface=(u>.04)&(u<5.96)&(v>.15)&(v<.87)
lintel=surface&(y>2.65)&(y<3.7)
k,m=np.polyfit(u[lintel],v[lintel],1)
print('lintel',lintel.sum(),k,m)
assert lintel.sum()>125 and abs(np.quantile(y[lintel],.92)-3.66)<.08
for l,r,target in [(.41,2.55,.10),(2.77,3.19,0),(3.63,5.83,.12)]:
    sel=surface&(u>l)&(u<r)&(y>.6)&(y<2.38)
    depth=np.median(k*u[sel]+m-v[sel])
    lum=np.median(grey[sel])
    print(l,sel.sum(),depth,lum)
    assert sel.sum()>10
    if target:
        assert abs(depth-target)<.02
    else:
        # The narrow pier only intersects two 22 cm sample columns.
        # The projected wall has to lie between them, within half a cell.
        residual=k*u[sel]+m-v[sel]
        assert residual.min()<0<residual.max() and np.max(abs(residual))<.11
    assert (lum<82) if target else (lum>105)
