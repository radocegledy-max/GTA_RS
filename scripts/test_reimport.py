"""Small integration fixture for the mounted Drive reimport (no user photos)."""
import contextlib
import hashlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile, ZIP_DEFLATED

import laspy
import numpy as np
import bake_lidar_facades as walls
import reimport_city as city
from reimport_city import tiles


def wall_fixture():
    wall = next(w for w in walls.load_walls() if w['b_idx']==6082 and w['seg']>5)
    u,v = np.meshgrid(np.linspace(.01, wall['seg']-.01, 420), np.linspace(.02,wall['h']-.02,150))
    x,z = wall['x0']+wall['tx']*u.ravel(),wall['z0']+wall['tz']*u.ravel()
    x,z = np.r_[x,x], np.r_[z,z]
    elev = np.r_[tiles.dem_height_vec(x[:v.size],z[:v.size]), wall['y0']-.14+v.ravel()] + 209.08
    las = laspy.create(point_format=3,file_version='1.2')
    las.header.scales=np.full(3,.001)
    las.x,las.y=tiles._T_W2K.transform(tiles.ORIGIN_LON+x/tiles.M_LON,tiles.ORIGIN_LAT-z/tiles.M_LAT)
    las.z=elev
    las.red=las.green=las.blue=np.full(len(x),115,dtype=np.uint16)
    buf=io.BytesIO()
    las.write(buf)
    return wall['key'],buf.getvalue()


