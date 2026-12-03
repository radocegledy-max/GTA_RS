"""
GTA: Rimavská Sobota v2.0 — Manual Re-Run Entry Point (00_RUN_ALL_SETUP.py)
Delegates cleanly to build_rimavska_sobota_v2.py (note: init_unreal.py already runs this automatically on first launch!).
"""
import importlib.util
import os

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("build_rimavska_sobota_v2", os.path.join(SCRIPT_DIR, "build_rimavska_sobota_v2.py"))
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
mod.main()
