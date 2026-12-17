"""Bundle the runtime coverage viewer as an optional standalone local file.

python3 scripts/coverage.py --output /path/to/RS-pokrytie.html
The web application fetches fresh data itself. No report or rebuild is needed.
"""
import argparse
import json
from pathlib import Path

public = Path(__file__).resolve().parents[1] / 'public'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('report', nargs='?', help='Legacy argument, ignored. The manifest contains photoKeys.')
parser.add_argument('--output', type=Path, help='Write a single standalone HTML file here.')
args = parser.parse_args()
names = ['rimavska-sobota-osm', 'rs-buildings-3d', 'rs-scan-facades', 'rs-building-parcels']
data = [json.loads((public/'data'/f'{name}.json').read_text()) for name in names]
model_ids = {b['i'] for b in data[1]}
print('Objects', len(model_ids | set(range(len(data[0]['buildings'])))))
print('Facade entries', len(data[2]['facades']), 'photo keys', len(data[2]['photoKeys']))
if args.output:
    if args.output.suffix.lower() != '.html' or args.output.resolve() == public/'pokrytie.html':
        parser.error('Choose an output .html file other than the application template.')
    html = (public/'pokrytie.html').read_text()
    css = (public/'pokrytie.css').read_text()
    js = (public/'pokrytie.js').read_text()
    packed = json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
    html = html.replace('<nav><a href="/">← Do mesta</a><a href="/parcely.html">Parcely →</a></nav>', '')
    html = html.replace('<a id="editor">Otvoriť model →</a>', '')
    html = html.replace('<link rel="stylesheet" href="/pokrytie.css">', '<style>'+css+'</style>')
    html = html.replace('<script type="module" src="/pokrytie.js"></script>', '')
    html = html.replace('</body>', '<script id="embedded" type="application/json">'+packed+
                         '</script><script type="module">'+js+'</script></body>')
    args.output.write_text(html)
