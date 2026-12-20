"""Recover the end wall colours from SRF1. Optional: pass the Západ 4 ZIP
and Colab photo cache directory to check the original projections as well.
"""
import hashlib
import io
import json
import sys
import zipfile
from house_evidence72 import np, sources, read, DATA, ROOT

# Wall, original projection, decoded RGB checksum, roof height at both ends.
frames = {
    '6098_0': ('d7a50a89c2213637c84b55d8', 'bfea3a626990dcdc48e064a578bc02c7a300889fc619403bc24856e1cd613b63', 3.38, 3.91),
    '6515_0': ('656cc18f796d317ae6c191f7', '6ef0f4f1d7a399a938743e417daee348449783ebb0bd143b669cff30a5fef274', 3.56, 3.55),
    '6515_1': ('b0d3263f04b9149e78c02ac2', '960ba3877062bb99f067c6c4ed5caaa815e5ada78c65b810d279a6f63efaece6', 3.56, 3.00),
}
plans = {b['i']: b for b in read(ROOT/'src/data/sobotka.json')}
audit = {b['id']: b for b in read(DATA/'rs-city-audit.json')['buildings']}
for key, (batch, digest, start, end) in frames.items():
    i, j = map(int, key.split('_'))
    plan = plans[i]
    p = plan['p']
    a, b = np.array([p[j], p[(j+1) % len(p)]])
    L = np.linalg.norm(b-a)
    dx, dz = (b-a)/L
    q = sources([plan])[0]
    u, v = ((q[:, [0, 2]]-a) @ np.array([[dx, -dz], [dz, dx]])).T
    h = q[:, 1]-audit[i]['baseY']
    ledge = start+u/L*(end-start)-h
    common = (u > .4) & (u < L-.4) & (abs(v) < .21)
    middle = common & (h > 1.3) & (h < 2.4)
    top = common & (ledge > .2) & (ledge < .7)
    assert middle.sum() >= 35 and top.sum() >= 15
    colours = [np.rint(np.median(q[m, 3:], axis=0)).astype(int) for m in (middle, top)]
    swatches = ["'#%02x%02x%02x'" % tuple(c) for c in colours]
    assert ','.join(swatches) in (ROOT/'src/engine/westGarages54.js').read_text()
    print(key, middle.sum(), top.sum(), *swatches)
    if len(sys.argv) != 3:
        continue
    from pathlib import Path
    with np.load(Path(sys.argv[2])/(batch+'.npz'), allow_pickle=False) as archive:
        rgb = archive[key]
        scores, _ = json.loads(archive['info'].item())
    assert hashlib.sha256(rgb.tobytes()).hexdigest() == digest and scores[key] > .65
    with zipfile.ZipFile(sys.argv[1]) as archive:
        with np.load(io.BytesIO(archive.read('w_'+key+'.npz')), allow_pickle=False) as z:
            counts = z['cnt']
            w, h = [int(z[k].item()) for k in ('pw', 'ph')]
            assert rgb.shape == (h, w, 3)
            # Ignore all interpolated pixels and the obscured lower band.
            samples = np.stack([z[k] for k in ('sr','sg','sb')], axis=1)
            y, x = np.indices((h, w)).reshape(2, -1)
            mask = (counts > 0) & (y > 11) & (y < 35) & (x > 14) & (x < w-8)
            assert mask.sum() > 1000
            raw = np.median(samples[mask]/counts[mask, None], axis=0)
            photo = np.median(rgb.reshape(-1, 3)[mask], axis=0)
            print('  pixels', mask.sum(), 'Západ 4', raw.round(), 'composite', photo)
            assert abs(raw-colours[0]).max() < 13 and abs(photo-colours[0]).max() < 24
