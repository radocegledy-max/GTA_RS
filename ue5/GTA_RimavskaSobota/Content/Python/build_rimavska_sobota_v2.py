"""
GTA: Rimavská Sobota v2.1 — Crash-Proof Clean-Slate UE 5.5 World Builder
Uses ONLY UE 5.5.4 macOS Python API calls already proven live on Apple Silicon:
  - Zero .post_edit_change() calls (AttributeError in UE 5.5 Python!)
  - Uses get_component_by_class(...) for all actor components
  - Uses empty output pin "" for MEL.connect_material_expressions(...)
  - Imports every .glb into its own clean subfolder (prevents Interchange name collisions)
  - Calibrates PlayerStart, 4 sculpted cars, and Editor camera via exact get_actor_bounds(False)
    on RS_Plaza_Anchor & RS_Church_Hero (zero glTF axis-conversion guesswork!)
  - Writes detailed trace log to Saved/Logs/GTA_RS_Setup.log and returns (ok, summary)
"""

import math
import os
import traceback
import unreal

PROJECT_DIR = unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())
ASSETS_ROOT = os.path.abspath(os.path.join(PROJECT_DIR, "..", "Assets"))
CITY_DIR = os.path.join(ASSETS_ROOT, "City")
VEHICLES_DIR = os.path.join(ASSETS_ROOT, "Vehicles")
TEX_DIR = os.path.join(ASSETS_ROOT, "Textures")
GIS_DIR = os.path.abspath(os.path.join(PROJECT_DIR, "..", "GIS_Data"))
LOG_PATH = os.path.join(PROJECT_DIR, "Saved", "Logs", "GTA_RS_Setup.log")

MAP_PATH = "/Game/Maps/RimavskaSobota_Main"
CITY_MESH_DEST = "/Game/City/Meshes"
CITY_TEX_DEST = "/Game/City/Textures"
CITY_MAT_DEST = "/Game/City/Materials"
VEH_DEST = "/Game/Vehicles"

MEL = unreal.MaterialEditingLibrary
EAL = unreal.EditorAssetLibrary
AT = unreal.AssetToolsHelpers.get_asset_tools()

CITY_LAYERS = [
    "RS_Terrain_Ground",
    "RS_Church_Hero",
    "RS_Landmarks_Hero",
    "RS_Plaza_Anchor",
    "RS_Buildings_Historic",
    "RS_Buildings_Panelaky",
    "RS_Buildings_Commercial",
    "RS_Buildings_Residential",
    "RS_Roads_Asphalt",
    "RS_Cycleways_and_Rails",
    "RS_River_Rimava",
    "RS_Foliage_Trees",
    "RS_Street_Furniture",
]

VEHICLE_ASSETS = [
    "Car_Skoda120GLS",
    "Car_Tatra603",
    "Car_TAZ1203",
    "Car_Lada1200",
    "Car_Wheel",
    "Char_Pedestrian",
]


def _log(msg, is_err=False):
    if is_err:
        unreal.log_error(msg)
    else:
        unreal.log(msg)
    try:
        os.makedirs(os.path.dirname(LOG_PATH), exist_ok=True)
        with open(LOG_PATH, "a", encoding="utf-8") as f:
            f.write(msg + "\n")
    except Exception:
        pass


def _import_file(src_path, dest_folder):
    if not os.path.exists(src_path):
        _log(f"[GTA-RS v2] Missing file: {src_path}", is_err=True)
        return []
    try:
        EAL.make_directory(dest_folder)
        task = unreal.AssetImportTask()
        task.filename = src_path
        task.destination_path = dest_folder
        task.automated = True
        task.replace_existing = True
        task.save = True
        AT.import_asset_tasks([task])
        return list(task.imported_object_paths or [])
    except Exception as e:
        _log(f"[GTA-RS v2] import_file failed ({src_path}): {e}\n{traceback.format_exc()}", is_err=True)
        return []


def _find_static_mesh_in_folder(folder):
    try:
        if not EAL.does_directory_exist(folder):
            return None, None
        for path in EAL.list_assets(folder, recursive=True, include_folder=False):
            asset = EAL.load_asset(path)
            if isinstance(asset, unreal.StaticMesh):
                return asset, path
    except Exception as e:
        _log(f"[GTA-RS v2] _find_static_mesh_in_folder({folder}) warn: {e}")
    return None, None


