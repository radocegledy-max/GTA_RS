"""Cross-check ground, barrier and overhead spans against registered SRF1 returns.

The 2024 GKÚ Bratislava/NLC orthophoto confirms an uncovered yard at
1041, the planted island between rows of cars at 3263 and open paving
at 3979. No transient cars or trailers are treated as buildings.
"""
from pathlib import Path
import json
import subprocess
from scipy.spatial import cKDTree
from house_evidence72 import np, sh, sources, Dem, DATA, read

live = json.loads(subprocess.check_output(
    ['node', str(Path(__file__).with_name('open_sites102_test.mjs')), '--report'],
    text=True).splitlines()[-1])
traces=np.array(live['traces'])
models=live['report']
dem=Dem(read(DATA/'rimavska-sobota-dem.json'))
all_lines=traces.reshape(-1,3)
wide=dict(p=sh.MultiPoint(all_lines[:,[0,2]]).envelope.exterior.coords[:])
crops=sources(models+[wide])
for site,q in zip(models,crops[:-1],strict=True):
    i=site['id']
    x,y,z,r,g,b=q.T
    h=y-dem.height(x,z)
    a=np.deg2rad(site['angle'])
    u=(x-site['x'])*np.cos(a)+(z-site['z'])*np.sin(a)
    v=(z-site['z'])*np.cos(a)-(x-site['x'])*np.sin(a)
    poly=sh.Polygon(site['p']).buffer(-1.25,join_style='mitre')
    inside=sh.contains_xy(poly,x,z)
    ground=inside & (abs(h)<.55)
    elevated=inside & (h>2.2)
    cells=np.floor(q[ground][:,[0,2]]).astype(int)
    _,counts=np.unique(cells, axis=0, return_counts=True)
    assert (counts>=2).sum()>=poly.area*.95, i
    if i==1041:
        assert ground.sum()>1030 and elevated.sum()>42
        assert np.max(abs(v[elevated]-(2.23+.33*(u[elevated]+8.57)/13.41)))<.34
        wall=(u>-8.57)&(u<4.84)&(abs(v-(2.23+.33*(u+8.57)/13.41))<.30)&(h>.90)&(h<2.8)
        assert wall.sum()>480
    elif i==3263:
        assert ground.sum()>740 and not elevated.any()
        assert np.mean((g[ground]>r[ground])&(g[ground]>1.24*b[ground]))>.72
    elif i==3979:
        assert ground.sum()>3100 and elevated.sum()>49
        assert ((h>1.3)&inside&(h<3.6)).sum()==0
        offsets=np.minimum(abs(v-.717465*u+5.554671),abs(v-1.624641*u+11.506706))
        assert np.max(offsets[elevated])<.37
    print(f"#{i}: {ground.sum()}/{inside.sum()} near grade, {elevated.sum()} above 2.2 m")

q=crops[-1]
tree=cKDTree(q[:, :3])
for j,trace in enumerate(traces):
    samples=np.linspace(trace[:-1],trace[1:],21,endpoint=False).reshape(-1,3)
    distance=tree.query(samples)[0]
    fraction=float(np.mean(distance<.27))
    print(f'line {j+1}: {100*fraction:.1f}% within 27 cm')
    assert fraction > .68
