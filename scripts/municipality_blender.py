"""Blender 4.3+, no add-ons. Run from the project root.

blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/municipality_blender.py -- ../Rimavska-Sobota-obec.blend
blender -b ../Rimavska-Sobota-obec.blend -t 2 --python-exit-code 1 -P scripts/municipality_blender.py -- verify
"""
from collections import Counter, defaultdict
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

DATA = Path(__file__).resolve().parents[1] / 'public/data'
SOURCE = json.loads((DATA / 'rs-stavby.geojson').read_text())
LINKS = defaultdict(list)
for parcel in json.loads((DATA / 'rs-parcels.json').read_text()):
    for match in parcel['stavby']:
        LINKS[match['ref']].append(parcel['id'])

LAT, LON = 48.3827, 20.0222
EAST = 111320 * math.cos(math.radians(LAT))
EXPECTED = {'volume': 5717, 'outline': 1717, 'point': 73}
LABELS = {'volume': 'Merané výšky', 'outline': 'Obrysy bez výšky', 'point': 'Bodové záznamy'}


def project(p):
    # Blender Y points north, the game uses positive z towards the south.
    return ((p[0] - LON) * EAST, (p[1] - LAT) * 111320)


def area(points):
    return sum(a[0]*b[1] - b[0]*a[1] for a,b in zip(points, points[1:]+points[:1])) * .5


def shape(g):
    if g['type'] == 'Point':
        return project(g['coordinates']), [], 0
    assert g['type'] == 'Polygon'
    raw = [[project(p) for p in ring[:-1]] for ring in g['coordinates']]
    x, y = zip(*raw[0])
    cx, cy = (max(x)+min(x))/2, (max(y)+min(y))/2
    rings = []
    for i, ring in enumerate(raw):
        ring = [(x-cx, y-cy) for x,y in ring]
        if (area(ring) < 0) == (i == 0):
            ring.reverse()
        rings.append(ring)
    return (cx, cy), rings, sum(area(r) for r in rings)


def make_mesh(name, rings, height):
    points = [p for ring in rings for p in ring]
    count = len(points)
    vertices = [(x,y,0) for x,y in points]
    if len(rings) == 1:
        caps = [tuple(range(count))]
    else:
        # Keep the courtyard open and generate both inner and outer walls.
        caps = tessellate_polygon([[Vector((x,y,0)) for x,y in r] for r in rings])
        caps = [tri if area([points[j] for j in tri]) > 0 else tri[::-1] for tri in caps]
    if height is None:
        faces = caps
    else:
        vertices.extend((x,y,height) for x,y in points)
        faces = [cap[::-1] for cap in caps] + [tuple(k+count for k in cap) for cap in caps]
        base = 0
        for ring in rings:
            for j in range(len(ring)):
                a, b = base+j, base+(j+1)%len(ring)
                faces.append((a,b,b+count,a+count))
            base += len(ring)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    assert not mesh.validate(), name
    mesh.update()
    return mesh


