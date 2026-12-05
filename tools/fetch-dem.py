#!/usr/bin/env python3
"""
Refresh data/source/dem.json from the open Terrarium elevation tiles (Mapzen / AWS Open Data).

  python3 tools/fetch-dem.py

Output: a square grid of ground heights (metres above sea level, 0.1 m steps) centred on the
world origin. This is a coarse terrain (~30 m source data). It is a placeholder until the
state LiDAR terrain model (ÚGKK DMR 5.0, 1 m) is imported -- see docs/CAPTURE.md.
"""
import io
import json
import math
import os
import urllib.request

import numpy as np
from PIL import Image

ORIGIN_LAT, ORIGIN_LON = 48.3827, 20.0222
SPAN_M = 6144.0          # world edge length in metres
CELL_M = 16.0            # grid spacing
ZOOM = 13
URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'

M_PER_DEG_LAT = 111320.0
M_PER_DEG_LON = 111320.0 * math.cos(math.radians(ORIGIN_LAT))


def xz_to_latlon(x, z):
    return ORIGIN_LAT - z / M_PER_DEG_LAT, ORIGIN_LON + x / M_PER_DEG_LON


def latlon_to_tile_px(lat, lon, zoom):
    n = 2 ** zoom
    fx = (lon + 180.0) / 360.0 * n
    lat_r = math.radians(lat)
    fy = (1.0 - math.asinh(math.tan(lat_r)) / math.pi) / 2.0 * n
    return fx * 256.0, fy * 256.0


def fetch_tile(z, x, y):
    with urllib.request.urlopen(URL.format(z=z, x=x, y=y), timeout=60) as r:
        im = np.asarray(Image.open(io.BytesIO(r.read())).convert('RGB'), dtype=np.float64)
    return im[:, :, 0] * 256.0 + im[:, :, 1] + im[:, :, 2] / 256.0 - 32768.0


def main():
    half = SPAN_M / 2
    n = int(round(SPAN_M / CELL_M)) + 1
    corners = [xz_to_latlon(sx * half, sz * half) for sx in (-1, 1) for sz in (-1, 1)]
    pxs = [latlon_to_tile_px(la, lo, ZOOM) for la, lo in corners]
    tx0 = int(min(p[0] for p in pxs) // 256)
    tx1 = int(max(p[0] for p in pxs) // 256)
    ty0 = int(min(p[1] for p in pxs) // 256)
    ty1 = int(max(p[1] for p in pxs) // 256)
    mosaic = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256))
    for ty in range(ty0, ty1 + 1):
        for tx in range(tx0, tx1 + 1):
            mosaic[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = fetch_tile(ZOOM, tx, ty)
            print(f'tile {ZOOM}/{tx}/{ty}', flush=True)

    heights = np.zeros((n, n))
    for r in range(n):
        z = -half + r * CELL_M
        for c in range(n):
            x = -half + c * CELL_M
            lat, lon = xz_to_latlon(x, z)
            px, py = latlon_to_tile_px(lat, lon, ZOOM)
            px -= tx0 * 256 + 0.5
            py -= ty0 * 256 + 0.5
            x0 = int(min(max(math.floor(px), 0), mosaic.shape[1] - 2))
            y0 = int(min(max(math.floor(py), 0), mosaic.shape[0] - 2))
            fx = min(max(px - x0, 0.0), 1.0)
            fy = min(max(py - y0, 0.0), 1.0)
            heights[r, c] = (
                (mosaic[y0, x0] * (1 - fx) + mosaic[y0, x0 + 1] * fx) * (1 - fy)
                + (mosaic[y0 + 1, x0] * (1 - fx) + mosaic[y0 + 1, x0 + 1] * fx) * fy
            )

    # The source is ~30 m data resampled to the tile pyramid: smooth away the stair-stepping.
    k = np.array([1, 4, 6, 4, 1], dtype=np.float64)
    k /= k.sum()
    for _ in range(2):
        pad = np.pad(heights, 2, mode='edge')
        heights = sum(k[i] * pad[i:i + n, 2:-2] for i in range(5))
        pad = np.pad(heights, 2, mode='edge')
        heights = sum(k[i] * pad[2:-2, i:i + n] for i in range(5))

    out = {
        'source': 'Terrarium elevation tiles (Mapzen, AWS Open Data) zoom %d' % ZOOM,
        'origin': {'lat': ORIGIN_LAT, 'lon': ORIGIN_LON},
        'span': SPAN_M,
        'cell': CELL_M,
        'size': n,
        'unit': 'decimetres above sea level, row-major, row 0 = north edge, column 0 = west edge',
        'h': [int(round(v * 10)) for v in heights.flatten()],
    }
    path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'source', 'dem.json')
    with open(path, 'w') as f:
        json.dump(out, f, separators=(',', ':'))
    print(f'wrote {path}: {n}x{n}, {heights.min():.1f}..{heights.max():.1f} m a.s.l.')


if __name__ == '__main__':
    main()
