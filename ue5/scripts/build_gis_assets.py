#!/usr/bin/env python3
"""
GTA: Rimavská Sobota — UE5 Edition
Generates real GIS terrain assets aligned 1:1 to the OSM city origin:
  1. 16-bit grayscale heightmap (1009x1009 PNG + .r16) from AWS Mapzen Terrarium DEM
  2. 4096x4096 ESRI World Imagery satellite orthophoto (aligned to exact 4032m x 4032m bounds)
  3. 2048x2048 Humenné-style OSM minimap texture
  4. terrain_metadata.json with exact UE5 Landscape scale values
"""

import io
import json
import math
import os
import struct
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OSM_PATH = os.path.join(ROOT, "public", "data", "rimavska-sobota-osm.json")
OUT_DIR = os.path.join(ROOT, "ue5", "GIS_Data")
os.makedirs(OUT_DIR, exist_ok=True)

# Exact UE5 recommended Landscape size: 1009x1009 vertices @ 400 cm (4.0 m) = 4032 m x 4032 m
GRID_RES = 1009
STEP_M = 4.0
MAP_SPAN_M = (GRID_RES - 1) * STEP_M  # 4032.0 m (-2016 .. +2016 m)
HALF_SPAN_M = MAP_SPAN_M / 2.0

UA = "GTA-RimavskaSobota-UE5-Builder/1.0"


def local_xz_to_latlon(x_m, z_m, origin_lat, origin_lon):
    # Matches public/data/rimavska-sobota-osm.json projection:
    # +x = East, +z = South (so lat = origin_lat - z / 111320)
    cos_lat = math.cos(math.radians(origin_lat))
    lat = origin_lat - (z_m / 111320.0)
    lon = origin_lon + (x_m / (111320.0 * cos_lat))
    return lat, lon


def latlon_to_tile_frac(lat, lon, zoom):
    n = 2 ** zoom
    x = (lon + 180.0) / 360.0 * n
    lat_rad = math.radians(lat)
    y = (1.0 - math.log(math.tan(lat_rad) + 1.0 / math.cos(lat_rad)) / math.pi) / 2.0 * n
    return x, y


def fetch_tile(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=20) as resp:
        return Image.open(io.BytesIO(resp.read())).convert("RGB")


