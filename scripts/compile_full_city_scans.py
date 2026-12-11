#!/usr/bin/env python3
"""
Automated Resumable 1.2 TB Rimavska Sobota Multi-Scan Batch Compiler (v23).
Downloads each priority scan from Google Drive (final georeferenced EPSG:5514 .las when available,
or local SLAM map.las + poses.csv -> global img_traj.csv / gnss.csv Kabsch alignment),
ingests it into scratch/scan_acc/ via build_scan_surfels.py, deletes the raw .las to keep disk lean,
and checkpoints progress in scratch/scan_acc/ingested_scans.json.
"""
import argparse
import json
import os
import subprocess
import sys
import time

ROOT = "/home/antigravity/gta-rimavska-sobota"
SCR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/97663706-ca5d-4e55-80aa-3cd9c5bac5cd/scratch"
DL_DIR = os.path.join(SCR, "scan_dl")
ACC_DIR = os.path.join(SCR, "scan_acc")
TRAJ_DIR = os.path.join(SCR, "rs_scan_inspect", "trajs")
LIDAR_DIR = os.path.join(SCR, "lidar")
CAT_PATH = os.path.join(SCR, "rs_master_catalog.json")
CKPT_PATH = os.path.join(ACC_DIR, "ingested_scans.json")
COMPILER = os.path.join(ROOT, "scripts", "build_scan_surfels.py")

# Direct georeferenced EPSG:5514 final .las IDs (zero Kabsch needed — millimeter accurate!)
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
}

# Priority order: Historic Core -> Inner Downtown Ring -> Major Commercial & Residential Districts
PRIORITY_WAVES = {
    "wave1": [
        "RS_posta_2026-05-14-085431",
        "RS_hlavna_alize_2026-04-30-104843",
        "RS_Malohontska_2026-05-13-104552",
        "RS_Malohontska_2_2026-05-13-110906",
        "RS_kancel_okolie_2_2026-05-05-154052",
        "RS_kancel_okolie_1_2026-05-05-085052",
        "RS_hlavna_janovce_2026-04-30-114044",
    ],
    "wave2": [
        "RS_hlavna_cintorin_2026-05-25-095433",
        "RS_roznavska_hlavna_2026-05-04-085211",
        "kancel_okolie_4_2026-05-06-094115",
        "RS_kancel_okolie_3_2026-05-05-160358",
        "RS_billa_2026-05-11-110335",
        "RS_Billa_1_2026-04-23-140043",
        "RS_hlavna_lidl_2026-04-30-103310",
        "RS_roznavska_1_2026-05-04-091401",
    ],
    "wave3": [
        "rs_gympel_2026-05-13-085931",
        "rs_gympel2_2026-05-13-092630",
        "rs_tomaska_1_2026-04-22-081455",
        "RS_roznavska_2_2026-05-04-093815",
        "Rs_stanica_2026-05-11-084122",
        "RS_Roznavska_3_2026-05-04-124405",
        "RS_cintorin2_2026-05-14-103245",
        "RS_cintorin_2026-05-14-100440",
        "rs_garage_2026-05-21-091330",
        "rs_tauris_2026-05-21-094855",
        "RS_tesco_hlavna_2026-04-30-101801",
    ],
}


def load_ckpt():
    if os.path.exists(CKPT_PATH):
        return set(json.load(open(CKPT_PATH)))
    return set()


def save_ckpt(done_set):
    os.makedirs(ACC_DIR, exist_ok=True)
    with open(CKPT_PATH, "w") as f:
        json.dump(sorted(done_set), f, indent=2)


def gdrive_find_file_in_folder(folder_id, filename):
    out = subprocess.check_output(["gdrive", "readonly", "ls", folder_id, "--max", "50", "--json"], text=True)
    items = json.loads(out)
    files = items.get("files", items) if isinstance(items, dict) else items
    for it in files:
        if it.get("name") == filename:
            return it["id"]
    return None


def gdrive_download(file_id, dst_path):
    os.makedirs(os.path.dirname(dst_path), exist_ok=True)
    if os.path.exists(dst_path) and os.path.getsize(dst_path) > 100_000_000:
        print(f"  [CACHE HIT] {dst_path} ({os.path.getsize(dst_path)/1e9:.2f} GB)", flush=True)
        return
    t0 = time.time()
    print(f"  [DL] {file_id} -> {dst_path}", flush=True)
    subprocess.run(["gdrive", "readonly", "download", file_id, "-o", dst_path], check=True)
    print(f"  [DL OK] {os.path.getsize(dst_path)/1e9:.2f} GB in {time.time()-t0:.1f}s", flush=True)


