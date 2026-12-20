"""Synthetic regressions for the two-level overlay. No external files required."""
import unittest
import numpy as np
from register_paired import calibrate, assignments, pairs, surfaces


def two_planes():
    # Two distinct elevations on a gentle slope. Offset DMR from game ground.
    z,x = np.mgrid[0:120:1.25,0:120:1.25]+.625
    x,z = x.ravel(),z.ravel()
    ground = .02*x-.01*z
    flank = np.where((z%5)<2.5,1.3,3.8)
    def rows(y):
        return np.c_[x,z,ground+y,ground,ground+.22,np.full(len(x),8),flank]
    return np.vstack([rows(3.77),rows(5.21)])


class PairedRegistration(unittest.TestCase):
    def test_exactly_two_levels(self):
        xy = np.array([[-1,-1],[0,0],[0,0],[0,0],[-1,-1],[3,3]])
        low,high = pairs(xy,np.array([12,1,2,3,11,5]))
        self.assertEqual(low.tolist(),[4])
        self.assertEqual(high.tolist(),[0])

    def test_reject_one_level_and_missing_control(self):
        a = two_planes()
        for bad in (a[:len(a)//2],a[a[:,6]>1.9],a[a[:,6]<1.9]):
            with self.assertRaises(ValueError):
                calibrate(bad,lambda x,z: x*0+.22)

    def test_surface_and_original_cell(self):
        grids,report = calibrate(two_planes(),lambda x,z: x*0+.22)
        for group in report['holdouts']+[report['flank']]:
            for row in group:
                for reference in ('game','dmr'):
                    self.assertLess(row[reference]['p90'],.01)
        bias = np.array([-.428,-.236])
        def patch(upper):
            i,j = np.mgrid[32:36,32:36].reshape(2,-1)
            return np.vstack([np.c_[i,j,np.full(len(i),k)] for k in (6.,upper)])
        # Wrong gap, isolated returns and an unsupported location are rejected.
        self.assertFalse(len(surfaces(patch(7),bias,grids)))
        self.assertFalse(len(surfaces(patch(7.44)[[0,-16]],bias,grids)))
        self.assertFalse(len(surfaces(patch(7.44)+[500,0,0],bias,grids)))
        cells = surfaces(patch(7.44),bias,grids)
        self.assertGreater(len(cells),0)
        x,z = cells[-1,:2]
        offsets = assignments(cells,x+np.array([0,0,0,0,.7]),np.full(5,z),
                              np.array([6,7.44,6.6,7.8,6]),bias)
        self.assertEqual(offsets.tolist(),[377,521,0,0,0])


if __name__=='__main__':
    unittest.main()
