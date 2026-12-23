# -*- coding: utf-8 -*-
"""Site works: grounds, curbs, boundary wall, gates, Nha 4 and front-yard props."""
from __future__ import annotations

import math
import numpy as np

from uth_parts import AA, RA, AB, GLASS, WATER, quad_n, fbox, board, window, gable_face, slope, ring

GY = 0.06


def build_ground(c):
    # --- front yard (red brick) ---
    c.plane(AB, "brick_red", -26, 0, 26, 13, 0.06, tile=2.2)
    # ground under and around Hall A (links the front yard, lanes and school yard)
    c.plane(AB, "yard_concrete", -8.2, 13.0, 8.2, 24.0, 0.06, tile=3.6)
    # strips between Hall A / blocks and front yard
    c.plane(AB, "yard_concrete", -26, 13, -12.5, 16.5, 0.06, tile=3.3)
    c.plane(AB, "yard_concrete", 12.5, 13, 26, 16.5, 0.06, tile=3.3)
    # two vehicle lanes either side of Hall A (Gate 2 -> school yard)
    c.plane(AB, "yard_concrete", -12.5, 13, -8.2, 24, 0.06, tile=3.6)
    c.plane(AB, "yard_concrete", 8.2, 13, 12.5, 24, 0.06, tile=3.6)
    # central school yard
    c.plane(AB, "yard_concrete", -12.5, 24, 12.5, 43.5, 0.06, tile=2.2)
    # back stage ground
    c.plane(AB, "yard_concrete", -26, 43.5, 11.6, 56, 0.06, tile=2.6)
    # pool deck around the basin
    c.plane(AB, "pool_deck", 11.6, 43.5, 26, 45.2, 0.07, tile=1.8)
    c.plane(AB, "pool_deck", 11.6, 52.8, 26, 56, 0.07, tile=1.8)
    c.plane(AB, "pool_deck", 11.6, 45.2, 13.6, 52.8, 0.07, tile=1.8)
    c.plane(AB, "pool_deck", 24.2, 45.2, 26, 52.8, 0.07, tile=1.8)
    # lower corridors under Khu B / Khu C arcades
    c.plane(AB, "yard_tile", -15.0, 16.5, -12.5, 43.5, 0.062, tile=1.8)
    c.plane(AB, "yard_tile", 12.5, 16.5, 15.0, 43.5, 0.062, tile=1.5)
    # canteen, terrace and Gate 4 passage floors
    c.plane(AB, "yard_tile", -6.9, 43.5, 3.6, 51.5, 0.068, tile=1.75)
    c.plane(AB, "pool_deck", -6.9, 51.5, 3.9, 54.6, 0.07, tile=1.8)
    c.plane(AB, "yard_concrete", -9.9, 43.5, -6.9, 56, 0.068, tile=2.5)
    # central tiled walkway (Hall A -> Hall D)
    c.plane(AB, "yard_tile", -2.6, 24, 2.6, 43.5, 0.088, tile=1.75)
    # low edging along the walkway
    for ex in (-2.73, 2.6):
        c.box(AB, "pool_deck", ex, 0.05, 24.0, ex + 0.13, 0.13, 43.5, skip=("bottom",), ru=1, rv=11)


def iron_bars(c, x0, x1, z, y0, y1, spacing=0.55, thick=0.05, sw="metal_dark", mat=AA,
              rails=True, axis="x", fix=0.0):
    """Vertical bars between x0..x1 at depth z (axis='x'), or along z0..z1 at x."""
    n = max(1, int(round((x1 - x0) / spacing)))
    for i in range(n + 1):
        p = x0 + (x1 - x0) * i / n
        if axis == "x":
            c.box(mat, sw, p - thick / 2, y0, z - thick / 2, p + thick / 2, y1, z + thick / 2,
                  skip=("bottom",))
        else:
            c.box(mat, sw, z - thick / 2, y0, p - thick / 2, z + thick / 2, y1, p + thick / 2,
                  skip=("bottom",))
    if rails:
        if axis == "x":
            c.box(mat, sw, x0 - 0.05, y0, z - 0.03, x1 + 0.05, y0 + 0.055, z + 0.03, skip=("bottom", "top", "left", "right"))
            c.box(mat, sw, x0 - 0.05, y1 - 0.055, z - 0.035, x1 + 0.05, y1, z + 0.035, skip=("bottom", "top", "left", "right"))
        else:
            c.box(mat, sw, z - 0.03, y0, x0 - 0.05, z + 0.03, y0 + 0.055, x1 + 0.05, skip=("bottom", "top", "front", "back"))
            c.box(mat, sw, z - 0.035, y1 - 0.055, x0 - 0.05, z + 0.035, y1, x1 + 0.05, skip=("bottom", "top", "front", "back"))


