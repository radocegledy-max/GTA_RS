"""Exercise the local datum fit offline, without external services or terrain files."""
import json
import unittest
from unittest.mock import patch

import numpy as np

import scan_control as sc


def ground(bias=2.0):
    # Four distinct road cells and four flank cells per 5 m block.
    i,j=np.meshgrid(np.arange(-10,10)*5.,np.arange(-10,10)*5.)
    tiles=[]
    for edge in (False,True):
        for dx in (.625,1.875):
            for dz in (.625,1.875):
                x=i.ravel()+dx+2.5*edge
                z=j.ravel()+dz+2.5*edge
                dmr=1+.016*x-.005*z
                game=dmr-.50
                y=dmr+bias
                tiles.append(np.c_[x,z,y,game,dmr,np.full(len(x),12),np.full(len(x),3 if edge else 1)])
    return np.vstack(tiles)


class Registration(unittest.TestCase):
    def test_cells_and_sign(self):
        for bias in (2.,-2.):
            grid=sc.estimate(ground(bias))
            parsed=json.loads(json.dumps(grid,allow_nan=False))
            self.assertTrue(parsed['report']['accepted'])
            self.assertEqual(parsed['report']['roadBlocks'],400)
            self.assertEqual(parsed['report']['sideBlocks'],400)
            for test in parsed['report']['holdouts']:
                self.assertEqual(test['total'],200)
                self.assertGreater(test['supported'],150)
                self.assertEqual(test['dmr']['p90'],0)
                self.assertEqual(test['game']['p90'],0)
            self.assertAlmostEqual(float(sc.sample(parsed,0,0,'dmr')),bias)
            self.assertAlmostEqual(float(sc.sample(parsed,0,0)),bias+.5)
            self.assertTrue(np.isnan(sc.sample(parsed,160,40)))

    def test_missing_coverage(self):
        for a in (np.empty((0,7)),ground()[:7],ground(0),ground(-.35)):
            grid=sc.estimate(a)
            self.assertFalse(grid['report']['accepted'])
            self.assertFalse(any(grid['valid']))
            self.assertTrue(np.isnan(sc.sample(grid,0,0)))
        a=ground()
        a[:,4]=np.nan
        self.assertFalse(sc.estimate(a)['report']['accepted'])

    def test_mixed_layers(self):
        a=ground()
        c=a[np.linalg.norm(a[:,:2],axis=1)<8].copy()
        c[:,2]+=1.28
        grid=sc.estimate(np.vstack([a,c]))
        self.assertTrue(grid['report']['accepted'])
        self.assertEqual(grid['report']['layeredCells'],len(c))
        self.assertTrue(np.isnan(sc.sample(grid,0,0)))
        self.assertAlmostEqual(float(sc.sample(grid,-38,0)),2.5)
        # Multiple observations in one cell cannot inflate support.
        single=sc.estimate(np.repeat(a[:1],300,axis=0))
        self.assertFalse(single['report']['accepted'])

    def test_out_of_sample_failure(self):
        a=ground()
        a[a[:,6]>1.9,2]+=1.25
        grid=sc.estimate(a)
        self.assertFalse(grid['report']['accepted'])
        self.assertGreater(grid['report']['flank']['game']['p90'],1)
        self.assertFalse(any(grid['valid']))

    def test_terrain_discontinuity(self):
        with patch.object(sc,'_relief',return_value=lambda x,z:np.where(x<0,.5,2.0)):
            grid=sc.estimate(ground(),terrain_cache='synthetic')
        self.assertTrue(grid['report']['accepted'])
        self.assertTrue(grid['report']['terrainGuard'])
        self.assertAlmostEqual(float(sc.sample(grid,-30,10)),2.5)
        self.assertTrue(np.isnan(sc.sample(grid,0,10)))
        self.assertTrue(np.isnan(sc.sample(grid,30,10)))

    def test_bilinear_and_no_extrapolation(self):
        q=dict(x0=-5,z0=-5,width=3,height=2,step=5,valid=[1,1,1,1,1,1],
               game=[1,2,3,4,5,6],report={'accepted':True})
        a=sc.sample(q,[-5,-2.5,0,4],-2.5)
        np.testing.assert_allclose(a,[2.5,3,3.5,4.3])
        self.assertLess(float(np.ptp(sc.sample(q,[-1e-8,1e-8],-2.5))),1e-7)
        self.assertTrue(np.isnan(sc.sample(q,[5,-6,6,np.nan],-1)).all())
        q['valid'][5]=0
        self.assertTrue(np.isnan(sc.sample(q,1,-1)))
        q['report']['accepted']=False
        self.assertTrue(np.isnan(sc.sample(q,-2,-2)))


if __name__=='__main__':
    unittest.main()
