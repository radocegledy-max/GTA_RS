#!/usr/bin/env python3
"""
Higgsfield Cloud Photorealistic PBR Material Studio for GTA: Rimavská Sobota (v21).
Uses real 2026 Rimavská Sobota 3D scan photos (RS_notebook) as reference images into
Higgsfield Cloud (bytedance/seedream/v5.0/pro/edit) to synthesize a cohesive,
orthographic, seamless photorealistic PBR material suite + Sobel normal maps.
"""
import os
import sys
import json
import time
import uuid
import urllib.request
import urllib.error
from concurrent.futures import ThreadPoolExecutor, as_completed
import numpy as np
from PIL import Image, ImageFilter

KEY = os.environ.get("HIGGSFIELD_API_KEY") or os.environ.get("HF_KEY") or ""
if not KEY:
    print("ERROR: HIGGSFIELD_API_KEY not set in environment!", file=sys.stderr)
    sys.exit(1)

SCRATCH_HF = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/97663706-ca5d-4e55-80aa-3cd9c5bac5cd/scratch/hf_pbr"
REF_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/97663706-ca5d-4e55-80aa-3cd9c5bac5cd/scratch/rs_scan_inspect/real_refs"
TEX_OUT = "/home/antigravity/gta-rimavska-sobota/public/textures"
CACHE_FILE = os.path.join(SCRATCH_HF, "requests_cache.json")
os.makedirs(SCRATCH_HF, exist_ok=True)
os.makedirs(TEX_OUT, exist_ok=True)

REF_KANCEL = os.path.join(REF_DIR, "kancel2_1_1777966944.595260_2.jpg")
REF_ALIZE = os.path.join(REF_DIR, "alize_0_1777539005.904412_1.jpg")
REF_LIDL = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/97663706-ca5d-4e55-80aa-3cd9c5bac5cd/scratch/rs_scan_inspect/sample_cam0.jpg"

def hf_post(path, payload, idem=None):
    headers = {"Authorization": f"Key {KEY}", "Content-Type": "application/json"}
    if idem:
        headers["Idempotency-Key"] = idem
    req = urllib.request.Request(
        f"https://api.higgsfield.ai{path}",
        data=json.dumps(payload).encode(),
        headers=headers,
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()

def hf_get(path):
    req = urllib.request.Request(
        f"https://api.higgsfield.ai{path}",
        headers={"Authorization": f"Key {KEY}"},
    )
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read().decode())

def upload_ref(local_path):
    st, ticket = hf_post("/files/generate-upload-url", {"content_type": "image/jpeg"})
    if st != 200:
        raise RuntimeError(f"Upload ticket failed ({st}): {ticket}")
    data = open(local_path, "rb").read()
    put_req = urllib.request.Request(
        ticket["upload_url"],
        data=data,
        headers=ticket["upload_headers"],
        method="PUT",
    )
    with urllib.request.urlopen(put_req, timeout=60) as r:
        if r.status not in (200, 204):
            raise RuntimeError(f"S3 PUT failed: {r.status}")
    return ticket["public_url"]

