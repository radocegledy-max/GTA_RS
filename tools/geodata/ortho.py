"""Sample the cached orthophoto tiles on a world-space grid."""
import math, os
import numpy as np
from PIL import Image

M_PER_DEG_LAT = 111320.0


class Ortho:
    def __init__(self, cache, origin):
        self.cache, self.origin = cache, origin
        self.m_lon = M_PER_DEG_LAT * math.cos(math.radians(origin['lat']))
        self.tiles = {}

    def _tile(self, z, x, y):
        key = (z, x, y)
        if key not in self.tiles:
            if len(self.tiles) > 400:
                self.tiles.clear()
            path = os.path.join(self.cache, f'{z}/{x}/{y}.jpg')
            self.tiles[key] = np.asarray(Image.open(path).convert('RGB')) if os.path.exists(path) else None
        return self.tiles[key]

    def has(self, zoom, x0, z0, x1, z1):
        """True when the zoom level fully covers the world box."""
        px, py = self._pixel(np.array([x0, x1]), np.array([z0, z1]), zoom)
        for tx in range(int(px.min() // 256), int(px.max() // 256) + 1):
            for ty in range(int(py.min() // 256), int(py.max() // 256) + 1):
                if not os.path.exists(os.path.join(self.cache, f'{zoom}/{tx}/{ty}.jpg')):
                    return False
        return True

    def _pixel(self, X, Z, zoom):
        lat = self.origin['lat'] - Z / M_PER_DEG_LAT
        lon = self.origin['lon'] + X / self.m_lon
        n = 256 * 2 ** zoom
        px = (lon + 180) / 360 * n
        py = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n
        return px, py

    def sample(self, X, Z, zoom):
        """X, Z: 2-D arrays of world coordinates. Returns uint8 [h, w, 3] (bilinear)."""
        px, py = self._pixel(X, Z, zoom)
        px, py = px - 0.5, py - 0.5
        x0, y0 = int(math.floor(px.min())), int(math.floor(py.min()))
        x1, y1 = int(math.floor(px.max())) + 2, int(math.floor(py.max())) + 2
        tx0, ty0, tx1, ty1 = x0 // 256, y0 // 256, (x1 - 1) // 256, (y1 - 1) // 256
        mosaic = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256, 3), dtype=np.float32)
        have = np.zeros(mosaic.shape[:2], dtype=bool)
        for tx in range(tx0, tx1 + 1):
            for ty in range(ty0, ty1 + 1):
                t = self._tile(zoom, tx, ty)
                if t is not None:
                    mosaic[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = t
                    have[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = True
        fx, fy = px - tx0 * 256, py - ty0 * 256
        ix, iy = np.floor(fx).astype(int), np.floor(fy).astype(int)
        ix, iy = np.clip(ix, 0, mosaic.shape[1] - 2), np.clip(iy, 0, mosaic.shape[0] - 2)
        dx, dy = (fx - ix)[..., None].astype(np.float32), (fy - iy)[..., None].astype(np.float32)
        out = (mosaic[iy, ix] * (1 - dx) + mosaic[iy, ix + 1] * dx) * (1 - dy) + (mosaic[iy + 1, ix] * (1 - dx) + mosaic[iy + 1, ix + 1] * dx) * dy
        self.valid = have[iy, ix] & have[iy + 1, ix + 1]
        return np.clip(out + 0.5, 0, 255).astype(np.uint8)
