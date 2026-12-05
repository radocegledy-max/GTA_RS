"""
Cut a window out of a huge LZW-tiled BigTIFF that sits deflated inside a remote ZIP, by fetching
only the compressed bytes that hold the wanted tiles (see midflate.c for the trick).

Library: RemoteTiff(url, member, workdir).read_window(e0, n0, e1, n1) -> (array, (east, north) of top-left)
"""
import json, os, struct, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import requests

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from httpzip import open_zip  # noqa: E402


class RemoteTiff:
    def __init__(self, url, member, workdir, midflate):
        self.url, self.work, self.midflate = url, workdir, midflate
        os.makedirs(workdir, exist_ok=True)
        meta_path = os.path.join(workdir, 'meta.json')
        if os.path.exists(meta_path):
            self.meta = json.load(open(meta_path))
        else:
            z, f = open_zip(url)
            info = z.getinfo(member)
            f.seek(info.header_offset)
            h = f.read(30)
            nlen, elen = struct.unpack('<HH', h[26:30])
            self.meta = {'data0': info.header_offset + 30 + nlen + elen, 'csize': info.compress_size, 'usize': info.file_size}
            json.dump(self.meta, open(meta_path, 'w'))
        self.data0, self.csize, self.usize = self.meta['data0'], self.meta['csize'], self.meta['usize']
        self.session = requests.Session()
        self.session.headers['User-Agent'] = 'geodata-fetch/1.0'
        self.fetched = 0
        self.anchors = []  # (tiff offset, compressed offset) pairs known to be exact

    # --- transport -------------------------------------------------------------------------
    def _get(self, start, end):
        for attempt in range(6):
            try:
                r = self.session.get(self.url, headers={'Range': f'bytes={start}-{end - 1}'}, timeout=300)
                if r.status_code == 206 and len(r.content) == end - start:
                    return r.content
            except requests.RequestException:
                pass
            time.sleep(2 * (attempt + 1))
        raise IOError(f'range {start}-{end} failed')

    def fetch(self, cstart, cend, parts=4):
        """Compressed bytes [cstart, cend) of the member (offsets relative to the member's data)."""
        cstart, cend = max(0, cstart), min(self.csize, cend)
        step = max(1 << 20, (cend - cstart + parts - 1) // parts)
        ranges = [(s, min(cend, s + step)) for s in range(cstart, cend, step)]
        with ThreadPoolExecutor(parts) as ex:
            chunks = list(ex.map(lambda r: self._get(self.data0 + r[0], self.data0 + r[1]), ranges))
        self.fetched += cend - cstart
        return b''.join(chunks), cstart

    def inflate_slice(self, cstart, cend, tag):
        """Returns (path of inflated bytes, info dict) for the compressed slice."""
        data, cstart = self.fetch(cstart, cend)
        sl, out = os.path.join(self.work, f'{tag}.slice'), os.path.join(self.work, f'{tag}.out')
        open(sl, 'wb').write(data)
        res = subprocess.run([self.midflate, 'inflate', sl, out], capture_output=True, text=True)
        os.remove(sl)
        info = json.loads(res.stdout or '{"found":0}')
        info['cstart'] = cstart
        return out, info

    # --- structure -------------------------------------------------------------------------
    def load_directory(self, tail_mb=72):
        cache = os.path.join(self.work, 'dir.npz')
        if os.path.exists(cache):
            d = np.load(cache)
            self.tags = json.loads(str(d['tags']))
            self.offsets, self.counts = d['offsets'], d['counts']
            return
        out, info = self.inflate_slice(self.csize - (tail_mb << 20), self.csize, 'tail')
        assert info['found'] and info['ended'], info
        tail = np.memmap(out, dtype=np.uint8, mode='r')
        base = self.usize - info['out_len']  # tiff offset of tail[0]
        head = self._get(self.data0, self.data0 + 65536)
        import zlib
        first = zlib.decompressobj(-15).decompress(head, 64)
        assert first[:4] == b'II\x2b\x00', 'little-endian BigTIFF expected'
        ifd = struct.unpack('<Q', first[8:16])[0]
        clean = base + info['clean_from']
        assert ifd >= clean, f'tail too short: ifd at {ifd}, clean from {clean}; raise tail_mb'

        def at(off, n):
            assert off >= clean and off + n <= self.usize, (off, n, clean)
            return bytes(tail[off - base: off - base + n])

        count = struct.unpack('<Q', at(ifd, 8))[0]
        sizes = {1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 11: 4, 12: 8, 16: 8, 17: 8, 18: 8}
        fmts = {1: 'B', 3: 'H', 4: 'I', 11: 'f', 12: 'd', 16: 'Q', 17: 'q', 18: 'Q'}
        tags, arrays = {}, {}
        for i in range(count):
            tag, typ, n = struct.unpack('<HHQ', at(ifd + 8 + 20 * i, 12))
            raw = at(ifd + 8 + 20 * i + 12, 8)
            size = sizes.get(typ, 1) * n
            if tag in (324, 325, 273, 279):
                off = struct.unpack('<Q', raw)[0]
                arrays[tag] = np.frombuffer(at(off, size), dtype='<u8' if typ in (16, 18) else '<u4').astype(np.uint64)
                continue
            data = raw[:size] if size <= 8 else at(struct.unpack('<Q', raw)[0], size)
            if typ == 2:
                tags[tag] = data.decode('latin1').rstrip('\0')
            elif typ in fmts:
                vals = struct.unpack('<' + fmts[typ] * n, data)
                tags[tag] = vals[0] if n == 1 else list(vals)
        self.tags = {str(k): v for k, v in tags.items()}
        self.offsets, self.counts = arrays.get(324, arrays.get(273)), arrays.get(325, arrays.get(279))
        np.savez(cache, tags=json.dumps(self.tags), offsets=self.offsets, counts=self.counts)
        del tail
        os.remove(out)


    # --- locating data ---------------------------------------------------------------------
    def _order(self):
        if not hasattr(self, 'order'):
            self.order = np.argsort(self.offsets, kind='stable')  # tiles in file order
            self.soff = self.offsets[self.order].astype(np.int64)
            self.scnt = self.counts[self.order].astype(np.int64)
        return self.order

    def scan(self, cstart, cend, tag):
        """
        Inflate a compressed slice and recognise the tiles in it. Returns a dict
        tile index -> float32 128x128 array for every tile fully inside the trustworthy part,
        after recording an exact (tiff offset, compressed offset) anchor. Empty dict if the slice
        could not be placed (e.g. it only holds identical no-data tiles).
        """
        self._order()
        tw, th = int(self.tags['322']), int(self.tags['323'])
        expect = tw * th * 4
        out, info = self.inflate_slice(cstart, cend, tag)
        if not info.get('found'):
            return {}
        tiles_path = out + '.tiles'
        res = subprocess.run([self.midflate, 'lzwscan', out, str(info['clean_from']), str(expect), tiles_path], capture_output=True, text=True)
        os.remove(out)
        found = np.array([[int(v) for v in line.split()] for line in res.stdout.splitlines()], dtype=np.int64).reshape(-1, 2)
        result = {}
        if len(found) >= 6:
            pos, ln = found[:, 0], found[:, 1]
            # runs of back-to-back streams; place the longest run by its sequence of lengths
            m = min(12, len(ln))
            best = None
            for s0 in range(0, len(ln) - m + 1, max(1, m // 2)):
                if not np.all(pos[s0 + 1:s0 + m] == pos[s0:s0 + m - 1] + ln[s0:s0 + m - 1]):
                    continue
                if len(set(ln[s0:s0 + m].tolist())) < 4:
                    continue  # no-data plateau: not distinctive
                cand = np.flatnonzero(self.scnt[:len(self.scnt) - m] == ln[s0])
                for j in range(1, m):
                    cand = cand[self.scnt[cand + j] == ln[s0 + j]]
                    if len(cand) == 0:
                        break
                if len(cand) == 1:
                    best = (s0, int(cand[0]))
                    break
            if best:
                s0, k0 = best
                t0 = int(self.soff[k0]) - int(pos[s0])  # tiff offset of out[0]
                self.anchors.append((t0, info['cstart'] + info['start_byte']))
                data = np.fromfile(tiles_path, dtype='<f4').reshape(-1, th, tw)
                want = t0 + pos
                k = np.searchsorted(self.soff, want)
                ok = (k < len(self.soff)) & (self.soff[np.minimum(k, len(self.soff) - 1)] == want) & (self.scnt[np.minimum(k, len(self.scnt) - 1)] == ln)
                for i in np.flatnonzero(ok):
                    result[int(self.order[k[i]])] = data[i]
        if os.path.exists(tiles_path):
            os.remove(tiles_path)
        return result

    def _estimate(self, toff):
        """Compressed offset that should hold tiff offset `toff`, from the nearest exact anchor."""
        if not self.anchors:
            return int(toff / self.usize * self.csize), 1 << 62
        t, c = min(self.anchors, key=lambda a: abs(a[0] - toff))
        return int(c + (toff - t) * self.ratio), abs(toff - t)

    def read_tiles(self, wanted, log=print):
        """wanted: iterable of tile indices. Returns dict index -> array."""
        self._order()
        self.ratio = getattr(self, 'ratio', 0.968)
        have = {}
        todo = sorted(set(int(i) for i in wanted), key=lambda i: int(self.offsets[i]))
        guard = 0
        while todo and guard < 4000:
            guard += 1
            first = todo[0]
            t_first = int(self.offsets[first])
            # extend over wanted tiles that sit close together in the file
            t_last = t_first
            for i in todo:
                o = int(self.offsets[i])
                if o - t_first > (6 << 20):
                    break
                t_last = o + int(self.counts[i])
            est, dist = self._estimate(t_first)
            if dist > (4 << 20):
                # far from anything known: small probe to learn the local mapping, then retry
                got = self.scan(est - (256 << 10), est + (1 << 20), 'probe')
                if not got:
                    self.anchors_miss = getattr(self, 'anchors_miss', 0) + 1
                    self._nudge = getattr(self, '_nudge', 0) + (3 << 20)
                    got = self.scan(est + self._nudge, est + self._nudge + (2 << 20), 'probe')
                if len(self.anchors) >= 2:
                    a = sorted(self.anchors, key=lambda a: abs(a[0] - t_first))[:2]
                    if abs(a[0][0] - a[1][0]) > (8 << 20):
                        r = (a[0][1] - a[1][1]) / (a[0][0] - a[1][0])
                        if 0.2 < r < 1.01:
                            self.ratio = r
                new = {i: v for i, v in got.items() if i in todo}
                have.update(new)
                todo = [i for i in todo if i not in have]
                continue
            lead = (384 << 10) + int(dist * 0.02)
            got = self.scan(est - lead, est + int((t_last - t_first) * 1.02) + (192 << 10) + int(dist * 0.02), 'run')
            new = {i: v for i, v in got.items() if i in todo}
            have.update(new)
            before = len(todo)
            todo = [i for i in todo if i not in have]
            if len(todo) == before and first in todo:
                # nothing gained: widen once around a fresh small probe next to the target
                self.scan(est - (1 << 20), est + (1 << 20), 'probe')
                self._stuck = getattr(self, '_stuck', 0) + 1
                if self._stuck > 60:
                    raise IOError(f'cannot locate tile {first}')
            if guard % 10 == 0:
                log(f'  {len(have)} tiles, {len(todo)} left, fetched {self.fetched >> 20} MB, ratio {self.ratio:.4f}')
        return have

    def read_window(self, e0, n0, e1, n1, log=print):
        """Raster window covering easting e0..e1, northing n0..n1 (n1 > n0). Returns (array[rows, cols], west, north)."""
        tw, th = int(self.tags['322']), int(self.tags['323'])
        width = int(self.tags['256'])
        tie = self.tags['33922']
        west0, north0 = tie[3], tie[4]
        c0, c1 = int((e0 - west0) // tw), int((e1 - west0) // tw)
        r0, r1 = int((north0 - n1) // th), int((north0 - n0) // th)
        across = (width + tw - 1) // tw
        wanted = [r * across + c for r in range(r0, r1 + 1) for c in range(c0, c1 + 1)]
        log(f'window: tile rows {r0}..{r1}, cols {c0}..{c1} -> {len(wanted)} tiles')
        tiles = self.read_tiles(wanted, log)
        out = np.full(((r1 - r0 + 1) * th, (c1 - c0 + 1) * tw), np.nan, dtype=np.float32)
        for idx, arr in tiles.items():
            r, c = divmod(idx, across)
            out[(r - r0) * th:(r - r0 + 1) * th, (c - c0) * tw:(c - c0 + 1) * tw] = arr
        return out, west0 + c0 * tw, north0 - r0 * th


def utm34(lat, lon):
    """ETRS89 / UTM zone 34N (EPSG:3046) easting, northing for arrays of degrees."""
    a, f, k0, lon0 = 6378137.0, 1 / 298.257222101, 0.9996, np.radians(21.0)
    n = f / (2 - f)
    A = a / (1 + n) * (1 + n * n / 4 + n ** 4 / 64)
    al = (n / 2 - 2 * n * n / 3 + 5 * n ** 3 / 16, 13 * n * n / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240)
    phi, lam = np.radians(lat), np.radians(lon) - lon0
    s = 2 * np.sqrt(n) / (1 + n)
    t = np.sinh(np.arctanh(np.sin(phi)) - s * np.arctanh(s * np.sin(phi)))
    xi, eta = np.arctan2(t, np.cos(lam)), np.arctanh(np.sin(lam) / np.sqrt(1 + t * t))
    E = 500000 + k0 * A * (eta + sum(al[j] * np.cos(2 * (j + 1) * xi) * np.sinh(2 * (j + 1) * eta) for j in range(3)))
    N = k0 * A * (xi + sum(al[j] * np.sin(2 * (j + 1) * xi) * np.cosh(2 * (j + 1) * eta) for j in range(3)))
    return E, N


if __name__ == '__main__':
    url, member, work, midflate = sys.argv[1:5]
    t = RemoteTiff(url, member, work, midflate)
    t0 = time.time()
    t.load_directory()
    print('fetched MB', t.fetched >> 20, 'in', round(time.time() - t0), 's')
    print({k: (v if not isinstance(v, list) or len(v) < 20 else f'list[{len(v)}]') for k, v in t.tags.items()})
    print('tiles', len(t.offsets), 'offsets', t.offsets[:4], t.offsets[-2:], 'counts', t.counts[:6], 'median', int(np.median(t.counts)))
    gaps = (t.offsets[1:].astype(np.int64) - (t.offsets[:-1] + t.counts[:-1]).astype(np.int64))
    print('contiguous in index order:', float((gaps == 0).mean()), 'gap values', np.unique(gaps)[:8])
