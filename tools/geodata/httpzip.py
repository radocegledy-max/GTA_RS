"""Read single members out of a huge remote ZIP with HTTP Range requests (no full download)."""
import io
import zipfile
import requests


class HttpFile(io.RawIOBase):
    def __init__(self, url, block=4 << 20):
        self.url = url
        self.session = requests.Session()
        self.session.headers['User-Agent'] = 'geodata-fetch/1.0'
        head = self.session.head(url, timeout=60)
        head.raise_for_status()
        self.size = int(head.headers['Content-Length'])
        self.pos = 0
        self.block = block
        self.cache = {}
        self.fetched = 0

    def seekable(self):
        return True

    def readable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, offset, whence=0):
        self.pos = offset if whence == 0 else self.pos + offset if whence == 1 else self.size + offset
        return self.pos

    def _range(self, start, end):
        for attempt in range(5):
            try:
                r = self.session.get(self.url, headers={'Range': f'bytes={start}-{end - 1}'}, timeout=180)
                if r.status_code == 206 and len(r.content) == end - start:
                    self.fetched += len(r.content)
                    return r.content
            except requests.RequestException:
                pass
        raise IOError(f'range {start}-{end} failed')

    def read(self, n=-1):
        if n < 0:
            n = self.size - self.pos
        n = min(n, self.size - self.pos)
        if n <= 0:
            return b''
        start, end = self.pos, self.pos + n
        if n > self.block:  # large sequential read: one request, no caching
            data = self._range(start, end)
        else:
            out = []
            b = start // self.block
            while b * self.block < end:
                if b not in self.cache:
                    if len(self.cache) > 16:
                        self.cache.pop(next(iter(self.cache)))
                    self.cache[b] = self._range(b * self.block, min((b + 1) * self.block, self.size))
                blk = self.cache[b]
                lo = max(start, b * self.block) - b * self.block
                hi = min(end, (b + 1) * self.block) - b * self.block
                out.append(blk[lo:hi])
                b += 1
            data = b''.join(out)
        self.pos = end
        return data

    def readinto(self, buf):
        data = self.read(len(buf))
        buf[:len(data)] = data
        return len(data)


def open_zip(url):
    f = HttpFile(url)
    return zipfile.ZipFile(io.BufferedReader(f, buffer_size=1 << 20)), f
