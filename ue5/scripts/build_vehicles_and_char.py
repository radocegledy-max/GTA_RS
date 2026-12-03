#!/usr/bin/env python3
"""
GTA: Rimavská Sobota — Sculpted 3D Vehicle Fleet + Pedestrian Character Exporter (v2.0)
Generates 6 verified, outward-normal glTF 2.0 (.glb) assets in ue5/Assets/Vehicles/:
  1. Car_Skoda120GLS.glb  (1978 Rallye Red 3-box Czechoslovak sedan — 4 round GLS headlights, sloped C-pillar, chrome bumpers)
  2. Car_Tatra603.glb     (1968 Jet Black aerodynamic V8 limousine — teardrop fastback roofline, curved nose, 3-lamp oval fascia, rear air scoops)
  3. Car_TAZ1203.glb      (1975 Sky Blue Slovak cab-over van — rounded front nose, panoramic windshield, side cargo windows)
  4. Car_Lada1200.glb     (1973 Cream Beige VAZ 2101 classic sedan — crisp boxy cabin, chrome grille, round lamps)
  5. Car_Wheel.glb        (Classic radial tire + metallic steel rim + chrome hubcap — animated by RSVehiclePawn!)
  6. Char_Pedestrian.glb  (1.74m sculpted humanoid character — red athletic tee, dark shorts, sneakers, head & hair)

Coordinate convention (matches UE5 Interchange glTF import 1:1):
  glTF +X -> UE5 +X (Forward)
  glTF +Y -> UE5 +Z (Up)
  glTF +Z -> UE5 +Y (Right)
"""

import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)
from build_city_v2 import MeshBuilder

OUT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "Assets", "Vehicles"))
os.makedirs(OUT_DIR, exist_ok=True)


def add_lofted_profile_x(mb, mat_name, profile_xy_w, uv_scale=1.5):
    """
    Lofts a closed symmetric 3D car body along X from a list of stations:
      [(x, y_bot, y_top, half_w_bot, half_w_top), ...] ordered from rear (-X) to front (+X).
    Guarantees 100% outward-facing normals on sides, top, bottom, rear cap, and front cap.
    """
    n = len(profile_xy_w)
    assert n >= 2

    def ring_pts(st):
        x, yb, yt, wb, wt = st
        # 4 corners: BR (+Z bot), TR (+Z top), TL (-Z top), BL (-Z bot)
        return [
            (x, yb,  wb),
            (x, yt,  wt),
            (x, yt, -wt),
            (x, yb, -wb),
        ]

    rings = [ring_pts(st) for st in profile_xy_w]
    for i in range(n - 1):
        r0, r1 = rings[i], rings[i + 1]
        x0, yb0, yt0, wb0, wt0 = profile_xy_w[i]
        x1, yb1, yt1, wb1, wt1 = profile_xy_w[i + 1]
        dx = x1 - x0
        # Right side (+Z): r0[0], r1[0], r1[1], r0[1]
        mb.add_quad(mat_name, r0[0], r1[0], r1[1], r0[1],
                    (x0 / uv_scale, yb0 / uv_scale), (x1 / uv_scale, yb1 / uv_scale),
                    (x1 / uv_scale, yt1 / uv_scale), (x0 / uv_scale, yt0 / uv_scale),
                    desired_normal=(0.0, 0.15, 1.0))
        # Left side (-Z): r1[3], r0[3], r0[2], r1[2]
        mb.add_quad(mat_name, r1[3], r0[3], r0[2], r1[2],
                    (x1 / uv_scale, yb1 / uv_scale), (x0 / uv_scale, yb0 / uv_scale),
                    (x0 / uv_scale, yt0 / uv_scale), (x1 / uv_scale, yt1 / uv_scale),
                    desired_normal=(0.0, 0.15, -1.0))
        # Top (+Y, with slope along X): r0[1], r1[1], r1[2], r0[2]
        dyt = yt1 - yt0
        n_top = (-dyt, max(0.05, abs(dx)), 0.0)
        ln = math.hypot(n_top[0], n_top[1])
        n_top = (n_top[0] / ln, n_top[1] / ln, 0.0)
        mb.add_quad(mat_name, r0[1], r1[1], r1[2], r0[2],
                    (x0 / uv_scale, wt0 / uv_scale), (x1 / uv_scale, wt1 / uv_scale),
                    (x1 / uv_scale, -wt1 / uv_scale), (x0 / uv_scale, -wt0 / uv_scale),
                    desired_normal=n_top)
        # Bottom (-Y): r1[0], r0[0], r0[3], r1[3]
        mb.add_quad(mat_name, r1[0], r0[0], r0[3], r1[3],
                    (0, 0), (1, 0), (1, 1), (0, 1),
                    desired_normal=(0.0, -1.0, 0.0))

    # Rear cap (-X)
    rb = rings[0]
    mb.add_quad(mat_name, rb[3], rb[0], rb[1], rb[2], (0, 0), (1, 0), (1, 1), (0, 1), desired_normal=(-1.0, 0.0, 0.0))
    # Front cap (+X)
    rf = rings[-1]
    mb.add_quad(mat_name, rf[0], rf[3], rf[2], rf[1], (0, 0), (1, 0), (1, 1), (0, 1), desired_normal=(1.0, 0.0, 0.0))


