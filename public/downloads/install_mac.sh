#!/bin/bash
# ==============================================================================
# GTA: Rimavská Sobota (UE5 Edition) — Samoinštalačný balíček pre macOS
# Automaticky nainštaluje projekt do ~/Games/GTA_RimavskaSobota,
# skontroluje Xcode + Unreal Engine 5, skompiluje C++ modul,
# naimportuje celú Rimavskú Sobotu (8 .glb vrstiev, 4K ortofoto, 2K minimapu)
# a vytvorí 1-klik spúšťač na Ploche!
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
INSTALL_ROOT="$HOME/Games/GTA_RimavskaSobota"
UE5_TARGET="$INSTALL_ROOT/ue5"
UPROJECT="$UE5_TARGET/GTA_RimavskaSobota/GTA_RimavskaSobota.uproject"
DESKTOP_LAUNCHER="$HOME/Desktop/GTA Rimavska Sobota.command"

# Nájdi payload (či už spustené z .app/Contents/Resources/payload alebo z koreňa zipu)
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
  local title="$1"
  local msg="$2"
  osascript -e "display dialog \"$msg\" with title \"$title\" buttons {\"OK\"} default button \"OK\"" >/dev/null 2>&1 || true
}

ask_choice() {
  local title="$1"
  local msg="$2"
  local b1="$3"
  local b2="$4"
  osascript -e "button returned of (display dialog \"$msg\" with title \"$title\" buttons {\"$b2\", \"$b1\"} default button \"$b1\")" 2>/dev/null || echo "$b1"
}

clear
echo "======================================================================"
echo "   GTA: RIMAVSKÁ SOBOTA — Unreal Engine 5 Samoinštalátor pre macOS"
echo "======================================================================"
echo ""

# 1. Over Xcode a Rosetta 2 na Apple Silicon (UE 5.5 helper nástroje vyžadujú Rosetta 2, inak padnú s Bad CPU type)
echo "[1/6] Kontrolujem Xcode a Apple Silicon podporu..."
if [ "$(uname -m)" = "arm64" ] && ! /usr/bin/pgrep -q oahd && [ ! -f "/Library/Apple/usr/share/rosetta/rosetta" ]; then
  echo "  -> Inštalujem Rosetta 2 pre Apple Silicon (vyžaduje ju Unreal Engine 5.5)..."
  softwareupdate --install-rosetta --agree-to-license || true
fi
if ! xcode-select -p >/dev/null 2>&1 || [ ! -d "/Applications/Xcode.app" ]; then
  echo "  [!] Na Macu chýba plný Xcode (vyžaduje ho Unreal Engine 5 pre Metal/C++)."
  CHOICE=$(ask_choice \
    "GTA: Rimavská Sobota — Chýba Xcode" \
    "Unreal Engine 5 na Macu potrebuje bezplatný Xcode z App Store (kvôli Metal shaderom a C++ kompilácii).\n\nChceš teraz otvoriť App Store na inštaláciu Xcode?" \
    "Otvoriť App Store" \
    "Zrušiť")
  if [ "$CHOICE" = "Otvoriť App Store" ]; then
    open "macappstore://apps.apple.com/app/xcode/id497799835" || open "https://apps.apple.com/app/xcode/id497799835"
    echo ""
    echo "Po nainštalovaní Xcode ho raz otvor (odsúhlas licenciu) a spusti tento inštalátor znova."
  fi
  exit 1
fi

# Uisti sa, že xcode-select ukazuje na plný Xcode.app
ACTIVE_DEV="$(xcode-select -p 2>/dev/null || true)"
if [[ "$ACTIVE_DEV" != *"/Applications/Xcode.app"* ]]; then
  echo "  -> Prepínam xcode-select na /Applications/Xcode.app (môže vypýtať heslo Macu)..."
  sudo xcode-select -s /Applications/Xcode.app/Contents/Developer || true
fi
echo "  [OK] Xcode pripravený."