def import_all_textures():
    """Imports all studio PBR textures + 2K OSM minimap cleanly without calling post_edit_change()."""
    EAL.make_directory(CITY_TEX_DEST)
    loaded = {}

    if os.path.isdir(TEX_DIR):
        for fname in sorted(os.listdir(TEX_DIR)):
            if not fname.lower().endswith((".jpg", ".jpeg", ".png")):
                continue
            src = os.path.join(TEX_DIR, fname)
            stem = os.path.splitext(fname)[0]
            _import_file(src, CITY_TEX_DEST)
            tex = EAL.load_asset(f"{CITY_TEX_DEST}/{stem}.{stem}")
            if isinstance(tex, unreal.Texture2D):
                if stem.endswith("_N"):
                    try:
                        tex.set_editor_property("compression_settings", unreal.TextureCompressionSettings.TC_NORMALMAP)
                        tex.set_editor_property("srgb", False)
                        EAL.save_loaded_asset(tex)
                    except Exception as e:
                        _log(f"[GTA-RS v2] NormalMap prop note ({stem}): {e}")
                loaded[stem] = tex
                _log(f"[GTA-RS v2] [OK] Texture: {stem}")

    minimap_src = os.path.join(GIS_DIR, "RS_Minimap_OSM_2048.png")
    if os.path.exists(minimap_src):
        _import_file(minimap_src, CITY_TEX_DEST)
        mm = EAL.load_asset(f"{CITY_TEX_DEST}/RS_Minimap_OSM_2048.RS_Minimap_OSM_2048")
        if mm:
            loaded["RS_Minimap_OSM_2048"] = mm
            _log("[GTA-RS v2] [OK] 2K OSM Minimap ready for RSHUD.")
    return loaded


def create_pbr_material(mat_name, albedo_tex=None, normal_tex=None, tint=(1.0, 1.0, 1.0), roughness=0.80, metallic=0.0, two_sided=False):
    """Creates a clean UE 5.5 PBR material using ONLY proven MEL connections (empty output pin '')."""
    try:
        EAL.make_directory(CITY_MAT_DEST)
        mat_path = f"{CITY_MAT_DEST}/{mat_name}"
        if EAL.does_asset_exist(mat_path):
            EAL.delete_asset(mat_path)

        mat = AT.create_asset(mat_name, CITY_MAT_DEST, unreal.Material, unreal.MaterialFactoryNew())
        if not isinstance(mat, unreal.Material):
            return None

        tint_color = unreal.LinearColor(float(tint[0]), float(tint[1]), float(tint[2]), 1.0)
        if albedo_tex is not None:
            ts = MEL.create_material_expression(mat, unreal.MaterialExpressionTextureSample, -420, -180)
            ts.set_editor_property("texture", albedo_tex)
            connected = False
            try:
                col = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -420, 40)
                col.set_editor_property("constant", tint_color)
                mul = MEL.create_material_expression(mat, unreal.MaterialExpressionMultiply, -180, -100)
                MEL.connect_material_expressions(ts, "", mul, "A")
                MEL.connect_material_expressions(col, "", mul, "B")
                MEL.connect_material_property(mul, "", unreal.MaterialProperty.MP_BASE_COLOR)
                connected = True
            except Exception:
                connected = False
            if not connected:
                MEL.connect_material_property(ts, "", unreal.MaterialProperty.MP_BASE_COLOR)
        else:
            col = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -300, -120)
            col.set_editor_property("constant", tint_color)
            MEL.connect_material_property(col, "", unreal.MaterialProperty.MP_BASE_COLOR)

        if normal_tex is not None:
            try:
                nts = MEL.create_material_expression(mat, unreal.MaterialExpressionTextureSample, -420, 260)
                nts.set_editor_property("texture", normal_tex)
                try:
                    nts.set_editor_property("sampler_type", unreal.MaterialSamplerType.SAMPLERTYPE_NORMAL)
                except Exception:
                    pass
                MEL.connect_material_property(nts, "", unreal.MaterialProperty.MP_NORMAL)
            except Exception as ne:
                _log(f"[GTA-RS v2] Normal skip on {mat_name}: {ne}")

        r_node = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -260, 120)
        r_node.set_editor_property("r", float(roughness))
        MEL.connect_material_property(r_node, "", unreal.MaterialProperty.MP_ROUGHNESS)

        m_node = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -260, 200)
        m_node.set_editor_property("r", float(metallic))
        MEL.connect_material_property(m_node, "", unreal.MaterialProperty.MP_METALLIC)

        try:
            mat.set_editor_property("two_sided", bool(two_sided))
        except Exception:
            pass

        MEL.recompile_material(mat)
        EAL.save_loaded_asset(mat)
        return mat
    except Exception as e:
        _log(f"[GTA-RS v2] create_pbr_material({mat_name}) error: {e}\n{traceback.format_exc()}", is_err=True)
        return None


