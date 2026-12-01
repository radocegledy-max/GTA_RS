"""
GTA: Rimavská Sobota — ONE-CLICK MASTER SETUP SCRIPT (UE 5.5)
Run inside Unreal Editor: Tools -> Execute Python Script -> 00_RUN_ALL_SETUP.py

Executes the entire city import pipeline in one single click:
  1. Imports all 8 Rimavská Sobota .glb layers with Nanite + collision + Lumen Sky/Sun/Clouds
  2. Imports 4K ESRI Orthophoto + 2K Humenné-style OSM Minimap
  3. Builds 4K Orthophoto Landscape Material + Rimava Water PBR Material
  4. Places Hlavné námestie PlayerStart + Vehicle Spawn Pads + Rimavská Sobota POI Markers
  5. Sets WorldSettings DefaultGameMode = RSGameMode (so Play immediately launches
     pedestrian + Škoda 120 GLS / Tatra 603 / TAZ 1203 / Lada 1200 + Circular Minimap + 0-240 km/h HUD!)
"""

import importlib.util
import os
import unreal

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))


def run_module(filename):
    path = os.path.join(SCRIPT_DIR, filename)
    spec = importlib.util.spec_from_file_location(os.path.splitext(filename)[0], path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    if hasattr(mod, "main"):
        mod.main()


def bind_game_mode():
    world = None
    try:
        ed_subsys = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
        if ed_subsys:
            world = ed_subsys.get_editor_world()
    except Exception:
        pass
    if not world:
        try:
            world = unreal.EditorLevelLibrary.get_editor_world()
        except Exception:
            world = None
    if not world:
        return
    ws = world.get_world_settings()
    gm_class = unreal.load_class(None, "/Script/GTA_RimavskaSobota.RSGameMode")
    if ws and gm_class:
        ws.set_editor_property("default_game_mode", gm_class)
        unreal.log("[GTA-RS] Bound WorldSettings.DefaultGameMode -> RSGameMode (C++ Pedestrian + 4 Cars + HUD)")


def main():
    unreal.log("================================================================")
    unreal.log("[GTA-RS] ONE-CLICK MASTER SETUP STARTING...")
    unreal.log("================================================================")
    run_module("01_import_rimavska_sobota.py")
    run_module("02_create_pbr_materials.py")
    run_module("03_spawn_landmarks_and_vehicles.py")
    run_module("04_fix_daylight_and_ground.py")
    bind_game_mode()
    unreal.get_editor_subsystem(unreal.LevelEditorSubsystem).save_current_level()
    unreal.log("================================================================")
    unreal.log("[GTA-RS] HOTOVO! Stlac zelene PLAY (Alt+P) a uz jazdis po Rimavskej Sobote!")
    unreal.log("  Ovladanie: WASD = pohyb/jazda | E = nastupit/vystupit z auta")
    unreal.log("             Tab = prepni auto (Skoda 120 / Tatra 603 / TAZ 1203 / Lada 1200)")
    unreal.log("             C = kamera | L = svetla | Space = rucna brzda | M = velka mapa")
    unreal.log("  (Tip: pre realne kopce este naimportuj Landscape z ue5/GIS_Data/RS_Terrain_Heightmap_1009x1009_16bit.png)")
    unreal.log("================================================================")


if __name__ == "__main__":
    main()