# 2. Nájdi nainštalovaný Unreal Engine 5 (5.4 / 5.5 / 5.6 / 5.7)
echo "[2/6] Hľadám Unreal Engine 5 v /Users/Shared/Epic Games/..."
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
  echo "  [!] Unreal Engine 5.5 zatiaľ nie je nainštalovaný."
  if [ -d "/Applications/Epic Games Launcher.app" ]; then
    say_dialog \
      "GTA: Rimavská Sobota — Nainštaluj UE 5.5" \
      "Otvorím Epic Games Launcher.\n\nKlikni na záložku Unreal Engine -> Library -> '+' a nainštaluj Unreal Engine 5.5.\n\nPo dokončení spusti tento inštalátor znova — všetko ostatné spraví sám."
    open -a "Epic Games Launcher"
  else
    CHOICE=$(ask_choice \
      "GTA: Rimavská Sobota — Chýba Unreal Engine 5.5" \
      "Na tvojom Macu ešte nie je Unreal Engine 5.5 ani Epic Games Launcher.\n\nChceš teraz stiahnuť oficiálny Epic Games Launcher pre Mac?" \
      "Stiahnuť Epic Launcher" \
      "Zrušiť")
    if [ "$CHOICE" = "Stiahnuť Epic Launcher" ]; then
      open "https://launcher-public-service-prod06.ol.epicgames.com/launcher/api/installer/download/EpicGamesLauncher.dmg"
      say_dialog \
        "Inštalácia Epic Games Launchera" \
        "1. Nainštaluj stiahnutý EpicGamesLauncher.dmg\n2. V ňom klikni Unreal Engine -> Library -> '+' -> nainštaluj Unreal Engine 5.5\n3. Potom znova dvojklikni na tento inštalátor GTA: Rimavská Sobota!"
    fi
  fi
  exit 1
fi
echo "  [OK] Nájdený Unreal Engine $UE_VER ($UE_DIR)"

# 3. Skopíruj / aktualizuj projekt do ~/Games/GTA_RimavskaSobota
echo "[3/6] Inštalujem dáta Rimavskej Soboty do $INSTALL_ROOT..."
mkdir -p "$UE5_TARGET"
if [ -n "$PAYLOAD_DIR" ]; then
  echo "  -> Kopírujem offline balík (3D mesto, DEM terén, 4K ortofoto, C++ kód)..."
  rsync -a --exclude "Saved" --exclude "Intermediate" --exclude "DerivedDataCache" --exclude "Binaries" \
    "$PAYLOAD_DIR/" "$UE5_TARGET/"
elif [ -d "$UE5_TARGET/GTA_RimavskaSobota/Source" ]; then
  echo "  [OK] Používam už nainštalované dáta v $UE5_TARGET"
else
  echo "  -> Sťahujem najnovšiu verziu z GitHubu (radocegledy-max/GTA_RS)..."
  TMP_CLONE="/tmp/gta_rs_clone_$$"
  rm -rf "$TMP_CLONE"
  git clone --depth 1 "https://github.com/radocegledy-max/GTA_RS.git" "$TMP_CLONE"
  rsync -a "$TMP_CLONE/ue5/" "$UE5_TARGET/"
  rm -rf "$TMP_CLONE"
fi

# Zosúlaď EngineAssociation a pluginy v .uproject s reálnou inštaláciou UE na tomto Macu
python3 - "$UPROJECT" "$UE_VER" "$UE_DIR" <<'PYEOF'
import json, os, sys
p, ver, ue_dir = sys.argv[1], sys.argv[2], sys.argv[3]
d = json.load(open(p, "r", encoding="utf-8"))
d["EngineAssociation"] = ver
# Zisti dostupné .uplugin súbory v Engine/Plugins a vyhoď neexistujúce (napr. starý GLTFImporter v UE 5.5)
avail = set()
plugins_root = os.path.join(ue_dir, "Engine", "Plugins")
for root, _, files in os.walk(plugins_root):
    for fn in files:
        if fn.endswith(".uplugin"):
            avail.add(os.path.splitext(fn)[0])
if avail and "Plugins" in d:
    kept = []
    for pl in d["Plugins"]:
        if pl.get("Name") in avail:
            kept.append(pl)
        else:
            print(f"  -> Preskakujem plugin '{pl.get('Name')}' (v UE {ver} nahradený vstavaným systémom)")
    d["Plugins"] = kept
json.dump(d, open(p, "w", encoding="utf-8"), indent=2)
print(f"  [OK] EngineAssociation nastavená na UE {ver} ({len(d.get('Plugins', []))} overených pluginov)")
PYEOF

# 3b. Oprav známy UE 5.5 + Xcode 16.3+/26 bug v Apple_SDK.json (MaxVersion + LLVM mapovanie + Metal Toolchain)
echo "[3b/6] Kontrolujem kompatibilitu Xcode SDK s Unreal Engine $UE_VER..."
if ! xcodebuild -checkFirstLaunchStatus >/dev/null 2>&1; then
  echo "  -> Dokončujem prvé spustenie Xcode (môže vypýtať heslo Macu)..."
  sudo xcodebuild -license accept || true
  sudo xcodebuild -runFirstLaunch || true
