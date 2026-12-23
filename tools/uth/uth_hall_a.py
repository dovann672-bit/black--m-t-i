# -*- coding: utf-8 -*-
"""Hall A (Sanh A): columned porch, red louver wall, blue tiled gable roof and
the golden roof terrace right behind the ridge."""
from __future__ import annotations

import math
import numpy as np

from uth_parts import AA, RA, AB, GLASS, WATER, quad_n, fbox, board, window, gable_face, slope, ring, fins
from uth_site import ac_unit


def build_hall_a(c):
    # ------------------------------------------------------------- podium steps
    for z0, z1, yt in ((12.55, 13.05, 0.18), (13.05, 13.55, 0.36), (13.55, 17.42, 0.54)):
        c.box(AA, "stone_steps", -5.9, 0.05, z0, 5.9, yt, z1, tile=2.0, skip=("bottom",))
    # stepped stone cheeks flanking the stairs
    for sx in (-1, 1):
        xa, xb = sorted((sx * 5.9, sx * 6.28))
        c.box(AA, "stone_steps", xa, 0.05, 12.55, xb, 0.26, 13.05, tile=1.0, skip=("bottom",))
        c.box(AA, "stone_steps", xa, 0.05, 13.05, xb, 0.42, 13.55, tile=1.0, skip=("bottom",))
        c.box(AA, "stone_steps", xa, 0.05, 13.55, xb, 0.66, 17.42, tile=1.2, skip=("bottom",))

    # ------------------------------------------------------------- four white columns
    for x in (-4.5, -1.5, 1.5, 4.5):
        c.box(AA, "column_white", x - 0.44, 0.54, 15.2 - 0.44, x + 0.44, 0.9, 15.2 + 0.44, skip=("bottom",))
        c.cyl(AA, "column_white", x, 15.2, 0.90, 1.08, 0.39, seg=20, r_top=0.345, top=True)
        c.cyl(AA, "column_white", x, 15.2, 1.08, 6.42, 0.31, seg=20, tile=1.2)
        c.cyl(AA, "column_white", x, 15.2, 6.42, 6.58, 0.325, seg=20, r_top=0.40, top=True)
        c.cyl(AA, "column_white", x, 15.2, 6.58, 6.72, 0.40, seg=20, r_top=0.42, top=False)
        c.box(AA, "column_white", x - 0.44, 6.72, 15.2 - 0.44, x + 0.44, 7.02, 15.2 + 0.44, skip=("top",))

    # pendant lanterns under the porch ceiling
    for xl, zl in ((-3.0, 15.5), (3.0, 15.5), (0.0, 15.5)):
        c.box(AA, "metal_dark", xl - 0.02, 6.55, zl - 0.02, xl + 0.02, 7.02, zl + 0.02, skip=("top",))
        c.box(AA, "lamp_globe", xl - 0.13, 6.36, zl - 0.13, xl + 0.13, 6.56, zl + 0.13,
              faces={"top": (AA, "metal_dark")})
        c.box(AA, "metal_dark", xl - 0.16, 6.56, zl - 0.16, xl + 0.16, 6.60, zl + 0.16, skip=("top",))

    # ------------------------------------------------------------- porch side walls
    for sx in (-1, 1):
        c.wall(AA, "wall_cream", sx * 8.2, 0.54, 15.675, sx, 0, 3.45, 7.66, tile=3.4)
        c.wall(AA, "wall_cream", sx * 8.18, 0.54, 15.675, -sx, 0, 3.45, 7.66, tile=3.4)
        # outer face windows on the lanes
        window(c, "win_warm" if sx < 0 else "win_cool", sx * 8.2, 5.2, 16.3, sx, 0, 1.3, 1.9, full=False)

    # ------------------------------------------------------------- entablature + porch soffit
    c.box(AA, "wall_cream", -8.8, 7.02, 13.95, 8.8, 8.2, 14.55, tile=3.3, skip=("top", "bottom"))
    c.plane(AA, "concrete_wall", -8.8, 13.95, 8.8, 14.55, 7.02, tile=2.2, ru=8, rv=1, up=False)
    c.plane(AA, "concrete_wall", -8.18, 14.55, 8.18, 17.4, 7.02, tile=2.9, ru=6, rv=1, up=False)
    # small gold frieze line on the beam front
    c.wall(AA, "gold_ornament", 0, 7.12, 13.93, 0, -1, 17.0, 0.22, tile=2.2)

    # ------------------------------------------------------------- red louver facade (z = 17.4)
    c.wall(AA, "red_louver", -5.025, 0.54, 17.4, 0, -1, 6.35, 6.48, tile=1.3)
    c.wall(AA, "red_louver", 5.025, 0.54, 17.4, 0, -1, 6.35, 6.48, tile=1.3)
    c.wall(AA, "red_louver", 0, 4.75, 17.4, 0, -1, 3.7, 2.27, tile=1.3)
    # protruding horizontal slats over the three louver panels
    fins(c, -5.025, 0.60, 6.98, 17.4, 0, -1, 6.25, pitch=0.46, protrude=0.15, thick=0.075)
    fins(c, 5.025, 0.60, 6.98, 17.4, 0, -1, 6.25, pitch=0.46, protrude=0.15, thick=0.075)
    fins(c, 0.0, 4.80, 6.98, 17.4, 0, -1, 3.62, pitch=0.46, protrude=0.15, thick=0.075)
    # door recess + frame + double glass door
    c.box(AA, "metal_dark", -1.85, 0.54, 17.40, 1.85, 4.75, 17.62, skip=("bottom", "back", "left", "right", "top"),
          faces={"front": (AA, "door_glass")}, tile=None)
    c.box(AA, "metal_dark", -1.98, 4.66, 17.30, 1.98, 4.80, 17.42, skip=("bottom", "back"))
    for sx in (-1, 1):
        c.box(AA, "metal_dark", sx * 1.88 - 0.10, 0.54, 17.30, sx * 1.88 + 0.10, 4.66, 17.42,
              skip=("bottom", "back"))
    # wall sconces
    for sx in (-2.75, 2.75):
        c.box(AA, "metal_dark", sx - 0.05, 5.86, 17.3, sx + 0.05, 5.94, 17.41, skip=("front", "top", "back"))
        c.wall(AA, "lamp_globe", sx, 5.52, 17.33, 0, -1, 0.24, 0.3, ru=1, rv=1)

    # ------------------------------------------------------------- gables + roof
    gable_face(c, "wall_cream", 0, 13.96, 8.8, 8.2, 13.2, 0, -1, rows=5, tile=3.3)
    gable_face(c, "wall_cream", 0, 20.0, 8.8, 8.2, 13.2, 0, 1, rows=5, tile=3.3)
    # small round louver vent + gold trim in the front pediment
    ring(c, AA, "gold_ornament", 0, 12.05, 13.955, 0, -1, 0.42, 0.60, seg=16)
    c.vdisc(AA, "arch_dark", 0, 12.05, 13.94, 0.42, 0, -1, seg=12)
    slope(c, (0, 13.2, 13.55), (0, 13.2, 20.15), (-8.8, 8.2, 13.55), (-8.8, 8.2, 20.15), tile=2.6)
    slope(c, (0, 13.2, 13.55), (0, 13.2, 20.15), (8.8, 8.2, 13.55), (8.8, 8.2, 20.15), tile=2.6)
    c.box(RA, "roof_blue", -0.18, 13.2, 13.5, 0.18, 13.4, 20.18, skip=("bottom",))
    # eave fascias + gutters
    for sx in (-1, 1):
        c.box(AA, "wall_cream", sx * 8.78 - 0.09, 8.02, 13.55, sx * 8.78 + 0.09, 8.24, 20.15,
              tile=3.3, skip=("bottom",))
        c.cyl(AA, "metal_dark", sx * 8.86, 13.72, 0.06, 8.05, 0.065, seg=6, rv=4)
        c.cyl(AA, "metal_dark", sx * 8.86, 20.02, 0.06, 8.05, 0.065, seg=6, rv=4)
    # bargeboards on both rake edges (front & back)
    for zz, nz in ((13.93, -1), (20.17, 1)):
        for ex in (-8.86, 8.86):
            u0, v0, u1, v1 = c.uvrect("wall_cream")
            quad_n(c, AA, (0, 13.24, zz), (ex, 8.2, zz), (ex, 7.96, zz), (0, 13.0, zz),
                   [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], (0, 0, nz))

    # school name in red letters on the gable forehead
    c.box(AA, "wall_cream", -4.9, 8.16, 13.86, 4.9, 9.50, 13.95, tile=2.75, skip=("top", "bottom", "back"))
    c.wall(AA, "sign_school", 0, 8.83, 13.855, 0, -1, 9.55, 1.19, ru=1, rv=1)
    # golden bronze relief in the pediment
    c.box(AA, "wall_cream", -2.25, 9.62, 13.84, 2.25, 11.72, 13.95, tile=None, skip=("top", "bottom", "back"),
          faces={"front": (AA, "bronze_relief")})

    # ------------------------------------------------------------- rear block with golden terrace
    bx0, bx1, bz0, bz1 = -8.2, 8.2, 20.0, 24.0
    c.wall(AA, "wall_cream", 0, 0, bz1, 0, 1, 16.4, 9.42, tile=3.3)                        # rear facade
    for sx in (-1, 1):
        c.wall(AA, "wall_cream", sx * 8.2, 0, 22.0, sx, 0, 4.0, 9.42, tile=3.3)            # side walls
        c.wall(AA, "wall_cream", sx * 8.2, 0, 18.7, sx, 0, 2.6, 8.2, tile=3.3)             # front block sides
    # parapet (gold trim inside, cream outside)
    c.box(AA, "wall_cream", -8.32, 9.42, 23.74, 8.32, 9.95, 23.98, tile=2.7, skip=("bottom",))
    c.box(AA, "wall_cream", -8.32, 9.42, 20.15, 8.32, 9.95, 20.39, tile=2.7, skip=("bottom",))
    for sx in (-1, 1):
        c.box(AA, "wall_cream", sx * 8.06, 9.42, 20.39, sx * 8.32, 9.95, 23.74, tile=2.7, skip=("bottom",))
    # golden embossed terrace floor
    c.plane(AA, "gold_ornament", -8.06, 20.39, 8.06, 23.74, 9.44, tile=2.05, up=True)
    # gold inner trim line on top of the parapet
    c.box(AA, "gold_ornament", -8.36, 9.95, 23.70, 8.36, 10.03, 24.0, tile=2.0, skip=("bottom",))
    c.box(AA, "gold_ornament", -8.36, 9.95, 20.13, 8.36, 10.03, 20.41, tile=2.0, skip=("bottom",))
    for sx in (-1, 1):
        c.box(AA, "gold_ornament", sx * 8.04 - 0.03, 9.95, 20.41, sx * 8.04 + 0.03, 10.03, 23.70, tile=None,
              skip=("bottom", "left", "right"))
    # rear facade: gold frieze, windows, door and steps
    c.wall(AA, "gold_ornament", 0, 8.3, 24.03, 0, 1, 15.2, 0.95, tile=2.5)
    for xw, sw in ((-5.6, "win_warm"), (-1.9, "win_dark"), (1.9, "win_warm2"), (5.6, "win_cool")):
        window(c, sw, xw, 5.55, 24.0, 0, 1, 1.6, 2.0, full=True)
    window(c, "win_cool", -5.6, 1.95, 24.0, 0, 1, 1.6, 1.9, full=False)
    window(c, "win_warm", 5.6, 1.95, 24.0, 0, 1, 1.6, 1.9, full=False)
    # rear door
    c.box(AA, "metal_dark", -1.5, 0.54, 23.9, 1.5, 3.86, 24.02, skip=("bottom", "back"),
          faces={"back": (AA, "door_glass")})
    c.box(AA, "stone_steps", -1.9, 0.05, 24.0, 1.9, 0.33, 24.95, tile=1.8, skip=("bottom", "front"))
    c.wall(AA, "lamp_globe", 0, 4.35, 24.05, 0, 1, 0.3, 0.28, ru=1, rv=1)
    # side windows of the rear block
    for sx, sw1, sw2 in ((-1, "win_dark", "win_warm"), (1, "win_warm2", "win_cool")):
        window(c, sw1, sx * 8.2, 5.55, 21.35, sx, 0, 1.25, 1.9, full=False)
        window(c, sw2, sx * 8.2, 5.55, 22.75, sx, 0, 1.25, 1.9, full=False)
    # front-block side windows (lanes)
    for sx in (-1, 1):
        window(c, "win_dark" if sx < 0 else "win_warm2", sx * 8.2, 5.35, 18.8, sx, 0, 1.3, 1.9, full=True)
        ac_unit(c, sx * 8.2, 3.9, 19.3, sx, 0)
    # rear block downpipes
    for sx in (-8.3, 8.3):
        c.cyl(AA, "metal_dark", sx, 23.86, 0.1, 9.3, 0.06, seg=6, rv=5)