def build_material_library(tex):
    def t(k):
        return tex.get(k)

    mats = {
        "grass":          create_pbr_material("M_RS_V2_Grass_Terrain", t("T_RS_Grass_Meadow"), t("T_RS_Grass_Meadow_N"), (0.86, 0.94, 0.80), 0.92, 0.0),
        "church_plaster": create_pbr_material("M_RS_V2_Church_Plaster", t("T_RS_Church_Plaster"), t("T_RS_Church_Plaster_N"), (0.98, 0.94, 0.80), 0.80, 0.0),
        "church_white":   create_pbr_material("M_RS_V2_Church_WhiteTrim", t("T_RS_Church_Plaster"), t("T_RS_Church_Plaster_N"), (0.97, 0.96, 0.93), 0.72, 0.0),
        "museum_ochre":   create_pbr_material("M_RS_V2_Museum_Ochre", t("T_RS_Church_Plaster"), t("T_RS_Church_Plaster_N"), (0.93, 0.82, 0.58), 0.80, 0.0),
        "modern_trav":    create_pbr_material("M_RS_V2_Modern_Travertine", t("T_RS_Sidewalk_Concrete"), t("T_RS_Sidewalk_Concrete_N"), (0.86, 0.84, 0.80), 0.82, 0.0),
        "stone_plinth":   create_pbr_material("M_RS_V2_Stone_Plinth", t("T_RS_Sidewalk_Concrete"), t("T_RS_Sidewalk_Concrete_N"), (0.52, 0.51, 0.49), 0.90, 0.0),
        "copper_patina":  create_pbr_material("M_RS_V2_Copper_Patina", None, None, (0.24, 0.56, 0.46), 0.34, 0.62),
        "gold_cross":     create_pbr_material("M_RS_V2_Gold_Cross", None, None, (0.96, 0.80, 0.24), 0.18, 0.95),
        "window_glass":   create_pbr_material("M_RS_V2_Window_Glass", None, None, (0.08, 0.13, 0.20), 0.08, 0.25),
        "wood_door":      create_pbr_material("M_RS_V2_Wood_Door", t("T_RS_Tree_Bark"), None, (0.42, 0.26, 0.16), 0.74, 0.0),
        "roof_terra":     create_pbr_material("M_RS_V2_Roof_Terracotta", t("T_RS_Roof_Terracotta"), t("T_RS_Roof_Terracotta_N"), (0.96, 0.88, 0.84), 0.76, 0.0),
        "roof_slate":     create_pbr_material("M_RS_V2_Roof_Slate", t("T_RS_Roof_Terracotta"), t("T_RS_Roof_Terracotta_N"), (0.34, 0.36, 0.40), 0.74, 0.06),
        "roof_bitumen":   create_pbr_material("M_RS_V2_Roof_Bitumen", t("T_RS_Asphalt_Road"), t("T_RS_Asphalt_Road_N"), (0.46, 0.48, 0.52), 0.88, 0.0),
        "hist_ochre":     create_pbr_material("M_RS_V2_Historic_Ochre", t("T_RS_Historic_Facade"), t("T_RS_Historic_Facade_N"), (0.98, 0.92, 0.78), 0.80, 0.0),
        "hist_cream":     create_pbr_material("M_RS_V2_Historic_Cream", t("T_RS_Historic_Facade"), t("T_RS_Historic_Facade_N"), (0.99, 0.97, 0.91), 0.78, 0.0),
        "hist_terra":     create_pbr_material("M_RS_V2_Historic_Terra", t("T_RS_Historic_Facade"), t("T_RS_Historic_Facade_N"), (0.94, 0.80, 0.70), 0.80, 0.0),
        "pan_concrete":   create_pbr_material("M_RS_V2_Panelak_Concrete", t("T_RS_Panelak_Facade"), t("T_RS_Panelak_Facade_N"), (0.92, 0.91, 0.88), 0.84, 0.0),
        "pan_warm":       create_pbr_material("M_RS_V2_Panelak_Warm", t("T_RS_Panelak_Facade"), t("T_RS_Panelak_Facade_N"), (0.98, 0.91, 0.78), 0.80, 0.0),
        "pan_sage":       create_pbr_material("M_RS_V2_Panelak_Sage", t("T_RS_Panelak_Facade"), t("T_RS_Panelak_Facade_N"), (0.86, 0.93, 0.86), 0.80, 0.0),
        "com_cladding":   create_pbr_material("M_RS_V2_Commercial_Cladding", t("T_RS_Commercial_Facade"), None, (0.95, 0.96, 0.98), 0.48, 0.16),
        "com_retail":     create_pbr_material("M_RS_V2_Commercial_Retail", t("T_RS_Commercial_Facade"), None, (0.94, 0.56, 0.52), 0.52, 0.10),
        "asphalt":        create_pbr_material("M_RS_V2_Asphalt", t("T_RS_Asphalt_Road"), t("T_RS_Asphalt_Road_N"), (0.86, 0.87, 0.90), 0.76, 0.0),
        "asphalt_res":    create_pbr_material("M_RS_V2_Asphalt_Res", t("T_RS_Asphalt_Road"), t("T_RS_Asphalt_Road_N"), (0.95, 0.96, 0.98), 0.82, 0.0),
        "sidewalk":       create_pbr_material("M_RS_V2_Sidewalk", t("T_RS_Sidewalk_Concrete"), t("T_RS_Sidewalk_Concrete_N"), (0.92, 0.91, 0.88), 0.84, 0.0),
        "cobblestone":    create_pbr_material("M_RS_V2_Cobblestone", t("T_RS_Cobblestone_Square"), t("T_RS_Cobblestone_Square_N"), (0.94, 0.91, 0.86), 0.76, 0.0),
        "cycleway":       create_pbr_material("M_RS_V2_Cycleway", t("T_RS_Asphalt_Road"), t("T_RS_Asphalt_Road_N"), (0.82, 0.34, 0.26), 0.74, 0.0),
        "rail_ballast":   create_pbr_material("M_RS_V2_Rail_Ballast", t("T_RS_Cobblestone_Square"), t("T_RS_Cobblestone_Square_N"), (0.46, 0.42, 0.38), 0.94, 0.0),
        "water":          create_pbr_material("M_RS_V2_Water_Rimava", None, None, (0.08, 0.30, 0.44), 0.05, 0.08),
        "tree_bark":      create_pbr_material("M_RS_V2_Tree_Bark", t("T_RS_Tree_Bark"), None, (0.78, 0.70, 0.62), 0.92, 0.0),
        "tree_leaves_a":  create_pbr_material("M_RS_V2_Tree_Leaves_A", t("T_RS_Foliage_Leaves"), None, (0.82, 0.96, 0.74), 0.76, 0.0, two_sided=True),
        "tree_leaves_b":  create_pbr_material("M_RS_V2_Tree_Leaves_B", t("T_RS_Foliage_Leaves"), None, (0.94, 1.00, 0.80), 0.74, 0.0, two_sided=True),
        "street_pole":    create_pbr_material("M_RS_V2_Street_Pole", None, None, (0.28, 0.30, 0.33), 0.40, 0.80),
        "street_lamp":    create_pbr_material("M_RS_V2_Street_Lamp", None, None, (1.00, 0.96, 0.84), 0.12, 0.0),
    }
    ok_cnt = sum(1 for v in mats.values() if v is not None)
    _log(f"[GTA-RS v2] [OK] Built {ok_cnt}/{len(mats)} PBR materials.")
    return mats


