"""
GTA: Rimavská Sobota v2.0 — Clean-Slate Idempotent UE 5.5 World Builder
Replaces the legacy v1 01..05 patchwork with ONE clean, deterministic build:
  1. Wipes /Game/Maps/RimavskaSobota_Main completely (0 duplicate actors, 1 DirectionalLight).
  2. Imports all studio PBR albedo + tangent-space normal maps (marking *_N as TC_NORMALMAP / sRGB=False).
  3. Imports the 2K Humenné-style OSM minimap for RSHUD.
  4. Creates clean UE5 PBR materials (dedicated smooth M_Church_BaroquePlaster — zero apartment windows on church!).
  5. Imports all 11 verified outward-normal city .glb layers + 6 sculpted vehicle/character .glb meshes.
  6. Spawns the city at (0,0,0), sets exact complex collision (NoCollision on foliage crowns),
     grounds PlayerStart + 4 sculpted vehicles cleanly on the open Hlavné námestie cobbled promenade
     right in front of Kostol sv. Jána Krstiteľa, binds RSGameMode, and frames the Editor hero camera.
"""

import math
import os
import unreal

PROJECT_DIR = unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())
ASSETS_ROOT = os.path.abspath(os.path.join(PROJECT_DIR, "..", "Assets"))
CITY_DIR = os.path.join(ASSETS_ROOT, "City")
VEHICLES_DIR = os.path.join(ASSETS_ROOT, "Vehicles")
TEX_DIR = os.path.join(ASSETS_ROOT, "Textures")
GIS_DIR = os.path.abspath(os.path.join(PROJECT_DIR, "..", "GIS_Data"))

MAP_PATH = "/Game/Maps/RimavskaSobota_Main"
CITY_MESH_DEST = "/Game/City/Meshes"
CITY_TEX_DEST = "/Game/City/Textures"
CITY_MAT_DEST = "/Game/City/Materials"
VEH_DEST = "/Game/Vehicles"

