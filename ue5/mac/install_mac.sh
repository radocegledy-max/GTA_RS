#!/bin/bash
# ==============================================================================
# GTA: Rimavská Sobota (UE5 Edition) — 1-KLIK Samoinštalátor pre macOS
# Žiadne príkazy v Termináli, žiadne spúšťanie skriptov v Unreal Editore!
# Stačí jeden dvojklik:
#   1. Zavrie starý Unreal Editor (ak beží)
#   2. Skontroluje Rosettu 2, Xcode, UE 5.5, Apple_SDK.json, Metal Toolchain
#   3. Nainštaluje celé mesto (opravené 3D budovy, 4K DEM terén, 6 PBR textúr, C++ kód)
#   4. Skompiluje C++ modul
#   5. Vytvorí pravú macOS aplikáciu na Ploche (GTA Rimavska Sobota.app)
#   6. Otvorí Unreal Editor -> init_unreal.py SÁM automaticky postaví celé mesto!
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
INSTALL_ROOT="$HOME/Games/GTA_RimavskaSobota"
UE5_TARGET="$INSTALL_ROOT/ue5"
UPROJECT="$UE5_TARGET/GTA_RimavskaSobota/GTA_RimavskaSobota.uproject"
DESKTOP_APP="$HOME/Desktop/GTA Rimavska Sobota.app"

PAYLOAD_DIR=""
for cand in \
  "$SCRIPT_DIR/payload/ue5" \
  "$SCRIPT_DIR/../Resources/payload/ue5" \
  "$SCRIPT_DIR/../ue5" \
  "$SCRIPT_DIR/../../ue5"; do
  if [ -d "$cand/GTA_RimavskaSobota" ]; then
    PAYLOAD_DIR="$(cd "$cand" && pwd)"
    break
  fi
done

say_dialog() {
  osascript -e "display dialog \"$2\" with title \"$1\" buttons {\"OK\"} default button \"OK\"" >/dev/null 2>&1 || true
}

ask_choice() {
  osascript -e "button returned of (display dialog \"$2\" with title \"$1\" buttons {\"$4\", \"$3\"} default button \"$3\")" 2>/dev/null || echo "$3"
}

clear
echo "======================================================================"
echo "   GTA: RIMAVSKÁ SOBOTA — 1-Klik Inštalátor pre macOS (UE 5.5)"
echo "======================================================================"
echo ""

# 0. Ak beží Unreal Editor, čisto ho zatvor, aby sa mohol prekompilovať C++ modul
if pgrep -x "UnrealEditor" >/dev/null 2>&1; then
  echo "[0/5] Zatváram bežiaci Unreal Editor pre čistú aktualizáciu..."
  osascript -e 'tell application "UnrealEditor" to quit' >/dev/null 2>&1 || true
  sleep 3
  pkill -x "UnrealEditor" >/dev/null 2>&1 || true
  sleep 1
fi

# 1. Rosetta 2 + Xcode + Metal Toolchain
echo "[1/5] Kontrolujem macOS prostredie (Rosetta 2, Xcode, Metal)..."
if [ "$(uname -m)" = "arm64" ] && ! /usr/bin/pgrep -q oahd && [ ! -f "/Library/Apple/usr/share/rosetta/rosetta" ]; then
  echo "  -> Inštalujem Rosetta 2..."
  softwareupdate --install-rosetta --agree-to-license || true
fi

if ! xcode-select -p >/dev/null 2>&1 || [ ! -d "/Applications/Xcode.app" ]; then
  CHOICE=$(ask_choice \
    "GTA: Rimavská Sobota — Chýba Xcode" \
    "Unreal Engine 5 na Macu potrebuje bezplatný Xcode z App Store.\n\nOtvoriť App Store teraz?" \
    "Otvoriť App Store" "Zrušiť")
  if [ "$CHOICE" = "Otvoriť App Store" ]; then
    open "macappstore://apps.apple.com/app/xcode/id497799835" || open "https://apps.apple.com/app/xcode/id497799835"
  fi
  exit 1
fi

ACTIVE_DEV="$(xcode-select -p 2>/dev/null || true)"
if [[ "$ACTIVE_DEV" != *"/Applications/Xcode.app"* ]]; then
  echo "  -> Prepínam xcode-select na Xcode.app (môže vypýtať heslo Macu)..."
  sudo xcode-select -s /Applications/Xcode.app/Contents/Developer || true
fi
if ! xcodebuild -checkFirstLaunchStatus >/dev/null 2>&1; then
  sudo xcodebuild -license accept || true
  sudo xcodebuild -runFirstLaunch || true
