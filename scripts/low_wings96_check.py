"""Reproduce the two roof attribution checks in the registered public SRF1 tiles.

Only horizontal position is used to separate the party wall of 3339 and the
front of 3207 from returns elsewhere on these parcels. See also the GKÚ/NLC
ortho mosaic at 48.375997,20.017253 and 48.383356,20.029576.
"""
import numpy as np
from house_evidence72 import DATA, read, sources


def check():
    ids = {3207, 3338}
    raw = [b for b in read(DATA/'rs-buildings-3d.json') if b['i'] in ids]
    audit = {b['id']: b for b in read(DATA/'rs-city-audit.json')['buildings']}
    assert {b['i'] for b in raw} == ids
    for b, cloud in zip(raw, sources(raw), strict=True):
        i = b['i']
        x, y, z, red, green, blue = cloud.T
        h = y - b['yg'] - .14
        a, c = np.array(b['p'][:2])
        length = np.linalg.norm(c-a)
        dx, dz = (c-a)/length
        u = (x-a[0])*dx + (z-a[1])*dz
        depth = (x-a[0])*dz - (z-a[1])*dx
        along = (u>0) & (u<length)
        if i == 3207:
            front = along & (abs(depth)<.25)
            assert front.sum() >= 2100
            assert np.allclose(np.percentile(h[front], [95, 99]), 4.84, atol=.03)
            upper = along & (depth>3) & (depth<6) & (h>6.2)
            # This band also covers the tree crowns on the orthophoto.
            assert upper.sum()>5000 and np.median(green[upper]-red[upper])>10
            assert audit[i]['h'] == 4.84
            print(i, 'street face', front.sum(), 'high band behind it', upper.sum())
        else:
            assert i == 3338
            middle = along & (depth>2) & (depth<6.5)
            near = along & (depth>0) & (depth<1.6)
            upper = h>7.5
            assert (near & upper).sum()>150 and (middle & upper).sum()<5
            # A lower roof is plausible. This check cannot establish its precise level.
            assert audit[i]['heightSource'] == 'model'
            print(i, 'upper returns near shared edge', (near & upper).sum(),
                  'further into wing', (middle & upper).sum())


if __name__ == '__main__':
    check()
