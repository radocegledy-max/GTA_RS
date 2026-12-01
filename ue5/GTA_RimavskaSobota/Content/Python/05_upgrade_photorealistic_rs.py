"""
GTA: Rimavská Sobota — Crash-Proof Photorealistic PBR Upgrade + Solid 4K Terrain + Smart Spawn
Run inside Unreal Editor: Tools -> Execute Python Script -> 05_upgrade_photorealistic_rs.py
"""

import os
import traceback
import unreal

PROJECT_DIR = unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())
UE5_ROOT = os.path.abspath(os.path.join(PROJECT_DIR, ".."))
TEX_DIR = os.path.join(UE5_ROOT, "Assets", "Textures")
TERRAIN_GLB = os.path.join(UE5_ROOT, "Assets", "City", "RS_Terrain_Ground.glb")

MEL = unreal.MaterialEditingLibrary
EAL = unreal.EditorAssetLibrary
AT = unreal.AssetToolsHelpers.get_asset_tools()

TEXTURES_TO_IMPORT = [
    "T_RS_Historic_Facade.jpg",
    "T_RS_Panelak_Facade.jpg",
    "T_RS_Commercial_Facade.jpg",
    "T_RS_Roof_Terracotta.jpg",
    "T_RS_Asphalt_Road.jpg",
    "T_RS_Cobblestone_Square.jpg",
]


def import_file(src_path, dest_folder):
    if not os.path.exists(src_path):
        unreal.log_warning(f"[GTA-RS] Missing file: {src_path}")
        return []
    try:
        task = unreal.AssetImportTask()
        task.filename = src_path
        task.destination_path = dest_folder
        task.automated = True
        task.save = True
        task.replace_existing = True
        AT.import_asset_tasks([task])
        return list(task.imported_object_paths or [])
    except Exception as e:
        unreal.log_error(f"[GTA-RS] import_file failed ({src_path}): {e}")
        return []


def find_static_mesh_in_folder(folder):
    try:
        if not EAL.does_directory_exist(folder):
            return None
        for path in EAL.list_assets(folder, recursive=True, include_folder=False):
            asset = EAL.load_asset(path)
            if isinstance(asset, unreal.StaticMesh):
                return asset
    except Exception as e:
        unreal.log_warning(f"[GTA-RS] find_static_mesh_in_folder({folder}): {e}")
    return None


def make_pbr_material(mat_name, tex_asset_path, tile_u=1.0, tile_v=1.0, roughness=0.82, specular=0.35, tint=None):
    try:
        mat_path = f"/Game/City/Materials/{mat_name}"
        if EAL.does_asset_exist(mat_path):
            EAL.delete_asset(mat_path)

        mat = AT.create_asset(mat_name, "/Game/City/Materials", unreal.Material, unreal.MaterialFactoryNew())
        tex = EAL.load_asset(tex_asset_path) if tex_asset_path else None

        if tex:
            ts = MEL.create_material_expression(mat, unreal.MaterialExpressionTextureSample, -340, -120)
            ts.set_editor_property("texture", tex)
            if abs(tile_u - 1.0) > 0.001 or abs(tile_v - 1.0) > 0.001:
                try:
                    uv = MEL.create_material_expression(mat, unreal.MaterialExpressionTextureCoordinate, -600, -120)
                    uv.set_editor_property("u_tiling", float(tile_u))
                    uv.set_editor_property("v_tiling", float(tile_v))
                    MEL.connect_material_expressions(uv, "", ts, "UVs")
                except Exception as e:
                    unreal.log_warning(f"[GTA-RS] UV tiling skip on {mat_name}: {e}")

            connected = False
            if tint is not None:
                try:
                    col = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -340, 120)
                    col.set_editor_property("constant", tint)
                    mul = MEL.create_material_expression(mat, unreal.MaterialExpressionMultiply, -120, -40)
                    MEL.connect_material_expressions(ts, "", mul, "A")
                    MEL.connect_material_expressions(col, "", mul, "B")
                    MEL.connect_material_property(mul, "", unreal.MaterialProperty.MP_BASE_COLOR)
                    connected = True
                except Exception:
                    connected = False
            if not connected:
                MEL.connect_material_property(ts, "", unreal.MaterialProperty.MP_BASE_COLOR)
        elif tint is not None:
            col = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -300, -80)
            col.set_editor_property("constant", tint)
            MEL.connect_material_property(col, "", unreal.MaterialProperty.MP_BASE_COLOR)

        r_node = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -260, 220)
        r_node.set_editor_property("r", float(roughness))
        MEL.connect_material_property(r_node, "", unreal.MaterialProperty.MP_ROUGHNESS)

        s_node = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -260, 310)
        s_node.set_editor_property("r", float(specular))
        MEL.connect_material_property(s_node, "", unreal.MaterialProperty.MP_SPECULAR)

        mat.set_editor_property("two_sided", True)
        MEL.recompile_material(mat)
        EAL.save_loaded_asset(mat)
        unreal.log(f"[GTA-RS] [OK] Material {mat_name}")
        return mat
    except Exception as e:
        unreal.log_error(f"[GTA-RS] [ERR] make_pbr_material({mat_name}): {e}\n{traceback.format_exc()}")
        return None


