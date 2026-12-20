"""Hold out whole 1 m squares on Jarná and check measured roof fixtures.

python3 -B scripts/jarna94_check.py
The standard cloud_roofs90_check.py result is separate and still includes
the wire, masonry and antenna returns in the upper envelope.
"""
import json
from pathlib import Path
import subprocess
from house_evidence72 import DATA, np, read, roof_height, sh, sources


def main():
    report = subprocess.check_output(
        ['node', str(Path(__file__).with_name('jarna94_test.mjs')), '--report'], text=True)
    data = json.loads(report.splitlines()[-1])
    models = [b for b in read(DATA / 'rs-buildings-3d.json') if str(b['i']) in data]
    assert len(models) == 2
    for b, q in zip(models, sources(models), strict=True):
        i = b['i']
        model = data[str(i)]
        q[:, 1] -= b['yg'] + .14
        x, y, z = q[:, :3].T
        p = np.asarray(b['p'])
        j = 3 if i == 5033 else 0
        dx, dz = (p[j + 1] - p[j]) / np.linalg.norm(p[j + 1] - p[j])
        u, v = ((q[:, [0, 2]] - p[j]) @ np.array([[dx, dz], [dz, -dx]])).T
        # The fit excluded both residue classes for all planes.
        unseen = (np.floor(x).astype(int) * 3 + np.floor(z).astype(int) * 5) % 7 < 2
        poly = sh.Polygon(p)
        test = unseen & sh.contains_xy(poly, x, z) & (y > 4.8)
        error = abs(roof_height(q, model['roof']) - y)
        if i == 5033:
            bands = [('eaves', ~sh.contains_xy(poly.buffer(-.5), x, z), 160, .075)]
        else:
            front = (v > 0) & (v < 2) & ((u < 2) | (u > 8.3)) & (u > 0) & (u < 10)
            rear = (v > 9.6) & (v < 12) & (u > 5.1) & (u < 7.2)
            bands = [('front', front & (y > 5.35) & (y < 7.5), 160, .11),
                     ('rear', rear & (y > 6) & (y < 8.13), 30, .06)]
        for label, band, count, limit in bands:
            e = error[test & band]
            assert len(e) >= count and np.median(e) < limit, (i, label, len(e), np.median(e))
            print(i, label, len(e), 'held-out points, median %.2f cm' % (np.median(e) * 100))

        # The low-sag strands extend beyond these roofs. They still
        # count in cloud_roofs90_check, even where they cross a slope.
        if i == 5033:
            band = (u > -6) & (u < 6.13) & (abs(v - .59 * u + .56) < .50)
            cable = band & (y > 7.5) & (y < 8.2) & (q[:, 5] > 1.30 * q[:, 3])
        else:
            band = (v > -6) & (v < 3.6) & (abs(u + .44 * v - 10.14) < .55)
            cable = band & (y > 7.45) & (y < 9.3) & (q[:, 5] > 1.24 * q[:, 3])
        outside = cable & ~sh.contains_xy(poly, x, z)
        assert np.count_nonzero(outside) > 160
        print(i, np.count_nonzero(cable), "wire returns,", np.count_nonzero(outside), "outside the building")

        # Verify the full-height returns separately from the roof-only score.
        for j in [0, 2, 6 if i == 5033 else 4]:
            box = np.array(model['boxes'][j])
            low, high = box.min(0), box.max(0)
            inside = np.all((q[:, :3] > low - .12) & (q[:, :3] < high + .12), axis=1)
            points = y[inside]
            print(i, j, len(points), "fixture returns, height span %.2f m" % np.ptp(points))
            assert len(points) >= 12 and np.ptp(points) > .85
            assert np.any(abs(points - high[1]) < .18)


if __name__ == '__main__':
    main()
