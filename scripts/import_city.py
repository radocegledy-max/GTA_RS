"""Compile XGRIDS originals on a mounted Drive. No changes to the source files."""
import argparse
import hashlib
import json
import shutil
import tempfile
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

import numpy as np
import bake_lidar_facades as walls
import build_scan_surfels as tiles


def projects(names):
    # Prefer the processed LAS to the local SLAM cloud from the same recording.
    lookup = {name.lower(): name for name in names}
    found = {}
    for name in names:
        path = Path(name)
        if path.suffix.lower() not in ('.las', '.laz'):
            continue
        base = path.parent
        for parent in path.parents:
            poses = str(parent / 'project_data/poses.csv').lower()
            if poses in lookup:
                base = parent
                break
        key = str(base / (base.name if path.stem.lower() == 'map' else path.stem)).lower()
        found.setdefault(key, []).append(name)
    for key, candidates in sorted(found.items()):
        name = min(candidates, key=lambda x: (Path(x).stem.lower() == 'map', x))
        prefix = Path(key).parent / 'project_data'
        yield name, [lookup.get(str(prefix / f)) for f in ('poses.csv', 'gnss.csv')]


def compile_scan(read, name, sidecars, target):
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        las = work / Path(name).name
        read(name, las)
        kwargs = {}
        with tiles.laspy.open(las) as reader:
            x, y, _ = reader.header.mins
        if not (-400000 < x < -300000 and -1350000 < y < -1200000):
            if not all(sidecars):
                raise ValueError(f'Chýba trajektória pre {name}')
            poses, gnss = work / 'poses.csv', work / 'gnss.csv'
            read(sidecars[0], poses)
            read(sidecars[1], gnss)
            R, t = tiles.solve_kabsch_from_gnss_csv(poses, gnss)
            transform = work / 'transform.json'
            transform.write_text(json.dumps(dict(R=R.tolist(), t=t.tolist())))
            kwargs['kabsch_json'] = transform
        acc = work / 'acc'
        tiles.ACC_DIR = walls.WALL_CACHE = str(acc)
        stats = tiles.ingest_las(las, **kwargs)
        if not any(acc.glob('t_*.npz')):
            raise ValueError(f'Mimo mapy alebo bez farieb: {name}')
        # Tile road plane is 18 cm above the DEM, model thresholds are 14 cm.
        walls.bake_from_las(las, datum_offset=stats['datumOffset'] + .04, **kwargs)
        stats['walls'] = sorted(p.stem[2:] for p in acc.glob('w_*.npz'))
        partial = target.with_suffix('.partial')
        with ZipFile(partial, 'w', ZIP_DEFLATED, compresslevel=2) as z:
            for file in acc.glob('*.npz'):
                z.write(file, file.name)
        partial.replace(target)
        return stats


def merge(parts, acc):
    for part in parts:
        # Keep thousands of small random seeks off Drive's mounted ZIP.
        with tempfile.TemporaryFile() as local:
            with part.open('rb') as src:
                shutil.copyfileobj(src, local, 4 << 20)
            with ZipFile(local) as z:
                merge_archive(z, acc)


def merge_archive(z, acc):
    for name in z.namelist():
        dest = acc / Path(name).name
        with z.open(name) as src:
            if not dest.exists():
                with dest.open('wb') as out:
                    shutil.copyfileobj(src, out)
                continue
            with np.load(src) as a, np.load(dest) as b:
                if name.startswith('t_'):
                    keys, inv = np.unique(np.r_[a['vk'], b['vk']], return_inverse=True)
                    data = dict(vk=keys)
                    for k in ('sr','sg','sb','cnt'):
                        data[k] = np.bincount(inv, weights=np.r_[a[k], b[k]]).astype(a[k].dtype)
                else:
                    data = dict(pw=a['pw'], ph=a['ph'])
                    for k in ('sr','sg','sb','cnt'):
                        data[k] = a[k] + b[k]
            np.savez(dest, **data)


def recipe():
    """A clipped part can never satisfy a reimport with a different extent or terrain."""
    root = Path(tiles.ROOT)
    digest = hashlib.sha256()
    for path in [Path(__file__), Path(tiles.__file__), Path(walls.__file__),
                 Path(tiles.OSM_PATH), Path(tiles.DEM_PATH), Path(walls.BLD_PATH),
                 root/'public/data/rs-city-audit.json',
                 *(root/'src/data'/f'{n}.json' for n in ('sobotka','sobotka-dem','south-dem','garage-grade'))]:
        digest.update(path.read_bytes())
    return digest.hexdigest()


