"""Synthetic split Colab export. All writes stay in a private temporary directory."""
import gzip
import hashlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

import numpy as np

import merge_west_tiles as west


def fixture(keys, shade):
    files, tiles, cells = {}, [], []
    for gx, gz in keys:
        name = f't_{gx}_{gz}'
        x, z = np.meshgrid(np.arange(20), np.arange(15))
        xyz = np.array([gx*80+.11+x.ravel()*.22, np.full(x.size, 3.07), gz*80+.11+z.ravel()*.22])
        lower = xyz.min(axis=1)
        span = np.maximum(.001, xyz.max(axis=1)-lower)
        q = np.rint((xyz-lower[:, None])/span[:, None]*65535).astype('<u2')
        deltas = np.diff(q, prepend=np.zeros((3, 1), dtype='<u2'), axis=1)
        header = west.HEADER.pack(b'SRF1', x.size, *lower, *span, .22)
        files[name+'.srf.gz'] = gzip.compress(header+deltas.tobytes()+bytes([shade])*4*x.size, mtime=0)
        tiles.append(dict(id=name, file=name+'.srf.gz', gx=gx, gz=gz, cx=gx*80+40, cz=gz*80+40,
                          minY=3.07, maxY=3.07, vs=.22, n=x.size, bytes=len(files[name+'.srf.gz'])))
        cells.append([gx*8, gz*8])
    # Deliberately different overview for the west export. Keep the existing one.
    files['overview.srf.gz'] = bytes([shade])*10
    manifest = dict(version=1, tileSize=80, covCell=10, tiles=tiles, cov=cells,
                    overview=dict(file='overview.srf.gz', vs=.70, n=5, bytes=10),
                    totalSurfels=sum(t['n'] for t in tiles), totalBytes=sum(map(len, files.values())))
    return manifest, files


class MergeWestTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.city, self.source = Path(tmp.name)/'scan-tiles', Path(tmp.name)/'export'
        self.city.mkdir()
        self.source.mkdir()
        self.old, files = fixture([(-25, 1), (-27, -3)], 71)
        for name, data in files.items():
            (self.city/name).write_bytes(data)
        (self.city/'index.json').write_text(json.dumps(self.old))
        self.index, self.files = fixture([(-26, -1), (-27, -3), (-25, 2), (-31, 1)], 96)
        self.index['scanBounds'] = west.BOUNDS
        self.before = self.snapshot()

    def snapshot(self):
        return {p.name: p.read_bytes() for p in self.city.iterdir()}

    def bundle(self):
        stream = io.BytesIO()
        with ZipFile(stream, 'w') as archive:
            for name, data in self.files.items():
                archive.writestr(west.PREFIX+name, data)
            archive.writestr(west.PREFIX+'index.json', json.dumps(self.index))
        # Split in the middle of SRF data and across the ZIP central directory.
        data = stream.getvalue()
        sums = {}
        for i, part in enumerate((data[:91], data[91:-43], data[-43:]), 1):
            name = f'GTA_RS.zip.{i:04d}'
            sums[name] = hashlib.sha256(part).hexdigest()
            (self.source/name).write_bytes(part)
        (self.source/'sha256.json').write_text(json.dumps(sums))

    def test_only_new_west_dry_run_apply_and_rerun(self):
        self.bundle()
        plan = west.merge(self.source, self.city)
        self.assertEqual(self.snapshot(), self.before)
        self.assertFalse(plan['applied'])
        self.assertEqual(plan['addedTiles'], 2)
        self.assertEqual(plan['addedSurfels'], 600)
        self.assertEqual(plan['addedCells'], 2)
        self.assertEqual(west.merge(self.source, self.city, True), dict(plan, applied=True))
        after = self.snapshot()
        for name, data in self.before.items():
            if name != 'index.json':
                self.assertEqual(after[name], data)
        self.assertEqual(set(after)-set(self.before), {'t_-26_-1.srf.gz', 't_-31_1.srf.gz'})
        index = json.loads(after['index.json'])
        self.assertEqual(index['overview'], self.old['overview'])
        self.assertEqual(index['tiles'][:2], self.old['tiles'])
        self.assertEqual(index['cov'], [[-248, 8], [-216, -24], [-208, -8], [-200, 8]])
        self.assertEqual(index['totalSurfels'], 1200)
        self.assertEqual(index['totalBytes'], sum(len(v) for k,v in after.items() if k != 'index.json'))
        self.assertEqual(west.merge(self.source, self.city, True)['addedTiles'], 0)
        self.assertEqual(after, self.snapshot())

    def test_corrupt_or_missing_part(self):
        self.bundle()
        part = self.source/'GTA_RS.zip.0002'
        part.write_bytes(b'wrong')
        with self.assertRaisesRegex(ValueError, 'SHA-256'):
            west.merge(self.source, self.city, True)
        part.unlink()
        with self.assertRaisesRegex(ValueError, 'complete'):
            west.merge(self.source, self.city, True)
        self.assertEqual(self.before, self.snapshot())

    def test_bad_tile_metadata_or_payload(self):
        for fault in ('name', 'duplicate', 'bounds', 'totals', 'coverage', 'gzip', 'position'):
            with self.subTest(fault=fault):
                self.index, self.files = fixture([(-26, -1), (-31, 1)], 96)
                self.index['scanBounds'] = west.BOUNDS
                tile = self.index['tiles'][-1]
                if fault == 'name':
                    tile['file'] = '../other'
                elif fault == 'duplicate':
                    self.index['tiles'].append(tile)
                elif fault == 'bounds':
                    self.index['scanBounds'] = [-2016]*4
                elif fault == 'totals':
                    self.index['totalBytes'] += 3
                elif fault == 'coverage':
                    self.index['cov'][-1][1] += 1
                elif fault == 'gzip':
                    self.files[tile['file']] = self.files[tile['file']][:-4]+b'xxxx'
                elif fault == 'position':
                    wrong = self.files[self.index['tiles'][0]['file']]
                    self.index['totalBytes'] += len(wrong)-tile['bytes']
                    tile['bytes'] = len(wrong)
                    self.files[tile['file']] = wrong
                self.bundle()
                with self.assertRaises((ValueError, gzip.BadGzipFile)):
                    west.merge(self.source, self.city, True)
                self.assertEqual(self.before, self.snapshot())

    def test_failed_publication_rollback_and_existing_unindexed_file(self):
        self.bundle()
        with patch.object(west.os, 'replace', side_effect=OSError('interrupted')):
            with self.assertRaises(OSError):
                west.merge(self.source, self.city, True)
        self.assertEqual(self.before, self.snapshot())
        (self.city/'t_-31_1.srf.gz').write_bytes(b'do not replace')
        before = self.snapshot()
        with self.assertRaisesRegex(ValueError, 'Unindexed'):
            west.merge(self.source, self.city, True)
        self.assertEqual(before, self.snapshot())


if __name__ == '__main__':
    unittest.main()
