#!/usr/bin/env python3
"""
Builds a complete, offline-ready macOS self-installer bundle:
  dist-mac/GTA_RimavskaSobota_Mac_Installer.zip
containing:
  - GTA Rimavska Sobota Installer.app  (native macOS .app bundle with real .icns icon)
  - Instalovat_a_Spustit.command       (1-click Terminal launcher fallback)
  - CITAJ_MA_MAC.txt                   (3-step Slovak quickstart incl. Gatekeeper note)
  - payload/ue5/...                    (entire Rimavská Sobota UE5 project + 3D city + DEM + 4K orthophoto + C++ code)
"""

import io
import os
import shutil
import stat
import struct
import zipfile
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UE5_DIR = os.path.join(ROOT, "ue5")
ICON_PNG = os.path.join(ROOT, "public", "icons", "icon-512.png")
INSTALL_SH = os.path.join(UE5_DIR, "mac", "install_mac.sh")
OUT_DIR = os.path.join(ROOT, "dist-mac")
OUT_ZIP = os.path.join(OUT_DIR, "GTA_RimavskaSobota_Mac_Installer.zip")


def make_icns_bytes(png_path):
    """Creates a valid macOS .icns binary with 256x256 (ic08) and 512x512 (ic09) PNG chunks."""
    img = Image.open(png_path).convert("RGBA")
    chunks = bytearray()
    for tag, sz in ((b"ic08", 256), (b"ic09", 512)):
        resized = img.resize((sz, sz), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        resized.save(buf, format="PNG")
        data = buf.getvalue()
        chunks.extend(tag)
        chunks.extend(struct.pack(">I", len(data) + 8))
        chunks.extend(data)
    header = b"icns" + struct.pack(">I", len(chunks) + 8)
    return bytes(header + chunks)


INFO_PLIST = """<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>sk</string>
  <key>CFBundleDisplayName</key>
  <string>GTA Rimavská Sobota Inštalátor</string>
  <key>CFBundleExecutable</key>
  <string>launch</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundleIdentifier</key>
  <string>sk.cegledy.gta-rimavska-sobota.installer</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>GTA Rimavská Sobota Inštalátor</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>LSMinimumSystemVersion</key>
  <string>13.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
"""

APP_LAUNCHER = """#!/bin/bash
# Spustí interaktívny inštalátor v okne Terminal.app aby používateľ videl priebeh
RES_DIR="$(cd "$(dirname "$0")/../Resources" && pwd)"
SCRIPT="$RES_DIR/install_mac.sh"
chmod +x "$SCRIPT" 2>/dev/null || true
osascript -e 'on run argv' \
  -e 'tell application "Terminal"' \
  -e 'activate' \
  -e 'do script "bash " & quoted form of (item 1 of argv)' \
  -e 'end tell' \
  -e 'end run' \
  "$SCRIPT"
"""

COMMAND_LAUNCHER = """#!/bin/bash
DIR="$(cd "$(dirname "$0")" && pwd)"
exec bash "$DIR/GTA Rimavska Sobota Installer.app/Contents/Resources/install_mac.sh"
"""

README_TXT = """===================================================================
  GTA: RIMAVSKÁ SOBOTA (Unreal Engine 5 Edition) — macOS Inštalátor
===================================================================

AKO NAINŠTALOVAŤ NA MACU (30 SEKÚND):

1. Rozbaľ tento ZIP (dvojklik v Finderi).
2. Klikni PRAVÝM tlačidlom na "GTA Rimavska Sobota Installer.app"
   (alebo na "Instalovat_a_Spustit.command") -> zvoľ "Otvoriť" -> "Otvoriť".
   (Na macOS Sequoia 15+: ak macOS povie, že aplikácia je od neovereného vývojára,
    otvor Nastavenia systému -> Súkromie a bezpečnosť -> dole klikni "Otvoriť aj tak".)
3. Inštalátor sám:
   - skontroluje Xcode a Unreal Engine 5.5 (ak chýbajú, otvorí ich inštaláciu),
   - nainštaluje celú Rimavskú Sobotu do ~/Games/GTA_RimavskaSobota,
   - skompiluje C++ kód (chodec, 4 autá, kruhová minimapa, 0-240 km/h tachometer),
   - automaticky naimportuje 5 664 budov, 4K satelitné ortofoto a Lumen oblohu,
   - vytvorí 1-klik spúšťač na Ploche a rovno hru spustí (alebo zabalí .app)!

OVLÁDANIE V HRE:
  WASD  = chôdza / šoférovanie        E     = nastúpiť / vystúpiť z auta
  Shift = šprint                      Space = skok / ručná brzda (drift)
  Tab   = prepni auto (Škoda 120 / Tatra 603 / TAZ 1203 / Lada 1200)
  C     = kamera                      L     = svetlá       M = veľká mapa
"""

EXCLUDE_DIRS = {"Saved", "Intermediate", "DerivedDataCache", "Binaries", "__pycache__", "mac"}


def write_zip_file(zf, arcname, data, executable=False):
    info = zipfile.ZipInfo(arcname)
    info.compress_type = zipfile.ZIP_DEFLATED
    mode = 0o755 if executable else 0o644
    info.external_attr = (stat.S_IFREG | mode) << 16
    zf.writestr(info, data)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    icns_bytes = make_icns_bytes(ICON_PNG)
    install_sh_bytes = open(INSTALL_SH, "rb").read()

    root_folder = "GTA_RimavskaSobota_Mac_Installer"
    app_prefix = f"{root_folder}/GTA Rimavska Sobota Installer.app/Contents"

    with zipfile.ZipFile(OUT_ZIP, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        # Native macOS .app bundle structure
        write_zip_file(zf, f"{app_prefix}/Info.plist", INFO_PLIST.encode("utf-8"))
        write_zip_file(zf, f"{app_prefix}/MacOS/launch", APP_LAUNCHER.encode("utf-8"), executable=True)
        write_zip_file(zf, f"{app_prefix}/Resources/AppIcon.icns", icns_bytes)
        write_zip_file(zf, f"{app_prefix}/Resources/install_mac.sh", install_sh_bytes, executable=True)

        # Convenient top-level 1-click .command launcher & quick readme
        write_zip_file(zf, f"{root_folder}/Instalovat_a_Spustit.command", COMMAND_LAUNCHER.encode("utf-8"), executable=True)
        write_zip_file(zf, f"{root_folder}/CITAJ_MA_MAC.txt", README_TXT.encode("utf-8"))

        # Embed complete offline ue5/ payload inside .app/Contents/Resources/payload/ue5/
        file_count = 0
        for dirpath, dirnames, filenames in os.walk(UE5_DIR):
            dirnames[:] = [d for d in dirnames if d not in EXCLUDE_DIRS]
            for fn in filenames:
                if fn.endswith((".pyc", ".DS_Store", ".blend1")):
                    continue
                full = os.path.join(dirpath, fn)
                rel = os.path.relpath(full, UE5_DIR)
                arc = f"{app_prefix}/Resources/payload/ue5/{rel}"
                is_exec = fn.endswith(".sh")
                with open(full, "rb") as f:
                    write_zip_file(zf, arc, f.read(), executable=is_exec)
                file_count += 1

    mb = os.path.getsize(OUT_ZIP) / (1024 * 1024)
    print(f"[MAC-PKG] Built {OUT_ZIP} ({mb:.2f} MB, {file_count} payload files + native .app bundle)")


if __name__ == "__main__":
    main()
