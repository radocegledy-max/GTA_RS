"""Writes src/data/gymnasium60.json: the two bodies of the grammar school at
Daxnerova 42 (building 4801).

    python3 -B scripts/gym60/make60.py

The cadastral outline holds the U-shaped school and the gym wing in one ring
(vertices 17..84 are the gym with its piers). The airborne scan (DMP 1.0 /
DMR 5.0, flown 2019-2020) puts the gym far below the school; the numbers in
`lidar` were read on the 0.5 m grid (see SPRAVA of round five) and are entered
here by hand. Nothing is fitted in this script: it only cuts the roof rings of
rs-buildings-3d.json at the junction and lays out the yard windows.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
b = next(x for x in json.loads((ROOT/'public/data/rs-buildings-3d.json').read_text()) if x['i'] == 4801)
p, rf = b['p'], b['rf']
assert len(p) == 100 and len(rf['e']) == 100 and len(rf['k']) == 1 and len(rf['k'][0][0]) == 49

# Frame of the gym: T from vertex 17 along its yard wall, S across to the
# north-west wall. Heights above the street datum yg + .14 (= terrain + .05).
o = p[17]
u = (0.62098567, -0.78382192)
v = (-0.78228014, -0.62292678)
at = lambda t, s: [round(o[0]+u[0]*t+v[0]*s, 2), round(o[1]+u[1]*t+v[1]*s, 2)]
J = at(0, 8.9)        # the school's north-west wall (85 -> 84) runs on S = 8.9

# Roof of the school alone: eave ring without the gym.
eave = rf['e'][85:] + rf['e'][:18] + [at(0, 9.4)]
# The scan shows plain pitched roofs (38 deg from an eave of 15.9 m to ridges
# of 19.9-20.0 m, 5.5 m inside the walls), not a mansard with a wide deck.
# The upper rings therefore become narrow ridge strips 5 m inside the walls
# at the scanned ridge height; the surveyed eave of 17.07 m is kept.
import shapely as sh
main = sh.Polygon(p[85:] + p[:18] + [J])
RIDGE, INSET = 19.95, 5.0
strips = main.buffer(-INSET, join_style='mitre')
strips = [q for q in getattr(strips, 'geoms', [strips]) if q.area > 1.5]
deck = [[[[round(x, 2), round(z, 2)] for x, z in q.simplify(.15).exterior.coords[:-1]], []] for q in strips]
rise = round(RIDGE - 17.07, 2)

# Yard walls. The owner states that they match the street front; no photo
# shows the yard. Axes keep the spacing the model had (school-wings.json:
# pitch 3.19 m, runs of 6 m and more) and the single columns wall-infill.json
# had put on three short returns and on wall 84.
def axes(L, pitch=3.19):
    n = max(1, round((L-.54)/pitch)); step = (L-.54)/n
    return [round(.27+(j+.5)*step, 2) for j in range(n)]
import math
length = lambda i: math.hypot(p[(i+1) % 100][0]-p[i][0], p[(i+1) % 100][1]-p[i][1])
walls = {str(i): axes(length(i)) for i in (2, 6, 7, 11, 15, 16)}
walls.update({'4': [2.67], '10': [2.64], '12': [2.67], '84': [2.74]})
plain = [1, 3, 5, 8, 9, 13, 14, 85, 99]

out = {
  'source': 'ÚGKK SR, DMP 1.0 a DMR 5.0 (letecké laserové skenovanie 2019–2020), CC BY 4.0; Ortofotomozaika SR 2024, GKÚ Bratislava a NLC; výpoveď majiteľa (2026). Heights in metres above the street datum yg + .14.',
  'id': 4801, 'edges': 100,
  'frame': {'o': o, 'u': u, 'v': v},
  'gym': {
    'first': 17, 'last': 83, 'joint': J,
    'hall': {'t': [0, 31.5], 'wall': 7.2, 'ridge': 12.45, 'ridgeS': 6.9, 'overhang': .9},
    'annex': {'t': [31.5, 36.23], 'h': 3.3, 'rgb': [150, 120, 106]},
    'link': {'t': [-4.5, 0], 's': [8.9, 13.8], 'h': 4.6, 'edges': [82, 83]},
    'windows': None,
    'note': 'okná telocvične neoverené: pozemný sken má na severozápadnej stene len 2 025 bodov (hrany pilierov), dvor nie je odfotený',
  },
  'lidar': {
    'hall': 'eave 7.2-7.3 at both walls (S = 0 and 13.8), ridge 12.3-12.5 on S = 7, T = 0..31; 62 cells of the ridge line within 12.2-12.5',
    'annex': 'flat 3.2-3.3 on T = 31.5..36.2, rim 3.9',
    'link': '3.9-4.8 on T = -4.5..-1, S = 9..16',
    'school': 'roof 15.9 at the wall line rising .79 m/m to 19.9-20.0 at 5.5 m; the modelled eave 17.07 (ground scan, hand-surveyed front) is kept',
  },
  'ortho': 'gym roof in the same tile as the school (sunlit 221,168,129); low annex at the far end brown (150,120,106); link in shadow',
  'roof': {'e': eave, 'k': deck, 'rise': [rise]*len(deck), 'ridge': RIDGE, 'inset': INSET, 'soffit': rf['e']},
  'yard': {
    'note': 'podľa výpovede majiteľa, bez fotky: dvorové steny ako uličný predok; osi okien zachované z modelu',
    'width': 1.49, 'walls': walls, 'plain': plain, 'joint': [[17, 'J'], ['J', 84]],
  },
  'east': {
    'edges': [94, 96, 98],
    'squareMiddle': [96, 98],
    'squareSrc': 'the same two crops: the middle row has square heads under a cornice, like the top row; only the street floor of 96 is arched',
    'color': '#e5dfd9', 'ground': '#e7dcc3', 'trim': '#f1eee9',
    'src': 'crops 1480116_-2130_-4646, 1480116_-2031_-4776 and 1480116_-2176_-4578: white render (raw 231,230,231; street floor 233,227,208); #e5dfd9 is the value wall-colors57.json measured for these walls',
  },
}
(ROOT/'src/data/gymnasium60.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':'))+'\n')
print('joint', J, 'eave', len(eave), 'deck', [len(d[0]) for d in deck], [round(q.area,1) for q in strips], walls)
