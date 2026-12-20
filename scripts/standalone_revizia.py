"""Bundle the existing city review, vector map and CSV for use via file://."""

import argparse
import html
import json
from pathlib import Path
from urllib.parse import urlsplit

public = Path(__file__).resolve().parents[1] / 'public'


def read(name):
    return (public / name).read_text(encoding='utf-8')


def build(base):
    page = read('revizia.html')
    page = page.replace('href="/icons/icon.svg"', 'href="data:,"')
    page = page.replace('<link rel="stylesheet" href="/revizia.css">',
                        '<style>' + read('revizia.css') + '</style>')
    page = page.replace('<script type="module" src="/revizia.js"></script>', '')
    page = page.replace('href="/data/rs-city-audit.csv" download',
                        'download="rs-city-audit.csv"')
    if base:
        page = page.replace('href="/', 'href="' + html.escape(base) + '/')
    else:
        page = page.replace('class="brand" href="/"', 'class="brand"')
        page = page.replace('<a href="/">Do mesta</a>', '')
        page = page.replace('<a href="/pokrytie.html">Podklady</a>', '')
    osm = json.loads(read('data/rs-city-map.json'))
    snapshot = {
        'audit': json.loads(read('data/rs-city-audit.json')),
        'profiles': json.loads(read('data/rs-street-profiles.json')),
        'airborne': json.loads(read('data/rs-airborne-audit.json')),
        'garages': json.loads(read('data/rs-garage-evidence114.json')),
        'evidence': json.loads(read('data/rs-house-evidence72.json')),
        'map': {k: osm[k] for k in ('roads','parks','waterways','waterAreas','railways')},
        'csv': (public / 'data/rs-city-audit.csv').read_bytes().decode('utf-8'),
    }
    snapshot['map']['count'] = len(osm['buildings'])
    data = json.dumps(snapshot, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    scripts = (f'<script type="application/json" id="embedded" data-base="{html.escape(base)}">'
               + data + '</script><script type="module">' + read('revizia.js') + '</script>')
    return page.replace('</body>', scripts + '</body>')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('--base', default='', help='Online origin for editor links, e.g. https://example.sk')
    args = parser.parse_args()
    base = args.base.rstrip('/')
    url = urlsplit(base)
    if base and (url.scheme not in ('http','https') or not url.netloc or url.path or url.query or url.fragment):
        parser.error('Expected an HTTP(S) origin for --base')
    args.output.write_text(build(base), encoding='utf-8')
