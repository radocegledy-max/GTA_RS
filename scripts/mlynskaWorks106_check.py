"""Cross-check Mlynská 4 independently of the procedural roof.

Sections from the original point cloud are measured relative to the same
base as the three rectified images. Ignore the tree at the far end of 5.
"""
from pathlib import Path
import json
from house_evidence72 import np, sources

data = Path(__file__).resolve().parents[1]
read = lambda name: json.loads((data / name).read_bytes())
model = next(r for r in read('public/data/rs-buildings-3d.json') if r['i']==2024)
p = np.asarray(model['p'])
cloud, = sources([model])
specs = read('src/data/wall-reviews.json')
h = cloud[:,1] - model['yg'] - .14
for i,left,right,expected in [(1,.7,3.8,4.52),(1,7.3,18.3,10.87),(4,.9,21,4.52),
                              (5,.5,5.6,4.52),(5,7.3,21.9,10.87)]:
    frame = specs[f'2024_{i}']['image']
    v = p[(i+1)%len(p)]-p[i]
    x,z = v/np.linalg.norm(v)
    u,d = ((cloud[:,[0,2]]-p[i]) @ np.array([[x,-z],[z,x]])).T
    # Isolated cables and shadows are poor height indicators. Use the
    # upper envelope on each metre of facade, then its median.
    tops=[]
    for a in np.arange(left,right-.5,1):
        m=(u>a)&(u<a+1)&(abs(d)<.48)&(h>.3)&(h<11.85)
        if m.sum()>=45:
            tops.append(np.quantile(h[m],.99))
    print(i,frame,len(tops),round(np.median(tops),3),expected,flush=True)
    assert len(tops)>=.70*(right-left)
    assert abs(np.median(tops)-expected)<.36