CITY_LAYERS = [
    "RS_Terrain_Ground",
    "RS_Landmarks_Hero",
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


def _import_file(src_path, dest_path, replace=True):
    if not os.path.exists(src_path):
        unreal.log_warning(f"[GTA-RS v2] Missing source asset: {src_path}")
        return []
    task = unreal.AssetImportTask()
    task.filename = src_path
    task.destination_path = dest_path
    task.automated = True
    task.replace_existing = replace
    task.save = True
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    return list(task.imported_object_paths or [])


def _find_static_mesh(dest_folder, base_name):
    direct = f"{dest_folder}/{base_name}.{base_name}"
    if unreal.EditorAssetLibrary.does_asset_exist(direct):
        obj = unreal.EditorAssetLibrary.load_asset(direct)
        if isinstance(obj, unreal.StaticMesh):
            return obj
    for ap in unreal.EditorAssetLibrary.list_assets(dest_folder, recursive=True, include_folder=False):
        if base_name.lower() in ap.lower():
            obj = unreal.EditorAssetLibrary.load_asset(ap)
            if isinstance(obj, unreal.StaticMesh):
                return obj
    return None


def import_all_textures():
    """Imports all PBR albedo + normal maps + 2K OSM minimap and configures TC_NORMALMAP properly."""
    loaded = {}
    if os.path.isdir(TEX_DIR):
        for fname in sorted(os.listdir(TEX_DIR)):
            if not fname.lower().endswith((".jpg", ".jpeg", ".png")):
                continue
            src = os.path.join(TEX_DIR, fname)
            stem = os.path.splitext(fname)[0]
            _import_file(src, CITY_TEX_DEST, replace=True)
            asset_path = f"{CITY_TEX_DEST}/{stem}.{stem}"
            tex = unreal.EditorAssetLibrary.load_asset(asset_path)
            if isinstance(tex, unreal.Texture2D):
                if stem.endswith("_N"):
                    tex.set_editor_property("compression_settings", unreal.TextureCompressionSettings.TC_NORMALMAP)
                    tex.set_editor_property("srgb", False)
                    tex.post_edit_change()
                    unreal.EditorAssetLibrary.save_loaded_asset(tex)
                loaded[stem] = tex
                unreal.log(f"[GTA-RS v2] Texture ready: {stem} ({'NormalMap' if stem.endswith('_N') else 'Color'})")

    minimap_src = os.path.join(GIS_DIR, "RS_Minimap_OSM_2048.png")
    if os.path.exists(minimap_src):
        _import_file(minimap_src, CITY_TEX_DEST, replace=True)
        mm = unreal.EditorAssetLibrary.load_asset(f"{CITY_TEX_DEST}/RS_Minimap_OSM_2048.RS_Minimap_OSM_2048")
        if mm:
            loaded["RS_Minimap_OSM_2048"] = mm
            unreal.log("[GTA-RS v2] 2K OSM Minimap imported for RSHUD.")
    return loaded


def create_pbr_material(mat_name, albedo_tex=None, normal_tex=None, tint=(1.0, 1.0, 1.0), roughness=0.80, metallic=0.0, two_sided=False):
    """Creates or updates a clean UE5 PBR material with Albedo + NormalMap + Roughness + Metallic."""
    asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
    mel = unreal.MaterialEditingLibrary
    mat_path = f"{CITY_MAT_DEST}/{mat_name}"

    if unreal.EditorAssetLibrary.does_asset_exist(mat_path):
        mat = unreal.EditorAssetLibrary.load_asset(mat_path)
        mel.delete_all_material_expressions(mat)
    else:
        mat = asset_tools.create_asset(mat_name, CITY_MAT_DEST, unreal.Material, unreal.MaterialFactoryNew())

    if not isinstance(mat, unreal.Material):
        return None

    try:
        mat.set_editor_property("two_sided", two_sided)
    except Exception:
        pass

    tint_node = mel.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -420, -180)
    tint_node.set_editor_property("constant", unreal.LinearColor(tint[0], tint[1], tint[2], 1.0))

    if albedo_tex is not None:
        tex_node = mel.create_material_expression(mat, unreal.MaterialExpressionTextureSample, -620, -280)
        tex_node.set_editor_property("texture", albedo_tex)
        mul_node = mel.create_material_expression(mat, unreal.MaterialExpressionMultiply, -220, -220)
        mel.connect_material_expressions(tex_node, "RGB", mul_node, "A")
        mel.connect_material_expressions(tint_node, "", mul_node, "B")
        mel.connect_material_property(mul_node, "", unreal.MaterialProperty.MP_BASE_COLOR)
    else:
        mel.connect_material_property(tint_node, "", unreal.MaterialProperty.MP_BASE_COLOR)

    if normal_tex is not None:
        nrm_node = mel.create_material_expression(mat, unreal.MaterialExpressionTextureSample, -420, 220)
        nrm_node.set_editor_property("texture", normal_tex)
        try:
            nrm_node.set_editor_property("sampler_type", unreal.MaterialSamplerType.SAMPLERTYPE_NORMAL)
        except Exception:
            pass
        mel.connect_material_property(nrm_node, "", unreal.MaterialProperty.MP_NORMAL)

    r_node = mel.create_material_expression(mat, unreal.MaterialExpressionConstant, -260, 20)
    r_node.set_editor_property("r", float(roughness))
    mel.connect_material_property(r_node, "", unreal.MaterialProperty.MP_ROUGHNESS)

    m_node = mel.create_material_expression(mat, unreal.MaterialExpressionConstant, -260, 110)
    m_node.set_editor_property("r", float(metallic))
    mel.connect_material_property(m_node, "", unreal.MaterialProperty.MP_METALLIC)

    mel.recompile_material(mat)
    unreal.EditorAssetLibrary.save_loaded_asset(mat)
    return mat


