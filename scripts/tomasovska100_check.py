"""Reproject the Tomašovská 55 roof and measured openings onto SRF1 returns."""
from pathlib import Path
import json
import subprocess
from house_evidence72 import np, sources, roof_height

live = json.loads(subprocess.check_output(
    ['node', str(Path(__file__).with_name('tomasovska100_test.mjs')), '--report'],
    text=True).splitlines()[-1])
q, = sources([dict(id=1438, p=live['p'])])
p = np.array(live['p'])
q[:, 1] -= live['base']
y = q[:, 1]
roof = np.array(live['roof'])
roof[:, :, 1] -= live['base']
eave = np.array(live['eave'])
eave[:, 1] -= live['base']
for j in (1, 2):
    a = p[j]
    d = p[j+1] - a
    length = np.linalg.norm(d)
    d /= length
    u, v = ((q[:, [0,2]] - a) @ np.column_stack([d, [-d[1],d[0]]])).T
    # Dark, recessed SRF1 returns are distinct from the warm wall render.
    reveal = (np.abs(v) < .95) & (v < (.17 if j == 1 else -.25)) & (q[:, 3] - q[:, 5] < 11)
    reveal &= (y > .60) & (y < 2.33)
    for l, b, r, t in live['windows'][str(j)][1]:
        around = reveal & (u > l-.24) & (u < r+.24)
        inside = around & (u > l) & (u < r) & (y >= b-.08) & (y < t)
        n = int(inside.sum())
        assert n >= 36 and n >= .64 * around.sum(), (j, l, n, around.sum())
        assert abs(np.median(u[inside]) - (l+r)*.5) < .20
        print(f'1438_{j} at {l:.2f}m: {n} recessed and cool returns inside frame')
    if j != 2:
        continue
    # Narrow band deliberately outside the inset used in cloud_roofs90_check.
    sel = (u>0) & (u<length) & (y>2.45) & (y<4.2) & ((q[:, 3]-q[:, 5])<22) & (q[:, 3]>40)
    band = q[sel & (v>-.40) & (v<0)]
    model = roof_height(band, roof)
    old = abs(np.maximum(model, 3.66) - band[:, 1])
    revised = abs(model - band[:, 1])
    assert len(band)>175 and np.isfinite(revised).all()
    assert np.median(revised)<.17 and np.median(old)>.40 and np.mean(revised<.30)>.83
    print(f'{len(band)} inner edge returns: median {np.median(old)*100:.1f} -> {np.median(revised)*100:.1f} cm')
    band = q[sel & (v>0) & (v<.80)]
    canopy = roof_height(band, eave[[[0,1,2], [0,2,3]]])
    outside = abs(canopy - band[:, 1])
    assert len(band)>340 and np.mean(outside<.30)>.70
    print(f'{(outside<.30).sum()}/{len(band)} exposed eave returns within 30 cm')