def run(source, output):
    output.mkdir(parents=True, exist_ok=True)
    parts, errors = [], []
    revision = recipe()

    def process(names, read, label, version):
        jobs = list(projects(names))
        if not jobs:
            errors.append(f'{label}: bez LAS/LAZ')
        for name, csv in jobs:
            token = hashlib.sha256(f'{revision}/{label}/{version}/{name}'.encode()).hexdigest()[:24]
            part = output / (token + '.zip')
            try:
                if not part.exists():
                    compile_scan(read, name, csv, part)
                parts.append(part)
            except Exception as exc:
                errors.append(f'{label}/{name}: {exc}')
                print(errors[-1], flush=True)

    for folder in sorted(source.iterdir()):
        if folder.is_dir() and folder.resolve() != output.resolve():
            names = [str(p.relative_to(folder)) for p in folder.rglob('*')
                     if p.suffix.lower() in ('.las','.laz','.csv')]
            version = [(n, (folder/n).stat().st_mtime_ns) for n in sorted(names)]
            process(names, lambda n, dst: shutil.copyfile(folder/n, dst), folder.name, version)
    for archive in sorted(p for p in source.iterdir() if p.suffix.lower() == '.zip'):
        try:
            with ZipFile(archive) as z:
                def read(name, dst):
                    with z.open(name) as src, dst.open('wb') as out:
                        shutil.copyfileobj(src, out, 4 << 20)
                process(z.namelist(), read, archive.name, archive.stat().st_mtime_ns)
        except Exception as exc:
            errors.append(f'{archive.name}: {exc}')
    if errors or not parts:
        raise RuntimeError('\n'.join(errors) or 'Nenašli sa skeny')
    export(parts, output)


def recover(source, output):
    parts = []
    seen = set()
    for part in sorted(p for p in output.iterdir() if p.suffix.lower() == '.zip'):
        with ZipFile(part) as z:
            fingerprint = tuple(sorted((f.filename, f.CRC, f.file_size) for f in z.infolist()))
        if fingerprint and fingerprint not in seen:
            parts.append(part)
            seen.add(fingerprint)
    if not parts:
        raise RuntimeError("Chýbajú pracovné ZIP súbory")
    print("Jedinečné balíky", len(parts), flush=True)
    export(parts, output, source)


def export(parts, output, source=None, *, require_walls=True):
    with tempfile.TemporaryDirectory() as tmp:
        acc = Path(tmp) / 'acc'
        acc.mkdir()
        merge(parts, acc)
        if source is not None:
            from recover_photos import supplement
            errors = []
            signature = hashlib.sha256(repr([(p.name, p.stat().st_size) for p in parts]).encode()).hexdigest()[:16]
            scores = supplement(source, acc, errors, output / 'photo-cache-v3' / signature)
            (output/'photo-report.json').write_text(json.dumps(dict(
                archives=[p.name for p in parts], scores=scores, errors=errors), indent=2))
        root = Path(tmp) / 'public'
        (root/'data').mkdir(parents=True)
        tiles.ACC_DIR = walls.WALL_CACHE = str(acc)
        tiles.OUT_DIR = str(root/'scan-tiles')
        walls.ATLAS_DIR = str(root/'textures/scan-atlases')
        walls.OUT_JSON = str(root/'data/rs-scan-facades.json')
        tiles.finalize_tiles()
        walls.pack_atlases()
        if (require_walls and not json.loads(Path(walls.OUT_JSON).read_text())['facades']) or not json.loads(
                (root/'scan-tiles/index.json').read_text())['tiles']:
            raise ValueError('Prázdny výstup')
        partial = Path(tmp) / 'GTA_RS.partial'
        with ZipFile(partial, 'w') as z:
            for p in root.rglob('*'):
                if p.is_file():
                    z.write(p, p.relative_to(tmp))
        # Fit the 32 MiB workspace transfer limit as well as the Drive connector.
        import uuid
        result = output / ('GTA_RS-' + uuid.uuid4().hex[:8])
        result.mkdir()
        hashes = {}
        with partial.open('rb') as src:
            while chunk := src.read(24 << 20):
                filename = f'GTA_RS.zip.{len(hashes)+1:04d}'
                (result / filename).write_bytes(chunk)
                hashes[filename] = hashlib.sha256(chunk).hexdigest()
        (result / 'sha256.json').write_text(json.dumps(hashes, indent=2))
        partial.unlink()
        print('Hotovo', result)
        return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--recover', action='store_true')
    args = parser.parse_args()
    try:
        (recover if args.recover else run)(args.source, args.output)
    except OSError as exc:
        if exc.errno not in (107, 5, 116, 110):
            raise
        print(f"Chyba pripojenia: {exc}", flush=True)
        raise SystemExit(75) from exc
