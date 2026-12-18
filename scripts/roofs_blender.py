"""Use per-building colour factors on shared roof materials in Blender."""
import json
from pathlib import Path
import bpy

root=Path(__file__).resolve().parents[1]/'public'
survey=json.loads((root/'data/rs-roof-survey.json').read_text())
homes=json.loads((root.parent/'src/data/sobotka-homes.json').read_text())
for idx,house in homes.items():
    if 'rgb' in house:
        survey.setdefault(idx,[house.get('colourSource','ortho-west'),
                               *(channel/1000 for channel in house['rgb'])])
materials={
    'roofTerra':('Roof_Terracotta','f4ece6'),
    'roofChurchTerra':('Roof_Terracotta','f8dcd0'),
    'roofBrownTile':('Roof_Terracotta','9e786a'),
    'roofSlate':('Roof_Slate','d6dce4'),
    'roofBitumen':('Asphalt_Road','626872'),
    'roofFlatWhite':('Plaster_Stucco','dcdedf'),
}

def link(key,mat,node,shader):
    if key not in materials:return
    texture,tint_hex=materials[key]
    node.image=bpy.data.images.load(str(root/'textures'/('T_HF_'+texture+'.jpg')),check_existing=True)
    node.location=(-840,360)
    tree=mat.node_tree
    info=tree.nodes.new('ShaderNodeAttribute')
    info.attribute_type='OBJECT'
    info.attribute_name='rs_roof_linear'
    info.location=(-840,0)
    tint=tree.nodes.new('ShaderNodeVectorMath')
    tint.operation='MULTIPLY'
    tint.inputs[1].default_value=[((x/255+.055)/1.055)**2.4 for x in bytes.fromhex(tint_hex)]
    tint.location=(-550,0)
    color=tree.nodes.new('ShaderNodeVectorMath')
    color.operation='MULTIPLY'
    color.location=(-260,320)
    tree.links.new(info.outputs['Vector'],tint.inputs[0])
    tree.links.new(node.outputs['Color'],color.inputs[0])
    tree.links.new(tint.outputs[0],color.inputs[1])
    tree.links.new(color.outputs[0],shader.inputs['Base Color'])

def tint(obj,idx,adjusted=None):
    source,*rgb=survey.get(str(idx),['model',1.,1.,1.])
    obj['rs_roof_linear']=adjusted or rgb
    obj['roof_colour_source']=source
    if source=='ortho-west':
        obj['roof_credits']='Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community'
    if source.startswith('zbgis'):
        obj['roof_credits']='Ortofotomozaika SR © GKÚ Bratislava, NLC'
        bpy.context.scene['roof_credits']='Ortofotomozaika SR © GKÚ Bratislava, NLC · https://www.gku.sk/geoportal/zbgis/ortofotomozaika/'
