"""Build the standalone Colab runner. Keep the Drive manifest outside git."""
from base64 import b64encode
import hashlib
import io
import json
from pathlib import Path
import sys
import textwrap
from zipfile import ZipFile, ZIP_DEFLATED

ROOT=Path(__file__).resolve().parents[1]
MODULES=['build_scan_surfels','bake_lidar_facades','import_city','photo_wall','recover_photos','reimport_city']
DATA=['public/data/'+n+'.json' for n in ('rimavska-sobota-osm','rimavska-sobota-dem',
      'rs-buildings-3d','rs-city-audit')] + ['src/data/'+n+'.json' for n in
      ('sobotka','sobotka-dem','south-dem','garage-grade')]


def build(spec, target):
    cells=[]
    def add(source,kind='code',hidden=False):
        i=len(cells)
        metadata={'id':'rs-west-'+str(i)}
        if hidden:
            metadata['cellView']='form'
        content=dict(cell_type=kind, source=source.strip().splitlines(True),metadata=metadata)
        if kind=='code':
            content.update(outputs=[], execution_count=None)
        cells.append(content)
    add("""# Rimavská Sobota · nový import vrátane Sobôtky

Zvoľ **Spustiť všetko** a povoľ pripojenie Disku. Stačí CPU s väčšou pamäťou. Pôvodný priečinok RS_notebook nechaj pripojený ako doteraz. Ak v ňom chýbajú dva samostatné skeny pri Čerenčanoch a Tescu, Colab môže požiadať aj o prístup k nim.

Výsledky sú v **Môj disk / GTA_RS_Sobotka_v42**. Najprv vznikne zoznam skenov, potom prednostný výstup zo západných trás a export mesta. Kontrola všetkých bajtov pôvodných ZIPov pokračuje aj po exporte. Každý gigabajt má vlastný kontrolný súčet. Stav je v súbore progress.json. Po prerušení spusti všetko znova. Môže byť potrebných viac relácií a voľné miesto na Disku na medzivýsledky.

Skript číta zdroje, pôvodné výstupy nemení a nič nezverejňuje. Surové snímky môžu obsahovať osoby. Fasádu treba pred nasadením skontrolovať. Čítanie archívu neznamená, že každý záber je použiteľný.""","markdown")
    add("""from pathlib import Path
from google.colab import drive
import json, sys, tempfile, subprocess, os
drive.mount('/content/drive')
home=Path('/content/drive/MyDrive')
output=home/'GTA_RS_Sobotka_v42'
source=home/'RS_notebook'
""" + 'spec='+repr(spec)+"""
if not source.is_dir():
    source=Path('/content/drive/.shortcut-targets-by-id')/spec['folder']/'RS_notebook'
if not source.is_dir():
    raise FileNotFoundError('Chýba odkaz RS_notebook na Mojom disku')
print('Zdroj',source,'Výstup',output)
work=Path(tempfile.mkdtemp(prefix='rs42-',dir='/content'))
(work/'scripts').mkdir()
os.chdir(work)
subprocess.run([sys.executable,'-m','pip','install','-q','laspy','lazrs','pyproj','scipy','opencv-python-headless','Pillow'],check=True)
""")
    for n in MODULES:
        # Visible source, re-runnable in a clean Python process.
        add('%%writefile scripts/'+n+'.py\n'+(ROOT/'scripts'/(n+'.py')).read_text())
    payload=io.BytesIO()
    with ZipFile(payload,'w',ZIP_DEFLATED,compresslevel=7) as bundle:
        for path in DATA:
            obj=json.loads((ROOT/path).read_bytes())
            if path.endswith('rs-city-audit.json'):
                obj={'buildings':[{k:b[k] for k in ('id','baseY','p','h')} for b in obj['buildings'] if b['id']>=6058]}
            if path.endswith('rimavska-sobota-osm.json'):
                obj={'origin':obj['origin']}
            bundle.writestr(path,json.dumps(obj,separators=(',',':')))
    encoded=b64encode(payload.getvalue()).decode('ascii')
    add("""#@title Výšková mriežka a geometria budov
from base64 import b64decode
from io import BytesIO
from zipfile import ZipFile
from hashlib import sha256
data=b64decode('''\n"""+'\n'.join(textwrap.wrap(encoded,112))+"""\n''')
if sha256(data).hexdigest()!='"""+hashlib.sha256(payload.getvalue()).hexdigest()+"""':
    raise ValueError('Neúplná geometria')
with ZipFile(BytesIO(data)) as z:
    z.extractall(work)
print('Terén a budovy sú načítané.')""",hidden=True)
    add("""# Dva priame LAS súbory na Disku, iba ak v archívoch nie je zhodný projekt.
os.environ['OPENBLAS_NUM_THREADS']='1'
sys.path.insert(0,str(work/'scripts'))
for name in """+repr(MODULES)+""":
    sys.modules.pop(name,None)
from reimport_city import run, tiles
from functools import lru_cache

@lru_cache(maxsize=1)
def drive_service():
    from google.colab import auth
    from googleapiclient.discovery import build
    import google.auth
    auth.authenticate_user()
    credentials,_=google.auth.default(scopes=['https://www.googleapis.com/auth/drive.readonly'])
    return build('drive','v3',credentials=credentials,cache_discovery=False)

def original(name,destination):
    from googleapiclient.http import MediaIoBaseDownload
    size,ident=spec['extra'][name]
    request=drive_service().files().get_media(fileId=ident,supportsAllDrives=True)
    with destination.open('wb') as f:
        reader=MediaIoBaseDownload(f,request,chunksize=32<<20)
        done=False
        while not done:
            progress,done=reader.next_chunk(num_retries=5)
            if progress:
                print(f'{name} {progress.progress():.0%}',end='\\r',flush=True)
    if destination.stat().st_size!=size:
        raise IOError('Neúplný súbor '+name)

print('Hranice v metroch', tiles.SCAN_BOUNDS,flush=True)
summary=run(source,output,spec['expected'],{n:(v[0],original) for n,v in spec['extra'].items()})
if summary['unlocated']:
    print('Bez overenej polohy zostáva',len(summary['unlocated']),'skenov. Priečinok Bez_polohy obsahuje miestne súradnice a trajektórie. Do mapy sa nepripojili.')
if summary['outside']:
    print('Mimo hraníc terénu zostáva',len(summary['outside']),'skenov. Sú samostatne v Mimo_terenu a nie sú vo webovom modeli.')
print('Import na aktuálnom teréne',len(summary['scans']),'skenov, prečítaných',sum(summary['readBytes'].values()),'bajtov ZIP')
print(summary['exports'])
""")
    notebook=dict(nbformat=4,nbformat_minor=4,metadata=dict(kernelspec=dict(name='python3',display_name='Python 3'),
             colab=dict(name=target.name,provenance=[])),cells=cells)
    target.write_text(json.dumps(notebook,ensure_ascii=False,indent=1))

if __name__=='__main__':
    build(json.loads(Path(sys.argv[1]).read_text()),Path(sys.argv[2]))
