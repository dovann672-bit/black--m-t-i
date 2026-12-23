# -*- coding: utf-8 -*-
"""Central school yard: helipad, field medical tents, equipment station,
generator, painted bays; plus the swimming pool behind Khu C."""
from __future__ import annotations

import math
import numpy as np

from uth_parts import AA, RA, AB, GLASS, WATER, quad_n, fbox, board, window, gable_face, slope, ring, circle_pts


def stripe(c, x0, z0, x1, z1, y=0.074):
    c.plane(AB, "p_yellow_paint", x0, z0, x1, z1, y, ru=1, rv=1)


def build_helipad(c):
    cx, cz, r = 6.2, 31.0, 3.2
    # dark rubber apron under the pad (slightly larger) + painted disc
    c.disc(AB, "yard_concrete", cx, 0.068, cz, r + 0.55, seg=24, uv_rad=0.5)
    c.disc(AB, "helipad", cx, 0.10, cz, r, seg=28, uv_rad=0.5, uv_mirror_x=True)
    # 4 corner marker lights around the pad (small emissive studs)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        px, pz = cx + math.cos(a) * (r + 0.42), cz + math.sin(a) * (r + 0.42)
        c.cyl(AA, "metal_dark", px, pz, 0.06, 0.16, 0.10, seg=6)
        c.cyl(AA, "lamp_globe", px, pz, 0.16, 0.24, 0.07, seg=6)


def _tent_shell(c, cx, z0, z1, wall_sw, roof_sw, panel_sw=None, lamp=True):
    hw, eave, ry, y0 = 1.9, 2.08, 3.2, 0.07
    hw_in = hw - 0.07
    # ground sheet
    c.plane(AB, "yard_tile", cx - hw + 0.1, z0 + 0.08, cx + hw - 0.1, z1 - 0.05, 0.078, ru=2, rv=3)
    # posts
    for sx in (-1, 1):
        for pz in (z0, z1):
            px = cx + sx * (hw - 0.05)
            c.box(AA, "metal_dark", px - 0.045, y0, pz - 0.045, px + 0.045, eave, pz + 0.045, skip=("bottom",))
    for pz in (z0, z1):
        c.box(AA, "metal_dark", cx - 0.04, y0, pz - 0.04, cx + 0.04, ry - 0.05, pz + 0.04, skip=("bottom",))
    # eave beams + ridge pole
    for sx in (-1, 1):
        px = cx + sx * (hw - 0.05)
        c.box(AA, "metal_dark", px - 0.035, eave - 0.075, z0 - 0.05, px + 0.035, eave, z1 + 0.05, skip=("bottom",))
    c.box(AA, "metal_dark", cx - 0.04, ry - 0.07, z0 - 0.12, cx + 0.04, ry, z1 + 0.12, skip=("bottom",))
    # gable rafters (3 per gable end)
    for pz in (z0, z1):
        for sx in (-1, 1):
            xm = cx + sx * (hw * 0.52)
            ym = (eave + ry) / 2
            c.box(AA, "metal_dark", xm - 0.05, ym - 0.11, pz - 0.04, xm + 0.05, ym - 0.03, pz + 0.04, skip=("bottom",))
    # roof: outer canvas + inner soffit
    zr0, zr1 = z0 - 0.16, z1 + 0.16
    ex = hw + 0.16
    for sx in (-1, 1):
        slope(c, (cx, ry + 0.03, zr0), (cx, ry + 0.03, zr1),
              (cx + sx * ex, eave - 0.03, zr0), (cx + sx * ex, eave - 0.03, zr1),
              tile=1.45, mat=AB, sw=roof_sw)
        slope(c, (cx, ry - 0.03, zr0 + 0.05), (cx, ry - 0.03, zr1 - 0.05),
              (cx + sx * (ex - 0.06), eave - 0.085, zr0 + 0.05), (cx + sx * (ex - 0.06), eave - 0.085, zr1 - 0.05),
              tile=1.45, mat=AB, sw="tent_canvas", want=(0, -1, 0))
    # rolled-up front flap above the entrance
    c.wall(AB, "tent_canvas", cx, eave - 0.46, z0 - 0.075, 0, -1, hw * 2 - 0.2, 0.40, ru=2, rv=1)

    # side walls (canvas)
    for sx in (-1, 1):
        px = cx + sx * hw
        c.wall(AB, wall_sw, px, y0, (z0 + 0.03 + z1 - 0.03) / 2, sx, 0, z1 - z0 - 0.06, eave - y0 - 0.02, tile=1.45)
    # back wall + gable triangle
    zb = z1 - 0.03
    c.wall(AB, wall_sw, cx, y0, zb, 0, 1, hw_in * 2, eave - y0 - 0.04, tile=1.45)
    u0, v0, u1, v1 = c.uvrect(wall_sw)
    tm = (v0 + v1) / 2
    c.tri(AB, (cx - hw_in, eave - 0.02, zb), (cx + hw_in, eave - 0.02, zb), (cx, ry - 0.02, zb),
          (u0, tm), (u1, tm), ((u0 + u1) / 2, v0), n=(0, 0, 1))
    # extra inner lining of back wall (lit by interior lamp, prevents see-through from front)
    # interior: folding table + crates
    c.box(AA, "metal_dark", cx - 0.75, 0.72, z1 - 1.15, cx + 0.55, 0.77, z1 - 0.48, skip=("bottom",))
    for lx in (cx - 0.66, cx + 0.46):
        for lz in (z1 - 1.08, z1 - 0.55):
            c.box(AA, "metal_dark", lx - 0.025, 0.078, lz - 0.025, lx + 0.025, 0.72, lz + 0.025, skip=("bottom",))
    c.box(AB, "container_green", cx - 0.6, 0.078, z1 - 1.0, cx - 0.18, 0.42, z1 - 0.62, skip=("bottom",))
    c.box(AA, "wall_dark", cx + 0.05, 0.078, z1 - 0.95, cx + 0.42, 0.36, z1 - 0.58, skip=("bottom",))
    # cot
    c.box(AB, "tent_canvas", cx - 1.45, 0.36, z0 + 0.5, cx - 0.72, 0.44, z0 + 2.3, skip=("bottom", "left"))
    for pz in (z0 + 0.56, z0 + 2.24):
        c.box(AA, "metal_dark", cx - 1.42, 0.078, pz - 0.03, cx - 0.78, 0.36, pz + 0.03, skip=("bottom",))
    if panel_sw:
        # red-cross panels on the right wall (facing the walkway) and the back wall
        c.wall(AB, panel_sw, cx + hw + 0.015, 0.32, z1 - 1.55, 1, 0, 1.55, 1.55, ru=1, rv=1)
        c.wall(AB, panel_sw, cx + 0.1, 0.32, zb + 0.015, 0, 1, 1.35, 1.35, ru=1, rv=1)
    if lamp:
        c.wall(AA, "lamp_globe", cx - 0.02, ry - 0.62, z1 - 0.06, 0, -1, 0.32, 0.22, ru=1, rv=1)