def pillar(c, x, z, size, y0, y1, sw="concrete_wall", cap=True, mat=AA, cap_sw="wall_cream",
           lantern=False, lantern_h=0.42, lantern_size=0.32, skip=("bottom",)):
    c.box(mat, sw, x - size / 2, y0, z - size / 2, x + size / 2, y1, z + size / 2, skip=skip)
    yt = y1
    if cap:
        cs = size + 0.16
        c.box(mat, cap_sw, x - cs / 2, y1, z - cs / 2, x + cs / 2, y1 + 0.14, z + cs / 2,
              skip=("bottom",))
        yt = y1 + 0.14
    if lantern:
        ls = lantern_size
        c.box(mat, "lamp_globe", x - ls / 2, yt, z - ls / 2, x + ls / 2, yt + lantern_h, z + ls / 2,
              faces={"front": (mat, "lamp_globe"), "back": (mat, "lamp_globe"),
                     "left": (mat, "lamp_globe"), "right": (mat, "lamp_globe"),
                     "top": (mat, "metal_dark")})


def build_boundary(c):
    # ------------------------------------------------ front wall (z = 0..0.35)
    segs = [(-26.0, -20.0), (-16.4, -3.8), (3.8, 15.6), (19.2, 26.0)]
    for x0, x1 in segs:
        c.box(AA, "concrete_wall", x0, 0, 0, x1, 2.4, 0.35, tile=2.4, skip=("bottom",))
        # metal fence on top
        iron_bars(c, x0 + 0.25, x1 - 0.25, 0.175, 2.4, 3.22, spacing=0.56)
    # intermediate + corner pillars
    for x in (-25.72, -22.6, -14.2, -11.8, -9.2, -6.6, 6.2, 8.6, 11.0, 13.4, 21.6, 23.4, 25.72):
        corner = abs(x) > 25
        pillar(c, x, 0.18, 0.56 if corner else 0.5, 0.0, 3.05 if corner else 2.86, skip=())
    # ------------------------------------------------ Gate 1 (x -20.0..-16.4)
    for gx in (-20.0, -16.4):
        pillar(c, gx, 0.25, 0.62, 0.0, 3.4, skip=())
    c.box(AA, "wall_cream", -20.0, 2.92, -0.02, -16.4, 3.68, 0.48, tile=2.4, skip=("bottom",))
    board(c, "sign_gate1", -18.2, 3.30, -0.035, 0, -1, 2.1, 0.70)
    # ------------------------------------------------ Gate 3 (x 15.6..19.2)
    for gx in (15.6, 19.2):
        pillar(c, gx, 0.25, 0.62, 0.0, 3.4, skip=())
    c.box(AA, "wall_cream", 15.6, 2.92, -0.02, 19.2, 3.68, 0.48, tile=2.4, skip=("bottom",))
    board(c, "sign_gate3", 17.4, 3.30, -0.035, 0, -1, 2.1, 0.70)
    # ------------------------------------------------ Gate 2 (main, x -3.8..3.8)
    for gx in (-4.25, 4.25):
        pillar(c, gx, 0.3, 0.85, 0.0, 4.35, sw="concrete_wall", cap_sw="wall_cream",
               lantern=True, lantern_h=0.46, lantern_size=0.34, skip=())
    c.box(AA, "concrete_wall", -4.75, 4.32, -0.05, 4.75, 5.42, 0.55, tile=2.4, skip=("bottom",))
    board(c, "sign_gate2", 0.0, 4.86, -0.062, 0, -1, 3.2, 0.8)
    # low decorative caps on the beam ends
    for gx in (-4.75, 4.75):
        c.box(AA, "wall_cream", gx - 0.12, 5.42, -0.1, gx + 0.12, 5.62, 0.6, skip=("bottom",))

    # ------------------------------------------------ west / east boundary walls
    # (west wall stops at Khu B / resumes behind it; the blocks form the wall there)
    c.box(AA, "concrete_wall", -26.0, 0, 0.35, -25.62, 2.4, 16.5, tile=2.4, skip=("bottom",))
    c.box(AA, "concrete_wall", -26.0, 0, 43.5, -25.62, 2.4, 56.0, tile=2.4, skip=("bottom",))
    c.box(AA, "concrete_wall", 25.62, 0, 0.35, 26.0, 2.4, 16.5, tile=2.4, skip=("bottom",))
    c.box(AA, "concrete_wall", 25.62, 0, 43.5, 26.0, 2.4, 56.0, tile=2.4, skip=("bottom",))
    # ------------------------------------------------ back wall (z 55.65..56) with Gate 4 opening
    c.box(AA, "concrete_wall", -26.0, 0, 55.65, -9.9, 2.6, 56.0, tile=2.4, skip=("bottom",))
    c.box(AA, "concrete_wall", -6.9, 0, 55.65, 26.0, 2.6, 56.0, tile=2.4, skip=("bottom",))
    for gx in (-9.9, -6.9):
        pillar(c, gx, 55.82, 0.62, 0.0, 3.35, skip=())
    c.box(AA, "wall_cream", -10.15, 3.0, 55.6, -6.65, 3.72, 56.05, tile=2.4, skip=("bottom",))
    board(c, "sign_gate4", -8.4, 3.36, 56.058, 0, 1, 2.1, 0.70)
    c.wall(AA, "sign_gate4", -8.4, 3.01, 52.6, 0, -1, 1.8, 0.6, ru=1, rv=1)  # hanging inside passage
    c.box(AA, "metal_dark", -9.35, 3.6, 52.5, -7.45, 3.66, 52.6, skip=("bottom",))
    # lantern over Gate 4
    c.box(AA, "lamp_globe", -8.58, 3.72, 55.72, -8.22, 4.08, 55.96,
          faces={"front": (AA, "lamp_globe"), "back": (AA, "lamp_globe"), "left": (AA, "lamp_globe"),
                 "right": (AA, "lamp_globe"), "top": (AA, "metal_dark")})


