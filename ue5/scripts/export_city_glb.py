#!/usr/bin/env python3
"""
GTA: Rimavská Sobota — UE5 Edition
Zero-dependency Python glTF 2.0 (.glb) City Mesh Exporter.
Produces terrain-conforming, metric-UV (1 UV = 4m), multi-material .glb layers
in standard glTF meters (Y-up), which Unreal Engine 5 Interchange imports at
exact 1:1 metric scale (Z-up, 1 unit = 1 cm) with Nanite support.
"""

import json
import math
import os
import struct

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OSM_PATH = os.path.join(ROOT, "public", "data", "rimavska-sobota-osm.json")
META_PATH = os.path.join(ROOT, "ue5", "GIS_Data", "terrain_metadata.json")
OUT_DIR = os.path.join(ROOT, "ue5", "Assets", "City")
os.makedirs(OUT_DIR, exist_ok=True)


class DemSampler:
    def __init__(self, meta):
        sg = meta["dem_subgrid"]
        self.res = sg["res"]
        self.span = sg["span_m"]
        self.half = self.span / 2.0
        self.grid = sg["values_rel_m"]

    def height_at(self, x_m, z_m):
        u = (x_m + self.half) / self.span * (self.res - 1)
        v = (z_m + self.half) / self.span * (self.res - 1)
        c0 = max(0, min(self.res - 2, int(math.floor(u))))
        r0 = max(0, min(self.res - 2, int(math.floor(v))))
        wx = max(0.0, min(1.0, u - c0))
        wz = max(0.0, min(1.0, v - r0))
        h00 = self.grid[r0][c0]
        h10 = self.grid[r0][c0 + 1]
        h01 = self.grid[r0 + 1][c0]
        h11 = self.grid[r0 + 1][c0 + 1]
        return (h00 * (1 - wx) + h10 * wx) * (1 - wz) + (h01 * (1 - wx) + h11 * wx) * wz


