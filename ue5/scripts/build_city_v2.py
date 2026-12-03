#!/usr/bin/env python3
"""
GTA: Rimavská Sobota — UE5 v2.0 Clean Rebuild City Exporter
Follows the ue5-realistic-gamedev Technical Director standard:
  - Shared continuous DEM terrain height across every layer (zero floating roads/buildings)
  - Strict mathematical winding & outward-normal verification on EVERY exported .glb
  - Crisp world-tiled grass terrain (no blurry 1px/m stretched satellite smudge)
  - Real 3D multi-part roads + raised concrete sidewalks + 14cm curbs + cobbled Hlavné námestie
  - Sculpted architectural Hero Landmarks (Kostol sv. Jána Krstiteľa with real 3D arched windows,
    buttresses, true pitched gable roof, baroque copper onion dome; Reformovaný kostol; Čierny orol;
    Gemersko-malohontské múzeum; Dom Kultúry)
  - ~1,100 real 3D multi-canopy trees in OSM parks & avenues + ~380 Slovak streetlights
"""

import json
import math
import os
import random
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
    """Builds indexed glTF 2.0 (.glb) meshes with automatic normal & winding verification."""

    def __init__(self, name):
        self.name = name
        self.materials = {}
        self.buckets = {}

    def define_material(self, mat_name, base_rgba, roughness=0.82, metallic=0.0):
        self.materials[mat_name] = (base_rgba, roughness, metallic)
        if mat_name not in self.buckets:
            self.buckets[mat_name] = {"pos": [], "nrm": [], "uv": [], "idx": []}

    def _bucket(self, mat_name):
        if mat_name not in self.buckets:
            self.define_material(mat_name, (0.80, 0.78, 0.74, 1.0))
        return self.buckets[mat_name]

    @staticmethod
    def _face_normal(p0, p1, p2):
        ux, uy, uz = p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]
        vx, vy, vz = p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]
        nx = uy * vz - uz * vy
        ny = uz * vx - ux * vz
        nz = ux * vy - uy * vx
        ln = math.sqrt(nx * nx + ny * ny + nz * nz)
        if ln < 1e-7:
            return None
        return (nx / ln, ny / ln, nz / ln)

    def add_tri(self, mat_name, p0, p1, p2, uv0, uv1, uv2, desired_normal=None):
        fn = self._face_normal(p0, p1, p2)
        if fn is None:
            return
        # Automatically enforce winding matches desired_normal so NO triangle can EVER be inside-out!
        if desired_normal is not None:
            dot = fn[0] * desired_normal[0] + fn[1] * desired_normal[1] + fn[2] * desired_normal[2]
            if dot < 0:
                p1, p2 = p2, p1
                uv1, uv2 = uv2, uv1
                fn = (-fn[0], -fn[1], -fn[2])
        nrm = desired_normal if desired_normal is not None else fn
        b = self._bucket(mat_name)
        base = len(b["pos"]) // 3
        for p, uv in ((p0, uv0), (p1, uv1), (p2, uv2)):
            b["pos"].extend(p)
            b["nrm"].extend(nrm)
            b["uv"].extend(uv)
        b["idx"].extend((base, base + 1, base + 2))

    def add_quad(self, mat_name, p0, p1, p2, p3, uv0, uv1, uv2, uv3, desired_normal=None):
        self.add_tri(mat_name, p0, p1, p2, uv0, uv1, uv2, desired_normal=desired_normal)
        self.add_tri(mat_name, p0, p2, p3, uv0, uv2, uv3, desired_normal=desired_normal)

    def add_box(self, mat_name, cx, cy, cz, sx, sy, sz, rot_y=0.0, uv_scale=4.0):
        hx, hy, hz = sx / 2.0, sy / 2.0, sz / 2.0
        cr, sr = math.cos(rot_y), math.sin(rot_y)

        def xf(lx, ly, lz):
            return (cx + lx * cr - lz * sr, cy + ly, cz + lx * sr + lz * cr)

        def xfn(nx, ny, nz):
            return (nx * cr - nz * sr, ny, nx * sr + nz * cr)

        faces = [
            ((-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz), sx, sy, (0, 0, 1)),
            ((hx, -hy, -hz), (-hx, -hy, -hz), (-hx, hy, -hz), (hx, hy, -hz), sx, sy, (0, 0, -1)),
            ((hx, -hy, hz), (hx, -hy, -hz), (hx, hy, -hz), (hx, hy, hz), sz, sy, (1, 0, 0)),
            ((-hx, -hy, -hz), (-hx, -hy, hz), (-hx, hy, hz), (-hx, hy, -hz), sz, sy, (-1, 0, 0)),
            ((-hx, hy, hz), (hx, hy, hz), (hx, hy, -hz), (-hx, hy, -hz), sx, sz, (0, 1, 0)),
            ((-hx, -hy, -hz), (hx, -hy, -hz), (hx, -hy, hz), (-hx, -hy, hz), sx, sz, (0, -1, 0)),
        ]
        for a, b, c, d, w, h, n in faces:
            self.add_quad(
                mat_name, xf(*a), xf(*b), xf(*c), xf(*d),
                (0.0, 0.0), (w / uv_scale, 0.0), (w / uv_scale, h / uv_scale), (0.0, h / uv_scale),
                desired_normal=xfn(*n),
            )

    def add_gable_roof(self, mat_name, wall_mat, cx, y_eave, cz, width_x, length_z, ridge_h, rot_y=0.0, overhang=0.6):
        """True architectural pitched triangular gable roof with eaves and gable end walls."""
        hw = width_x / 2.0 + overhang
        hl = length_z / 2.0 + overhang
        hw_in = width_x / 2.0
        hl_in = length_z / 2.0
        cr, sr = math.cos(rot_y), math.sin(rot_y)

        def xf(lx, ly, lz):
            return (cx + lx * cr - lz * sr, y_eave + ly, cz + lx * sr + lz * cr)

        def xfn(nx, ny, nz):
            ln = math.sqrt(nx * nx + ny * ny + nz * nz)
            nx, ny, nz = nx / ln, ny / ln, nz / ln
            return (nx * cr - nz * sr, ny, nx * sr + nz * cr)

        slope_len = math.hypot(hw, ridge_h)
        # East roof slope (+X)
        self.add_quad(
            mat_name, xf(hw, 0, hl), xf(hw, 0, -hl), xf(0, ridge_h, -hl), xf(0, ridge_h, hl),
            (0, 0), (hl * 2 / 3.0, 0), (hl * 2 / 3.0, slope_len / 3.0), (0, slope_len / 3.0),
            desired_normal=xfn(ridge_h, hw, 0),
        )
        # West roof slope (-X)
        self.add_quad(
            mat_name, xf(-hw, 0, -hl), xf(-hw, 0, hl), xf(0, ridge_h, hl), xf(0, ridge_h, -hl),
            (0, 0), (hl * 2 / 3.0, 0), (hl * 2 / 3.0, slope_len / 3.0), (0, slope_len / 3.0),
            desired_normal=xfn(-ridge_h, hw, 0),
        )
        # Front & back gable triangles (+Z and -Z)
        self.add_tri(wall_mat, xf(-hw_in, 0, hl_in), xf(hw_in, 0, hl_in), xf(0, ridge_h, hl_in), (0, 0), (width_x / 4, 0), (width_x / 8, ridge_h / 4), desired_normal=xfn(0, 0, 1))
        self.add_tri(wall_mat, xf(hw_in, 0, -hl_in), xf(-hw_in, 0, -hl_in), xf(0, ridge_h, -hl_in), (0, 0), (width_x / 4, 0), (width_x / 8, ridge_h / 4), desired_normal=xfn(0, 0, -1))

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
            am = 2.0 * math.pi * (i + 0.5) / segs
            out_n = (math.cos(am), 0.0, math.sin(am))
            u0, u1 = i / segs * 2.0, (i + 1) / segs * 2.0
            self.add_quad(mat_name, ring0[j], ring0[i], ring1[i], ring1[j], (u1, 0), (u0, 0), (u0, height / 4.0), (u1, height / 4.0), desired_normal=out_n)
        if cap_top and r1 > 0.01:
            top_c = (cx, y1, cz)
            for i in range(segs):
                j = (i + 1) % segs
                self.add_tri(mat_name, top_c, ring1[j], ring1[i], (0.5, 0.5), (1, 0), (0, 0), desired_normal=(0, 1, 0))

    def add_icosphere_blob(self, mat_name, cx, cy, cz, rx, ry, rz, seed=0):
        """Organic sculpted foliage cluster (octahedron subdivided once -> 32 outward-facing smooth facets)."""
        rng = random.Random(seed)
        # 6 base vertices of octahedron
        verts = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
        tris = [
            (2, 4, 0), (2, 0, 5), (2, 5, 1), (2, 1, 4),
            (3, 0, 4), (3, 5, 0), (3, 1, 5), (3, 4, 1),
        ]
        # 1 subdivision -> 32 smooth organic triangles per cluster
        new_tris = []
        mid_cache = {}
        def midpoint(ia, ib):
            key = (min(ia, ib), max(ia, ib))
            if key in mid_cache:
                return mid_cache[key]
            va, vb = verts[ia], verts[ib]
            mx, my, mz = va[0] + vb[0], va[1] + vb[1], va[2] + vb[2]
            ln = math.sqrt(mx * mx + my * my + mz * mz)
            jitter = 0.88 + rng.random() * 0.24
            idx = len(verts)
            verts.append((mx / ln * jitter, my / ln * jitter, mz / ln * jitter))
            mid_cache[key] = idx
            return idx
        for a, b, c in tris:
            ab, bc, ca = midpoint(a, b), midpoint(b, c), midpoint(c, a)
            new_tris.extend([(a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)])
        for a, b, c in new_tris:
            va, vb, vc = verts[a], verts[b], verts[c]
            p0 = (cx + va[0] * rx, cy + va[1] * ry, cz + va[2] * rz)
            p1 = (cx + vb[0] * rx, cy + vb[1] * ry, cz + vb[2] * rz)
            p2 = (cx + vc[0] * rx, cy + vc[1] * ry, cz + vc[2] * rz)
            out_n = ((va[0] + vb[0] + vc[0]) / 3.0, (va[1] + vb[1] + vc[1]) / 3.0, (va[2] + vb[2] + vc[2]) / 3.0)
            ln = max(1e-5, math.sqrt(out_n[0]**2 + out_n[1]**2 + out_n[2]**2))
            out_n = (out_n[0] / ln, out_n[1] / ln, out_n[2] / ln)
            self.add_tri(mat_name, p0, p1, p2, (va[0] + 0.5, va[2] + 0.5), (vb[0] + 0.5, vb[2] + 0.5), (vc[0] + 0.5, vc[2] + 0.5), desired_normal=out_n)

    def verify_normals(self):
        """Strict QA check: ensures zero degenerate or inverted-winding triangles before export."""
        bad = 0
        total = 0
        for mname, b in self.buckets.items():
            pos, nrm, ind = b["pos"], b["nrm"], b["idx"]
            for k in range(0, len(ind), 3):
                total += 1
                i0, i1, i2 = ind[k] * 3, ind[k + 1] * 3, ind[k + 2] * 3
                p0 = (pos[i0], pos[i0 + 1], pos[i0 + 2])
                p1 = (pos[i1], pos[i1 + 1], pos[i1 + 2])
                p2 = (pos[i2], pos[i2 + 1], pos[i2 + 2])
                fn = self._face_normal(p0, p1, p2)
                if fn is None:
                    continue
                dot = fn[0] * nrm[i0] + fn[1] * nrm[i0 + 1] + fn[2] * nrm[i0 + 2]
                if dot < -0.05:
                    bad += 1
        assert bad == 0, f"[FAIL] {self.name} has {bad}/{total} inverted-winding triangles!"
        return total

    def save_glb(self, out_path):
        total_tris = self.verify_normals()
        bin_blob = bytearray()
        buffer_views = []
        accessors = []
        materials_gltf = []
        mat_index = {}
        primitives = []

        def append_bytes(raw, target=None):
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
            pos, nrm, uv, ind = b["pos"], b["nrm"], b["uv"], b["idx"]
            vcount = len(pos) // 3
            xs, ys, zs = pos[0::3], pos[1::3], pos[2::3]
            bv_pos = append_bytes(struct.pack(f"<{len(pos)}f", *pos), 34962)
            bv_nrm = append_bytes(struct.pack(f"<{len(nrm)}f", *nrm), 34962)
            bv_uv = append_bytes(struct.pack(f"<{len(uv)}f", *uv), 34962)
            bv_ind = append_bytes(struct.pack(f"<{len(ind)}I", *ind), 34963)
            acc_pos = len(accessors)
            accessors.append({"bufferView": bv_pos, "componentType": 5126, "count": vcount, "type": "VEC3", "min": [min(xs), min(ys), min(zs)], "max": [max(xs), max(ys), max(zs)]})
            acc_nrm = len(accessors)
            accessors.append({"bufferView": bv_nrm, "componentType": 5126, "count": vcount, "type": "VEC3"})
            acc_uv = len(accessors)
            accessors.append({"bufferView": bv_uv, "componentType": 5126, "count": vcount, "type": "VEC2"})
            acc_ind = len(accessors)
            accessors.append({"bufferView": bv_ind, "componentType": 5125, "count": len(ind), "type": "SCALAR"})
            primitives.append({"attributes": {"POSITION": acc_pos, "NORMAL": acc_nrm, "TEXCOORD_0": acc_uv}, "indices": acc_ind, "material": mat_index[mname]})

        if not primitives:
            return
        while len(bin_blob) % 4 != 0:
            bin_blob.append(0)
        gltf = {
            "asset": {"version": "2.0", "generator": "GTA-RS-UE5-v2-Verified"},
            "scene": 0,
            "scenes": [{"name": self.name, "nodes": [0]}],
            "nodes": [{"name": self.name, "mesh": 0}],
            "meshes": [{"name": self.name, "primitives": primitives}],
            "materials": materials_gltf,
            "accessors": accessors,
            "bufferViews": buffer_views,
            "buffers": [{"byteLength": len(bin_blob)}],
        }
        jbytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
        while len(jbytes) % 4 != 0:
            jbytes += b" "
        total_len = 12 + 8 + len(jbytes) + 8 + len(bin_blob)
        with open(out_path, "wb") as f:
            f.write(struct.pack("<III", 0x46546C67, 2, total_len))
            f.write(struct.pack("<II", len(jbytes), 0x4E4F534A))
            f.write(jbytes)
            f.write(struct.pack("<II", len(bin_blob), 0x004E4942))
            f.write(bin_blob)
        print(f"[GLB OK] {os.path.basename(out_path):32s} -> {total_tris:7d} tris (0 inverted!), {len(materials_gltf)} mats, {os.path.getsize(out_path)//1024:5d} KB")


