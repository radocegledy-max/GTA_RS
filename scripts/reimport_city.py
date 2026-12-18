"""Resumable, read-only survey of the source tree, with an early western export.

Run on the machine with RS_notebook mounted. The catalog scan and the full
byte pass are separate, so reading a ZIP directory never counts as 1.65 TB.
"""
import hashlib
import math
import tempfile
import json
import os
import shutil
from contextlib import contextmanager
from pathlib import Path
from zipfile import ZipFile

from import_city import compile_scan, export, projects, recipe, tiles

PRIORITY = ('cerencany', 'tesco_hlavna', 'zapad')
BLOCK = 1 << 30


def save(path, obj):
    tmp = path.with_suffix('.partial')
    tmp.write_text(json.dumps(obj, ensure_ascii=False, allow_nan=False, indent=1))
    tmp.replace(path)


def key(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()[:24]


def stamp(p):
    stat = p.stat()
    return [stat.st_size, stat.st_mtime_ns]


def priority(name):
    return next((i for i, s in enumerate(PRIORITY) if s in name.lower()), len(PRIORITY))


def pointpair_root(name):
    """Only XGRIDS PointPair/manual_aligned_* exports, not arbitrary local LAS."""
    path = Path(name.replace('\\', '/').casefold())
    if (path.parent.name == 'pointpair' and path.stem.startswith('manual_aligned_')
            and path.suffix in ('.las', '.laz')):
        return path.parent.parent
    return None


def select_scans(names, clouds):
    # Separate the merged PointPair products *before* projects() chooses
    # between alternate formats of one recording. Never borrow originals
    # from a sibling project or a different ZIP. In a derivative-only
    # project keep the normal validation, including a missing-trajectory error.
    derived = {n:root for n in clouds if (root:=pointpair_root(n)) is not None}
    scans = list(projects([n for n in names if n not in derived]))
    originals = [Path(n.replace('\\', '/').casefold()) for n,_ in scans]
    skipped = {}
    for n,root in derived.items():
        count = sum(p.is_relative_to(root) and 'pointpair' not in p.relative_to(root).parts
                    for p in originals)
        if count:
            skipped[n] = dict(status='derived', project=str(root), originals=count,
                reason='PointPair je zlúčený výstup. Samostatne sa spracujú pôvodné skeny projektu.')
    if len(derived) > len(skipped):
        sidecars = [n for n in names if n.lower().endswith('.csv')]
        scans.extend(projects(sidecars + [n for n in derived if n not in skipped]))
    selected = {n for n,_ in scans}
    for n in clouds:
        if n not in selected and n not in skipped:
            skipped[n] = dict(status='alternate',
                reason='Pre túto nahrávku bol vybraný iný variant LAS/LAZ.')
    return scans, skipped


def job_order(job):
    return (priority(job['source']+'/'+job['name']), pointpair_root(job['name']) is not None)


def inventory(source, output, expected):
    """Inventory every ZIP member, including alternate clouds and photos."""
    output.mkdir(parents=True, exist_ok=True)
    if output.resolve().is_relative_to(source.resolve()):
        raise ValueError('Výstup nesmie byť medzi vstupmi.')
    paths = sorted([p for p in source.iterdir() if p.suffix.lower()=='.zip' or p.is_dir()],
                   key=lambda p: (priority(p.name), p.name))
    by_name = {p.name:p for p in paths}
    for n, size in expected.items():
        p = by_name.get(n)
        if p is None or (size is None and not p.is_dir()) or (size is not None and p.stat().st_size != size):
            raise ValueError(f'Chýba alebo má zmenenú veľkosť: {n} (očakávané bajty: {size})')
    report = dict(bounds=tiles.SCAN_BOUNDS, sources={}, errors={}, archiveBytes=0)
    jobs = []
    for path in paths:
        label = path.name
        try:
            print('Katalóg', label, flush=True)
            if path.is_dir():
                def fail(e):
                    raise e
                names = [str((Path(root)/f).relative_to(path))
                         for root, _, files in os.walk(path, onerror=fail) for f in files]
                relevant = sorted(n for n in names if Path(n).suffix.lower() in ('.csv','.las','.laz'))
                version = key([(n,stamp(path/n)) for n in relevant])
                sizes = {n:(path/n).stat().st_size for n in relevant}
                archive = None
            else:
                archive = stamp(path)
                with ZipFile(path) as z:
                    files = [i for i in z.infolist() if not i.is_dir()]
                    names = [i.filename for i in files]
                    sizes = {i.filename:i.file_size for i in files}
                    if len(sizes) != len(names):
                        raise ValueError('Duplicitné názvy súborov v archíve')
                    version = key([archive,[(i.filename, i.file_size,i.CRC) for i in files]])
                report['archiveBytes'] += archive[0]
            cloud = [n for n in names if n.lower().endswith(('.las','.laz'))]
            scans, skipped = select_scans(names, cloud)
            report['sources'][label] = dict(archive=archive, version=version, files=len(names),
                photos=sum(n.lower().endswith(('.jpg','.jpeg','.png','.dng')) for n in names),
                poses=[n for n in names if Path(n).name.lower()=='panoramicposes.csv'],
                clouds=cloud, selected=[n for n,_ in scans], skipped=skipped)
            for n,csv in scans:
                jobs.append(dict(source=label,name=n,sidecars=csv,version=version,bytes=sizes[n]))
            if not scans:
                report['errors'][label]='Nenájdený LAS/LAZ'
        except Exception as e:
            report['errors'][label]=str(e)
        save(output/'inventory.json',report)
    return report, sorted(jobs,key=job_order)


@contextmanager
def reads(path):
    if path.is_dir():
        yield lambda name, dst: shutil.copyfile(path/name, dst)
    else:
        with ZipFile(path) as z:
            def read(name, dst):
                with z.open(name) as src, dst.open('wb') as out:
                    shutil.copyfileobj(src, out, 4 << 20)
            yield read


def full_read(path, output, info, block=BLOCK):
    """Stream every byte of this archive once. Resume only on the same input."""
    if stamp(path) != info['archive']:
        raise ValueError(f'Zmena archívu od inventúry: {path.name}')
    progress = output/('read-'+key([path.name, info['version'], block])+'.json')
    state = json.loads(progress.read_text()) if progress.is_file() else dict(
        archive=path.name, version=info['version'], bytes=0, sha256=[], blockSize=block)
    size=info['archive'][0]
    if state['bytes'] != min(size,block*len(state['sha256'])):
        raise ValueError('Poškodený stav čítania')
    with path.open('rb') as src:
        src.seek(state['bytes'])
        while state['bytes']<size:
            digest=hashlib.sha256()
            length=remaining=min(size-state['bytes'],block)
            while remaining:
                data=src.read(min(remaining, 8<<20))
                if not data:
                    raise EOFError(path.name)
                digest.update(data)
                remaining-=len(data)
            state['sha256'].append(digest.hexdigest())
            state['bytes']+=length
            save(progress,state)
            print(f"{path.name} · prečítané {state['bytes']:,} / {size:,} B",flush=True)
    if stamp(path) != info['archive']:
        raise ValueError(f'Zmena archívu pri čítaní: {path.name}')
    return state['bytes']


def file_hash(path):
    with path.open('rb') as f:
        digest = hashlib.sha256()
        while data := f.read(4 << 20):
            digest.update(data)
        return digest.hexdigest()


def preserve_cloud(work, folder, read, job, bounds, *, status="outside", reason=None):
    """Archive only original point records. Never place out-of-map data on a city tile."""
    folder.mkdir(exist_ok=True, parents=True)
    las, laz = work/'source.las', work/'points.laz'
    if not las.exists():
        read(job['name'], las)
    if las.stat().st_size != job['bytes']:
        raise ValueError('Neúplný zdroj samostatného skenu')
    count, digest = 0, hashlib.sha256()
    with tiles.laspy.open(las) as src:
        header = src.header
        with tiles.laspy.open(laz, mode='w', header=header, do_compress=True) as dst:
            for chunk in src.chunk_iterator(250000):
                digest.update(chunk.array.tobytes())
                count += len(chunk)
                dst.write_points(chunk)
            if header.evlrs:
                dst.write_evlrs(header.evlrs)
    check = hashlib.sha256()
    with tiles.laspy.open(laz) as reader:
        if (count != reader.header.point_count or not count or count != header.point_count
                or header.point_format != reader.header.point_format
                or list(header.scales) != list(reader.header.scales)
                or list(header.offsets) != list(reader.header.offsets)):
            raise ValueError('Chyba v hlavičke samostatného skenu LAZ')
        for chunk in reader.chunk_iterator(250000):
            check.update(chunk.array.tobytes())
    if check.digest() != digest.digest():
        raise ValueError('Kontrola bodov LAZ zlyhala')
    hashes = {}
    for name, source in [('points.laz',None), *zip(['poses.csv','gnss.csv'],job['sidecars'])]:
        if source:
            read(source, work/name)
        elif name != 'points.laz':
            continue
        hashes[name] = file_hash(work/name)
        partial = folder/(name+'.partial')
        shutil.copyfile(work/name, partial)
        if file_hash(partial) != hashes[name]:
            raise IOError('Kontrola kópie zlyhala: '+name)
        partial.replace(folder/name)
    record = dict(job, status=status, rawBounds=bounds, terrain=list(tiles.SCAN_BOUNDS),
                  points=count, pointSHA256=digest.hexdigest(), files=hashes)
    if reason:
        record.update(reason=reason,coordinates='scanner-local')
    save(folder/'record.json', record)
    return record


def compile_or_preserve(read, job, target):
    # The Kurinec trials are wholly south of the envelope. Avoid a second
    # read of the large Drive ZIP if the terrain compiler confirms this.
    name = job['name']
    local = Path(name).name.casefold() == 'map.las' and all(job['sidecars'])
    if not local and not Path(name).stem.casefold().startswith('kurinec_skuska_'):
        return compile_scan(read, name, job['sidecars'], target)
    status = 'unlocated' if local else 'outside'
    folder = target.parent.parent/('Bez_polohy' if local else 'Mimo_terenu')/target.stem
    marker = folder/'record.json'
    if marker.is_file():
        record = json.loads(marker.read_text())
        files = record.get('files',{})
        if (record.get('terrain') == list(tiles.SCAN_BOUNDS) and record.get('status')==status
                and all(record.get(k)==v for k,v in job.items())
                and set(files)=={'points.laz'}|{n for n,s in zip(('poses.csv','gnss.csv'),job['sidecars']) if s}
                and all((folder/n).is_file() and file_hash(folder/n)==v for n,v in files.items())):
            return record
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        def capture(n, path):
            read(n, path)
            if n==name:
                try:
                    os.link(path, work/'source.las')
                except OSError:
                    pass  # Re-read only the out-of-bounds scan if hard links aren't available.
        try:
            return compile_scan(capture, name, job['sidecars'], target)
        except ValueError as exc:
            if local:
                if not str(exc).startswith('Insufficient GNSS overlap:'):
                    raise
                # Preserve scanner-local metric data and poses. Never infer a
                # world transform from the directory name or a nearby run.
                return preserve_cloud(work,folder,read,job,None,status=status,reason=str(exc))
            prefix = f'{Path(name).name}: no points inside terrain {tiles.SCAN_BOUNDS}, raw bounds '
            if not str(exc).startswith(prefix):
                raise
            bounds = json.loads(str(exc)[len(prefix):])
            if (not isinstance(bounds, list) or len(bounds)!=4 or not all(map(math.isfinite,bounds))
                    or bounds[0]>bounds[2] or bounds[1]>bounds[3] or bounds[1]<=tiles.SCAN_BOUNDS[3]):
                raise
            return preserve_cloud(work,folder,read,job,bounds)


def run(source, output, expected, extra=None):
    report,jobs=inventory(source,output,expected)
    skipped = {label+'/'+n:detail for label,info in report['sources'].items()
               for n,detail in info['skipped'].items()}
    extras={}
    if extra:
        # The two original road surveys may live outside RS_notebook.
        # Avoid blending a second copy from Drive if already present.
        for filename,(length,reader) in extra.items():
            if any(Path(j['name']).name.lower()==filename.lower() and j['bytes']==length for j in jobs):
                skipped['extra/'+filename] = dict(status='duplicate',
                    reason='V súbore na Disku a vo vybranej nahrávke sa zhoduje názov aj veľkosť.')
                continue
            extras[filename]=reader
            jobs.append(dict(source='extra',name=filename,sidecars=[None,None],
                             bytes=length,version=key([filename,length])))
    if not jobs:
        raise RuntimeError(f"Žiadne skeny na spracovanie: {report['errors']}")
    revision=recipe()
    work=output/'parts'
    work.mkdir(exist_ok=True)
    status=output/'progress.json'
    summary=dict(revision=revision,total=len(jobs),scans={},errors=report['errors'].copy(),
                 skipped=skipped,outside={},unlocated={},exports={},archiveBytes=report['archiveBytes'],readBytes={})
    save(status,summary)
    parts,west=[],[]
    def bundle(label, group, photos=False):
        if not group:
            return
        try:
            signature=key([label,[p.name for p in group],revision])
            dst=output/(label+'-'+signature)
            dst.mkdir(exist_ok=True)
            marker=dst/'complete.json'
            if marker.exists():
                result=dst/json.loads(marker.read_text())['folder']
                if not (result/'sha256.json').is_file():
                    raise ValueError(f'Chýba export {result}')
            else:
                result=export(group,dst,source if photos else None,require_walls=photos)
                save(marker,dict(folder=result.name))
            summary['exports'][label]=str(result.relative_to(output))
            if photos:
                with (dst/'photo-report.json').open() as f:
                    photo_log=json.load(f)
                summary['matchedPhotos']=len(photo_log['scores'])
                if photo_log['errors']:
                    summary['errors']['photos']=f"{len(photo_log['errors'])} chýb, pozri photo-report.json"
        except Exception as e:
            summary['errors'][label]=str(e)
            print('Export',label,e,flush=True)
        save(status,summary)

    early=False
    for i,job in enumerate(sorted(jobs,key=job_order),1):
        label,name=job['source'],job['name']
        if not early and priority(label+'/'+name)>1:
            bundle('Sobotka',west)
            early=True
        token=key([revision,job])
        part=work/(token+'.zip')
        done=work/(token+'.json')
        print(f"{i}/{len(jobs)} · {label} · {name}",flush=True)
        try:
            stats=json.loads(done.read_text()) if done.exists() else {}
            if not part.is_file() or stats.get('partBytes')!=part.stat().st_size:
                if label=='extra':
                    stats=compile_scan(extras[name],name,job['sidecars'],part)
                else:
                    with reads(source/label) as read:
                        stats=compile_or_preserve(read,job,part)
                    if stats.get('status')=='unlocated':
                        summary['unlocated'][token]=stats
                        print('Bez overenej polohy, uložené samostatne:',name,stats['points'],flush=True)
                        save(status,summary)
                        continue
                    if stats.get('status')=='outside':
                        summary['outside'][token]=stats
                        print('Mimo terénu, uložené samostatne:',name,stats['points'],flush=True)
                        save(status,summary)
                        continue
                stats.update(job,partBytes=part.stat().st_size)
                save(done,stats)
            parts.append(part)
            if stats['westPoints']:
                west.append(part)
            summary['scans'][token]={k:v for k,v in stats.items() if k!='walls'}
            summary['scans'][token]['westWalls']=[s for s in stats['walls'] if int(s.split('_')[0])>=6058]
        except Exception as e:
            summary['errors'][label+'/'+name]=str(e)
            print('Chyba',label,name,e,flush=True)
        save(status,summary)
    if not early:
        bundle('Sobotka',west)
    if not west:
        summary['errors']['west']='Žiaden zachovaný bod za pôvodnou hranicou'
    if parts:
        bundle('Mesto',parts,True)
    # This long pass follows the export, so measured data can be reviewed
    # without waiting for a second read of unrelated raw sensor payloads.
    for n,info in report['sources'].items():
        if info['archive'] is None:
            continue
        try:
            summary['readBytes'][n]=full_read(source/n,output,info)
        except Exception as e:
            summary['errors']['read/'+n]=str(e)
        save(status,summary)
    summary['processed']=(not summary['errors'] and
        len(parts)+len(summary['outside'])+len(summary['unlocated'])==len(jobs) and
        sum(summary['readBytes'].values())==summary['archiveBytes'] and 'Mesto' in summary['exports'])
    summary['terrainComplete']=summary['processed'] and not summary['unlocated']
    summary['complete']=summary['terrainComplete'] and not summary['outside']
    save(status,summary)
    if not summary['processed']:
        raise RuntimeError(f"Neúplný import, pozri {status}: {summary['errors']}")
    return summary