class MeshBuilder:
    """Collects indexed triangles grouped by material name and writes valid binary glTF 2.0 (.glb)."""

    def __init__(self, name):
        self.name = name
        self.materials = {}  # mat_name -> (rgba, roughness, metallic)
        self.buckets = {}    # mat_name -> {'pos': [], 'nrm': [], 'uv': [], 'idx': []}

    def define_material(self, mat_name, base_rgba, roughness=0.82, metallic=0.0):
        self.materials[mat_name] = (base_rgba, roughness, metallic)
        if mat_name not in self.buckets:
            self.buckets[mat_name] = {"pos": [], "nrm": [], "uv": [], "idx": []}

    def _bucket(self, mat_name):
        if mat_name not in self.buckets:
            self.define_material(mat_name, (0.78, 0.76, 0.72, 1.0))
        return self.buckets[mat_name]

    def add_quad(self, mat_name, p0, p1, p2, p3, uv0, uv1, uv2, uv3, normal=None):
        """Adds CCW quad (p0, p1, p2, p3) in glTF coords (x, y_up, z)."""
        if normal is None:
            ux, uy, uz = p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]
            vx, vy, vz = p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]
            nx = uy * vz - uz * vy
            ny = uz * vx - ux * vz
            nz = ux * vy - uy * vx
            ln = math.sqrt(nx * nx + ny * ny + nz * nz)
            if ln < 1e-7:
                return
            normal = (nx / ln, ny / ln, nz / ln)
        b = self._bucket(mat_name)
        base = len(b["pos"]) // 3
        for p, uv in ((p0, uv0), (p1, uv1), (p2, uv2), (p3, uv3)):
            b["pos"].extend(p)
            b["nrm"].extend(normal)
            b["uv"].extend(uv)
        b["idx"].extend((base, base + 1, base + 2, base, base + 2, base + 3))

    def add_tri(self, mat_name, p0, p1, p2, uv0, uv1, uv2, normal=None):
        if normal is None:
            ux, uy, uz = p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]
            vx, vy, vz = p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]
            nx = uy * vz - uz * vy
            ny = uz * vx - ux * vz
            nz = ux * vy - uy * vx
            ln = math.sqrt(nx * nx + ny * ny + nz * nz)
            if ln < 1e-7:
                return
            normal = (nx / ln, ny / ln, nz / ln)
        b = self._bucket(mat_name)
        base = len(b["pos"]) // 3
        for p, uv in ((p0, uv0), (p1, uv1), (p2, uv2)):
            b["pos"].extend(p)
            b["nrm"].extend(normal)
            b["uv"].extend(uv)
        b["idx"].extend((base, base + 1, base + 2))

    def add_box(self, mat_name, cx, cy, cz, sx, sy, sz, rot_y=0.0, uv_scale=4.0):
        hx, hy, hz = sx / 2.0, sy / 2.0, sz / 2.0
        cr, sr = math.cos(rot_y), math.sin(rot_y)

        def xform(lx, ly, lz):
            rx = lx * cr - lz * sr
            rz = lx * sr + lz * cr
            return (cx + rx, cy + ly, cz + rz)

        # 6 faces CCW from outside
        faces = [
            # Front (+Z)
            ((-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz), sx, sy),
            # Back (-Z)
            ((hx, -hy, -hz), (-hx, -hy, -hz), (-hx, hy, -hz), (hx, hy, -hz), sx, sy),
            # Right (+X)
            ((hx, -hy, hz), (hx, -hy, -hz), (hx, hy, -hz), (hx, hy, hz), sz, sy),
            # Left (-X)
            ((-hx, -hy, -hz), (-hx, -hy, hz), (-hx, hy, hz), (-hx, hy, -hz), sz, sy),
            # Top (+Y)
            ((-hx, hy, hz), (hx, hy, hz), (hx, hy, -hz), (-hx, hy, -hz), sx, sz),
            # Bottom (-Y)
            ((-hx, -hy, -hz), (hx, -hy, -hz), (hx, -hy, hz), (-hx, -hy, hz), sx, sz),
        ]
        for a, b, c, d, w, h in faces:
            self.add_quad(
                mat_name, xform(*a), xform(*b), xform(*c), xform(*d),
                (0.0, 0.0), (w / uv_scale, 0.0), (w / uv_scale, h / uv_scale), (0.0, h / uv_scale)
            )

    def add_cylinder(self, mat_name, cx, y0, cz, r0, r1, height, segs=12, cap_top=True):
        y1 = y0 + height
        ring0, ring1 = [], []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            ca, sa = math.cos(a), math.sin(a)
            ring0.append((cx + r0 * ca, y0, cz + r0 * sa))
            ring1.append((cx + r1 * ca, y1, cz + r1 * sa))
        for i in range(segs):
            j = (i + 1) % segs
            u0, u1 = i / segs * 2.0, (i + 1) / segs * 2.0
            self.add_quad(mat_name, ring0[j], ring0[i], ring1[i], ring1[j], (u1, 0), (u0, 0), (u0, height / 4.0), (u1, height / 4.0))
        if cap_top and r1 > 0.01:
            top_c = (cx, y1, cz)
            for i in range(segs):
                j = (i + 1) % segs
                self.add_tri(mat_name, top_c, ring1[j], ring1[i], (0.5, 0.5), (1, 0), (0, 0), (0, 1, 0))

    def save_glb(self, out_path):
        bin_blob = bytearray()
        buffer_views = []
        accessors = []
        materials_gltf = []
        mat_index = {}
        primitives = []

        def append_bytes(raw, target=None):
            # 4-byte alignment required by glTF 2.0
            while len(bin_blob) % 4 != 0:
                bin_blob.append(0)
            offset = len(bin_blob)
            bin_blob.extend(raw)
            bv = {"buffer": 0, "byteOffset": offset, "byteLength": len(raw)}
            if target is not None:
                bv["target"] = target
            idx = len(buffer_views)
            buffer_views.append(bv)
            return idx

        total_tris = 0
        for mname, b in self.buckets.items():
            if not b["idx"]:
                continue
            rgba, rough, metal = self.materials.get(mname, ((0.78, 0.76, 0.72, 1.0), 0.85, 0.0))
            if mname not in mat_index:
                mat_index[mname] = len(materials_gltf)
                materials_gltf.append({
                    "name": mname,
                    "pbrMetallicRoughness": {
                        "baseColorFactor": list(rgba),
                        "roughnessFactor": rough,
                        "metallicFactor": metal,
                    },
                    "doubleSided": False,
                })

            pos = b["pos"]
            nrm = b["nrm"]
            uv = b["uv"]
            ind = b["idx"]
            vcount = len(pos) // 3
            total_tris += len(ind) // 3

            # Compute exact AABB min/max for POSITION accessor
            xs = pos[0::3]
            ys = pos[1::3]
            zs = pos[2::3]
            pmin = [min(xs), min(ys), min(zs)]
            pmax = [max(xs), max(ys), max(zs)]

            pos_bytes = struct.pack(f"<{len(pos)}f", *pos)
            nrm_bytes = struct.pack(f"<{len(nrm)}f", *nrm)
            uv_bytes = struct.pack(f"<{len(uv)}f", *uv)
            ind_bytes = struct.pack(f"<{len(ind)}I", *ind)

            bv_pos = append_bytes(pos_bytes, 34962)
            bv_nrm = append_bytes(nrm_bytes, 34962)
            bv_uv = append_bytes(uv_bytes, 34962)
            bv_ind = append_bytes(ind_bytes, 34963)

            acc_pos = len(accessors)
            accessors.append({"bufferView": bv_pos, "componentType": 5126, "count": vcount, "type": "VEC3", "min": pmin, "max": pmax})
            acc_nrm = len(accessors)
            accessors.append({"bufferView": bv_nrm, "componentType": 5126, "count": vcount, "type": "VEC3"})
            acc_uv = len(accessors)
            accessors.append({"bufferView": bv_uv, "componentType": 5126, "count": vcount, "type": "VEC2"})
            acc_ind = len(accessors)
            accessors.append({"bufferView": bv_ind, "componentType": 5125, "count": len(ind), "type": "SCALAR"})

            primitives.append({
                "attributes": {"POSITION": acc_pos, "NORMAL": acc_nrm, "TEXCOORD_0": acc_uv},
                "indices": acc_ind,
                "material": mat_index[mname],
            })

        if not primitives:
            print(f"[GLB] Skipped empty mesh {self.name}")
            return

        while len(bin_blob) % 4 != 0:
            bin_blob.append(0)

        gltf = {
            "asset": {"version": "2.0", "generator": "GTA-RimavskaSobota-UE5-Exporter"},
            "scene": 0,
            "scenes": [{"name": self.name, "nodes": [0]}],
            "nodes": [{"name": self.name, "mesh": 0}],
            "meshes": [{"name": self.name, "primitives": primitives}],
            "materials": materials_gltf,
            "accessors": accessors,
            "bufferViews": buffer_views,
            "buffers": [{"byteLength": len(bin_blob)}],
        }
        json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
        while len(json_bytes) % 4 != 0:
            json_bytes += b" "

        total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_blob)
        with open(out_path, "wb") as f:
            f.write(struct.pack("<III", 0x46546C67, 2, total_len))
            f.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))
            f.write(json_bytes)
            f.write(struct.pack("<II", len(bin_blob), 0x004E4942))
            f.write(bin_blob)

        kb = os.path.getsize(out_path) // 1024
        print(f"[GLB] {os.path.basename(out_path):32s} -> {total_tris:7d} tris, {len(materials_gltf)} mats, {kb:5d} KB")