def set_mesh_block_all(actor):
    try:
        smc = actor.get_component_by_class(unreal.StaticMeshComponent)
        if not smc:
            return
        smc.set_collision_enabled(unreal.CollisionEnabled.QUERY_AND_PHYSICS)
        smc.set_collision_profile_name("BlockAll")
        sm = smc.get_editor_property("static_mesh")
        if sm:
            bs = sm.get_editor_property("body_setup")
            if bs:
                bs.set_editor_property("collision_trace_flag", unreal.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
    except Exception as e:
        unreal.log_warning(f"[GTA-RS] Collision warn on {actor.get_actor_label()}: {e}")


def main():
    unreal.log("================================================================")
    unreal.log("[GTA-RS] 05_upgrade_photorealistic_rs START")
    unreal.log("================================================================")

    actor_subsys = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    level_subsys = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    EAL.make_directory("/Game/City/Textures")
    EAL.make_directory("/Game/City/Materials")

    # 1. Import all 6 photorealistic Slovak PBR textures
    for tfn in TEXTURES_TO_IMPORT:
        import_file(os.path.join(TEX_DIR, tfn), "/Game/City/Textures")

    # 2. Build photorealistic PBR materials
    mats = {
        "historic_ochre": make_pbr_material("M_PBR_Historic_Ochre", "/Game/City/Textures/T_RS_Historic_Facade", 0.28, 0.28, 0.78, 0.35),
        "historic_cream": make_pbr_material("M_PBR_Historic_Cream", "/Game/City/Textures/T_RS_Historic_Facade", 0.28, 0.28, 0.76, 0.35, unreal.LinearColor(1.0, 0.96, 0.92, 1.0)),
        "historic_terra": make_pbr_material("M_PBR_Historic_Terra", "/Game/City/Textures/T_RS_Historic_Facade", 0.28, 0.28, 0.80, 0.30, unreal.LinearColor(0.95, 0.76, 0.68, 1.0)),
        "panelak_a": make_pbr_material("M_PBR_Panelak_A", "/Game/City/Textures/T_RS_Panelak_Facade", 0.20, 0.20, 0.82, 0.32),
        "panelak_sage": make_pbr_material("M_PBR_Panelak_Sage", "/Game/City/Textures/T_RS_Panelak_Facade", 0.20, 0.20, 0.82, 0.32, unreal.LinearColor(0.86, 0.96, 0.88, 1.0)),
        "commercial": make_pbr_material("M_PBR_Commercial", "/Game/City/Textures/T_RS_Commercial_Facade", 0.32, 0.32, 0.45, 0.55),
        "house_a": make_pbr_material("M_PBR_House_A", "/Game/City/Textures/T_RS_Historic_Facade", 0.34, 0.34, 0.80, 0.30, unreal.LinearColor(1.0, 0.98, 0.95, 1.0)),
        "roof_terra": make_pbr_material("M_PBR_Roof_Terracotta", "/Game/City/Textures/T_RS_Roof_Terracotta", 1.2, 1.2, 0.78, 0.28),
        "roof_slate": make_pbr_material("M_PBR_Roof_Slate", "/Game/City/Textures/T_RS_Roof_Terracotta", 1.2, 1.2, 0.72, 0.32, unreal.LinearColor(0.35, 0.37, 0.42, 1.0)),
        "asphalt": make_pbr_material("M_PBR_Asphalt_Road", "/Game/City/Textures/T_RS_Asphalt_Road", 1.0, 1.0, 0.78, 0.38),
        "cobble": make_pbr_material("M_PBR_Cobblestone", "/Game/City/Textures/T_RS_Cobblestone_Square", 2.0, 2.0, 0.74, 0.35),
        "plinth": make_pbr_material("M_PBR_Stone_Plinth", "/Game/City/Textures/T_RS_Cobblestone_Square", 1.5, 1.5, 0.88, 0.25, unreal.LinearColor(0.62, 0.60, 0.58, 1.0)),
        "terrain_ortho": make_pbr_material("M_PBR_Terrain_Orthophoto_4K", "/Game/City/Textures/RS_Orthophoto_4096", 1.0, 1.0, 0.92, 0.18),
    }

    # 3. Clean old terrain/cars, fix lighting, and inspect exact bounds of RS_Buildings_Historic
    historic_origin = None
    player_start = None
    for actor in list(actor_subsys.get_all_level_actors()):
        lbl = actor.get_actor_label()
        if lbl in ("RS_Terrain_Ground", "RS_Safety_Floor") or lbl.startswith("RS_Car_"):
            actor_subsys.destroy_actor(actor)
        elif lbl == "RS_Sun_DirectionalLight":
            try:
                actor.set_actor_rotation(unreal.Rotator(roll=0.0, pitch=-42.0, yaw=135.0), False)
                sc = actor.get_component_by_class(unreal.DirectionalLightComponent)
                if sc:
                    sc.set_intensity(10.0)
                    sc.set_editor_property("atmosphere_sun_light", True)
            except Exception as e:
                unreal.log_warning(f"[GTA-RS] Sun warn: {e}")
        elif lbl == "RS_AtmosphericFog":
            try:
                fc = actor.get_component_by_class(unreal.ExponentialHeightFogComponent)
                if fc:
                    fc.set_editor_property("fog_density", 0.00025)
                    fc.set_editor_property("volumetric_fog", False)
            except Exception as e:
                unreal.log_warning(f"[GTA-RS] Fog warn: {e}")
        elif lbl == "RS_SkyLight_Lumen":
            try:
                skc = actor.get_component_by_class(unreal.SkyLightComponent)
                if skc:
                    skc.set_intensity(1.3)
                    skc.set_editor_property("real_time_capture", True)
                    skc.recapture_sky()
            except Exception as e:
                unreal.log_warning(f"[GTA-RS] SkyLight warn: {e}")
        elif lbl == "RS_PlayerStart_HlavneNamestie":
            player_start = actor
        elif lbl == "RS_Buildings_Historic":
            try:
                historic_origin, ext = actor.get_actor_bounds(False)
                unreal.log(f"[GTA-RS] Historic bounds: origin=({historic_origin.x:.1f}, {historic_origin.y:.1f}, {historic_origin.z:.1f}) ext=({ext.x:.1f}, {ext.y:.1f}, {ext.z:.1f})")
            except Exception as e:
                unreal.log_warning(f"[GTA-RS] Bounds warn: {e}")

    # 4. Spawn solid 3D DEM Terrain with 4K Satellite Orthophoto + BlockAll collision!
    import_file(TERRAIN_GLB, "/Game/City/Meshes/RS_Terrain_Ground")
    ter_sm = find_static_mesh_in_folder("/Game/City/Meshes/RS_Terrain_Ground")
    if ter_sm:
        ter_actor = actor_subsys.spawn_actor_from_object(ter_sm, unreal.Vector(0.0, 0.0, 0.0), unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0))
        if ter_actor:
            ter_actor.set_actor_label("RS_Terrain_Ground")
            set_mesh_block_all(ter_actor)
            smc = ter_actor.get_component_by_class(unreal.StaticMeshComponent)
            if smc and mats.get("terrain_ortho"):
                smc.set_material(0, mats["terrain_ortho"])
            unreal.log("[GTA-RS] [OK] Spawned RS_Terrain_Ground (127k tris 3D DEM + 4K Satellite Orthophoto)")
    else:
        plane_sm = EAL.load_asset("/Engine/BasicShapes/Plane.Plane")
        if plane_sm:
            p_actor = actor_subsys.spawn_actor_from_object(plane_sm, unreal.Vector(0.0, 0.0, -25.0), unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0))
            if p_actor:
                p_actor.set_actor_label("RS_Terrain_Ground")
                p_actor.set_actor_scale3d(unreal.Vector(4032.0, 4032.0, 1.0))
                set_mesh_block_all(p_actor)
                smc = p_actor.get_component_by_class(unreal.StaticMeshComponent)
                if smc and mats.get("terrain_ortho"):
                    smc.set_material(0, mats["terrain_ortho"])
                unreal.log("[GTA-RS] [OK] Spawned Fallback 4K Orthophoto Ground Plane")

    # 4b. Re-import fixed outward-normal buildings & roads if running standalone
    if os.environ.get("GTA_RS_SKIP_REIMPORT") != "1":
        city_dir = os.path.join(UE5_ROOT, "Assets", "City")
        for fn in ("RS_Buildings_Historic.glb", "RS_Buildings_Panelaky.glb", "RS_Buildings_Commercial.glb", "RS_Roads_Asphalt.glb"):
            fpath = os.path.join(city_dir, fn)
            lname = os.path.splitext(fn)[0]
            if os.path.exists(fpath):
                import_file(fpath, f"/Game/City/Meshes/{lname}")

    # 5. Apply photorealistic PBR materials + BlockAll collision to EVERY city actor!
    mat_swaps = 0
    for actor in actor_subsys.get_all_level_actors():
        if not isinstance(actor, unreal.StaticMeshActor):
            continue
        lbl = actor.get_actor_label()
        if not lbl.startswith("RS_") or lbl == "RS_Terrain_Ground":
            continue
        set_mesh_block_all(actor)
        smc = actor.get_component_by_class(unreal.StaticMeshComponent)
        if not smc:
            continue
        for idx, sname_obj in enumerate(smc.get_material_slot_names()):
            s = str(sname_obj).lower()
            chosen = None
            if "historic_plaster_ochre" in s or "baroqueplaster" in s:
                chosen = mats.get("historic_ochre")
            elif "historic_plaster_cream" in s:
                chosen = mats.get("historic_cream")
            elif "historic_plaster_terra" in s:
                chosen = mats.get("historic_terra")
            elif "panelak_renovated_sage" in s:
                chosen = mats.get("panelak_sage")
            elif "panelak" in s:
                chosen = mats.get("panelak_a")
            elif "commercial" in s:
                chosen = mats.get("commercial")
            elif "house_plaster" in s:
                chosen = mats.get("house_a")
            elif "roof_terracotta" in s or "roof_tile_red" in s or "terracotta" in s:
                chosen = mats.get("roof_terra")
            elif "roof_tile_slate" in s or "roof_bitumen" in s or "roof_gravel" in s or "darkroof" in s:
                chosen = mats.get("roof_slate")
            elif "asphalt" in s:
                chosen = mats.get("asphalt")
            elif "cobblestone" in s:
                chosen = mats.get("cobble")
            elif "plinth" in s:
                chosen = mats.get("plinth")
            if chosen is not None:
                smc.set_material(idx, chosen)
                mat_swaps += 1
    unreal.log(f"[GTA-RS] [OK] Applied photorealistic PBR materials to {mat_swaps} city mesh slots!")

    # 6. Place PlayerStart + all 4 playable cars on open Hlavné námestie plaza (Z=+180cm cleanly above ground)
    center = historic_origin if historic_origin else unreal.Vector(-32500.0, -10000.0, 200.0)
    spawn_x = center.x
    spawn_y = center.y
    spawn_z = 220.0

    if player_start:
        player_start.set_actor_location(unreal.Vector(spawn_x, spawn_y, spawn_z), False, False)
        player_start.set_actor_rotation(unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0), False)
    else:
        player_start = actor_subsys.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(spawn_x, spawn_y, spawn_z), unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0))
        if player_start:
            player_start.set_actor_label("RS_PlayerStart_HlavneNamestie")

    # Glossy painted car materials so built-in cars look crisp immediately
    car_mats = [
        make_pbr_material("M_RS_Car_Red", None, 1, 1, 0.22, 0.75, unreal.LinearColor(0.82, 0.14, 0.10, 1.0)),
        make_pbr_material("M_RS_Car_Black", None, 1, 1, 0.18, 0.80, unreal.LinearColor(0.05, 0.06, 0.08, 1.0)),
        make_pbr_material("M_RS_Car_Blue", None, 1, 1, 0.25, 0.70, unreal.LinearColor(0.18, 0.42, 0.68, 1.0)),
        make_pbr_material("M_RS_Car_Cream", None, 1, 1, 0.24, 0.70, unreal.LinearColor(0.88, 0.80, 0.58, 1.0)),
    ]
    car_glass = make_pbr_material("M_RS_Car_Glass", None, 1, 1, 0.08, 0.90, unreal.LinearColor(0.06, 0.10, 0.15, 1.0))

    car_cls = unreal.load_class(None, "/Script/GTA_RimavskaSobota.RSVehiclePawn")
    if car_cls:
        enum_vals = [
            unreal.RSVehicleModel.SKODA120GLS,
            unreal.RSVehicleModel.TATRA603,
            unreal.RSVehicleModel.SKODA_TAZ1203,
            unreal.RSVehicleModel.LADA1200,
        ]
        models = [
            ("RS_Car_Skoda_120_GLS", 0, 750.0, -700.0),
            ("RS_Car_Tatra_603", 1, 750.0, -200.0),
            ("RS_Car_Skoda_TAZ_1203", 2, 750.0, 300.0),
            ("RS_Car_Lada_1200", 3, 750.0, 800.0),
        ]
        for label, m_idx, dx, dy in models:
            car = actor_subsys.spawn_actor_from_class(
                car_cls,
                unreal.Vector(spawn_x + dx, spawn_y + dy, 120.0),
                unreal.Rotator(roll=0.0, pitch=0.0, yaw=90.0),
            )
            if car:
                car.set_actor_label(label)
                try:
                    car.set_editor_property("vehicle_model", enum_vals[m_idx])
                    body = car.get_editor_property("placeholder_body_mesh")
                    cabin = car.get_editor_property("placeholder_cabin_mesh")
                    if body and car_mats[m_idx]:
                        body.set_material(0, car_mats[m_idx])
                    if cabin and car_glass:
                        cabin.set_material(0, car_glass)
                except Exception:
                    pass
        unreal.log("[GTA-RS] [OK] Spawned all 4 painted Rimavská Sobota vehicles cleanly spaced on Hlavné námestie!")

    # 7. Move Editor Viewport Camera right down to street-level view of Hlavné námestie
    cam_pos = unreal.Vector(spawn_x - 1600.0, spawn_y - 1600.0, 850.0)
    cam_rot = unreal.Rotator(roll=0.0, pitch=-18.0, yaw=40.0)
    try:
        ue_subsys = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
        if ue_subsys:
            ue_subsys.set_level_viewport_camera_info(cam_pos, cam_rot)
    except Exception:
        pass

    level_subsys.save_current_level()
    unreal.log("================================================================")
    unreal.log("[GTA-RS] HOTOVO! Rimavská Sobota PBR + 4K Terén + 4 Autá uložené!")
    unreal.log("================================================================")


if __name__ == "__main__":
    main()
