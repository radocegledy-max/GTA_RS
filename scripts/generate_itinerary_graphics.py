#!/usr/bin/env python3
"""
Infographic Art Director pipeline for GTA: Rimavská Sobota Edition.
Generates 17 crisp visual assets in public/textures/itinerary/ (< 2.5 MB total):
  - 13 Real 3D In-Engine Photo Thumbnails rendered from dist/ via Playwright Headless Chrome
    (5 Mode/Vehicle cards at 480x270 + 8 Itinerary Stop cards at 640x360)
  - 4 Higgsfield Cloud (bytedance/seedream/v5.0/pro/edit) Illustrated Game-Infographic Banners
    (800x450 JPEG quality=85) with automatic Pillow studio fallback on any error/timeout.
"""
import argparse
import base64
from concurrent.futures import ThreadPoolExecutor, as_completed
import http.server
import io
import json
import math
import os
import socketserver
import sys
import threading
import time
import urllib.error
import urllib.request
import uuid

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
from playwright.sync_api import sync_playwright

REPO_ROOT = "/home/antigravity/gta-rimavska-sobota"
DIST_DIR = os.path.join(REPO_ROOT, "dist")
DEM_PATH = os.path.join(REPO_ROOT, "public", "data", "rimavska-sobota-dem.json")
OUT_DIR = os.path.join(REPO_ROOT, "public", "textures", "itinerary")

PARENT_SCRATCH = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/97663706-ca5d-4e55-80aa-3cd9c5bac5cd/scratch"
SCRATCH_DIR = PARENT_SCRATCH if os.path.isdir(PARENT_SCRATCH) else os.path.join("/tmp", "gta_rs_scratch")
HF_CACHE_FILE = os.path.join(SCRATCH_DIR, "hf_itinerary_cache.json")
HF_RAW_DIR = os.path.join(SCRATCH_DIR, "hf_itinerary_raw")

AD_SLOTS_SHOWCASE = [
    "hekschov",
    "hatvaniho_imm",
    "cierny_orol",
    "radnica",
    "dom_kultury",
    "posta",
    "muzeum",
    "teatrium_rsnet",
    "mimesis_skolska",
    "stk_skolska",
]

# 13 Real 3D In-Engine Camera Shots:
# (filename, width, height, (px, dpy, pz), (lx, dly, lz))
SHOTS_3D = [
    # 5 Mode / Vehicle cards (480x270)
    ("mode_foot.jpg", 480, 270, (-358.2, 2.05, -70.6), (-353.0, 1.40, -76.5)),
    ("mode_car_0.jpg", 480, 270, (-354.6, 1.45, -96.4), (-358.5, 0.68, -93.0)),
    ("mode_car_1.jpg", 480, 270, (-349.6, 1.35, -91.4), (-353.5, 0.62, -88.0)),
    ("mode_car_2.jpg", 480, 270, (-344.2, 1.65, -86.6), (-348.5, 0.85, -83.0)),
    ("mode_car_3.jpg", 480, 270, (-339.6, 1.42, -81.4), (-343.5, 0.68, -78.0)),
    # 8 Itinerary Stop cards (640x360)
    ("stop_01.jpg", 640, 360, (-348.0, 4.2, -74.0), (-312.0, 8.0, -90.0)),
    ("stop_02.jpg", 640, 360, (-416.0, 3.0, -108.0), (-421.3, 5.0, -129.9)),
    ("stop_03.jpg", 640, 360, (-346.0, 2.8, -56.0), (-378.0, 6.0, -40.0)),
    ("stop_04.jpg", 640, 360, (-259.9, 2.8, 176.5), (-290.0, 6.0, 145.0)),
    ("stop_05.jpg", 640, 360, (-221.0, 3.4, 97.0), (-180.3, 7.8, 83.9)),
    ("stop_06.jpg", 640, 360, (-66.0, 3.4, -140.0), (-47.1, 8.0, -159.9)),
    ("stop_07.jpg", 640, 360, (-76.0, 3.2, 444.0), (-93.8, 4.6, 428.8)),
    ("stop_08.jpg", 640, 360, (786.0, 3.4, 690.0), (808.5, 5.2, 676.6)),
]

