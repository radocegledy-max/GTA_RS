"""
GTA: Rimavská Sobota — Automatic First-Launch World Builder (init_unreal.py)
Unreal Engine 5.5 automatically executes Content/Python/init_unreal.py on Editor startup.
On first launch (or after an installer update clears Saved/.rs_setup_v3_done), this waits
until the Editor UI is fully ready, then automatically imports & builds the entire
photorealistic Rimavská Sobota level with ZERO manual clicks in the menu!
"""

import importlib.util
import os
import traceback
import unreal

PROJECT_DIR = unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
MARKER_FILE = os.path.join(PROJECT_DIR, "Saved", ".rs_setup_v3_done")

_tick_handle = None
_tick_count = 0


def _run_py(filename):
    path = os.path.join(SCRIPT_DIR, filename)
    if not os.path.exists(path):
        unreal.log_warning(f"[GTA-RS AutoSetup] Missing script: {path}")
        return
    spec = importlib.util.spec_from_file_location(os.path.splitext(filename)[0], path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    if hasattr(mod, "main"):
        mod.main()


def _on_editor_ready(delta_seconds):
    global _tick_handle, _tick_count
    _tick_count += 1
    # Wait ~45 Slate frames (~1 sec) so Editor viewport & subsystems are 100% initialized
    if _tick_count < 45:
        return

    if _tick_handle is not None:
        unreal.unregister_slate_post_tick_callback(_tick_handle)
        _tick_handle = None

    if os.path.exists(MARKER_FILE):
        return

    try:
        os.makedirs(os.path.dirname(MARKER_FILE), exist_ok=True)
        with open(MARKER_FILE, "w", encoding="utf-8") as f:
            f.write("v3\n")

        unreal.log("================================================================")
        unreal.log("[GTA-RS] AUTOMATIC 1-CLICK WORLD BUILD STARTING...")
        unreal.log("================================================================")

        # Run full city import + photorealistic PBR upgrade + 4K DEM terrain + 4 cars
        _run_py("01_import_rimavska_sobota.py")
        _run_py("02_create_pbr_materials.py")
        _run_py("03_spawn_landmarks_and_vehicles.py")
        os.environ["GTA_RS_SKIP_REIMPORT"] = "1"
        _run_py("05_upgrade_photorealistic_rs.py")

        # Bind RSGameMode so PLAY immediately gives pedestrian + 4 cars + Humenné HUD
        try:
            ed_subsys = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
            world = ed_subsys.get_editor_world() if ed_subsys else None
            gm_cls = unreal.load_class(None, "/Script/GTA_RimavskaSobota.RSGameMode")
            if world and gm_cls:
                world.get_world_settings().set_editor_property("default_game_mode", gm_cls)
        except Exception as e:
            unreal.log_warning(f"[GTA-RS] GameMode bind warn: {e}")

        unreal.get_editor_subsystem(unreal.LevelEditorSubsystem).save_current_level()
        unreal.log("[GTA-RS] AUTOMATIC 1-CLICK WORLD BUILD COMPLETE!")

        try:
            unreal.EditorDialog.show_message(
                "GTA: Rimavská Sobota pripravená!",
                "Celá Rimavská Sobota (5 664 budov, 4K terén, PBR fasády, 4 autá a HUD) je automaticky postavená!\n\n"
                "Počkaj pár sekúnd kým vpravo dole zmizne 'Preparing Shaders' (na 0) a stlač zelené PLAY hore v lište.\n\n"
                "Ovládanie: WASD = pohyb/jazda | E = nastúpiť/vystúpiť | Tab = prepni auto | C = kamera | M = mapa",
                unreal.AppMsgType.OK,
            )
        except Exception:
            pass
    except Exception as e:
        unreal.log_error(f"[GTA-RS AutoSetup] Error: {e}\n{traceback.format_exc()}")


if not os.path.exists(MARKER_FILE):
    _tick_handle = unreal.register_slate_post_tick_callback(_on_editor_ready)
    unreal.log("[GTA-RS] Scheduled automatic 1-click Rimavská Sobota world setup...")