def build_bollards(c):
    for gx in (-3.45, 3.45):
        for gz in (1.5, 3.1):
            c.cyl(AA, "concrete_wall", gx, gz, 0.06, 0.88, 0.13, seg=8, tile=None, ru=1, rv=1)
            c.cyl(AA, "metal_dark", gx, gz, 0.80, 0.88, 0.135, seg=8, top=False)
    # stone planters flanking the lane ends (visual) -- small kerb blocks
    for sx in (-1, 1):
        for gz in (12.6,):
            c.box(AB, "pool_deck", sx * 8.35 - 0.25, 0.05, gz, sx * 8.35 + 0.25, 0.5, gz + 0.5,
                  skip=("bottom",))


def build_flag(c):
    fx, fz = 21.6, 11.4
    c.box(AA, "concrete_wall", fx - 0.42, 0.05, fz - 0.42, fx + 0.42, 0.42, fz + 0.42, skip=("bottom",))
    c.cyl(AA, "metal_dark", fx, fz, 0.42, 10.4, 0.075, seg=8, r_top=0.05, rv=4)
    # flag (red with yellow star)
    u0, v0, u1, v1 = c.uvrect("flag_vn")
    for dzz, nz in ((-0.03, -1), (0.03, 1)):
        z = fz + dzz
        p0, p1, p2, p3 = (fx + 0.05, 9.2, z), (fx + 1.95, 9.12, z), (fx + 1.95, 10.35, z), (fx + 0.05, 10.42, z)
        quad_n(c, AB, p0, p1, p2, p3, [(u0, v1), (u1, v1), (u1, v0), (u0, v0)], (0, 0, nz))


