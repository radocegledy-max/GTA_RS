"""Check roof details directly against registered SRF1 returns.

Run python3 -B scripts/measured_stacks63_check.py in the project root.
The three sites retain their original BU outlines. Only structures count
toward the vertical audit. The mast tips are checked independently.
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
import shapely as sh
sys.path.insert(0,str(Path.cwd()/'scripts'))
from west_sections55_check import counts
from bodona import returns


def cloud(row):
    ring=sh.Polygon(row['p'])
    x,y,z=np.vstack(list(returns(ring.bounds))).T
    return x,y-row['base'],z


def near_box(points, sides, tolerance=.18):
    """Points within tolerance of a box, including occluded back edges."""
    corners=sides[5]
    edge=corners[[1,3]]-corners[0]
    extent=np.linalg.norm(edge,axis=1)
    uv=(points-corners[0])@(edge/extent[:,None]).T
    return ((uv>=-tolerance)&(uv<=extent+tolerance)).all(axis=1)&(
        points[:,1]>=corners[0,1]-.12)&(points[:,1]<=sides[4,0,1]+.12)


def check_house(row):
    x,y,z=cloud(row)
    pts=np.column_stack([x,y,z])
    q=np.array(row['faces'])
    if row['id']==1698:
        # Keep the tall riser and two isolated low flues separate.
        for start,minY,n in [(0,7.3,30),(12,7.3,31),(24,7.3,23),(36,8.35,24)]:
            selected=near_box(pts,q[start:start+6])&(y>minY)
            assert selected.sum()>=n,(start,selected.sum())
            levels=np.unique(y[selected])
            assert np.diff(levels).max()<.26
            print('1698 riser',start,selected.sum(),levels[[0,-1]].round(2))
        # The high returns over the back of the narrow rear annex
        # are outside the three projected flues and remain unclassified.
        sel=(x<-1374)&(z>616)&(y>8.78)&sh.contains_xy(sh.Polygon(row['p']).buffer(-.6),x,z)
        print('1698 rear returns outside new geometry',sel.sum())
        assert sel.sum()>280
    else:
        for start,minY,n in [(0,8.55,17),(12,9.37,58),(30,9,38),(60,8.45,7)]:
            selected=near_box(pts,q[start:start+6])&(y>minY)
            assert selected.sum()>=n,(start,selected.sum())
            levels=np.unique(y[selected])
            assert np.diff(levels).max()<.26
            print('1156 upright',start,selected.sum(),levels[[0,-1]].round(2))
        for start in [18,24,36,48,54,66]:
            hits=near_box(pts,q[start:start+6]).sum()
            assert hits>=5,(start,hits)


def check_plant(row):
    x,y,z=cloud(row)
    a=np.deg2rad(-176.876)
    axes=np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])
    uv0=(np.asarray(row['p'])@axes).min(axis=0)
    u,v=(np.column_stack([x,z])@axes-uv0).T
    for axis,along,l,r,previous,current,n in [
            (v,u,19,45,21.42,21.53,250),(v,u,19,45,4.65,5.64,6300),
            (u,v,6,21,48.95,48.32,12000),(u,v,6,21,17.90,17.99,825)]:
        # Compare on the same broad strip, not a resampled corrected wall.
        sel=(along>l)&(along<r)&(y>15)&(y<22.5)&(abs(axis-current)<1.1)
        err=lambda t:np.median(abs(axis[sel]-t))
        print('2562 wall',current,sel.sum(),'median old/new',round(err(previous),3),round(err(current),3))
        assert sel.sum()>=n and err(current)<.105 and err(previous)>err(current)
    # A cylinder against the long wall, independent vertical slices. The
    # SRF1 voxel step here is 0.11 m. The low section is mostly occluded.
    outer=np.array(row['faces'][:48:3])[:,0,[0,2]]
    center=outer.mean(axis=0)
    radius=np.linalg.norm(outer-center,axis=1).mean()
    d=np.hypot(x-center[0],z-center[1])
    for low,high in [(15,19),(19,23),(23,27.5)]:
        sel=(d<.60)&(y>=low)&(y<high)
        err=np.median(abs(d[sel]-radius))
        print('2562 cylinder',low,sel.sum(),'radial median error',round(err,3))
        assert sel.sum()>=220 and err<.08
    assert (abs(y[d<.50]-row['structure'])<.09).sum()>6


if __name__=='__main__':
    out=subprocess.check_output(['node','scripts/measured_stacks63_test.mjs','--report'],text=True)
    for row in json.loads(out.splitlines()[-1]):
        (check_plant if row['id']==2562 else check_house)(row)
        x,z=sh.Polygon(row['p']).centroid.coords[0]
        print(row['id'],'structural (returns, high cells)',counts(
            dict(x=x,z=z,p=row['p'],baseY=row['base']),[row['roof'],row['structure']]))