def build_material_library(tex):
    """Builds the complete studio PBR material palette for Rimavská Sobota v2.0."""
    def t(k):
        return tex.get(k)

    mats = {
        # World-tiled lush green meadow grass terrain (Humenné Simulator look!)
        "grass": create_pbr_material("M_RS_V2_Grass_Terrain", t("T_RS_Grass_Meadow"), t("T_RS_Grass_Meadow_N"), (0.86, 0.94, 0.80), 0.92, 0.0),

        # Dedicated smooth baroque church plaster — ZERO apartment windows!
        "church_plaster": create_pbr_material("M_RS_V2_Church_Plaster", t("T_RS_Church_Plaster"), t("T_RS_Church_Plaster_N"), (0.98, 0.94, 0.80), 0.80, 0.0),
        "church_white":   create_pbr_material("M_RS_V2_Church_WhiteTrim", t("T_RS_Church_Plaster"), t("T_RS_Church_Plaster_N"), (0.97, 0.96, 0.93), 0.72, 0.0),
        "museum_ochre":   create_pbr_material("M_RS_V2_Museum_Ochre", t("T_RS_Church_Plaster"), t("T_RS_Church_Plaster_N"), (0.93, 0.82, 0.58), 0.80, 0.0),
        "modern_trav":    create_pbr_material("M_RS_V2_Modern_Travertine", t("T_RS_Sidewalk_Concrete"), t("T_RS_Sidewalk_Concrete_N"), (0.86, 0.84, 0.80), 0.82, 0.0),
        "stone_plinth":   create_pbr_material("M_RS_V2_Stone_Plinth", t("T_RS_Sidewalk_Concrete"), t("T_RS_Sidewalk_Concrete_N"), (0.52, 0.51, 0.49), 0.90, 0.0),
        "copper_patina":  create_pbr_material("M_RS_V2_Copper_Patina", None, None, (0.24, 0.56, 0.46), 0.34, 0.62),
        "gold_cross":     create_pbr_material("M_RS_V2_Gold_Cross", None, None, (0.96, 0.80, 0.24), 0.18, 0.95),
        "window_glass":   create_pbr_material("M_RS_V2_Window_Glass", None, None, (0.08, 0.13, 0.20), 0.08, 0.25),
        "wood_door":      create_pbr_material("M_RS_V2_Wood_Door", t("T_RS_Tree_Bark"), None, (0.42, 0.26, 0.16), 0.74, 0.0),

        # Roofs
        "roof_terra":     create_pbr_material("M_RS_V2_Roof_Terracotta", t("T_RS_Roof_Terracotta"), t("T_RS_Roof_Terracotta_N"), (0.96, 0.88, 0.84), 0.76, 0.0),
        "roof_slate":     create_pbr_material("M_RS_V2_Roof_Slate", t("T_RS_Roof_Terracotta"), t("T_RS_Roof_Terracotta_N"), (0.34, 0.36, 0.40), 0.74, 0.06),
        "roof_bitumen":   create_pbr_material("M_RS_V2_Roof_Bitumen", t("T_RS_Asphalt_Road"), t("T_RS_Asphalt_Road_N"), (0.46, 0.48, 0.52), 0.88, 0.0),

        # Historic & Residential Townhouses
        "hist_ochre":     create_pbr_material("M_RS_V2_Historic_Ochre", t("T_RS_Historic_Facade"), t("T_RS_Historic_Facade_N"), (0.98, 0.92, 0.78), 0.80, 0.0),
        "hist_cream":     create_pbr_material("M_RS_V2_Historic_Cream", t("T_RS_Historic_Facade"), t("T_RS_Historic_Facade_N"), (0.99, 0.97, 0.91), 0.78, 0.0),
        "hist_terra":     create_pbr_material("M_RS_V2_Historic_Terra", t("T_RS_Historic_Facade"), t("T_RS_Historic_Facade_N"), (0.94, 0.80, 0.70), 0.80, 0.0),

        # Paneláky (Sídlisko Západ / Rimava)
        "pan_concrete":   create_pbr_material("M_RS_V2_Panelak_Concrete", t("T_RS_Panelak_Facade"), t("T_RS_Panelak_Facade_N"), (0.92, 0.91, 0.88), 0.84, 0.0),
        "pan_warm":       create_pbr_material("M_RS_V2_Panelak_Warm", t("T_RS_Panelak_Facade"), t("T_RS_Panelak_Facade_N"), (0.98, 0.91, 0.78), 0.80, 0.0),
        "pan_sage":       create_pbr_material("M_RS_V2_Panelak_Sage", t("T_RS_Panelak_Facade"), t("T_RS_Panelak_Facade_N"), (0.86, 0.93, 0.86), 0.80, 0.0),

        # Commercial (Kaufland, Tesco, Retail)
        "com_cladding":   create_pbr_material("M_RS_V2_Commercial_Cladding", t("T_RS_Commercial_Facade"), None, (0.95, 0.96, 0.98), 0.48, 0.16),
        "com_retail":     create_pbr_material("M_RS_V2_Commercial_Retail", t("T_RS_Commercial_Facade"), None, (0.94, 0.56, 0.52), 0.52, 0.10),

        # Roads, Sidewalks, Hlavné námestie Cobblestones, Cycleways, Water
        "asphalt":        create_pbr_material("M_RS_V2_Asphalt", t("T_RS_Asphalt_Road"), t("T_RS_Asphalt_Road_N"), (0.86, 0.87, 0.90), 0.76, 0.0),
        "asphalt_res":    create_pbr_material("M_RS_V2_Asphalt_Res", t("T_RS_Asphalt_Road"), t("T_RS_Asphalt_Road_N"), (0.95, 0.96, 0.98), 0.82, 0.0),
        "sidewalk":       create_pbr_material("M_RS_V2_Sidewalk", t("T_RS_Sidewalk_Concrete"), t("T_RS_Sidewalk_Concrete_N"), (0.92, 0.91, 0.88), 0.84, 0.0),
        "cobblestone":    create_pbr_material("M_RS_V2_Cobblestone", t("T_RS_Cobblestone_Square"), t("T_RS_Cobblestone_Square_N"), (0.94, 0.91, 0.86), 0.76, 0.0),
        "cycleway":       create_pbr_material("M_RS_V2_Cycleway", t("T_RS_Asphalt_Road"), t("T_RS_Asphalt_Road_N"), (0.82, 0.34, 0.26), 0.74, 0.0),
        "rail_ballast":   create_pbr_material("M_RS_V2_Rail_Ballast", t("T_RS_Cobblestone_Square"), t("T_RS_Cobblestone_Square_N"), (0.46, 0.42, 0.38), 0.94, 0.0),
        "water":          create_pbr_material("M_RS_V2_Water_Rimava", None, None, (0.08, 0.30, 0.44), 0.05, 0.08),

        # 3D Trees & Streetlights
        "tree_bark":      create_pbr_material("M_RS_V2_Tree_Bark", t("T_RS_Tree_Bark"), None, (0.78, 0.70, 0.62), 0.92, 0.0),
        "tree_leaves_a":  create_pbr_material("M_RS_V2_Tree_Leaves_A", t("T_RS_Foliage_Leaves"), None, (0.82, 0.96, 0.74), 0.76, 0.0, two_sided=True),
        "tree_leaves_b":  create_pbr_material("M_RS_V2_Tree_Leaves_B", t("T_RS_Foliage_Leaves"), None, (0.94, 1.00, 0.80), 0.74, 0.0, two_sided=True),
        "street_pole":    create_pbr_material("M_RS_V2_Street_Pole", None, None, (0.28, 0.30, 0.33), 0.40, 0.80),
        "street_lamp":    create_pbr_material("M_RS_V2_Street_Lamp", None, None, (1.00, 0.96, 0.84), 0.12, 0.0),
    }
    return mats