def poly_signed_area_xz(pts):
    area = 0.0
    n = len(pts)
    for i in range(n):
        x1, z1 = pts[i]
        x2, z2 = pts[(i + 1) % n]
        area += x1 * z2 - x2 * z1
    return 0.5 * area


def triangulate_polygon_xz(pts):
    """Simple ear-clipping triangulation for CCW polygon in (x, -z) / CW in (x, z)."""
    n = len(pts)
    if n < 3:
        return []
    # Work in standard 2D (x, y) where y = -z so CCW matches upward normal (+Y in glTF)
    poly = [(p[0], -p[1]) for p in pts]
    # Ensure CCW in (x, y)
    area = 0.0
    for i in range(n):
        j = (i + 1) % n
        area += poly[i][0] * poly[j][1] - poly[j][0] * poly[i][1]
    idxs = list(range(n))
    if area < 0:
        idxs.reverse()

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    def pt_in_tri(p, a, b, c):
        c1 = cross(a, b, p)
        c2 = cross(b, c, p)
        c3 = cross(c, a, p)
        return c1 >= -1e-6 and c2 >= -1e-6 and c3 >= -1e-6

    tris = []
    guard = n * 4
    while len(idxs) > 3 and guard > 0:
        guard -= 1
        ear_found = False
        m = len(idxs)
        for i in range(m):
            ia, ib, ic = idxs[(i - 1) % m], idxs[i], idxs[(i + 1) % m]
            a, b, c = poly[ia], poly[ib], poly[ic]
            if cross(a, b, c) <= 1e-6:
                continue
            inside = False
            for k in range(m):
                ik = idxs[k]
                if ik in (ia, ib, ic):
                    continue
                if pt_in_tri(poly[ik], a, b, c):
                    inside = True
                    break
            if not inside:
                tris.append((ia, ib, ic))
                idxs.pop(i)
                ear_found = True
                break
        if not ear_found:
            break
    if len(idxs) == 3:
        tris.append((idxs[0], idxs[1], idxs[2]))
    return tris


