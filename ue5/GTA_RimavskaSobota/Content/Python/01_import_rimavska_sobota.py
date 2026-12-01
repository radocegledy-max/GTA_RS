"""
GTA: Rimavská Sobota — Unreal Engine 5.5 One-Click World Builder (Step 1/3)
Run inside Unreal Editor: Tools -> Execute Python Script -> 01_import_rimavska_sobota.py

What it does automatically:
  1. Creates a clean Open World level (/Game/Maps/RimavskaSobota_Main)
  2. Imports all 8 terrain-conforming Rimavská Sobota .glb city layers into /Game/City/Meshes
  3. Enables Nanite + Complex-as-Simple Collision on all Static Meshes
  4. Imports 4K ESRI Satellite Orthophoto & 2K Humenné-style OSM Minimap into /Game/City/Textures
  5. Spawns all city layers at world origin (0, 0, 0) aligned 1:1 to the Landscape DEM
  6. Builds a complete Lumen + SkyAtmosphere + VolumetricCloud + Sun + Fog lighting rig
  7. Places PlayerStart on Hlavné námestie facing Kostol sv. Jána Krstiteľa
"""

import json
import os
import unreal

PROJECT_DIR = unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())
UE5_ROOT = os.path.abspath(os.path.join(PROJECT_DIR, ".."))
CITY_DIR = os.path.join(UE5_ROOT, "Assets", "City")
GIS_DIR = os.path.join(UE5_ROOT, "GIS_Data")

GLB_LAYERS = [
    "RS_Buildings_Historic.glb",
    "RS_Buildings_Panelaky.glb",
    "RS_Buildings_Commercial.glb",
    "RS_Buildings_Residential.glb",
    "RS_Landmarks_Hero.glb",
    "RS_Roads_Asphalt.glb",
    "RS_Cycleways_and_Rails.glb",
    "RS_River_Rimava.glb",
]


def import_asset(src_file, dest_path, replace=True):
    if not os.path.exists(src_file):
        unreal.log_warning(f"[GTA-RS] Missing file: {src_file}")
        return None
    task = unreal.AssetImportTask()
    task.filename = src_file
    task.destination_path = dest_path
    task.automated = True
    task.save = True
    task.replace_existing = replace
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    return task.imported_object_paths


def enable_nanite_and_collision(asset_path):
    asset = unreal.EditorAssetLibrary.load_asset(asset_path)
    if not isinstance(asset, unreal.StaticMesh):
        return None
    # Enable Nanite for UE5 Humenné-grade geometry streaming
    nanite = asset.get_editor_property("nanite_settings")
    nanite.enabled = True
    asset.set_editor_property("nanite_settings", nanite)
    # Use complex collision as simple so Chaos Vehicles drive smoothly on real roads
    body_setup = asset.get_editor_property("body_setup")
    if body_setup:
        body_setup.set_editor_property("collision_trace_flag", unreal.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
    unreal.EditorAssetLibrary.save_loaded_asset(asset)
    return asset


def setup_lumen_lighting(actor_subsys):
    # Directional Sun Light (NOTE: UE Python Rotator positional order is (roll, pitch, yaw)!)
    sun = actor_subsys.spawn_actor_from_class(
        unreal.DirectionalLight,
        unreal.Vector(0, 0, 5000),
        unreal.Rotator(roll=0.0, pitch=-42.0, yaw=135.0),
    )
    sun.set_actor_label("RS_Sun_DirectionalLight")
    sc = sun.get_component_by_class(unreal.DirectionalLightComponent)
    sc.set_mobility(unreal.ComponentMobility.MOVABLE)
    sc.set_intensity(10.0)
    sc.set_editor_property("atmosphere_sun_light", True)
    sc.set_editor_property("use_temperature", True)
    sc.set_editor_property("temperature", 5750.0)

    # Sky Atmosphere
    atmo = actor_subsys.spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0, 0, 0))
    atmo.set_actor_label("RS_SkyAtmosphere")

    # SkyLight (Real Time Capture for Lumen)
    sky = actor_subsys.spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 5500))
    sky.set_actor_label("RS_SkyLight_Lumen")
    skc = sky.get_component_by_class(unreal.SkyLightComponent)
    skc.set_mobility(unreal.ComponentMobility.MOVABLE)
    skc.set_editor_property("real_time_capture", True)

    # Volumetric Cloud
    clouds = actor_subsys.spawn_actor_from_class(unreal.VolumetricCloud, unreal.Vector(0, 0, 0))
    clouds.set_actor_label("RS_VolumetricClouds")

    # Exponential Height Fog (subtle clear daylight atmosphere)
    fog = actor_subsys.spawn_actor_from_class(unreal.ExponentialHeightFog, unreal.Vector(0, 0, 0))
    fog.set_actor_label("RS_AtmosphericFog")
    fc = fog.get_component_by_class(unreal.ExponentialHeightFogComponent)
    fc.set_editor_property("fog_density", 0.0003)
    fc.set_editor_property("volumetric_fog", False)

    # Unbound PostProcessVolume tuned for crisp photorealistic daylight
    ppv = actor_subsys.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0))
    ppv.set_actor_label("RS_PostProcess_Lumen")
    ppv.set_editor_property("unbound", True)
    settings = ppv.get_editor_property("settings")
    settings.set_editor_property("override_auto_exposure_bias", True)
    settings.set_editor_property("auto_exposure_bias", 0.15)
    settings.set_editor_property("override_bloom_intensity", True)
    settings.set_editor_property("bloom_intensity", 0.45)
    ppv.set_editor_property("settings", settings)


