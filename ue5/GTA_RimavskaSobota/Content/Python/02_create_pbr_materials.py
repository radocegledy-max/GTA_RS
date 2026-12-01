"""
GTA: Rimavská Sobota — Unreal Engine 5.5 PBR Landscape & City Material Builder (Step 2/3)
Run inside Unreal Editor: Tools -> Execute Python Script -> 02_create_pbr_materials.py

Automatically creates:
  - /Game/City/Materials/M_RS_Landscape_Orthophoto
      Maps the 4K ESRI satellite orthophoto 1:1 across the 4032m x 4032m Landscape!
  - /Game/City/Materials/M_RS_Water_Rimava_PBR
      Reflective dark-teal water shader for the Rimava river & Kurinec.
  - Auto-assigns M_RS_Landscape_Orthophoto to any Landscape actor in the level!
"""

import unreal

MEL = unreal.MaterialEditingLibrary
EAL = unreal.EditorAssetLibrary
AT = unreal.AssetToolsHelpers.get_asset_tools()


def create_landscape_orthophoto_material():
    mat_path = "/Game/City/Materials/M_RS_Landscape_Orthophoto"
    if EAL.does_asset_exist(mat_path):
        EAL.delete_asset(mat_path)

    mat = AT.create_asset("M_RS_Landscape_Orthophoto", "/Game/City/Materials", unreal.Material, unreal.MaterialFactoryNew())
    tex = EAL.load_asset("/Game/City/Textures/RS_Orthophoto_4096")

    # LandscapeLayerCoords mapped across 1008 quads (1009x1009 heightmap)
    coords = MEL.create_material_expression(mat, unreal.MaterialExpressionLandscapeLayerCoords, -650, -100)
    coords.set_editor_property("mapping_scale", 1008.0)

    tex_sample = MEL.create_material_expression(mat, unreal.MaterialExpressionTextureSample, -320, -100)
    if tex:
        tex_sample.texture = tex
    MEL.connect_material_expressions(coords, "", tex_sample, "UVs")
    MEL.connect_material_property(tex_sample, "RGB", unreal.MaterialProperty.MP_BASE_COLOR)

    # Matte natural ground roughness (0.88) so grass/fields don't shine like plastic
    rough = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -260, 140)
    rough.set_editor_property("r", 0.88)
    MEL.connect_material_property(rough, "", unreal.MaterialProperty.MP_ROUGHNESS)

    spec = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -260, 240)
    spec.set_editor_property("r", 0.25)
    MEL.connect_material_property(spec, "", unreal.MaterialProperty.MP_SPECULAR)

    MEL.recompile_material(mat)
    EAL.save_loaded_asset(mat)
    unreal.log(f"[GTA-RS] Created Landscape Orthophoto Material -> {mat_path}")
    return mat


def create_water_material():
    mat_path = "/Game/City/Materials/M_RS_Water_Rimava_PBR"
    if EAL.does_asset_exist(mat_path):
        EAL.delete_asset(mat_path)

    mat = AT.create_asset("M_RS_Water_Rimava_PBR", "/Game/City/Materials", unreal.Material, unreal.MaterialFactoryNew())

    color = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -300, -100)
    color.set_editor_property("constant", unreal.LinearColor(0.03, 0.11, 0.14, 1.0))
    MEL.connect_material_property(color, "", unreal.MaterialProperty.MP_BASE_COLOR)

    rough = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -300, 80)
    rough.set_editor_property("r", 0.05)
    MEL.connect_material_property(rough, "", unreal.MaterialProperty.MP_ROUGHNESS)

    spec = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -300, 180)
    spec.set_editor_property("r", 0.9)
    MEL.connect_material_property(spec, "", unreal.MaterialProperty.MP_SPECULAR)

    MEL.recompile_material(mat)
    EAL.save_loaded_asset(mat)
    unreal.log(f"[GTA-RS] Created Rimava Water Material -> {mat_path}")
    return mat


def apply_to_level(landscape_mat, water_mat):
    actor_subsys = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    applied_landscape = 0
    for actor in actor_subsys.get_all_level_actors():
        if isinstance(actor, unreal.LandscapeProxy):
            actor.set_editor_property("landscape_material", landscape_mat)
            applied_landscape += 1
        elif actor.get_actor_label() == "RS_River_Rimava":
            smc = actor.get_component_by_class(unreal.StaticMeshComponent)
            if smc:
                smc.set_material(0, water_mat)

    unreal.log(f"[GTA-RS] Applied 4K Orthophoto Material to {applied_landscape} Landscape actor(s).")
    if applied_landscape == 0:
        unreal.log_warning("[GTA-RS] No Landscape found yet — import RS_Terrain_Heightmap_1009x1009_16bit.png first, then re-run this script!")


def main():
    lmat = create_landscape_orthophoto_material()
    wmat = create_water_material()
    apply_to_level(lmat, wmat)
    unreal.get_editor_subsystem(unreal.LevelEditorSubsystem).save_current_level()
    unreal.log("[GTA-RS] Step 2 complete! Now drag Quixel Megascans / Fab 4K materials onto building material slots for photorealism.")


if __name__ == "__main__":
    main()
