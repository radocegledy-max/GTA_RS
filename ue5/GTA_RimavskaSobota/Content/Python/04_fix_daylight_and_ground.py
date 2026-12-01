"""
GTA: Rimavská Sobota — Instant Daylight, 4K Satellite Terrain & Camera Fix
Run inside Unreal Editor: Tools -> Execute Python Script -> 04_fix_daylight_and_ground.py

Fixes the black viewport immediately on an already-imported RimavskaSobota_Main level:
  1. Points RS_Sun_DirectionalLight downward at sunny afternoon angle (pitch=-42, yaw=135)
  2. Clears dense black fog (fog_density=0.0003) & refreshes Lumen SkyLight
  3. Imports & spawns RS_Terrain_Ground.glb (real 3D DEM hills of Rimavská Sobota)
     and automatically binds the 4K ESRI Satellite Orthophoto material to it
  4. Aims the Editor Viewport camera directly at Hlavné námestie in bright daylight!
"""

import os
import unreal

PROJECT_DIR = unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())
UE5_ROOT = os.path.abspath(os.path.join(PROJECT_DIR, ".."))
TERRAIN_GLB = os.path.join(UE5_ROOT, "Assets", "City", "RS_Terrain_Ground.glb")

MEL = unreal.MaterialEditingLibrary
EAL = unreal.EditorAssetLibrary
AT = unreal.AssetToolsHelpers.get_asset_tools()


def create_orthophoto_mesh_material():
    mat_path = "/Game/City/Materials/M_RS_Terrain_Orthophoto_Mesh"
    if EAL.does_asset_exist(mat_path):
        EAL.delete_asset(mat_path)

    mat = AT.create_asset("M_RS_Terrain_Orthophoto_Mesh", "/Game/City/Materials", unreal.Material, unreal.MaterialFactoryNew())
    tex = EAL.load_asset("/Game/City/Textures/RS_Orthophoto_4096")

    uv = MEL.create_material_expression(mat, unreal.MaterialExpressionTextureCoordinate, -550, -100)
    tex_sample = MEL.create_material_expression(mat, unreal.MaterialExpressionTextureSample, -280, -100)
    if tex:
        tex_sample.texture = tex
    MEL.connect_material_expressions(uv, "", tex_sample, "UVs")
    MEL.connect_material_property(tex_sample, "RGB", unreal.MaterialProperty.MP_BASE_COLOR)

    rough = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -260, 140)
    rough.set_editor_property("r", 0.90)
    MEL.connect_material_property(rough, "", unreal.MaterialProperty.MP_ROUGHNESS)

    spec = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -260, 240)
    spec.set_editor_property("r", 0.20)
    MEL.connect_material_property(spec, "", unreal.MaterialProperty.MP_SPECULAR)

    MEL.recompile_material(mat)
    EAL.save_loaded_asset(mat)
    return mat


def main():
    actor_subsys = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    level_subsys = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)

    # 1. Fix Sun angle, Fog, SkyLight, and PostProcess exposure
    historic_center = None
    existing_terrain = None
    for actor in actor_subsys.get_all_level_actors():
        lbl = actor.get_actor_label()
        if lbl == "RS_Sun_DirectionalLight":
            actor.set_actor_rotation(unreal.Rotator(roll=0.0, pitch=-42.0, yaw=135.0), False)
            sc = actor.get_component_by_class(unreal.DirectionalLightComponent)
            if sc:
                sc.set_intensity(10.0)
                sc.set_editor_property("atmosphere_sun_light", True)
            unreal.log("[GTA-RS] Fixed Sun angle -> pitch=-42 deg (sunny daylight!)")
        elif lbl == "RS_AtmosphericFog":
            fc = actor.get_component_by_class(unreal.ExponentialHeightFogComponent)
            if fc:
                fc.set_editor_property("fog_density", 0.0003)
                fc.set_editor_property("volumetric_fog", False)
        elif lbl == "RS_SkyLight_Lumen":
            skc = actor.get_component_by_class(unreal.SkyLightComponent)
            if skc:
                skc.set_intensity(1.25)
                skc.set_editor_property("real_time_capture", True)
                skc.recapture_sky()
        elif lbl == "RS_PostProcess_Lumen":
            settings = actor.get_editor_property("settings")
            settings.set_editor_property("override_auto_exposure_bias", True)
            settings.set_editor_property("auto_exposure_bias", 0.4)
            actor.set_editor_property("settings", settings)
        elif lbl == "RS_Buildings_Historic":
            origin, extent = actor.get_actor_bounds(False)
            historic_center = origin
            unreal.log(f"[GTA-RS] Historic center bounds: origin={origin}, extent={extent}")
        elif lbl == "RS_Terrain_Ground":
            existing_terrain = actor

    # 2. Import & spawn real 3D DEM Terrain with 4K Satellite Orthophoto
    if os.path.exists(TERRAIN_GLB):
        task = unreal.AssetImportTask()
        task.filename = TERRAIN_GLB
        task.destination_path = "/Game/City/Meshes/RS_Terrain_Ground"
        task.automated = True
        task.save = True
        task.replace_existing = True
        unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])

        ortho_mat = create_orthophoto_mesh_material()
        for asset_path in (task.imported_object_paths or []):
            sm = unreal.EditorAssetLibrary.load_asset(asset_path)
            if isinstance(sm, unreal.StaticMesh):
                body_setup = sm.get_editor_property("body_setup")
                if body_setup:
                    body_setup.set_editor_property("collision_trace_flag", unreal.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
                unreal.EditorAssetLibrary.save_loaded_asset(sm)

                if existing_terrain:
                    actor_subsys.destroy_actor(existing_terrain)
                ter_actor = actor_subsys.spawn_actor_from_object(sm, unreal.Vector(0.0, 0.0, 0.0), unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0))
                if ter_actor:
                    ter_actor.set_actor_label("RS_Terrain_Ground")
                    smc = ter_actor.get_component_by_class(unreal.StaticMeshComponent)
                    if smc and ortho_mat:
                        smc.set_material(0, ortho_mat)
                    unreal.log("[GTA-RS] Spawned 3D DEM Terrain with 4K Satellite Orthophoto!")
                break

    # 3. Aim Editor Viewport Camera straight at Hlavné námestie in bright daylight!
    target = historic_center if historic_center else unreal.Vector(-32500.0, -10000.0, 400.0)
    cam_pos = unreal.Vector(target.x - 16000.0, target.y - 14000.0, target.z + 11000.0)
    cam_rot = unreal.Rotator(roll=0.0, pitch=-32.0, yaw=40.0)
    try:
        ue_subsys = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
        if ue_subsys:
            ue_subsys.set_level_viewport_camera_info(cam_pos, cam_rot)
    except Exception:
        pass

    level_subsys.save_current_level()
    unreal.log("[GTA-RS] DONE! Sunny Rimavská Sobota + 4K Satellite 3D Terrain is ready — press PLAY!")


if __name__ == "__main__":
    main()