def build_nha4(c):
    x0, x1, z0, z1, h = 19.5, 25.5, 1.5, 10.5, 7.2
    c.box(AA, "wall_cream", x0, 0, z0, x1, h, z1, tile=3.4, skip=("bottom",))
    # roof slab + parapet
    c.plane(AA, "concrete_wall", x0 + 0.1, z0 + 0.1, x1 - 0.1, z1 - 0.1, h - 0.02, tile=3.4)
    c.box(AA, "wall_cream", x0, h, z0, x1, h + 0.42, z0 + 0.2, tile=2.0, skip=("bottom",))
    c.box(AA, "wall_cream", x0, h, z1 - 0.2, x1, h + 0.42, z1, tile=2.0, skip=("bottom",))
    c.box(AA, "wall_cream", x0, h, z0 + 0.2, x0 + 0.2, h + 0.42, z1 - 0.2, tile=2.0, skip=("bottom",))
    c.box(AA, "wall_cream", x1 - 0.2, h, z0 + 0.2, x1, h + 0.42, z1 - 0.2, tile=2.0, skip=("bottom",))
    # front facade (faces -Z)
    window(c, "win_warm2", 21.1, 4.15, z0, 0, -1, 1.45, 1.75, full=True)
    window(c, "win_dark", 23.9, 4.15, z0, 0, -1, 1.45, 1.75, full=True)
    window(c, "win_warm", 21.1, 1.75, z0, 0, -1, 1.45, 1.75, full=True)
    window(c, "win_cool", 23.9, 1.75, z0, 0, -1, 1.45, 1.75, full=True)
    board(c, "sign_house4", 22.5, 6.25, z0 - 0.03, 0, -1, 2.1, 1.05, thick=0.05)
    # west facade (faces the Gate 3 yard, -X)
    for zc, sw, yc in ((3.6, "win_cool", 4.6), (8.6, "win_warm", 4.6), (3.6, "win_dark", 1.85)):
        window(c, sw, x0, yc, zc, -1, 0, 1.45, 1.75, full=True)
    # entrance door on the west facade with a small canopy
    c.wall(AA, "arch_door", x0 - 0.02, 0.06, 8.6, -1, 0, 1.35, 2.45)
    c.box(AA, "concrete_wall", x0 - 0.9, 2.55, 7.5, x0, 2.72, 9.7, skip=("bottom",))
    board(c, "sign_house4", x0 - 0.35, 3.12, 8.6, -1, 0, 1.5, 0.75, thick=0.05)
    # east / south facade windows (visible from boundary side / pool)
    window(c, "win_dark", x1, 4.4, 4.2, 1, 0, 1.4, 1.7, frame=False)
    window(c, "win_warm", x1, 4.4, 7.8, 1, 0, 1.4, 1.7, frame=False)
    window(c, "win_cool", 22.5, 4.4, z1, 0, 1, 1.6, 1.8, frame=False)
    # roof water tank + AC unit
    c.cyl(AA, "metal_dark", 23.6, 7.4, 7.2, 8.6, 0.72, seg=10, tile=1.0, ru=4, rv=1)
    c.box(AA, "metal_dark", 20.2, 7.2, 2.3, 21.1, 7.9, 2.85, skip=("bottom",))
    c.box(AA, "metal_dark", 20.2, 7.2, 7.6, 20.75, 7.8, 8.5, skip=("bottom",))
    # AC condenser on the west facade
    ac_unit(c, x0, 3.1, 6.4, -1, 0)


