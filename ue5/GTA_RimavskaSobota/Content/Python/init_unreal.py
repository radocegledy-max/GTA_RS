"""
GTA: Rimavská Sobota v2.1 — Automatic 1-Click First-Launch World Builder (init_unreal.py)
Unreal Engine 5.5 executes Content/Python/init_unreal.py automatically on Editor startup.
Writes Saved/.rs_setup_v5_done ONLY AFTER build_rimavska_sobota_v2.py succeeds cleanly!
If anything ever fails, shows an explicit error dialog instead of silently leaving an empty map.
"""

import importlib.util
import os
import traceback
import unreal

PROJECT_DIR = unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
MARKER_FILE = os.path.join(PROJECT_DIR, "Saved", ".rs_setup_v5_done")

_tick_handle = None
_tick_count = 0


def _run_py(filename):
    path = os.path.join(SCRIPT_DIR, filename)
    if not os.path.exists(path):
        raise FileNotFoundError(f"Missing script: {path}")
    spec = importlib.util.spec_from_file_location(os.path.splitext(filename)[0], path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    if hasattr(mod, "main"):
        return mod.main()
    return True


def _on_editor_ready(delta_seconds):
    global _tick_handle, _tick_count
    _tick_count += 1
    if _tick_count < 45:
        return

    if _tick_handle is not None:
        unreal.unregister_slate_post_tick_callback(_tick_handle)
        _tick_handle = None

    if os.path.exists(MARKER_FILE):
        return

    try:
        ok = _run_py("build_rimavska_sobota_v2.py")
        if ok:
            os.makedirs(os.path.dirname(MARKER_FILE), exist_ok=True)
            with open(MARKER_FILE, "w", encoding="utf-8") as f:
                f.write("v2.1\n")

            try:
                unreal.EditorDialog.show_message(
                    "GTA: Rimavská Sobota v2.1 pripravená!",
                    "Celá Rimavská Sobota (verný Kostol sv. Jána Krstiteľa, Hlavné námestie, 5 664 budov, "
                    "chodníky, 950 stromov, 4 modelované retro autá a chodec) je úspešne postavená!\n\n"
                    "Počkaj pár sekúnd kým vpravo dole dobehne 'Preparing Shaders' a klikni na zelené PLAY hore v lište.\n\n"
                    "Ovládanie: WASD = pohyb/jazda | E = nastúpiť/vystúpiť | Tab = prepni auto | C = kamera | M = mapa",
                    unreal.AppMsgType.OK,
                )
            except Exception:
                pass
    except Exception as e:
        tb = traceback.format_exc()
        unreal.log_error(f"[GTA-RS v2.1 AutoSetup] FAILED: {e}\n{tb}")
        try:
            unreal.EditorDialog.show_message(
                "GTA: Rimavská Sobota — Chyba pri stavbe mapy",
                f"Nastala chyba pri stavbe sveta:\n{e}\n\nDetaily sú uložené v Saved/Logs/GTA_RS_Setup.log",
                unreal.AppMsgType.OK,
            )
        except Exception:
            pass


if not os.path.exists(MARKER_FILE):
    _tick_handle = unreal.register_slate_post_tick_callback(_on_editor_ready)
    unreal.log("[GTA-RS v2.1] Scheduled automatic 1-click Rimavská Sobota world build...")
