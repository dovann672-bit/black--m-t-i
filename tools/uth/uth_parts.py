# -*- coding: utf-8 -*-
"""Reusable architectural helpers for the UTH campus builder."""
from __future__ import annotations

import math
import numpy as np

AA = "UTH_AtlasA"
RA = "UTH_RoofA"
AB = "UTH_AtlasB"
GLASS = "UTH_Glass"
WATER = "UTH_PoolWater"


def quad_n(c, mat, p0, p1, p2, p3, uvs, want):
    """Quad with winding chosen so its normal faces `want`."""
    p0, p1, p2, p3 = (np.asarray(p, dtype=np.float64) for p in (p0, p1, p2, p3))
    uvs = list(uvs)
    n = np.cross(p1 - p0, p2 - p0)
    if float(np.dot(n, np.asarray(want, dtype=np.float64))) < 0:
        p1, p3 = p3, p1
        uvs[1], uvs[3] = uvs[3], uvs[1]
    c.quad(mat, p0, p1, p2, p3, uvs[0], uvs[1], uvs[2], uvs[3])


def fbox(c, mat, sw, cx, cy, cz, nx, nz, w_along, h, protrude, tile=None, back=0.02):
    """Box attached to a wall (wall plane passes through cx,cz), sticking out by
    `protrude` along the outward normal (nx, nz)."""
    y0, y1 = cy - h / 2, cy + h / 2
    if nz != 0:
        if nz < 0:
            x0, x1 = cx - w_along / 2, cx + w_along / 2
            z0, z1 = cz - protrude, cz + back
            skip = ("back", "bottom")
        else:
            x0, x1 = cx - w_along / 2, cx + w_along / 2
            z0, z1 = cz - back, cz + protrude
            skip = ("front", "bottom")
    else:
        if nx < 0:
            x0, x1 = cx - protrude, cx + back
            z0, z1 = cz - w_along / 2, cz + w_along / 2
            skip = ("right", "bottom")
        else:
            x0, x1 = cx - back, cx + protrude
            z0, z1 = cz - w_along / 2, cz + w_along / 2
            skip = ("left", "bottom")
    c.box(mat, sw, x0, y0, z0, x1, y1, z1, tile=tile, skip=skip)


def board(c, sw, cx, yc, cz, nx, nz, w, h, mat=AA, thick=0.07, backing=AA, back_sw="metal_dark",
          emblem_back=False):
    """Sign board: bright face quad + slim backing box behind it."""
    c.wall(mat, sw, cx, yc - h / 2, cz, nx, nz, w, h, ru=1, rv=1)
    if thick > 0:
        eps = 0.012
        if nz != 0:
            if nz < 0:
                x0, x1, z0, z1 = cx - w / 2 - 0.04, cx + w / 2 + 0.04, cz + eps, cz + eps + thick
            else:
                x0, x1, z0, z1 = cx - w / 2 - 0.04, cx + w / 2 + 0.04, cz - eps - thick, cz - eps
        else:
            if nx < 0:
                x0, x1, z0, z1 = cx + eps, cx + eps + thick, cz - w / 2 - 0.04, cz + w / 2 + 0.04
            else:
                x0, x1, z0, z1 = cx - eps - thick, cx - eps, cz - w / 2 - 0.04, cz + w / 2 + 0.04
        c.box(backing, back_sw, x0, yc - h / 2 - 0.04, z0, x1, yc + h / 2 + 0.04, z1, skip=("bottom",))
    if emblem_back:
        c.wall(mat, sw, cx, yc - h / 2, cz + (0.008 if nz < 0 else -0.008), -nx, -nz, w, h, ru=1, rv=1)


def window(c, sw, cx, yc, cz, nx, nz, w, h, mat=AA, frame=True, full=False,
           frame_mat=AA, frame_sw="wall_cream"):
    """Window pane + optional sills / full frame + slim cross mullions."""
    c.wall(mat, sw, cx, yc - h / 2, cz, nx, nz, w, h, ru=1, rv=1)
    if not frame:
        return
    # sill + lintel
    fbox(c, frame_mat, frame_sw, cx, yc - h / 2 - 0.05, cz, nx, nz, w + 0.30, 0.10, 0.15)
    fbox(c, frame_mat, frame_sw, cx, yc + h / 2 + 0.045, cz, nx, nz, w + 0.24, 0.09, 0.10)
    if full:
        for s in (-1, 1):
            if nz != 0:
                jx = cx + s * (w / 2 + 0.045)
                fbox(c, frame_mat, frame_sw, jx, yc, cz, nx, nz, 0.09, h, 0.07)
            else:
                jz = cz + s * (w / 2 + 0.045)
                fbox(c, frame_mat, frame_sw, cx, yc, jz, nx, nz, 0.09, h, 0.07)
    # dark divider mullions (vertical + horizontal) over the lit pane
    fbox(c, AA, "metal_dark", cx, yc, cz, nx, nz, 0.06, h, 0.055, back=0.0)
    fbox(c, AA, "metal_dark", cx, yc + (0.12 if h > 1.4 else 0.0), cz, nx, nz, w, 0.06, 0.055, back=0.0)


