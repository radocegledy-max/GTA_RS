#!/usr/bin/env python3
"""
Downloads open-licensed (CC-BY-SA / Public Domain) photographs of real Rimavská Sobota
buildings from Wikimedia Commons as 3D modeling & facade texturing references for Blender/UE5,
and writes full license attributions to ue5/ReferencePhotos/ATTRIBUTIONS.md.
"""

import io
import json
import os
import re
import urllib.parse
import urllib.request
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT_DIR = os.path.join(ROOT, "ue5", "ReferencePhotos")
os.makedirs(OUT_DIR, exist_ok=True)
UA = "GTA-RimavskaSobota-UE5-ReferenceFetcher/1.0 (https://github.com/radocegledy-max/GTA_RS)"

CATEGORIES = [
    "Category:Hlavné námestie (Rimavská Sobota)",
    "Category:Buildings in Rimavská Sobota",
    "Category:Churches in Rimavská Sobota",
    "Category:Gemer-Malohont Museum, Rimavská Sobota",
]


def api_get(params):
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.loads(r.read().decode("utf-8"))


def clean_html(s):
    return re.sub(r"<[^>]+>", "", s or "").strip()


def slugify(title):
    s = title.replace("File:", "").rsplit(".", 1)[0]
    s = re.sub(r"[^A-Za-z0-9_\-]+", "_", s)
    return s.strip("_")[:64] + ".jpg"


def main():
    seen = set()
    file_titles = []
    for cat in CATEGORIES:
        try:
            data = api_get({
                "action": "query",
                "list": "categorymembers",
                "cmtitle": cat,
                "cmtype": "file",
                "cmlimit": "12",
                "format": "json",
            })
            for m in data.get("query", {}).get("categorymembers", []):
                t = m["title"]
                if t.lower().endswith((".jpg", ".jpeg", ".png")) and t not in seen:
                    seen.add(t)
                    file_titles.append(t)
        except Exception as e:
            print(f"[WARN] Category {cat}: {e}")

    file_titles = file_titles[:18]
    print(f"[WIKI] Found {len(file_titles)} Rimavská Sobota reference photos")

    attributions = [
        "# Rimavská Sobota — Real Building Reference Photos (Wikimedia Commons)\n",
        "All photos below are open-licensed from Wikimedia Commons for 3D architectural modeling & facade texturing in Blender / Unreal Engine 5.\n",
        "| Súbor | Originálny názov | Autor | Licencia | Zdroj |",
        "|---|---|---|---|---|",
    ]

    saved = 0
    for title in file_titles:
        try:
            info = api_get({
                "action": "query",
                "titles": title,
                "prop": "imageinfo",
                "iiprop": "url|extmetadata",
                "iiurlwidth": "1400",
                "format": "json",
            })
            pages = info.get("query", {}).get("pages", {})
            page = next(iter(pages.values()))
            ii = page.get("imageinfo", [{}])[0]
            img_url = ii.get("thumburl") or ii.get("url")
            desc_url = ii.get("descriptionurl", "")
            meta = ii.get("extmetadata", {})
            author = clean_html(meta.get("Artist", {}).get("value", "Wikimedia Commons contributor"))
            lic = clean_html(meta.get("LicenseShortName", {}).get("value", "CC BY-SA"))
            if not img_url:
                continue

            req = urllib.request.Request(img_url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=20) as r:
                img = Image.open(io.BytesIO(r.read())).convert("RGB")

            if max(img.size) > 1400:
                img.thumbnail((1400, 1400), Image.Resampling.LANCZOS)

            fname = slugify(title)
            out_path = os.path.join(OUT_DIR, fname)
            img.save(out_path, quality=84, optimize=True)
            saved += 1
            print(f"  [OK] {fname} ({img.size[0]}x{img.size[1]}, {os.path.getsize(out_path)//1024} KB)")
            attributions.append(f"| `{fname}` | {title.replace('File:', '')} | {author} | {lic} | [Wikimedia]({desc_url}) |")
        except Exception as e:
            print(f"  [SKIP] {title}: {e}")

    with open(os.path.join(OUT_DIR, "ATTRIBUTIONS.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(attributions) + "\n")
    print(f"[DONE] Saved {saved} real Rimavská Sobota reference photos to {OUT_DIR}")


if __name__ == "__main__":
    main()