# 4 Higgsfield Cloud Illustrated Game-Infographic Banners (800x450)
HF_JOBS = [
    {
        "filename": "illo_hero_tour.jpg",
        "ref_file": "stop_01.jpg",
        "prompt": (
            "Transform into a vibrant sunny AAA open-world video game illustration banner, aerial 3/4 view over a colorful "
            "Central European cobblestone town square with a red convertible sports car driving through a glowing golden "
            "checkpoint light ring, baroque church spire, lush green trees, clean Forza Horizon / Apple editorial game "
            "illustration style, ultra crisp, zero text or letters."
        ),
        "fallback_tint": (255, 218, 130),
    },
    {
        "filename": "illo_how_ads_work.jpg",
        "ref_file": "stop_02.jpg",
        "prompt": (
            "Transform into a clean modern architectural 3D video game editorial illustration of a historic European corner "
            "townhouse at golden hour with a sleek glowing amber LED storefront signboard illuminating warm cobblestones, "
            "inviting modern infographic style, zero gibberish text or random letters."
        ),
        "fallback_tint": (255, 196, 110),
    },
    {
        "filename": "illo_controls_game.jpg",
        "ref_file": "stop_01.jpg",
        "prompt": (
            "Transform into a playful crisp 3D game illustration of a shiny red sports coupe on sunny cobblestone plaza with "
            "a subtle floating golden 3D compass arrow above it, musical notes drifting from the roof, sunny blue sky, "
            "modern Apple Arcade game visual style, no text."
        ),
        "fallback_tint": (150, 210, 255),
    },
    {
        "filename": "illo_trophy_rs.jpg",
        "ref_file": "stop_01.jpg",
        "prompt": (
            "Transform into a celebratory 3D video game trophy illustration featuring a gleaming golden championship trophy "
            "cup on a sunlit granite pedestal in the middle of a sunny European cobblestone square with baroque church behind, "
            "subtle golden confetti sparkles, Apple Arcade aesthetic, zero text."
        ),
        "fallback_tint": (255, 232, 145),
    },
]


class DemField:
    """Exact bilinear DEM height sampler matching src/engine/dem.js."""

    def __init__(self, dem_path: str):
        with open(dem_path, "r", encoding="utf-8") as f:
            d = json.load(f)
        self.res = int(d["res"])
        self.span = float(d["span"])
        self.half = self.span * 0.5
        self.h = d["h"]

    def height_at(self, x: float, z: float) -> float:
        res = self.res
        u = max(0.0, min(1.0, (x + self.half) / self.span)) * (res - 1)
        v = max(0.0, min(1.0, (z + self.half) / self.span)) * (res - 1)
        c0 = min(res - 2, int(math.floor(u)))
        r0 = min(res - 2, int(math.floor(v)))
        fu = u - c0
        fv = v - r0
        h = self.h
        i00 = r0 * res + c0
        h00 = h[i00]
        h10 = h[i00 + 1]
        h01 = h[i00 + res]
        h11 = h[i00 + res + 1]
        return (h00 * (1.0 - fu) + h10 * fu) * (1.0 - fv) + (h01 * (1.0 - fu) + h11 * fu) * fv

    def surface_at(self, x: float, z: float) -> float:
        return self.height_at(x, z) + 0.14


class QuietDistHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".glb": "model/gltf-binary",
        ".gltf": "model/gltf+json",
        ".wasm": "application/wasm",
        ".webmanifest": "application/manifest+json",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".webp": "image/webp",
        ".mp3": "audio/mpeg",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIST_DIR, **kwargs)

    def log_message(self, format, *args):
        pass


class ThreadedHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def render_3d_thumbnails(dem: DemField):
    if not os.path.isdir(DIST_DIR):
        raise RuntimeError(f"Built dist/ directory missing at {DIST_DIR}")

    server = ThreadedHTTPServer(("127.0.0.1", 0), QuietDistHandler)
    port = server.server_address[1]
    srv_thread = threading.Thread(target=server.serve_forever, daemon=True)
    srv_thread.start()
    print(f"[3D] Serving dist/ on http://127.0.0.1:{port}/?qa=1", flush=True)

    browser = None
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                args=[
                    "--no-sandbox",
                    "--use-gl=angle",
                    "--use-angle=swiftshader",
                    "--enable-webgl",
                    "--ignore-gpu-blocklist",
                ],
            )
            context = browser.new_context(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
            page = context.new_page()

            page.on(
                "pageerror",
                lambda err: print(f"[PAGEERROR] {err}", file=sys.stderr, flush=True),
            )

            page.goto(f"http://127.0.0.1:{port}/?qa=1", wait_until="domcontentloaded", timeout=60000)
            page.wait_for_function(
                "() => Boolean(window.__GTA_RS__ && document.getElementById('btn-play') && !document.getElementById('btn-play').disabled)",
                timeout=120000,
            )

            try:
                page.wait_for_load_state("networkidle", timeout=45000)
            except Exception:
                pass
            page.wait_for_timeout(1500)

            slots_js = json.dumps(AD_SLOTS_SHOWCASE)
            visible_count = page.evaluate(
                f"""() => {{
                    window.__GTA_RS__.setPaused(true);
                    window.__GTA_RS__.startGame();
                    for (const id of {slots_js}) {{
                        window.__GTA_RS__.adStudio.enableSlot(id);
                    }}
                    return window.__GTA_RS__.adStudio.getVisibleBannerCount();
                }}"""
            )
            print(f"[3D] Game started (paused), enabled showcase AdStudio slots -> visible={visible_count}", flush=True)
            page.wait_for_timeout(600)

            for fname, out_w, out_h, (px, dpy, pz), (lx, dly, lz) in SHOTS_3D:
                gy_cam = dem.surface_at(px, pz)
                gy_look = dem.surface_at(lx, lz)
                cam_y = gy_cam + dpy
                look_y = gy_look + dly

                data_url = page.evaluate(
                    f"""async () => {{
                        window.__GTA_RS__.setCamera({px}, {cam_y}, {pz}, {lx}, {look_y}, {lz});
                        await new Promise(r => requestAnimationFrame(r));
                        return document.getElementById('gl-canvas').toDataURL('image/png');
                    }}"""
                )

                header, b64 = data_url.split(",", 1)
                png_bytes = base64.b64decode(b64)
                img = Image.open(io.BytesIO(png_bytes)).convert("RGB")
                if img.size != (out_w, out_h):
                    img = img.resize((out_w, out_h), Image.LANCZOS)
                out_path = os.path.join(OUT_DIR, fname)
                img.save(out_path, "JPEG", quality=86, optimize=True)
                kb = os.path.getsize(out_path) / 1024.0
                print(f"[3D] Saved {fname} ({out_w}x{out_h}, {kb:.1f} KB)", flush=True)

            browser.close()
            browser = None
    finally:
        if browser is not None:
            try:
                browser.close()
            except Exception:
                pass
        try:
            server.shutdown()
            server.server_close()
        except Exception:
            pass


def get_hf_key() -> str:
    return (os.environ.get("HIGGSFIELD_API_KEY") or os.environ.get("HF_KEY") or "").strip()


def hf_post(key: str, path: str, payload: dict, idem: str = None):
    headers = {"Authorization": f"Key {key}", "Content-Type": "application/json"}
    if idem:
        headers["Idempotency-Key"] = idem
    req = urllib.request.Request(
        f"https://api.higgsfield.ai{path}",
        data=json.dumps(payload).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", errors="replace")


def hf_get(key: str, path: str):
    req = urllib.request.Request(
        f"https://api.higgsfield.ai{path}",
        headers={"Authorization": f"Key {key}"},
    )
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read().decode("utf-8"))


def upload_ref(key: str, local_path: str) -> str:
    st, ticket = hf_post(key, "/files/generate-upload-url", {"content_type": "image/jpeg"})
    if st != 200 or not isinstance(ticket, dict) or not ticket.get("upload_url"):
        raise RuntimeError(f"Upload ticket failed ({st})")
    with open(local_path, "rb") as f:
        data = f.read()
    put_req = urllib.request.Request(
        ticket["upload_url"],
        data=data,
        headers=ticket["upload_headers"],
        method="PUT",
    )
    with urllib.request.urlopen(put_req, timeout=60) as r:
        if r.status not in (200, 204):
            raise RuntimeError(f"S3 PUT failed: HTTP {r.status}")
    return ticket["public_url"]


def make_pillow_fallback(ref_path: str, out_path: str, tint_rgb=(255, 215, 130)):
    """Crisp editorial studio-graded fallback graphic if Higgsfield Cloud is unavailable."""
    if os.path.exists(ref_path):
        base = Image.open(ref_path).convert("RGB").resize((800, 450), Image.LANCZOS)
    else:
        base = Image.new("RGB", (800, 450), (42, 74, 118))

    # Rich sunlit editorial contrast + color saturation
    base = ImageEnhance.Color(base).enhance(1.32)
    base = ImageEnhance.Contrast(base).enhance(1.14)
    base = ImageEnhance.Brightness(base).enhance(1.06)

    # Soft bloom blend for illustrated infographic polish
    bloom = base.filter(ImageFilter.GaussianBlur(radius=6))
    arr_b = np.array(base, dtype=np.float32)
    arr_l = np.array(bloom, dtype=np.float32)
    arr = np.clip(arr_b * 0.84 + arr_l * 0.16, 0, 255)

    # Warm sunlight / sky radial gradient vignette
    h, w, _ = arr.shape
    yy, xx = np.mgrid[0:h, 0:w]
    nx = (xx - w * 0.5) / (w * 0.5)
    ny = (yy - h * 0.42) / (h * 0.5)
    r2 = np.clip(nx * nx + ny * ny, 0.0, 1.8)
    tint = np.array(tint_rgb, dtype=np.float32)[None, None, :]
    glow = np.clip(1.0 - r2 * 0.55, 0.0, 1.0)[:, :, None] * 0.16
    vignette = (1.0 - np.clip((r2 - 0.55) * 0.22, 0.0, 0.32))[:, :, None]
    arr = np.clip(arr * vignette + tint * glow, 0, 255).astype(np.uint8)

    out_im = Image.fromarray(arr, mode="RGB")
    draw = ImageDraw.Draw(out_im, "RGBA")
    draw.rectangle([10, 10, w - 11, h - 11], outline=(255, 255, 255, 70), width=2)
    out_im.save(out_path, "JPEG", quality=85, optimize=True)


def load_cache() -> dict:
    if os.path.exists(HF_CACHE_FILE):
        try:
            with open(HF_CACHE_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return {}


def save_cache(cache: dict):
    os.makedirs(os.path.dirname(HF_CACHE_FILE), exist_ok=True)
    with open(HF_CACHE_FILE, "w", encoding="utf-8") as f:
        json.dump(cache, f, indent=2)


def generate_hf_banners():
    os.makedirs(HF_RAW_DIR, exist_ok=True)
    key = get_hf_key()
    cache = load_cache()

    if not key:
        print("[HF] HIGGSFIELD_API_KEY / HF_KEY not set — generating Pillow studio fallbacks.", flush=True)
        for job in HF_JOBS:
            ref_path = os.path.join(OUT_DIR, job["ref_file"])
            out_path = os.path.join(OUT_DIR, job["filename"])
            make_pillow_fallback(ref_path, out_path, job["fallback_tint"])
            print(f"[HF FALLBACK] Saved {job['filename']} ({os.path.getsize(out_path)/1024.0:.1f} KB)", flush=True)
        return

    # Upload only reference images actually needed by uncached jobs
    ref_urls = {}
    needed_refs = set()
    for job in HF_JOBS:
        fname = job["filename"]
        raw_path = os.path.join(HF_RAW_DIR, f"{os.path.splitext(fname)[0]}.png")
        if os.path.exists(raw_path) and os.path.getsize(raw_path) > 20000:
            continue
        if fname in cache and cache[fname].get("request_id"):
            continue
        needed_refs.add(job["ref_file"])

    for ref_name in sorted(needed_refs):
        ref_path = os.path.join(OUT_DIR, ref_name)
        if not os.path.exists(ref_path):
            print(f"[HF WARN] Missing reference {ref_name}, fallback will be used if needed.", flush=True)
            continue
        try:
            print(f"[HF UPLOAD] {ref_name}...", flush=True)
            ref_urls[ref_name] = upload_ref(key, ref_path)
            print(f"[HF UPLOAD] {ref_name} OK", flush=True)
        except Exception as e:
            print(f"[HF UPLOAD ERR] {ref_name}: {type(e).__name__}", flush=True)

    # Submit any jobs not already downloaded or cached (cache request_id BEFORE polling!)
    for job in HF_JOBS:
        fname = job["filename"]
        raw_path = os.path.join(HF_RAW_DIR, f"{os.path.splitext(fname)[0]}.png")
        if os.path.exists(raw_path) and os.path.getsize(raw_path) > 20000:
            print(f"[HF CACHE] {fname} already downloaded", flush=True)
            continue
        if fname in cache and cache[fname].get("request_id"):
            print(f"[HF RESUME] {fname} rid={cache[fname]['request_id']}", flush=True)
            continue
        ref_url = ref_urls.get(job["ref_file"])
        if not ref_url:
            print(f"[HF SKIP] {fname} missing uploaded ref_url", flush=True)
            continue

        payload = {
            "prompt": job["prompt"],
            "image_urls": [ref_url],
            "aspect_ratio": "16:9",
            "resolution": "1k",
        }
        try:
            st, res = hf_post(key, "/bytedance/seedream/v5.0/pro/edit", payload, idem=str(uuid.uuid4()))
            if st != 200 or not isinstance(res, dict) or not res.get("request_id"):
                print(f"[HF ERR SUBMIT] {fname}: HTTP {st}", flush=True)
                continue
            cache[fname] = {
                "request_id": res["request_id"],
                "status": res.get("status"),
                "ref_file": job["ref_file"],
            }
            save_cache(cache)
            print(f"[HF SUBMIT] {fname} -> {res['request_id']}", flush=True)
        except Exception as e:
            print(f"[HF ERR SUBMIT] {fname}: {type(e).__name__}", flush=True)

    def poll_and_download(job):
        fname = job["filename"]
        raw_path = os.path.join(HF_RAW_DIR, f"{os.path.splitext(fname)[0]}.png")
        if os.path.exists(raw_path) and os.path.getsize(raw_path) > 20000:
            return (fname, True, raw_path)
        rid = cache.get(fname, {}).get("request_id")
        if not rid:
            return (fname, False, "no request_id")
        for _ in range(90):
            try:
                sres = hf_get(key, f"/requests/{rid}/status")
                st = sres.get("status")
                if st == "completed":
                    imgs = sres.get("images") or sres.get("output", {}).get("images") or []
                    if not imgs:
                        return (fname, False, "no images in result")
                    url = imgs[0]["url"] if isinstance(imgs[0], dict) else imgs[0]
                    urllib.request.urlretrieve(url, raw_path)
                    cache[fname]["status"] = "completed"
                    return (fname, True, raw_path)
                if st in ("failed", "nsfw", "canceled"):
                    cache[fname]["status"] = st
                    return (fname, False, f"status={st}")
            except Exception as e:
                # Transient network error: keep polling until timeout
                pass
            time.sleep(2.5)
        return (fname, False, "timeout")

    with ThreadPoolExecutor(max_workers=4) as ex:
        futs = {ex.submit(poll_and_download, job): job for job in HF_JOBS}
        for fut in as_completed(futs):
            job = futs[fut]
            fname, ok, info = fut.result()
            out_path = os.path.join(OUT_DIR, fname)
            if ok:
                im = Image.open(info).convert("RGB").resize((800, 450), Image.LANCZOS)
                im.save(out_path, "JPEG", quality=85, optimize=True)
                print(f"[HF SAVED] {fname} (800x450, {os.path.getsize(out_path)/1024.0:.1f} KB)", flush=True)
            else:
                print(f"[HF FALLBACK] {fname} ({info}) -> generating Pillow fallback", flush=True)
                ref_path = os.path.join(OUT_DIR, job["ref_file"])
                make_pillow_fallback(ref_path, out_path, job["fallback_tint"])
                print(f"[HF FALLBACK] Saved {fname} (800x450, {os.path.getsize(out_path)/1024.0:.1f} KB)", flush=True)
    save_cache(cache)


def report_summary():
    files = sorted(f for f in os.listdir(OUT_DIR) if f.lower().endswith((".jpg", ".jpeg", ".png")))
    total_bytes = 0
    print("\n=== public/textures/itinerary/ Asset Summary ===", flush=True)
    for f in files:
        p = os.path.join(OUT_DIR, f)
        sz = os.path.getsize(p)
        total_bytes += sz
        with Image.open(p) as im:
            w, h = im.size
        print(f"  {f:<24s} {w}x{h}  {sz:7d} B  ({sz/1024.0:6.1f} KB)", flush=True)
    total_mb = total_bytes / (1024.0 * 1024.0)
    print(f"Total files: {len(files)} | Total size: {total_bytes} B ({total_mb:.3f} MB)", flush=True)
    if total_bytes >= 2_500_000:
        print("WARNING: Total directory size >= 2.5 MB!", file=sys.stderr, flush=True)


def main():
    parser = argparse.ArgumentParser(description="Generate GTA: Rimavská Sobota itinerary graphics.")
    parser.add_argument("--only-3d", action="store_true", help="Only render the 13 3D in-engine thumbnails.")
    parser.add_argument("--only-hf", action="store_true", help="Only generate the 4 Higgsfield banners.")
    args = parser.parse_args()

    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(SCRATCH_DIR, exist_ok=True)

    run_3d = not args.only_hf
    run_hf = not args.only_3d

    if run_3d:
        dem = DemField(DEM_PATH)
        render_3d_thumbnails(dem)

    if run_hf:
        generate_hf_banners()

    report_summary()


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"[FATAL] {type(exc).__name__}: {exc}", file=sys.stderr, flush=True)
        os._exit(1)
    os._exit(0)