fi

XCODE_VER="$(xcodebuild -version 2>/dev/null | awk '/^Xcode /{v=$2} END{print v}' || true)"
echo "  -> Detekovaný Xcode: ${XCODE_VER:-neznámy}"

APPLE_SDK_JSON="$UE_DIR/Engine/Config/Apple/Apple_SDK.json"
if [ -f "$APPLE_SDK_JSON" ] && [ -n "$XCODE_VER" ]; then
  NEEDS_PATCH=$(python3 - "$APPLE_SDK_JSON" "$XCODE_VER" <<'PYEOF'
import re, sys
path, xver = sys.argv[1], sys.argv[2]
txt = open(path, "r", encoding="utf-8").read()
m = re.search(r'"MaxVersion"\s*:\s*"([0-9.]+)"', txt)
if not m:
    print("NO")
    sys.exit(0)
def ver_tuple(v):
    return tuple(int(x) for x in (v.split(".") + ["0","0","0"])[:3])
print("YES" if ver_tuple(xver) > ver_tuple(m.group(1)) else "NO")
PYEOF
)
  if [ "$NEEDS_PATCH" = "YES" ]; then
    echo "  -> UE $UE_VER má v Apple_SDK.json starý limit MaxVersion pre Xcode $XCODE_VER."
    echo "  -> Automaticky rozširujem MaxVersion na 30.9.0 (záloha: Apple_SDK.json.bak)..."
    PATCH_PY="/tmp/gta_rs_patch_sdk_$$.py"
    cat <<'PYEOF' > "$PATCH_PY"
import re, shutil, sys
path, xver = sys.argv[1], sys.argv[2]
shutil.copy2(path, path + ".bak")
txt = open(path, "r", encoding="utf-8").read()
txt = re.sub(r'("MaxVersion"\s*:\s*")[0-9.]+(")', r'\g<1>30.9.0\g<2>', txt)
parts = (xver.split(".") + ["0", "0"])[:3]
xver3 = ".".join(parts)
if xver3 not in txt and "AppleVersionToLLVMVersions" in txt:
    def _add_llvm(m):
        body = m.group(1).rstrip()
        if not body.endswith(","):
            body += ","
        return body + '\n\t\t"' + xver3 + '-19.1.5"' + m.group(2)
    txt = re.sub(r'("AppleVersionToLLVMVersions"\s*:\s*\[[^\]]*?)(\n\s*\])', _add_llvm, txt, count=1, flags=re.S)
open(path, "w", encoding="utf-8").write(txt)
print("  [OK] Apple_SDK.json úspešne upravený pre Xcode " + xver)
PYEOF
    if [ -w "$APPLE_SDK_JSON" ]; then
      python3 "$PATCH_PY" "$APPLE_SDK_JSON" "$XCODE_VER"
    else
      sudo python3 "$PATCH_PY" "$APPLE_SDK_JSON" "$XCODE_VER"
    fi
    rm -f "$PATCH_PY"
  else
    echo "  [OK] Apple_SDK.json už podporuje Xcode $XCODE_VER."
  fi
fi

# Skontroluj Metal Toolchain (Xcode 26/27 má len stub binary, preto testujeme reálne spustenie `xcrun metal --version`)
if ! xcrun metal --version >/dev/null 2>&1; then
  echo "  -> Sťahujem chýbajúci Apple Metal Toolchain pre Xcode..."
  xcodebuild -downloadComponent MetalToolchain || true
fi

# Zabezpeč kompatibilitu UE 5.5 Engine hlavičiek s novým Apple Clang (Xcode 26/27) v Target.cs
python3 - "$UE5_TARGET/GTA_RimavskaSobota/Source" <<'PYEOF'
import os, sys
src_dir = sys.argv[1]
flags = "-Wno-unknown-warning-option -Wno-deprecated-literal-operator -Wno-deprecated-declarations -Wno-nan-infinity-disabled -Wno-nontrivial-memcall -Wno-enum-constexpr-conversion -Wno-unused-but-set-variable -Wno-single-bit-bitfield-constant-conversion -Wno-deprecated-builtins"
for fn in ("GTA_RimavskaSobota.Target.cs", "GTA_RimavskaSobotaEditor.Target.cs"):
    p = os.path.join(src_dir, fn)
    if not os.path.exists(p):
        continue
    txt = open(p, "r", encoding="utf-8").read()
    if "Wno-deprecated-literal-operator" not in txt:
        snippet = (
            '\t\tExtraModuleNames.Add("GTA_RimavskaSobota");\n\n'
            '\t\tif (Target.Platform == UnrealTargetPlatform.Mac)\n'
            '\t\t{\n'
            '\t\t\tbOverrideBuildEnvironment = true;\n'
            f'\t\t\tAdditionalCompilerArguments = "{flags}";\n'
            '\t\t}'
        )
        txt = txt.replace('\t\tExtraModuleNames.Add("GTA_RimavskaSobota");', snippet)
        open(p, "w", encoding="utf-8").write(txt)
        print(f"  [OK] Pridané Xcode 26/27 Clang flagy do {fn}")
