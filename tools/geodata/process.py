"""
Turn the fetched state geodata into the compact source files the world compiler reads.

  python3 tools/geodata/process.py <lidar_dir> <ortho_cache> [terrain] [roofs] [trees] [ortho]

Inputs : <lidar_dir>/dsm.npy, dtm.npy (world grid, 1 m)   <ortho_cache>/{z}/{x}/{y}.jpg
Outputs: data/source/terrain.bin + terrain.json   bare-earth heights, 4 m grid
         data/source/roofs.bin.gz + roofs.json    per-building roof height rasters (1 m) + stats
         data/source/trees.json                   tree positions, heights, crown radii, colours
         data/source/ortho/*.webp                 ground/roof imagery per chunk + overview
Sources: DMR 5.0 / DMP 1.0 (c) ÚGKK SR, Ortofotomozaika SR (c) GKÚ Bratislava, NLC; all CC BY 4.0.
"""
import gzip, json, math, os, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
SRC = os.path.join(ROOT, 'data', 'source')
sys.path.insert(0, HERE)
from ortho import Ortho  # noqa: E402

HALF, CHUNK, GRID = 3072, 256, 24
ROAD_WIDTH = {'primary': 9, 'secondary': 8, 'secondary_link': 6, 'tertiary': 7, 'residential': 6, 'unclassified': 5.5,
              'living_street': 5, 'pedestrian': 5, 'service': 3.6}


def inside_mask(ring, col0, row0, w, h):
    """Even-odd point-in-polygon for cell centres of a w x h window starting at (col0, row0)."""
    xs = -HALF + 0.5 + col0 + np.arange(w)
    zs = -HALF + 0.5 + row0 + np.arange(h)
    X, Z = np.meshgrid(xs, zs)
    inside = np.zeros((h, w), dtype=bool)
    n = len(ring)
    for i in range(n):
        x1, z1 = ring[i]
        x2, z2 = ring[(i + 1) % n]
        if z1 == z2:
            continue
        cond = (z1 > Z) != (z2 > Z)
        xi = x1 + (Z - z1) * (x2 - x1) / (z2 - z1)
        inside ^= cond & (X < xi)
    return inside


def median3(a):
    p = np.pad(a, 1, mode='edge')
    stack = [p[1 + dr:1 + dr + a.shape[0], 1 + dc:1 + dc + a.shape[1]] for dr in (-1, 0, 1) for dc in (-1, 0, 1)]
    return np.median(np.stack(stack), axis=0)


def box_filter(a, size, fn):
    """Separable sliding min/max with an odd window."""
    r = size // 2
    out = a.copy()
    for axis in (0, 1):
        src = out.copy()
        for d in range(1, r + 1):
            for sgn in (-1, 1):
                sh = np.roll(src, sgn * d, axis=axis)
                sl = [slice(None)] * 2
                sl[axis] = slice(0, d) if sgn == 1 else slice(-d, None)
                sh[tuple(sl)] = src[tuple(sl)]
                out = fn(out, sh)
    return out


def load():
    dsm = np.load(os.path.join(LIDAR, 'dsm.npy'))
    dtm = np.load(os.path.join(LIDAR, 'dtm.npy'))
    osm = json.load(open(os.path.join(SRC, 'osm.json')))
    return dsm, dtm, osm


def mosaic_1m(osm):
    path = os.path.join(LIDAR, 'ortho1m.npy')
    if os.path.exists(path):
        return np.load(path)
    o = Ortho(ORTHO, osm['origin'])
    out = np.zeros((2 * HALF, 2 * HALF, 3), dtype=np.uint8)
    xs = -HALF + 0.5 + np.arange(2 * HALF)
    for r0 in range(0, 2 * HALF, 512):
        X, Z = np.meshgrid(xs, -HALF + 0.5 + r0 + np.arange(512))
        out[r0:r0 + 512] = o.sample(X, Z, 17)
    np.save(path, out)
    return out


