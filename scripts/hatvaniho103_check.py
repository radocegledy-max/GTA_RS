"""Reproject the live #4572 street slope and both levels against SRF1.

The atlas image 4572_3 covers just the lower shop and arch. The 2024
GKÚ/NLC orthophoto shows the roof outline and five small skylights.
There are no usable returns on the far wing: this test is deliberately
limited to the street and does not certify the back of the house.
"""
from pathlib import Path
import json
import subprocess
from house_evidence72 import np, sh, sources, roof_height

live = json.loads(subprocess.check_output(
    ['node', str(Path(__file__).with_name('hatvaniho103_test.mjs')), '--report'],
    text=True).splitlines()[-1])
q,=sources([live])
p=np.asarray(live['p'])
d=p[4]-p[3]
d/=np.linalg.norm(d)
u,v=((q[:,[0,2]]-p[3])@np.column_stack([d,[-d[1],d[0]]])).T
y=q[:,1]-live['baseY']
# The independently measured cornice, not the top of the atlas image,
# sets the lower height bound. Include all roof colours and the glazing.
stroke=(u>.4)&(u<10.)&(v<0.)&(v>-3.90)&(y>10.55)&(y<15.)
sample=q[stroke]
surface=roof_height(sample, live['roof'])
error=abs(surface-sample[:,1])
assert len(error)>135 and np.isfinite(error).all()
assert np.median(error)<.06 and np.quantile(error,.90)<.14
print(f'{len(sample)} roof samples, median {np.median(error)*100:.2f} cm, P90 {np.percentile(error,90)*100:.2f} cm')
# Hold out entire 1.8 m street strips from the plane estimate.
D=np.c_[u[stroke],v[stroke],np.ones(len(error))]
fit=sample[:,3]>sample[:,5]+8
fold=(u[stroke]//1.8).astype(int)%5
withheld=error.copy()
for j in range(5):
    train=(fold!=j)&fit
    params=np.linalg.lstsq(D[train],sample[train,1],rcond=None)[0]
    test=fold==j
    withheld[test]=abs((D[test]@params)-sample[test,1])
print(f'5-block withheld median {np.median(withheld)*100:.2f} cm')
assert np.median(withheld)<.07
for b in live['bays']:
    if not b['floor']:
        continue
    window=(y>b['b'])&(y<b['t'])&(abs(v)<.77)
    x=abs(u-(b['l']+b['r'])/2)
    inner=window&(x<.55)
    border=window&(x>.58)&(x<.86)
    depth=np.median(v[border])-np.median(v[inner])
    print(f"{b['l']:.2f} m: {inner.sum()} returns, relative depth {depth*100:.1f} cm")
    assert inner.sum()>=38 and border.sum()>=10 and depth>.10
