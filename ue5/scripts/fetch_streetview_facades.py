#!/usr/bin/env python3
"""
GTA: Rimavská Sobota — UE5 & Blender Street View Facade Reference Helper
Computes exact GPS camera viewpoints & perpendicular compass headings for street-facing
building walls in Rimavská Sobota from OSM geometry, and (when GOOGLE_MAPS_API_KEY is
configured in environment / .env) fetches Google Street View Static API reference views
for accurate 1:1 Blender architectural modeling.

Google Maps Platform Essentials gives 10,000 free Street View Static API calls/month.
Usage:
  # Preview building targets & exact headings without an API key:
  python3 ue5/scripts/fetch_streetview_facades.py --radius 220 --dry-run

  # Download Street View reference shots around Hlavné námestie (max 40 shots):
  GOOGLE_MAPS_API_KEY="AIza..." python3 ue5/scripts/fetch_streetview_facades.py --radius 220 --limit 40
"""

import argparse
import json
import math
import os
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OSM_PATH = os.path.join(ROOT, "public", "data", "rimavska-sobota-osm.json")
OUT_DIR = os.path.join(ROOT, "ue5", "StreetView_Cache")

# Hlavné námestie center in local OSM meters
HLAVNE_NAMESTIE_XZ = (-335.0, -85.0)


def xz_to_latlon(x_m, z_m, origin_lat, origin_lon):
    cos_lat = math.cos(math.radians(origin_lat))
    lat = origin_lat - (z_m / 111320.0)
    lon = origin_lon + (x_m / (111320.0 * cos_lat))
    return lat, lon


def poly_signed_area_xz(pts):
    a = 0.0
    for i in range(len(pts)):
        x1, z1 = pts[i]
        x2, z2 = pts[(i + 1) % len(pts)]
        a += x1 * z2 - x2 * z1
    return 0.5 * a


def nearest_road_point(wx, wz, road_segments):
    best_d2 = 1e18
    best_pt = None
    best_name = ""
    for x0, z0, x1, z1, rname in road_segments:
        dx, dz = x1 - x0, z1 - z0
        l2 = dx * dx + dz * dz
        if l2 < 1e-4:
            continue
        t = max(0.0, min(1.0, ((wx - x0) * dx + (wz - z0) * dz) / l2))
        px, pz = x0 + t * dx, z0 + t * dz
        d2 = (wx - px) ** 2 + (wz - pz) ** 2
        if d2 < best_d2:
            best_d2 = d2
            best_pt = (px, pz)
            best_name = rname
    return best_pt, math.sqrt(best_d2), best_name


def compute_facade_shots(osm, center_xz, radius_m, street_filter=""):
    origin_lat = osm["origin"]["lat"]
    origin_lon = osm["origin"]["lon"]

    # Pre-index nearby road segments
    road_segments = []
    for rd in osm.get("roads", []):
        rname = rd.get("n", "") or ""
        pts = rd.get("p", [])
        for i in range(len(pts) - 1):
            x0, z0 = pts[i]
            x1, z1 = pts[i + 1]
            if math.hypot((x0 + x1) * 0.5 - center_xz[0], (z0 + z1) * 0.5 - center_xz[1]) <= radius_m + 80:
                road_segments.append((x0, z0, x1, z1, rname))

    shots = []
    for b_idx, b in enumerate(osm.get("buildings", [])):
        pts = b.get("p", [])
        if len(pts) < 3:
            continue
        if abs(pts[0][0] - pts[-1][0]) < 1e-3 and abs(pts[0][1] - pts[-1][1]) < 1e-3:
            pts = pts[:-1]
        if len(pts) < 3:
            continue
        if poly_signed_area_xz(pts) < 0:
            pts = list(reversed(pts))

        cx = sum(p[0] for p in pts) / len(pts)
        cz = sum(p[1] for p in pts) / len(pts)
        if math.hypot(cx - center_xz[0], cz - center_xz[1]) > radius_m:
            continue

        # Find longest street-facing wall closest to a road
        best_wall = None
        for i in range(len(pts)):
            x0, z0 = pts[i]
            x1, z1 = pts[(i + 1) % len(pts)]
            seg = math.hypot(x1 - x0, z1 - z0)
            if seg < 5.5:
                continue
            mx, mz = (x0 + x1) * 0.5, (z0 + z1) * 0.5
            nx, nz = (z1 - z0) / seg, -(x1 - x0) / seg  # Outward wall normal
            rpt, rdist, rname = nearest_road_point(mx, mz, road_segments)
            if rpt is None or rdist > 32.0:
                continue
            if street_filter and street_filter.lower() not in rname.lower():
                continue
            # Ensure wall actually faces the road
            vx, vz = rpt[0] - mx, rpt[1] - mz
            vlen = max(1e-4, math.hypot(vx, vz))
            facing = (vx * nx + vz * nz) / vlen
            if facing < 0.35:
                continue
            score = seg * facing - rdist * 0.6
            if best_wall is None or score > best_wall["score"]:
                # Camera stands on road point looking straight at wall midpoint (mx, mz)
                look_dx = mx - rpt[0]  # +East
                look_dz = mz - rpt[1]  # +South -> North is -look_dz
                heading = (math.degrees(math.atan2(look_dx, -look_dz)) + 360.0) % 360.0
                cam_lat, cam_lon = xz_to_latlon(rpt[0], rpt[1], origin_lat, origin_lon)
                wall_lat, wall_lon = xz_to_latlon(mx, mz, origin_lat, origin_lon)
                best_wall = {
                    "score": score,
                    "building_idx": b_idx,
                    "name": b.get("n") or f"Building_{b_idx}",
                    "street": rname or "Rimavská Sobota",
                    "height_m": round(float(b.get("h") or 8.0), 1),
                    "wall_width_m": round(seg, 1),
                    "distance_to_road_m": round(rdist, 1),
                    "cam_lat": round(cam_lat, 6),
                    "cam_lon": round(cam_lon, 6),
                    "wall_lat": round(wall_lat, 6),
                    "wall_lon": round(wall_lon, 6),
                    "heading_deg": round(heading, 1),
                    "pitch_deg": round(min(22.0, max(5.0, math.degrees(math.atan2((b.get("h") or 8.0) * 0.45, max(6.0, rdist))))), 1),
                    "fov_deg": round(min(95.0, max(50.0, math.degrees(2.0 * math.atan2(seg * 0.6, max(6.0, rdist))))), 1),
                }
        if best_wall:
            shots.append(best_wall)

    shots.sort(key=lambda s: -s["score"])
    return shots


