"""Cross-check XGRIDS side views against independent registered wall samples."""
import json,subprocess
from pathlib import Path
from house_evidence72 import np,sources,sh

script=Path(__file__).with_name('returns116_test.mjs')
rows=json.loads(subprocess.check_output(['node',str(script),'--report']))
# (slope, offset, eye u, eye d, foreground building, occluded part of image)
# Regression against a window belonging to #2738 being copied onto #2735
# and a cellar light on #2658 being hidden from this particular panorama.
occlusion={2735:(.004,-.057,-10.6645,14.7917,2738,9.8),
           2658:(.007,-.193,-8.1502,10.8594,2659,8.19),
           2638:(-.007,-.116,20.7974,13.2426,2643,1.96)}
near={b['i']:b['p']for b in json.loads((script.parents[1]/'public/data/rs-buildings-3d.json').read_text())
      if b['i']in (2738,2659,2643)}
for r,q in zip(rows,sources(rows)):
    p=np.asarray(r['p'])
    i=r['e']
    d=p[(i+1)%len(p)]-p[i]
    length=np.linalg.norm(d)
    x,z=d/length
    A=np.array([[x,-z],[z,x]])
    u,v=((q[:,[0,2]]-p[i])@A).T
    y=q[:,1]-r['base']
    if r['id']in occlusion:
        angle,bias,eye,distance,other,s=occlusion[r['id']]
        origin=p[i]+A@np.array([eye,bias+distance])
        target=p[i]+A@np.array([s,bias+angle*s])
        clipped=sh.LineString([origin,target]).intersection(sh.Polygon(near[other]))
        assert not clipped.is_empty and clipped.distance(sh.Point(target))>6
    support=(abs(v)<.6)&(y>.6)&(y<r['h']-.26)&(u>.15)&(u<length-.15)
    slope,offset=np.polyfit(u[support],v[support],1)
    for _ in range(3):
        inside=support&(abs(v-(slope*u+offset))<.17)
        slope,offset=np.polyfit(u[inside],v[inside],1)
    depth=slope*u+offset-v
    assert inside.sum()>800 and abs(slope)<.04 and abs(offset)<.3,r['key']
    for bay in r['bays']:
        left,right,sill,head=[bay[k]for k in ('l','r','b','t')]
        window=(u>left)&(u<right)&(y>max(sill,.3))&(y<head)&(abs(depth)<.65)
        print(r['key'],bay['kind'],'returns',window.sum(),'recessed',int((window&(depth>.14)).sum()))
        if r['id']==2638:
            # Only the lintel is visible above the yard fence.
            assert (window&(y>.80)&(q[:,3]<70)).sum()>=3
        elif r['id']==2668:
            # The aperture is visible in the photograph. Only the dark
            # top edge survives at the resolution of the wall section.
            assert (window&(y>3.0)&(q[:,3]<100)).sum()>=2
        else:
            assert (window&(depth>.14)).sum()>=3
        if bay['kind']=='gate':
            assert window.sum()>=300 and np.median(q[window,3])<100
    if r['id']in (2735,2638,2668,2747):
        a=(u>.4)&(u<min(6.26,length-.4))&(y>1.55)&(y<2.53)&(abs(depth)<.6)
        assert a.sum()>=180 and np.percentile(abs(depth[a]),90)<.14,r['key']
