# -*- coding: utf-8 -*-
"""Hall D (Sanh D): central tower with big round window, mural facade, open
ground-floor canteen, Gate 4 passage, basement ramp fence and vaulted canopy."""
from __future__ import annotations

import math
import numpy as np

from uth_parts import AA, RA, AB, GLASS, WATER, quad_n, fbox, board, window, gable_face, slope, ring, fins
from uth_site import ac_unit, iron_bars


def build_hall_d(c):
    # ============================================================ upper walls
    # tower front / back / sides (y 4.6 .. 24.6)
    c.wall(AA, "wall_bluegrey", 0, 4.6, 43.5, 0, -1, 10.8, 20.0, tile=3.3)
    c.wall(AA, "wall_bluegrey", 0, 4.6, 50.5, 0, 1, 10.8, 20.0, tile=3.3)
    for sx in (-1, 1):
        c.wall(AA, "wall_bluegrey", sx * 5.4, 4.6, 47.0, sx, 0, 7.0, 20.0, tile=3.3)
    # wing front walls
    for sx in (-1, 1):
        c.wall(AA, "wall_bluegrey", sx * 7.95, 4.6, 43.5, 0, -1, 5.1, 11.2, tile=3.3)
        c.wall(AA, "wall_bluegrey", sx * 7.95, 4.6, 51.5, 0, 1, 5.1, 11.2, tile=3.3)
    # wing outer side walls (full height)
    c.wall(AA, "wall_bluegrey", -10.5, 0, 47.5, -1, 0, 8.0, 15.8, tile=3.3)
    c.wall(AA, "wall_bluegrey", 10.5, 0, 47.5, 1, 0, 8.0, 15.8, tile=3.3)
    # right core (basement/service) ground floor walls
    c.wall(AA, "wall_bluegrey", 9.05, 0, 43.5, 0, -1, 2.9, 4.6, tile=3.3, ru=1, rv=1)
    c.wall(AA, "wall_bluegrey", 7.6, 0, 47.5, -1, 0, 8.0, 4.6, tile=3.3, ru=2, rv=1)
    c.wall(AA, "wall_bluegrey", 9.05, 0, 51.5, 0, 1, 2.9, 4.6, tile=3.3, ru=1, rv=1)

    # ============================================================ roofs
    # wing flat roofs + parapets
    for x0w, x1w in ((-10.5, -5.4), (5.4, 10.5)):
        c.plane(AA, "concrete_wall", x0w + 0.1, 43.6, x1w - 0.1, 51.4, 15.79, tile=2.9, ru=2, rv=3)
        c.box(AA, "concrete_wall", x0w, 15.8, 43.36, x1w, 16.32, 43.6, tile=2.7, skip=("bottom", "left", "right"))
        c.box(AA, "concrete_wall", x0w, 15.8, 51.4, x1w, 16.32, 51.64, tile=2.7, skip=("bottom", "left", "right"))
    c.box(AA, "concrete_wall", -10.74, 15.8, 43.6, -10.5, 16.32, 51.4, tile=2.7, skip=("bottom", "back", "front"))
    c.box(AA, "concrete_wall", 10.5, 15.8, 43.6, 10.74, 16.32, 51.4, tile=2.7, skip=("bottom", "back", "front"))
    # rooftop AC units + mast on the wings
    for ax, az in ((-8.6, 45.2), (-7.0, 49.6), (8.4, 45.4), (6.6, 49.8)):
        c.box(AA, "metal_dark", ax - 0.55, 15.79, az - 0.42, ax + 0.55, 16.35, az + 0.42, skip=("bottom",))
    c.cyl(AA, "metal_dark", 8.9, 51.0, 15.8, 18.6, 0.045, seg=6)
    c.box(AA, "metal_dark", 8.3, 17.9, 50.96, 9.5, 17.98, 51.04, skip=("bottom",))

    # tower cornice slab + hip roof
    c.box(AA, "concrete_wall", -6.0, 24.3, 42.9, 6.0, 24.6, 51.1, tile=3.0, skip=("top",))
    slope(c, (0, 26.3, 45.6), (0, 26.3, 48.4), (-5.9, 24.6, 43.0), (-5.9, 24.6, 51.0), tile=2.6, want=(-1, 1, 0))
    slope(c, (0, 26.3, 48.4), (0, 26.3, 45.6), (5.9, 24.6, 51.0), (5.9, 24.6, 43.0), tile=2.6, want=(1, 1, 0))
    u0, v0, u1, v1 = c.uvrect("roof_blue")
    c.tri(RA, (5.9, 24.6, 43.0), (-5.9, 24.6, 43.0), (0, 26.3, 45.6),
          (u0, v1), (u1, v1), ((u0 + u1) / 2, v0))
    c.tri(RA, (-5.9, 24.6, 51.0), (5.9, 24.6, 51.0), (0, 26.3, 48.4),
          (u0, v1), (u1, v1), ((u0 + u1) / 2, v0))
    # hip ridges (thin cream caps following the 4 hips)
    for (ax, az) in ((5.9, 43.0), (-5.9, 43.0)):
        u0c, v0c, u1c, v1c = c.uvrect("wall_cream")
        quad_n(c, AA, (0, 26.36, 45.6), (ax, 24.62, az), (ax, 24.46, az + 0.05), (0, 26.3, 45.62),
               [(u0c, v0c), (u1c, v0c), (u1c, v1c), (u0c, v1c)], (0, 1, 0))
    c.box(AA, "wall_cream", -0.12, 26.26, 45.5, 0.12, 26.42, 48.5, tile=None, skip=("bottom",))
    # lightning rod
    c.cyl(AA, "metal_dark", 0, 47.0, 26.3, 28.4, 0.045, seg=6, top=True, rv=1)

    # ============================================================ facade dressing
    # red louver strips flanking the mural
    c.wall(AA, "red_louver", -8.8, 4.95, 43.46, 0, -1, 3.4, 10.4, tile=1.3)
    c.wall(AA, "red_louver", 8.8, 4.95, 43.46, 0, -1, 3.4, 10.4, tile=1.3)
    fins(c, -8.8, 5.0, 15.3, 43.46, 0, -1, 3.3, pitch=0.50, protrude=0.17, thick=0.08)
    fins(c, 8.8, 5.0, 15.3, 43.46, 0, -1, 3.3, pitch=0.50, protrude=0.17, thick=0.08)
    # gold base moulding above the canteen / gate 4 frontage
    c.wall(AA, "gold_ornament", 0, 4.72, 43.44, 0, -1, 10.8, 0.26, tile=2.4)
    # big blue-yellow mosaic mural with a raised gold frame
    c.wall(AA, "mural", 0, 6.2, 43.44, 0, -1, 13.2, 6.6, ru=1, rv=1)
    c.box(AA, "gold_ornament", -6.82, 5.96, 43.30, 6.82, 6.20, 43.46, tile=2.2, skip=("bottom", "back"))
    c.box(AA, "gold_ornament", -6.82, 12.80, 43.30, 6.82, 13.04, 43.46, tile=2.2, skip=("top", "back"))
    for sx in (-1, 1):
        xa, xb = sorted((sx * 6.58, sx * 6.82))
        c.box(AA, "gold_ornament", xa, 6.20, 43.30, xb, 12.80, 43.46, tile=2.2, skip=("bottom", "top", "back"))
    # red louver band between the mural and the round window
    c.wall(AA, "red_louver", 0, 13.18, 43.44, 0, -1, 8.8, 1.52, tile=1.3)
    fins(c, 0, 13.18, 14.70, 43.44, 0, -1, 8.6, pitch=0.44, protrude=0.15, thick=0.07)
    c.box(AA, "gold_ornament", -4.55, 13.04, 43.32, 4.55, 13.18, 43.46, tile=2.2, skip=("bottom", "back"))
    c.box(AA, "gold_ornament", -4.55, 14.70, 43.32, 4.55, 14.84, 43.46, tile=2.2, skip=("top", "back"))
    # big circular glass window on the tower front
    ring(c, AA, "metal_dark", 0, 18.85, 43.45, 0, -1, 3.42, 3.80, seg=28)
    ring(c, AA, "gold_ornament", 0, 18.85, 43.43, 0, -1, 3.80, 3.94, seg=28)
    c.vdisc(AA, "round_window", 0, 18.85, 43.41, 3.42, 0, -1, seg=28, uv_rad=0.5)
    # rear porthole window (pool side)
    ring(c, AA, "metal_dark", 0, 18.6, 50.46, 0, 1, 2.9, 3.2, seg=24)
    c.vdisc(AA, "round_window", 0, 18.6, 50.50, 2.9, 0, 1, seg=24, uv_rad=0.5)

    # tower side windows
    for sx in (-1, 1):
        for yc, sw in ((8.2, "win_warm2" if sx > 0 else "win_warm"),
                       (12.2, "win_cool" if sx > 0 else "win_warm2"),
                       (16.4, "win_warm" if sx > 0 else "win_cool"),
                       (20.4, "win_cool" if sx > 0 else "win_dark")):
            window(c, sw, sx * 5.4, yc, 47.0, sx, 0, 1.9, 2.2, full=True)
    # tower rear windows
    for xw in (-2.7, 2.7):
        window(c, "win_cool" if xw < 0 else "win_warm", xw, 8.4, 50.5, 0, 1, 1.9, 2.2, full=True)
        window(c, "win_warm2" if xw < 0 else "win_dark", xw, 12.6, 50.5, 0, 1, 1.9, 2.2, full=True)
        window(c, "win_dark" if xw < 0 else "win_cool", xw, 5.5, 50.5, 0, 1, 1.6, 1.5, frame=False)
    # right wing (pool side) side + back windows
    for yc, sw in ((7.6, "win_warm"), (11.2, "win_cool"), (14.0, "win_cool")):
        window(c, sw, 10.5, yc, 45.6, 1, 0, 1.7, 2.0, full=True)
        window(c, "win_warm2" if sw != "win_warm2" else "win_warm", 10.5, yc, 49.2, 1, 0, 1.7, 2.0, full=True)
    for yc, sw in ((8.0, "win_warm"), (11.4, "win_cool"), (14.4, "win_dark")):
        window(c, sw, 7.95, yc, 51.5, 0, 1, 1.7, 2.0, full=True)
    # left wing side + back windows
    for yc, sw in ((8.2, "win_cool"), (12.2, "win_dark")):
        window(c, sw, -10.5, yc, 45.8, -1, 0, 1.7, 2.0, frame=False)
        window(c, sw, -10.5, yc, 49.4, -1, 0, 1.7, 2.0, frame=False)
    window(c, "win_warm", -7.95, 9.4, 51.5, 0, 1, 1.6, 1.9, frame=False)
    # AC units
    ac_unit(c, 5.4, 15.0, 45.5, 1, 0)
    ac_unit(c, 10.5, 5.2, 47.3, 1, 0)
    ac_unit(c, -10.5, 5.6, 47.4, -1, 0)
    ac_unit(c, 5.4, 10.2, 49.0, 1, 0)
    ac_unit(c, -10.5, 9.8, 47.4, -1, 0)
    ac_unit(c, -5.4, 10.6, 44.6, -1, 0)

    # ============================================================ ground floor
    # ---- Gate 4 passage walls (x -9.9 .. -6.9, z 43.5 .. 56)
    c.wall(AA, "concrete_wall", -9.9, 0, 49.75, 1, 0, 12.5, 4.2, tile=2.5)
    # passage side of the partition (x = -6.9, facing -X) with a doorway to the canteen
    c.wall(AA, "concrete_wall", -6.9, 0, 44.85, -1, 0, 2.7, 4.2, tile=2.5, ru=1, rv=2)
    c.wall(AA, "concrete_wall", -6.9, 2.4, 47.3, -1, 0, 2.2, 1.8, tile=2.5, ru=1, rv=1)
    c.wall(AA, "concrete_wall", -6.9, 0, 52.2, -1, 0, 7.6, 4.2, tile=2.5, ru=3, rv=2)
    # canteen side of the partition (x = -6.9, facing +X)
    c.wall(AA, "concrete_wall", -6.9, 0, 44.85, 1, 0, 2.7, 4.2, tile=2.5, ru=1, rv=2)
    c.wall(AA, "concrete_wall", -6.9, 2.4, 47.3, 1, 0, 2.2, 1.8, tile=2.5, ru=1, rv=1)
    c.wall(AA, "concrete_wall", -6.9, 0, 52.2, 1, 0, 7.6, 4.2, tile=2.5, ru=3, rv=2)
    # doorway frame (z 46.2 .. 48.4, y 0.06 .. 2.4)
    c.box(AA, "metal_dark", -6.98, 2.33, 46.14, -6.82, 2.45, 48.46, skip=("top", "bottom"))
    for zj, zj2 in ((46.14, 46.24), (48.36, 48.46)):
        c.box(AA, "metal_dark", -6.98, 0.06, zj, -6.82, 2.33, zj2, skip=("bottom",))
    # glowing EXIT signs: canteen side (+X) and passage side (-X)
    c.box(AA, "metal_dark", -6.9, 2.50, 46.68, -6.842, 2.97, 47.92, skip=("left",))
    c.wall(AA, "sign_exit", -6.838, 2.51, 47.3, 1, 0, 1.15, 0.43, ru=1, rv=1)
    c.box(AA, "metal_dark", -6.958, 2.56, 46.72, -6.9, 3.03, 47.88, skip=("right",))
    c.wall(AA, "sign_exit", -6.96, 2.57, 47.3, -1, 0, 1.15, 0.43, ru=1, rv=1)
    # passage ceiling + lights + header
    c.plane(AA, "concrete_wall", -9.9, 43.5, -6.9, 56, 4.2, tile=3.1, ru=1, rv=4, up=False)
    for zl in (46.0, 50.2, 54.2):
        c.plane(AA, "lamp_globe", -8.95, zl - 0.11, -7.85, zl + 0.11, 4.192, up=False)
    c.box(AA, "concrete_wall", -10.56, 4.0, 43.38, -6.55, 4.72, 43.86, tile=2.4, skip=("bottom",))

    # ---- canteen hall (x -6.9..3.6, z 43.5..51.5) + east bay (x 3.6..7.6, z 46.6..51.5)
    c.plane(AA, "concrete_wall", -6.9, 43.5, 7.6, 51.5, 4.6, tile=3.0, ru=5, rv=3, up=False)
    for xc0, zc0 in ((-6.5, 43.88), (-3.1, 43.88), (0.3, 43.88), (3.3, 43.88), (-6.5, 51.2), (3.3, 51.2),
                     (-3.1, 47.6), (0.3, 47.6)):
        c.box(AA, "concrete_wall", xc0 - 0.21, 0.06, zc0 - 0.21, xc0 + 0.21, 4.6, zc0 + 0.21, skip=("bottom",))
    # floor of the east bay
    c.plane(AB, "yard_tile", 3.6, 46.7, 7.6, 51.5, 0.068, tile=1.75)
    # divider wall (canteen | ramp alcove) and alcove back wall, both solid boxes
    c.box(AA, "concrete_wall", 3.54, 0.06, 43.5, 3.66, 4.6, 46.8, tile=2.5, skip=("bottom",))
    c.box(AA, "concrete_wall", 3.54, 0.06, 46.6, 7.6, 4.6, 46.8, tile=2.5, skip=("bottom", "top"))
    # service counter along the partition wall (split around the Gate 4 doorway)
    for (zc0, zc1) in ((44.15, 46.02), (48.58, 50.9)):
        c.box(AA, "wall_dark", -6.88, 0.06, zc0, -6.02, 1.05, zc1, skip=("bottom", "left", "back", "front"),
              faces={"right": (AA, "wall_dark"), "top": (AA, "metal_dark")})
        c.box(AA, "wall_dark", -6.88, 1.55, zc0 + 0.2, -6.5, 2.35, zc1 - 0.2, skip=("bottom", "left", "back", "front", "top"),
              faces={"right": (AA, "wall_dark")})
        c.box(AA, "metal_dark", -6.86, 2.36, zc0 - 0.04, -6.06, 2.42, zc1 + 0.04, skip=("back",))
        # menu board above
        c.box(AA, "wall_dark", -6.88, 2.62, zc0 + 0.25, -6.80, 3.36, zc1 - 0.25, skip=("left", "back"))
    # serving hatch shelf items (trays / pots)
    for zt in (44.7, 45.2, 45.7, 49.1, 49.6):
        c.box(AA, "metal_dark", -6.62, 1.05, zt - 0.16, -6.28, 1.13, zt + 0.16, skip=("bottom",))
    # kitchen counter in the east bay
    c.box(AA, "wall_dark", 4.3, 0.068, 50.45, 7.1, 1.02, 51.3, skip=("bottom", "back"),
          faces={"top": (AA, "metal_dark")})
    c.box(AA, "metal_dark", 4.2, 1.02, 50.40, 7.15, 1.09, 51.3, skip=("bottom", "back"))
    c.box(AA, "metal_dark", 4.6, 1.09, 50.75, 5.5, 1.62, 51.28, skip=("bottom", "back"))
    c.box(AA, "metal_dark", 6.0, 1.09, 50.8, 6.6, 1.45, 51.28, skip=("bottom", "back"))
    c.box(AA, "wall_dark", 4.4, 1.85, 51.18, 7.2, 2.45, 51.42, skip=("top", "back"))
    # canteen ceiling tube lights
    for (xa, za) in ((-4.8, 46.0), (-4.8, 49.2), (0.9, 46.0), (0.9, 49.2), (5.4, 48.9)):
        c.plane(AA, "lamp_globe", xa - 0.55, za - 0.09, xa + 0.55, za + 0.09, 4.592, up=False)
    # hanging "Can tin" sign on the tower wall over the canteen opening
    board(c, "sign_canteen", -1.65, 5.56, 43.42, 0, -1, 3.4, 0.85, thick=0.08, emblem_back=False)
    # small downlights on the canteen fascia (emissive dots under the slab edge at z=43.52)
    for xl in (-5.4, -3.6, -1.8, 0.0, 1.8):
        c.plane(AA, "lamp_globe", xl - 0.10, 43.56, xl + 0.10, 43.76, 4.59, up=False) if False else None

    # ---- vaulted canopy behind the canteen (z 51.5..54.6)
    cxv, av, bv, ysv = -1.5, 5.4, 1.55, 4.2
    NA = 12
    u0, v0, u1, v1 = c.uvrect("roof_blue")
    ut0, vt0, ut1, vt1 = c.uvrect("concrete_wall")
    for s in range(NA):
        th0 = math.pi * s / NA
        th1 = math.pi * (s + 1) / NA
        def P(th, z, k=0.0):
            return (cxv - (av - k) * math.cos(th), ysv + (bv - k) * math.sin(th), z)
        thm = (th0 + th1) / 2
        nrm = (-bv * math.cos(thm), av * math.sin(thm), 0.0)
        # exterior roof skin (blue tile)
        quad_n(c, RA, P(th0, 51.5), P(th1, 51.5), P(th1, 54.6), P(th0, 54.6),
               [(u0 + (u1 - u0) * 0.5, v0 + (v1 - v0) * 0.45), (u1, v0 + (v1 - v0) * 0.45),
                (u1, v1), (u0 + (u1 - u0) * 0.5, v1)], nrm)
        # interior soffit (concrete)
        ia = ut0 + (ut1 - ut0) * (s / NA)
        ib = ut0 + (ut1 - ut0) * ((s + 1) / NA)
        quad_n(c, AA, P(th0, 51.5, 0.1), P(th1, 51.5, 0.1), P(th1, 54.6, 0.1), P(th0, 54.6, 0.1),
               [(ia, vt0 + 0.2), (ib, vt0 + 0.2), (ib, vt1 - 0.2), (ia, vt1 - 0.2)], (-nrm[0], -nrm[1], 0.0))
        # front arch ring band at z=51.5 (outer)
        quad_n(c, AA, P(th0, 51.52, 0.0), P(th1, 51.52, 0.0), P(th1, 51.52, 0.1), P(th0, 51.52, 0.1),
               [(ia, vt0), (ib, vt0), (ib, vt1), (ia, vt1)], (0, 0, -1))
        # back arch ring band at z=54.6 (toward the pool corridor)
        quad_n(c, AA, P(th0, 54.59, 0.0), P(th1, 54.59, 0.0), P(th1, 54.59, 0.1), P(th0, 54.59, 0.1),
               [(ia, vt0), (ib, vt0), (ib, vt1), (ia, vt1)], (0, 0, 1))
    for px in (-6.72, 3.72):
        c.box(AA, "concrete_wall", px - 0.17, 0.068, 54.2, px + 0.17, 4.2, 54.54, skip=("bottom",))
    # "Canteen UTH" signs: seen from the yard through the canteen, and from the pool corridor
    board(c, "sign_canteen_uth", -1.5, 4.45, 51.43, 0, -1, 3.3, 0.825, thick=0.06, emblem_back=False)
    for px in (-2.9, -0.1):
        c.box(AA, "metal_dark", px - 0.025, 4.86, 51.46, px + 0.025, 5.66, 51.52, skip=("top",))
    board(c, "sign_canteen_uth", -1.5, 5.05, 54.66, 0, 1, 3.2, 0.8, thick=0.06, emblem_back=False)
    for px in (-2.9, -0.1):
        c.box(AA, "metal_dark", px - 0.025, 5.45, 54.58, px + 0.025, 5.74, 54.64, skip=("top",))
    # small warm lamps under the vault (visible from the canteen)
    for xl in (-4.4, -1.5, 1.4):
        c.plane(AA, "lamp_globe", xl - 0.30, 52.9, xl + 0.30, 53.2, 5.24, up=False) if False else None

    # ---- basement ramp alcove front, iron fence, P sign
    c.wall(AA, "concrete_wall", 5.6, 0.06, 43.47, 0, -1, 4.0, 4.54, tile=2.5, ru=2, rv=2)
    c.wall(AA, "arch_dark", 5.75, 0.06, 43.44, 0, -1, 3.3, 2.29, ru=1, rv=1)
    iron_bars(c, 3.95, 7.55, 43.62, 0.06, 1.95, spacing=0.36, thick=0.045)
    iron_bars(c, 43.62, 46.6, 3.95, 0.06, 1.95, spacing=0.36, thick=0.045, axis="z")
    for px, pz in ((3.95, 43.62), (7.55, 43.62), (3.95, 46.6)):
        c.box(AA, "metal_dark", px - 0.055, 0.06, pz - 0.055, px + 0.055, 2.05, pz + 0.055, skip=("bottom",))
    # sloped barrier rail along the top of the fence
    c.box(AA, "metal_dark", 3.93, 1.95, 43.57, 7.57, 2.03, 43.65, skip=("bottom",))
    # P sign on two posts
    for px in (5.12, 6.38):
        c.box(AA, "metal_dark", px - 0.035, 0.06, 43.39, px + 0.035, 3.0, 43.46, skip=("bottom",))
    board(c, "sign_p", 5.75, 2.55, 43.37, 0, -1, 0.95, 0.95, thick=0.05)
    # right core door + vent
    c.wall(AA, "arch_door", 9.05, 0.08, 43.47, 0, -1, 1.3, 2.3, ru=1, rv=1)
    fbox(c, AA, "metal_dark", 9.05, 2.44, 43.5, 0, -1, 1.6, 0.12, 0.1)
    fbox(c, AA, "metal_dark", 9.05, 3.45, 43.5, 0, -1, 1.0, 0.5, 0.07)
    c.wall(AA, "arch_dark", 9.05, 0.07, 51.53, 0, 1, 1.4, 2.3, ru=1, rv=1)