def add_cylinder_z(mb, mat_name, cx, cy, z0, z1, r, segs=20):
    """Cylinder aligned along Z axis (left-right axle) for wheels/headlights."""
    ring0, ring1 = [], []
    for i in range(segs):
        a = 2.0 * math.pi * i / segs
        ca, sa = math.cos(a), math.sin(a)
        ring0.append((cx + r * ca, cy + r * sa, z0))
        ring1.append((cx + r * ca, cy + r * sa, z1))
    for i in range(segs):
        j = (i + 1) % segs
        am = 2.0 * math.pi * (i + 0.5) / segs
        out_n = (math.cos(am), math.sin(am), 0.0)
        mb.add_quad(mat_name, ring0[i], ring0[j], ring1[j], ring1[i], (0, 0), (1, 0), (1, 1), (0, 1), desired_normal=out_n)
    c0, c1 = (cx, cy, z0), (cx, cy, z1)
    for i in range(segs):
        j = (i + 1) % segs
        mb.add_tri(mat_name, c0, ring0[j], ring0[i], (0.5, 0.5), (1, 0), (0, 0), desired_normal=(0, 0, -1))
        mb.add_tri(mat_name, c1, ring1[i], ring1[j], (0.5, 0.5), (1, 0), (0, 0), desired_normal=(0, 0, 1))


def add_cylinder_x(mb, mat_name, x0, x1, cy, cz, r, segs=14):
    """Cylinder aligned along X axis (front-back) for round classic headlights."""
    ring0, ring1 = [], []
    for i in range(segs):
        a = 2.0 * math.pi * i / segs
        ca, sa = math.cos(a), math.sin(a)
        ring0.append((x0, cy + r * sa, cz + r * ca))
        ring1.append((x1, cy + r * sa, cz + r * ca))
    for i in range(segs):
        j = (i + 1) % segs
        am = 2.0 * math.pi * (i + 0.5) / segs
        out_n = (0.0, math.sin(am), math.cos(am))
        mb.add_quad(mat_name, ring0[i], ring0[j], ring1[j], ring1[i], (0, 0), (1, 0), (1, 1), (0, 1), desired_normal=out_n)
    c1 = (x1, cy, cz)
    for i in range(segs):
        j = (i + 1) % segs
        mb.add_tri(mat_name, c1, ring1[i], ring1[j], (0.5, 0.5), (1, 0), (0, 0), desired_normal=(1, 0, 0))


def define_car_materials(mb, paint_rgba, rough=0.22, metal=0.35):
    mb.define_material("M_Car_Paint", paint_rgba, rough, metal)
    mb.define_material("M_Car_Glass", (0.07, 0.11, 0.16, 1.0), 0.06, 0.15)
    mb.define_material("M_Car_Chrome", (0.86, 0.88, 0.90, 1.0), 0.12, 0.95)
    mb.define_material("M_Car_BlackTrim", (0.08, 0.08, 0.09, 1.0), 0.72, 0.05)
    mb.define_material("M_Car_Headlight", (0.98, 0.96, 0.86, 1.0), 0.08, 0.10)
    mb.define_material("M_Car_Taillight", (0.86, 0.10, 0.08, 1.0), 0.14, 0.05)
    mb.define_material("M_Car_TurnAmber", (0.94, 0.54, 0.06, 1.0), 0.18, 0.05)
    mb.define_material("M_Car_Plate", (0.95, 0.95, 0.93, 1.0), 0.50, 0.0)


