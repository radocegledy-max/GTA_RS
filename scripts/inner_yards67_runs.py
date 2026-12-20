"""Measure registered raw passes without changing points, roof data or audit flags.
Usage python3 scripts/inner_yards67_runs.py /path/to/units
"""
import json
from pathlib import Path
import sys
import numpy as np


source = Path(sys.argv[1])
root = Path(__file__).resolve().parents[1]
data = root/'public/data'
models = {b['i']: b for b in json.loads((data/'rs-buildings-3d.json').read_text())}
bias = np.asarray(json.loads((data/'rs-wall-alignment.json').read_text())['registration']['bias'])


def frame(id_, run, edge):
    model = models[id_]
    p = np.asarray(model['p'])
    low = np.floor((p.min(axis=0)-10+bias)/80).astype(int)
    high = np.floor((p.max(axis=0)+10+bias)/80).astype(int)
    points = []
    for i in range(low[0],high[0]+1):
        for j in range(low[1],high[1]+1):
            path = source/str(run)/f't_{i}_{j}.npz'
            if path.exists():
                with np.load(path,allow_pickle=False) as t:
                    points.append(np.c_[t['p'],t['rgb']].astype(float))
    x,h,z,r,g,b = np.concatenate(points).T
    h -= model['yg']+.14
    axis = p[(edge+1)%len(p)]-p[edge]
    a,c = axis/np.linalg.norm(axis)
    u,v = ((np.c_[x,z]-p[edge])@np.array([[a,c],[c,-a]])).T
    return u,v,h,r,g,b


samples = []
for run in (20,44):
    u,v,h,r,g,b = frame(3174,run,0)
    # Only the red surface inside the outline, excluding the plaster
    # and canopy. The colour and position mask does not fit on residual.
    k = (u>0)&(u<4.4)&(v>.5)&(v<7.7)&(r>g*1.14)&(r>b*.95)&(r>65)&(h>3.32)&(h<6.68)
    U,V,H = u[k],v[k],h[k]
    plane = np.median(H-.464*U)
    if run==20:
        apron = (u>-9)&(u<-1)&(v>0)&(v<6)&(h<2)
        assert apron.sum()>250 and .58<np.percentile(h[apron],25)<.62 and .69<np.median(h[apron])<.72
        reference = plane
    else:
        # The second run has no ground near the wall. Check its slope
        # independently and use the roof intercept only for translation.
        assert .86<plane-reference<.95
    medians = []
    for j in range(10):
        cut = (U>=j*.44)&(U<(j+1)*.44)
        if cut.sum()>=8:
            medians.append([np.median(U[cut]),np.median(H[cut])])
    slope = np.polyfit(*np.array(medians).T,1)[0]
    assert .41<slope<.51
    Y = H-(.78 if run==20 else 1.68)
    new = np.abs(Y-(2.72+.464*U))
    # Previous section 60 was clipped at 3.80 m then continued on this plane.
    old = np.abs(Y-np.maximum(3.8,3.506409+.470093*U-.004141*V))
    print(3174,run,len(U),'slope',slope,'P90 m',np.percentile(new,90))
    assert len(U)>270 and np.percentile(new,90)<.16
    samples.extend(zip(U,V,old,new))
u,v,old,new = np.array(samples).T
index = np.unique(np.floor(np.c_[u,v]/.4),axis=0,return_inverse=True)[1]
cells = np.array([[np.median(old[index==k]),np.median(new[index==k])] for k in np.unique(index)])
counts = [len(old),int(sum(old<.2)),int(sum(new<.2)),len(cells),*np.sum(cells<.2,axis=0)]
print('counts',counts,'cell medians',np.median(cells,axis=0))
record = json.loads((root/'src/data/house-sections60.json').read_text())['3174']
assert counts == [record[key] for key in ('raw','rawBefore','rawAfter','cells','prior','within')]
assert abs(np.median(cells[:,0])-record["before"])<.001
assert abs(np.median(cells[:,1])-record['after'])<.001

for edge in (0,1,3,5):
    u,v,h,r,g,b = frame(5434,30,edge)
    L = [8,6.8,1.2,5.4,6.81,12.1][edge]
    apron = (u>.3)&(u<L-.3)&(v<-1)&(v>-2.25)&(h<-1)&(h>-2)
    expected = -1.46 if edge==3 else -1.30
    assert apron.sum()>50 and abs(np.median(h[apron])-expected)<.025
    # Compare local heights with the game terrain at -14 cm from datum.
    y = h+1.16
    recess = edge in (1,3)
    wall = (u>.45)&(u<L-.42)&(v>-.24)&(v<.78)&(y>.45)&(y<2.58)
    assert wall.sum()>170
    depth = np.median(v[wall])
    assert abs(depth-{0:0,1:.45,3:.51,5:0}[edge])<.075
    head = (u>.85)&(u<L-.85)&(v>-.24)&(v<.78)&(y>2.42)&(y<3.75)
    top = np.percentile(y[head],95)
    print(5434,edge,'wall samples',wall.sum(),'inset m',depth,'eave m',top)
    assert abs(top-{0:3.47,1:2.74,3:2.90,5:3.47}[edge])<.10
    windows = {0:[(1.74,2.95),(4.74,6.03)],1:[(.99,2.11)]}.get(edge,[])
    for l,t in windows:
        panel = wall&(u>l)&(u<t)
        dark = panel&(y>1.26)&(y<1.88)
        plaster = panel&(y>1.99)&(y<2.5)
        assert dark.sum()>7 and np.median(r[plaster])-np.median(r[dark])>33
    if edge==1:
        door = wall&(u>3.2)&(u<4.5)&(y<1.8)
        assert door.sum()>37 and np.median(r[door])<65