class ImportTest(unittest.TestCase):
    def test_project_scoped_derivatives(self):
        merged='RS_zapad/PointPair/manual_aligned_20260505140145.las'
        other='Other/POINTPAIR/MANUAL_ALIGNED_20260505140145.LAZ'
        with tempfile.TemporaryDirectory() as tmp:
            src,out=Path(tmp)/'sources',Path(tmp)/'work'
            src.mkdir()
            path=src/'RS_zapad.zip'
            originals=[f'RS_zapad/scan{i}/scan{i}.las' for i in range(12)]
            with ZipFile(path,'w') as archive:
                for n in [merged,other,*originals]:
                    archive.writestr(n,b'catalog only')
                archive.writestr('RS_zapad/scan0/scan0.laz',b'other format')
                archive.writestr('RS_zapad/scan0/project_data/poses.csv',b'')
                archive.writestr('RS_zapad/scan0/project_data/gnss.csv',b'')
            report,jobs=city.inventory(src,out,{})
            info=report['sources'][path.name]
            self.assertCountEqual([j['name'] for j in jobs[:-1]],originals)
            self.assertEqual(jobs[-1]['name'],other)  # unrelated project, no originals
            self.assertEqual(jobs[0]['sidecars'],['RS_zapad/scan0/project_data/poses.csv',
                                                  'RS_zapad/scan0/project_data/gnss.csv'])
            self.assertEqual(info['skipped'][merged]['originals'],12)
            self.assertEqual(info['skipped']['RS_zapad/scan0/scan0.laz']['status'],'alternate')
            self.assertCountEqual(info['clouds'],[*info['selected'],*info['skipped']])
            self.assertTrue(all(s['reason'] for s in info['skipped'].values()))

    def test_missing_trajectory_still_fails_without_replacement(self):
        # Exercise the actual LAS header and validation, with no network access.
        local=laspy.create(point_format=3,file_version='1.2')
        local.x=local.y=local.z=np.array([5.0])
        buf=io.BytesIO()
        local.write(buf)
        merged='PointPair/manual_aligned_1.las'
        for original in (None,'recording.las'):
            with self.subTest(original=original), tempfile.TemporaryDirectory() as tmp:
                src,out=Path(tmp)/'sources',Path(tmp)/'work'
                folder=src/'west'
                (folder/'PointPair').mkdir(parents=True)
                (folder/merged).write_bytes(buf.getvalue())
                if original:
                    (folder/original).write_bytes(buf.getvalue())
                with self.assertRaisesRegex(RuntimeError,'Chýba trajektória'):
                    city.run(src,out,{'west':None})
                progress=json.loads((out/'progress.json').read_text())
                self.assertFalse(progress['complete'])
                self.assertEqual(progress['total'],1)
                self.assertIn('west/'+(original or merged),progress['errors'])
                self.assertEqual('west/'+merged in progress['skipped'],bool(original))

    def test_outlying_kurinec_is_lossless_and_separate(self):
        las = laspy.create(point_format=3, file_version='1.2')
        las.header.scales=np.full(3,.001)
        i=np.arange(128)
        las.x,las.y=tiles._T_W2K.transform(tiles.ORIGIN_LON+(i-350)/tiles.M_LON,
                                         tiles.ORIGIN_LAT-(3700+i)/tiles.M_LAT)
        las.z=232.+i/100
        las.red,las.green,las.blue=i,i*3,i*9
        las.intensity=i*17
        with tempfile.TemporaryDirectory() as tmp:
            src,out=Path(tmp)/'sources',Path(tmp)/'work'
            root=src/'RS_obi'/'kurinec_skuska_20'
            root.mkdir(parents=True)
            side=root/'project_data'
            side.mkdir()
            for f in ('poses.csv','gnss.csv'):
                (side/f).write_text('test-'+f)
            file=root/'kurinec_skuska_20_test.las'
            las.write(file)
            _,raw=wall_fixture()
            west=src/'RS_zapad'
            west.mkdir()
            (west/'west.las').write_bytes(raw)
            with contextlib.redirect_stdout(io.StringIO()):
                result=city.run(src,out,{})
            self.assertTrue(result['terrainComplete'])
            self.assertFalse(result['complete'])
            self.assertEqual(len(result['scans']),1)
            self.assertEqual(len(result['outside']),1)
            token,record=next(iter(result['outside'].items()))
            self.assertEqual(record['points'],len(i))
            self.assertGreater(record['rawBounds'][1],tiles.SCAN_BOUNDS[3])
            self.assertFalse((out/'parts'/(token+'.zip')).exists())
            saved=out/'Mimo_terenu'/token
            restored=laspy.read(saved/'points.laz')
            self.assertEqual(restored.points.array.tobytes(),las.points.array.tobytes())
            self.assertEqual((saved/'poses.csv').read_bytes(),(side/'poses.csv').read_bytes())
            with patch.object(city,'compile_scan',side_effect=AssertionError):
                self.assertEqual(city.run(src,out,{}),result)
            (saved/'points.laz').write_bytes(b'truncated')
            with contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(city.run(src,out,{}),result)
            name=str(file.relative_to(src/'RS_obi'))
            job=dict(name=name,bytes=file.stat().st_size,sidecars=[None,None])
            with city.reads(src/'RS_obi') as read:
                for reason in ('Chýba trajektória', f'{file.name}: no points inside terrain {tiles.SCAN_BOUNDS}, raw bounds [0, 0, 10, 10]'):
                    with patch.object(city,'compile_scan',side_effect=ValueError(reason)), self.assertRaises(ValueError):
                        city.compile_or_preserve(read,job,out/'parts'/'invalid.zip')

    def test_indoor_capture_stays_local_until_georeferenced(self):
        las = laspy.create(point_format=3, file_version='1.2')
        i = np.arange(93)
        las.x,las.y,las.z = i/10, i/100, 4-i/32
        las.intensity = i*19
        with tempfile.TemporaryDirectory() as tmp:
            src,out=Path(tmp)/'sources',Path(tmp)/'work'
            root=src/'survey'/'indoor'
            side=root/'project_data'
            side.mkdir(parents=True)
            (side/'poses.csv').write_text('1700000000,1,1,1\n1700000001,2,2,2\n')
            (side/'gnss.csv').write_text('1700000001,0,0,0,0,0,0\n')
            las.write(root/'map.las')
            _,raw=wall_fixture()
            west=src/'RS_zapad'
            west.mkdir()
            (west/'west.las').write_bytes(raw)
            for _ in range(2):
                with contextlib.redirect_stdout(io.StringIO()):
                    result=city.run(src,out,{})
                self.assertTrue(result['processed'])
                self.assertFalse(result['terrainComplete'])
                self.assertFalse(result['complete'])
                self.assertEqual(len(result['scans']),1)
                self.assertEqual(len(result['unlocated']),1)
                token,record=next(iter(result['unlocated'].items()))
                self.assertIsNone(record['rawBounds'])
                self.assertEqual(record['coordinates'],'scanner-local')
                where=out/'Bez_polohy'/token
                self.assertEqual(laspy.read(where/'points.laz').points.array.tobytes(),
                                 las.points.array.tobytes())
                self.assertFalse((out/'parts'/(token+'.zip')).exists())
                for f in ('poses.csv','gnss.csv'):
                    self.assertEqual((side/f).read_bytes(),(where/f).read_bytes())

    def test_roundtrip(self):
        wall, raw = wall_fixture()
        with tempfile.TemporaryDirectory() as tmp:
            src=Path(tmp)/'RS_notebook'
            src.mkdir()
            out=Path(tmp)/'work'
            path=src/'RS_zapad.zip'
            merged='pro/PointPair/manual_aligned_20260505140145.las'
            with ZipFile(path,'w',ZIP_DEFLATED) as z:
                z.writestr('pro/RS_cerencany_test.las',raw)
                z.writestr(merged,b'derivative must not be compiled')
                z.writestr('pro/perspective/images/camera_0/A.jpg',b'index only')
            data=path.read_bytes()
            expected={path.name:len(data)}
            with self.assertRaises(ValueError):
                city.inventory(src,out,{'other.zip':22})
            with contextlib.redirect_stdout(io.StringIO()):
                result=city.run(src,out,expected)
            self.assertTrue(result['complete'])
            self.assertEqual(result['total'],1)
            self.assertEqual(result['skipped'][path.name+'/'+merged]['status'],'derived')
            self.assertEqual(result['readBytes'][path.name], len(data))
            self.assertIn(wall,next(iter(result['scans'].values()))['westWalls'])
            for label in ('Sobotka','Mesto'):
                bundle=out/result['exports'][label]
                buf=io.BytesIO()
                for name, sha in json.loads((bundle/'sha256.json').read_text()).items():
                    chunk=(bundle/name).read_bytes()
                    self.assertEqual(hashlib.sha256(chunk).hexdigest(),sha)
                    buf.write(chunk)
                with ZipFile(buf) as z:
                    manifest=json.loads(z.read('public/scan-tiles/index.json'))
                    self.assertEqual(manifest['scanBounds'],list(tiles.SCAN_BOUNDS))
                    self.assertGreater(manifest['totalSurfels'],300)
                    self.assertIn(wall,json.loads(z.read('public/data/rs-scan-facades.json'))['facades'])
            with patch.object(city,'compile_scan',side_effect=AssertionError), patch.object(city,'export',side_effect=AssertionError):
                self.assertEqual(result,city.run(src,out,expected))
            self.assertEqual(path.read_bytes(),data)
            info=json.loads((out/'inventory.json').read_text())['sources'][path.name]
            self.assertEqual(info['photos'],1)
            path.write_bytes(data+b'changed')
            with self.assertRaises(ValueError):
                city.full_read(path,out,info)

if __name__=='__main__':
    unittest.main()