def build_skoda_120_gls():
    """1978 Škoda 120 GLS — Rallye Red classic Czechoslovak rear-engine 4-door sedan."""
    mb = MeshBuilder("Car_Skoda120GLS")
    define_car_materials(mb, (0.80, 0.15, 0.10, 1.0), rough=0.20, metal=0.28)

    # Lower body shell (length 4.16m: x in [-2.08, +2.08], width 1.60m, y in [-0.26, +0.44])
    lower = [
        (-2.08, -0.18, 0.36, 0.72, 0.74),
        (-1.85, -0.26, 0.42, 0.77, 0.79),
        (-1.05, -0.28, 0.44, 0.80, 0.80),
        ( 0.95, -0.28, 0.44, 0.80, 0.80),
        ( 1.85, -0.25, 0.38, 0.77, 0.78),
        ( 2.08, -0.17, 0.28, 0.71, 0.73),
    ]
    add_lofted_profile_x(mb, "M_Car_Paint", lower)

    # Greenhouse cabin (classic sloped windshield & rear window)
    cabin_glass = [
        (-1.26, 0.42, 0.46, 0.72, 0.69),
        (-0.82, 0.42, 0.96, 0.72, 0.60),
        ( 0.54, 0.42, 0.97, 0.72, 0.60),
        ( 1.02, 0.42, 0.45, 0.72, 0.69),
    ]
    add_lofted_profile_x(mb, "M_Car_Glass", cabin_glass)

    # Painted roof panel + A/B/C pillars
    roof = [
        (-0.84, 0.93, 1.00, 0.61, 0.57),
        ( 0.56, 0.94, 1.01, 0.61, 0.57),
    ]
    add_lofted_profile_x(mb, "M_Car_Paint", roof)
    for s in (-1, 1):
        # B-pillar & C-pillar & A-pillar
        mb.add_box("M_Car_Paint", -0.14, 0.69, s * 0.67, 0.11, 0.52, 0.08)
        mb.add_box("M_Car_Paint", -1.02, 0.68, s * 0.67, 0.24, 0.50, 0.08)
        mb.add_box("M_Car_Paint",  0.76, 0.68, s * 0.67, 0.12, 0.50, 0.08)
        # Side chrome trim strip & door handles
        mb.add_box("M_Car_Chrome", 0.0, 0.18, s * 0.81, 3.65, 0.035, 0.025)
        mb.add_box("M_Car_Chrome",  0.12, 0.34, s * 0.815, 0.14, 0.035, 0.03)
        mb.add_box("M_Car_Chrome", -0.64, 0.34, s * 0.815, 0.14, 0.035, 0.03)
        # Side mirror
        mb.add_box("M_Car_Chrome", 0.72, 0.52, s * 0.86, 0.09, 0.09, 0.14)
        # Wheel arch shadow cutouts
        for wx in (1.20, -1.20):
            mb.add_box("M_Car_BlackTrim", wx, -0.14, s * 0.72, 0.70, 0.34, 0.08)

    # Black GLS front grille + 4 iconic round GLS headlights!
    mb.add_box("M_Car_BlackTrim", 2.08, 0.14, 0.0, 0.06, 0.24, 1.38)
    mb.add_box("M_Car_Chrome",    2.10, 0.14, 0.0, 0.03, 0.03, 1.36)
    for cz in (-0.54, -0.34, 0.34, 0.54):
        add_cylinder_x(mb, "M_Car_Chrome", 2.05, 2.11, 0.14, cz, 0.095, segs=12)
        add_cylinder_x(mb, "M_Car_Headlight", 2.10, 2.13, 0.14, cz, 0.078, segs=12)

    # Front & rear chrome bumpers with rubber overriders
    mb.add_box("M_Car_Chrome",  2.14, -0.08, 0.0, 0.12, 0.11, 1.56)
    mb.add_box("M_Car_Chrome", -2.14, -0.08, 0.0, 0.12, 0.11, 1.56)
    for s in (-1, 1):
        mb.add_box("M_Car_BlackTrim",  2.17, -0.07, s * 0.42, 0.09, 0.16, 0.07)
        mb.add_box("M_Car_BlackTrim", -2.17, -0.07, s * 0.42, 0.09, 0.16, 0.07)

    # Rear engine cooling vents + horizontal Škoda 120 taillights + RS license plates
    mb.add_box("M_Car_BlackTrim", -2.08, 0.28, 0.0, 0.04, 0.10, 0.90)
    for s in (-1, 1):
        mb.add_box("M_Car_Taillight", -2.09, 0.15, s * 0.52, 0.05, 0.13, 0.28)
        mb.add_box("M_Car_TurnAmber", -2.09, 0.15, s * 0.68, 0.05, 0.13, 0.09)
    mb.add_box("M_Car_Plate",  2.14, -0.18, 0.0, 0.03, 0.11, 0.46)
    mb.add_box("M_Car_Plate", -2.10,  0.08, 0.0, 0.03, 0.11, 0.46)

    mb.save_glb(os.path.join(OUT_DIR, "Car_Skoda120GLS.glb"))