# ------------------------------------------------------------------------------------------------
def terrain(dsm, dtm, osm):
    g = dtm.astype(np.float32).copy()
    # Bridges: bare-earth data follows the river bed; carry the road across on a straight deck.
    decks = 0
    for r in osm['roads']:
        if not r.get('bridge') or len(r['p']) < 2:
            continue
        pts = np.array(r['p'], dtype=np.float64)
        seg = np.hypot(*np.diff(pts, axis=0).T)
        total = seg.sum()
        if total < 3 or total > 400:
            continue
        half = ROAD_WIDTH.get(r['t'], 5) / 2 + 2.0

        def ground(p):
            c, rr = int(p[0] + HALF), int(p[1] + HALF)
            if not (2 <= c < 2 * HALF - 2 and 2 <= rr < 2 * HALF - 2):
                return None
            return float(np.max(dtm[rr - 2:rr + 3, c - 2:c + 3]))
        ha, hb = ground(pts[0]), ground(pts[-1])
        if ha is None or hb is None:
            continue
        acc = 0.0
        for i in range(len(pts) - 1):
            a, b = pts[i], pts[i + 1]
            L = seg[i]
            if L < 0.01:
                continue
            c0, c1 = int(min(a[0], b[0]) - half + HALF), int(max(a[0], b[0]) + half + HALF) + 1
            r0, r1 = int(min(a[1], b[1]) - half + HALF), int(max(a[1], b[1]) + half + HALF) + 1
            c0, r0, c1, r1 = max(c0, 0), max(r0, 0), min(c1, 2 * HALF), min(r1, 2 * HALF)
            X, Z = np.meshgrid(-HALF + 0.5 + np.arange(c0, c1), -HALF + 0.5 + np.arange(r0, r1))
            t = np.clip(((X - a[0]) * (b[0] - a[0]) + (Z - a[1]) * (b[1] - a[1])) / (L * L), 0, 1)
            d = np.hypot(X - (a[0] + t * (b[0] - a[0])), Z - (a[1] + t * (b[1] - a[1])))
            deck = ha + (hb - ha) * (acc + t * L) / total
            w = np.clip((half - d) / 1.5, 0, 1)  # feather the edge
            sub = g[r0:r1, c0:c1]
            g[r0:r1, c0:c1] = np.where(deck > sub, sub + (deck - sub) * w, sub)
            acc += L
        decks += 1
    # 4 m grid: node k sits at world -HALF + 4k; average the 4x4 cells around it.
    step, size = 4, 2 * HALF // 4 + 1
    pad = np.pad(g, 2, mode='edge').astype(np.float64)
    integ = np.pad(pad.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    k = np.arange(size) * step
    r0, r1 = k[:, None], k[:, None] + 4
    c0, c1 = k[None, :], k[None, :] + 4
    grid = (integ[r1, c1] - integ[r0, c1] - integ[r1, c0] + integ[r0, c0]) / 16.0
    base = float(grid[size // 2, size // 2])
    cm = np.round((grid - base) * 100)
    assert np.abs(cm).max() < 32000
    cm.astype('<i2').tofile(os.path.join(SRC, 'terrain.bin'))
    json.dump({'size': size, 'span': 2 * HALF, 'scale': 0.01, 'base': round(base, 2), 'vertical': 'ETRS89 ellipsoidal height (EPSG:4937)',
               'bridgeDecks': decks, 'source': 'DMR 5.0 (c) ÚGKK SR, CC BY 4.0'}, open(os.path.join(SRC, 'terrain.json'), 'w'), indent=1)
    print('terrain', size, 'base', round(base, 2), 'range', float(grid.min() - base), float(grid.max() - base), 'bridge decks', decks)


# ------------------------------------------------------------------------------------------------
def roofs(dsm, dtm, osm):
    nd = dsm - dtm
    ortho = mosaic_1m(osm)
    index, blob, offset = [], [], 0
    measured = absent = 0
    for b in osm['buildings']:
        ring = b['p']
        xs, zs = [p[0] for p in ring], [p[1] for p in ring]
        col0, col1 = int(math.floor(min(xs) + HALF)) - 3, int(math.ceil(max(xs) + HALF)) + 3
        row0, row1 = int(math.floor(min(zs) + HALF)) - 3, int(math.ceil(max(zs) + HALF)) + 3
        if col0 < 1 or row0 < 1 or col1 > 2 * HALF - 1 or row1 > 2 * HALF - 1 or (col1 - col0) * (row1 - row0) > 400000:
            index.append(None)
            continue
        w, h = col1 - col0, row1 - row0
        ins = inside_mask(ring, col0, row0, w, h)
        if ins.sum() < 3:
            index.append(None)
            continue
        crop = median3(nd[row0:row1, col0:col1])
        core = ins.copy()
        core[1:, :] &= ins[:-1, :]; core[:-1, :] &= ins[1:, :]; core[:, 1:] &= ins[:, :-1]; core[:, :-1] &= ins[:, 1:]
        if core.sum() < 6:
            core = ins
        vals = crop[core]
        p15, p50, p90, p97 = np.percentile(vals, [15, 50, 90, 97])
        if p90 < 1.8:  # nothing standing here in the scan (built later, demolished, or a mapping error)
            index.append(None)
            absent += 1
            continue
        H = np.where(core, np.clip(crop, 2.0, p97 + 1.5), np.nan)
        for _ in range(5):  # grow the roof outwards so the edge samples roof, not a roof/ground mix
            nan = np.isnan(H)
            if not nan.any():
                break
            pad = np.pad(H, 1, constant_values=np.nan)
            nb = np.stack([pad[1 + dr:1 + dr + h, 1 + dc:1 + dc + w] for dr in (-1, 0, 1) for dc in (-1, 0, 1) if (dr, dc) != (0, 0)])
            cnt = (~np.isnan(nb)).sum(0)
            mean = np.where(cnt > 0, np.nansum(nb, 0) / np.maximum(cnt, 1), np.nan)
            H = np.where(nan & (cnt > 0), mean, H)
        H = np.where(np.isnan(H), p50, H)
        rgb = ortho[row0:row1, col0:col1][core].mean(0)
        q = np.round(H * 100).astype('<u2')
        blob.append(q.tobytes())
        index.append([offset, col0, row0, w, h, round(float(p15), 2), round(float(p50), 2), round(float(p90), 2)] + [int(v) for v in rgb])
        offset += q.size
        measured += 1
    with gzip.open(os.path.join(SRC, 'roofs.bin.gz'), 'wb', compresslevel=9) as f:
        f.write(b''.join(blob))
    json.dump({'unit': 0.01, 'cell': 1, 'fields': ['offset', 'col0', 'row0', 'w', 'h', 'p15', 'p50', 'p90', 'r', 'g', 'b'],
               'note': 'heights above ground; col/row index a 1 m grid whose cell (0,0) centre is at world (-3071.5, -3071.5)',
               'source': 'DMP 1.0 - DMR 5.0 (c) ÚGKK SR, CC BY 4.0', 'buildings': index}, open(os.path.join(SRC, 'roofs.json'), 'w'), separators=(',', ':'))
    print('roofs measured', measured, 'absent in scan', absent, 'cells', offset, 'gz MB', os.path.getsize(os.path.join(SRC, 'roofs.bin.gz')) / 1e6)


# ------------------------------------------------------------------------------------------------
def trees(dsm, dtm, osm):
    nd = (dsm - dtm).astype(np.float32)
    ortho = mosaic_1m(osm).astype(np.int16)
    built = np.zeros(nd.shape, dtype=bool)
    for b in osm['buildings']:
        xs, zs = [p[0] for p in b['p']], [p[1] for p in b['p']]
        col0, col1 = max(0, int(min(xs) + HALF) - 1), min(2 * HALF, int(max(xs) + HALF) + 2)
        row0, row1 = max(0, int(min(zs) + HALF) - 1), min(2 * HALF, int(max(zs) + HALF) + 2)
        if col1 > col0 and row1 > row0:
            built[row0:row1, col0:col1] |= inside_mask(b['p'], col0, row0, col1 - col0, row1 - row0)
    built = box_filter(built, 5, np.logical_or)
    canopy = np.where(built, 0, nd)
    opened = box_filter(box_filter(canopy, 3, np.minimum), 3, np.maximum)  # drop poles, wires, lamp posts
    smooth = (opened + np.roll(opened, 1, 0) + np.roll(opened, -1, 0) + np.roll(opened, 1, 1) + np.roll(opened, -1, 1)) / 5
    peak = (smooth >= box_filter(smooth, 7, np.maximum) - 1e-4) & (smooth >= 4.0)
    r, g, bl = ortho[..., 0], ortho[..., 1], ortho[..., 2]
    green = (2 * g - r - bl > 8) | ((g > r) & (g > bl) & (g < 110))  # foliage, lit or in shade
    green = box_filter(green, 3, np.logical_or)
    rows, cols = np.nonzero(peak & green)
    hts = smooth[rows, cols]
    out = []
    for rr, cc, hh in zip(rows, cols, hts):
        if rr < 4 or cc < 4 or rr > 2 * HALF - 5 or cc > 2 * HALF - 5:
            continue
        win = opened[rr - 4:rr + 5, cc - 4:cc + 5]
        radius = float(np.clip(math.sqrt((win > 0.55 * hh).sum() / math.pi), 1.6, 5.5))
        col = ortho[rr - 1:rr + 2, cc - 1:cc + 2].reshape(-1, 3).mean(0)
        out += [int(round((cc + 0.5 - HALF) * 10)), int(round((rr + 0.5 - HALF) * 10)), int(round(float(hh) * 10)), int(round(radius * 10)),
                (int(col[0]) << 16) | (int(col[1]) << 8) | int(col[2])]
    json.dump({'fields': ['x*10', 'z*10', 'height*10', 'crownRadius*10', 'rgb'], 'source': 'DMP 1.0 - DMR 5.0 (c) ÚGKK SR; colour from Ortofotomozaika SR; CC BY 4.0',
               'trees': out}, open(os.path.join(SRC, 'trees.json'), 'w'), separators=(',', ':'))
    print('trees', len(out) // 5, 'median height', float(np.median(hts)) if len(hts) else 0)


# ------------------------------------------------------------------------------------------------
def inpaint(img, hole):
    """Fill `hole` pixels from their surroundings (push-pull over an image pyramid)."""
    w = (~hole).astype(np.float32)[..., None]
    levels = [(img.astype(np.float32) * w, w)]
    while min(levels[-1][0].shape[:2]) > 1:
        c, ww = levels[-1]
        h2, w2 = c.shape[0] // 2, c.shape[1] // 2
        levels.append((c[:h2 * 2, :w2 * 2].reshape(h2, 2, w2, 2, 3).sum((1, 3)), ww[:h2 * 2, :w2 * 2].reshape(h2, 2, w2, 2, 1).sum((1, 3))))
    fill = levels[-1][0] / np.maximum(levels[-1][1], 1e-6)
    for depth in range(len(levels) - 2, -1, -1):
        c, ww = levels[depth]
        up = np.repeat(np.repeat(fill, 2, 0), 2, 1)
        up = np.pad(up, ((0, c.shape[0] - up.shape[0]), (0, c.shape[1] - up.shape[1]), (0, 0)), mode='edge')
        pad = np.pad(up, ((1, 1), (1, 1), (0, 0)), mode='edge')  # soften the block edges of the coarser level
        up = sum(pad[1 + dr:1 + dr + c.shape[0], 1 + dc:1 + dc + c.shape[1]] for dr in (-1, 0, 1) for dc in (-1, 0, 1)) / 9
        conf = np.clip(ww / (4 ** depth) * 3, 0, 1)
        fill = (c / np.maximum(ww, 1e-6)) * conf + up * (1 - conf)
    return np.where(hole[..., None], fill, img)


def canopy_mask(dsm, dtm, osm):
    """1 m cells covered by tree crowns (tall, not a building)."""
    nd = dsm - dtm
    built = np.zeros(nd.shape, dtype=bool)
    for b in osm['buildings']:
        xs, zs = [p[0] for p in b['p']], [p[1] for p in b['p']]
        col0, col1 = max(0, int(min(xs) + HALF) - 1), min(2 * HALF, int(max(xs) + HALF) + 2)
        row0, row1 = max(0, int(min(zs) + HALF) - 1), min(2 * HALF, int(max(zs) + HALF) + 2)
        if col1 > col0 and row1 > row0:
            built[row0:row1, col0:col1] |= inside_mask(b['p'], col0, row0, col1 - col0, row1 - row0)
    built = box_filter(built, 5, np.logical_or)
    # Only foliage: a tall thing that is not green is a building missing from the map, a mast, a bridge...
    o = mosaic_1m(osm).astype(np.int16)
    r, g, bl = o[..., 0], o[..., 1], o[..., 2]
    green = box_filter((2 * g - r - bl > 8) | ((g > r) & (g > bl) & (g < 110)), 3, np.logical_or)
    return box_filter((nd > 2.5) & ~built & green, 3, np.logical_or)


def ortho_tiles(dsm, dtm, osm):
    o = Ortho(ORTHO, osm['origin'])
    canopy = canopy_mask(dsm, dtm, osm)
    out = os.path.join(SRC, 'ortho')
    os.makedirs(out, exist_ok=True)
    MARGIN, total, detailed = 32, 0, []
    for cx in range(GRID):
        for cz in range(GRID):
            x0, z0 = -HALF + cx * CHUNK, -HALF + cz * CHUNK
            fine = o.has(19, x0, z0, x0 + CHUNK, z0 + CHUNK)
            px = 1280 if fine else 320
            span = CHUNK + 2 * MARGIN
            t = (np.arange(px) + 0.5) / px * span - MARGIN
            X, Z = np.meshgrid(x0 + t, z0 + t)
            img = o.sample(X, Z, 17)
            if fine:
                hi = o.sample(X, Z, 19)
                img = np.where(o.valid[..., None], hi, img)
                detailed.append(f'{cx}_{cz}')
                # Under tree crowns the photo shows leaves, not ground. The trees are drawn in 3D, so
                # replace their imprint with ground colour taken from around them.
                rows = np.clip((Z + HALF).astype(int), 0, 2 * HALF - 1)
                cols = np.clip((X + HALF).astype(int), 0, 2 * HALF - 1)
                hole = canopy[rows, cols]
                if hole.any() and hole.mean() < 0.6:
                    img = np.clip(inpaint(img, hole), 0, 255).astype(np.uint8)
            path = os.path.join(out, f'{cx}_{cz}.webp')
            Image.fromarray(img).save(path, 'WEBP', quality=80 if fine else 78, method=5)
            total += os.path.getsize(path)
    xs = (np.arange(2048) + 0.5) / 2048 * 2 * HALF - HALF
    X, Z = np.meshgrid(xs, xs)
    Image.fromarray(o.sample(X, Z, 17)).save(os.path.join(out, 'overview.webp'), 'WEBP', quality=82, method=5)
    json.dump({'margin': MARGIN, 'detailed': detailed, 'detailedPx': 1280, 'coarsePx': 320, 'overviewPx': 2048,
               'source': 'Ortofotomozaika SR (c) GKÚ Bratislava, NLC; CC BY 4.0'}, open(os.path.join(SRC, 'ortho', 'index.json'), 'w'))
    print('ortho chunks', GRID * GRID, 'detailed', len(detailed), 'MB', total / 1e6)


if __name__ == '__main__':
    LIDAR, ORTHO = sys.argv[1], sys.argv[2]
    steps = sys.argv[3:] or ['terrain', 'roofs', 'trees', 'ortho']
    data = load()
    for s in steps:
        {'terrain': terrain, 'roofs': roofs, 'trees': trees, 'ortho': ortho_tiles}[s](*data)
