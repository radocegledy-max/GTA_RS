"""Recheck the duplicate returns used in the L. Svobodu hall review.

Do not remove the unmatched returns. These profiles only qualify the
disagreement between heights from SRF1 and the three orthophoto cycles.
"""
import numpy as np
from scipy.spatial import cKDTree
from house_evidence72 import sources


def review():
    p = np.array([[-1681.1,-393.8],[-1718.9,-423.5]])
    a,b = (p[1]-p[0])/np.linalg.norm(p[1]-p[0])
    basis = np.array([[a,b],[b,-a]])
    region = np.array([[-22,-16],[56,-16],[56,30],[-22,30]])
    x,y,z,*_ = sources([dict(p=(region@basis+p[0]).tolist())])[0].T
    u,v = ((np.stack([x,z],axis=1)-p[0])@basis).T
    cloud = np.column_stack([u,v,y])
    tree = cKDTree(cloud)
    for name,l,r,s,t,lo,hi in [
        ('3975 east end', -16.5,-15.65,-1,6,0,4.6),
        ('3991 gable', -.34,.9,.2,6,3.8,6.35),
        ('3991 stack', 10,13,1,3,5.8,7.5),
        ('3940 inner wall',29,30,-11,-5,-.4,5.7),
    ]:
        wall = cloud[(u>l)&(u<r)&(v>s)&(v<t)&(y>lo)&(y<hi)]
        d = np.array([6.9,0,1.54])
        for _ in range(8):
            dist,q = tree.query(wall+d)
            paired = dist<.32
            assert np.count_nonzero(paired)>len(wall)*.55
            d = np.median(cloud[q[paired]]-wall[paired],axis=0)
        print(f'{name} {paired.sum()}/{len(wall)}',d.round(3))
        assert 6.6<d[0]<7.1 and abs(d[1])<.15 and abs(d[2]-1.54)<.04


if __name__ == '__main__':
    review()