def build_tatra_603():
    """1968 Tatra 603 V8 — Jet Black aerodynamic teardrop Czechoslovak limousine."""
    mb = MeshBuilder("Car_Tatra603")
    define_car_materials(mb, (0.05, 0.06, 0.08, 1.0), rough=0.14, metal=0.45)

    # Sleek 4.92m aerodynamic body
    lower = [
        (-2.46, -0.12, 0.30, 0.68, 0.64),
        (-2.05, -0.25, 0.44, 0.86, 0.84),
        (-1.10, -0.28, 0.48, 0.91, 0.90),
        ( 1.10, -0.28, 0.48, 0.91, 0.90),
        ( 2.05, -0.25, 0.40, 0.84, 0.82),
        ( 2.46, -0.10, 0.22, 0.62, 0.58),
    ]
    add_lofted_profile_x(mb, "M_Car_Paint", lower)

    # Iconic curved aerodynamic fastback greenhouse
    cabin_glass = [
        (-1.72, 0.42, 0.50, 0.78, 0.72),
        (-0.98, 0.44, 1.02, 0.80, 0.66),
        ( 0.60, 0.44, 1.04, 0.80, 0.66),
        ( 1.24, 0.44, 0.48, 0.80, 0.75),
    ]
    add_lofted_profile_x(mb, "M_Car_Glass", cabin_glass)

    # Streamlined fastback roof
    roof = [
        (-1.18, 0.92, 0.98, 0.66, 0.60),
        (-0.85, 0.98, 1.07, 0.67, 0.62),
        ( 0.62, 0.99, 1.07, 0.67, 0.62),
        ( 0.82, 0.92, 0.98, 0.66, 0.60),
    ]
    add_lofted_profile_x(mb, "M_Car_Paint", roof)

    # Rear V8 air-cooling scoops, chrome spear trim, pillars
    for s in (-1, 1):
        mb.add_box("M_Car_Paint", -0.10, 0.72, s * 0.74, 0.11, 0.56, 0.08)
        mb.add_box("M_Car_Paint", -1.25, 0.70, s * 0.74, 0.26, 0.50, 0.08)
        mb.add_box("M_Car_Chrome", 0.0, 0.20, s * 0.92, 4.10, 0.04, 0.03)
        mb.add_box("M_Car_Chrome", -1.62, 0.45, s * 0.85, 0.58, 0.12, 0.08)
        for wx in (1.38, -1.38):
            mb.add_box("M_Car_BlackTrim", wx, -0.14, s * 0.81, 0.74, 0.34, 0.08)

    # Iconic Tatra 603 oval nose chrome trim + 4 recessed lamps!
    mb.add_box("M_Car_Chrome", 2.47, 0.14, 0.0, 0.06, 0.22, 1.12)
    mb.add_box("M_Car_BlackTrim", 2.49, 0.14, 0.0, 0.04, 0.17, 1.04)
    for cz in (-0.36, -0.14, 0.14, 0.36):
        add_cylinder_x(mb, "M_Car_Headlight", 2.48, 2.53, 0.14, cz, 0.072, segs=12)

    # Heavy wrap-around chrome bumpers + vertical fins/taillights
    mb.add_box("M_Car_Chrome",  2.52, -0.06, 0.0, 0.14, 0.13, 1.66)
    mb.add_box("M_Car_Chrome", -2.52, -0.06, 0.0, 0.14, 0.13, 1.66)
    for s in (-1, 1):
        mb.add_box("M_Car_Taillight", -2.47, 0.18, s * 0.56, 0.06, 0.22, 0.14)
    mb.add_box("M_Car_Plate",  2.54, -0.18, 0.0, 0.03, 0.11, 0.46)
    mb.add_box("M_Car_Plate", -2.49,  0.10, 0.0, 0.03, 0.11, 0.46)

    mb.save_glb(os.path.join(OUT_DIR, "Car_Tatra603.glb"))


