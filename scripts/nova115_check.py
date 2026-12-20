"""Verify the end of Nová 1 against camera 1776946172.477950 and SRF1."""
import json,subprocess
from pathlib import Path
from house_evidence72 import np,sources

row=json.loads(subprocess.check_output(['node',str(Path(__file__).with_name('nova115_test.mjs')),'--report']))
q=sources([row])[0]
p=np.array(row['p'])
d=p[3]-p[2]
dx,dz=d/np.linalg.norm(d)
u,v=((q[:,[0,2]]-p[2])@np.array([[dx,-dz],[dz,dx]])).T
y=q[:,1]-row['base']
# Plane used in the rectified 616 by 564 view, 63 pixels/metre.
depth=.191575926-.004169812*u-v
for bay,(left,top,right,bottom) in zip(row['bays'],[(219,333,305,427),(223,155,304,245)]):
    l,r,b,t=[bay[k]for k in ('l','r','b','t')]
    assert abs((right-left)/63-(r-l))<.10 and abs((bottom-top)/63-(t-b))<.11
    # Position is taken from the wall sections, not a direct paste of
    # an oblique photo. The left edge is displaced in the image plane.
    assert abs((left+right)/126-(l+r)/2)<.38
    # The eave near the window axis lies at row 58 in the image.
    # Register it to the measured eave before comparing elevations.
    assert abs(8.31+(58-(top+bottom)/2)/63-(b+t)/2)<.15
    face=(y>b)&(y<t)&(abs(depth)<.45)
    glass=face&(u>l)&(u<r)
    sides=face&(((u>.9)&(u<2.4))|((u>7.4)&(u<8.9)))
    print('returns',glass.sum(),sides.sum(),'depths',round(np.median(depth[glass]),3),round(np.median(depth[sides]),3))
    assert glass.sum()>=60 and sides.sum()>=140
    assert np.mean(depth[glass]>.125)>.18 and np.mean(depth[sides]>.125)<.08
    assert np.median(depth[glass])-np.median(depth[sides])>.05