def add_building(mb, pts, h_m, dem, wall_mat, roof_mat, plinth_mat, pitched=False, parapet=False):
    if len(pts) < 3:
        return
    # Remove duplicate closing point
    if abs(pts[0][0] - pts[-1][0]) < 1e-3 and abs(pts[0][1] - pts[-1][1]) < 1e-3:
        pts = pts[:-1]
    if len(pts) < 3:
        return

    # Orient polygon so outward normal faces outside in glTF (X right, Y up, Z south)
    # In XZ plane, signed area > 0 means CW when viewed from +Y; flip so p[i]->p[i+1] has outward right normal
    if poly_signed_area_xz(pts) < 0:
        pts = list(reversed(pts))

    cx = sum(p[0] for p in pts) / len(pts)
    cz = sum(p[1] for p in pts) / len(pts)
    if abs(cx) > 2000 or abs(cz) > 2000:
        return

    ground_ys = [dem.height_at(p[0], p[1]) for p in pts]
    y_base = min(ground_ys) - 2.5  # Deep skirt so building never floats on sloped terrain
    y_plinth = max(ground_ys) + min(1.1, h_m * 0.16)
    y_top = max(ground_ys) + max(3.2, h_m)

    n = len(pts)
    u_accum = 0.0
    for i in range(n):
        x0, z0 = pts[i]
        x1, z1 = pts[(i + 1) % n]
        dx, dz = x1 - x0, z1 - z0
        seg = math.hypot(dx, dz)
        if seg < 0.2:
            continue
        # With positive signed area in XZ, outward normal is (dz/seg, 0, -dx/seg)
        nx, nz = dz / seg, -dx / seg
        nrm = (nx, 0.0, nz)
        u0 = u_accum / 4.0
        u1 = (u_accum + seg) / 4.0
        u_accum += seg

        # Plinth / foundation wall (CCW seen from outside: p0_bot -> p1_bot -> p1_top -> p0_top)
        mb.add_quad(
            plinth_mat,
            (x0, y_base, z0), (x1, y_base, z1), (x1, y_plinth, z1), (x0, y_plinth, z0),
            (u0, 0.0), (u1, 0.0), (u1, (y_plinth - y_base) / 4.0), (u0, (y_plinth - y_base) / 4.0),
            normal=nrm,
        )
        # Main facade wall
        mb.add_quad(
            wall_mat,
            (x0, y_plinth, z0), (x1, y_plinth, z1), (x1, y_top, z1), (x0, y_top, z0),
            (u0, 0.0), (u1, 0.0), (u1, (y_top - y_plinth) / 4.0), (u0, (y_top - y_plinth) / 4.0),
            normal=nrm,
        )
        if parapet:
            y_p = y_top + 0.65
            mb.add_quad(
                plinth_mat,
                (x0, y_top, z0), (x1, y_top, z1), (x1, y_p, z1), (x0, y_p, z0),
                (u0, 0.0), (u1, 0.0), (u1, 0.2), (u0, 0.2),
                normal=nrm,
            )

    # Roof geometry
    if pitched and n <= 12:
        ridge_h = min(4.2, max(1.8, h_m * 0.32))
        peak = (cx, y_top + ridge_h, cz)
        for i in range(n):
            x0, z0 = pts[i]
            x1, z1 = pts[(i + 1) % n]
            p0 = (x0, y_top, z0)
            p1 = (x1, y_top, z1)
            seg = math.hypot(x1 - x0, z1 - z0)
            mb.add_tri(roof_mat, p0, p1, peak, (0.0, 0.0), (seg / 3.0, 0.0), (seg / 6.0, ridge_h / 2.0))
    else:
        tris = triangulate_polygon_xz(pts)
        y_roof = y_top + (0.45 if parapet else 0.0)
        for ia, ib, ic in tris:
            a, b, c = pts[ia], pts[ib], pts[ic]
            mb.add_tri(
                roof_mat,
                (a[0], y_roof, a[1]), (b[0], y_roof, b[1]), (c[0], y_roof, c[1]),
                (a[0] / 4.0, a[1] / 4.0), (b[0] / 4.0, b[1] / 4.0), (c[0] / 4.0, c[1] / 4.0),
                normal=(0.0, 1.0, 0.0),
            )
        # Add elevator penthouse box on tall paneláky
        if parapet and h_m >= 15.0:
            mb.add_box(plinth_mat, cx, y_roof + 1.4, cz, 4.2, 2.8, 3.6)


def add_ribbon(mb, pts, width_m, y_offset, dem, mat_name, uv_len=6.0):
    if len(pts) < 2:
        return
    half_w = width_m / 2.0
    v_accum = 0.0
    # Compute smooth mitered left/right edge points
    left_pts, right_pts, vs = [], [], []
    n = len(pts)
    for i in range(n):
        x, z = pts[i]
        if i == 0:
            dx, dz = pts[1][0] - x, pts[1][1] - z
        elif i == n - 1:
            dx, dz = x - pts[n - 2][0], z - pts[n - 2][1]
        else:
            dx, dz = pts[i + 1][0] - pts[i - 1][0], pts[i + 1][1] - pts[i - 1][1]
        ln = math.hypot(dx, dz)
        if ln < 1e-4:
            dx, dz, ln = 1.0, 0.0, 1.0
        # Perpendicular to road tangent in XZ
        px, pz = -dz / ln * half_w, dx / ln * half_w
        if i > 0:
            v_accum += math.hypot(x - pts[i - 1][0], z - pts[i - 1][1])
        lx, lz = x + px, z + pz
        rx, rz = x - px, z - pz
        ly = dem.height_at(lx, lz) + y_offset
        ry = dem.height_at(rx, rz) + y_offset
        left_pts.append((lx, ly, lz))
        right_pts.append((rx, ry, rz))
        vs.append(v_accum / uv_len)

    for i in range(n - 1):
        # Skip segments outside map bounds
        if abs(pts[i][0]) > 2010 or abs(pts[i][1]) > 2010:
            continue
        p0 = left_pts[i]
        p1 = right_pts[i]
        p2 = right_pts[i + 1]
        p3 = left_pts[i + 1]
        v0, v1 = vs[i], vs[i + 1]
        mb.add_quad(mat_name, p0, p1, p2, p3, (0.0, v0), (1.0, v0), (1.0, v1), (0.0, v1), normal=(0.0, 1.0, 0.0))


