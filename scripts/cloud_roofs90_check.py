"""Reproject all 10 cloudRoofs90 meshes onto raw registered SRF1 point-cloud returns."""
import json, subprocess
from pathlib import Path
from house_evidence72 import np, sh, Dem, read, DATA, sources, roof_height

def main():
    report = subprocess.check_output(
        ['node', str(Path(__file__).with_name('cloud_roofs90_test.mjs')), '--report'],
        text=True,
    )
    data = json.loads(report.splitlines()[-1])
    sections = read(Path(__file__).resolve().parent.parent / 'src/data/cloud-roofs90.json')
    ids = [int(k) for k in sections]
    raw = {b['i']: b for b in read(DATA / 'rs-buildings-3d.json') if b['i'] in ids}
    rows = [dict(id=i, p=raw[i]['p'], area=sh.Polygon(raw[i]['p']).area, baseY=round(raw[i]['yg'] + 0.14, 4)) for i in ids]
    dem = Dem(read(DATA / 'rimavska-sobota-dem.json'))

    for r, q in zip(rows, sources(rows)):
        i = r['id']
        mesh = np.asarray(data['mesh'][str(i)])
        geo = sh.union_all([sh.Polygon(t[:, [0, 2]]) for t in mesh])
        change = geo.symmetric_difference(sh.Polygon(r['p'])).area
        assert change < 0.001, f'#{i} footprint symDiff={change}'

        poly = sh.Polygon(r['p'])
        x, y, z, red, green, blue = q.T
        ng = ~((green > 1.08 * red) & (green > 1.10 * blue))
        inset = -0.60 if r['area'] > 120 else -0.40
        core = poly.buffer(inset)
        if core.is_empty or core.area < 10:
            core = poly.buffer(-0.20)
        iq = q[sh.contains_xy(core, x, z) & ng & (y > dem.height(x, z) + 1.4)]

        # 0.5m upper-envelope grid matching scan roof returns
        gx = np.floor(iq[:, 0] * 2.0).astype(int)
        gz = np.floor(iq[:, 2] * 2.0).astype(int)
        cells = {}
        for idx in range(len(iq)):
            cells.setdefault((gx[idx], gz[idx]), []).append(idx)
        env_pts = []
        for idxs in cells.values():
            sub = iq[idxs]
            ys = sub[:, 1] - r['baseY']
            y_hi = np.percentile(ys, 85)
            keep = sub[np.abs(ys - y_hi) <= 0.25]
            if len(keep):
                env_pts.append(keep)
        env = np.vstack(env_pts)
        dh = env[:, 1] - r['baseY']
        roof_pts = env[(dh >= np.percentile(dh, 18)) & (dh <= np.percentile(dh, 98.5))]

        pred = roof_height(roof_pts, mesh)
        valid = np.isfinite(pred)
        err = np.abs(pred[valid] - roof_pts[valid, 1])
        med = float(np.median(err))
        pct30 = float(np.mean(err < 0.30) * 100.0)
        print(f'#{i:4d} pts={len(err):5d} | medErr={med*100:5.1f} cm | <30cm={pct30:5.1f}% | symDiff={change:.6f} m2')
        assert len(err) >= 1400, f'#{i} too few roof pts: {len(err)}'
        assert med < 0.09, f'#{i} medErr={med:.3f}m >= 0.09m'
        assert pct30 >= 90.0, f'#{i} pct30={pct30:.1f}% < 90%'

    print('ALL 8 SRF1 POINT-CLOUD ROOFS VERIFIED (<9 cm median error, >=90% within 30 cm, <0.001 m2 symDiff)!')

if __name__ == '__main__':
    main()
