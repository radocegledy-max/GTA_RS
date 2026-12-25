"""Writes scripts/detail-walls60.json, the short list of walls of round v60.

Same format as detail-walls58.json (photo_facades.py detail). Three objects
whose model of v60 rests on the scan or on the owner's statement and that no
photo has documented yet:
  4270  car wash (two canopies), frame of src/data/carwash60.json
  1635  house Tehlova 12, frame of src/data/house1635-60.json
  4801  gym wing of the Gymnazium, frame of src/data/gymnasium60.json
Every wall is `own` (drawn by hand in the game) and wanted as `reported`, so
a wall the close search does not see is looked for again up to 160 m.
g = x0, z0, x1, z1, base, top; the outside is on the left of x0,z0 -> x1,z1
turned by +90 degrees, i.e. (-tz, tx), as wall_of() expects.
"""
import json
from math import hypot
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
load = lambda name: json.loads((ROOT/'src/data'/name).read_text(encoding='utf-8'))
walls = []


def add(key, a, b, base, top, what):
    walls.append(dict(key=key, why=['reported'], g=[round(v, 2) for v in (*a, *b, base, top)], plan='none', own=1, what=what))


# 4270: U east along the south edge of the plot, V north.
wash = load('carwash60.json')
ox, oz = wash['frame']['o']
ex, ez = wash['frame']['to'][0]-ox, wash['frame']['to'][1]-oz
dx, dz = ex/hypot(ex, ez), ez/hypot(ex, ez)
P = lambda u, v: (ox+dx*u+dz*v, oz+dz*u-dx*v)
y0 = wash['frame']['ground']
for name, c in (('east', wash['east']), ('west', wash['west'])):
    (u0, u1), (v0, v1), top = c['u'], c['v'], y0+c['fascia'][1]+.4
    add(f'4270_{name}_E', P(u1, v0), P(u1, v1), y0, top, f'{name} canopy, face to the east')
    add(f'4270_{name}_W', P(u0, v1), P(u0, v0), y0, top, f'{name} canopy, face to the west')
    add(f'4270_{name}_S', P(u0, v0), P(u1, v0), y0, top, f'{name} canopy, south end')
    add(f'4270_{name}_N', P(u1, v1), P(u0, v1), y0, top, f'{name} canopy, north end')
(u0, u1), top = wash['east']['u'], y0+wash['east']['fascia'][0]
for v in wash['east']['partitions']:
    add(f'4270_bay{int(v)}_S', P(u0, v), P(u1, v), y0, top, f'partition of the east bays at V={v}, south side')
    add(f'4270_bay{int(v)}_N', P(u1, v), P(u0, v), y0, top, f'partition of the east bays at V={v}, north side')

# 1635: s along edge 1->2 of the outline (south), t east.
house = load('house1635-60.json')
o, d, n = (house['frame'][k] for k in 'odn')
Q = lambda s, t: (o[0]+d[0]*s+n[0]*t, o[1]+d[1]*s+n[1]*t)
z = house['zero']
west, east = house['blocks']
an = house['annex']
eave = lambda k: z+k['ridge'][1]-k['south']*(k['s'][1]-k['ridge'][0])
add('1635_wingS', Q(west['s'][1], west['t'][0]), Q(west['s'][1], west['t'][1]), z+.4, eave(west), 'south wall of the west block')
add('1635_mainS', Q(east['s'][1], east['t'][0]), Q(east['s'][1], east['t'][1]), z+.4, eave(east), 'south wall of the east block')
add('1635_east', Q(east['s'][1], east['t'][1]), Q(east['s'][0], east['t'][1]), z+.4, z+east['ridge'][1], 'east gable')
add('1635_west', Q(west['s'][0], west['t'][0]), Q(west['s'][1], west['t'][0]), z+.4, z+west['ridge'][1], 'west gable')
add('1635_north', Q(west['s'][0], east['t'][1]), Q(west['s'][0], west['t'][0]), z+.4, eave(east), 'north wall')
add('1635_wingE', Q(west['s'][1], west['t'][1]), Q(east['s'][1], west['t'][1]), z+.4, eave(west), 'yard side of the west block')
add('1635_annexS', Q(an['s'][1], an['t'][0]), Q(an['s'][1], an['t'][1]), z+.4, z+an['top'], 'annex, south')
add('1635_annexE', Q(an['s'][1], an['t'][1]), Q(an['s'][0], an['t'][1]), z+.4, z+an['top'], 'annex, east')
add('1635_annexW', Q(an['s'][0], an['t'][0]), Q(an['s'][1], an['t'][0]), z+.4, z+an['top'], 'annex, west')

# 4801: T along the gym wing, S across; heights above the datum of the school.
gym = load('gymnasium60.json')
o, u, v = (gym['frame'][k] for k in 'ouv')
G = lambda t, s: (o[0]+u[0]*t+v[0]*s, o[1]+u[1]*t+v[1]*s)
# street datum of the school: yg + .14
y, hall, annex = 4.95, gym['gym']['hall'], gym['gym']['annex']
t0, t1, w = hall['t'][0], annex['t'][0], 2*hall['ridgeS']
add('4801_gymSE', G(t0, 0), G(t1, 0), y, y+hall['wall'], 'gym, south-east long wall (S=0)')
add('4801_gymNW', G(t1, w), G(t0, w), y, y+hall['wall'], 'gym, north-west long wall')
add('4801_gymEnd', G(annex['t'][1], 0), G(annex['t'][1], w), y, y+hall['ridge'], 'gym, annex and gable at the far end')

for row in walls:
    x0, z0, x1, z1, b, t = row['g']
    assert hypot(x1-x0, z1-z0) >= 1.5 and t-b >= 2.2, row
note = ('Short list of round v60, written by scripts/detail60/build_list60.py: the car wash 4270, the house 1635 and the gym of 4801. '
        'Same format as detail-walls58.json; run RS_detail.ipynb with VERSION = "60", output GTA_RS_detail_v60.')
(ROOT/'scripts/detail-walls60.json').write_text(json.dumps(dict(note=note, reported=[4270, 1635, 4801], blocks=[], court=0, walls=walls),
                                                           ensure_ascii=False, indent=1)+'\n', encoding='utf-8')
print(len(walls), 'walls')
