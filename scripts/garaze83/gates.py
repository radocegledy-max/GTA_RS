"""v83: gates that a street view shows but the row of garages took as a guess.

    python3 scripts/garaze83/gates.py

GATES: building -> [kind, colour, view]; the kinds are those of
src/engine/garages78.js, the colours were read by eye beside the photograph.
"""
import json
from pathlib import Path
P = Path(__file__).resolve().parents[2]/'src/data/garages78.json'
GATES = {
    2971: ['D', 'c3c4d8'], 2978: ['H', 'ecebe8'], 2995: ['D', 'dcdfae'], 2988: ['W', '8d9a92'], 2049: ['H', 'ecebe8'],
    3093: ['K', '9b564c'], 3097: ['K', 'a04f45'], 3744: ['D', '7a3437'], 1817: ['D', '6f8a80'], 4384: ['K', 'cf6d58'],
    3769: ['C', '7d4640'], 3796: ['C', '9c4440'], 3798: ['C', '74383a'], 3803: ['C', '9c4440'],
    4862: ['K', '9a9ca2'], 4875: ['D', '57413f'], 4882: ['D', '6e3b40'], 4883: ['D', '54443f'], 4884: ['D', '7a7d86'],
    4894: ['D', 'b98fa0'], 4903: ['D', '4d6a66'],
}
d = json.loads(P.read_text())
for i, (kind, colour) in GATES.items():
    old = d['gates'].get(str(i))
    assert not old or old[2] == 'odhad' or old[3] == f'{i}_0', (i, old)
    d['gates'][str(i)] = [kind, colour, 'foto', f'{i}_0']
P.write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':'))+('\n' if P.read_text().endswith('\n') else ''))
print(len(GATES))
