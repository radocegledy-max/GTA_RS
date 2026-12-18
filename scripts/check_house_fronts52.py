"""Verify the reviewed street and LiDAR offsets against the registered SRF1 returns.

Run from the root with python3 scripts/check_house_fronts52.py. The scan was
split by point with a reproducible mask. Candidate shifts were fitted to 68%
of the returns. The remaining 32% and the corresponding atlas views were
used to screen candidates, so the numbers describe these selected walls only.
"""
import json
from pathlib import Path
import zlib

import numpy as np
from wall_survey import edges, gather, PUBLIC


def field(samples, key, height):
    u, y, depth, red, green, blue = samples
    zone = (y > .75) & (y < height - .21)
    hist = np.histogram(depth[zone], np.linspace(-1.4, 1.4, 57))[0]
    centre = (np.convolve(hist, np.ones(6), 'valid').argmax() + 3) * .05 - 1.4
    residual = depth - centre
    for radius in (.31, .23, .17, .13):
        wall = zone & (abs(residual) < radius)
        assert wall.sum() >= 30, key
        slope, intercept = np.polyfit(u[wall], depth[wall], 1)
        assert abs(slope) < .18, key
        residual = depth - (slope * u + intercept)
    use = (residual < .28) & (residual > -.50) & (y < height - .05)
    assert use.sum() >= 90, key
    brightness = np.clip(.30*red[use] + .50*green[use] + .20*blue[use], 6, 248)
    depth_cm = 100 * np.clip(residual[use], -.23, .07)
    # A five-centimetre grid for the translated rectangular masks.
    grid = np.floor(samples[:2, use] * 20).astype(int)
    verify = np.random.default_rng(zlib.crc32(key.encode())).random(use.sum()) < .32
    return grid, np.array([depth_cm, brightness]), verify


def contrast(grid, values, verify, windows):
    # Exclude the frame. Compare the reveal with the immediately adjacent wall.
    def box(lo, hi):
        lo, hi = np.rint(lo * 20), np.rint(hi * 20)
        return ((grid >= lo[:, None]) & (grid < hi[:, None])).all(axis=0)
    result = []
    for rect in windows:
        lo, hi = rect[:2], rect[2:]
        glass = box(lo + .08, hi - .08)
        rim = box(lo - .31, hi + .31) & ~box(lo - .06, hi + .06)
        scores = []
        for mask, minimum in ((~verify, 9), (verify, 4)):
            assert min((rim & mask).sum(), (glass & mask).sum()) >= minimum
            scores.append(values[:, rim & mask].mean(axis=1) - values[:, glass & mask].mean(axis=1))
        result.append(scores)
    return np.mean(result, axis=0)


def main():
    data = PUBLIC.parent / 'src' / 'data'
    sources = json.loads((data / 'house-openings.json').read_bytes())
    shifts = json.loads((Path(__file__).resolve().parents[1] / 'src/data/house-openings52.json').read_bytes())
    models = json.loads((PUBLIC / 'data/rs-buildings-3d.json').read_bytes())
    walls = edges(models)
    bx, bz = json.loads((PUBLIC / 'data/rs-wall-alignment.json').read_bytes())['registration']['bias']
    photographs = set(json.loads((PUBLIC / 'data/rs-scan-facades.json').read_bytes())['photoKeys'])
    selected = {}
    for key, (h, dx, dy, plan, source) in shifts.items():
        x, z, a, c, length, base, original, kind = walls[key]
        assert [x, z, a, c] == plan and (key in photographs) == (source == "photo+SRF1"), key
        selected[key] = (x+bx, z+bz, a+bx, c+bz, length, base, max(h, original)+2.35, kind)
    samples = gather(selected)
    results = []
    for key, (h, dx, dy, plan, source) in shifts.items():
        points = np.hstack(samples[key])
        points[0] *= selected[key][4]
        points[1] *= selected[key][6]
        aperture = field(points, key, h)
        prior = np.asarray(sources[key][1])
        before = contrast(*aperture, prior)
        after = contrast(*aperture, prior + [dx, dy, dx, dy])
        # Training and verification masks must both favour the adjusted row.
        improvement = (after - before) @ np.array([3.1, 1.])
        assert improvement.min() > 7.9 and after[1, 0] > before[1, 0] + .33, (key, improvement)
        results.append([before[1], after[1]])
    print('Reviewed walls', len(results))
    for label, (depth, light) in zip(('before', 'after'), np.mean(results, axis=0)):
        print(f'{label}  mean reveal {depth:.2f} cm  brightness contrast {light:.2f}')


if __name__ == '__main__':
    main()