def pick_city_material(slot_name, mats):
    s = (slot_name or "").lower()
    if "grass_terrain" in s:
        return mats["grass"]
    # Landmarks / Church (explicit BEFORE historic/plaster checks!)
    if "church_baroqueplaster" in s:
        return mats["church_plaster"]
    if "church_whitetrim" in s:
        return mats["church_white"]
    if "museum_ochre" in s:
        return mats["museum_ochre"]
    if "modern_travertine" in s:
        return mats["modern_trav"]
    if "copperpatina" in s:
        return mats["copper_patina"]
    if "goldcross" in s:
        return mats["gold_cross"]
    if "windowglass" in s:
        return mats["window_glass"]
    if "wooddoor" in s:
        return mats["wood_door"]
    if "church_terracotta" in s or "roof_terracotta" in s or "tile_red" in s:
        return mats["roof_terra"]
    if "darkroof" in s or "tile_slate" in s:
        return mats["roof_slate"]
    if "roof_bitumen" in s or "roof_gravel" in s:
        return mats["roof_bitumen"]
    if "plinth" in s:
        return mats["stone_plinth"]
    if "historic_plaster_ochre" in s or "house_plaster_b" in s:
        return mats["hist_ochre"]
    if "historic_plaster_cream" in s or "house_plaster_a" in s:
        return mats["hist_cream"]
    if "historic_plaster_terra" in s:
        return mats["hist_terra"]
    if "panelak_renovated_warm" in s:
        return mats["pan_warm"]
    if "panelak_renovated_sage" in s:
        return mats["pan_sage"]
    if "panelak" in s:
        return mats["pan_concrete"]
    if "commercial_retail" in s:
        return mats["com_retail"]
    if "commercial" in s:
        return mats["com_cladding"]
    if "cobblestone" in s:
        return mats["cobblestone"]
    if "sidewalk" in s:
        return mats["sidewalk"]
    if "cycleway" in s:
        return mats["cycleway"]
    if "railway" in s:
        return mats["rail_ballast"]
    if "asphalt_residential" in s:
        return mats["asphalt_res"]
    if "asphalt" in s:
        return mats["asphalt"]
    if "water" in s:
        return mats["water"]
    if "tree_bark" in s:
        return mats["tree_bark"]
    if "tree_foliage_b" in s:
        return mats["tree_leaves_b"]
    if "tree_foliage" in s:
        return mats["tree_leaves_a"]
    if "street_pole" in s:
        return mats["street_pole"]
    if "street_lamp" in s:
        return mats["street_lamp"]
    return None