def build_taz_1203():
    """1975 Škoda TAZ 1203 — Sky Blue iconic Slovak cab-over microbus/van (Trnava)."""
    mb = MeshBuilder("Car_TAZ1203")
    define_car_materials(mb, (0.24, 0.50, 0.72, 1.0), rough=0.26, metal=0.20)

    # Lower van body (length 4.46m, height up to beltline 0.62m)
    lower = [
        (-2.22, -0.22, 0.60, 0.85, 0.87),
        (-1.85, -0.28, 0.64, 0.88, 0.89),
        ( 1.85, -0.28, 0.64, 0.88, 0.89),
        ( 2.22, -0.20, 0.56, 0.82, 0.85),
    ]
    add_lofted_profile_x(mb, "M_Car_Paint", lower)

    # Full-length panoramic van window band
    glass = [
        (-2.14, 0.60, 1.24, 0.85, 0.78),
        ( 1.98, 0.60, 1.26, 0.85, 0.78),
        ( 2.18, 0.56, 0.66, 0.84, 0.82),
    ]
    add_lofted_profile_x(mb, "M_Car_Glass", glass)

    # Rounded Slovak van roof (cream/white top!)
    mb.define_material("M_Van_RoofWhite", (0.94, 0.93, 0.89, 1.0), 0.30, 0.10)
    roof = [
        (-2.16, 1.22, 1.42, 0.80, 0.70),
        ( 2.02, 1.24, 1.44, 0.80, 0.70),
    ]
    add_lofted_profile_x(mb, "M_Van_RoofWhite", roof)

    # Van window pillars + chrome belt strip + mirrors + wheel cutouts
    for s in (-1, 1):
        for px in (-1.90, -0.80, 0.30, 1.30, 1.96):
            mb.add_box("M_Car_Paint", px, 0.92, s * 0.83, 0.14, 0.64, 0.08)
        mb.add_box("M_Car_Chrome", 0.0, 0.58, s * 0.90, 4.30, 0.04, 0.03)
        mb.add_box("M_Car_BlackTrim", 2.04, 0.86, s * 0.98, 0.08, 0.18, 0.14)
        for wx in (1.16, -1.16):
            mb.add_box("M_Car_BlackTrim", wx, -0.14, s * 0.79, 0.70, 0.36, 0.08)

    # Classic TAZ 1203 front oval grille + 2 big round headlights + bumpers
    mb.add_box("M_Car_Chrome", 2.23, 0.24, 0.0, 0.05, 0.24, 0.88)
    mb.add_box("M_Car_BlackTrim", 2.25, 0.24, 0.0, 0.03, 0.18, 0.80)
    for cz in (-0.60, 0.60):
        add_cylinder_x(mb, "M_Car_Chrome", 2.19, 2.25, 0.24, cz, 0.115, segs=14)
        add_cylinder_x(mb, "M_Car_Headlight", 2.24, 2.27, 0.24, cz, 0.095, segs=14)
    mb.add_box("M_Car_Chrome",  2.28, -0.06, 0.0, 0.12, 0.12, 1.72)
    mb.add_box("M_Car_Chrome", -2.28, -0.06, 0.0, 0.12, 0.12, 1.72)
    for s in (-1, 1):
        mb.add_box("M_Car_Taillight", -2.23, 0.22, s * 0.66, 0.05, 0.22, 0.12)
    mb.add_box("M_Car_Plate",  2.29, -0.16, 0.0, 0.03, 0.11, 0.46)
    mb.add_box("M_Car_Plate", -2.24,  0.16, 0.0, 0.03, 0.11, 0.46)

    mb.save_glb(os.path.join(OUT_DIR, "Car_TAZ1203.glb"))