def build(dest):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene['origin_lat'] = LAT
    scene['origin_lon'] = LON
    scene['municipality'] = SOURCE['municipality']
    scene['license'] = SOURCE['license']
    scene['source'] = SOURCE['source']
    scene['metadata'] = SOURCE['metadata']
    scene['reference_plane'] = 'Z = 0 m'
    bpy.data.texts.new('ZDROJE').write(f"""Rimavská Sobota · 3D prehľad stavieb
Stavby – {SOURCE['source']}
{SOURCE['metadata']}
Územie obce – {SOURCE['boundary']}
{SOURCE['description']}
Parcely – ÚGKK SR, INSPIRE Cadastral Parcels, registre C a E
https://opendata.skgeodesy.sk/static/INSPIRE/Cadastral_parcels/BanskobystrickyC.zip
https://opendata.skgeodesy.sk/static/INSPIRE/Cadastral_parcels/BanskobystrickyE.zip
Licencia CC BY 4.0 · {SOURCE['license']}

Odvodené zobrazenie v lokálnych metroch. Počiatok WGS 84 {LAT} N, {LON} E.
Os X smeruje na východ, Y na sever. Referenčná rovina Z = 0 m je spoločná pre celú obec.
Zvislé objemy vychádzajú z meranej výšky nad zemou bez modelovania tvaru strechy.
Sivé obrysy majú neznámu výšku. Krížik označuje bodový záznam s výškou vo vlastnostiach.
Vlastnosť parcels_overlap obsahuje odhad väzieb podľa priestorového prekrytia,
pri bodoch podľa obsahu v parcele. Nepredstavuje právne určenie vzťahu k pozemku.
""")
    groups, materials = {}, {}
    for kind, label in LABELS.items():
        group = bpy.data.collections.new(label)
        scene.collection.children.link(group)
        groups[kind] = group
        mat = bpy.data.materials.new(label)
        mat.diffuse_color = {'volume':(.045,.39,.33,1), 'outline':(.35,.38,.42,1),
                             'point':(.04,.12,.43,1)}[kind]
        materials[kind] = mat
    for f in SOURCE['features']:
        prop = f['properties']
        ref, height = prop['localId'], prop['heightAboveGround']
        (x,y), rings, footprint = shape(f['geometry'])
        kind = 'point' if not rings else 'outline' if height is None else 'volume'
        mesh = make_mesh(ref, rings, height) if rings else None
        obj = bpy.data.objects.new(ref, mesh)
        obj.location = (x,y,0)
        if mesh is None:
            obj.empty_display_type = 'PLAIN_AXES'
            obj.empty_display_size = 3
        else:
            obj.data.materials.append(materials[kind])
            obj['footprint_m2'] = footprint
        obj.color = materials[kind].diffuse_color
        for key,value in prop.items():
            if value is not None:
                obj[key] = value
        obj['representation'] = kind
        obj['clipped'] = ref in SOURCE['clippedLocalIds']
        obj['parcels_overlap'] = ', '.join(LINKS[ref])
        obj['source'] = SOURCE['source']
        obj['license'] = SOURCE['license']
        groups[kind].objects.link(obj)
    for screen in bpy.data.screens:
        for area3d in screen.areas:
            if area3d.type == 'VIEW_3D':
                view = area3d.spaces.active
                view.clip_end = 45000
                view.region_3d.view_distance = 810
                view.region_3d.view_location = (-275,75,0)
                view.region_3d.view_perspective = 'ORTHO'
                view.shading.color_type = 'OBJECT'
                view.shading.show_cavity = True
                view.overlay.show_floor = False
    bpy.ops.wm.save_as_mainfile(filepath=str(dest.resolve()), compress=True)


def verify():
    objects = bpy.context.scene.objects
    assert len(objects) == len(SOURCE['features']) == sum(EXPECTED.values())
    counts = Counter()
    for f in SOURCE['features']:
        ref = f['properties']['localId']
        obj = objects[ref]
        assert obj['localId']==ref and obj['parcels_overlap']==', '.join(LINKS[ref])
        height = f['properties']['heightAboveGround']
        (x,y), rings, footprint = shape(f['geometry'])
        assert (obj.location - Vector((x,y,0))).length < .002, ref
        assert obj.get('heightAboveGround') == height
        counts[obj['representation']] += 1
        if not rings:
            assert obj.type == 'EMPTY'
            continue
        mesh = obj.data
        assert mesh.users == 1 and len(mesh.polygons) and not mesh.validate(), ref
        z = [v.co.z for v in mesh.vertices]
        assert min(z) == 0 and abs(max(z) - (height or 0)) < .001, ref
        top = sum(p.area for p in mesh.polygons if p.normal.z > .99)
        assert math.isclose(top,footprint,rel_tol=.0001,abs_tol=.001), (ref,top,footprint)
        if height is not None:
            assert set(Counter(e for p in mesh.polygons for e in p.edge_keys).values()) == {2}, ref
    assert counts == EXPECTED, counts
    print('Verified',counts,'linked to parcels',sum(bool(v) for v in LINKS.values()))


if __name__ == '__main__':
    if sys.argv[-1] == 'verify':
        verify()
    else:
        build(Path(sys.argv[-1]))