fi
if ! xcrun metal --version >/dev/null 2>&1; then
  echo "  -> Sťahujem chýbajúci Apple Metal Toolchain..."
  xcodebuild -downloadComponent MetalToolchain || true
fi
echo "  [OK] macOS nástroje pripravené."

# 2. Nájdi Unreal Engine 5
echo "[2/5] Hľadám Unreal Engine 5..."
UE_DIR=""
UE_VER=""
for ver in 5.5 5.6 5.4 5.7; do
  if [ -d "/Users/Shared/Epic Games/UE_${ver}/Engine" ]; then
    UE_DIR="/Users/Shared/Epic Games/UE_${ver}"
    UE_VER="$ver"
    break
  fi
done

if [ -z "$UE_DIR" ]; then
  if [ -d "/Applications/Epic Games Launcher.app" ]; then
    say_dialog "GTA: Rimavská Sobota" "Otvorím Epic Games Launcher — nainštaluj v ňom Unreal Engine 5.5 a potom znova dvojklikni na GTA Rimavska Sobota.app."
    open -a "Epic Games Launcher"
  else
    open "https://launcher-public-service-prod06.ol.epicgames.com/launcher/api/installer/download/EpicGamesLauncher.dmg"
    say_dialog "GTA: Rimavská Sobota" "Nainštaluj stiahnutý Epic Games Launcher -> v ňom Unreal Engine 5.5 -> potom znova dvojklikni na túto inštalačku."
  fi
  exit 1
fi
echo "  [OK] Nájdený Unreal Engine $UE_VER"

# 3. Vyčisti starú v1 verziu a nainštaluj čistú v2.0 Rimavskú Sobotu
echo "[3/5] Inštalujem novú v2.0 Rimavskú Sobotu (čistá inštalácia)..."
mkdir -p "$UE5_TARGET"
rm -rf \
  "$UE5_TARGET/GTA_RimavskaSobota/Content/City" \
  "$UE5_TARGET/GTA_RimavskaSobota/Content/Maps" \
  "$UE5_TARGET/GTA_RimavskaSobota/Content/Vehicles" \
  "$UE5_TARGET/Assets" \
  "$UE5_TARGET/GTA_RimavskaSobota/Saved/.rs_setup_"*

if [ -n "$PAYLOAD_DIR" ]; then
  rsync -a --exclude "Saved" --exclude "Intermediate" --exclude "DerivedDataCache" --exclude "Binaries" \
    "$PAYLOAD_DIR/" "$UE5_TARGET/"
elif [ -d "$UE5_TARGET/GTA_RimavskaSobota/Source" ]; then
  echo "  [OK] Používam existujúcu inštaláciu."
else
  TMP_CLONE="/tmp/gta_rs_clone_$$"
  rm -rf "$TMP_CLONE"
  git clone --depth 1 "https://github.com/radocegledy-max/GTA_RS.git" "$TMP_CLONE"
  rsync -a "$TMP_CLONE/ue5/" "$UE5_TARGET/"
  rm -rf "$TMP_CLONE"
fi

# Vymaž marker aby init_unreal.py pri otvorení Editora automaticky postavil čistú v2.0 mapu
rm -f "$UE5_TARGET/GTA_RimavskaSobota/Saved/.rs_setup_"*

# Zosúlaď .uproject pluginy a EngineAssociation
python3 - "$UPROJECT" "$UE_VER" "$UE_DIR" <<'PYEOF'
import json, os, sys
p, ver, ue_dir = sys.argv[1], sys.argv[2], sys.argv[3]
d = json.load(open(p, "r", encoding="utf-8"))
d["EngineAssociation"] = ver
avail = set()
for root, _, files in os.walk(os.path.join(ue_dir, "Engine", "Plugins")):
    for fn in files:
        if fn.endswith(".uplugin"):
            avail.add(os.path.splitext(fn)[0])
if avail and "Plugins" in d:
    d["Plugins"] = [pl for pl in d["Plugins"] if pl.get("Name") in avail]
json.dump(d, open(p, "w", encoding="utf-8"), indent=2)
PYEOF