def build_hero_landmarks(dem):
    mb = MeshBuilder("RS_Landmarks_Hero")
    mb.define_material("M_Landmark_BaroquePlaster", (0.93, 0.87, 0.72, 1.0), 0.78, 0.0)
    mb.define_material("M_Landmark_WhiteTrim", (0.96, 0.95, 0.92, 1.0), 0.65, 0.0)
    mb.define_material("M_Landmark_CopperPatina", (0.28, 0.52, 0.44, 1.0), 0.38, 0.65)
    mb.define_material("M_Landmark_Terracotta", (0.64, 0.28, 0.19, 1.0), 0.82, 0.0)
    mb.define_material("M_Landmark_DarkRoof", (0.22, 0.23, 0.25, 1.0), 0.72, 0.1)
    mb.define_material("M_Landmark_Glass", (0.14, 0.22, 0.30, 1.0), 0.08, 0.15)
    mb.define_material("M_Landmark_GoldCross", (0.92, 0.76, 0.24, 1.0), 0.22, 0.92)
    mb.define_material("M_Landmark_Concrete", (0.68, 0.67, 0.65, 1.0), 0.86, 0.0)

    # 1. Kostol sv. Jána Krstiteľa (Hlavné námestie: -327.6, -100.8)
    kx, kz = -327.6, -100.8
    ky = dem.height_at(kx, kz)
    # Nave
    mb.add_box("M_Landmark_BaroquePlaster", kx, ky + 6.5, kz, 16.0, 15.0, 32.0, rot_y=0.12)
    mb.add_box("M_Landmark_WhiteTrim", kx, ky + 14.3, kz, 16.8, 0.8, 32.8, rot_y=0.12)
    # Pitched nave roof (stepped gable approximation)
    mb.add_box("M_Landmark_Terracotta", kx, ky + 16.5, kz, 14.0, 3.6, 31.0, rot_y=0.12)
    mb.add_box("M_Landmark_Terracotta", kx, ky + 19.2, kz, 8.5, 2.4, 30.0, rot_y=0.12)
    # Bell tower at front
    tx, tz = kx + 1.5, kz + 14.2
    mb.add_box("M_Landmark_BaroquePlaster", tx, ky + 15.0, tz, 7.2, 32.0, 7.2, rot_y=0.12)
    mb.add_box("M_Landmark_WhiteTrim", tx, ky + 31.2, tz, 7.9, 0.9, 7.9, rot_y=0.12)
    # Baroque copper onion dome + lantern + cross
    mb.add_cylinder("M_Landmark_CopperPatina", tx, ky + 31.6, tz, 3.6, 4.3, 3.2, segs=16)
    mb.add_cylinder("M_Landmark_CopperPatina", tx, ky + 34.8, tz, 4.3, 1.9, 3.4, segs=16)
    mb.add_cylinder("M_Landmark_WhiteTrim", tx, ky + 38.2, tz, 1.7, 1.7, 2.4, segs=12)
    mb.add_cylinder("M_Landmark_CopperPatina", tx, ky + 40.6, tz, 2.0, 0.2, 4.2, segs=12)
    mb.add_box("M_Landmark_GoldCross", tx, ky + 46.2, tz, 0.25, 2.8, 0.25)
    mb.add_box("M_Landmark_GoldCross", tx, ky + 46.8, tz, 1.5, 0.25, 0.25)

    # 2. Reformovaný kostol (-362.7, -14.8)
    rx, rz = -362.7, -14.8
    ry = dem.height_at(rx, rz)
    mb.add_box("M_Landmark_WhiteTrim", rx, ry + 6.0, rz, 14.0, 14.0, 26.0, rot_y=-0.08)
    mb.add_box("M_Landmark_DarkRoof", rx, ry + 14.8, rz, 11.5, 3.6, 25.0, rot_y=-0.08)
    mb.add_box("M_Landmark_WhiteTrim", rx, ry + 13.5, rz - 12.0, 6.2, 29.0, 6.2, rot_y=-0.08)
    mb.add_cylinder("M_Landmark_DarkRoof", rx, ry + 28.0, rz - 12.0, 3.4, 0.15, 11.5, segs=8)

    # 3. Dom Kultúry (-165.3, 102.0) — iconic stepped brutalist cultural house
    dx, dz = -165.3, 102.0
    dy = dem.height_at(dx, dz)
    mb.add_box("M_Landmark_Concrete", dx, dy + 3.5, dz, 42.0, 9.0, 28.0)
    mb.add_box("M_Landmark_Glass", dx, dy + 3.8, dz - 13.6, 36.0, 6.4, 1.2)
    mb.add_box("M_Landmark_WhiteTrim", dx + 4.0, dy + 11.0, dz + 2.0, 24.0, 8.0, 20.0)
    mb.add_box("M_Landmark_DarkRoof", dx + 4.0, dy + 15.3, dz + 2.0, 24.8, 0.7, 20.8)

    # 4. Gemersko-malohontské múzeum (Nám. M. Tompu ~ -260, 240)
    mx, mz = -255.0, 232.0
    my = dem.height_at(mx, mz)
    mb.add_box("M_Landmark_BaroquePlaster", mx, my + 5.5, mz, 36.0, 12.0, 16.0, rot_y=0.05)
    mb.add_box("M_Landmark_WhiteTrim", mx, my + 11.8, mz, 37.0, 0.8, 16.8, rot_y=0.05)
    mb.add_box("M_Landmark_Terracotta", mx, my + 13.8, mz, 34.0, 3.2, 14.5, rot_y=0.05)

    # 5. Zimný štadión (-1433.6, -64.6)
    zx, zz = -1433.6, -64.6
    zy = dem.height_at(zx, zz)
    mb.add_box("M_Landmark_Concrete", zx, zy + 5.0, zz, 64.0, 12.0, 38.0)
    mb.add_box("M_Landmark_DarkRoof", zx, zy + 12.2, zz, 65.0, 2.6, 36.0)

    mb.save_glb(os.path.join(OUT_DIR, "RS_Landmarks_Hero.glb"))


