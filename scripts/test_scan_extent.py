"""Regression tests for the full terrain LAS import. Run python -B scripts/test_scan_extent.py."""
import contextlib
import gzip
import io
import json
from pathlib import Path
import struct
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import laspy
import numpy as np

import build_scan_surfels as tiles


ROOT = Path(tiles.ROOT)


class ScanExtentTest(unittest.TestCase):
    def test_sobotka_coverage_and_limits(self):
        self.assertEqual(tiles.SCAN_BOUNDS, (-3276, -2016, 2016, 2205))
        plans = json.loads((ROOT / "src/data/sobotka.json").read_text())
        x, z = np.asarray([p for b in plans for p in b["p"]]).T
        # All footprint vertices have room for a further 80 m context tile.
        for dx in (-80, 80):
            for dz in (-80, 80):
                self.assertTrue(tiles.in_scan_bounds(x + dx, z + dz).all())
        self.assertTrue(tiles.in_scan_bounds(-3276, -2016))
        self.assertTrue(tiles.in_scan_bounds(2016, 2205))
        for x, z in [(-3276.1, 0), (2016.1, 0), (0, -2016.1), (0, 2205.1)]:
            self.assertFalse(tiles.in_scan_bounds(x, z))

    def test_runtime_heights(self):
        # Exercise every sample and off-grid checks across both seams, including
        # the garage grades. Use the actual runtime as the independent oracle.
        x, z = np.meshgrid(np.arange(-3276, 2017, 31.5), np.arange(-2016, 2206, 31.5))
        checks = [(-3217, 2190), (-2701, -510), (-2401, 500), (-2150, 2016.01),
                  (-2051, -54), (-2016.01, -54), (-2015.99, -54), (-1938, -113),
                  (-603, 170), (-311, -65), (0, 0), (2000, 2100)]
        coords = np.vstack([np.column_stack([x.ravel(), z.ravel()]), checks])
        js = """
          import {readFileSync} from 'node:fs';
          import {DemField} from './src/engine/dem.js';
          const dem = new DemField(JSON.parse(readFileSync('public/data/rimavska-sobota-dem.json')));
          const coords = JSON.parse(readFileSync(0));
          console.log(JSON.stringify(coords.map(([x,z]) => dem.heightAt(x,z))));
        """
        expected = subprocess.check_output(["node", "--input-type=module", "-e", js],
                                           input=json.dumps(coords.tolist()), cwd=ROOT, text=True)
        np.testing.assert_allclose(tiles.dem_height_vec(*coords.T), json.loads(expected),
                                   atol=1e-8, rtol=0)

    def test_datum_ignores_outside_samples(self):
        sx = np.repeat([-4000., -2011., -2610., 0.], [1000, 100, 100, 100])
        sz = np.full_like(sx, -510.)
        sy = tiles.dem_height_vec(sx, sz) + 209.08
        sy[:1000] = 100
        sy[-1] = np.nan
        self.assertAlmostEqual(tiles.calibrate_datum(sx, sy, sz), 209.08 - .18)
        self.assertAlmostEqual(tiles.calibrate_datum(sx, sy, sz, surface=.14), 209.08 - .14)
        with self.assertRaises(ValueError):
            tiles.calibrate_datum(sx[:100], sy[:100], sz[:100])

    def test_end_to_end_las(self):
        # Small gridded surfaces west of the old hard clip, across both sides
        # of its seam, at the centre, and in the southern extension.
        sites = [(-3273, -513), (-2701, -513), (-2009, -113), (-1990, -113),
                 (-313, -65), (1830, 2115)]
        dx, dz = np.meshgrid(np.arange(20) * .3, np.arange(20) * .3)
        xs, zs = np.vstack([np.column_stack([x + dx.ravel(), z + dz.ravel()])
                            for x, z in sites]).T
        # Duplicate each return to keep the roof test independent of the
        # isolated-voxel rejection filter, and place a second layer 6 m up.
        xs, zs = np.tile(xs, 4), np.tile(zs, 4)
        ys = tiles.dem_height_vec(xs, zs) + 209.08
        ys[len(ys)//2:] += 6.
        count = len(xs)
        xs = np.r_[np.full(4000, -3600.), xs, -2700., -2700., -2700.]
        zs = np.r_[np.full(4000, -513.), zs, -510., -510., -510.]
        ys = np.r_[np.full(4000, 100.), ys, 150., 330., 240.]
        east, north = tiles._T_W2K.transform(tiles.ORIGIN_LON + xs / tiles.M_LON,
                                              tiles.ORIGIN_LAT - zs / tiles.M_LAT)
        las = laspy.create(point_format=3, file_version="1.2")
        las.header.scales = np.full(3, .001)
        las.x, las.y, las.z = east, north, ys
        colour = np.full(len(xs), 120, dtype=np.uint16)
        colour[-1] = 0
        las.red, las.green, las.blue = colour, colour, colour

        with tempfile.TemporaryDirectory() as tmp, contextlib.redirect_stdout(io.StringIO()), \
                patch.object(tiles, "ACC_DIR", str(Path(tmp) / "acc")), \
                patch.object(tiles, "OUT_DIR", str(Path(tmp) / "tiles")):
            src = Path(tmp) / "grid.las"
            las.write(src)
            # Simulate the first four full LAS chunks being outside the map.
            chunks = laspy.LasReader.chunk_iterator
            with patch.object(laspy.LasReader, "chunk_iterator", lambda r, n: chunks(r, 1000)):
                info = tiles.ingest_las(src)
            self.assertEqual(info["points"], count + 4003)
            self.assertEqual(info["kept"], count)
            self.assertEqual(info["westPoints"], count // 2)
            self.assertAlmostEqual(info["datumOffset"], 209.08 - .18, delta=.01)
            self.assertAlmostEqual(info["rawBounds"][0], -3600, delta=.01)
            self.assertAlmostEqual(info["keptBounds"][0], -3273, delta=.01)
            tiles.finalize_tiles()
            root = Path(tiles.OUT_DIR)
            report = json.loads((root / "index.json").read_text())
            self.assertEqual(tuple(report["scanBounds"]), tiles.SCAN_BOUNDS)
            self.assertEqual(report["totalSurfels"], count // 2)
            self.assertTrue(any(x < -270 and z < 0 for x, z in report["cov"]))
            self.assertGreater(report["overview"]["n"], 0)
            for item in report["tiles"]:
                with gzip.open(root / item["file"]) as f:
                    magic, n, *bounds = struct.unpack("<4sI7f", f.read(36))
                    self.assertEqual(magic, b"SRF1")
                    delta = np.frombuffer(f.read(6*n), "<u2").reshape(3, n)
                x, y, z = [lo + np.cumsum(d, dtype=np.uint16) * (span / 65535)
                           for d, lo, span in zip(delta, bounds[:3], bounds[3:6])]
                above = y - tiles.dem_height_vec(x, z)
                self.assertAlmostEqual(np.median(above[above < 3]), .18, delta=.12)
                self.assertAlmostEqual(np.median(above[above > 3]), 6.18, delta=.12)


if __name__ == "__main__":
    unittest.main()