def make_seamless(img_pil, blend=64):
    """Apply subtle mirror-blended edge wrap so repeating tile surfaces have zero visible seams."""
    arr = np.array(img_pil, dtype=np.float32)
    h, w, c = arr.shape
    # Shift by half width/height and smoothly blend the center cross seam using alpha feathering
    rolled = np.roll(np.roll(arr, h // 2, axis=0), w // 2, axis=1)
    y = np.linspace(-1, 1, h)[:, None]
    x = np.linspace(-1, 1, w)[None, :]
    # Diamond/radial mask: 1 at center (original), 0 near borders (rolled)
    wx = np.clip((1.0 - np.abs(x)) / 0.22, 0.0, 1.0)
    wy = np.clip((1.0 - np.abs(y)) / 0.22, 0.0, 1.0)
    mask = (wx * wy)[:, :, None]
    # Smoothstep
    mask = mask * mask * (3.0 - 2.0 * mask)
    blended = arr * mask + rolled * (1.0 - mask)
    return Image.fromarray(np.clip(blended, 0, 255).astype(np.uint8))

def generate_normal_map(img_pil, strength=2.6):
    """Derive crisp tangent-space RGB normal map from albedo luminance via Sobel gradients."""
    gray = np.array(img_pil.convert("L"), dtype=np.float32) / 255.0
    # Periodic (wrapped) finite differences for seamless normal map!
    gx = (
        np.roll(gray, -1, axis=1) - np.roll(gray, 1, axis=1)
    ) * 0.5
    gy = (
        np.roll(gray, -1, axis=0) - np.roll(gray, 1, axis=0)
    ) * 0.5
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(gray)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    r = np.clip((nx / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    g = np.clip((ny / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    b = np.clip((nz / norm * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    return Image.fromarray(np.stack([r, g, b], axis=-1), mode="RGB")

JOBS = [
    {
        "name": "T_HF_Shopfront_Interior",
        "ref": "kancel",
        "tile": False,
        "normal": False,
        "prompt": (
            "Photorealistic orthographic straight-on front architectural texture of a charming Central-European downtown "
            "boutique and cafe glazed shopfront display window, inspired by Slovak historic town squares. "
            "Dark charcoal-wood outer frame filling 100% of the square frame edge to edge, large clear glass pane with "
            "subtle bright daytime sky reflection across the upper glass and warm golden amber-lit cozy European shop interior "
            "visible behind the glass (softly blurred wooden shelves, warm pendant lamps, coffee cups, books). "
            "Zero people, zero cars, zero text, zero exterior wall border, perfectly flat straight-on elevation, ultra crisp game texture."
        ),
    },
    {
        "name": "T_HF_ShopDoor_Historic",
        "ref": "kancel",
        "tile": False,
        "normal": False,
        "prompt": (
            "Photorealistic orthographic straight-on front view texture of a Central-European historic townhouse glazed double wooden "
            "shop entrance door, dark espresso oak wood framing with brushed brass vertical handles and recessed lower wooden kick panels, "
            "upper two-thirds large clear glass panels with realistic sky reflection and warm amber-lit shop foyer visible inside. "
            "Filling 100% of the square frame edge to edge, zero perspective distortion, zero exterior plaster border, even daylight, ultra crisp PBR texture."
        ),
    },
    {
        "name": "T_HF_Window_Modern",
        "ref": "alize",
        "tile": False,
        "normal": False,
        "prompt": (
            "Photorealistic orthographic straight-on front view texture of a single modern Slovak apartment white PVC double-pane window "
            "inspired by the renovated apartment windows in the reference photo. Crisp white vinyl frame with center vertical mullion filling "
            "100% of the square frame edge to edge, realistic reflective glass showing clear daytime blue sky gradient reflection and softly visible "
            "shaded residential interior with light horizontal blinds. Zero exterior plaster border, zero perspective tilt, ultra sharp game PBR texture."
        ),
    },
    {
        "name": "T_HF_Plaster_Stucco",
        "ref": "kancel",
        "tile": True,
        "normal": True,
        "norm_strength": 2.4,
        "prompt": (
            "Seamless tileable orthographic close-up PBR albedo texture of bright warm off-white Central-European weathered baroque lime stucco "
            "plaster wall inspired by the textured Slovak building facade plaster in the reference photo. Uniform bright ivory-cream tone (#f0ede6) "
            "with authentic fine mineral brizolit grain, subtle artisanal trowel texture and very gentle natural weathering. "
            "100% flat even diffused overcast lighting with zero directional shadows, zero windows, zero pipes, zero borders, pure tileable wall surface."
        ),
    },
    {
        "name": "T_HF_Plinth_Stone",
        "ref": "kancel",
        "tile": True,
        "normal": True,
        "norm_strength": 3.4,
        "prompt": (
            "Seamless tileable orthographic straight-on PBR albedo texture of Central-European historic dressed ashlar grey-taupe granite and limestone "
            "building foundation plinth blocks. Clean horizontal courses of weathered rectangular cut stone masonry with recessed mortar joints and "
            "natural stone mineral speckle. Even diffused flat daylight, zero perspective tilt, zero directional shadows, pure seamless architectural stone."
        ),
    },
    {
        "name": "T_HF_Roof_Terracotta",
        "ref": "lidl",
        "tile": True,
        "normal": True,
        "norm_strength": 3.8,
        "prompt": (
            "Seamless tileable orthographic straight-on PBR albedo texture of classic Central-European Slovak clay red-terracotta interlocking roof tiles "
            "(Bramac / Tondach style) seen strictly perpendicular to the roof surface. Rich warm terracotta-red ceramic tiles with natural subtle tile-to-tile "
            "color variation, crisp horizontal overlapping courses, gentle realistic patina. Even flat diffused daylight, zero chimneys, zero sky, pure seamless tileable roof."
        ),
    },
    {
        "name": "T_HF_Roof_Slate",
        "ref": "lidl",
        "tile": True,
        "normal": True,
        "norm_strength": 3.4,
        "prompt": (
            "Seamless tileable orthographic straight-on PBR albedo texture of weathered medium-dark charcoal slate and anthracite ceramic European roof tiles "
            "seen strictly perpendicular to the roof slope. Crisp overlapping horizontal rectangular slate tiles with subtle cool grey-blue mineral variation "
            "and delicate weathered edges so every tile row reads clearly in daylight. Even diffused lighting, zero sky, zero ridges, pure seamless roof texture."
        ),
    },
    {
        "name": "T_HF_Asphalt_Road",
        "ref": "kancel",
        "tile": True,
        "normal": True,
        "norm_strength": 3.0,
        "prompt": (
            "Seamless tileable top-down orthographic 90-degree bird's-eye PBR albedo texture of real Slovak weathered medium-grey asphalt city road "
            "matching the exact asphalt aggregate and tone in the bottom of the reference photo. Realistic fine crushed granite aggregate pebbles, "
            "subtle micro-texture and very light natural road wear. Strictly uniform flat diffused overcast lighting, zero shadows, zero painted lines, "
            "zero curbs, zero leaves, pure seamless asphalt surface."
        ),
    },
    {
        "name": "T_HF_Sidewalk_Paver",
        "ref": "kancel",
        "tile": True,
        "normal": True,
        "norm_strength": 3.2,
        "prompt": (
            "Seamless tileable top-down orthographic 90-degree bird's-eye PBR albedo texture of real Slovak light-grey interlocking concrete sidewalk "
            "paving blocks (zamkova dlazba) matching the exact sidewalk pavers in the reference photo. Crisp interlocking modular concrete blocks with "
            "fine sand-filled joints and natural matte concrete grain. Flat even diffused overcast daylight, zero shadows, zero grass, zero curbs, pure seamless paving."
        ),
    },
    {
        "name": "T_HF_Square_Granite",
        "ref": "kancel",
        "tile": True,
        "normal": True,
        "norm_strength": 3.0,
        "prompt": (
            "Seamless tileable top-down orthographic 90-degree bird's-eye PBR albedo texture of an elegant Central-European historic town square "
            "pedestrian plaza paved in crisp light silver-grey sawn granite flagstones with fine clean stone joints and natural speckled mineral grain. "
            "Flat even diffused daylight, zero directional shadows, zero benches, zero leaves, ultra sharp architectural paving PBR texture."
        ),
    },
    {
        "name": "T_HF_Grass_Meadow",
        "ref": "kancel",
        "tile": True,
        "normal": True,
        "norm_strength": 2.4,
        "prompt": (
            "Seamless tileable top-down orthographic 90-degree bird's-eye PBR albedo texture of lush spring Central-European urban park grass "
            "matching the natural green grass blades and subtle tiny white daisies in the reference photo. Rich varied fresh meadow greens with fine grass blades "
            "and dark soil micro-depth. Strictly flat even overcast daylight, zero cast shadows, zero asphalt, zero curbs, pure seamless grass surface."
        ),
    },
]

def main():
    cache = json.load(open(CACHE_FILE)) if os.path.exists(CACHE_FILE) else {}

    # Also copy already-generated T_HF_Window_Historic.jpg from scratch/hf_pbr -> public/textures!
    existing_win = os.path.join(SCRATCH_HF, "T_HF_Window_Historic.jpg")
    if os.path.exists(existing_win):
        im = Image.open(existing_win).convert("RGB").resize((512, 512), Image.LANCZOS)
        im.save(os.path.join(TEX_OUT, "T_HF_Window_Historic.jpg"), "JPEG", quality=88, optimize=True)
        print("[OK] Installed T_HF_Window_Historic.jpg (512x512)")

    # Upload 3 reference images once
    refs = {}
    for k, path in [("kancel", REF_KANCEL), ("alize", REF_ALIZE), ("lidl", REF_LIDL)]:
        print(f"[UPLOAD] {k} <- {os.path.basename(path)}", flush=True)
        refs[k] = upload_ref(path)

    # Submit all missing jobs (writing request_id to cache BEFORE polling!)
    for job in JOBS:
        name = job["name"]
        raw_out = os.path.join(SCRATCH_HF, f"{name}.png")
        if os.path.exists(raw_out) and os.path.getsize(raw_out) > 20000:
            print(f"[CACHE] {name} already downloaded", flush=True)
            continue
        if name in cache and cache[name].get("request_id"):
            print(f"[RESUME] {name} rid={cache[name]['request_id']}", flush=True)
            continue
        payload = {
            "prompt": job["prompt"],
            "image_urls": [refs[job["ref"]]],
            "aspect_ratio": "1:1",
            "resolution": "1k",
        }
        st, res = hf_post("/bytedance/seedream/v5.0/pro/edit", payload, idem=str(uuid.uuid4()))
        if st != 200 or not isinstance(res, dict) or not res.get("request_id"):
            print(f"[ERR SUBMIT] {name}: {st} {res}", flush=True)
            continue
        cache[name] = {"request_id": res["request_id"], "status": res.get("status")}
        with open(CACHE_FILE, "w") as f:
            json.dump(cache, f, indent=2)
        print(f"[SUBMIT] {name} -> {res['request_id']}", flush=True)

    # Poll all pending jobs in parallel!
    def wait_and_download(job):
        name = job["name"]
        raw_out = os.path.join(SCRATCH_HF, f"{name}.png")
        if os.path.exists(raw_out) and os.path.getsize(raw_out) > 20000:
            return (name, True, raw_out)
        rid = cache.get(name, {}).get("request_id")
        if not rid:
            return (name, False, "no request_id")
        for _ in range(90):
            sres = hf_get(f"/requests/{rid}/status")
            st = sres.get("status")
            if st == "completed":
                imgs = sres.get("images") or sres.get("output", {}).get("images") or []
                if not imgs:
                    return (name, False, "no images in result")
                url = imgs[0]["url"] if isinstance(imgs[0], dict) else imgs[0]
                urllib.request.urlretrieve(url, raw_out)
                return (name, True, raw_out)
            elif st in ("failed", "nsfw", "canceled"):
                return (name, False, f"status={st}")
            time.sleep(2.5)
        return (name, False, "timeout")

    with ThreadPoolExecutor(max_workers=6) as ex:
        futs = {ex.submit(wait_and_download, j): j for j in JOBS}
        for fut in as_completed(futs):
            j = futs[fut]
            name, ok, info = fut.result()
            if not ok:
                print(f"[FAIL] {name}: {info}", flush=True)
                continue
            im = Image.open(info).convert("RGB")
            sz = 1024 if j["tile"] else 512
            im = im.resize((sz, sz), Image.LANCZOS)
            if j["tile"]:
                im = make_seamless(im)
            out_jpg = os.path.join(TEX_OUT, f"{name}.jpg")
            im.save(out_jpg, "JPEG", quality=88, optimize=True)
            print(f"[SAVED] {name}.jpg ({sz}x{sz}, {os.path.getsize(out_jpg)//1024}KB)", flush=True)
            if j.get("normal"):
                nm = generate_normal_map(im, strength=j.get("norm_strength", 2.8))
                out_n = os.path.join(TEX_OUT, f"{name}_N.jpg")
                nm.save(out_n, "JPEG", quality=84, optimize=True)
                print(f"[SAVED] {name}_N.jpg ({os.path.getsize(out_n)//1024}KB)", flush=True)

    print("ALL HIGGSFIELD PBR TEXTURES DONE!", flush=True)

if __name__ == "__main__":
    main()
