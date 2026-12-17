"""blender -b -t 4 --factory-startup --python-exit-code 1 -P scripts/building_objects.py -- buildings.ndjson city.blend"""
import bpy,json,sys
from pathlib import Path
from mathutils import Vector
src,dst=sys.argv[-2:]
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'scripts'))
import roofs_blender
survey=json.loads((root/'public/data/rs-bu.json').read_text())
links=json.loads((root/'public/data/rs-building-parcels.json').read_text())
textures=root/'public/textures'
atlas=json.loads((root/'public/data/rs-scan-facades.json').read_text())['atlases']
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
materials={}
collections={}

def material(key):
    if key in materials:return materials[key]
    m=bpy.data.materials.new(key)
    materials[key]=m
    m.use_nodes=True
    nodes=m.node_tree.nodes
    bs=nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=.82
    tex=None
    if key=='scanAtlas_photo_2795_3':tex=root/'src/photos/2795_3.jpg'
    elif key.startswith('scanAtlas_'):tex=textures/'scan-atlases'/atlas[int(key.split('_')[1])]
    elif 'roof' in key.lower():tex=textures/('T_HF_Roof_Terracotta.jpg' if 'Terra' in key else 'T_HF_Roof_Slate.jpg')
    elif key.startswith('winGlass'):tex=textures/'T_HF_Window_Modern.jpg'
    elif key.startswith('shop'):tex=textures/'T_HF_Shopfront_Interior.jpg'
    elif key.startswith('sv') or key=='plasterClean':tex=textures/'T_HF_Plaster_Stucco.jpg'
    if tex:
        node=nodes.new('ShaderNodeTexImage')
        node.image=bpy.data.images.load(str(tex),check_existing=True)
        node.location=(-450,300)
        m.node_tree.links.new(node.outputs[0],bs.inputs['Base Color'])
        roofs_blender.link(key,m,node,bs)
    elif key in ('anthraciteMetal','winFrameDark','balconyIron'):
        bs.inputs['Base Color'].default_value=(.06,.07,.08,1)
    return m

cube=[(x,y,z) for z in (-.5,.5) for y in (-.5,.5) for x in (-.5,.5)]
sides=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)]
def build(r):
    coords=[]; polys=[]; uv=[]; slots={}; ids=[]; lookup={}
    def face(k,pts,tex,n=None):
        if k in ('sidewalk','parkingLot'):return
        if n and (Vector(pts[1])-Vector(pts[0])).cross(Vector(pts[2])-Vector(pts[0])).dot(Vector(n))<0:
            pts=pts[::-1];tex=tex[::-1]
        indices=[]
        for x,y,z in pts:
            v=(x,-z,y)
            if v not in lookup:
                lookup[v]=len(coords);coords.append(v)
            indices.append(lookup[v])
        if len(set(indices))<len(indices):return
        polys.append(indices)
        ids.append(slots.setdefault(k,len(slots)))
        for u,v in tex:uv.extend((u,v))
    for f in r['faces']:face(*f)
    for k,data in r['boxes']:
        for j in range(0,len(data),16):
            a=data[j:j+16]
            pts=[(x*a[0]+z*a[8]+a[12],y*a[5]+a[13],x*a[2]+z*a[10]+a[14]) for x,y,z in cube]
            for side in sides:face(k,[pts[i] for i in side],[(0,0),(1,0),(1,1),(0,1)])
    assert polys,r['i']
    cx=(min(v[0] for v in coords)+max(v[0] for v in coords))/2
    cy=(min(v[1] for v in coords)+max(v[1] for v in coords))/2
    name='RS_%04d '%r['i']+(r['name'] or r['category'])
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([(x-cx,y-cy,z-r['base']) for x,y,z in coords],[],polys)
    for k in slots:mesh.materials.append(material(k))
    mesh.polygons.foreach_set('material_index',ids)
    mesh.uv_layers.new().data.foreach_set('uv',uv)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    obj.location=(cx,cy,r['base'])
    obj['RS_ID']=r['i']
    roofs_blender.tint(obj,r['i'])
    ref=str(r['i'])
    if ref in links:obj['parcels_overlap']=', '.join(links[ref])
    if ref in survey:
        meta=survey[ref]
        obj['ZBGIS_height_m']=meta['h']
        obj['ZBGIS_ref']=meta['ref']
        obj['ZBGIS_height_applied']=r['calibrated']
    obj['source']=r['source']
    obj['scan']=any(k.startswith('scanAtlas_') for k in slots)
    group='OSM - zjednodušené' if r['source']=='OSM' else ('Fasády zo skenov' if obj['scan'] else 'Ostatné budovy')
    if group not in collections:
        collections[group]=bpy.data.collections.new(group)
        scene.collection.children.link(collections[group])
    collections[group].objects.link(obj)
with open(src) as stream:
    for row in stream:build(json.loads(row))
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.clip_end=12000
            view.region_3d.view_distance=540
            view.region_3d.view_location=(-300,80,0)
            view.shading.color_type='TEXTURE'
bpy.data.texts.new('ZDROJE').write('ÚGKK SR, INSPIRE CP • Geodetický a kartografický ústav Bratislava, ZBGIS BU • CC BY 4.0, priestorové priradenie a odvodené výšky. Farby striech © GKÚ Bratislava, NLC. Pôdorysy © OpenStreetMap contributors ODbL. Väzby na parcely sú odhadom podľa prekrytia.')
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(Path(dst).resolve()),compress=True)