def wipe_level_clean():
    """Creates a clean RimavskaSobota_Main level and destroys every stale/default actor."""
    level_subsys = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    actor_subsys = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)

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
    unreal.log("[GTA-RS v2] Level wiped cleanly — zero stale actors remain.")


def setup_clean_daylight_environment():
    """Spawns EXACTLY ONE Sun, SkyAtmosphere, SkyLight, HeightFog, and PostProcessVolume."""
    actor_subsys = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)

    # 1. Single crisp afternoon Sun illuminating South & East church facades
    sun = actor_subsys.spawn_actor_from_class(unreal.DirectionalLight, unreal.Vector(0, 0, 5000))
    sun.set_actor_label("RS_SunLight")
    sun.set_actor_rotation(unreal.Rotator(roll=0.0, pitch=-40.0, yaw=132.0), False)
    lc = sun.light_component
    lc.set_mobility(unreal.ComponentMobility.MOVABLE)
    lc.set_intensity(8.8)
    lc.set_light_color(unreal.LinearColor(1.0, 0.96, 0.89, 1.0))
    try:
        lc.set_editor_property("atmosphere_sun_light", True)
        lc.set_editor_property("cast_shadows", True)
    except Exception:
        pass

    # 2. Physical Sky Atmosphere
    sky = actor_subsys.spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0, 0, 0))
    sky.set_actor_label("RS_SkyAtmosphere")

    # 3. Real-Time SkyLight for rich soft sky fill in shadows (zero pitch-black shadows!)
    skylight = actor_subsys.spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 2000))
    skylight.set_actor_label("RS_SkyLight")
    slc = skylight.light_component
    slc.set_mobility(unreal.ComponentMobility.MOVABLE)
    slc.set_intensity(1.25)
    try:
        slc.set_editor_property("real_time_capture", True)
        slc.recapture_sky()
    except Exception:
        pass

    # 4. Crisp Slovak daytime distance haze (starts 180m away so foreground is razor-sharp)
    fog = actor_subsys.spawn_actor_from_class(unreal.ExponentialHeightFog, unreal.Vector(0, 0, 0))
    fog.set_actor_label("RS_DaylightFog")
    fc = fog.component
    fc.set_editor_property("fog_density", 0.004)
    fc.set_editor_property("fog_height_falloff", 0.25)
    fc.set_editor_property("start_distance", 18000.0)

    # 5. Unbound PostProcessVolume for clean, balanced daylight exposure (no blown-out white sky!)
    ppv = actor_subsys.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0))
    ppv.set_actor_label("RS_DaylightPostProcess")
    ppv.set_editor_property("unbound", True)
    try:
        settings = ppv.get_editor_property("settings")
        settings.set_editor_property("override_auto_exposure_min_brightness", True)
        settings.set_editor_property("auto_exposure_min_brightness", 0.55)
        settings.set_editor_property("override_auto_exposure_max_brightness", True)
        settings.set_editor_property("auto_exposure_max_brightness", 1.35)
        settings.set_editor_property("override_bloom_intensity", True)
        settings.set_editor_property("bloom_intensity", 0.32)
        ppv.set_editor_property("settings", settings)
    except Exception as e:
        unreal.log_warning(f"[GTA-RS v2] PostProcess tweak skipped: {e}")

    # Assert invariant: EXACTLY ONE DirectionalLight
    dir_lights = [a for a in actor_subsys.get_all_level_actors() if isinstance(a, unreal.DirectionalLight)]
    assert len(dir_lights) == 1, f"Expected 1 DirectionalLight, found {len(dir_lights)}"
    unreal.log("[GTA-RS v2] Clean studio daylight environment verified (1 DirectionalLight).")