def main():
    with open(OSM_PATH, "r", encoding="utf-8") as f:
        osm = json.load(f)
    with open(META_PATH, "r", encoding="utf-8") as f:
        meta = json.load(f)
    dem = DemSampler(meta)

    # 4 Building category meshes
    mb_hist = MeshBuilder("RS_Buildings_Historic")
    mb_hist.define_material("M_RS_Historic_Plaster_Ochre", (0.89, 0.80, 0.63, 1.0), 0.84, 0.0)
    mb_hist.define_material("M_RS_Historic_Plaster_Cream", (0.93, 0.89, 0.81, 1.0), 0.82, 0.0)
    mb_hist.define_material("M_RS_Historic_Plaster_Terra", (0.83, 0.65, 0.54, 1.0), 0.85, 0.0)
    mb_hist.define_material("M_RS_Stone_Plinth", (0.48, 0.46, 0.44, 1.0), 0.90, 0.0)
    mb_hist.define_material("M_RS_Roof_Terracotta", (0.62, 0.27, 0.19, 1.0), 0.80, 0.0)

    mb_pan = MeshBuilder("RS_Buildings_Panelaky")
    mb_pan.define_material("M_RS_Panelak_Concrete_A", (0.76, 0.75, 0.72, 1.0), 0.86, 0.0)
    mb_pan.define_material("M_RS_Panelak_Renovated_Warm", (0.87, 0.81, 0.68, 1.0), 0.82, 0.0)
    mb_pan.define_material("M_RS_Panelak_Renovated_Sage", (0.74, 0.80, 0.74, 1.0), 0.82, 0.0)
    mb_pan.define_material("M_RS_Concrete_Plinth", (0.45, 0.46, 0.48, 1.0), 0.92, 0.0)
    mb_pan.define_material("M_RS_Roof_Bitumen", (0.24, 0.25, 0.27, 1.0), 0.92, 0.0)

    mb_com = MeshBuilder("RS_Buildings_Commercial")
    mb_com.define_material("M_RS_Commercial_Cladding", (0.82, 0.84, 0.86, 1.0), 0.52, 0.18)
    mb_com.define_material("M_RS_Commercial_Retail", (0.78, 0.24, 0.22, 1.0), 0.55, 0.10)
    mb_com.define_material("M_RS_Commercial_Plinth", (0.36, 0.38, 0.41, 1.0), 0.85, 0.0)
    mb_com.define_material("M_RS_Roof_Gravel", (0.34, 0.35, 0.36, 1.0), 0.94, 0.0)

    mb_res = MeshBuilder("RS_Buildings_Residential")
    mb_res.define_material("M_RS_House_Plaster_A", (0.91, 0.88, 0.82, 1.0), 0.84, 0.0)
    mb_res.define_material("M_RS_House_Plaster_B", (0.86, 0.80, 0.72, 1.0), 0.84, 0.0)
    mb_res.define_material("M_RS_House_Plinth", (0.46, 0.45, 0.44, 1.0), 0.90, 0.0)
    mb_res.define_material("M_RS_Roof_Tile_Red", (0.58, 0.26, 0.18, 1.0), 0.78, 0.0)
    mb_res.define_material("M_RS_Roof_Tile_Slate", (0.28, 0.29, 0.32, 1.0), 0.76, 0.05)

    hist_mats = ["M_RS_Historic_Plaster_Ochre", "M_RS_Historic_Plaster_Cream", "M_RS_Historic_Plaster_Terra"]
    pan_mats = ["M_RS_Panelak_Concrete_A", "M_RS_Panelak_Renovated_Warm", "M_RS_Panelak_Renovated_Sage"]

    for idx, b in enumerate(osm.get("buildings", [])):
        pts = b.get("p", [])
        if len(pts) < 3:
            continue
        cx = sum(p[0] for p in pts) / len(pts)
        cz = sum(p[1] for p in pts) / len(pts)
        h = float(b.get("h") or 7.0)
        btype = (b.get("t") or "").lower()
        name = (b.get("n") or "").lower()

        # Skip rough OSM footprints right on top of sculpted hero churches
        if math.hypot(cx - (-327.6), cz - (-100.8)) < 16 or math.hypot(cx - (-362.7), cz - (-14.8)) < 14:
            continue

        dist_center = math.hypot(cx - (-330.0), cz - (-80.0))

        if btype in ("commercial", "retail", "supermarket", "industrial", "warehouse") or any(
            k in name for k in ("kaufland", "tesco", "jysk", "billa", "lidl", "hypernova")
        ):
            wmat = "M_RS_Commercial_Retail" if any(k in name for k in ("kaufland", "tesco", "billa")) else "M_RS_Commercial_Cladding"
            add_building(mb_com, pts, h, dem, wmat, "M_RS_Roof_Gravel", "M_RS_Commercial_Plinth", pitched=False, parapet=True)
        elif btype == "apartments" or h >= 13.5:
            add_building(mb_pan, pts, h, dem, pan_mats[idx % 3], "M_RS_Roof_Bitumen", "M_RS_Concrete_Plinth", pitched=False, parapet=True)
        elif dist_center < 420.0:
            add_building(mb_hist, pts, max(h, 8.5), dem, hist_mats[idx % 3], "M_RS_Roof_Terracotta", "M_RS_Stone_Plinth", pitched=True, parapet=False)
        else:
            wmat = "M_RS_House_Plaster_A" if idx % 2 == 0 else "M_RS_House_Plaster_B"
            rmat = "M_RS_Roof_Tile_Red" if idx % 3 != 0 else "M_RS_Roof_Tile_Slate"
            add_building(mb_res, pts, h, dem, wmat, rmat, "M_RS_House_Plinth", pitched=True, parapet=False)

    mb_hist.save_glb(os.path.join(OUT_DIR, "RS_Buildings_Historic.glb"))
    mb_pan.save_glb(os.path.join(OUT_DIR, "RS_Buildings_Panelaky.glb"))
    mb_com.save_glb(os.path.join(OUT_DIR, "RS_Buildings_Commercial.glb"))
    mb_res.save_glb(os.path.join(OUT_DIR, "RS_Buildings_Residential.glb"))

    # Hero landmarks
    build_hero_landmarks(dem)

    # Roads mesh
    mb_roads = MeshBuilder("RS_Roads_Asphalt")
    mb_roads.define_material("M_RS_Asphalt_Primary", (0.16, 0.17, 0.18, 1.0), 0.78, 0.0)
    mb_roads.define_material("M_RS_Asphalt_Secondary", (0.20, 0.21, 0.22, 1.0), 0.82, 0.0)
    mb_roads.define_material("M_RS_Asphalt_Residential", (0.24, 0.25, 0.26, 1.0), 0.86, 0.0)
    mb_roads.define_material("M_RS_Cobblestone_Square", (0.56, 0.52, 0.47, 1.0), 0.74, 0.0)

    road_cfg = {
        "trunk": ("M_RS_Asphalt_Primary", 11.0, 0.16),
        "primary": ("M_RS_Asphalt_Primary", 10.0, 0.15),
        "secondary": ("M_RS_Asphalt_Secondary", 8.2, 0.14),
        "tertiary": ("M_RS_Asphalt_Secondary", 7.2, 0.13),
        "residential": ("M_RS_Asphalt_Residential", 6.0, 0.12),
        "unclassified": ("M_RS_Asphalt_Residential", 5.5, 0.11),
        "service": ("M_RS_Asphalt_Residential", 4.2, 0.10),
        "pedestrian": ("M_RS_Cobblestone_Square", 5.5, 0.13),
    }
    for rd in osm.get("roads", []):
        mat, w, yoff = road_cfg.get(rd.get("t", ""), ("M_RS_Asphalt_Residential", 4.5, 0.10))
        add_ribbon(mb_roads, rd.get("p", []), w, yoff, dem, mat, uv_len=8.0)
    mb_roads.save_glb(os.path.join(OUT_DIR, "RS_Roads_Asphalt.glb"))

    # Cycleways & Railways
    mb_infra = MeshBuilder("RS_Cycleways_and_Rails")
    mb_infra.define_material("M_RS_Cycleway_RedAsphalt", (0.58, 0.22, 0.18, 1.0), 0.76, 0.0)
    mb_infra.define_material("M_RS_Railway_Ballast", (0.34, 0.31, 0.28, 1.0), 0.94, 0.0)
    for cw in osm.get("cycleways", []):
        add_ribbon(mb_infra, cw.get("p", []), 3.0, 0.18, dem, "M_RS_Cycleway_RedAsphalt", uv_len=5.0)
    for rl in osm.get("railways", []):
        add_ribbon(mb_infra, rl.get("p", []), 4.6, 0.14, dem, "M_RS_Railway_Ballast", uv_len=4.0)
    mb_infra.save_glb(os.path.join(OUT_DIR, "RS_Cycleways_and_Rails.glb"))

    # River Rimava & water areas
    mb_water = MeshBuilder("RS_River_Rimava")
    mb_water.define_material("M_RS_Water_Rimava", (0.10, 0.28, 0.36, 1.0), 0.06, 0.05)
    for ww in osm.get("waterways", []):
        add_ribbon(mb_water, ww.get("p", []), 12.0, 0.05, dem, "M_RS_Water_Rimava", uv_len=10.0)
    for wa in osm.get("waterAreas", []):
        pts = wa.get("p", [])
        if len(pts) < 3:
            continue
        if abs(pts[0][0] - pts[-1][0]) < 1e-3 and abs(pts[0][1] - pts[-1][1]) < 1e-3:
            pts = pts[:-1]
        if len(pts) < 3:
            continue
        cy_w = sum(dem.height_at(p[0], p[1]) for p in pts) / len(pts) + 0.08
        tris = triangulate_polygon_xz(pts)
        for ia, ib, ic in tris:
            a, b, c = pts[ia], pts[ib], pts[ic]
            if abs(a[0]) > 2010 or abs(a[1]) > 2010:
                continue
            mb_water.add_tri(
                "M_RS_Water_Rimava",
                (a[0], cy_w, a[1]), (b[0], cy_w, b[1]), (c[0], cy_w, c[1]),
                (a[0] / 10.0, a[1] / 10.0), (b[0] / 10.0, b[1] / 10.0), (c[0] / 10.0, c[1] / 10.0),
                normal=(0.0, 1.0, 0.0),
            )
    mb_water.save_glb(os.path.join(OUT_DIR, "RS_River_Rimava.glb"))

    # 9. Real 3D DEM Terrain Ground Mesh (127k tris, exact 0..1 UVs matching RS_Orthophoto_4096.jpg)
    mb_ter = MeshBuilder("RS_Terrain_Ground")
    mb_ter.define_material("M_RS_Terrain_Orthophoto", (0.38, 0.46, 0.30, 1.0), 0.90, 0.0)
    res = dem.res
    half = dem.half
    step = dem.span / (res - 1)
    # Build indexed grid directly into bucket for maximum speed
    b = mb_ter._bucket("M_RS_Terrain_Orthophoto")
    for r in range(res):
        z_m = -half + r * step
        v_uv = r / (res - 1)
        for c in range(res):
            x_m = -half + c * step
            u_uv = c / (res - 1)
            y_m = dem.grid[r][c] - 0.15  # Slight -15cm offset so asphalt roads sit cleanly on top
            b["pos"].extend((x_m, y_m, z_m))
            # Finite-difference normal
            c0, c1 = max(0, c - 1), min(res - 1, c + 1)
            r0, r1 = max(0, r - 1), min(res - 1, r + 1)
            dhdx = (dem.grid[r][c1] - dem.grid[r][c0]) / max(1e-3, (c1 - c0) * step)
            dhdz = (dem.grid[r1][c] - dem.grid[r0][c]) / max(1e-3, (r1 - r0) * step)
            nx, ny, nz = -dhdx, 1.0, -dhdz
            ln = math.sqrt(nx * nx + ny * ny + nz * nz)
            b["nrm"].extend((nx / ln, ny / ln, nz / ln))
            b["uv"].extend((u_uv, v_uv))
    for r in range(res - 1):
        for c in range(res - 1):
            i00 = r * res + c
            i10 = i00 + 1
            i01 = i00 + res
            i11 = i01 + 1
            # CCW facing +Y in glTF (X right, Z south)
            b["idx"].extend((i00, i01, i11, i00, i11, i10))
    mb_ter.save_glb(os.path.join(OUT_DIR, "RS_Terrain_Ground.glb"))
    print("[DONE] All 9 UE5 .glb city & terrain layers exported to", OUT_DIR)


if __name__ == "__main__":
    main()
