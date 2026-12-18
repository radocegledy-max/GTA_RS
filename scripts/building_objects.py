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
addresses=json.loads((root/'src/data/addresses.json').read_text())
links.setdefault('6057',['852422_2060.C'])
textures=root/'public/textures'
atlas=json.loads((root/'public/data/rs-scan-facades.json').read_text())['atlases']
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
materials={}
collections={}

# Colour, surface roughness and metallic fraction from the church materials.
landmark_finishes={
    'churchPlaster':('f4e4cb',.82,0), 'churchWhite':('f6f4ee',.78,0),
    'stonePlinth':('c2bcb0',.88,0), 'copperPatina':('3b8672',.36,.55),
    'darkSpireMetal':('1d2128',.34,.62), 'goldCross':('e6b830',.20,.90),
    'shopGlass':('324657',.13,.16), 'shopDoorArch':('263946',.16,.14),
    'darkOak':('5c381f',.76,0), 'cathedralGlass':('162638',.10,.12),
}

landmark_finishes.update({'HK_'+k:v for k,v in json.loads(
    (root/'src/data/hatvaniho-finishes.json').read_text()).items()})

def wall(key):
    return key.startswith('sv') or key=='plasterClean'

def material(key):
    if key in materials:return materials[key]
    m=bpy.data.materials.new(key)
    materials[key]=m
    m.use_nodes=True
    nodes=m.node_tree.nodes
    bs=nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=.82
    if key.startswith('CO_'):
        _, finish, tint=key.split('_')
        landmark_finishes[key]=(tint,*{'plaster':(.83,0),'glass':(.14,.23),'wood':(.47,0),'metal':(.37,.48)}[finish])
    if key=='sashPane':
        attr=nodes.new('ShaderNodeVertexColor')
        attr.layer_name='rs_wall'
        m.node_tree.links.new(attr.outputs['Color'],bs.inputs['Base Color'])
        bs.inputs['Roughness'].default_value=.13
        bs.inputs['Metallic'].default_value=.18
        return m
    if key in landmark_finishes:
        tint,roughness,metal=landmark_finishes[key]
        linear=tuple(((x/255+.055)/1.055)**2.4 for x in bytes.fromhex(tint))+(1.,)
        m.diffuse_color=linear
        bs.inputs['Base Color'].default_value=linear
        bs.inputs['Roughness'].default_value=roughness
        bs.inputs['Metallic'].default_value=metal
        return m
    tex=None
    if key.startswith('gateSteel'):
        tex=textures/'steel'/(key+'.tga')
        bs.inputs['Metallic'].default_value=.18
        bs.inputs['Roughness'].default_value=.69
    elif key=='scanAtlas_photo_2795_3':tex=root/'src/photos/2795_3.jpg'
    elif key.startswith('scanAtlas_'):tex=textures/'scan-atlases'/atlas[int(key.split('_')[1])]
    elif 'roof' in key.lower():tex=textures/('T_HF_Roof_Terracotta.jpg' if 'Terra' in key else 'T_HF_Roof_Slate.jpg')
    elif key.startswith('winGlass'):tex=textures/'T_HF_Window_Modern.jpg'
    elif wall(key):tex=textures/'T_HF_Plaster_Stucco.jpg'
    if tex:
        node=nodes.new('ShaderNodeTexImage')
        node.image=bpy.data.images.load(str(tex),check_existing=True)
        node.location=(-450,300)
        m.node_tree.links.new(node.outputs[0],bs.inputs['Base Color'])
        roofs_blender.link(key,m,node,bs)
        if wall(key):
            node.location=(-800,300)
            attr=nodes.new('ShaderNodeVertexColor')
            attr.layer_name='rs_wall'
            attr.location=(-800,0)
            tint=nodes.new('ShaderNodeVectorMath')
            tint.operation='MULTIPLY'
            tint.location=(-320,300)
            m.node_tree.links.new(node.outputs['Color'],tint.inputs[0])
            m.node_tree.links.new(attr.outputs['Color'],tint.inputs[1])
            m.node_tree.links.new(tint.outputs[0],bs.inputs['Base Color'])
    elif key.startswith('balcony') and key!='balconyIron':
        bs.inputs['Base Color'].default_value={
          'balconyPanel':(.66,.65,.6,1),'balconyPanelRed':(.373,.046,.048,1),
          'balconyClay':(.45,.095,.045,1),'balconyLeaf':(.062,.128,.03,1)
        }[key]
    elif key=='garageWall':
        bs.inputs['Base Color'].default_value=(.24,.27,.3,1)
        bs.inputs['Metallic'].default_value=.32
        bs.inputs['Roughness'].default_value=.55
    elif key in ('anthraciteMetal','winFrameDark','balconyIron'):
        bs.inputs['Base Color'].default_value=(.06,.07,.08,1)
    return m

cube=[(x,y,z) for z in (-.5,.5) for y in (-.5,.5) for x in (-.5,.5)]
sides=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)]
def build(r):
    coords=[]; polys=[]; uv=[]; slots={}; ids=[]; lookup={}
    colors=[]
    def face(k,pts,tex,n=None,rgb=None):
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
        colors.extend([*(rgb or [1,1,1]),1.]*len(indices))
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
    if any(wall(key) for key in slots):
        layer=mesh.color_attributes.new(name='rs_wall',type='BYTE_COLOR',domain='CORNER')
        layer.data.foreach_set('color',colors)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    obj.location=(cx,cy,r['base'])
    obj['RS_ID']=r['i']
    if 'storeys' in r:
        obj['residential_floors']=r['storeys']
    roofs_blender.tint(obj,r['i'],r.get('roofTint'))
    ref=str(r['i'])
    if ref in addresses:obj['address_spatial_match']=addresses[ref]
    if ref in links:obj['parcels_overlap']=', '.join(links[ref])
    if ref in survey:
        meta=survey[ref]
        obj['ZBGIS_height_m']=meta['h']
        obj['ZBGIS_ref']=meta['ref']
        obj['ZBGIS_height_applied']=bool(r.get('calibrated')) and (r.get('estimate') or {}).get('source') != 'scan'
    if r.get('estimatedRidge'):
        obj['LiDAR_ridge_above_street_m']=r['estimatedRidge']
    if r.get('estimate'):
        info=r['estimate']
        obj['estimated_eave_height_m']=info['h']
        obj['estimate_source']=info['source']
        if info.get('ref'):obj['estimate_reference']=info['ref']
    obj['source']=r['source']
    obj['scan']=any(k.startswith('scanAtlas_') for k in slots)
    group='ZBGIS - nové objekty' if r['source']=='ZBGIS' else 'OSM - zjednodušené' if r['source']=='OSM' else ('Fasády zo skenov' if obj['scan'] else 'Ostatné budovy')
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
bpy.data.texts.new('ZDROJE').write('ÚGKK SR, INSPIRE CP • Geodetický a kartografický ústav Bratislava, ZBGIS BU • CC BY 4.0, priestorové priradenie a odvodené výšky. Farby striech © GKÚ Bratislava, NLC. Pôdorysy © OpenStreetMap contributors ODbL. Adresy podľa registra MV SR, CC0 1.0. Väzby na parcely a adresy sú odhadom podľa polohy.')
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(Path(dst).resolve()),compress=True)
