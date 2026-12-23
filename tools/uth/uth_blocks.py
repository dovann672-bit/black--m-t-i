# -*- coding: utf-8 -*-
"""Khu B, Khu C classroom blocks (arcades) and Khu F tall block with outdoor stair."""
from __future__ import annotations

import math
import numpy as np

from uth_parts import AA, RA, AB, GLASS, WATER, quad_n, fbox, board, window, gable_face, slope, ring, circle_pts
from uth_site import ac_unit


def _w(seed, a, b, ground=False):
    h = (seed * 73 + a * 31 + b * 17 + 11) % 100
    if ground:
        h = (h + 37) % 100
    if h < 24:
        return "win_dark"
    if h < 52:
        return "win_warm" if h % 2 else "win_warm2"
    if h < 78:
        return "win_cool"
    return "win_warm2" if h % 3 else "win_warm"


def build_khu_bc(c, side, seed):
    za, zb = 16.5, 43.5
    fh = 3.6
    floors = 4
    H = fh * floors
    if side < 0:
        outer_x, arcade_x, xs = -26.0, -12.5, -15.0
    else:
        outer_x, arcade_x, xs = 26.0, 12.5, 15.0
    x_lo, x_hi = min(outer_x, xs), max(outer_x, xs)
    xmax_box, xmin_box = max(outer_x, arcade_x), min(outer_x, arcade_x)
    xc_all = (outer_x + arcade_x) / 2
    zc_all = (za + zb) / 2

    # ------------------------------------------------------------ main mass walls
    c.wall(AA, "wall_bluegrey", xs, 0, zc_all, -side, 0, zb - za, H, tile=3.3)     # corridor wall
    c.wall(AA, "wall_bluegrey", outer_x, 0, zc_all, side, 0, zb - za, H, tile=3.3)
    c.wall(AA, "wall_bluegrey", xc_all, 0, za, 0, -1, xmax_box - xmin_box, H, tile=3.3)
    c.wall(AA, "wall_bluegrey", xc_all, 0, zb, 0, 1, xmax_box - xmin_box, H, tile=3.3)

    # ------------------------------------------------------------ roof
    eave_out = outer_x + side * 0.55
    eave_arc = arcade_x - side * 0.55
    rx = (eave_out + eave_arc) / 2
    ry = H + 2.3
    rz0, rz1 = za - 0.45, zb + 0.45
    slope(c, (rx, ry, rz0), (rx, ry, rz1), (eave_out, H, rz0), (eave_out, H, rz1), tile=2.6)
    slope(c, (rx, ry, rz0), (rx, ry, rz1), (eave_arc, H, rz0), (eave_arc, H, rz1), tile=2.6)
    c.box(RA, "roof_blue", rx - 0.19, ry - 0.02, rz0, rx + 0.19, ry + 0.16, rz1, skip=("bottom",))
    half_w = (eave_arc - eave_out) / 2
    gable_face(c, "wall_bluegrey", rx, za, half_w, H, ry, 0, -1, rows=2, tile=3.3)
    gable_face(c, "wall_bluegrey", rx, zb, half_w, H, ry, 0, 1, rows=2, tile=3.3)
    # eave soffit above the arcade overhang
    c.plane(AA, "concrete_wall", min(arcade_x, eave_arc), rz0, max(arcade_x, eave_arc), rz1, H - 0.015,
            tile=2.6, ru=1, rv=11, up=False)
    # eave fascia on the outer side + on the arcade side
    c.box(AA, "wall_cream", outer_x + side * 0.55 - 0.08, H - 0.1, rz0, outer_x + side * 0.55 + 0.08, H + 0.08, rz1,
          tile=3.0, skip=("bottom",))
    c.box(AA, "wall_cream", arcade_x - side * 0.55 - 0.07, H - 0.1, rz0, arcade_x - side * 0.55 + 0.07, H + 0.08, rz1,
          tile=3.0, skip=("bottom",))
    # round louver vents in both gables
    for zz, nz in ((za - 0.02, -1), (zb + 0.02, 1)):
        ring(c, AA, "wall_cream", rx, (H + ry) / 2 + 0.12, zz, 0, nz, 0.62, 0.80, seg=14)
        c.vdisc(AA, "arch_dark", rx, (H + ry) / 2 + 0.12, zz - nz * 0.015, 0.62, 0, nz, seg=12)
    # bargeboards on the rake edges (front & back)
    for zz, nz in ((za - 0.45, -1), (zb + 0.45, 1)):
        for sgn, ex in ((-1, eave_out), (1, eave_arc)):
            u0, v0, u1, v1 = c.uvrect("wall_cream")
            quad_n(c, AA,
                   (rx, ry, zz), (ex, H, zz), (ex, H - 0.24, zz), (rx, ry - 0.24, zz),
                   [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], (0, 0, nz))

    # ------------------------------------------------------------ arcade (piers, arches, slabs)
    nb = 8
    bw = (zb - za) / nb
    pw = 0.30
    R = bw / 2 - pw
    NA = 12
    x_in = arcade_x - side * 0.42
    xa0, xa1 = min(arcade_x, x_in), max(arcade_x, x_in)
    uw0, vv0, uw1, vv1 = c.uvrect("wall_bluegrey")
    xb = arcade_x - side * 0.03            # proud face for the cream arch surrounds
    cu0, cv0, cu1, cv1 = c.uvrect("wall_cream")

    # continuous piers
    for k in range(nb + 1):
        zc = za + k * bw
        c.box(AA, "wall_bluegrey", xa0, 0, zc - pw, xa1, H, zc + pw, tile=3.3, skip=("bottom",))

    for f in range(floors):
        y0 = f * fh
        ytop = y0 + fh
        ys = y0 + 1.95
        # impost blocks on top of every pier at spring level
        for k in range(nb + 1):
            zp = za + k * bw
            ix0, ix1 = sorted((arcade_x + side * 0.08, arcade_x - side * 0.11))
            c.box(AA, "wall_cream", ix0, ys - 0.14, zp - 0.33, ix1, ys + 0.08, zp + 0.33, tile=None,
                  skip=("bottom",))
        for k in range(nb):
            zc = za + (k + 0.5) * bw
            pts = []
            for s in range(NA + 1):
                th = math.pi * s / NA
                pts.append((zc - R * math.cos(th), ys + R * math.sin(th), th))
            for s in range(NA):
                z0c, y0c, th0 = pts[s]
                z1c, y1c, th1 = pts[s + 1]
                ua = uw0 + (uw1 - uw0) * (s / NA)
                ub = uw0 + (uw1 - uw0) * ((s + 1) / NA)
                va = vv0 + (vv1 - vv0) * (1 - (y0c - y0) / fh)
                vb = vv0 + (vv1 - vv0) * (1 - (y1c - y0) / fh)
                vt = vv0 + (vv1 - vv0) * (1 - (ytop - y0) / fh)
                # outer face
                quad_n(c, AA,
                       (arcade_x, y0c, z0c), (arcade_x, y1c, z1c), (arcade_x, ytop, z1c), (arcade_x, ytop, z0c),
                       [(ua, va), (ub, vb), (ub, vt), (ua, vt)], (-side, 0, 0))
                # inner face
                quad_n(c, AA,
                       (x_in, y0c, z0c), (x_in, y1c, z1c), (x_in, ytop, z1c), (x_in, ytop, z0c),
                       [(ua, va), (ub, vb), (ub, vt), (ua, vt)], (side, 0, 0))
                # soffit following the curve
                thm = (th0 + th1) / 2
                want = (0.0, -math.sin(thm), math.cos(thm))
                us = uw0 + (uw1 - uw0) * 0.35
                quad_n(c, AA,
                       (arcade_x, y0c, z0c), (arcade_x, y1c, z1c), (x_in, y1c, z1c), (x_in, y0c, z0c),
                       [(uw0, ua), (uw0, ub), (us, ub), (us, ua)], want)
                # cream arch surround (voussoir band) on the proud outer face
                Rb = R + 0.24
                zb0, yb0 = zc - Rb * math.cos(th0), ys + Rb * math.sin(th0)
                zb1, yb1 = zc - Rb * math.cos(th1), ys + Rb * math.sin(th1)
                ba = cu0 + (cu1 - cu0) * (0.08 + 0.5 * s / NA)
                bb = cu0 + (cu1 - cu0) * (0.08 + 0.5 * (s + 1) / NA)
                bvi = cv0 + (cv1 - cv0) * 0.25
                bvo = cv0 + (cv1 - cv0) * 0.36
                quad_n(c, AA,
                       (xb, y0c, z0c), (xb, y1c, z1c), (xb, yb1, zb1), (xb, yb0, zb0),
                       [(ba, bvi), (bb, bvi), (bb, bvo), (ba, bvo)], (-side, 0, 0))
            # keystone at the crown of the arch
            kx0, kx1 = sorted((arcade_x + side * 0.02, arcade_x - side * 0.10))
            c.box(AA, "wall_cream", kx0, ys + R - 0.10, zc - 0.15, kx1, ys + R + 0.30, zc + 0.15, tile=None,
                  skip=("bottom",))

    # corridor slabs (f = 1..floors)
    for f in range(1, floors + 1):
        y = f * fh
        x0s, x1s = min(arcade_x, xs + side * 0.03), max(arcade_x, xs + side * 0.03)
        skip = ("left",) if side < 0 else ("right",)
        c.box(AA, "concrete_wall", x0s, y - 0.22, za, x1s, y, zb, tile=3.3, skip=skip,
              faces={"top": (AB, "yard_tile", 1.6)})
        c.wall(AA, "concrete_wall", arcade_x - side * 0.02, y - 0.28, zc_all, -side, 0, zb - za, 0.10, tile=3.3)
        # ceiling light strips in the corridor
        if f < floors:
            xc = (arcade_x + xs) / 2 - side * 0.1
            for k in range(nb):
                zc = za + (k + 0.5) * bw
                c.plane(AA, "lamp_globe", xc - 0.5, zc - 0.09, xc + 0.5, zc + 0.09, y - 0.225, up=False)

    # corridor back wall swatches (lit halls / doors seen through arches)
    sw_cycle = ["arch_warm", "arch_cool", "arch_door", "arch_warm", "arch_dark", "arch_cool",
                "arch_door", "arch_warm", "arch_cool", "arch_dark", "arch_warm", "arch_door"]
    for f in range(floors):
        for k in range(nb):
            if f == 0 and k in (3, 4):
                # ground floor: two bays stay as plain wall with windows (covered below)
                continue
            h = (seed * 19 + f * 7 + k * 13) % len(sw_cycle)
            sw = sw_cycle[h]
            zc = za + (k + 0.5) * bw
            c.wall(AA, sw, xs - side * 0.035, f * fh + 0.14, zc, -side, 0, bw - 0.62, fh - 0.40, ru=1, rv=1)

    # ------------------------------------------------------------ corridor balustrades, beams, rafters
    xrail = arcade_x - side * 0.075
    for f in range(1, floors):
        y = f * fh
        # handrail + mid rail + bottom rail along the whole open corridor edge
        c.box(AA, "metal_dark", xrail - 0.045, y + 0.93, za, xrail + 0.045, y + 1.01, zb, skip=("bottom", "left", "right"))
        c.box(AA, "metal_dark", xrail - 0.028, y + 0.47, za, xrail + 0.028, y + 0.53, zb, skip=("bottom", "left", "right"))
        c.box(AA, "metal_dark", xrail - 0.028, y + 0.09, za, xrail + 0.028, y + 0.15, zb, skip=("bottom", "left", "right"))
        for k in range(nb):
            z0o = za + k * bw + pw + 0.10
            z1o = za + (k + 1) * bw - pw - 0.10
            nposts = 6
            for i in range(nposts):
                zp = z0o + (z1o - z0o) * i / (nposts - 1)
                c.box(AA, "metal_dark", xrail - 0.022, y + 0.15, zp - 0.022, xrail + 0.022, y + 0.93, zp + 0.022,
                      skip=("bottom", "top"))
    # cross beams under every corridor slab (seen from the yard through the arches)
    for f in range(1, floors + 1):
        yb = f * fh
        for k in range(nb + 1):
            zc = za + k * bw
            xb0, xb1 = sorted((arcade_x - side * 0.02, xs + side * 0.10))
            c.box(AA, "concrete_wall", xb0, yb - 0.46, zc - 0.13, xb1, yb - 0.24, zc + 0.13, skip=("bottom", "top"))
    # eave rafter tails hanging under the arcade-side roof overhang
    nraf = 26
    for i in range(nraf + 1):
        zr = rz0 + (rz1 - rz0) * i / nraf
        xr0, xr1 = sorted((arcade_x - side * 0.02, eave_arc + side * 0.04))
        c.box(AA, "metal_dark", xr0, H - 0.18, zr - 0.045, xr1, H - 0.02, zr + 0.045,
              skip=("bottom", "top", "left", "right"))

    # ------------------------------------------------------------ facade windows
    cols = [1.35 + i * 2.72 for i in range(4)]
    for fixture, zface, nz in (("front", za, -1), ("back", zb, 1)):
        for f in range(floors):
            yc = f * fh + 2.02
            for ci, dist in enumerate(cols):
                xw = xs + side * dist
                if f == 0 and ci == 0:
                    continue
                sw = _w(seed + (3 if fixture == "back" else 0), f + 1, ci, ground=(f == 0))
                window(c, sw, xw, yc, zface, 0, nz, 1.7, 2.05, full=(fixture == "front" and f > 0))
                if (seed + f * 5 + ci * 3 + (1 if fixture == "back" else 0)) % 4 == 0 and f > 0:
                    ac_unit(c, xw, yc - 1.52, zface, 0, nz)
        # corridor-end windows on the arcade side (upper floors)
        for f in range(1, floors):
            window(c, "win_cool" if (f + seed) % 2 else "win_warm", arcade_x + side * 1.25, f * fh + 2.02,
                   zface, 0, nz, 1.25, 1.7, frame=True)

    # main entrance at the front facade (first column position)
    ex = xs + side * cols[0]
    ez = za
    c.wall(AA, "door_glass", ex, 0.2, ez - 0.03, 0, -1, 2.0, 2.9, ru=1, rv=1)
    fbox(c, AA, "metal_dark", ex, 3.12, ez, 0, -1, 2.5, 0.16, 0.12)
    for s in (-1, 1):
        fbox(c, AA, "metal_dark", ex + s * 1.1, 1.65, ez, 0, -1, 0.16, 2.95, 0.1)
    # canopy + steps
    c.box(AA, "concrete_wall", ex - 1.8, 3.3, ez - 1.25, ex + 1.8, 3.46, ez, skip=("bottom", "back"))
    c.box(AA, "stone_steps", ex - 1.5, 0.06, ez - 0.9, ex + 1.5, 0.22, ez, tile=1.8, skip=("bottom",))
    c.box(AA, "stone_steps", ex - 1.2, 0.06, ez - 1.5, ex + 1.2, 0.12, ez - 0.9, tile=1.8, skip=("bottom",))
    # small sign plaque above the door
    c.wall(AA, "sign_trangbi", ex, 3.62, ez - 0.05, 0, -1, 2.2, 0.375, ru=1, rv=1)

    # cornice bands at floor lines (solid part only, front & back)
    bx0, bx1 = min(xs, outer_x), max(xs, outer_x)
    for f in range(1, floors):
        y = f * fh
        for zf, nz in ((za, -1), (zb, 1)):
            z0, z1 = (zf - 0.11, zf) if nz < 0 else (zf, zf + 0.11)
            sk = ("bottom", "left", "right") + (("back",) if nz < 0 else ("front",))
            c.box(AA, "wall_cream", bx0, y - 0.14, z0, bx1, y + 0.05, z1, tile=2.75, skip=sk)
        # side (outer) cornice band + roof-line band
        ox0, ox1 = sorted((outer_x, outer_x + side * 0.11))
        c.box(AA, "wall_cream", ox0, y - 0.14, za, ox1, y + 0.05, zb, tile=2.75,
              skip=("bottom", "front", "back", "left" if side < 0 else "right"))
    ox0, ox1 = sorted((outer_x, outer_x + side * 0.11))
    c.box(AA, "wall_cream", ox0, H - 0.30, za, ox1, H - 0.06, zb, tile=2.75,
          skip=("bottom", "front", "back", "left" if side < 0 else "right"))

    # ------------------------------------------------------------ outer-facade windows & AC units
    zcols = [za + 2.6 + i * 4.2 for i in range(6)]
    for f in range(floors):
        yc = f * fh + 2.02
        for ci, zw in enumerate(zcols):
            if f == 0 and ci == 2:
                # service door on the outer facade
                c.wall(AA, "arch_door", outer_x + side * 0.02, 0.08, zw, side, 0, 1.5, 2.4, ru=1, rv=1)
                fbox(c, AA, "metal_dark", outer_x, 2.62, zw, side, 0, 1.9, 0.14, 0.12)
                continue
            sw = _w(seed + 31, f + 2, ci + 3, ground=(f == 0))
            window(c, sw, outer_x, yc, zw, side, 0, 1.6, 2.0, full=(ci % 2 == 0 and f > 0))
            if (seed + f * 3 + ci * 2) % 5 == 0 and f > 0:
                ac_unit(c, outer_x, yc - 1.5, zw + 0.55, side, 0)

    # roof vents along the ridge
    for zv in (za + 6.5, za + 13.5, za + 20.5):
        c.box(AA, "concrete_wall", rx - 0.42, ry - 0.55, zv - 0.42, rx + 0.42, ry + 0.35, zv + 0.42, skip=("bottom",))
        c.box(AA, "metal_dark", rx - 0.52, ry + 0.35, zv - 0.52, rx + 0.52, ry + 0.46, zv + 0.52, skip=("bottom",))

    # ------------------------------------------------------------ roof extras
    # roof kitchen water tank on a plinth
    tx = rx - side * 1.5
    tz = 36.5 if side < 0 else 24.0
    c.box(AA, "concrete_wall", tx - 0.9, 15.5, tz - 0.9, tx + 0.9, 15.75, tz + 0.9, skip=("bottom",))
    c.cyl(AA, "metal_dark", tx, tz, 15.75, 17.15, 0.72, seg=10, tile=1.0, ru=4, rv=1)
    # downpipes at the arcade corners
    for zz in (za + 0.35, zb - 0.35):
        c.cyl(AA, "metal_dark", arcade_x - side * 0.07, zz, 0.1, H - 0.1, 0.06, seg=6, rv=5)