def ac_unit(c, cx, cy, cz, nx, nz, w=0.82, h=0.56, d=0.34):
    """Small outdoor AC condenser hung on a facade."""
    if nz != 0:
        if nz < 0:
            x0, x1, z0, z1 = cx - w / 2, cx + w / 2, cz - d, cz
            skip = ("back",)
        else:
            x0, x1, z0, z1 = cx - w / 2, cx + w / 2, cz, cz + d
            skip = ("front",)
    else:
        if nx < 0:
            x0, x1, z0, z1 = cx - d, cx, cz - w / 2, cz + w / 2
            skip = ("right",)
        else:
            x0, x1, z0, z1 = cx, cx + d, cz - w / 2, cz + w / 2
            skip = ("left",)
    c.box(AA, "metal_dark", x0, cy - h / 2, z0, x1, cy + h / 2, z1, skip=skip + ("bottom",))
    # fan grille hint (dark inset quad)
    c.wall(AA, "arch_dark", cx + (nx * (d + 0.005)), cy, cz + (nz * (d + 0.005)), nx, nz,
           w * 0.5, h * 0.62, ru=1, rv=1)


def build_guard_booth(c):
    """Small security booth just inside Gate 2 (left of the main axis)."""
    x0, x1, z0, z1 = -6.9, -5.0, 1.15, 2.85
    xc, zc = (x0 + x1) / 2, (z0 + z1) / 2
    # plinth
    c.box(AA, "concrete_wall", x0 - 0.08, 0.055, z0 - 0.08, x1 + 0.08, 0.26, z1 + 0.08, skip=("bottom",), tile=1.2)
    # lower wall band
    c.box(AA, "wall_cream", x0, 0.26, z0, x1, 1.02, z1, skip=("bottom", "top"), ru=2, rv=1)
    # corner posts (full height)
    for px in (x0, x1 - 0.2):
        for pz in (z0, z1 - 0.2):
            c.box(AA, "wall_cream", px, 0.26, pz, px + 0.2, 2.2, pz + 0.2, skip=("bottom",))
    # glazing band (swatch windows on every face)
    window(c, "win_warm", xc, 1.60, z0, 0, -1, 1.42, 1.08, full=False)
    window(c, "win_warm2", xc, 1.60, z1, 0, 1, 1.42, 1.08, frame=False)
    window(c, "win_cool", x0, 1.60, zc, -1, 0, 1.22, 1.08, frame=False)
    window(c, "win_cool", x1, 1.60, zc, 1, 0, 1.22, 1.08, frame=False)
    # head band + roof slab
    c.box(AA, "wall_bluegrey", x0 - 0.03, 2.18, z0 - 0.03, x1 + 0.03, 2.46, z1 + 0.03, skip=("bottom",), ru=2, rv=1)
    c.box(AA, "concrete_wall", x0 - 0.24, 2.46, z0 - 0.24, x1 + 0.24, 2.62, z1 + 0.24, skip=("bottom",), tile=1.4)
    # small roof AC unit
    c.box(AA, "metal_dark", x0 - 0.02, 2.62, z0 + 0.25, x0 + 0.55, 2.98, z0 + 0.95, skip=("bottom",))
    # under-roof light strip + door step
    c.wall(AA, "lamp_globe", xc, 2.26, z0 - 0.04, 0, -1, 0.7, 0.08, ru=1, rv=1)
    c.box(AA, "stone_steps", x1, 0.055, zc - 0.5, x1 + 0.45, 0.24, zc + 0.5, skip=("bottom", "left"))