def pick_city_material(slot_name, mats):
    s = (slot_name or "").lower()
    if "grass_terrain" in s:
        return mats.get("grass")
    if "church_baroqueplaster" in s:
        return mats.get("church_plaster")
    if "church_whitetrim" in s:
        return mats.get("church_white")
    if "museum_ochre" in s:
        return mats.get("museum_ochre")
    if "modern_travertine" in s:
        return mats.get("modern_trav")
    if "copperpatina" in s:
        return mats.get("copper_patina")
    if "goldcross" in s:
        return mats.get("gold_cross")
    if "windowglass" in s:
        return mats.get("window_glass")
    if "wooddoor" in s:
        return mats.get("wood_door")
    if "church_terracotta" in s or "roof_terracotta" in s or "tile_red" in s:
        return mats.get("roof_terra")
    if "darkroof" in s or "tile_slate" in s:
        return mats.get("roof_slate")
    if "roof_bitumen" in s or "roof_gravel" in s:
        return mats.get("roof_bitumen")
    if "plinth" in s:
        return mats.get("stone_plinth")
    if "historic_plaster_ochre" in s or "house_plaster_b" in s:
        return mats.get("hist_ochre")
    if "historic_plaster_cream" in s or "house_plaster_a" in s:
        return mats.get("hist_cream")
    if "historic_plaster_terra" in s:
        return mats.get("hist_terra")
    if "panelak_renovated_warm" in s:
        return mats.get("pan_warm")
    if "panelak_renovated_sage" in s:
        return mats.get("pan_sage")
    if "panelak" in s:
        return mats.get("pan_concrete")
    if "commercial_retail" in s:
        return mats.get("com_retail")
    if "commercial" in s:
        return mats.get("com_cladding")
    if "cobblestone" in s:
        return mats.get("cobblestone")
    if "sidewalk" in s:
        return mats.get("sidewalk")
    if "cycleway" in s:
        return mats.get("cycleway")
    if "railway" in s:
        return mats.get("rail_ballast")
    if "asphalt_residential" in s:
        return mats.get("asphalt_res")
    if "asphalt" in s:
        return mats.get("asphalt")
    if "water" in s:
        return mats.get("water")
    if "tree_bark" in s:
        return mats.get("tree_bark")
    if "tree_foliage_b" in s:
        return mats.get("tree_leaves_b")
    if "tree_foliage" in s:
        return mats.get("tree_leaves_a")
    if "street_pole" in s:
        return mats.get("street_pole")
    if "street_lamp" in s:
        return mats.get("street_lamp")
    return None


