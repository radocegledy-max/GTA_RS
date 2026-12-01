#!/bin/bash
set -euo pipefail
BASE="/Users/Ceco/Games/GTA_RimavskaSobota/ue5"
mkdir -p "$BASE/Assets/Textures" "$BASE/Assets/City" "$BASE/GTA_RimavskaSobota/Content/Python"

echo "[1/3] Sťahujem 6 fotorealistických PBR textúr (fasády RS, paneláky, strechy, asfalt, dlažba)..."
for f in T_RS_Historic_Facade.jpg T_RS_Panelak_Facade.jpg T_RS_Commercial_Facade.jpg T_RS_Roof_Terracotta.jpg T_RS_Asphalt_Road.jpg T_RS_Cobblestone_Square.jpg; do
  curl -fsSL "https://gta.cegledy.sk/downloads/textures/$f" -o "$BASE/Assets/Textures/$f"
done

echo "[2/3] Sťahujem 3D DEM terén Rimavskej Soboty..."
curl -fsSL "https://gta.cegledy.sk/downloads/RS_Terrain_Ground.glb" -o "$BASE/Assets/City/RS_Terrain_Ground.glb"

echo "[3/3] Sťahujem UE5 upgrade skript 05_upgrade_photorealistic_rs.py..."
curl -fsSL "https://gta.cegledy.sk/downloads/05_upgrade_photorealistic_rs.py" -o "$BASE/GTA_RimavskaSobota/Content/Python/05_upgrade_photorealistic_rs.py"

echo ""
echo "[HOTOVO!] Teraz v Unreal Editore klikni: Tools -> Execute Python Script -> 05_upgrade_photorealistic_rs.py"
