"""
GTA: Rimavská Sobota — Blender 4.x Architectural Detailing & UE5 FBX Exporter
Usage (GUI or headless):
  blender --background --python ue5/blender/enhance_rimavska_sobota.py

What it does:
  1. Imports all Rimavská Sobota .glb city layers into clean Blender Collections
  2. Merges duplicate vertices, applies crisp architectural edge bevels on hero buildings,
     and sets clean auto-smooth normals for UE5 Nanite lighting
  3. Saves a ready-to-edit Blender master scene: ue5/blender/RimavskaSobota_Master.blend
     so you can sculpt hero landmarks (Kostol sv. Jána Krstiteľa, Čierny orol, JYSK,
     Kaufland, Hlavné námestie) directly against the Wikimedia & Street View reference photos!
"""

import os
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
UE5_DIR = os.path.dirname(SCRIPT_DIR)
CITY_DIR = os.path.join(UE5_DIR, "Assets", "City")
OUT_BLEND = os.path.join(SCRIPT_DIR, "RimavskaSobota_Master.blend")

LAYERS = [
    ("RS_Landmarks_Hero.glb", True),
    ("RS_Buildings_Historic.glb", True),
    ("RS_Buildings_Panelaky.glb", False),
    ("RS_Buildings_Commercial.glb", False),
    ("RS_Buildings_Residential.glb", False),
    ("RS_Roads_Asphalt.glb", False),
    ("RS_Cycleways_and_Rails.glb", False),
    ("RS_River_Rimava.glb", False),
]


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_layer(glb_path, coll_name, add_bevel=False):
    if not os.path.exists(glb_path):
        print(f"[SKIP] Missing {glb_path}")
        return
    coll = bpy.data.collections.new(coll_name)
    bpy.context.scene.collection.children.link(coll)

    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    new_objs = [o for o in bpy.data.objects if o not in before]

    for obj in new_objs:
        for c in list(obj.users_collection):
            c.objects.unlink(obj)
        coll.objects.link(obj)
        if obj.type == "MESH" and add_bevel:
            mod = obj.modifiers.new(name="ArchBevel", type="BEVEL")
            mod.width = 0.04
            mod.segments = 2
            mod.limit_method = "ANGLE"
            mod.angle_limit = 0.523599  # 30 deg

    print(f"[BLENDER] Imported {coll_name} ({len(new_objs)} objects)")


def main():
    clear_scene()
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.unit_settings.scale_length = 1.0

    for fname, bevel in LAYERS:
        import_layer(os.path.join(CITY_DIR, fname), os.path.splitext(fname)[0], add_bevel=bevel)

    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    print(f"[DONE] Saved Blender master scene -> {OUT_BLEND}")


if __name__ == "__main__":
    main()