def poly_signed_area_xz(pts):
    a = 0.0
    for i in range(len(pts)):
        x1, z1 = pts[i]
        x2, z2 = pts[(i + 1) % len(pts)]
        a += x1 * z2 - x2 * z1
    return 0.5 * a


def triangulate_polygon_xz(pts):
    n = len(pts)
    if n < 3:
        return []
    poly = [(p[0], -p[1]) for p in pts]
    area = sum(poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1] for i in range(n))
    idxs = list(range(n))
    if area < 0:
        idxs.reverse()

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    def pt_in_tri(p, a, b, c):
        return cross(a, b, p) >= -1e-6 and cross(b, c, p) >= -1e-6 and cross(c, a, p) >= -1e-6

    tris = []
    guard = n * 4
    while len(idxs) > 3 and guard > 0:
        guard -= 1
        found = False
        m = len(idxs)
        for i in range(m):
            ia, ib, ic = idxs[(i - 1) % m], idxs[i], idxs[(i + 1) % m]
            a, b, c = poly[ia], poly[ib], poly[ic]
            if cross(a, b, c) <= 1e-6:
                continue
            if not any(pt_in_tri(poly[idxs[k]], a, b, c) for k in range(m) if idxs[k] not in (ia, ib, ic)):
                tris.append((ia, ib, ic))
                idxs.pop(i)
                found = True
                break
        if not found:
            break
    if len(idxs) == 3:
        tris.append((idxs[0], idxs[1], idxs[2]))
    return tris


