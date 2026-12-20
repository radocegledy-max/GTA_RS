"""Photos belong to the source ring, even when a new ring has as many sides."""
import unittest
from unittest.mock import patch
from atlas_edges import index_references, pair


class ReferenceTests(unittest.TestCase):
    def setUp(self):
        self.p = [[1,1],[9,1],[9,8],[1,8]]
        self.source = [{'i':7, 'p':self.p}]

    def assign(self, current):
        row = dict(id=7, p=current)
        with patch('atlas_edges.json.loads', return_value=self.source), \
             patch('atlas_edges.Path.read_bytes', return_value=b'[]'):
            index_references([row], {'7_0','7_1'}, {'7_0','7_1','7_2','7_3'})
        return row

    def test_rotation_and_winding(self):
        r = self.p[2:]+self.p[:2]
        self.assertEqual(self.assign(r),dict(id=7,p=r))
        self.assertEqual(self.assign(r[::-1]),dict(id=7,p=r[::-1]))
        self.assertEqual(pair(self.p,3),pair(r,1))

    def test_shifted_plan(self):
        row = self.assign([[x+2,y] for x,y in self.p])
        self.assertEqual(row['oldPhotoEdges'],'7_0 7_1')
        self.assertEqual(row['oldScanEdges'],'7_2 7_3')

    def test_split_or_shortened(self):
        row = self.assign([self.p[0],[3,1],*self.p[1:]])
        self.assertEqual(row['oldPhotoEdges'],'7_0')
        self.assertNotIn('oldScanEdges', row)
        row = self.assign([*self.p[:2],[9,7],self.p[3]])
        self.assertEqual(row['oldPhotoEdges'],'7_1')
        self.assertEqual(row['oldScanEdges'],'7_2')


if __name__ == '__main__':
    unittest.main()