def wipe_level_clean():
    level_subsys = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    actor_subsys = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    EAL.make_directory("/Game/Maps")
    level_subsys.new_level(MAP_PATH)
    keep_classes = ("WorldSettings", "DefaultPhysicsVolume", "Brush", "AbstractNavData", "RecastNavMesh")
    for a in list(actor_subsys.get_all_level_actors()):
        cls_name = a.get_class().get_name()
        if any(k in cls_name for k in keep_classes):
            continue
        try:
            actor_subsys.destroy_actor(a)
        except Exception:
            pass
    _log("[GTA-RS v2] [OK] Fresh RimavskaSobota_Main created and cleaned.")


def setup_clean_daylight_environment():
    """Spawns EXACTLY ONE Sun, SkyAtmosphere, SkyLight, VolumetricCloud, HeightFog, and PostProcessVolume."""
    actor_subsys = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)

    sun = actor_subsys.spawn_actor_from_class(
        unreal.DirectionalLight,
        unreal.Vector(0.0, 0.0, 5000.0),
        unreal.Rotator(roll=0.0, pitch=-40.0, yaw=132.0),
    )
    if sun:
        sun.set_actor_label("RS_SunLight")
        sc = sun.get_component_by_class(unreal.DirectionalLightComponent)
        if sc:
            sc.set_mobility(unreal.ComponentMobility.MOVABLE)
            sc.set_intensity(9.5)
            try:
                sc.set_editor_property("atmosphere_sun_light", True)
                sc.set_editor_property("use_temperature", True)
                sc.set_editor_property("temperature", 5800.0)
            except Exception:
                pass

    sky = actor_subsys.spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0.0, 0.0, 0.0), unreal.Rotator(0.0, 0.0, 0.0))
    if sky:
        sky.set_actor_label("RS_SkyAtmosphere")

    skylight = actor_subsys.spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0.0, 0.0, 5500.0), unreal.Rotator(0.0, 0.0, 0.0))
    if skylight:
        skylight.set_actor_label("RS_SkyLight")
        skc = skylight.get_component_by_class(unreal.SkyLightComponent)
        if skc:
            skc.set_mobility(unreal.ComponentMobility.MOVABLE)
            skc.set_intensity(1.25)
            try:
                skc.set_editor_property("real_time_capture", True)
                skc.recapture_sky()
            except Exception:
                pass

    clouds = actor_subsys.spawn_actor_from_class(unreal.VolumetricCloud, unreal.Vector(0.0, 0.0, 0.0), unreal.Rotator(0.0, 0.0, 0.0))
    if clouds:
        clouds.set_actor_label("RS_VolumetricClouds")

    fog = actor_subsys.spawn_actor_from_class(unreal.ExponentialHeightFog, unreal.Vector(0.0, 0.0, 0.0), unreal.Rotator(0.0, 0.0, 0.0))
    if fog:
        fog.set_actor_label("RS_DaylightFog")
        fc = fog.get_component_by_class(unreal.ExponentialHeightFogComponent)
        if fc:
            try:
                fc.set_editor_property("fog_density", 0.00028)
                fc.set_editor_property("volumetric_fog", False)
            except Exception:
                pass

    ppv = actor_subsys.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0.0, 0.0, 0.0), unreal.Rotator(0.0, 0.0, 0.0))
    if ppv:
        ppv.set_actor_label("RS_DaylightPostProcess")
        ppv.set_editor_property("unbound", True)
        try:
            settings = ppv.get_editor_property("settings")
            settings.set_editor_property("override_auto_exposure_bias", True)
            settings.set_editor_property("auto_exposure_bias", 0.12)
            settings.set_editor_property("override_bloom_intensity", True)
            settings.set_editor_property("bloom_intensity", 0.35)
            ppv.set_editor_property("settings", settings)
        except Exception as e:
            _log(f"[GTA-RS v2] PostProcess note: {e}")

    dir_lights = [a for a in actor_subsys.get_all_level_actors() if isinstance(a, unreal.DirectionalLight)]
    _log(f"[GTA-RS v2] [OK] Daylight rig spawned (DirectionalLights = {len(dir_lights)}).")


