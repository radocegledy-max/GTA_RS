#!/usr/bin/env python3
"""
Automated Resumable 1.2 TB Rimavska Sobota Real 2026 Facade Photo-Atlas Batch Compiler (v24).
Streams every major district scan across Rimavska Sobota (final EPSG:5514 .las or Kabsch-aligned
map.las), projects 5cm/pixel real 2026 photographic building facades onto all exposed OSM walls,
cleans up raw .las files immediately to keep disk lean, and packs crisp 2048x2048 JPEG atlases
into public/textures/scan-atlases/ + public/data/rs-scan-facades.json.
"""
import argparse
import json
import os
import subprocess
import time

ROOT = "/home/antigravity/gta-rimavska-sobota"
SCR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/97663706-ca5d-4e55-80aa-3cd9c5bac5cd/scratch"
DL_DIR = os.path.join(SCR, "scan_dl")
WALL_CACHE = os.path.join(SCR, "facade_acc")
TRAJ_DIR = os.path.join(SCR, "rs_scan_inspect", "trajs")
LIDAR_DIR = os.path.join(SCR, "lidar")
CAT_PATH = os.path.join(SCR, "rs_master_catalog.json")
CKPT_PATH = os.path.join(WALL_CACHE, "baked_scans.json")
BAKER = os.path.join(ROOT, "scripts", "bake_lidar_facades.py")

FINAL_LAS_IDS = {
    "RS_posta_2026-05-14-085431":         "1AGeFgMqU2ZuIHsT0REiUhfReD4e2D3hH",
    "RS_hlavna_alize_2026-04-30-104843":  "1d2V-loP25BXyIFJbG3jBK0RQ2AIbLBZr",
    "RS_hlavna_janovce_2026-04-30-114044":"1I-KZcaaC5XPViF7X232juTKbCYcsNVEP",
    "RS_hlavna_lidl_2026-04-30-103310":   "1hM9xR-VrWuI7tvuHvfBUp7jRWptFUsib",
    "RS_hlavna_cintorin_2026-05-25-095433":"1mhCbHFF_Fdpzd5ACy5LtWTYub9oTRCNZ",
    "RS_tesco_hlavna_2026-04-30-101801":  "1VZPcGLx33_nlx2-9vksULUQujoeGCPwr",
    "RS_cintorin_2026-05-14-100440":      "1MIcWHtSf86kaxV4LV-Q4plIm4oS1Xta0",
    "RS_cintorin2_2026-05-14-103245":     "1QWx6zy5ZRUqdKq_pBcXTMvp9pGPn2E4l",
    "rs_garage_2026-05-21-091330":        "1zrRch1_N5cNbAa_Gij4OVAPYquv2_RvK",
    "rs_tauris_2026-05-21-094855":        "1h6QPLK4meHVnSiJFE1UAUctCa_US-px1",
    "RS_cerencany_2026-04-30-094612":     "1-hoyxdbz1simvm6HOh-xmJWS7kgSTzWB",
    "RS_zapad_aligned_2026-05-05":        "1L0e8xuqSFgO3E4qYG5ftGH0iVlTyK9x3",
}

WAVES = {
    "core": [
        "RS_hlavna_alize_2026-04-30-104843",
        "RS_hlavna_cintorin_2026-05-25-095433",
        "RS_Malohontska_2026-05-13-104552",
        "RS_Malohontska_2_2026-05-13-110906",
        "RS_kancel_okolie_2_2026-05-05-154052",
        "RS_kancel_okolie_1_2026-05-05-085052",
    ],
    "city": [
        "RS_Billa_1_2026-04-23-140043",
        "RS_cintorin2_2026-05-14-103245",
        "RS_hlavna_lidl_2026-04-30-103310",
        "RS_roznavska_hlavna_2026-05-04-085211",
        "RS_kancel_okolie_3_2026-05-05-160358",
        "kancel_okolie_4_2026-05-06-094115",
        "RS_billa_2026-05-11-110335",
        "RS_roznavska_1_2026-05-04-091401",
        "RS_roznavska_2_2026-05-04-093815",
        "Rs_stanica_2026-05-11-084122",
        "RS_tesco_hlavna_2026-04-30-101801",
        "RS_cintorin_2026-05-14-100440",
        "rs_tomaska_1_2026-04-22-081455",
        "rs_garage_2026-05-21-091330",
        "rs_tauris_2026-05-21-094855",
    ],
}


def load_ckpt():
    if os.path.exists(CKPT_PATH):
        return set(json.load(open(CKPT_PATH)))
    return set()


def save_ckpt(done):
    os.makedirs(WALL_CACHE, exist_ok=True)
    merged = load_ckpt() | set(done)
    tmp = CKPT_PATH + ".tmp"
    with open(tmp, "w") as f:
        json.dump(sorted(merged), f, indent=2)
    os.replace(tmp, CKPT_PATH)


def gdrive_find_file(folder_id, filename):
    out = subprocess.check_output(["gdrive", "readonly", "ls", folder_id, "--max", "50", "--json"], text=True)
    items = json.loads(out)
    files = items.get("files", items) if isinstance(items, dict) else items
    return next((it["id"] for it in files if it.get("name") == filename), None)


