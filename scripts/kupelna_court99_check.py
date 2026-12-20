"""Measure the open patch and tree row at Kúpeľná. Do not copy raw images.

XGRIDS 1776946754.615631 and 1776946750.218366 show the trees, grass,
fence rail and car park. 1778490949.772792 faces out of the car park.
The 2024 GKÚ/NLC orthophoto also shows open ground in the OSM polygon.
Use the local return distribution, not the height of a second drive
above the first one, to bound any possible roof.
"""
from pathlib import Path
import gzip
import json
import struct
import numpy as np


def check():
    root = Path(__file__).resolve().parents[1] / 'public'
    buf = gzip.decompress((root/'scan-tiles/t_2_5.srf.gz').read_bytes())
    magic, n, *bounds = struct.unpack_from('<4sI7f', buf)
    assert magic == b'SRF1' and len(buf) == 36 + n * 10
    x, y, z = [lo + np.cumsum(delta, dtype=np.uint16) * (size / 65535.)
               for delta, lo, size in zip(np.frombuffer(buf, '<u2', 3*n, 36).reshape(3, n),
                                          bounds[:3], bounds[3:6])]
    rgb = np.frombuffer(buf, 'u1', 3*n, 36+6*n).reshape(3, n)
    dx, dz = json.loads((root/'data/rs-wall-alignment.json').read_text())['registration']['bias']
    x, z = x-dx, z-dz
    ux, uz = np.array([13.2, 7.3])/np.hypot(13.2, 7.3)
    u = (x-172.2)*ux + (z-436.8)*uz
    v = -(x-172.2)*uz + (z-436.8)*ux
    h = y+4.15
    middle = (u>3.2) & (u<14.15) & (v>.15) & (v<4)
    assert middle.sum() == 2296 and h[middle].max() < 2.01
    print('Open centre', middle.sum(), 'samples. Highest', round(h[middle].max(), 2))
    for lo, hi in [(-.4,.08),(.81,1.14)]:
        m = (h>lo) & (h<hi) & (u>3.2) & (u<14.15)
        lane = rgb[:, m & (v>0) & (v<3.25)]
        verge = rgb[:, m & (v>3.8) & (v<5.4)]
        assert lane.shape[1] > 600 and verge.shape[1] > 300
        assert np.median(lane[2]) > 120 and np.median(verge[2]) < 80
    for axis, a, b in [(-.45,169.21,441.45),(4.35,173.32,443.69),
                       (9.5,177.97,446.17),(14.55,182.28,448.48)]:
        q = (abs(u-axis)<1.9) & (abs(v-5.3)<1.2) & (h>1.92) & (h<5.7)
        assert q.sum() >= 90
        assert np.hypot(np.median(x[q])-a, np.median(z[q])-b) < .12
        print('Crown', a, b, q.sum(), 'elevated returns')


if __name__ == '__main__':
    check()