def build_tents(c):
    # --- tent 1: field medical aid post (white canvas with red crosses)
    cx1 = -9.9
    _tent_shell(c, cx1, 25.9, 31.5, "tent_medic", "tent_canvas", panel_sw="tent_medic")
    # front sign frame carrying "TRAM QUAN Y"
    for px in (cx1 - 1.55, cx1 + 1.55):
        c.box(AA, "metal_dark", px - 0.04, 0.07, 25.74, px + 0.04, 3.18, 25.82, skip=("bottom",))
    c.box(AA, "metal_dark", cx1 - 1.62, 2.10, 25.75, cx1 + 1.62, 2.17, 25.81, skip=("bottom",))
    board(c, "sign_quany", cx1, 2.98, 25.72, 0, -1, 3.0, 0.75, thick=0.05)
    # small junction boxes / drip stands near tent 1
    for dx, dz in ((-1.5, -0.55), (1.35, -0.42)):
        c.cyl(AA, "metal_dark", cx1 + dx, 25.9 + dz, 0.07, 1.15, 0.025, seg=5)
        c.box(AA, "metal_dark", cx1 + dx - 0.16, 0.07, 25.9 + dz - 0.16, cx1 + dx + 0.16, 0.12, 25.9 + dz + 0.16,
              skip=("bottom",))
        c.cyl(AA, "column_white", cx1 + dx, 25.9 + dz, 0.95, 1.22, 0.07, seg=6, r_top=0.05)

    # --- tent 2: canvas storage / triage tent
    cx2 = -5.6
    _tent_shell(c, cx2, 25.9, 31.5, "tent_canvas", "tent_canvas", panel_sw=None)
    # hanging cross flag over the second tent too (small)
    c.wall(AB, "tent_medic", cx2, 2.86, 25.83, 0, -1, 0.74, 0.74, ru=1, rv=1)
    c.box(AA, "metal_dark", cx2 - 0.42, 3.22, 25.80, cx2 + 0.42, 3.27, 25.86, skip=("bottom",))