def gdrive_dl(fid, dst):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if os.path.exists(dst) and os.path.getsize(dst) > 200_000_000:
        print(f"  [CACHE HIT] {dst} ({os.path.getsize(dst)/1e9:.2f} GB)", flush=True)
        return False
    part = dst + ".part"
    if os.path.exists(part):
        os.remove(part)
    t0 = time.time()
    print(f"  [DL] {fid} -> {dst}", flush=True)
    subprocess.run(["gdrive", "readonly", "download", fid, "-o", part], check=True)
    os.replace(part, dst)
    print(f"  [DL OK] {os.path.getsize(dst)/1e9:.2f} GB in {time.time()-t0:.1f}s", flush=True)
    return True


def run_one(scan_name, cat_map, done):
    if scan_name in done:
        print(f"[SKIP] {scan_name} already baked.", flush=True)
        return
    entry = cat_map.get(scan_name)
    if not entry and scan_name not in FINAL_LAS_IDS:
        print(f"[WARN] {scan_name} missing from catalog", flush=True)
        return

    pre_map = {
        "RS_hlavna_alize_2026-04-30-104843": os.path.join(DL_DIR, "RS_hlavna_alize.las"),
        "RS_hlavna_cintorin_2026-05-25-095433": os.path.join(DL_DIR, "RS_hlavna_cintorin.las"),
        "RS_hlavna_lidl_2026-04-30-103310": os.path.join(DL_DIR, "RS_hlavna_lidl.las"),
        "RS_tesco_hlavna_2026-04-30-101801": os.path.join(DL_DIR, "RS_tesco_hlavna.las"),
        "RS_Billa_1_2026-04-23-140043": os.path.join(LIDAR_DIR, "RS_Billa_1.las"),
        "RS_cintorin2_2026-05-14-103245": os.path.join(LIDAR_DIR, "RS_cintorin2.las"),
    }
    pre_path = pre_map.get(scan_name)
    has_pre = bool(pre_path and os.path.exists(pre_path) and os.path.getsize(pre_path) > 200_000_000)

    cmd = ["python3", BAKER, "--name", scan_name]
    to_del = []
    try:
        if scan_name in FINAL_LAS_IDS and not (has_pre and scan_name.startswith("RS_cintorin2")):
            dst = pre_path if has_pre else os.path.join(DL_DIR, f"{scan_name}.las")
            if not has_pre:
                gdrive_dl(FINAL_LAS_IDS[scan_name], dst)
            to_del.append(dst)
            cmd += ["--bake", dst]
        else:
            dst = pre_path if has_pre else os.path.join(DL_DIR, f"{scan_name}_map.las")
            if not has_pre:
                gdrive_dl(entry["las_id"], dst)
                to_del.append(dst)
            cmd += ["--bake", dst]
            kb_map = {
                "RS_Billa_1_2026-04-23-140043": os.path.join(LIDAR_DIR, "RS_Billa_1_kabsch.json"),
                "RS_cintorin2_2026-05-14-103245": os.path.join(LIDAR_DIR, "RS_cintorin2_kabsch.json"),
            }
            if scan_name in kb_map and os.path.exists(kb_map[scan_name]):
                cmd += ["--kabsch", kb_map[scan_name]]
            else:
                poses_p = os.path.join(DL_DIR, f"{scan_name}_poses.csv")
                if not os.path.exists(poses_p):
                    pid = gdrive_find_file(entry["proj_id"], "poses.csv")
                    if not pid:
                        raise RuntimeError(f"No poses.csv for {scan_name}")
                    subprocess.run(["gdrive", "readonly", "download", pid, "-o", poses_p], check=True)
                traj_p = os.path.join(TRAJ_DIR, f"{scan_name}.csv")
                if not os.path.exists(traj_p):
                    raise RuntimeError(f"No global traj CSV for {scan_name}")
                cmd += ["--local-poses", poses_p, "--global-traj", traj_p]

        subprocess.run(cmd, check=True)
        done.add(scan_name)
        save_ckpt(done)
    except Exception as e:
        print(f"[ERROR] {scan_name}: {e}", flush=True)
    finally:
        for f in to_del:
            if f.startswith(DL_DIR) and os.path.exists(f):
                try:
                    os.remove(f)
                except OSError:
                    pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--wave", choices=["core", "city", "all"], default="core")
    ap.add_argument("--scans", nargs="*", help="Optional explicit list of scan names")
    ap.add_argument("--pack", action="store_true")
    args = ap.parse_args()

    cat = json.load(open(CAT_PATH))
    cat_map = {e["scan"]: e for e in cat if e.get("las_id")}
    done = load_ckpt()
    if args.scans:
        scan_list = args.scans
    else:
        waves = ["core", "city"] if args.wave == "all" else [args.wave]
        scan_list = [s for w in waves for s in WAVES[w]]
    for s in scan_list:
        run_one(s, cat_map, done)
    if args.pack:
        subprocess.run(["python3", BAKER, "--pack"], check=True)


if __name__ == "__main__":
    main()