def build_khu_f(c):
    x0, x1, z0, z1 = -25.5, -14.0, 46.0, 55.8
    H = 22.0
    xc, zc = (x0 + x1) / 2, (z0 + z1) / 2
    c.wall(AA, "wall_bluegrey", xc, 0, z0, 0, -1, x1 - x0, H, tile=3.3)
    c.wall(AA, "wall_bluegrey", xc, 0, z1, 0, 1, x1 - x0, H, tile=3.3)
    c.wall(AA, "wall_bluegrey", x0, 0, zc, -1, 0, z1 - z0, H, tile=3.3)
    c.wall(AA, "wall_bluegrey", x1, 0, zc, 1, 0, z1 - z0, H, tile=3.3)

    # roof (ridge along z)
    ry = H + 2.4
    e0, e1 = x0 - 0.55, x1 + 0.55
    rz0, rz1 = z0 - 0.45, z1 + 0.45
    rx = (e0 + e1) / 2
    slope(c, (rx, ry, rz0), (rx, ry, rz1), (e0, H, rz0), (e0, H, rz1), tile=2.6)
    slope(c, (rx, ry, rz0), (rx, ry, rz1), (e1, H, rz0), (e1, H, rz1), tile=2.6)
    c.box(RA, "roof_blue", rx - 0.19, ry - 0.02, rz0, rx + 0.19, ry + 0.16, rz1, skip=("bottom",))
    gable_face(c, "wall_bluegrey", rx, z0, (e1 - e0) / 2, H, ry, 0, -1, rows=3, tile=3.3)
    gable_face(c, "wall_bluegrey", rx, z1, (e1 - e0) / 2, H, ry, 0, 1, rows=3, tile=3.3)
    for zz, nz in ((rz0, -1), (rz1, 1)):
        for ex in (e0, e1):
            u0, v0, u1, v1 = c.uvrect("wall_cream")
            quad_n(c, AA, (rx, ry, zz), (ex, H, zz), (ex, H - 0.24, zz), (rx, ry - 0.24, zz),
                   [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], (0, 0, nz))
    for ex in (e0, e1):
        c.box(AA, "wall_cream", ex - 0.08, H - 0.1, rz0, ex + 0.08, H + 0.08, rz1, tile=3.0, skip=("bottom",))
    # roof water tank
    c.box(AA, "concrete_wall", -18.9, 23.75, 51.0, -17.1, 24.0, 52.6, skip=("bottom",))
    c.cyl(AA, "metal_dark", -18.0, 51.8, 24.0, 25.4, 0.74, seg=10, tile=1.0, ru=4, rv=1)
    # roof antenna mast
    c.cyl(AA, "metal_dark", -19.75, 54.2, ry - 0.2, ry + 2.6, 0.055, seg=6, rv=3)

    # gable vents + roof vents
    for zz, nz in ((z0 - 0.02, -1), (z1 + 0.02, 1)):
        ring(c, AA, "wall_cream", rx, H + 1.15, zz, 0, nz, 0.46, 0.62, seg=14)
        c.vdisc(AA, "arch_dark", rx, H + 1.15, zz - nz * 0.015, 0.46, 0, nz, seg=12)
    for zv in (49.0, 53.4):
        c.box(AA, "concrete_wall", rx - 0.38, ry - 0.55, zv - 0.38, rx + 0.38, ry + 0.32, zv + 0.38, skip=("bottom",))
        c.box(AA, "metal_dark", rx - 0.48, ry + 0.32, zv - 0.48, rx + 0.48, ry + 0.42, zv + 0.48, skip=("bottom",))
    # cornice bands
    for f in range(1, 6):
        y = f * 3.5
        c.box(AA, "wall_cream", x0, y - 0.14, z0 - 0.11, x1, y + 0.05, z0, tile=2.6, skip=("bottom", "back", "left", "right"))
        c.box(AA, "wall_cream", x1, y - 0.14, z0, x1 + 0.11, y + 0.05, z1, tile=2.6, skip=("bottom", "left", "front", "back"))
        c.box(AA, "wall_cream", x0, y - 0.14, z1, x1, y + 0.05, z1 + 0.11, tile=2.6, skip=("bottom", "front", "left", "right"))
        c.box(AA, "wall_cream", x0 - 0.11, y - 0.14, z0, x0, y + 0.05, z1, tile=2.6, skip=("bottom", "right", "front", "back"))

    # windows: front (-Z)
    fy = [f * 3.5 + 1.95 for f in range(6)]
    for f, yc in enumerate(fy):
        for ci, xw in enumerate((-23.3, -19.75, -16.2)):
            if f == 0 and ci == 1:
                continue
            sw = _w(41, f + 2, ci + 1, ground=(f == 0))
            window(c, sw, xw, yc, z0, 0, -1, 1.8, 2.1, full=True)
            if (f + ci) % 3 == 1:
                ac_unit(c, xw, yc - 1.55, z0, 0, -1)
        # back (+Z)
        for ci, xw in enumerate((-23.3, -19.75, -16.2)):
            sw = _w(47, f + 5, ci + 2, ground=(f == 0))
            window(c, sw, xw, yc, z1, 0, 1, 1.8, 2.1, full=False)
        # left (-X)
        for ci, zw in enumerate((48.6, 53.2)):
            sw = _w(53, f + 3, ci + 4, ground=(f == 0))
            window(c, sw, x0, yc, zw, -1, 0, 1.7, 2.0, frame=False)
        # right (+X), clear of the stair zone
        for ci, zw in enumerate((52.3, 54.2)):
            sw = _w(59, f + 1, ci + 7, ground=(f == 0))
            window(c, sw, x1, yc, zw, 1, 0, 1.55, 2.0, full=(f < 3))
    # main door on the front facade
    c.wall(AA, "arch_door", -19.75, 0.08, z0 - 0.03, 0, -1, 1.9, 2.7, ru=1, rv=1)
    fbox(c, AA, "metal_dark", -19.75, 2.84, z0, 0, -1, 2.4, 0.16, 0.14)
    c.box(AA, "concrete_wall", -21.4, 3.1, z0 - 1.2, -18.1, 3.26, z0, skip=("bottom", "back"))

    # ------------------------------------------------------------ external staircase (east face)
    xa, xb = x1, x1 + 1.6          # -14 .. -12.4
    run = 2.4
    fz0, fz1 = 47.25, 49.55        # flight span in z
    lzA = (46.28, 47.25)
    lzB = (49.55, 50.52)
    nsteps = 8
    rise = 1.76
    for k in range(1, 12):
        yk = k * rise
        lz = lzA if k % 2 == 0 else lzB
        c.box(AA, "concrete_wall", xa, yk - 0.15, lz[0], xb, yk, lz[1], tile=None, skip=("bottom", "left"))
        # landing parapet (outer edge)
        c.box(AA, "metal_dark", xb - 0.07, yk, lz[0], xb, yk + 0.95, lz[1], skip=("bottom", "left"))
        # door on the wall
        zdoor = 46.76 if k % 2 == 0 else 50.04
        c.wall(AA, "arch_door", x1 + 0.03, yk + 0.02, zdoor, 1, 0, 1.0, 2.1, ru=1, rv=1)
    for k in range(0, 11):
        y0 = k * rise
        up = (k % 2 == 0)       # even k: A -> B (+z)
        z_start = lzA[1] if up else lzB[0]
        dz = 1 if up else -1
        for i in range(nsteps):
            zc = z_start + dz * (i + 0.5) * (run / nsteps)
            yt = y0 + (i + 1) * rise / nsteps
            c.box(AA, "concrete_wall", xa, yt - 0.13, zc - run / nsteps / 2, xb, yt, zc + run / nsteps / 2,
                  skip=("bottom", "left"))
            # sloped outer rail (one thin quad strip per step outer side)
            c.box(AA, "metal_dark", xb - 0.06, yt, zc - run / nsteps / 2, xb, yt + 0.92, zc + run / nsteps / 2,
                  skip=("bottom", "left", "top", "front", "back"))
        # sloped handrail along the flight (quad)
        z0f = z_start
        z1f = z_start + dz * run
        u0, v0, u1, v1 = c.uvrect("metal_dark")
        quad_n(c, AA, (xb - 0.06, y0 + 0.92, z0f), (xb - 0.06, y0 + rise + 0.92, z1f),
               (xb - 0.06, y0 + rise + 0.06, z1f), (xb - 0.06, y0 + 0.06, z0f),
               [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], (1, 0, 0))
    # support posts
    for k in (2, 4, 6, 8, 10):
        yk = k * rise
        for pz in (46.45, 50.35):
            c.box(AA, "concrete_wall", xb - 0.16, 0.05, pz - 0.08, xb, yk - 0.15, pz + 0.08, skip=("bottom", "left"))
    # ground ramp up to the first landing
    c.box(AA, "concrete_wall", xa, 0.05, 45.4, xb, 0.3, 46.3, skip=("bottom", "left"))