def build_equipment_station(c):
    x0, x1, z0, z1, H = -9.9, -5.3, 34.2, 36.8, 2.86
    # concrete pad
    c.box(AA, "concrete_wall", x0 - 0.25, 0.055, z0 - 0.35, x1 + 0.35, 0.14, z1 + 0.3, tile=2.2, skip=("bottom",))
    # container body
    c.box(AB, "container_green", x0, 0.14, z0, x1, H, z1, tile=2.3, skip=("bottom",))
    # corner castings
    for px in (x0, x1 - 0.17):
        for pz in (z0, z1 - 0.17):
            c.box(AA, "metal_dark", px, 0.14, pz, px + 0.17, 0.30, pz + 0.17, skip=("bottom",))
            c.box(AA, "metal_dark", px, H - 0.16, pz, px + 0.17, H, pz + 0.17, skip=("top",))
    # door end (+X): twin doors hint + lock rods
    for pz in (z0 + 0.52, z0 + 1.18, z0 + 1.52, z0 + 2.10):
        c.box(AA, "metal_dark", x1, 0.24, pz - 0.028, x1 + 0.05, H - 0.2, pz + 0.028, skip=("bottom",))
    c.box(AA, "metal_dark", x1, 0.22, z0 + 1.28, x1 + 0.04, H - 0.18, z0 + 1.32, skip=("bottom",))
    # front canopy
    c.box(AA, "metal_dark", x0 + 0.25, 2.90, z0 - 0.85, x1 - 0.25, 2.97, z0, skip=("bottom",))
    for px in (x0 + 0.35, x1 - 0.35):
        c.box(AA, "metal_dark", px - 0.03, 0.14, z0 - 0.82, px + 0.03, 2.9, z0 - 0.76, skip=("bottom",))
    # glow panel under the canopy
    c.wall(AA, "lamp_globe", (x0 + x1) / 2, 2.74, z0 - 0.02, 0, -1, 1.4, 0.10, ru=1, rv=1)
    # signs
    board(c, "sign_trangbi", (x0 + x1) / 2, 2.28, z0 - 0.02, 0, -1, 3.2, 0.8, thick=0.05)
    board(c, "sign_trangbi", x1 + 0.03, 2.28, (z0 + z1) / 2, 1, 0, 2.1, 0.525, thick=0.05)
    # vents on the roof
    for vx in (x0 + 1.0, x1 - 1.2):
        c.box(AA, "metal_dark", vx - 0.28, H, (z0 + z1) / 2 - 0.22, vx + 0.28, H + 0.16, (z0 + z1) / 2 + 0.22, skip=("bottom",))
    # stacked crates beside the container (west gap)
    c.box(AA, "wall_dark", x0 + 0.25, 0.07, z0 - 0.62, x0 + 0.95, 0.68, z0 - 0.06, skip=("bottom",))
    c.box(AA, "wall_dark", x0 + 0.32, 0.68, z0 - 0.55, x0 + 0.90, 1.18, z0 - 0.10, skip=("bottom",))


def build_generator(c):
    cx, cz = -3.2, 36.6
    x0, x1, z0, z1 = cx - 0.9, cx + 0.9, cz - 0.475, cz + 0.475
    # concrete pad
    c.box(AA, "concrete_wall", cx - 1.2, 0.055, cz - 0.8, cx + 1.2, 0.17, cz + 0.8, tile=1.8, skip=("bottom",))
    # skid rails
    for dz in (z0 + 0.08, z1 - 0.08):
        c.box(AA, "metal_dark", x0 - 0.06, 0.17, dz - 0.06, x1 + 0.06, 0.28, dz + 0.06, skip=("bottom",))
    # body
    c.box(AB, "gen_metal", x0, 0.28, z0, x1, 1.42, z1, tile=1.2, skip=("bottom",))
    # top cap / frame
    c.box(AA, "metal_dark", x0 - 0.02, 1.42, z0 - 0.02, x1 + 0.02, 1.50, z1 + 0.02, skip=("bottom",))
    # front control panel (faces -Z, the yard/canteen side)
    c.box(AA, "metal_dark", cx + 0.12, 0.72, z0 - 0.05, cx + 0.62, 1.18, z0 + 0.02, skip=("back",))
    c.wall(AA, "lamp_globe", cx + 0.46, 1.04, z0 - 0.058, 0, -1, 0.14, 0.06, ru=1, rv=1)
    c.box(AA, "wall_dark", cx - 0.62, 0.80, z0 - 0.04, cx - 0.18, 1.10, z0 + 0.02, skip=("back",))
    # muffler + exhaust stack
    c.cyl(AA, "metal_dark", cx - 0.42, cz + 0.06, 1.5, 1.92, 0.11, seg=8)
    c.cyl(AA, "metal_dark", cx - 0.42, cz + 0.06, 1.92, 2.55, 0.055, seg=6, top=False)
    c.cyl(AA, "metal_dark", cx - 0.42, cz + 0.06, 2.55, 2.72, 0.085, seg=6)
    # fuel tank on the pad (small)
    c.cyl(AA, "wall_dark", cx + 1.02, cz + 0.35, 0.17, 0.62, 0.20, seg=10)
    # cable duct toward the canteen / container
    c.box(AA, "metal_dark", cx - 0.06, 0.055, cz - 1.55, cx + 0.06, 0.16, cz - 0.5, skip=("bottom",))