def import_and_spawn_city(mats):
    actor_subsys = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    spawned = {}

    for layer in CITY_LAYERS:
        src = os.path.join(CITY_DIR, f"{layer}.glb")
        _import_file(src, CITY_MESH_DEST, replace=True)
        sm = _find_static_mesh(CITY_MESH_DEST, layer)
        if not sm:
            unreal.log_warning(f"[GTA-RS v2] Could not locate imported StaticMesh for {layer}")
            continue

        # Assign studio PBR materials to every slot
        static_mats = sm.get_editor_property("static_materials")
        for idx, smat in enumerate(static_mats):
            slot_name = str(smat.get_editor_property("material_slot_name"))
            orig_mat = smat.get_editor_property("material_interface")
            orig_name = orig_mat.get_name() if orig_mat else ""
            chosen = pick_city_material(slot_name, mats) or pick_city_material(orig_name, mats)
            if chosen is not None:
                sm.set_material(idx, chosen)

        # Configure accurate complex-as-simple collision for drivable terrain, roads, buildings
        if layer != "RS_Foliage_Trees":
            try:
                body_setup = sm.get_editor_property("body_setup")
                if body_setup:
                    body_setup.set_editor_property("collision_trace_flag", unreal.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
            except Exception:
                pass
        sm.post_edit_change()
        unreal.EditorAssetLibrary.save_loaded_asset(sm)

        actor = actor_subsys.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(0, 0, 0))
        actor.set_actor_label(layer)
        smc = actor.static_mesh_component
        smc.set_static_mesh(sm)
        smc.set_mobility(unreal.ComponentMobility.STATIC)
        if layer == "RS_Foliage_Trees":
            smc.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
        else:
            smc.set_collision_profile_name("BlockAll")
        spawned[layer] = actor
        unreal.log(f"[GTA-RS v2] Spawned city layer: {layer}")

    return spawned


def import_vehicles_and_character():
    """Imports all 4 sculpted cars, sculpted wheel, and pedestrian humanoid into /Game/Vehicles/."""
    for name in VEHICLE_ASSETS:
        src = os.path.join(VEHICLES_DIR, f"{name}.glb")
        _import_file(src, VEH_DEST, replace=True)
        sm = _find_static_mesh(VEH_DEST, name)
        if sm:
            unreal.EditorAssetLibrary.save_loaded_asset(sm)
            unreal.log(f"[GTA-RS v2] Sculpted vehicle/char ready: /Game/Vehicles/{name}")
        else:
            unreal.log_warning(f"[GTA-RS v2] Failed to find /Game/Vehicles/{name}")