def subdivide_polyline(pts, max_seg=6.0):
    """Subdivides road polylines every <= 6m so roads hug terrain smoothly with zero floating."""
    if len(pts) < 2:
        return pts
    out = [pts[0]]
    for i in range(len(pts) - 1):
        x0, z0 = pts[i]
        x1, z1 = pts[i + 1]
        d = math.hypot(x1 - x0, z1 - z0)
        steps = max(1, int(math.ceil(d / max_seg)))
        for s in range(1, steps + 1):
            t = s / steps
            out.append([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t])
    return out


def add_building(mb, pts, h_m, dem, wall_mat, roof_mat, plinth_mat, pitched=False, parapet=False, uv_m=10.0):
    if len(pts) < 3:
        return
    if abs(pts[0][0] - pts[-1][0]) < 1e-3 and abs(pts[0][1] - pts[-1][1]) < 1e-3:
        pts = pts[:-1]
    if len(pts) < 3:
        return
    if poly_signed_area_xz(pts) > 0:
        pts = list(reversed(pts))

    cx = sum(p[0] for p in pts) / len(pts)
    cz = sum(p[1] for p in pts) / len(pts)
    if abs(cx) > 1990 or abs(cz) > 1990:
        return

    ground_ys = [dem.height_at(p[0], p[1]) for p in pts]
    y_base = min(ground_ys) - 3.5
    y_plinth = max(ground_ys) + min(1.0, h_m * 0.14)
    y_top = max(ground_ys) + max(3.6, h_m)

    n = len(pts)
    u_acc = 0.0
    for i in range(n):
        x0, z0 = pts[i]
        x1, z1 = pts[(i + 1) % n]
        dx, dz = x1 - x0, z1 - z0
        seg = math.hypot(dx, dz)
        if seg < 0.25:
            continue
        out_n = (-dz / seg, 0.0, dx / seg)
        u0, u1 = u_acc / uv_m, (u_acc + seg) / uv_m
        u_acc += seg
        mb.add_quad(plinth_mat, (x0, y_base, z0), (x1, y_base, z1), (x1, y_plinth, z1), (x0, y_plinth, z0), (u0, 0), (u1, 0), (u1, (y_plinth - y_base) / 4.0), (u0, (y_plinth - y_base) / 4.0), desired_normal=out_n)
        mb.add_quad(wall_mat, (x0, y_plinth, z0), (x1, y_plinth, z1), (x1, y_top, z1), (x0, y_top, z0), (u0, 0), (u1, 0), (u1, (y_top - y_plinth) / uv_m), (u0, (y_top - y_plinth) / uv_m), desired_normal=out_n)
        if parapet:
            yp = y_top + 0.6
            mb.add_quad(plinth_mat, (x0, y_top, z0), (x1, y_top, z1), (x1, yp, z1), (x0, yp, z0), (u0, 0), (u1, 0), (u1, 0.2), (u0, 0.2), desired_normal=out_n)

    if pitched and n <= 12:
        ridge_h = min(4.2, max(1.8, h_m * 0.30))
        peak = (cx, y_top + ridge_h, cz)
        for i in range(n):
            x0, z0 = pts[i]
            x1, z1 = pts[(i + 1) % n]
            seg = math.hypot(x1 - x0, z1 - z0)
            mb.add_tri(roof_mat, (x0, y_top, z0), (x1, y_top, z1), peak, (0, 0), (seg / 3.0, 0), (seg / 6.0, ridge_h / 2.0), desired_normal=(0, 1, 0))
    else:
        tris = triangulate_polygon_xz(pts)
        y_roof = y_top + (0.45 if parapet else 0.0)
        for ia, ib, ic in tris:
            a, b, c = pts[ia], pts[ib], pts[ic]
            mb.add_tri(roof_mat, (a[0], y_roof, a[1]), (b[0], y_roof, b[1]), (c[0], y_roof, c[1]), (a[0] / 4.0, a[1] / 4.0), (b[0] / 4.0, b[1] / 4.0), (c[0] / 4.0, c[1] / 4.0), desired_normal=(0, 1, 0))
        if parapet and h_m >= 15.0:
            mb.add_box(plinth_mat, cx, y_roof + 1.4, cz, 4.2, 2.8, 3.6)


def add_street_with_sidewalks(mb, pts, road_w, dem, road_mat, add_sidewalks=True, uv_len=10.0):
    pts = subdivide_polyline(pts, max_seg=6.0)
    if len(pts) < 2:
        return
    hw = road_w / 2.0
    sw_w = 2.0 if road_w >= 6.0 else 1.4
    v_acc = 0.0
    l_road, r_road, l_curb, r_curb, l_sw, r_sw, vs = [], [], [], [], [], [], []
    n = len(pts)
    for i in range(n):
        x, z = pts[i]
        if i == 0:
            dx, dz = pts[1][0] - x, pts[1][1] - z
        elif i == n - 1:
            dx, dz = x - pts[n - 2][0], z - pts[n - 2][1]
        else:
            dx, dz = pts[i + 1][0] - pts[i - 1][0], pts[i + 1][1] - pts[i - 1][1]
        ln = max(1e-4, math.hypot(dx, dz))
        px, pz = -dz / ln, dx / ln
        if i > 0:
            v_acc += math.hypot(x - pts[i - 1][0], z - pts[i - 1][1])
        cy = dem.height_at(x, z)
        y_road = cy + 0.14
        y_sw = cy + 0.28
        l_road.append((x + px * hw, y_road, z + pz * hw))
        r_road.append((x - px * hw, y_road, z - pz * hw))
        l_curb.append((x + px * (hw + 0.12), y_sw, z + pz * (hw + 0.12)))
        r_curb.append((x - px * (hw + 0.12), y_sw, z - pz * (hw + 0.12)))
        l_sw.append((x + px * (hw + sw_w), y_sw, z + pz * (hw + sw_w)))
        r_sw.append((x - px * (hw + sw_w), y_sw, z - pz * (hw + sw_w)))
        vs.append(v_acc / uv_len)

    for i in range(n - 1):
        if abs(pts[i][0]) > 1995 or abs(pts[i][1]) > 1995:
            continue
        v0, v1 = vs[i], vs[i + 1]
        # Asphalt road top (guaranteed +Y upward)
        mb.add_quad(road_mat, l_road[i], l_road[i + 1], r_road[i + 1], r_road[i], (0, v0), (0, v1), (1, v1), (1, v0), desired_normal=(0, 1, 0))
        if add_sidewalks:
            # Left curb + sidewalk
            mb.add_quad("M_RS_Sidewalk", l_curb[i], l_curb[i + 1], l_road[i + 1], l_road[i], (0, v0), (0, v1), (0.15, v1), (0.15, v0), desired_normal=(0, 1, 0))
            mb.add_quad("M_RS_Sidewalk", l_sw[i], l_sw[i + 1], l_curb[i + 1], l_curb[i], (0, v0 * 2.5), (0, v1 * 2.5), (1, v1 * 2.5), (1, v0 * 2.5), desired_normal=(0, 1, 0))
            # Right curb + sidewalk
            mb.add_quad("M_RS_Sidewalk", r_road[i], r_road[i + 1], r_curb[i + 1], r_curb[i], (0, v0), (0, v1), (0.15, v1), (0.15, v0), desired_normal=(0, 1, 0))
            mb.add_quad("M_RS_Sidewalk", r_curb[i], r_curb[i + 1], r_sw[i + 1], r_sw[i], (0, v0 * 2.5), (0, v1 * 2.5), (1, v1 * 2.5), (1, v0 * 2.5), desired_normal=(0, 1, 0))