def build_bike_shelter(c):
    """Steel-framed, blue-roofed shelter over the front-left motorbike parking."""
    x0, x1 = -25.05, -13.95
    zf, zb = 1.15, 8.25
    yf, yb = 2.98, 2.62
    def yr(z):
        return yf + (yb - yf) * (z - zf) / (zb - zf)
    # columns + base plates
    for px in (-24.85, -21.4, -17.6, -14.15):
        for pz, pz2 in ((zf + 0.32, zf + 0.42), (zb - 0.5, zb - 0.4)):
            px = min(max(px, x0 + 0.1), x1 - 0.1)
            c.box(AA, "metal_dark", px - 0.06, 0.06, pz - 0.06, px + 0.06, yr(pz), pz + 0.06, skip=("bottom",))
            c.box(AA, "metal_dark", px - 0.14, 0.06, pz - 0.14, px + 0.14, 0.13, pz + 0.14, skip=("bottom",))
    # longitudinal edge beams (front/back) and purlins
    c.box(AA, "metal_dark", x0, yf - 0.14, zf + 0.26, x1, yf - 0.02, zf + 0.38, skip=("bottom",))
    c.box(AA, "metal_dark", x0, yb - 0.14, zb - 0.56, x1, yb - 0.02, zb - 0.44, skip=("bottom",))
    for pz in (zf, 2.3, 3.5, 4.7, 5.9, 7.1, zb):
        zz = pz
        c.box(AA, "metal_dark", x0 - 0.05, yr(zz) - 0.115, zz - 0.045, x1 + 0.05, yr(zz) - 0.025, zz + 0.045, skip=("bottom",))
    # roof (top + underside) and fascia
    slope(c, (x0, yf, zf), (x1, yf, zf), (x0, yb, zb), (x1, yb, zb), tile=1.7, mat=RA, sw="roof_blue")
    slope(c, (x0, yf - 0.05, zf), (x1, yf - 0.05, zf), (x0, yb - 0.05, zb), (x1, yb - 0.05, zb),
          tile=1.7, mat=AA, sw="metal_dark", want=(0, -1, 0))
    c.box(AA, "metal_dark", x0 - 0.05, yf - 0.16, zf - 0.04, x1 + 0.05, yf + 0.02, zf + 0.02, skip=("bottom",))
    # gutters + corner downpipes
    for px, yz, pz in ((x1 + 0.04, yb, zb + 0.04), (x0 - 0.04, yb, zb + 0.04)):
        c.cyl(AA, "metal_dark", px, pz, 0.06, yz, 0.05, seg=6)
    c.box(AA, "metal_dark", x0 - 0.05, yb - 0.1, zb - 0.02, x1 + 0.05, yb + 0.02, zb + 0.07, skip=("bottom",))
    # a small "NHÀ 4"-style blue parking marker board at the front-right corner of the shelter
    for px in (-14.3,):
        c.box(AA, "metal_dark", px - 0.04, 0.06, 9.0, px + 0.04, 2.35, 9.08, skip=("bottom",))
    c.wall(AA, "arch_dark", -14.26, 1.55, 9.035, 0, -1, 1.2, 0.8, ru=1, rv=1)


def build_curbs(c):
    # slim kerbs along the two vehicle lanes beside Hall A
    for xc in (-12.36, -8.34, 8.34, 12.36):
        c.box(AA, "concrete_wall", xc - 0.08, 0.055, 13.25, xc + 0.08, 0.21, 23.95, tile=2.2, skip=("bottom",))
    # kerb ring around the central lawn-less yard sides (edges of the walkway)
    c.box(AA, "concrete_wall", -12.42, 0.055, 43.42, -2.62, 0.20, 43.58, tile=2.2, skip=("bottom",))
    c.box(AA, "concrete_wall", 2.62, 0.055, 43.42, 12.42, 0.20, 43.58, tile=2.2, skip=("bottom",))
    for xc in (-12.42, 12.42):
        c.box(AA, "concrete_wall", xc - 0.08, 0.055, 24.08, xc + 0.08, 0.20, 43.42, tile=2.2, skip=("bottom",))


def build_front_props(c):
    build_curbs(c)
    build_guard_booth(c)
    build_bike_shelter(c)
    # trash bins (the yard-mouth bin sits under the Khu C arcade against the
    # corridor wall, keeping the Hall A / arcade vehicle entrance clear)
    for (bx, bz) in ((4.55, 12.3), (-5.2, 12.2), (14.35, 25.0), (-11.7, 41.6), (12.2, 44.2)):
        c.cyl(AA, "metal_dark", bx, bz, 0.06, 0.92, 0.26, seg=8, r_top=0.29, rv=1)
    # drain covers / manholes
    for (mx, mz, mr) in ((6.0, 8.5, 0.38), (-10.5, 18.5, 0.34), (10.4, 21.0, 0.34),
                         (4.2, 37.6, 0.38), (-6.5, 41.0, 0.34), (-17.0, 44.4, 0.34)):
        c.disc(AA, "metal_dark", mx, 0.074, mz, mr, seg=12)
