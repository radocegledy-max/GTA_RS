#!/bin/bash
set -euo pipefail
BASE="/Users/Ceco/Games/GTA_RimavskaSobota/ue5"
UPROJ="$BASE/GTA_RimavskaSobota/GTA_RimavskaSobota.uproject"
mkdir -p "$BASE/Assets/Textures" "$BASE/Assets/City" "$BASE/GTA_RimavskaSobota/Content/Python"

echo "[1/4] Sťahujem opravené 3D budovy a cesty (správne orientované steny + cesty nahor)..."
for f in RS_Buildings_Historic.glb RS_Buildings_Panelaky.glb RS_Buildings_Commercial.glb RS_Roads_Asphalt.glb RS_Terrain_Ground.glb; do
  curl -fsSL "https://gta.cegledy.sk/downloads/city/$f" -o "$BASE/Assets/City/$f"
done

echo "[2/4] Sťahujem opravenú fyziku podvozku áut (RSVehiclePawn.cpp)..."
curl -fsSL "https://gta.cegledy.sk/downloads/RSVehiclePawn.cpp" -o "$BASE/GTA_RimavskaSobota/Source/GTA_RimavskaSobota/Private/RSVehiclePawn.cpp"

echo "[3/4] Sťahujem skript 05_upgrade_photorealistic_rs.py..."
curl -fsSL "https://gta.cegledy.sk/downloads/05_upgrade_photorealistic_rs.py" -o "$BASE/GTA_RimavskaSobota/Content/Python/05_upgrade_photorealistic_rs.py"

echo "[4/4] Rýchly re-build 1 C++ súboru podvozku (~5 sekúnd)..."
"/Users/Shared/Epic Games/UE_5.5/Engine/Build/BatchFiles/Mac/Build.sh" GTA_RimavskaSobotaEditor Mac Development -Project="$UPROJ" -WaitMutex -FromMsBuild || true

echo ""
echo "[HOTOVO!] Otvor/prepni do Unreal Editora, spusti: Tools -> Execute Python Script -> 05_upgrade_photorealistic_rs.py"
echo "          Počkaj kým dole vpravo zmizne 'Preparing Shaders' (na 0) a stlač PLAY!"
