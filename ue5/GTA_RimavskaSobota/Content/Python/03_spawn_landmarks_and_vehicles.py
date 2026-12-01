"""
GTA: Rimavská Sobota — Unreal Engine 5.5 Vehicle Pads & Landmarks Setup (Step 3/3)
Run inside Unreal Editor: Tools -> Execute Python Script -> 03_spawn_landmarks_and_vehicles.py

Places exact real-world spawn pads & labeled reference markers for:
  - 4 iconic Slovak/Czechoslovak vehicles on Hlavné námestie & Malohontská:
      Škoda 120 GLS, Tatra 603, Škoda TAZ 1203, Lada 1200
  - Key Rimavská Sobota landmarks & POIs (for missions, fast travel & minimap icons)
"""

import unreal

# Coordinates in OSM local meters (X East, Z South) -> UE5 cm (X*100, Z*100)
VEHICLE_SPAWNS = [
    ("Spawn_Skoda_120_GLS", -328.0, -138.0, 2.5, 15.0),
    ("Spawn_Tatra_603", -318.0, -135.0, 2.5, 15.0),
    ("Spawn_Skoda_TAZ_1203", -308.0, -132.0, 2.5, 15.0),
    ("Spawn_Lada_1200", -298.0, -129.0, 2.5, 15.0),
]

LANDMARKS = [
    ("POI_Kostol_sv_Jana_Krstitela", -327.6, -100.8, 48.0),
    ("POI_Reformovany_Kostol", -362.7, -14.8, 40.0),
    ("POI_Cierny_Orol", -400.4, -74.8, 22.0),
    ("POI_Dom_Kultury", -165.3, 102.0, 24.0),
    ("POI_Gemersko_Malohontske_Muzeum", -255.0, 232.0, 20.0),
    ("POI_Kaufland", -69.5, 0.2, 18.0),
    ("POI_Billa", 127.6, 310.8, 18.0),
    ("POI_Lidl", -814.8, -259.6, 18.0),
    ("POI_JYSK_Tesco", -108.0, 945.0, 18.0),
    ("POI_Zimny_Stadion", -1433.6, -64.6, 22.0),
    ("POI_Krajska_Hvezdaren", -1261.3, 945.8, 30.0),
]


def main():
    actor_subsys = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)

    for label, xm, zm, ym, yaw in VEHICLE_SPAWNS:
        loc = unreal.Vector(xm * 100.0, zm * 100.0, ym * 100.0)
        rot = unreal.Rotator(0.0, yaw, 0.0)
        tp = actor_subsys.spawn_actor_from_class(unreal.TargetPoint, loc, rot)
        if tp:
            tp.set_actor_label(label)
            tp.set_folder_path("RS_Vehicles")

    for label, xm, zm, ym in LANDMARKS:
        loc = unreal.Vector(xm * 100.0, zm * 100.0, ym * 100.0)
        tp = actor_subsys.spawn_actor_from_class(unreal.TargetPoint, loc, unreal.Rotator(0.0, 0.0, 0.0))
        if tp:
            tp.set_actor_label(label)
            tp.set_folder_path("RS_Landmarks_POI")

    unreal.get_editor_subsystem(unreal.LevelEditorSubsystem).save_current_level()
    unreal.log(f"[GTA-RS] Spawned {len(VEHICLE_SPAWNS)} vehicle pads + {len(LANDMARKS)} Rimavská Sobota POI markers.")


if __name__ == "__main__":
    main()