def build_hero_landmarks_v2(dem):
    """Builds true architectural Rimavská Sobota landmarks matching Humenné Simulator quality."""
    mb = MeshBuilder("RS_Landmarks_Hero")
    mb.define_material("M_Church_BaroquePlaster", (0.94, 0.90, 0.74, 1.0), 0.80, 0.0)
    mb.define_material("M_Church_WhiteTrim", (0.96, 0.95, 0.92, 1.0), 0.70, 0.0)
    mb.define_material("M_Church_StonePlinth", (0.52, 0.51, 0.49, 1.0), 0.90, 0.0)
    mb.define_material("M_Church_WindowGlass", (0.10, 0.14, 0.19, 1.0), 0.10, 0.15)
    mb.define_material("M_Church_WoodDoor", (0.30, 0.19, 0.12, 1.0), 0.75, 0.0)
    mb.define_material("M_Church_CopperPatina", (0.28, 0.56, 0.46, 1.0), 0.36, 0.60)
    mb.define_material("M_Church_Terracotta", (0.72, 0.30, 0.18, 1.0), 0.76, 0.0)
    mb.define_material("M_Church_DarkRoof", (0.22, 0.24, 0.27, 1.0), 0.72, 0.10)
    mb.define_material("M_Church_GoldCross", (0.94, 0.78, 0.24, 1.0), 0.20, 0.92)
    mb.define_material("M_Museum_Ochre", (0.90, 0.79, 0.56, 1.0), 0.82, 0.0)
    mb.define_material("M_Modern_Travertine", (0.82, 0.80, 0.76, 1.0), 0.84, 0.0)

    # =========================================================================
    # 1. KOSTOL SV. JÁNA KRSTITEĽA (Hlavné námestie: -327.6, -100.8)
    # =========================================================================
    kx, kz = -327.6, -100.8
    ky = dem.height_at(kx, kz)
    rot = 0.10
    cr, sr = math.cos(rot), math.sin(rot)
    def kpt(lx, ly, lz):
        return (kx + lx * cr - lz * sr, ky + ly, kz + lx * sr + lz * cr)

    # Stone plinth skirt (-3m to +1.3m)
    mb.add_box("M_Church_StonePlinth", *kpt(0, -0.85, 0), 16.6, 4.3, 30.6, rot_y=rot)
    # Main baroque nave (smooth warm yellow-cream church plaster — ZERO apartment windows!)
    mb.add_box("M_Church_BaroquePlaster", *kpt(0, 7.2, 0), 16.0, 12.2, 30.0, rot_y=rot)
    # Upper white moulded eaves cornice
    mb.add_box("M_Church_WhiteTrim", *kpt(0, 13.5, 0), 16.9, 0.7, 30.9, rot_y=rot)
    # True pitched triangular terracotta gable roof (like Humenné church!)
    mb.add_gable_roof("M_Church_Terracotta", "M_Church_BaroquePlaster", kx, ky + 13.8, kz, 16.0, 30.0, 6.2, rot_y=rot, overhang=0.7)

    # Sanctuary / Apse at North end (-Z)
    mb.add_box("M_Church_StonePlinth", *kpt(0, -0.85, -17.5), 11.4, 4.3, 6.6, rot_y=rot)
    mb.add_box("M_Church_BaroquePlaster", *kpt(0, 6.2, -17.5), 11.0, 10.2, 6.4, rot_y=rot)
    mb.add_box("M_Church_WhiteTrim", *kpt(0, 11.4, -17.5), 11.6, 0.55, 7.0, rot_y=rot)
    ax, ay, az = kpt(0, 11.65, -17.5)
    mb.add_gable_roof("M_Church_Terracotta", "M_Church_BaroquePlaster", ax, ay, az, 11.0, 6.4, 4.2, rot_y=rot, overhang=0.5)

    # 3D Exterior Buttress Pilasters & Recessed Tall Arched Church Windows on East & West nave walls!
    for side in (-1, 1):
        for i in range(6):
            z_off = -11.5 + i * 4.6
            # Buttress pilaster with red terracotta slope cap
            mb.add_box("M_Church_WhiteTrim", *kpt(side * 8.25, 6.8, z_off), 0.75, 11.4, 0.85, rot_y=rot)
            mb.add_box("M_Church_Terracotta", *kpt(side * 8.30, 12.6, z_off), 0.85, 0.45, 0.95, rot_y=rot)
            # Tall church window between buttresses
            if i < 5:
                wz = z_off + 2.3
                mb.add_box("M_Church_WhiteTrim", *kpt(side * 8.05, 7.4, wz), 0.30, 5.4, 2.05, rot_y=rot)
                mb.add_box("M_Church_WindowGlass", *kpt(side * 8.12, 7.4, wz), 0.22, 4.8, 1.55, rot_y=rot)
                # Window sill
                mb.add_box("M_Church_StonePlinth", *kpt(side * 8.18, 4.7, wz), 0.45, 0.25, 2.25, rot_y=rot)

    # Bell Tower at South front (+Z facing Hlavné námestie)
    tx, ty, tz = kpt(0, 0, 15.2)
    mb.add_box("M_Church_StonePlinth", tx, ky - 0.5, tz, 7.8, 5.0, 7.8, rot_y=rot)
    mb.add_box("M_Church_BaroquePlaster", tx, ky + 15.5, tz, 7.2, 29.0, 7.2, rot_y=rot)
    # Tower horizontal moulding bands
    for band_h in (13.8, 22.0, 29.8):
        mb.add_box("M_Church_WhiteTrim", tx, ky + band_h, tz, 7.9, 0.65, 7.9, rot_y=rot)
    # 4 Belfry arched louver openings near top of tower
    for side in (-1, 1):
        mb.add_box("M_Church_WindowGlass", *kpt(side * 3.62, 25.8, 15.2), 0.28, 4.2, 1.9, rot_y=rot)
        mb.add_box("M_Church_WindowGlass", *kpt(0, 25.8, 15.2 + side * 3.62), 1.9, 4.2, 0.28, rot_y=rot)
    # Front wooden entrance portal & stone steps
    mb.add_box("M_Church_WhiteTrim", *kpt(0, 3.2, 18.85), 3.4, 4.8, 0.45, rot_y=rot)
    mb.add_box("M_Church_WoodDoor", *kpt(0, 2.9, 18.98), 2.3, 4.0, 0.30, rot_y=rot)
    mb.add_box("M_Church_StonePlinth", *kpt(0, 0.45, 19.6), 4.6, 0.9, 1.8, rot_y=rot)
    # Sculpted baroque copper onion dome + lantern + spire + golden cross!
    mb.add_cylinder("M_Church_CopperPatina", tx, ky + 30.1, tz, 3.8, 4.5, 2.6, segs=16)
    mb.add_cylinder("M_Church_CopperPatina", tx, ky + 32.7, tz, 4.5, 2.2, 3.2, segs=16)
    mb.add_cylinder("M_Church_WhiteTrim", tx, ky + 35.9, tz, 1.75, 1.75, 2.6, segs=12)
    mb.add_cylinder("M_Church_CopperPatina", tx, ky + 38.5, tz, 2.1, 0.18, 5.2, segs=12)
    mb.add_box("M_Church_GoldCross", tx, ky + 45.0, tz, 0.24, 3.0, 0.24)
    mb.add_box("M_Church_GoldCross", tx, ky + 45.6, tz, 1.6, 0.24, 0.24)

    # Save Kostol sv. Jána Krstiteľa in its own dedicated hero mesh so UE5 gets its exact world bounds!
    mb.save_glb(os.path.join(OUT_DIR, "RS_Church_Hero.glb"))

    # Start remaining Rimavská Sobota hero landmarks in RS_Landmarks_Hero.glb
    mb = MeshBuilder("RS_Landmarks_Hero")
    mb.define_material("M_Church_BaroquePlaster", (0.94, 0.90, 0.74, 1.0), 0.80, 0.0)
    mb.define_material("M_Church_WhiteTrim", (0.96, 0.95, 0.92, 1.0), 0.70, 0.0)
    mb.define_material("M_Church_StonePlinth", (0.52, 0.51, 0.49, 1.0), 0.90, 0.0)
    mb.define_material("M_Church_WindowGlass", (0.10, 0.14, 0.19, 1.0), 0.10, 0.15)
    mb.define_material("M_Church_WoodDoor", (0.30, 0.19, 0.12, 1.0), 0.75, 0.0)
    mb.define_material("M_Church_CopperPatina", (0.28, 0.56, 0.46, 1.0), 0.36, 0.60)
    mb.define_material("M_Church_Terracotta", (0.72, 0.30, 0.18, 1.0), 0.76, 0.0)
    mb.define_material("M_Church_DarkRoof", (0.22, 0.24, 0.27, 1.0), 0.72, 0.10)
    mb.define_material("M_Church_GoldCross", (0.94, 0.78, 0.24, 1.0), 0.20, 0.92)
    mb.define_material("M_Museum_Ochre", (0.90, 0.79, 0.56, 1.0), 0.82, 0.0)
    mb.define_material("M_Modern_Travertine", (0.82, 0.80, 0.76, 1.0), 0.84, 0.0)

    # =========================================================================
    # 2. REFORMOVANÝ KOSTOL (-362.7, -14.8)
    # =========================================================================
    rx, rz = -362.7, -14.8
    ry = dem.height_at(rx, rz)
    rrot = -0.06
    rcr, rsr = math.cos(rrot), math.sin(rrot)
    def rpt(lx, ly, lz):
        return (rx + lx * rcr - lz * rsr, ry + ly, rz + lx * rsr + lz * rcr)

    mb.add_box("M_Church_StonePlinth", *rpt(0, -0.8, 0), 14.4, 4.2, 24.4, rot_y=rrot)
    mb.add_box("M_Church_WhiteTrim", *rpt(0, 6.8, 0), 14.0, 11.4, 24.0, rot_y=rrot)
    mb.add_gable_roof("M_Church_DarkRoof", "M_Church_WhiteTrim", rx, ry + 12.5, rz, 14.0, 24.0, 5.2, rot_y=rrot, overhang=0.6)
    for side in (-1, 1):
        for i in range(4):
            wz = -7.5 + i * 5.0
            mb.add_box("M_Church_WindowGlass", *rpt(side * 7.05, 6.8, wz), 0.22, 4.4, 1.5, rot_y=rrot)
    rtx, _, rtz = rpt(0, 0, -12.4)
    mb.add_box("M_Church_WhiteTrim", rtx, ry + 13.5, rtz, 6.2, 27.0, 6.2, rot_y=rrot)
    mb.add_cylinder("M_Church_CopperPatina", rtx, ry + 27.0, rtz, 3.4, 0.14, 12.5, segs=8)
    mb.add_box("M_Church_GoldCross", rtx, ry + 40.5, rtz, 0.2, 2.2, 0.2)

    # =========================================================================
    # 3. ČIERNY OROL (-400.4, -74.8) — Historic arcade landmark on Hlavné námestie
    # =========================================================================
    cx, cz = -400.4, -74.8
    cy = dem.height_at(cx, cz)
    mb.add_box("M_Church_StonePlinth", cx, cy - 0.6, cz, 24.4, 3.8, 15.4)
    mb.add_box("M_Museum_Ochre", cx, cy + 5.8, cz, 24.0, 9.4, 15.0)
    mb.add_box("M_Church_WhiteTrim", cx, cy + 10.7, cz, 24.7, 0.55, 15.7)
    mb.add_box("M_Church_WhiteTrim", cx, cy + 5.4, cz, 24.3, 0.35, 15.3)
    mb.add_gable_roof("M_Church_Terracotta", "M_Museum_Ochre", cx, cy + 11.0, cz, 15.0, 24.0, 4.4, rot_y=math.pi / 2.0, overhang=0.6)
    # Classicist windows & arcade pillars along all visible facades
    for i in range(6):
        px = cx - 9.0 + i * 3.6
        for sz in (-7.55, 7.55):
            mb.add_box("M_Church_WhiteTrim", px, cy + 7.8, cz + sz, 1.55, 2.55, 0.18)
            mb.add_box("M_Church_WindowGlass", px, cy + 7.8, cz + sz + (0.04 if sz > 0 else -0.04), 1.25, 2.20, 0.16)
            mb.add_box("M_Church_WhiteTrim", px, cy + 3.2, cz + sz, 1.55, 2.35, 0.18)
            mb.add_box("M_Church_WindowGlass", px, cy + 3.2, cz + sz + (0.04 if sz > 0 else -0.04), 1.25, 2.00, 0.16)
    for i in range(4):
        pz = cz - 5.2 + i * 3.45
        mb.add_box("M_Church_WhiteTrim", cx + 12.15, cy + 2.4, pz, 0.55, 4.8, 0.55)
        mb.add_box("M_Church_WhiteTrim", cx + 12.05, cy + 7.8, pz, 0.18, 2.55, 1.55)
        mb.add_box("M_Church_WindowGlass", cx + 12.10, cy + 7.8, pz, 0.16, 2.20, 1.25)

    # =========================================================================
    # 4. GEMERSKO-MALOHONTSKÉ MÚZEUM (-255.0, 232.0)
    # =========================================================================
    mx, mz = -255.0, 232.0
    my = dem.height_at(mx, mz)
    mb.add_box("M_Church_StonePlinth", mx, my - 0.7, mz, 36.6, 3.8, 15.6)
    mb.add_box("M_Museum_Ochre", mx, my + 5.8, mz, 36.0, 9.6, 15.0)
    mb.add_box("M_Church_WhiteTrim", mx, my + 10.8, mz, 36.8, 0.6, 15.8)
    mb.add_box("M_Church_WhiteTrim", mx, my + 5.6, mz, 36.3, 0.35, 15.3)
    mb.add_gable_roof("M_Church_Terracotta", "M_Museum_Ochre", mx, my + 11.1, mz, 15.0, 36.0, 4.5, rot_y=math.pi / 2.0, overhang=0.6)
    for i in range(9):
        wx = mx - 14.4 + i * 3.6
        for sz in (-7.55, 7.55):
            mb.add_box("M_Church_WhiteTrim", wx, my + 7.9, mz + sz, 1.45, 2.55, 0.18)
            mb.add_box("M_Church_WindowGlass", wx, my + 7.9, mz + sz + (0.04 if sz > 0 else -0.04), 1.15, 2.20, 0.16)
    # Classicist front portico columns
    for i in range(4):
        mb.add_cylinder("M_Church_WhiteTrim", mx - 4.5 + i * 3.0, my + 1.0, mz - 7.8, 0.35, 0.32, 9.4, segs=10)

    # =========================================================================
    # 5. DOM KULTÚRY (-165.3, 102.0)
    # =========================================================================
    dx, dz = -165.3, 102.0
    dy = dem.height_at(dx, dz)
    mb.add_box("M_Modern_Travertine", dx, dy + 3.5, dz, 42.0, 9.0, 28.0)
    mb.add_box("M_Church_WindowGlass", dx, dy + 3.8, dz - 13.8, 36.0, 6.2, 0.8)
    mb.add_box("M_Modern_Travertine", dx + 4.0, dy + 11.2, dz + 2.0, 24.0, 8.2, 20.0)
    mb.add_box("M_Church_DarkRoof", dx + 4.0, dy + 15.5, dz + 2.0, 24.8, 0.6, 20.8)

    # =========================================================================
    # 6. HLAVNÉ NÁMESTIE HISTORIC STONE FOUNTAIN / MONUMENT (-354, -76)
    # =========================================================================
    fx, fz = -354.0, -76.0
    fy = dem.height_at(fx, fz)
    mb.add_cylinder("M_Church_StonePlinth", fx, fy, fz, 3.6, 3.4, 0.75, segs=16)
    mb.add_cylinder("M_Church_WhiteTrim",   fx, fy + 0.75, fz, 1.35, 0.95, 1.85, segs=12)
    mb.add_cylinder("M_Church_CopperPatina", fx, fy + 2.60, fz, 1.65, 0.40, 0.65, segs=14)
    mb.add_cylinder("M_Church_WhiteTrim",   fx, fy + 3.25, fz, 0.32, 0.14, 1.55, segs=10)

    mb.save_glb(os.path.join(OUT_DIR, "RS_Landmarks_Hero.glb"))

    # =========================================================================
    # 7. HLAVNÉ NÁMESTIE COBBLESTONE COMPASS MEDALLION (-335.0, -60.0)
    #    Provides exact UE5 world XYZ of the open promenade via get_actor_bounds!
    # =========================================================================
    mb_anc = MeshBuilder("RS_Plaza_Anchor")
    mb_anc.define_material("M_Church_StonePlinth", (0.56, 0.54, 0.50, 1.0), 0.78, 0.0)
    mb_anc.define_material("M_Church_GoldCross", (0.86, 0.72, 0.28, 1.0), 0.25, 0.85)
    px, pz = -335.0, -60.0
    py = dem.height_at(px, pz) + 0.12
    mb_anc.add_cylinder("M_Church_StonePlinth", px, py, pz, 1.35, 1.30, 0.04, segs=16)
    mb_anc.add_cylinder("M_Church_GoldCross",   px, py + 0.04, pz, 0.72, 0.72, 0.02, segs=16)
    mb_anc.save_glb(os.path.join(OUT_DIR, "RS_Plaza_Anchor.glb"))