def build_yard_paint(c):
    # --- motorbike bays bottom-left of the yard (x -11.5..-3.5, z 40.0..42.2)
    yb0, yb1 = 40.0, 42.2
    for i in range(12):
        x = -11.5 + i * (8.0 / 11)
        stripe(c, x - 0.045, yb0, x + 0.045, yb1)
    stripe(c, -11.5, yb0 - 0.045, -3.5, yb0 + 0.045)
    stripe(c, -11.5, yb1 - 0.045, -3.5, yb1 + 0.045)
    # second compact bike row along the west side (z 32.6..36.2, x -12.1..-10.4)
    for i in range(6):
        z = 32.6 + i * (3.6 / 5)
        stripe(c, -12.15, z - 0.045, -10.35, z + 0.045)
    stripe(c, -12.19, 32.6, -12.10, 36.2)
    # --- car bays bottom-right (x 3.1..11.9, z 35.6..43.0)
    zc0, zc1 = 35.6, 43.0
    for x in (3.1, 5.95, 8.8, 11.65):
        stripe(c, x - 0.055, zc0, x + 0.055, zc1)
    stripe(c, 3.1, zc0 - 0.055, 11.65, zc0 + 0.055)
    stripe(c, 3.1, zc1 - 0.055, 11.65, zc1 + 0.055)
    # --- bay markings in front of Gate 3 / Nha 4 side (z 11.8..13.6) for drop-off
    for x in (15.9, 18.9):
        stripe(c, x - 0.05, 11.9, x + 0.05, 13.4)
    # --- hatched keep-clear box in front of Hall A porch steps (two diagonal bands)
    for (xa, xb) in ((-7.4, -6.7), (6.7, 7.4)):
        stripe(c, xa, 9.9, xb, 10.0)
    # --- speed bumps on both vehicle lanes (z ~ 21.0)
    for lx in (-10.35, 10.35):
        c.box(AB, "yard_concrete", lx - 1.9, 0.055, 20.9, lx + 1.9, 0.135, 21.35, tile=None, skip=("bottom", "left", "right"))
        for k in range(5):
            sx0 = lx - 1.75 + k * 0.72
            c.plane(AB, "p_yellow_paint", sx0, 20.99, sx0 + 0.36, 21.26, 0.141, ru=1, rv=1)
    # --- stop line at Gate 2 inside
    stripe(c, -3.3, 4.6, -1.9, 4.75)
    stripe(c, 1.9, 4.6, 3.3, 4.75)