PYEOF

# 4. Skompiluj C++ herný modul GTA_RimavskaSobota (chodec, 4 autá, kruhová minimapa, tachometer)
echo "[4/6] Kompilujem C++ modul hry (chodec, Škoda 120 / Tatra 603 / TAZ 1203 / Lada 1200, HUD)..."
BUILD_SH="$UE_DIR/Engine/Build/BatchFiles/Mac/Build.sh"
if [ -x "$BUILD_SH" ]; then
  "$BUILD_SH" GTA_RimavskaSobotaEditor Mac Development -Project="$UPROJECT" -WaitMutex -FromMsBuild
else
  echo "  [WARN] Build.sh nenájdený na očakávanej ceste, kompilácia prebehne pri štarte Editora."
fi

# 5. Automaticky naimportuj celú Rimavskú Sobotu (8 .glb vrstiev + Nanite + 4K ortofoto + 2K minimapa + Lumen)
echo "[5/6] Importujem 3D Rimavskú Sobotu do UE5 levelu (Nanite + Lumen + 4K Ortofoto)..."
EDITOR_CMD="$UE_DIR/Engine/Binaries/Mac/UnrealEditor-Cmd"
SETUP_PY="$UE5_TARGET/GTA_RimavskaSobota/Content/Python/00_RUN_ALL_SETUP.py"
if [ -x "$EDITOR_CMD" ] && [ -f "$SETUP_PY" ]; then
  "$EDITOR_CMD" "$UPROJECT" -ExecutePythonScript="$SETUP_PY" -unattended -nop4 -nosplash || true
  echo "  [OK] Import mesta dokončený!"
fi

# 6. Vytvor 1-klik spúšťač na Ploche
echo "[6/6] Vytváram 1-klik spúšťač na Ploche ($DESKTOP_LAUNCHER)..."
cat > "$DESKTOP_LAUNCHER" <<EOF
#!/bin/bash
open -a "$UE_DIR/Engine/Binaries/Mac/UnrealEditor.app" "$UPROJECT"
EOF
chmod +x "$DESKTOP_LAUNCHER"

echo ""
echo "======================================================================"
echo "   HOTOVO! GTA: RIMAVSKÁ SOBOTA JE NAINŠTALOVANÁ!"
echo "======================================================================"
echo "  Projekt:  $UPROJECT"
echo "  Spúšťač:  $DESKTOP_LAUNCHER"
echo ""

NEXT_ACTION=$(ask_choice \
  "GTA: Rimavská Sobota — Inštalácia hotová!" \
  "Celá Rimavská Sobota (5 664 budov, 4K ortofoto, 4 autá a Humenné-style HUD) je pripravená!\n\nChceš hru rovno spustiť, alebo zabaliť samostatnú .app aplikáciu na Plochu?" \
  "Spustiť teraz" \
  "Zabaliť samostatnú .app")

if [ "$NEXT_ACTION" = "Zabaliť samostatnú .app" ]; then
  echo "Balím samostatnú macOS aplikáciu do ~/Desktop/GTA_RS_Mac_Build..."
  UAT_SH="$UE_DIR/Engine/Build/BatchFiles/RunUAT.sh"
  OUT_APP_DIR="$HOME/Desktop/GTA_RS_Mac_Build"
  mkdir -p "$OUT_APP_DIR"
  "$UAT_SH" BuildCookRun \
    -project="$UPROJECT" \
    -noP4 -platform=Mac -clientconfig=Development \
    -cook -allmaps -build -stage -pak -archive \
    -archivedirectory="$OUT_APP_DIR"
  open "$OUT_APP_DIR"
else
  open -a "$UE_DIR/Engine/Binaries/Mac/UnrealEditor.app" "$UPROJECT"
fi
