"""Reproduce the Nová 3615/2A roof profiles from the scan 15 units.

Uses unmerged point units only (registered XYZ in metres). Run from
repository root with the unit directory as its only argument.
"""
import json
from pathlib import Path
import sys

import numpy as np


def main(directory):
    data = json.loads(Path('public/data/rs-buildings-3d.json').read_text())
    ring = np.array(next(row['p'] for row in data if row['i'] == 2652))
    t = ring[0] - ring[10]
    t /= np.linalg.norm(t)
    points = []
    for tx in (4, 5):
        with np.load(directory / f't_{tx}_7.npz') as unit:
            points.append(unit['p'].astype(float))
    x, y, z = np.vstack(points).T
    u, v = ((np.c_[x, z] - ring[10]) @ np.c_[t, [-t[1], t[0]]]).T
    h = y + 5.43
    front = (u > 0) & (u < 5.4) & (v < -.35) & (v > -3.24) & (h > 4.21)
    back = (u > 0) & (u < 5.4) & (v < -3.42) & (v > -6.21) & (h > 4.21)
    front &= ~((u > 1.) & (u < 4.2) & (v > -2.91))
    body = (v > .3) & (v < 4.9) & (h > 4.1)
    left = body & (u > 6.1) & (u < 8.9)
    right = body & (u > 9.15) & (u < 11.95)
    # Spatial sections excluding the dormer, eaves, hip and intersections.
    # No vertical distance threshold relative to any fitted roof surface.
    for name, mask, axis, a, b in [('main L', left, u, .762, 1.14),
                                   ('main R', right, u, -.725, 14.59),
                                   ('street', front, v, -.8, 4.64),
                                   ('rear', back, v, .93, 10.5)]:
        fit = np.polyfit(axis[mask], h[mask], 1)
        med, p90 = np.percentile(abs(h[mask] - a * axis[mask] - b), [50, 90])
        print(name, mask.sum(), fit.round(3), 'absolute median/p90', round(med, 3), round(p90, 3))
        assert mask.sum() >= 60 and med < .10 and p90 < .18
    glass = (u > 2.21) & (u < 2.94) & (v > -.7) & (v < 0) & (h > 4.98) & (h < 5.61)
    assert glass.sum() >= 23 and abs(np.median(v[glass]) + .44) < .04
    mast = (abs(u - 8.48) < .1) & (abs(v + 4.46) < .13) & (h > 8.1)
    assert mast.sum() >= 17 and h[mast].max() > 11.2
    gable = (u > 1.1) & (u < 4.04) & (abs(v) < .25) & (h > 4.7)
    assert abs(h[gable].max() - 6.95) < .03
    bins = np.arange(1.2, 4.1, .2)
    tops = [np.max(h[gable & (abs(u - x) < .1)]) for x in bins]
    assert np.median(np.abs(tops - (6.95 - abs(bins - 2.57)))) < .14
    print('glass', glass.sum(), round(np.median(v[glass]), 3), 'mast', mast.sum(),
          'gable', gable.sum(), round(max(tops), 3))


if __name__ == '__main__':
    main(Path(sys.argv[1]))