def build_lada_1200():
    """1973 Lada 1200 / VAZ 2101 Žiguli — Cream Beige iconic 3-box sedan."""
    mb = MeshBuilder("Car_Lada1200")
    define_car_materials(mb, (0.87, 0.81, 0.63, 1.0), rough=0.22, metal=0.22)

    lower = [
        (-2.04, -0.18, 0.38, 0.75, 0.77),
        (-1.82, -0.27, 0.44, 0.79, 0.80),
        ( 1.00, -0.27, 0.44, 0.80, 0.80),
        ( 1.85, -0.24, 0.40, 0.78, 0.79),
        ( 2.04, -0.16, 0.32, 0.74, 0.75),
    ]
    add_lofted_profile_x(mb, "M_Car_Paint", lower)

    # Crisp boxy Lada 2101 greenhouse
    cabin_glass = [
        (-1.18, 0.42, 0.46, 0.73, 0.70),
        (-0.84, 0.42, 0.99, 0.73, 0.62),
        ( 0.56, 0.42, 0.99, 0.73, 0.62),
        ( 0.94, 0.42, 0.46, 0.73, 0.70),
    ]
    add_lofted_profile_x(mb, "M_Car_Glass", cabin_glass)

    roof = [
        (-0.86, 0.96, 1.03, 0.63, 0.60),
        ( 0.58, 0.96, 1.03, 0.63, 0.60),
    ]
    add_lofted_profile_x(mb, "M_Car_Paint", roof)

    for s in (-1, 1):
        mb.add_box("M_Car_Paint", -0.12, 0.70, s * 0.68, 0.11, 0.54, 0.08)
        mb.add_box("M_Car_Paint", -0.96, 0.70, s * 0.68, 0.22, 0.52, 0.08)
        mb.add_box("M_Car_Paint",  0.72, 0.70, s * 0.68, 0.11, 0.52, 0.08)
        mb.add_box("M_Car_Chrome", 0.0, 0.22, s * 0.81, 3.80, 0.035, 0.025)
        mb.add_box("M_Car_Chrome", 0.68, 0.54, s * 0.86, 0.08, 0.09, 0.13)
        for wx in (1.21, -1.21):
            mb.add_box("M_Car_BlackTrim", wx, -0.14, s * 0.72, 0.68, 0.34, 0.08)

    # Classic chrome VAZ 2101 grille + 2 big round chrome-ringed headlights
    mb.add_box("M_Car_Chrome", 2.05, 0.17, 0.0, 0.06, 0.25, 1.42)
    mb.add_box("M_Car_BlackTrim", 2.07, 0.17, 0.0, 0.03, 0.20, 0.92)
    for cz in (-0.54, 0.54):
        add_cylinder_x(mb, "M_Car_Chrome", 2.02, 2.08, 0.17, cz, 0.11, segs=14)
        add_cylinder_x(mb, "M_Car_Headlight", 2.07, 2.10, 0.17, cz, 0.092, segs=14)
    # Bumpers with vertical fangs
    mb.add_box("M_Car_Chrome",  2.11, -0.08, 0.0, 0.12, 0.11, 1.56)
    mb.add_box("M_Car_Chrome", -2.11, -0.08, 0.0, 0.12, 0.11, 1.56)
    for s in (-1, 1):
        mb.add_box("M_Car_Chrome",  2.14, -0.06, s * 0.38, 0.08, 0.20, 0.06)
        mb.add_box("M_Car_Chrome", -2.14, -0.06, s * 0.38, 0.08, 0.20, 0.06)
        mb.add_box("M_Car_Taillight", -2.06, 0.16, s * 0.54, 0.05, 0.14, 0.26)
    mb.add_box("M_Car_Plate",  2.12, -0.18, 0.0, 0.03, 0.11, 0.46)
    mb.add_box("M_Car_Plate", -2.07,  0.10, 0.0, 0.03, 0.11, 0.46)

    mb.save_glb(os.path.join(OUT_DIR, "Car_Lada1200.glb"))