def gable_face(c, sw, cx, z, half_w, y_base, y_apex, nx, nz, rows=4, tile=3.4, mat=AA):
    """Triangular gable wall built from horizontal trapezoid rows (tiled swatch)."""
    u0, v0, u1, v1 = c.uvrect(sw)
    N = (nx, 0.0, nz)
    H = y_apex - y_base
    for r in range(rows):
        yb = y_base + H * r / rows
        yt = y_base + H * (r + 1) / rows
        hb = half_w * (y_apex - yb) / H
        ht = max(0.0, half_w * (y_apex - yt) / H)
        nc = max(1, int(round(2 * hb / tile)))
        if ht <= 1e-6:
            # top row collapses to a triangle fan at the apex
            for i in range(nc):
                s0, s1 = i / nc, (i + 1) / nc
                xbl, xbr = cx - hb + 2 * hb * s0, cx - hb + 2 * hb * s1
                p = [np.array((xbl, yb, z)), np.array((xbr, yb, z)), np.array((cx, yt, z))]
                uv = [(u0, v1), (u1, v1), ((u0 + u1) * 0.5, v0)]
                if float(np.dot(np.cross(p[1] - p[0], p[2] - p[0]), N)) < 0:
                    p[1], p[2] = p[2], p[1]
                    uv[1], uv[2] = uv[2], uv[1]
                c.tri(mat, p[0], p[1], p[2], uv[0], uv[1], uv[2], n=N)
            continue
        for i in range(nc):
            s0, s1 = i / nc, (i + 1) / nc
            xbl, xbr = cx - hb + 2 * hb * s0, cx - hb + 2 * hb * s1
            xtl, xtr = cx - ht + 2 * ht * s0, cx - ht + 2 * ht * s1
            p = [(xbl, yb, z), (xbr, yb, z), (xtr, yt, z), (xtl, yt, z)]
            uv = [(u0, v1), (u1, v1), (u1, v0), (u0, v0)]
            quad_n(c, mat, p[0], p[1], p[2], p[3], uv, N)


def slope(c, a0, a1, b0, b1, tile=2.6, mat=RA, sw="roof_blue", ru=None, rv=None, want=(0, 1, 0)):
    """Tiled roof slope. a0-a1 = upper (ridge) edge, b0-b1 = lower (eave) edge."""
    a0, a1, b0, b1 = (np.asarray(p, dtype=np.float64) for p in (a0, a1, b0, b1))
    Lu = float(np.linalg.norm(a1 - a0))
    Lv = float(np.linalg.norm(b0 - a0))
    ru = max(1, int(round(Lu / tile))) if ru is None else ru
    rv = max(1, int(round(Lv / tile))) if rv is None else rv
    u0, v0, u1, v1 = c.uvrect(sw)
    g = c.g[mat]
    U = a1 - a0
    V = b0 - a0
    n = np.cross(U, V)
    n = n / (np.linalg.norm(n) + 1e-12)
    flip = float(np.dot(n, np.asarray(want, dtype=np.float64))) < 0
    nn = -n if flip else n
    base = len(g.pos)
    for j in range(rv + 1):
        t = j / rv
        for i in range(ru + 1):
            s = i / ru
            p = a0 + U * s + (b0 - a0) * t + (b1 - b0 - (a1 - a0)) * (s * t)
            g.vert(p, nn, (u0 + (u1 - u0) * s, v0 + (v1 - v0) * t))
    for j in range(rv):
        for i in range(ru):
            a = base + j * (ru + 1) + i
            b = a + 1
            cc = a + (ru + 1) + 1
            d = a + (ru + 1)
            if flip:
                g.idx.extend((a, cc, b, a, d, cc))
            else:
                g.idx.extend((a, b, cc, a, cc, d))


def ring(c, mat, sw, cx, cy, cz, nx, nz, r0, r1, seg=24, mat_sw=None):
    """Flat annular ring on a vertical wall facing (nx, nz)."""
    N = np.array([nx, 0.0, nz], dtype=np.float64)
    N = N / np.linalg.norm(N)
    R = np.array([N[2], 0.0, -N[0]])
    U = np.array([0.0, 1.0, 0.0])
    C = np.array([cx, cy, cz], dtype=np.float64)
    u0, v0, u1, v1 = c.uvrect(sw)
    for k in range(seg):
        a0 = k / seg * math.tau
        a1 = (k + 1) / seg * math.tau
        def P(r, a):
            return C + R * (math.cos(a) * r) + U * (math.sin(a) * r)
        p0 = P(r0, a0); p1 = P(r0, a1); p2 = P(r1, a1); p3 = P(r1, a0)
        # fake radial uv inside swatch
        ua = u0 + (u1 - u0) * (k / seg)
        ub = u0 + (u1 - u0) * ((k + 1) / seg)
        quad_n(c, mat, p0, p1, p2, p3,
               [(ua, v0 + (v1 - v0) * 0.5), (ub, v0 + (v1 - v0) * 0.5), (ub, v1), (ua, v1)], N)


def circle_pts(cx, cy, r, seg, a0=0.0, a1=math.pi):
    return [(cx + r * math.cos(a0 + (a1 - a0) * k / seg), cy + r * math.sin(a0 + (a1 - a0) * k / seg))
            for k in range(seg + 1)]


def fins(c, cx, y0, y1, z, nx, nz, w, pitch=0.44, protrude=0.16, thick=0.07, mat=AA, sw="metal_dark",
         margin=0.14):
    """Rows of horizontal louver slats on a vertical facade plane at depth z.
    Protrudes along (nx, nz) which must be a unit axis direction."""
    if nz != 0:
        y = y0 + margin
        while y < y1 - margin * 0.5:
            if nz > 0:
                c.box(mat, sw, cx - w / 2, y - thick / 2, z, cx + w / 2, y + thick / 2, z + protrude,
                      skip=("front", "left", "right"))
            else:
                c.box(mat, sw, cx - w / 2, y - thick / 2, z - protrude, cx + w / 2, y + thick / 2, z,
                      skip=("back", "left", "right"))
            y += pitch
    else:
        x = cx + margin
        while x < cx + w - margin * 0.5:
            if nx > 0:
                c.box(mat, sw, z + 0, y0, x - thick / 2, z, y1, x + thick / 2, skip=("left", "top", "bottom"))
            x += pitch

