"""Small geometric tests. Also use house_evidence72.py --check with a generated JSON."""
import unittest
from house_evidence72 import (np, roof_height, antenna_evidence, line_evidence,
    canopy_evidence, neighbour_evidence, support)

class Evidence(unittest.TestCase):
    def test_slope(self):
        points=np.array([[.25,8.,.25],[.5,8.,.5],[1.,8.,1.]])
        triangles=[[[0,5,0],[1,6,0],[0,6,1]],[[0,9,0],[0,9,1],[0,5,0]]]
        np.testing.assert_array_equal(roof_height(points,triangles),[5.5,6.,-np.inf])
    def test_support(self):
        class Ground:
            @staticmethod
            def height(x,z):return np.zeros(len(x))
        h={'p':[[0,0],[8,0],[8,8],[0,8]],'baseY':0,'top':10,'structureTop':6,
           'highCells':1,'count':6}
        q=np.array([[1.1,8,1,1,1,1],[1.2,8,1,1,1,1],[2,8,1,1,1,1],
                    [2.2,8,1,1,2,1],[.5,8,1,1,1,1],[.4,8,1,1,1,1],[.1,12,1,1,1,1]])
        inside,ix,cells=support(h,q,Ground())
        self.assertEqual(len(ix),2)
        self.assertEqual(antenna_evidence(cells,[0])['cells'],0)
        self.assertEqual(antenna_evidence(cells,[0,1])['cells'],1)
        self.assertEqual(canopy_evidence(h,q,inside,ix)['outside'],0)
    def test_shared_edge(self):
        a={'p':[[0,0],[10,0],[10,10],[0,10]],'baseY':0}
        b={'id':20,'p':[[10,0],[20,0],[20,10],[10,10]],'baseY':0,'top':15}
        a['id']=10
        q=np.array([[9.2,10.,3],[8.,10.,5]])
        r=neighbour_evidence(a,q,np.arange(2),b)
        self.assertEqual((r['samples'],r['sharedMetres']),(1,10.))
    def test_short_crossing(self):
        from house_evidence72 import short_crossing
        t=np.linspace(-5.3,9.5,120)
        p=np.c_[-.876*t,7.8-.17*t+.003*t*t,.478*t]
        inside=abs(t)<1.36
        ix=np.flatnonzero(inside)
        found=short_crossing(p,ix,inside,0)
        self.assertGreater(found['totalSpan'],12)
        self.assertLess(found['span'],3)
        self.assertLess(found['gap'],.2)
        # A detached set of points on a wall cannot corroborate a cable.
        p[(t>4)&(t<5.4),1]+=2
        self.assertIsNone(short_crossing(p,ix,inside,0))
    def test_line(self):
        d=np.linspace(-10,10,101)
        p=np.c_[d,9.+d*d*.01,2.+d*.5]
        inside=abs(d)<5
        fit=line_evidence(p,np.flatnonzero(inside),inside,0)
        self.assertEqual(fit['samples'],int(inside.sum()))
        self.assertGreater(fit['outsideMetres'],6)
        self.assertLess(fit['verticalP90'],.01)
        self.assertIsNone(line_evidence(p[:7],np.arange(7),inside[:7],0))

if __name__=='__main__':unittest.main()