def main():
    unreal.log("================================================================")
    unreal.log("[GTA-RS] Starting Rimavská Sobota UE5 World Import...")
    unreal.log("================================================================")

    level_subsys = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    actor_subsys = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)

    unreal.EditorAssetLibrary.make_directory("/Game/Maps")
    unreal.EditorAssetLibrary.make_directory("/Game/City/Meshes")
    unreal.EditorAssetLibrary.make_directory("/Game/City/Textures")
    unreal.EditorAssetLibrary.make_directory("/Game/City/Materials")

    level_path = "/Game/Maps/RimavskaSobota_Main"
    level_subsys.new_level(level_path)

    # 1. Import 4K Orthophoto & 2K Minimap Textures
    import_asset(os.path.join(GIS_DIR, "RS_Orthophoto_4096.jpg"), "/Game/City/Textures")
    import_asset(os.path.join(GIS_DIR, "RS_Minimap_OSM_2048.png"), "/Game/City/Textures")

    # 2. Import all 8 City .glb layers & spawn at exact origin
    spawned = 0
    for fname in GLB_LAYERS:
        full_path = os.path.join(CITY_DIR, fname)
        layer_name = os.path.splitext(fname)[0]
        imported = import_asset(full_path, f"/Game/City/Meshes/{layer_name}")
        if not imported:
            continue
        for asset_path in imported:
            sm = enable_nanite_and_collision(asset_path)
            if sm is not None:
                actor = actor_subsys.spawn_actor_from_object(sm, unreal.Vector(0.0, 0.0, 0.0), unreal.Rotator(0.0, 0.0, 0.0))
                if actor:
                    actor.set_actor_label(layer_name)
                    spawned += 1

    # 3. Setup Lumen Lighting & Atmosphere
    setup_lumen_lighting(actor_subsys)

    # 4. Place PlayerStart on Hlavné námestie facing Kostol sv. Jána Krstiteľa
    # Local OSM meters: (-325, -135) -> UE5 cm: X=-32500, Y=-13500, Z=+300
    ps = actor_subsys.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(-32500.0, -13500.0, 350.0), unreal.Rotator(0.0, 90.0, 0.0))
    if ps:
        ps.set_actor_label("RS_PlayerStart_HlavneNamestie")

    level_subsys.save_current_level()

    # Print exact Landscape Heightmap instructions from terrain_metadata.json
    meta_file = os.path.join(GIS_DIR, "terrain_metadata.json")
    if os.path.exists(meta_file):
        meta = json.load(open(meta_file, "r", encoding="utf-8"))
        hm = meta["heightmap"]
        unreal.log("================================================================")
        unreal.log(f"[GTA-RS] DONE! Spawned {spawned} Nanite city layers + Lumen lighting.")
        unreal.log("[GTA-RS] NEXT STEP — Import 16-bit Real Terrain Landscape (15 sec):")
        unreal.log(f"  1. Switch Mode -> Landscape -> Import from File")
        unreal.log(f"  2. Heightmap File: {os.path.join(GIS_DIR, hm['png_16bit'])}")
        unreal.log(f"  3. Location (cm):  X={hm['ue5_landscape_location_cm'][0]}, Y={hm['ue5_landscape_location_cm'][1]}, Z={hm['ue5_landscape_location_cm'][2]}")
        unreal.log(f"  4. Scale (cm):     X={hm['ue5_landscape_scale_cm'][0]}, Y={hm['ue5_landscape_scale_cm'][1]}, Z={hm['ue5_landscape_scale_cm'][2]}")
        unreal.log(f"  5. Click Import -> then run 02_create_pbr_materials.py!")
        unreal.log("================================================================")


if __name__ == "__main__":
    main()