def build_car_wheel():
    """Sculpted classic radial wheel (radius 0.31m, width 0.21m, axle along Z -> UE5 Y)."""
    mb = MeshBuilder("Car_Wheel")
    mb.define_material("M_Wheel_Tire", (0.07, 0.07, 0.08, 1.0), 0.86, 0.0)
    mb.define_material("M_Wheel_Rim", (0.76, 0.78, 0.81, 1.0), 0.28, 0.82)
    mb.define_material("M_Wheel_ChromeCap", (0.90, 0.92, 0.94, 1.0), 0.10, 0.95)
    # Tire rubber
    add_cylinder_z(mb, "M_Wheel_Tire", 0.0, 0.0, -0.105, 0.105, 0.31, segs=22)
    # Steel rim
    add_cylinder_z(mb, "M_Wheel_Rim", 0.0, 0.0, -0.112, 0.112, 0.195, segs=18)
    # Chrome hubcap center
    add_cylinder_z(mb, "M_Wheel_ChromeCap", 0.0, 0.0, -0.122, 0.122, 0.105, segs=14)
    mb.save_glb(os.path.join(OUT_DIR, "Car_Wheel.glb"))


def build_pedestrian_character():
    """1.74m sculpted athletic humanoid (Humenné Simulator style: red tee, navy shorts, sneakers)."""
    mb = MeshBuilder("Char_Pedestrian")
    mb.define_material("M_Char_Skin", (0.86, 0.70, 0.58, 1.0), 0.65, 0.0)
    mb.define_material("M_Char_Shirt", (0.78, 0.16, 0.16, 1.0), 0.82, 0.0)
    mb.define_material("M_Char_Shorts", (0.12, 0.15, 0.22, 1.0), 0.84, 0.0)
    mb.define_material("M_Char_Hair", (0.14, 0.10, 0.07, 1.0), 0.76, 0.0)
    mb.define_material("M_Char_Shoe", (0.92, 0.92, 0.94, 1.0), 0.55, 0.0)
    mb.define_material("M_Char_ShoeSole", (0.14, 0.14, 0.16, 1.0), 0.80, 0.0)

    # Bottom of feet at y = -0.88m (matches UE5 CapsuleHalfHeight = 88cm!)
    # Sneakers + legs (left z=-0.11, right z=+0.11)
    for s in (-1, 1):
        lz = s * 0.115
        # Sneaker + sole
        mb.add_box("M_Char_ShoeSole", 0.03, -0.855, lz, 0.25, 0.05, 0.10)
        mb.add_box("M_Char_Shoe",     0.02, -0.80,  lz, 0.23, 0.08, 0.095)
        # Calf (skin)
        mb.add_cylinder("M_Char_Skin", 0.0, -0.77, lz, 0.052, 0.062, 0.36, segs=10)
        # Upper thigh / shorts leg
        mb.add_cylinder("M_Char_Shorts", 0.0, -0.41, lz, 0.078, 0.088, 0.32, segs=10)

    # Pelvis / shorts waist
    mb.add_box("M_Char_Shorts", 0.0, -0.05, 0.0, 0.21, 0.18, 0.36)

    # Torso (athletic red t-shirt, tapered waist to broad shoulders)
    mb.add_box("M_Char_Shirt", 0.0, 0.26, 0.0, 0.22, 0.48, 0.40)
    mb.add_box("M_Char_Shirt", 0.0, 0.44, 0.0, 0.23, 0.14, 0.46)

    # Sleeves + Arms + Hands
    for s in (-1, 1):
        az = s * 0.275
        mb.add_cylinder("M_Char_Shirt", 0.0, 0.31, az, 0.062, 0.068, 0.18, segs=10)
        mb.add_cylinder("M_Char_Skin",  0.02, 0.02, az, 0.042, 0.052, 0.30, segs=10)
        mb.add_icosphere_blob("M_Char_Skin", 0.03, -0.01, az, 0.045, 0.055, 0.038, seed=10 + s)

    # Neck + Sculpted Head + Hair
    mb.add_cylinder("M_Char_Skin", 0.0, 0.50, 0.0, 0.056, 0.052, 0.10, segs=10)
    mb.add_icosphere_blob("M_Char_Skin", 0.01, 0.70, 0.0, 0.105, 0.125, 0.095, seed=77)
    mb.add_icosphere_blob("M_Char_Hair", -0.01, 0.76, 0.0, 0.112, 0.085, 0.102, seed=88)

    mb.save_glb(os.path.join(OUT_DIR, "Char_Pedestrian.glb"))


def main():
    build_skoda_120_gls()
    build_tatra_603()
    build_taz_1203()
    build_lada_1200()
    build_car_wheel()
    build_pedestrian_character()
    print("[DONE] All 6 sculpted 3D vehicle & character .glb assets exported cleanly!")


if __name__ == "__main__":
    main()