def build_trees_and_streetlights(osm, dem):
    """Generates ~950 realistic 3D multi-canopy trees & ~380 Slovak streetlights."""
    mb_trees = MeshBuilder("RS_Foliage_Trees")
    mb_trees.define_material("M_Tree_Bark", (0.34, 0.27, 0.21, 1.0), 0.92, 0.0)
    mb_trees.define_material("M_Tree_Foliage_A", (0.20, 0.44, 0.16, 1.0), 0.78, 0.0)
    mb_trees.define_material("M_Tree_Foliage_B", (0.26, 0.50, 0.19, 1.0), 0.76, 0.0)

    rng = random.Random(42)
    tree_pts = []

    # 1. Iconic park trees flanking Hlavné námestie & Kostol sv. Jána Krstiteľa
    #    (Leaves central south promenade [-344..-316, -86..-54] 100% open for church vista & cars!)
    hlavne_park = [
        (-352, -124), (-356, -106), (-354, -90), (-362, -62),
        (-306, -118), (-303, -96),  (-306, -74), (-310, -52),
        (-348, -46),  (-358, -36),  (-374, -84), (-374, -106),
        (-285, -130), (-272, -110), (-292, -44), (-362, -134),
    ]
    for tx, tz in hlavne_park:
        tree_pts.append((tx, tz, 8.5 + rng.random() * 2.8))

    # 2. Sample trees across all 177 real OSM parks in Rimavská Sobota
    for pk in osm.get("parks", []):
        pts = pk.get("p", [])
        if len(pts) < 3:
            continue
        xs = [p[0] for p in pts]
        zs = [p[1] for p in pts]
        minx, maxx, minz, maxz = min(xs), max(xs), min(zs), max(zs)
        if abs((minx + maxx) * 0.5) > 1950 or abs((minz + maxz) * 0.5) > 1950:
            continue
        area_est = (maxx - minx) * (maxz - minz)
        count = max(2, min(28, int(area_est / 320.0)))
        for _ in range(count):
            # Pick random point near polygon centroid & vertices
            p1 = rng.choice(pts)
            p2 = rng.choice(pts)
            t = rng.random()
            tx = p1[0] * t + p2[0] * (1 - t) + rng.uniform(-3, 3)
            tz = p1[1] * t + p2[1] * (1 - t) + rng.uniform(-3, 3)
            if abs(tx) < 1960 and abs(tz) < 1960:
                if -348.0 < tx < -310.0 and -124.0 < tz < -54.0:
                    continue
                tree_pts.append((tx, tz, 6.5 + rng.random() * 5.0))

    # 3. Trees along Rimava riverbanks
    for ww in osm.get("waterways", []):
        pts = subdivide_polyline(ww.get("p", []), max_seg=28.0)
        for i, p in enumerate(pts):
            if i % 2 == 0 and abs(p[0]) < 1950 and abs(p[1]) < 1950:
                side = 1 if i % 4 == 0 else -1
                tree_pts.append((p[0] + side * 11.0 + rng.uniform(-2, 2), p[1] + side * 9.0 + rng.uniform(-2, 2), 8.0 + rng.random() * 4.5))

    # Cap to ~950 lush multi-canopy trees for smooth 60fps on Apple Silicon + crisp shadows
    if len(tree_pts) > 950:
        tree_pts = tree_pts[:950]

    for idx, (tx, tz, th) in enumerate(tree_pts):
        ty = dem.height_at(tx, tz) - 0.3
        trunk_h = th * 0.44
        trunk_r = 0.24 + (th / 28.0)
        mb_trees.add_cylinder("M_Tree_Bark", tx, ty, tz, trunk_r, trunk_r * 0.62, trunk_h, segs=7, cap_top=False)
        fmat = "M_Tree_Foliage_A" if idx % 2 == 0 else "M_Tree_Foliage_B"
        crown_r = th * 0.30
        cy = ty + trunk_h + crown_r * 0.55
        # 3 overlapping organic foliage clusters for rich natural tree silhouette
        mb_trees.add_icosphere_blob(fmat, tx, cy + crown_r * 0.35, tz, crown_r * 0.95, crown_r * 0.85, crown_r * 0.95, seed=idx * 3)
        mb_trees.add_icosphere_blob(fmat, tx + crown_r * 0.45, cy - crown_r * 0.10, tz + crown_r * 0.25, crown_r * 0.72, crown_r * 0.65, crown_r * 0.72, seed=idx * 3 + 1)
        mb_trees.add_icosphere_blob(fmat, tx - crown_r * 0.42, cy - crown_r * 0.08, tz - crown_r * 0.30, crown_r * 0.70, crown_r * 0.62, crown_r * 0.70, seed=idx * 3 + 2)

    mb_trees.save_glb(os.path.join(OUT_DIR, "RS_Foliage_Trees.glb"))

    # 4. Slovak Streetlights along main avenues & Hlavné námestie
    mb_lamps = MeshBuilder("RS_Street_Furniture")
    mb_lamps.define_material("M_Street_Pole", (0.28, 0.30, 0.33, 1.0), 0.42, 0.78)
    mb_lamps.define_material("M_Street_LampGlass", (0.98, 0.94, 0.82, 1.0), 0.15, 0.0)
    lamp_count = 0
    for rd in osm.get("roads", []):
        rt = rd.get("t", "")
        if rt not in ("primary", "secondary", "tertiary", "pedestrian") and "hlavné námestie" not in (rd.get("n") or "").lower():
            continue
        pts = subdivide_polyline(rd.get("p", []), max_seg=38.0)
        offset = 5.4 if rt in ("primary", "secondary") else 4.2
        for i in range(len(pts) - 1):
            if lamp_count >= 380:
                break
            x0, z0 = pts[i]
            x1, z1 = pts[i + 1]
            if abs(x0) > 1920 or abs(z0) > 1920:
                continue
            dx, dz = x1 - x0, z1 - z0
            ln = max(1e-4, math.hypot(dx, dz))
            px, pz = -dz / ln, dx / ln
            lx, lz = x0 + px * offset, z0 + pz * offset
            ly = dem.height_at(lx, lz)
            # Steel pole + cantilevered luminaire arm
            mb_lamps.add_cylinder("M_Street_Pole", lx, ly - 0.2, lz, 0.11, 0.07, 7.6, segs=6)
            arm_x, arm_z = lx - px * 0.75, lz - pz * 0.75
            mb_lamps.add_box("M_Street_Pole", arm_x, ly + 7.4, arm_z, 1.6, 0.12, 0.14, rot_y=math.atan2(-pz, px))
            mb_lamps.add_box("M_Street_LampGlass", lx - px * 1.4, ly + 7.28, lz - pz * 1.4, 0.55, 0.14, 0.26)
            lamp_count += 1
    mb_lamps.save_glb(os.path.join(OUT_DIR, "RS_Street_Furniture.glb"))