def build_terrarium_heightmap(origin_lat, origin_lon, osm_data):
    zoom = 13
    lat_n, lon_w = local_xz_to_latlon(-HALF_SPAN_M, -HALF_SPAN_M, origin_lat, origin_lon)
    lat_s, lon_e = local_xz_to_latlon(HALF_SPAN_M, HALF_SPAN_M, origin_lat, origin_lon)

    fx0, fy0 = latlon_to_tile_frac(lat_n, lon_w, zoom)
    fx1, fy1 = latlon_to_tile_frac(lat_s, lon_e, zoom)

    tx_min, tx_max = int(math.floor(fx0)), int(math.floor(fx1))
    ty_min, ty_max = int(math.floor(fy0)), int(math.floor(fy1))

    tiles_to_fetch = [(tx, ty) for ty in range(ty_min, ty_max + 1) for tx in range(tx_min, tx_max + 1)]
    print(f"[DEM] Fetching {len(tiles_to_fetch)} Terrarium tiles at z={zoom} (x={tx_min}..{tx_max}, y={ty_min}..{ty_max})...")

    def _dl(coord):
        tx, ty = coord
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{tx}/{ty}.png"
        return coord, fetch_tile(url)

    tile_map = {}
    with ThreadPoolExecutor(max_workers=8) as ex:
        for coord, img in ex.map(_dl, tiles_to_fetch):
            tile_map[coord] = img

    mosaic_w = (tx_max - tx_min + 1) * 256
    mosaic_h = (ty_max - ty_min + 1) * 256
    mosaic = Image.new("RGB", (mosaic_w, mosaic_h))
    for (tx, ty), img in tile_map.items():
        mosaic.paste(img, ((tx - tx_min) * 256, (ty - ty_min) * 256))

    # Sample bilinearly for every vertex in GRID_RES x GRID_RES
    px = mosaic.load()
    elevs = [[0.0] * GRID_RES for _ in range(GRID_RES)]
    min_e = 1e9
    max_e = -1e9

    for row in range(GRID_RES):
        z_m = -HALF_SPAN_M + row * STEP_M  # row 0 = North (-2016), row max = South (+2016)
        lat = origin_lat - (z_m / 111320.0)
        lat_rad = math.radians(lat)
        n = 2 ** zoom
        ty_f = (1.0 - math.log(math.tan(lat_rad) + 1.0 / math.cos(lat_rad)) / math.pi) / 2.0 * n
        py_f = (ty_f - ty_min) * 256.0
        py0 = max(0, min(mosaic_h - 2, int(math.floor(py_f))))
        wy = max(0.0, min(1.0, py_f - py0))

        cos_lat = math.cos(math.radians(origin_lat))
        for col in range(GRID_RES):
            x_m = -HALF_SPAN_M + col * STEP_M  # col 0 = West (-2016), col max = East (+2016)
            lon = origin_lon + (x_m / (111320.0 * cos_lat))
            tx_f = (lon + 180.0) / 360.0 * n
            px_f = (tx_f - tx_min) * 256.0
            px0 = max(0, min(mosaic_w - 2, int(math.floor(px_f))))
            wx = max(0.0, min(1.0, px_f - px0))

            def decode(r, g, b):
                return (r * 256.0 + g + b / 256.0) - 32768.0

            e00 = decode(*px[px0, py0])
            e10 = decode(*px[px0 + 1, py0])
            e01 = decode(*px[px0, py0 + 1])
            e11 = decode(*px[px0 + 1, py0 + 1])
            e = (e00 * (1 - wx) + e10 * wx) * (1 - wy) + (e01 * (1 - wx) + e11 * wx) * wy
            elevs[row][col] = e
            if e < min_e:
                min_e = e
            if e > max_e:
                max_e = e

    # Light 3x3 Gaussian smoothing pass to eliminate DEM stair-stepping on roads
    smoothed = [[0.0] * GRID_RES for _ in range(GRID_RES)]
    for r in range(GRID_RES):
        r0 = max(0, r - 1)
        r2 = min(GRID_RES - 1, r + 1)
        for c in range(GRID_RES):
            c0 = max(0, c - 1)
            c2 = min(GRID_RES - 1, c + 1)
            val = (
                elevs[r0][c0] + 2 * elevs[r0][c] + elevs[r0][c2]
                + 2 * elevs[r][c0] + 4 * elevs[r][c] + 2 * elevs[r][c2]
                + elevs[r2][c0] + 2 * elevs[r2][c] + elevs[r2][c2]
            ) / 16.0
            smoothed[r][c] = val

    # Recompute exact min/max + center elevation
    min_e = min(min(row) for row in smoothed)
    max_e = max(max(row) for row in smoothed)
    center_e = smoothed[GRID_RES // 2][GRID_RES // 2]

    # UE5 Landscape uses 16-bit unsigned values (0..65535), mapped linearly across [-256, +256] * ScaleZ cm
    # Total Z height in UE5 = 512.0 * (ScaleZ / 100.0) meters => ScaleZ = span_m * 100.0 / 512.0
    elev_span = max(1.0, max_e - min_e)
    ue5_scale_z = (elev_span * 100.0) / 512.0

    # Write 16-bit PNG (mode 'I;16') and raw .r16
    img16 = Image.new("I;16", (GRID_RES, GRID_RES))
    r16_bytes = bytearray(GRID_RES * GRID_RES * 2)
    pix16 = img16.load()
    idx = 0
    for r in range(GRID_RES):
        for c in range(GRID_RES):
            norm = (smoothed[r][c] - min_e) / elev_span
            u16 = max(0, min(65535, int(round(norm * 65535.0))))
            pix16[c, r] = u16
            struct.pack_into("<H", r16_bytes, idx, u16)
            idx += 2

    png_path = os.path.join(OUT_DIR, "RS_Terrain_Heightmap_1009x1009_16bit.png")
    r16_path = os.path.join(OUT_DIR, "RS_Terrain_Heightmap_1009x1009.r16")
    img16.save(png_path)
    with open(r16_path, "wb") as f:
        f.write(r16_bytes)

    # Also save an 8-bit hillshade preview for QA inspection
    hs = Image.new("RGB", (GRID_RES, GRID_RES))
    hpx = hs.load()
    for r in range(1, GRID_RES - 1):
        for c in range(1, GRID_RES - 1):
            dzdx = (smoothed[r][c + 1] - smoothed[r][c - 1]) / (2.0 * STEP_M)
            dzdy = (smoothed[r + 1][c] - smoothed[r - 1][c]) / (2.0 * STEP_M)
            nx, ny, nz = -dzdx * 2.5, -dzdy * 2.5, 1.0
            ln = math.sqrt(nx * nx + ny * ny + nz * nz)
            shade = max(0.2, min(1.0, (nx * 0.5 + ny * -0.5 + nz * 0.7) / ln))
            t = (smoothed[r][c] - min_e) / elev_span
            # Hypsometric green valley -> ochre hills
            cr = int((65 + 150 * t) * shade)
            cg = int((135 + 75 * t) * shade)
            cb = int((75 + 45 * (1 - t)) * shade)
            hpx[c, r] = (max(0, min(255, cr)), max(0, min(255, cg)), max(0, min(255, cb)))
    hs.save(os.path.join(OUT_DIR, "RS_Terrain_Hillshade_Preview.png"))

    # Save compact float elevation grid (253x253) for fast 3D mesh terrain conformance
    sub_res = 253
    sub_step = (GRID_RES - 1) // (sub_res - 1)  # 4
    sub_grid = [[round(smoothed[r * sub_step][c * sub_step] - center_e, 2) for c in range(sub_res)] for r in range(sub_res)]

    meta = {
        "origin": {"lat": origin_lat, "lon": origin_lon, "center_elevation_m": round(center_e, 2)},
        "bounds_m": {"min_x": -HALF_SPAN_M, "max_x": HALF_SPAN_M, "min_z": -HALF_SPAN_M, "max_z": HALF_SPAN_M, "span_m": MAP_SPAN_M},
        "bounds_gps": {"north": round(lat_n, 6), "south": round(lat_s, 6), "west": round(lon_w, 6), "east": round(lon_e, 6)},
        "heightmap": {
            "resolution": GRID_RES,
            "step_m": STEP_M,
            "min_elevation_m": round(min_e, 2),
            "max_elevation_m": round(max_e, 2),
            "elevation_span_m": round(elev_span, 2),
            "png_16bit": "RS_Terrain_Heightmap_1009x1009_16bit.png",
            "raw_r16": "RS_Terrain_Heightmap_1009x1009.r16",
            "ue5_landscape_location_cm": [0.0, 0.0, round(((min_e + max_e) / 2.0 - center_e) * 100.0, 2)],
            "ue5_landscape_scale_cm": [STEP_M * 100.0, STEP_M * 100.0, round(ue5_scale_z, 4)],
            "ue5_section_size": "63x63 Quads",
            "ue5_sections_per_component": "2x2 Sections",
            "ue5_number_of_components": "8x8",
        },
        "dem_subgrid": {
            "res": sub_res,
            "span_m": MAP_SPAN_M,
            "values_rel_m": sub_grid,
        },
    }
    with open(os.path.join(OUT_DIR, "terrain_metadata.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f)
    print(f"[DEM] Saved 16-bit heightmap ({min_e:.1f}m .. {max_e:.1f}m, center={center_e:.1f}m, UE5 Z-Scale={ue5_scale_z:.3f})")
    return meta


def build_orthophoto(origin_lat, origin_lon):
    zoom = 16
    lat_n, lon_w = local_xz_to_latlon(-HALF_SPAN_M, -HALF_SPAN_M, origin_lat, origin_lon)
    lat_s, lon_e = local_xz_to_latlon(HALF_SPAN_M, HALF_SPAN_M, origin_lat, origin_lon)

    fx0, fy0 = latlon_to_tile_frac(lat_n, lon_w, zoom)
    fx1, fy1 = latlon_to_tile_frac(lat_s, lon_e, zoom)

    tx_min, tx_max = int(math.floor(fx0)), int(math.floor(fx1))
    ty_min, ty_max = int(math.floor(fy0)), int(math.floor(fy1))

    tiles = [(tx, ty) for ty in range(ty_min, ty_max + 1) for tx in range(tx_min, tx_max + 1)]
    print(f"[ORTHO] Fetching {len(tiles)} ESRI World Imagery tiles at z={zoom}...")

    def _dl(coord):
        tx, ty = coord
        url = f"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{zoom}/{ty}/{tx}"
        return coord, fetch_tile(url)

    tile_map = {}
    with ThreadPoolExecutor(max_workers=12) as ex:
        for coord, img in ex.map(_dl, tiles):
            tile_map[coord] = img

    mosaic_w = (tx_max - tx_min + 1) * 256
    mosaic_h = (ty_max - ty_min + 1) * 256
    mosaic = Image.new("RGB", (mosaic_w, mosaic_h))
    for (tx, ty), img in tile_map.items():
        mosaic.paste(img, ((tx - tx_min) * 256, (ty - ty_min) * 256))

    # Exact pixel crop matching [-HALF_SPAN_M..+HALF_SPAN_M]
    left = (fx0 - tx_min) * 256.0
    top = (fy0 - ty_min) * 256.0
    right = (fx1 - tx_min) * 256.0
    bottom = (fy1 - ty_min) * 256.0
    cropped = mosaic.crop((left, top, right, bottom)).resize((4096, 4096), Image.Resampling.LANCZOS)

    out_path = os.path.join(OUT_DIR, "RS_Orthophoto_4096.jpg")
    cropped.save(out_path, quality=90, optimize=True)
    print(f"[ORTHO] Saved 4096x4096 aligned orthophoto ({os.path.getsize(out_path)//1024} KB)")


def build_minimap(osm_data):
    size = 2048
    img = Image.new("RGB", (size, size), (22, 26, 32))
    draw = ImageDraw.Draw(img)

    def to_px(pt):
        x, z = pt[0], pt[1]
        u = (x + HALF_SPAN_M) / MAP_SPAN_M * size
        v = (z + HALF_SPAN_M) / MAP_SPAN_M * size
        return (u, v)

    # Parks
    for pk in osm_data.get("parks", []):
        pts = [to_px(p) for p in pk.get("p", [])]
        if len(pts) >= 3:
            draw.polygon(pts, fill=(32, 62, 44))

    # Water areas & Rimava river
    for wa in osm_data.get("waterAreas", []):
        pts = [to_px(p) for p in wa.get("p", [])]
        if len(pts) >= 3:
            draw.polygon(pts, fill=(36, 98, 152))
    for ww in osm_data.get("waterways", []):
        pts = [to_px(p) for p in ww.get("p", [])]
        if len(pts) >= 2:
            draw.line(pts, fill=(44, 120, 185), width=6)

    # Railways
    for rl in osm_data.get("railways", []):
        pts = [to_px(p) for p in rl.get("p", [])]
        if len(pts) >= 2:
            draw.line(pts, fill=(95, 92, 88), width=3)

    # Roads
    road_styles = {
        "trunk": ((236, 178, 72), 10),
        "primary": ((242, 198, 92), 9),
        "secondary": ((225, 228, 232), 7),
        "tertiary": ((190, 196, 204), 5),
        "residential": ((132, 138, 148), 4),
        "unclassified": ((120, 126, 136), 3),
        "service": ((88, 94, 102), 2),
        "pedestrian": ((168, 154, 134), 4),
    }
    for rd in osm_data.get("roads", []):
        pts = [to_px(p) for p in rd.get("p", [])]
        if len(pts) >= 2:
            col, w = road_styles.get(rd.get("t", ""), ((90, 96, 104), 2))
            draw.line(pts, fill=col, width=w, joint="curve")

    # Cycleways (Rimavská Sobota-Poltár / Kurinec)
    for cw in osm_data.get("cycleways", []):
        pts = [to_px(p) for p in cw.get("p", [])]
        if len(pts) >= 2:
            draw.line(pts, fill=(215, 76, 66), width=3)

    # Buildings
    for b in osm_data.get("buildings", []):
        pts = [to_px(p) for p in b.get("p", [])]
        if len(pts) >= 3:
            h = b.get("h", 6)
            col = (88, 96, 110) if h < 12 else (112, 122, 140)
            draw.polygon(pts, fill=col, outline=(46, 52, 62))

    out_path = os.path.join(OUT_DIR, "RS_Minimap_OSM_2048.png")
    img.save(out_path, optimize=True)
    print(f"[MINIMAP] Saved 2048x2048 Humenné-style OSM minimap ({os.path.getsize(out_path)//1024} KB)")


def main():
    with open(OSM_PATH, "r", encoding="utf-8") as f:
        osm_data = json.load(f)
    origin = osm_data["origin"]
    build_terrarium_heightmap(origin["lat"], origin["lon"], osm_data)
    build_orthophoto(origin["lat"], origin["lon"])
    build_minimap(osm_data)
    print("[DONE] All GIS assets generated in", OUT_DIR)


if __name__ == "__main__":
    main()
