"""Reproject every cloudRoofs90 mesh onto registered SRF1 upper envelopes.

python3 -B scripts/cloud_roofs90_check.py --output /tmp/roof-scores.json
A geometry or evidence failure still exits nonzero. The output covers all
roofs, including those with no samples. It does not certify any facade.
"""
import argparse
import json, subprocess
from pathlib import Path
from house_evidence72 import np, sh, Dem, read, DATA, sources, roof_height

def batches(rows):
    # Avoid holding a crop of each tile for the entire city at once.
    for j in range(0, len(rows), 8):
        chunk = rows[j:j+8]
        yield from zip(chunk, sources(chunk), strict=True)


def score_roofs(verbose=False):
    report = subprocess.check_output(
        ['node', str(Path(__file__).with_name('cloud_roofs90_test.mjs')), '--report'],
        text=True,
    )
    data = json.loads(report.splitlines()[-1])
    sections = read(Path(__file__).resolve().parent.parent / 'src/data/cloud-roofs90.json')
    ids = [int(k) for k in sections]
    raw = {b['i']: b for b in read(DATA / 'rs-buildings-3d.json') if b['i'] in ids}
    # Tomášová 38/2 + 38/3. Use the complete live BU footprint,
    # retaining the original street elevation of the registered scan.
    scene = read(DATA / 'rs-city-map.json')['buildings'][1690]
    assert scene['zbgis'] == '09C30018-96F7-4542-A13D-A3248166EB99'
    assert scene['p'] == sections['1690']['ring']
    raw[1690]['p'] = scene['p']
    rows = [dict(id=i, p=raw[i]['p'], area=sh.Polygon(raw[i]['p']).area, baseY=round(raw[i]['yg'] + 0.14, 4)) for i in ids]
    dem = Dem(read(DATA / 'rimavska-sobota-dem.json'))

    results = {}
    for r, q in batches(rows):
        i = r['id']
        mesh = np.asarray(data['mesh'][str(i)])
        geo = sh.union_all([sh.Polygon(t[:, [0, 2]]) for t in mesh])
        change = geo.symmetric_difference(sh.Polygon(r['p'])).area
        flags = []
        if not change < 0.001:
            flags.append('footprint')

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
        err = np.empty(0)
        if env_pts:
            env = np.vstack(env_pts)
            dh = env[:, 1] - r['baseY']
            roof_pts = env[(dh >= np.percentile(dh, 18)) & (dh <= np.percentile(dh, 98.5))]
            pred = roof_height(roof_pts, mesh)
            valid = np.isfinite(pred)
            if not valid.all():
                flags.append('uncovered')
            err = np.abs(pred[valid] - roof_pts[valid, 1])

        med = float(np.median(err)) if len(err) else None
        pct30 = float(np.mean(err < 0.30) * 100.0) if len(err) else None
        if len(err) < 1400:
            flags.append('sparse')
        if med is not None and not med < 0.09:
            flags.append('median')
        if pct30 is not None and not pct30 >= 90.0:
            flags.append('pct30')
        cm = med*100 if med is not None else None
        results[i] = dict(id=i, flags=flags, n=len(err), med_cm=cm, pct30=pct30, footprint_delta_m2=change)
        stats = 'no samples' if not len(err) else f'medErr={cm:6.3f} cm | <30cm={pct30:6.3f}%'
        if verbose:
            print(f'#{i:4d} pts={len(err):5d} | {stats} | symDiff={change:.6f} m2', *flags)

    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, help='Write all roof scores and findings to JSON')
    args = parser.parse_args()
    results = score_roofs(verbose=True)
    ids = list(results)
    if args.output:
        args.output.write_text(json.dumps(results, indent=2, allow_nan=False) + chr(10))
    failed = [str(i) for i in ids if results[i]['flags']]
    print(f'{len(ids)-len(failed)}/{len(ids)} roofs passed the SRF1 thresholds')
    if failed:
        raise SystemExit(f"{len(failed)} roofs need review: " + ', '.join(failed))

if __name__ == '__main__':
    main()