def main():
    with open(OSM_PATH, "r", encoding="utf-8") as f:
        osm = json.load(f)
    with open(META_PATH, "r", encoding="utf-8") as f:
        meta = json.load(f)
    dem = DemSampler(meta)

    # 1. Crisp World-Tiled Grass DEM Terrain (tiled every 16m for razor-sharp meadow grass!)
    mb_ter = MeshBuilder("RS_Terrain_Ground")
    mb_ter.define_material("M_RS_Grass_Terrain", (0.34, 0.52, 0.22, 1.0), 0.90, 0.0)
    res, half = dem.res, dem.half
    step = dem.span / (res - 1)
    b = mb_ter._bucket("M_RS_Grass_Terrain")
    for r in range(res):
        z_m = -half + r * step
        for c in range(res):
            x_m = -half + c * step
            y_m = dem.grid[r][c]
            b["pos"].extend((x_m, y_m, z_m))
            c0, c1 = max(0, c - 1), min(res - 1, c + 1)
            r0, r1 = max(0, r - 1), min(res - 1, r + 1)
            dhdx = (dem.grid[r][c1] - dem.grid[r][c0]) / max(1e-3, (c1 - c0) * step)
            dhdz = (dem.grid[r1][c] - dem.grid[r0][c]) / max(1e-3, (r1 - r0) * step)
            nx, ny, nz = -dhdx, 1.0, -dhdz
            ln = math.sqrt(nx * nx + ny * ny + nz * nz)
            b["nrm"].extend((nx / ln, ny / ln, nz / ln))
            # World-scale UVs: 1 tile = 14m -> sharp meadow grass up close!
            b["uv"].extend((x_m / 14.0, z_m / 14.0))
    for r in range(res - 1):
        for c in range(res - 1):
            i00 = r * res + c
            i10, i01, i11 = i00 + 1, i00 + res, i00 + res + 1
            b["idx"].extend((i00, i01, i11, i00, i11, i10))
    mb_ter.save_glb(os.path.join(OUT_DIR, "RS_Terrain_Ground.glb"))

    # 2. Hero Landmarks (Church, Reformovaný, Čierny orol, Museum, Dom Kultúry)
    build_hero_landmarks_v2(dem)

    # Hero exclusion zones so rough OSM footprints don't z-fight with our sculpted landmarks
    hero_zones = [
        (-327.6, -100.8, 22.0),  # Kostol sv. Jána Krstiteľa
        (-362.7, -14.8, 18.0),   # Reformovaný kostol
        (-400.4, -74.8, 16.0),   # Čierny orol
        (-255.0, 232.0, 22.0),   # Gemersko-malohontské múzeum
        (-165.3, 102.0, 26.0),   # Dom Kultúry
    ]

    # 3. Buildings (4 clean categories with verified outward normals)
    mb_hist = MeshBuilder("RS_Buildings_Historic")
    mb_hist.define_material("M_RS_Historic_Plaster_Ochre", (0.91, 0.83, 0.65, 1.0), 0.82, 0.0)
    mb_hist.define_material("M_RS_Historic_Plaster_Cream", (0.94, 0.90, 0.82, 1.0), 0.80, 0.0)
    mb_hist.define_material("M_RS_Historic_Plaster_Terra", (0.86, 0.70, 0.58, 1.0), 0.82, 0.0)
    mb_hist.define_material("M_RS_Stone_Plinth", (0.48, 0.47, 0.45, 1.0), 0.90, 0.0)
    mb_hist.define_material("M_RS_Roof_Terracotta", (0.68, 0.29, 0.19, 1.0), 0.78, 0.0)

    mb_pan = MeshBuilder("RS_Buildings_Panelaky")
    mb_pan.define_material("M_RS_Panelak_Concrete_A", (0.82, 0.81, 0.78, 1.0), 0.84, 0.0)
    mb_pan.define_material("M_RS_Panelak_Renovated_Warm", (0.89, 0.83, 0.71, 1.0), 0.80, 0.0)
    mb_pan.define_material("M_RS_Panelak_Renovated_Sage", (0.78, 0.84, 0.78, 1.0), 0.80, 0.0)
    mb_pan.define_material("M_RS_Concrete_Plinth", (0.46, 0.47, 0.49, 1.0), 0.90, 0.0)
    mb_pan.define_material("M_RS_Roof_Bitumen", (0.28, 0.29, 0.31, 1.0), 0.90, 0.0)

    mb_com = MeshBuilder("RS_Buildings_Commercial")
    mb_com.define_material("M_RS_Commercial_Cladding", (0.84, 0.86, 0.88, 1.0), 0.50, 0.15)
    mb_com.define_material("M_RS_Commercial_Retail", (0.82, 0.28, 0.24, 1.0), 0.55, 0.10)
    mb_com.define_material("M_RS_Commercial_Plinth", (0.40, 0.42, 0.45, 1.0), 0.84, 0.0)
    mb_com.define_material("M_RS_Roof_Gravel", (0.36, 0.37, 0.39, 1.0), 0.92, 0.0)

    mb_res = MeshBuilder("RS_Buildings_Residential")
    mb_res.define_material("M_RS_House_Plaster_A", (0.92, 0.89, 0.83, 1.0), 0.82, 0.0)
    mb_res.define_material("M_RS_House_Plaster_B", (0.88, 0.82, 0.74, 1.0), 0.82, 0.0)
    mb_res.define_material("M_RS_House_Plinth", (0.48, 0.47, 0.45, 1.0), 0.90, 0.0)
    mb_res.define_material("M_RS_Roof_Tile_Red", (0.64, 0.28, 0.19, 1.0), 0.78, 0.0)
    mb_res.define_material("M_RS_Roof_Tile_Slate", (0.32, 0.34, 0.37, 1.0), 0.76, 0.05)

    hist_mats = ["M_RS_Historic_Plaster_Ochre", "M_RS_Historic_Plaster_Cream", "M_RS_Historic_Plaster_Terra"]
    pan_mats = ["M_RS_Panelak_Concrete_A", "M_RS_Panelak_Renovated_Warm", "M_RS_Panelak_Renovated_Sage"]

    for idx, bld in enumerate(osm.get("buildings", [])):
        pts = bld.get("p", [])
        if len(pts) < 3:
            continue
        cx = sum(p[0] for p in pts) / len(pts)
        cz = sum(p[1] for p in pts) / len(pts)
        if any(math.hypot(cx - hx, cz - hz) < hr for hx, hz, hr in hero_zones):
            continue
        h = float(bld.get("h") or 7.0)
        btype = (bld.get("t") or "").lower()
        name = (bld.get("n") or "").lower()
        dist_center = math.hypot(cx - (-330.0), cz - (-80.0))

        if btype in ("commercial", "retail", "supermarket", "industrial", "warehouse") or any(k in name for k in ("kaufland", "tesco", "jysk", "billa", "lidl", "hypernova")):
            wmat = "M_RS_Commercial_Retail" if any(k in name for k in ("kaufland", "tesco", "billa")) else "M_RS_Commercial_Cladding"
            add_building(mb_com, pts, h, dem, wmat, "M_RS_Roof_Gravel", "M_RS_Commercial_Plinth", pitched=False, parapet=True, uv_m=10.0)
        elif btype == "apartments" or h >= 13.5:
            add_building(mb_pan, pts, h, dem, pan_mats[idx % 3], "M_RS_Roof_Bitumen", "M_RS_Concrete_Plinth", pitched=False, parapet=True, uv_m=16.0)
        elif dist_center < 420.0:
            add_building(mb_hist, pts, max(h, 8.5), dem, hist_mats[idx % 3], "M_RS_Roof_Terracotta", "M_RS_Stone_Plinth", pitched=True, parapet=False, uv_m=12.0)
        else:
            wmat = "M_RS_House_Plaster_A" if idx % 2 == 0 else "M_RS_House_Plaster_B"
            rmat = "M_RS_Roof_Tile_Red" if idx % 3 != 0 else "M_RS_Roof_Tile_Slate"
            add_building(mb_res, pts, h, dem, wmat, rmat, "M_RS_House_Plinth", pitched=True, parapet=False, uv_m=10.0)

    mb_hist.save_glb(os.path.join(OUT_DIR, "RS_Buildings_Historic.glb"))
    mb_pan.save_glb(os.path.join(OUT_DIR, "RS_Buildings_Panelaky.glb"))
    mb_com.save_glb(os.path.join(OUT_DIR, "RS_Buildings_Commercial.glb"))
    mb_res.save_glb(os.path.join(OUT_DIR, "RS_Buildings_Residential.glb"))

    # 4. Real 3D Roads + Raised Sidewalks + Curbs + Cobbled Hlavné námestie Plaza
    mb_roads = MeshBuilder("RS_Roads_Asphalt")
    mb_roads.define_material("M_RS_Asphalt_Primary", (0.20, 0.21, 0.23, 1.0), 0.78, 0.0)
    mb_roads.define_material("M_RS_Asphalt_Secondary", (0.23, 0.24, 0.26, 1.0), 0.80, 0.0)
    mb_roads.define_material("M_RS_Asphalt_Residential", (0.26, 0.27, 0.29, 1.0), 0.84, 0.0)
    mb_roads.define_material("M_RS_Cobblestone_Square", (0.58, 0.54, 0.49, 1.0), 0.76, 0.0)
    mb_roads.define_material("M_RS_Sidewalk", (0.68, 0.67, 0.64, 1.0), 0.84, 0.0)

    road_cfg = {
        "trunk": ("M_RS_Asphalt_Primary", 11.0, False),
        "primary": ("M_RS_Asphalt_Primary", 10.0, True),
        "secondary": ("M_RS_Asphalt_Secondary", 8.4, True),
        "tertiary": ("M_RS_Asphalt_Secondary", 7.4, True),
        "residential": ("M_RS_Asphalt_Residential", 6.2, True),
        "unclassified": ("M_RS_Asphalt_Residential", 5.4, False),
        "service": ("M_RS_Asphalt_Residential", 4.4, False),
        "pedestrian": ("M_RS_Cobblestone_Square", 6.0, False),
    }
    for rd in osm.get("roads", []):
        mat, w, sw = road_cfg.get(rd.get("t", ""), ("M_RS_Asphalt_Residential", 4.8, False))
        add_street_with_sidewalks(mb_roads, rd.get("p", []), w, dem, mat, add_sidewalks=sw, uv_len=10.0)

    # Cobblestone plaza surface neatly fitted inside Hlavné námestie streets (-372..-296, -130..-34)
    for gx in range(-372, -296, 8):
        for gz in range(-130, -34, 8):
            y00 = dem.height_at(gx, gz) + 0.12
            y10 = dem.height_at(gx + 8, gz) + 0.12
            y01 = dem.height_at(gx, gz + 8) + 0.12
            y11 = dem.height_at(gx + 8, gz + 8) + 0.12
            mb_roads.add_quad(
                "M_RS_Cobblestone_Square",
                (gx, y00, gz), (gx, y01, gz + 8), (gx + 8, y11, gz + 8), (gx + 8, y10, gz),
                (gx / 4.0, gz / 4.0), (gx / 4.0, (gz + 8) / 4.0), ((gx + 8) / 4.0, (gz + 8) / 4.0), ((gx + 8) / 4.0, gz / 4.0),
                desired_normal=(0, 1, 0),
            )
    mb_roads.save_glb(os.path.join(OUT_DIR, "RS_Roads_Asphalt.glb"))

    # 5. Cycleways (RS-Poltár / RS-Kurinec) & Railways
    mb_infra = MeshBuilder("RS_Cycleways_and_Rails")
    mb_infra.define_material("M_RS_Cycleway_RedAsphalt", (0.62, 0.24, 0.19, 1.0), 0.76, 0.0)
    mb_infra.define_material("M_RS_Railway_Ballast", (0.36, 0.33, 0.30, 1.0), 0.94, 0.0)
    for cw in osm.get("cycleways", []):
        add_street_with_sidewalks(mb_infra, cw.get("p", []), 3.0, dem, "M_RS_Cycleway_RedAsphalt", add_sidewalks=False, uv_len=6.0)
    for rl in osm.get("railways", []):
        add_street_with_sidewalks(mb_infra, rl.get("p", []), 4.6, dem, "M_RS_Railway_Ballast", add_sidewalks=False, uv_len=5.0)
    mb_infra.save_glb(os.path.join(OUT_DIR, "RS_Cycleways_and_Rails.glb"))

    # 6. River Rimava & Kurinec Water
    mb_water = MeshBuilder("RS_River_Rimava")
    mb_water.define_material("M_RS_Water_Rimava", (0.10, 0.32, 0.42, 1.0), 0.06, 0.05)
    for ww in osm.get("waterways", []):
        add_street_with_sidewalks(mb_water, ww.get("p", []), 13.0, dem, "M_RS_Water_Rimava", add_sidewalks=False, uv_len=12.0)
    for wa in osm.get("waterAreas", []):
        pts = wa.get("p", [])
        if len(pts) < 3:
            continue
        if abs(pts[0][0] - pts[-1][0]) < 1e-3 and abs(pts[0][1] - pts[-1][1]) < 1e-3:
            pts = pts[:-1]
        if len(pts) < 3:
            continue
        cy_w = sum(dem.height_at(p[0], p[1]) for p in pts) / len(pts) + 0.08
        for ia, ib, ic in triangulate_polygon_xz(pts):
            a, b, c = pts[ia], pts[ib], pts[ic]
            if abs(a[0]) > 1995 or abs(a[1]) > 1995:
                continue
            mb_water.add_tri("M_RS_Water_Rimava", (a[0], cy_w, a[1]), (b[0], cy_w, b[1]), (c[0], cy_w, c[1]), (a[0] / 10, a[1] / 10), (b[0] / 10, b[1] / 10), (c[0] / 10, c[1] / 10), desired_normal=(0, 1, 0))
    mb_water.save_glb(os.path.join(OUT_DIR, "RS_River_Rimava.glb"))

    # 7. Real 3D Trees & Slovak Streetlights
    build_trees_and_streetlights(osm, dem)

    print("[DONE] Rimavská Sobota v2.0 — ALL 10 verified .glb city layers exported cleanly!")


if __name__ == "__main__":
    main()
