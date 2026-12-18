"""Offline geometry and detection tests for the supplemental city canopy."""
import unittest

import numpy as np
from scipy.spatial import cKDTree
import shapely as sh

from rs_extra_trees import SRC, TARGET, context, peaks, read, rows


class ExtraTreesTest(unittest.TestCase):
    def test_sites(self):
        sites=np.asarray(read(TARGET),dtype=float)
        self.assertTrue(np.isfinite(sites).all())
        x,z,h=sites.T
        self.assertTrue(np.all((x>=-3180)&(x<=1920)&(z>=-1920)&(z<=2109)))
        self.assertTrue(np.all((h>=4.5)&(h<=14)))
        self.assertGreater(len(np.unique(np.floor(sites[:,:2]/250),axis=0)),80)
        old=np.asarray(read(SRC/'rs-city-trees.json')+read(SRC/'sobotka-trees.json'))
        all_trees=np.vstack([sites,old])
        d,idx=cKDTree(all_trees[:,:2]).query(sites[:,:2],k=12)
        self.assertTrue(np.all(d[:,1:]>=np.maximum(6.6,.41*(h[:,None]+all_trees[idx[:,1:],2]))))
        streets,(road,wall,bank,avoid,park,view)=context(sites[:,:2])
        self.assertTrue(np.all(road>3.1))
        self.assertTrue(np.all(wall>.705*h+1.55))
        self.assertTrue(np.all(bank>2.2))
        self.assertTrue(np.all(avoid>2.2))
        self.assertTrue(np.all(view>.705*h+4))
        self.assertTrue(np.all((road<55)|(wall<30)|(park<3)|(bank<18)))
        self.assertGreater(np.mean(road<17),.55)
        self.assertGreater(np.count_nonzero(rows(sites[:,:2],streets,old)&(road<17)),50)

    def test_row_evidence(self):
        # Both neighbours on the same side of the road are necessary.
        road=[sh.LineString([(-50,0),(50,0)])]
        xz=np.array([[0,6.]])
        old=np.array([[-10,6.,9],[12,7.,8]])
        self.assertTrue(rows(xz,road,old)[0])
        old[1,1]=-6.
        self.assertFalse(rows(xz,road,old)[0])

    def test_requires_foliage_and_height_evidence(self):
        y,x=np.mgrid[-18:19,-18:19]
        crown=x*x+y*y<64
        photo=np.zeros((*x.shape,3),dtype='uint8')
        photo[crown]=(52,85,55)
        photo[::2,::2]//=2
        fields=np.zeros_like(crown)
        self.assertEqual(len(peaks(0,0,photo,fields,None)),0)
        self.assertGreater(len(peaks(0,0,photo,crown,None)),0)
        self.assertEqual(len(peaks(0,0,np.full_like(photo,104),crown,None)),0)


if __name__=='__main__':
    unittest.main()