# Oprav Apple_SDK.json pre Xcode 16.3+/26/27
XCODE_VER="$(xcodebuild -version 2>/dev/null | awk '/^Xcode /{v=$2} END{print v}' || true)"
APPLE_SDK_JSON="$UE_DIR/Engine/Config/Apple/Apple_SDK.json"
if [ -f "$APPLE_SDK_JSON" ] && [ -n "$XCODE_VER" ]; then
  NEEDS_PATCH=$(python3 - "$APPLE_SDK_JSON" "$XCODE_VER" <<'PYEOF'
import re, sys
txt = open(sys.argv[1], "r", encoding="utf-8").read()
m = re.search(r'"MaxVersion"\s*:\s*"([0-9.]+)"', txt)
def vt(v): return tuple(int(x) for x in (v.split(".") + ["0","0","0"])[:3])
print("YES" if (m and vt(sys.argv[2]) > vt(m.group(1))) else "NO")
PYEOF
)
  if [ "$NEEDS_PATCH" = "YES" ]; then
    PATCH_PY="/tmp/gta_rs_patch_sdk_$$.py"
    cat <<'PYEOF' > "$PATCH_PY"
import re, shutil, sys
path, xver = sys.argv[1], sys.argv[2]
shutil.copy2(path, path + ".bak")
txt = open(path, "r", encoding="utf-8").read()
txt = re.sub(r'("MaxVersion"\s*:\s*")[0-9.]+(")', r'\g<1>30.9.0\g<2>', txt)
xver3 = ".".join((xver.split(".") + ["0", "0"])[:3])
if xver3 not in txt and "AppleVersionToLLVMVersions" in txt:
    def _add(m):
        b = m.group(1).rstrip()
        if not b.endswith(","): b += ","
        return b + '\n\t\t"' + xver3 + '-19.1.5"' + m.group(2)
    txt = re.sub(r'("AppleVersionToLLVMVersions"\s*:\s*\[[^\]]*?)(\n\s*\])', _add, txt, count=1, flags=re.S)
open(path, "w", encoding="utf-8").write(txt)
PYEOF
    if [ -w "$APPLE_SDK_JSON" ]; then python3 "$PATCH_PY" "$APPLE_SDK_JSON" "$XCODE_VER"; else sudo python3 "$PATCH_PY" "$APPLE_SDK_JSON" "$XCODE_VER"; fi
    rm -f "$PATCH_PY"
  fi
fi

# 4. Skompiluj C++ modul
echo "[4/5] Kompilujem C++ modul hry (chodec, 4 autá, HUD)..."
BUILD_SH="$UE_DIR/Engine/Build/BatchFiles/Mac/Build.sh"
if [ -x "$BUILD_SH" ]; then
  "$BUILD_SH" GTA_RimavskaSobotaEditor Mac Development -Project="$UPROJECT" -WaitMutex -FromMsBuild
fi

# 5. Vytvor čistú macOS aplikáciu na Ploche (GTA Rimavska Sobota.app) s našou ikonou
echo "[5/5] Vytváram aplikáciu na Ploche: $DESKTOP_APP"
rm -rf "$DESKTOP_APP" "$HOME/Desktop/GTA Rimavska Sobota.command"
mkdir -p "$DESKTOP_APP/Contents/MacOS" "$DESKTOP_APP/Contents/Resources"
if [ -f "$SCRIPT_DIR/AppIcon.icns" ]; then
  cp "$SCRIPT_DIR/AppIcon.icns" "$DESKTOP_APP/Contents/Resources/AppIcon.icns"
fi
cat > "$DESKTOP_APP/Contents/Info.plist" <<'PLISTEOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDisplayName</key><string>GTA Rimavská Sobota</string>
  <key>CFBundleExecutable</key><string>run_game</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundleIdentifier</key><string>sk.cegledy.gta-rimavska-sobota</string>
  <key>CFBundleName</key><string>GTA Rimavská Sobota</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0.0</string>
  <key>NSHighResolutionCapable</key><true/>
</dict>
</plist>
PLISTEOF
cat > "$DESKTOP_APP/Contents/MacOS/run_game" <<RUNEOF
#!/bin/bash
open -a "$UE_DIR/Engine/Binaries/Mac/UnrealEditor.app" "$UPROJECT"
RUNEOF
chmod +x "$DESKTOP_APP/Contents/MacOS/run_game"
xattr -dr com.apple.quarantine "$DESKTOP_APP" 2>/dev/null || true
touch "$DESKTOP_APP" 2>/dev/null || true

echo ""
echo "======================================================================"
echo "   HOTOVO! Aplikácia je na Ploche: $DESKTOP_APP"
echo "   Otváram GTA: Rimavská Sobota — mesto sa teraz postaví SAMO!"
echo "======================================================================"
open -a "$UE_DIR/Engine/Binaries/Mac/UnrealEditor.app" "$UPROJECT"
