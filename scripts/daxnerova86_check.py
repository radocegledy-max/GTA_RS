"""Check the Daxnerova 470/2 street section against unmerged drive 31.

Run from repository root with the exported pass-31 units directory as
argument. U follows wall 11. V is positive towards the pavement.
"""
from pathlib import Path
import json
import sys
import numpy as np


def main(directory):
    data = json.loads(Path('public/data/rs-buildings-3d.json').read_text())
    model = next(row for row in data if row['i'] == 4731)
    origin, end = np.array(model['p'][11:13])
    t = end - origin
    t /= np.linalg.norm(t)
    with np.load(directory / 't_-1_-4.npz') as unit:
        x, y, z = unit['p'].astype(float).T
    u, v = ((np.c_[x, z] - origin) @ np.c_[t, [-t[1], t[0]]]).T
    h = y - model['yg'] - .14
    landing = (u > 12.85) & (u < 15.21)
    # Median levels over each horizontal section, clear of the handrails.
    for low, high, expected in [(.42, .69, 1.08), (.8, 1.0, .97), (1.01, 1.24, .86),
                                (1.4, 3.9, .75), (4.11, 4.30, .64),
                                (4.38, 4.55, .53), (4.71, 4.87, .43), (4.88, 5.08, .32), (5.21, 5.57, .21)]:
        k = landing & (v > low) & (v < high)
        level = np.median(h[k])
        print(f'V {low:.2f}–{high:.2f} m: {k.sum()} samples at {level:.2f} m')
        assert k.sum() >= 10 and abs(level - expected) < .07
    door = landing & (v > -2.35) & (v < .4) & (h > 1.5) & (h < 4.12)
    assert door.sum() > 350 and abs(np.median(v[door]) + 1.34) < .10
    print('Door', door.sum(), 'depth', round(-np.median(v[door]), 2))
    for k, expected in [((u > 1) & (u < 11.85) & (abs(v) < .49), 7.47),
                        (landing & (u > 13.) & (abs(v) < .33), 5.26)]:
        # A high percentile at the front edge avoids isolated points above the eave.
        edge = np.percentile(h[k], 99)
        print('Profile', k.sum(), 'p99', round(edge, 2))
        assert k.sum() > 220 and abs(edge - expected) < .15


if __name__ == '__main__':
    main(Path(sys.argv[1]))
