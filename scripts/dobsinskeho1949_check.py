"""Measure P. Dobšinského, súp. č. 1949, from registered public SRF1 tiles.
Run python3 -B scripts/dobsinskeho1949_check.py at the root of GTA_RS.
No photo is available for the long side. Edge 11 has a clipped frame.
"""
import sys
from pathlib import Path
import numpy as np
from house_evidence72 import sources,read,DATA


def check():
    b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2362)
    x,h,z,r,g,blue=sources([b])[0].T
    h-=b['yg']+.14
    plan=np.asarray(b['p'])

    def section(i):
        a,c=plan[i+1 if i<15 else 0]-plan[i]
        L=np.hypot(a,c)
        u,v=((np.c_[x,z]-plan[i])@np.array([[a,-c],[c,a]])/L).T
        ground=h[(u>0)&(u<L)&(v>1.5)&(v<2.75)]
        return u,v,L,np.percentile(ground,8)

    # Recess depths against the neighbouring piers. The upper and lower
    # extremes use the pavement as datum, never the offset of drive 24.
    u,v,L,ground=section(13)
    assert abs(ground-1.25)<.06
    rim=h[(abs(v)<.5)&(u>2)&(u<15)&(h>0)]
    assert len(rim)>1500 and abs(np.max(rim)-ground-6.24)<.07
    print('2362_13 upper parapet',round(np.max(rim)-ground,2))
    offsets=[]
    for axis in [2.55,4.12,5.65,7.19,8.76,10.29,11.85,13.41]:
        sel=(abs(v)<.6)&(h>3.1)&(h<5.4)
        window=sel&(abs(u-axis)<.36)
        pier=sel&(abs(abs(u-axis)-.76)<.18)
        assert window.sum()>=35 and pier.sum()>=75
        depth=np.median(v[pier])-np.median(v[window])
        assert .215<depth<.47
        offsets.append(depth)
    print('2362_13 street datum',round(ground,2),'recesses (cm)',np.rint(np.array(offsets)*100).astype(int))
    u,v,L,ground=section(11)
    assert abs(ground-1.89)<.07
    near=(u>2.8)&(u<L)&(abs(v)<.55)
    dark=near&(abs(h-4.76)<.24)
    assert dark.sum()>40 and np.median(g[dark])<60
    for level in [3.6,6.19]:
        light=near&(abs(h-level)<.24)
        assert light.sum()>35 and np.median(g[light])>100
    print('2362_11 street datum',round(ground,2),'dark band samples',dark.sum())
    u,v,L,ground=section(15)
    assert abs(ground-1.57)<.07
    near=(u>1)&(u<L-.36)&(abs(v)<.55)&(h>2.5)&(h<5.9)
    assert near.sum()>240 and np.median(r[near]-g[near])>20
    assert np.median(abs(v[near]))<.10
    print('2362_15 street datum',round(ground,2),'maroon wall samples',near.sum())


def check_roof(root):
    # Independently projected runs are optional. Compare the upper
    # strip on edge 0 with the adjacent parapet on edge 15 in each pass.
    b=next(b for b in read(DATA/'rs-buildings-3d.json') if b['i']==2362)
    p=np.asarray(b['p'])
    for run,expected in [(41,6.21),(42,6.37),(48,6.69)]:
        with np.load(root/str(run)/'t_-6_5.npz',allow_pickle=False) as unit:
            x,y,z=unit['p'].T
        h=y-b['yg']-.14
        peaks=[]
        for i in [0,15]:
            a,c=p[(i+1)%16]-p[i]
            u,v=((np.c_[x,z]-p[i])@np.array([[a,-c],[c,a]])/np.hypot(a,c)).T
            near=((u>.6)&(u<4.8)&(v>-.4)&(v<.12) if i==0 else
                  (u>4)&(u<4.96)&(abs(v)<.35))
            assert near.sum()>=200
            peaks.append(np.percentile(h[near],99))
        assert abs(peaks[1]-expected)<.025 and abs(peaks[0]-peaks[1]-1.76)<.025
        print('2362 drive',run,'upper strip and adjacent wall',np.round(peaks,2))


if __name__=='__main__':
    check()
    if len(sys.argv)>1:
        check_roof(Path(sys.argv[1]))