def build_pool(c):
    # basin outer 13.6..24.2 x 45.2..52.8 ; coping 0.44 wide
    ox0, ox1, oz0, oz1 = 13.6, 24.2, 45.2, 52.8
    cw = 0.44
    ix0, ix1, iz0, iz1 = ox0 + cw, ox1 - cw, oz0 + cw, oz1 - cw
    ry0, ry1 = 0.05, 0.37
    # coping rim
    c.box(AB, "pool_deck", ox0, ry0, oz0, ix0, ry1, oz1, tile=1.4, skip=("bottom",))
    c.box(AB, "pool_deck", ix1, ry0, oz0, ox1, ry1, oz1, tile=1.4, skip=("bottom", "left"))
    c.box(AB, "pool_deck", ix0, ry0, oz0, ix1, ry1, iz0, tile=1.4, skip=("bottom", "left", "right"))
    c.box(AB, "pool_deck", ix0, ry0, iz1, ix1, ry1, oz1, tile=1.4, skip=("bottom", "left", "right"))
    # basin inner walls (pool tiles facing inward)
    wy0, wy1 = 0.085, ry1
    c.wall(AB, "pool_tile", ix0, wy0, (iz0 + iz1) / 2, 1, 0, iz1 - iz0, wy1 - wy0, tile=1.1, ru=6, rv=1)
    c.wall(AB, "pool_tile", ix1, wy0, (iz0 + iz1) / 2, -1, 0, iz1 - iz0, wy1 - wy0, tile=1.1, ru=6, rv=1)
    c.wall(AB, "pool_tile", (ix0 + ix1) / 2, wy0, iz0, 0, 1, ix1 - ix0, wy1 - wy0, tile=1.1, ru=9, rv=1)
    c.wall(AB, "pool_tile", (ix0 + ix1) / 2, wy0, iz1, 0, -1, ix1 - ix0, wy1 - wy0, tile=1.1, ru=9, rv=1)
    # basin floor
    c.plane(AB, "pool_tile", ix0, iz0, ix1, iz1, 0.10, tile=1.1, ru=9, rv=6)
    # underwater lights (emissive strips on the long walls)
    for xl in (15.6, 18.8, 22.0):
        c.wall(AA, "lamp_globe", xl, 0.25, iz0 + 0.008, 0, 1, 0.42, 0.12, ru=1, rv=1)
        c.wall(AA, "lamp_globe", xl, 0.25, iz1 - 0.008, 0, -1, 0.42, 0.12, ru=1, rv=1)
    # water surface
    c.plane(WATER, None, ix0 + 0.01, iz0 + 0.01, ix1 - 0.01, iz1 - 0.01, 0.30, ru=1, rv=1)
    # rim corner accents (slightly darker blocks at four corners of the basin)
    for px in (ox0, ox1 - 0.30):
        for pz in (oz0, oz1 - 0.30):
            c.box(AB, "stone_steps", px, ry1 - 0.02, pz, px + 0.30, ry1 + 0.055, pz + 0.30, tile=None, skip=("bottom",))
    # stainless ladder near the front-right corner
    lx = 20.6
    for dx in (-0.16, 0.16):
        c.cyl(AA, "metal_dark", lx + dx, oz0 + 0.38, 0.20, 1.02, 0.032, seg=6, top=True)
        c.box(AA, "metal_dark", lx + dx - 0.028, 0.20, oz0 + 0.03, lx + dx + 0.028, 1.03, oz0 + 0.07, skip=("bottom",))
    for yl in (0.84, 0.66, 0.50):
        c.box(AA, "metal_dark", lx - 0.16, yl - 0.022, oz0 + 0.24, lx + 0.16, yl + 0.022, oz0 + 0.285, skip=("bottom",))
    # pool steps block in the back-left corner (entry steps in the water)
    for k in range(3):
        c.box(AB, "pool_tile", ix0 + 0.05, 0.10, iz1 - 1.55 + k * 0.46, ix0 + 1.15, 0.16 + k * 0.07, iz1 - 0.05, tile=1.1,
              skip=("bottom",))
    # outdoor shower post on the deck (back-right corner)
    sx, sz = 25.1, 44.35
    c.cyl(AA, "metal_dark", sx, sz, 0.07, 2.25, 0.045, seg=6)
    c.box(AA, "metal_dark", sx - 0.05, 2.25, sz + 0.02, sx + 0.05, 2.31, sz + 0.52, skip=("bottom",))
    c.cyl(AA, "metal_dark", sx, sz + 0.52, 2.19, 2.27, 0.11, seg=8, r_top=0.16)
    c.box(AA, "concrete_wall", sx - 0.2, 0.07, sz - 0.2, sx + 0.2, 0.16, sz + 0.2, skip=("bottom",))
    # safety sign post at the deck entrance (front-left, facing the yard)
    c.box(AA, "metal_dark", 12.1, 0.07, 44.75, 12.16, 1.75, 44.81, skip=("bottom",))
    # deck drain grates along the coping
    for dx in (16.0, 18.9, 21.8):
        c.plane(AA, "metal_dark", dx - 0.22, oz0 - 0.26, dx + 0.22, oz0 - 0.16, 0.076, ru=1, rv=1)
        c.plane(AA, "metal_dark", dx - 0.22, oz1 + 0.16, dx + 0.22, oz1 + 0.26, 0.076, ru=1, rv=1)


def build_yard(c):
    build_helipad(c)
    build_tents(c)
    build_equipment_station(c)
    build_generator(c)
    build_yard_paint(c)
    build_pool(c)
