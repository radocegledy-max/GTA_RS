"""Build the Colab notebook that runs photo_facades.py over the survey ZIPs."""
import json
import sys
from pathlib import Path

INTRO = """# Rimavská Sobota · fasády z fotografií skenera

Zvoľ **Spustiť všetko** a povoľ pripojenie Disku. Stačí bežný procesor.

Pôvodné archívy v priečinku RS_notebook sa iba čítajú. Výsledok sa ukladá do **Môj disk / GTA_RS_fasady_v45** po častiach. Po prerušení spusti všetko znova, hotové časti sa preskočia. Začína sa Hlavným námestím a pokračuje sa smerom von. Koniec spoznáš podľa slova HOTOVO.

Skript nič nezverejňuje. Fasády sa pred nasadením prezerajú kvôli osobám a evidenčným číslam."""

RUN = """from google.colab import drive
from pathlib import Path
import subprocess, sys
drive.mount('/content/drive')
home = Path('/content/drive/MyDrive')
source = home/'RS_notebook'
if not source.is_dir():
    found = [p for p in Path('/content/drive/.shortcut-targets-by-id').glob('*/RS_notebook') if p.is_dir()]
    if not found:
        raise FileNotFoundError('Na Mojom disku chýba priečinok RS_notebook')
    source = found[0]
if not Path('/content/gta_rs').is_dir():
    subprocess.run(['git', 'clone', '-q', '--depth', '1', 'https://github.com/radocegledy-max/gta_rs', '/content/gta_rs'], check=True)
subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', 'laspy', 'lazrs', 'pyproj', 'scipy', 'opencv-python-headless', 'Pillow'], check=True)
print('Zdroj', source)"""

GO = "!cd /content/gta_rs && python -u scripts/photo_facades.py town \"{source}\" \"{home}/GTA_RS_fasady_v45\""


def build(target):
    cells = [dict(cell_type='markdown', id='uvod', metadata={}, source=INTRO.splitlines(True))]
    for i, code in enumerate((RUN, GO)):
        cells.append(dict(cell_type='code', id=f'krok-{i+1}', metadata={}, source=code.splitlines(True),
                          outputs=[], execution_count=None))
    target.write_text(json.dumps(dict(nbformat=4, nbformat_minor=5, cells=cells, metadata=dict(
        kernelspec=dict(name='python3', display_name='Python 3'), colab=dict(name=target.name, provenance=[]))),
        ensure_ascii=False, indent=1))


if __name__ == '__main__':
    build(Path(sys.argv[1]))