def process_scan(scan_name, cat_map, done_set, keep_local=False):
    if scan_name in done_set:
        print(f"[SKIP] {scan_name} already ingested.", flush=True)
        return True

    entry = cat_map.get(scan_name)
    if not entry:
        print(f"[WARN] {scan_name} not found in catalog!", flush=True)
        return False

    print(f"\n================ {scan_name} ================", flush=True)
    # 1. Check if already on disk in scan_dl or lidar/
    pre_dl_map = {
        "RS_posta_2026-05-14-085431": os.path.join(DL_DIR, "RS_posta.las"),
        "RS_hlavna_alize_2026-04-30-104843": os.path.join(DL_DIR, "RS_hlavna_alize.las"),
        "RS_Billa_1_2026-04-23-140043": os.path.join(LIDAR_DIR, "RS_Billa_1.las"),
        "RS_cintorin2_2026-05-14-103245": os.path.join(LIDAR_DIR, "RS_cintorin2.las"),
    }
    local_las = pre_dl_map.get(scan_name)
    is_preexisting = bool(local_las and os.path.exists(local_las) and os.path.getsize(local_las) > 100_000_000)

    cmd = ["python3", COMPILER, "--name", scan_name]
    tmp_files = []

    try:
        if scan_name in FINAL_LAS_IDS and not (is_preexisting and scan_name.startswith("RS_cintorin2")):
            dst = local_las if is_preexisting else os.path.join(DL_DIR, f"{scan_name}.las")
            if not is_preexisting:
                gdrive_download(FINAL_LAS_IDS[scan_name], dst)
                tmp_files.append(dst)
            cmd += ["--ingest", dst]
        else:
            # Local SLAM map.las + Kabsch alignment!
            dst = local_las if is_preexisting else os.path.join(DL_DIR, f"{scan_name}_map.las")
            if not is_preexisting:
                gdrive_download(entry["las_id"], dst)
                tmp_files.append(dst)
            cmd += ["--ingest", dst]

            # Check existing Kabsch JSON first (RS_Billa_1, RS_cintorin2)
            kb_map = {
                "RS_Billa_1_2026-04-23-140043": os.path.join(LIDAR_DIR, "RS_Billa_1_kabsch.json"),
                "RS_cintorin2_2026-05-14-103245": os.path.join(LIDAR_DIR, "RS_cintorin2_kabsch.json"),
            }
            if scan_name in kb_map and os.path.exists(kb_map[scan_name]):
                cmd += ["--kabsch", kb_map[scan_name]]
            else:
                # Download local project_data/poses.csv
                poses_id = gdrive_find_file_in_folder(entry["proj_id"], "poses.csv")
                if not poses_id:
                    raise RuntimeError(f"Missing poses.csv in proj_id={entry['proj_id']}")
                local_poses = os.path.join(DL_DIR, f"{scan_name}_poses.csv")
                subprocess.run(["gdrive", "readonly", "download", poses_id, "-o", local_poses], check=True)
                tmp_files.append(local_poses)
                cmd += ["--local-poses", local_poses]

                # Match global trajectory CSV in scratch/rs_scan_inspect/trajs/
                traj_csv = os.path.join(TRAJ_DIR, f"{scan_name}.csv")
                if os.path.exists(traj_csv):
                    cmd += ["--global-traj", traj_csv]
                else:
                    # Fallback to project_data/gnss.csv (RTK-fixed!)
                    gnss_id = gdrive_find_file_in_folder(entry["proj_id"], "gnss.csv")
                    if not gnss_id:
                        raise RuntimeError(f"No global traj CSV or gnss.csv for {scan_name}")
                    local_gnss = os.path.join(DL_DIR, f"{scan_name}_gnss.csv")
                    subprocess.run(["gdrive", "readonly", "download", gnss_id, "-o", local_gnss], check=True)
                    tmp_files.append(local_gnss)
                    cmd += ["--gnss", local_gnss]

        subprocess.run(cmd, check=True)
        done_set.add(scan_name)
        save_ckpt(done_set)
        return True
    except Exception as e:
        print(f"[ERROR] Failed {scan_name}: {e}", flush=True)
        return False
    finally:
        if not keep_local:
            for tf in tmp_files:
                if os.path.exists(tf):
                    try:
                        os.remove(tf)
                    except OSError:
                        pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--wave", choices=["wave1", "wave2", "wave3", "all"], default="wave1")
    ap.add_argument("--finalize", action="store_true")
    ap.add_argument("--max-tile-pts", type=int, default=220_000)
    args = ap.parse_args()

    cat = json.load(open(CAT_PATH))
    cat_map = {e["scan"]: e for e in cat if e.get("las_id")}
    done_set = load_ckpt()

    # Mark RS_posta if already ingested
    waves = ["wave1", "wave2", "wave3"] if args.wave == "all" else [args.wave]
    for w in waves:
        for scan_name in PRIORITY_WAVES[w]:
            process_scan(scan_name, cat_map, done_set)

    if args.finalize:
        subprocess.run(["python3", COMPILER, "--finalize", "--max-tile-pts", str(args.max_tile_pts)], check=True)


if __name__ == "__main__":
    main()