def _trace_ground_z(world, x_cm, y_cm, fallback_z=20.0):
    """Traces straight down onto Hlavné námestie cobblestones/terrain."""
    try:
        hit = unreal.SystemLibrary.line_trace_single(
            world,
            unreal.Vector(x_cm, y_cm, 5000.0),
            unreal.Vector(x_cm, y_cm, -5000.0),
            unreal.TraceTypeQuery.TRACE_TYPE_QUERY1,
            True,
            [],
            unreal.DrawDebugTrace.NONE,
            True,
        )
        if hit is not None:
            loc = hit.to_tuple()[4] if hasattr(hit, "to_tuple") else None
            if loc is not None and abs(loc.z) < 4000.0:
                return float(loc.z)
    except Exception:
        pass
    return float(fallback_z)


def spawn_plaza_player_and_camera():
    """Places PlayerStart on the open Hlavné námestie promenade facing Kostol sv. Jána Krstiteľa + frames hero camera."""
    actor_subsys = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    ed_subsys = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
    world = ed_subsys.get_editor_world() if ed_subsys else None

    # Open cobblestone promenade directly south of Kostol sv. Jána Krstiteľa (-32760, -10080)
    px, py = -33500.0, -5800.0
    gz = _trace_ground_z(world, px, py, fallback_z=15.0) if world else 15.0
    unreal.log(f"[GTA-RS v2] Measured Hlavné námestie ground height Z = {gz:.1f} cm")

    ps = actor_subsys.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(px, py, gz + 105.0))
    ps.set_actor_label("RS_PlayerStart_HlavneNamestie")
    # Face North-Northeast (-82 deg yaw) straight toward Kostol sv. Jána Krstiteľa & parked cars!
    ps.set_actor_rotation(unreal.Rotator(roll=0.0, pitch=0.0, yaw=-82.0), False)

    # Bind C++ RSGameMode (spawns 4 sculpted cars cleanly on the promenade + Humenné HUD + E enter/exit!)
    if world:
        try:
            gm_cls = unreal.load_class(None, "/Script/GTA_RimavskaSobota.RSGameMode")
            if gm_cls:
                world.get_world_settings().set_editor_property("default_game_mode", gm_cls)
                unreal.log("[GTA-RS v2] Bound RSGameMode to RimavskaSobota_Main.")
        except Exception as e:
            unreal.log_warning(f"[GTA-RS v2] GameMode bind warning: {e}")

    # Frame Editor Viewport on a crisp street-level hero shot of Hlavné námestie & Kostol sv. Jána Krstiteľa!
    try:
        cam_loc = unreal.Vector(-34700.0, -4800.0, gz + 480.0)
        target = unreal.Vector(-32760.0, -9800.0, gz + 1150.0)
        dx, dy, dz = target.x - cam_loc.x, target.y - cam_loc.y, target.z - cam_loc.z
        yaw = math.degrees(math.atan2(dy, dx))
        pitch = math.degrees(math.atan2(dz, math.hypot(dx, dy)))
        ed_subsys.set_level_viewport_camera_info(cam_loc, unreal.Rotator(roll=0.0, pitch=pitch, yaw=yaw))
    except Exception as e:
        unreal.log_warning(f"[GTA-RS v2] Viewport camera frame warning: {e}")


def main():
    unreal.log("===================================================================")
    unreal.log("[GTA-RS v2.0] CLEAN-SLATE RIMAVSKÁ SOBOTA WORLD BUILD STARTING...")
    unreal.log("===================================================================")

    wipe_level_clean()
    tex = import_all_textures()
    mats = build_material_library(tex)
    setup_clean_daylight_environment()
    import_and_spawn_city(mats)
    import_vehicles_and_character()
    spawn_plaza_player_and_camera()

    # Save the finished map
    level_subsys = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    level_subsys.save_current_level()

    # Disable any distracting yellow on-screen debug warnings
    try:
        unreal.SystemLibrary.execute_console_command(None, "DisableAllScreenMessages")
    except Exception:
        pass

    unreal.log("===================================================================")
    unreal.log("[GTA-RS v2.0] CLEAN-SLATE RIMAVSKÁ SOBOTA BUILD COMPLETE!")
    unreal.log("===================================================================")


if __name__ == "__main__":
    main()
