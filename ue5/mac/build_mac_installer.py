#!/usr/bin/env python3
"""
Builds a single-icon, 1-click macOS self-installer zip:
  dist-mac/GTA_RimavskaSobota_Mac_1Klik.zip
Inside the zip is ONE clean macOS app bundle:
  GTA Rimavska Sobota.app
Double-clicking it automatically installs, compiles, creates a Desktop .app icon,
and launches Unreal Engine 5 where init_unreal.py builds the entire photorealistic
Rimavská Sobota world automatically with ZERO manual commands or menu clicks!
"""

import io
import os
import stat
import struct
import zipfile
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UE5_DIR = os.path.join(ROOT, "ue5")
ICON_PNG = os.path.join(ROOT, "public", "icons", "icon-512.png")
INSTALL_SH = os.path.join(UE5_DIR, "mac", "install_mac.sh")
OUT_DIR = os.path.join(ROOT, "dist-mac")
OUT_ZIP = os.path.join(OUT_DIR, "GTA_RimavskaSobota_Mac_1Klik.zip")


def make_icns_bytes(png_path):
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
  <string>GTA Rimavská Sobota</string>
  <key>CFBundleExecutable</key>
  <string>launch</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundleIdentifier</key>
  <string>sk.cegledy.gta-rimavska-sobota.installer</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>GTA Rimavská Sobota</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.1.0</string>
  <key>CFBundleVersion</key>
  <string>2</string>
  <key>LSMinimumSystemVersion</key>
  <string>13.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
"""

APP_LAUNCHER = """#!/bin/bash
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

    app_prefix = "GTA Rimavska Sobota.app/Contents"

    with zipfile.ZipFile(OUT_ZIP, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        write_zip_file(zf, f"{app_prefix}/Info.plist", INFO_PLIST.encode("utf-8"))
        write_zip_file(zf, f"{app_prefix}/MacOS/launch", APP_LAUNCHER.encode("utf-8"), executable=True)
        write_zip_file(zf, f"{app_prefix}/Resources/AppIcon.icns", icns_bytes)
        write_zip_file(zf, f"{app_prefix}/Resources/install_mac.sh", install_sh_bytes, executable=True)

        file_count = 0
        for dirpath, dirnames, filenames in os.walk(UE5_DIR):
            dirnames[:] = [d for d in dirnames if d not in EXCLUDE_DIRS]
            for fn in filenames:
                if fn.endswith((".pyc", ".DS_Store", ".blend1")):
                    continue
                full = os.path.join(dirpath, fn)
                rel = os.path.relpath(full, UE5_DIR)
                arc = f"{app_prefix}/Resources/payload/ue5/{rel}"
                with open(full, "rb") as f:
                    write_zip_file(zf, arc, f.read(), executable=fn.endswith(".sh"))
                file_count += 1

    mb = os.path.getsize(OUT_ZIP) / (1024 * 1024)
    print(f"[MAC-1KLIK] Built {OUT_ZIP} ({mb:.2f} MB, 1 single app bundle, {file_count} embedded files)")


if __name__ == "__main__":
    main()