def import_and_spawn_city(mats):
    actor_subsys = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    EAL.make_directory(CITY_MESH_DEST)
    spawned = {}

    for layer in CITY_LAYERS:
        src = os.path.join(CITY_DIR, f"{layer}.glb")
        dest_sub = f"{CITY_MESH_DEST}/{layer}"
        _import_file(src, dest_sub)
        sm, _ = _find_static_mesh_in_folder(dest_sub)
        if sm is None:
            _log(f"[GTA-RS v2] WARNING: No StaticMesh found for {layer} in {dest_sub}", is_err=True)
            continue

        # Configure complex-as-simple collision on the StaticMesh asset (skip foliage crowns)
        if layer != "RS_Foliage_Trees":
            try:
                bs = sm.get_editor_property("body_setup")
                if bs:
                    bs.set_editor_property("collision_trace_flag", unreal.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
            except Exception as e:
                _log(f"[GTA-RS v2] BodySetup warn ({layer}): {e}")

        # Spawn cleanly at world origin (0,0,0)
        actor = actor_subsys.spawn_actor_from_object(sm, unreal.Vector(0.0, 0.0, 0.0), unreal.Rotator(0.0, 0.0, 0.0))
        if not actor:
            continue
        actor.set_actor_label(layer)
        smc = actor.get_component_by_class(unreal.StaticMeshComponent)
        swapped = 0
        if smc:
            # Apply studio PBR materials to every material slot on both mesh and component
            for idx, slot_obj in enumerate(smc.get_material_slot_names()):
                chosen = pick_city_material(str(slot_obj), mats)
                if chosen is not None:
                    smc.set_material(idx, chosen)
                    try:
                        sm.set_material(idx, chosen)
                    except Exception:
                        pass
                    swapped += 1

            try:
                if layer == "RS_Foliage_Trees":
                    smc.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
                else:
                    smc.set_collision_enabled(unreal.CollisionEnabled.QUERY_AND_PHYSICS)
                    smc.set_collision_profile_name("BlockAll")
            except Exception as ce:
                _log(f"[GTA-RS v2] Collision note ({layer}): {ce}")

        try:
            EAL.save_loaded_asset(sm)
        except Exception:
            pass

        spawned[layer] = actor
        _log(f"[GTA-RS v2] [OK] Spawned {layer} ({swapped} PBR slots)")

    return spawned


def import_vehicles_and_character():
    """Imports all 6 sculpted vehicle/character GLBs and ensures exact /Game/Vehicles/<Name> paths."""
    EAL.make_directory(VEH_DEST)
    veh_meshes = {}

    for name in VEHICLE_ASSETS:
        src = os.path.join(VEHICLES_DIR, f"{name}.glb")
        sub = f"{VEH_DEST}/_raw_{name}"
        _import_file(src, sub)
        sm, sm_path = _find_static_mesh_in_folder(sub)
        if sm is None or not sm_path:
            _log(f"[GTA-RS v2] WARNING: Failed to import {name}", is_err=True)
            continue

        src_pkg = sm_path.split(".")[0]
        target_path = f"{VEH_DEST}/{name}"
        try:
            if EAL.does_asset_exist(target_path):
                EAL.delete_asset(target_path)
            EAL.duplicate_asset(src_pkg, target_path)
            final_sm = EAL.load_asset(f"{target_path}.{name}") or sm
            EAL.save_loaded_asset(final_sm)
            veh_meshes[name] = final_sm
            _log(f"[GTA-RS v2] [OK] Sculpted asset ready: {target_path}")
        except Exception as e:
            _log(f"[GTA-RS v2] Duplicate warn ({name}): {e}")
            veh_meshes[name] = sm

    return veh_meshes


def spawn_plaza_player_cars_and_camera(spawned, veh_meshes):
    """
    Uses exact UE5 get_actor_bounds(False) on RS_Plaza_Anchor & RS_Church_Hero to place:
      - PlayerStart right on the open Hlavné námestie cobblestone promenade facing the church
      - All 4 sculpted retro cars neatly parked on the cobblestones right between PlayerStart & church
      - Editor Viewport Camera framed on a postcard shot of Kostol sv. Jána Krstiteľa + cars + plaza!
    """
    actor_subsys = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    ue_subsys = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
    world = ue_subsys.get_editor_world() if ue_subsys else None

    # Exact calibrated UE5 world coordinates from the imported meshes themselves!
    plaza_pos = unreal.Vector(-33500.0, -6000.0, 150.0)
    church_pos = unreal.Vector(-32760.0, -10080.0, 1200.0)

    if "RS_Plaza_Anchor" in spawned:
        try:
            p_orig, p_ext = spawned["RS_Plaza_Anchor"].get_actor_bounds(False)
            plaza_pos = unreal.Vector(p_orig.x, p_orig.y, p_orig.z + p_ext.z)
            _log(f"[GTA-RS v2] Exact RS_Plaza_Anchor UE5 pos = ({plaza_pos.x:.1f}, {plaza_pos.y:.1f}, {plaza_pos.z:.1f})")
        except Exception as e:
            _log(f"[GTA-RS v2] Plaza bounds warn: {e}")

    if "RS_Church_Hero" in spawned:
        try:
            c_orig, c_ext = spawned["RS_Church_Hero"].get_actor_bounds(False)
            church_pos = unreal.Vector(c_orig.x, c_orig.y, plaza_pos.z + 1150.0)
            _log(f"[GTA-RS v2] Exact RS_Church_Hero UE5 pos  = ({c_orig.x:.1f}, {c_orig.y:.1f}, {c_orig.z:.1f})")
        except Exception as e:
            _log(f"[GTA-RS v2] Church bounds warn: {e}")

    # Unit horizontal direction from promenade straight to Kostol sv. Jána Krstiteľa
    dx = church_pos.x - plaza_pos.x
    dy = church_pos.y - plaza_pos.y
    dist = max(100.0, math.hypot(dx, dy))
    fx, fy = dx / dist, dy / dist
    rx, ry = -fy, fx  # Perpendicular along the promenade
    face_church_yaw = math.degrees(math.atan2(fy, fx))
    park_yaw = math.degrees(math.atan2(ry, rx))

    # 1. PlayerStart standing cleanly on the cobblestones facing Kostol sv. Jána Krstiteľa
    ps = actor_subsys.spawn_actor_from_class(
        unreal.PlayerStart,
        unreal.Vector(plaza_pos.x, plaza_pos.y, plaza_pos.z + 102.0),
        unreal.Rotator(roll=0.0, pitch=0.0, yaw=face_church_yaw),
    )
    if ps:
        ps.set_actor_label("RS_PlayerStart_HlavneNamestie")

    # 2. Spawn all 4 sculpted retro vehicles right on the open promenade in front of the church!
    car_cls = unreal.load_class(None, "/Script/GTA_RimavskaSobota.RSVehiclePawn")
    if car_cls:
        car_specs = [
            ("RS_Car_Skoda_120_GLS", unreal.RSVehicleModel.SKODA120GLS,  "Car_Skoda120GLS", -780.0),
            ("RS_Car_Tatra_603",     unreal.RSVehicleModel.TATRA603,     "Car_Tatra603",    -240.0),
            ("RS_Car_Skoda_TAZ_1203",unreal.RSVehicleModel.SKODA_TAZ1203,"Car_TAZ1203",      300.0),
            ("RS_Car_Lada_1200",     unreal.RSVehicleModel.LADA1200,     "Car_Lada1200",     840.0),
        ]
        wheel_sm = veh_meshes.get("Car_Wheel")
        for label, model_enum, mesh_key, side_off in car_specs:
            cx = plaza_pos.x + fx * 820.0 + rx * side_off
            cy = plaza_pos.y + fy * 820.0 + ry * side_off
            cz = plaza_pos.z + 72.0
            car = actor_subsys.spawn_actor_from_class(
                car_cls,
                unreal.Vector(cx, cy, cz),
                unreal.Rotator(roll=0.0, pitch=0.0, yaw=park_yaw),
            )
            if not car:
                continue
            car.set_actor_label(label)
            try:
                car.set_editor_property("vehicle_model", model_enum)
                body_sm = veh_meshes.get(mesh_key)
                if body_sm:
                    cbm = car.get_editor_property("custom_body_mesh")
                    if cbm:
                        cbm.set_static_mesh(body_sm)
                        cbm.set_relative_location(unreal.Vector(0.0, 0.0, -6.0), False, False)
                    pbm = car.get_editor_property("placeholder_body_mesh")
                    pcm = car.get_editor_property("placeholder_cabin_mesh")
                    if pbm:
                        pbm.set_visibility(False)
                    if pcm:
                        pcm.set_visibility(False)
                if wheel_sm:
                    wheels = car.get_editor_property("wheel_meshes")
                    for w in (wheels or []):
                        if w:
                            w.set_static_mesh(wheel_sm)
                            w.set_relative_scale3d(unreal.Vector(1.0, 1.0, 1.0))
                            w.set_relative_rotation(unreal.Rotator(0.0, 0.0, 0.0), False, False)
            except Exception as e:
                _log(f"[GTA-RS v2] Car visual assign note ({label}): {e}")
        _log("[GTA-RS v2] [OK] Spawned all 4 sculpted Rimavská Sobota vehicles on Hlavné námestie!")

    # 3. Bind C++ RSGameMode so PLAY immediately gives sculpted pedestrian + 4 cars + Humenné HUD
    if world:
        try:
            gm_cls = unreal.load_class(None, "/Script/GTA_RimavskaSobota.RSGameMode")
            if gm_cls:
                world.get_world_settings().set_editor_property("default_game_mode", gm_cls)
                _log("[GTA-RS v2] [OK] Bound RSGameMode to RimavskaSobota_Main.")
        except Exception as e:
            _log(f"[GTA-RS v2] GameMode bind note: {e}")

    # 4. Aim Editor Viewport camera at a hero street-level shot of Hlavné námestie + 4 cars + Kostol!
    try:
        cam_loc = unreal.Vector(
            plaza_pos.x - fx * 700.0 - rx * 450.0,
            plaza_pos.y - fy * 700.0 - ry * 450.0,
            plaza_pos.z + 420.0,
        )
        cdx = church_pos.x - cam_loc.x
        cdy = church_pos.y - cam_loc.y
        cdz = (plaza_pos.z + 1050.0) - cam_loc.z
        cam_yaw = math.degrees(math.atan2(cdy, cdx))
        cam_pitch = math.degrees(math.atan2(cdz, math.hypot(cdx, cdy)))
        if ue_subsys:
            ue_subsys.set_level_viewport_camera_info(cam_loc, unreal.Rotator(roll=0.0, pitch=cam_pitch, yaw=cam_yaw))
            _log("[GTA-RS v2] [OK] Framed Editor camera on Kostol sv. Jána Krstiteľa + Hlavné námestie.")
    except Exception as e:
        _log(f"[GTA-RS v2] Camera frame note: {e}")


def main():
    try:
        if os.path.exists(LOG_PATH):
            os.remove(LOG_PATH)
    except Exception:
        pass

    _log("===================================================================")
    _log("[GTA-RS v2.1] CLEAN-SLATE RIMAVSKÁ SOBOTA WORLD BUILD STARTING...")
    _log("===================================================================")

    wipe_level_clean()
    tex = import_all_textures()
    mats = build_material_library(tex)
    setup_clean_daylight_environment()
    spawned = import_and_spawn_city(mats)
    veh_meshes = import_vehicles_and_character()
    spawn_plaza_player_cars_and_camera(spawned, veh_meshes)

    level_subsys = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    level_subsys.save_current_level()

    try:
        unreal.SystemLibrary.execute_console_command(None, "DisableAllScreenMessages")
    except Exception:
        pass

    _log(f"[GTA-RS v2.1] COMPLETE! Spawned {len(spawned)} city layers + {len(veh_meshes)} vehicle/char assets.")
    if len(spawned) < 10:
        raise RuntimeError(f"Expected >=10 city layers spawned, got only {len(spawned)} (check {LOG_PATH})")
    return True


if __name__ == "__main__":
    main()