def main():
    ap = argparse.ArgumentParser(description="Fetch perpendicular Google Street View facade references for Rimavská Sobota")
    ap.add_argument("--radius", type=float, default=220.0, help="Radius in meters around Hlavné námestie (default 220m)")
    ap.add_argument("--street", type=str, default="", help="Filter by street name (e.g. 'Hlavné námestie', 'Malohontská')")
    ap.add_argument("--limit", type=int, default=40, help="Max Street View images to download")
    ap.add_argument("--dry-run", action="store_true", help="Compute manifest only without calling Google API")
    args = ap.parse_args()

    with open(OSM_PATH, "r", encoding="utf-8") as f:
        osm = json.load(f)

    shots = compute_facade_shots(osm, HLAVNE_NAMESTIE_XZ, args.radius, args.street)
    os.makedirs(OUT_DIR, exist_ok=True)
    manifest_path = os.path.join(OUT_DIR, "streetview_facade_manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump({"total": len(shots), "shots": shots[:args.limit]}, f, indent=2, ensure_ascii=False)

    print(f"[SV] Computed {len(shots)} perpendicular street-facing building facades (radius={args.radius}m, street='{args.street or 'ALL'}')")
    for s in shots[:8]:
        print(f"  - {s['name']:28s} | {s['street']:20s} | w={s['wall_width_m']:4.1f}m h={s['height_m']:4.1f}m | cam=({s['cam_lat']},{s['cam_lon']}) hdg={s['heading_deg']}° pitch={s['pitch_deg']}°")
    print(f"[SV] Saved manifest -> {manifest_path}")

    if args.dry_run:
        return

    api_key = os.environ.get("GOOGLE_MAPS_API_KEY", "").strip()
    if not api_key:
        print("\n[INFO] Set GOOGLE_MAPS_API_KEY environment variable to download live Street View reference images.")
        print("       (Google Maps Platform Essentials provides 10,000 free Street View Static API calls/month.)")
        return

    fetched = 0
    for s in shots[:args.limit]:
        params = urllib.parse.urlencode({
            "size": "640x640",
            "location": f"{s['cam_lat']},{s['cam_lon']}",
            "heading": s["heading_deg"],
            "pitch": s["pitch_deg"],
            "fov": s["fov_deg"],
            "source": "outdoor",
            "key": api_key,
        })
        url = f"https://maps.googleapis.com/maps/api/streetview?{params}"
        out_jpg = os.path.join(OUT_DIR, f"b_{s['building_idx']}_hdg{int(s['heading_deg'])}.jpg")
        try:
            urllib.request.urlretrieve(url, out_jpg)
            fetched += 1
        except Exception as e:
            print(f"  [ERR] building {s['building_idx']}: {e}")
    print(f"[DONE] Downloaded {fetched} Street View reference images into {OUT_DIR}")


if __name__ == "__main__":
    main()
