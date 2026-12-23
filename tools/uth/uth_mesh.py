# -*- coding: utf-8 -*-
"""
Minimal geometry accumulator + GLB 2.0 writer for the UTH campus asset.
No third-party glTF libraries: accessors, bufferViews, JPEG textures and the
GLB container are packed by hand (struct + numpy + PIL).
"""
from __future__ import annotations

import io
import json
import math
import struct

import numpy as np
from PIL import Image

MAT_ATLAS = {
    "UTH_AtlasA": "A",
    "UTH_RoofA": "A",
    "UTH_AtlasB": "B",
    "UTH_Glass": None,
    "UTH_PoolWater": None,
}
MAT_ORDER = ["UTH_AtlasA", "UTH_RoofA", "UTH_AtlasB", "UTH_Glass", "UTH_PoolWater"]
UP = np.array([0.0, 1.0, 0.0], dtype=np.float64)


def unit(v):
    v = np.asarray(v, dtype=np.float64)
    n = np.linalg.norm(v)
    return v / n if n > 1e-12 else v


class Group:
    def __init__(self, name):
        self.name = name
        self.pos = []
        self.nrm = []
        self.uv = []
        self.idx = []

    def vert(self, p, n, uv):
        self.pos.append((float(p[0]), float(p[1]), float(p[2])))
        self.nrm.append((float(n[0]), float(n[1]), float(n[2])))
        self.uv.append((float(uv[0]), float(uv[1])))
        return len(self.pos) - 1

    def tris(self):
        return len(self.idx) // 3


class Campus:
    """Geometry accumulator in UTH local coordinates.

    Local frame: x in [-26, 26] (west -> east), z in [0, 56] (front wall ->
    back wall), y up. Front wall (z = 0) faces the Vo Oanh road.
    """

    def __init__(self, atlas_a, atlas_b):
        self.atlases = {"A": atlas_a, "B": atlas_b}
        self.g = {name: Group(name) for name in MAT_ORDER}
        self._uv = {}

    # ------------------------------------------------------------- UV rects
    def uvrect(self, swatch):
        if swatch in self._uv:
            return self._uv[swatch]
        for at in self.atlases.values():
            if swatch in at.sw:
                s = at.sw[swatch]
                W, Hh = s["W"], s["H"]
                # inset half a pixel to avoid bleeding into neighbours
                r = (s["x"] / W, s["y"] / Hh, (s["x"] + s["w"]) / W, (s["y"] + s["h"]) / Hh)
                self._uv[swatch] = r
                return r
        raise KeyError(swatch)

    def _g(self, mat):
        return self.g[mat]

    # ------------------------------------------------------------- low level
    def quad(self, mat, p0, p1, p2, p3, uv0, uv1, uv2, uv3, n=None):
        """p0..p3 counter-clockwise as seen from the visible side."""
        p0, p1, p2, p3 = (np.asarray(p, dtype=np.float64) for p in (p0, p1, p2, p3))
        if n is None:
            n = unit(np.cross(p1 - p0, p2 - p0))
        else:
            n = unit(n)
        g = self._g(mat)
        a = g.vert(p0, n, uv0)
        b = g.vert(p1, n, uv1)
        c = g.vert(p2, n, uv2)
        d = g.vert(p3, n, uv3)
        g.idx.extend((a, b, c, a, c, d))

    def tri(self, mat, p0, p1, p2, uv0, uv1, uv2, n=None):
        p0, p1, p2 = (np.asarray(p, dtype=np.float64) for p in (p0, p1, p2))
        if n is None:
            n = unit(np.cross(p1 - p0, p2 - p0))
        else:
            n = unit(n)
        g = self._g(mat)
        a = g.vert(p0, n, uv0)
        b = g.vert(p1, n, uv1)
        c = g.vert(p2, n, uv2)
        g.idx.extend((a, b, c))

    def quad_rect(self, mat, p0, p1, p2, p3, swatch, n=None, sub=1, swap=False):
        """Single quad (optionally subdivided sub x sub) mapped 0..1 to swatch.
        p0 = bottom-left (uv: u0,v1), p1 = bottom-right (u1,v1), p2 = top-right
        (u1,v0), p3 = top-left (u0,v0) as seen from the visible side."""
        u0, v0, u1, v1 = self.uvrect(swatch)
        p0, p1, p2, p3 = (np.asarray(p, dtype=np.float64) for p in (p0, p1, p2, p3))
        if n is None:
            n = unit(np.cross(p1 - p0, p2 - p0))
        else:
            n = unit(n)
        g = self._g(mat)
        m = max(1, int(sub))
        # bilinear grid
        def P(s, t):
            return (p0 * (1 - s) + p1 * s) * (1 - t) + (p3 * (1 - s) + p2 * s) * t
        def UV(s, t):
            uu = u0 + (u1 - u0) * s
            vv = v1 + (v0 - v1) * t
            return (vv, uu) if swap else (uu, vv)
        base = len(g.pos)
        for j in range(m + 1):
            for i in range(m + 1):
                g.vert(P(i / m, j / m), n, UV(i / m, j / m))
        for j in range(m):
            for i in range(m):
                a = base + j * (m + 1) + i
                b = a + 1
                c = a + (m + 1) + 1
                d = a + (m + 1)
                g.idx.extend((a, b, c, a, c, d))

    # ------------------------------------------------------------- walls
    def wall(self, mat, swatch, cx, y0, cz, nx, nz, w, h, tile=None, ru=None, rv=None,
             y1=None, y0b=None, vflip=False, uflip=False):
        """Vertical panel. Normal = (nx, 0, nz) pointing to the viewer.
        cx, cz = horizontal centre; y0 = bottom height; optionally y1 top."""
        N = unit((nx, 0.0, nz))
        R = np.array([N[2], 0.0, -N[0]])  # viewer's right = cross(up, N)
        if y0b is not None:
            y0 = y0b
        if y1 is None:
            y1 = y0 + h
        hh = y1 - y0
        if tile:
            ru = max(1, int(round(w / tile))) if ru is None else ru
            rv = max(1, int(round(hh / tile))) if rv is None else rv
        ru = 1 if ru is None else max(1, int(ru))
        rv = 1 if rv is None else max(1, int(rv))
        u0, v0, u1, v1 = self.uvrect(swatch)
        if uflip:
            u0, u1 = u1, u0
        if vflip:
            v0, v1 = v1, v0
        g = self._g(mat)
        base = len(g.pos)
        cxz = np.array([cx, 0.0, cz])
        for j in range(rv + 1):
            t = j / rv
            for i in range(ru + 1):
                s = i / ru
                p = cxz - R * (w / 2) + R * (w * s) + np.array([0.0, y0 + hh * t, 0.0])
                uv = (u0 + (u1 - u0) * s, v1 + (v0 - v1) * t)
                g.vert(p, N, uv)
        for j in range(rv):
            for i in range(ru):
                a = base + j * (ru + 1) + i
                b = a + 1
                c = a + (ru + 1) + 1
                d = a + (ru + 1)
                g.idx.extend((a, b, c, a, c, d))

    def plane(self, mat, swatch, x0, z0, x1, z1, y, tile=None, ru=None, rv=None,
              up=True, uvfit=True):
        """Horizontal plane at height y. up=True -> normal +Y."""
        if x0 > x1:
            x0, x1 = x1, x0
        if z0 > z1:
            z0, z1 = z1, z0
        w, d = x1 - x0, z1 - z0
        if tile:
            ru = max(1, int(round(w / tile))) if ru is None else ru
            rv = max(1, int(round(d / tile))) if rv is None else rv
        ru = 1 if ru is None else max(1, int(ru))
        rv = 1 if rv is None else max(1, int(rv))
        u0, v0, u1, v1 = self.uvrect(swatch) if swatch else (0.0, 0.0, 1.0, 1.0)
        g = self._g(mat)
        n = np.array([0.0, 1.0 if up else -1.0, 0.0])
        base = len(g.pos)
        for j in range(rv + 1):
            for i in range(ru + 1):
                p = (x0 + w * i / ru, y, z0 + d * j / rv)
                uv = (u0 + (u1 - u0) * i / ru, v0 + (v1 - v0) * j / rv)
                g.vert(p, n, uv)
        for j in range(rv):
            for i in range(ru):
                a = base + j * (ru + 1) + i
                b = a + 1
                c = a + (ru + 1) + 1
                d = a + (ru + 1)
                if up:
                    g.idx.extend((a, d, c, a, c, b))
                else:
                    g.idx.extend((a, c, d, a, b, c))

    # ------------------------------------------------------------- misc solids
    def box(self, mat, swatch, x0, y0, z0, x1, y1, z1, tile=None, skip=(), faces=None,
            ru=None, rv=None):
        """Axis-aligned box. faces: dict face -> (mat, swatch[, tile]) overrides."""
        faces = faces or {}
        if x0 > x1:
            x0, x1 = x1, x0
        if y0 > y1:
            y0, y1 = y1, y0
        if z0 > z1:
            z0, z1 = z1, z0
        def get(face):
            if face in faces:
                f = faces[face]
                return (f[0], f[1], f[2] if len(f) > 2 else None)
            return (mat, swatch, tile)
        cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
        w, d, hh = x1 - x0, z1 - z0, y1 - y0
        if "front" not in skip:
            m, s, t = get("front")
            self.wall(m, s, cx, y0, z0, 0, -1, w, hh, tile=t, ru=ru, rv=rv)
        if "back" not in skip:
            m, s, t = get("back")
            self.wall(m, s, cx, y0, z1, 0, 1, w, hh, tile=t, ru=ru, rv=rv)
        if "left" not in skip:
            m, s, t = get("left")
            self.wall(m, s, x0, y0, cz, -1, 0, d, hh, tile=t)
        if "right" not in skip:
            m, s, t = get("right")
            self.wall(m, s, x1, y0, cz, 1, 0, d, hh, tile=t)
        if "top" not in skip:
            m, s, t = get("top")
            self.plane(m, s, x0, z0, x1, z1, y1, tile=t, up=True)
        if "bottom" not in skip:
            m, s, t = get("bottom")
            self.plane(m, s, x0, z0, x1, z1, y0, tile=t, up=False)

    def cyl(self, mat, swatch, cx, cz, y0, y1, r, seg=10, tile=None, ru=None, rv=None,
            top=True, bottom=False, r_top=None, n_uv=True):
        """Vertical (optionally tapered) cylinder."""
        r_top = r if r_top is None else r_top
        hh = y1 - y0
        if tile:
            circ = math.tau * max(r, r_top)
            ru = max(1, int(round(circ / tile))) if ru is None else ru
            rv = max(1, int(round(abs(hh) / tile))) if rv is None else rv
        ru = 1 if ru is None else max(1, int(ru))
        rv = 1 if rv is None else max(1, int(rv))
        u0, v0, u1, v1 = self.uvrect(swatch) if swatch else (0, 0, 1, 1)
        g = self._g(mat)
        base = len(g.pos)
        # duplicate columns to allow u wrapping (ru cells around)
        cols = seg * ru
        for k in range(cols + 1):
            a = k / cols * math.tau
            ca, sa = math.cos(a), math.sin(a)
            uu = u0 + (u1 - u0) * (k / cols)
            for j in range(rv + 1):
                t = j / rv
                rr = r + (r_top - r) * t
                p = (cx + ca * rr, y0 + hh * t, cz + sa * rr)
                nrm = unit((ca * hh, (r - r_top), sa * hh)) if n_uv else (ca, 0.0, sa)
                g.vert(p, nrm, (uu, v1 + (v0 - v1) * t))
        for k in range(cols):
            for j in range(rv):
                a = base + k * (rv + 1) + j
                b = base + (k + 1) * (rv + 1) + j
                c = b + 1
                d = a + 1
                aa = (cx + math.cos(k / cols * math.tau) * r, y0, cz + math.sin(k / cols * math.tau) * r)
                # outward winding
                g.idx.extend((a, d, c, a, c, b))
        if top:
            lvl = y1
            n = np.array([0.0, 1.0, 0.0])
            cidx = g.vert((cx, lvl, cz), n, ((u0 + u1) / 2, (v0 + v1) / 2))
            ring = []
            for k in range(seg + 1):
                a = k / seg * math.tau
                p = (cx + math.cos(a) * r_top, lvl, cz + math.sin(a) * r_top)
                uv = ((u0 + u1) / 2 + (math.cos(a) * 0.5) * (u1 - u0),
                      (v0 + v1) / 2 + (math.sin(a) * 0.5) * (v1 - v0))
                ring.append(g.vert(p, n, uv))
            for k in range(seg):
                g.idx.extend((cidx, ring[k + 1], ring[k]))
        if bottom:
            lvl = y0
            n = np.array([0.0, -1.0, 0.0])
            cidx = g.vert((cx, lvl, cz), n, ((u0 + u1) / 2, (v0 + v1) / 2))
            ring = []
            for k in range(seg + 1):
                a = k / seg * math.tau
                p = (cx + math.cos(a) * r, lvl, cz + math.sin(a) * r)
                uv = ((u0 + u1) / 2 + (math.cos(a) * 0.5) * (u1 - u0),
                      (v0 + v1) / 2 + (math.sin(a) * 0.5) * (v1 - v0))
                ring.append(g.vert(p, n, uv))
            for k in range(seg):
                g.idx.extend((cidx, ring[k], ring[k + 1]))

    def disc(self, mat, swatch, cx, y, cz, r, seg=24, up=True, uv_rad=0.5, rot=0.0,
             uv_mirror_x=True):
        """Horizontal disc with planar swatch mapping (centre = swatch centre)."""
        u0, v0, u1, v1 = self.uvrect(swatch) if swatch else (0, 0, 1, 1)
        cu, cv = (u0 + u1) / 2, (v0 + v1) / 2
        su, sv = (u1 - u0) * uv_rad, (v1 - v0) * uv_rad
        n = np.array([0.0, 1.0 if up else -1.0, 0.0])
        g = self._g(mat)
        c = g.vert((cx, y, cz), n, (cu, cv))
        ring = []
        for k in range(seg + 1):
            a = rot + k / seg * math.tau
            ca, sa = math.cos(a), math.sin(a)
            p = (cx + ca * r, y, cz + sa * r)
            sx = -1.0 if uv_mirror_x else 1.0
            ring.append(g.vert(p, n, (cu + ca * su * sx, cv + sa * sv)))
        for k in range(seg):
            if up:
                g.idx.extend((c, ring[k + 1], ring[k]))
            else:
                g.idx.extend((c, ring[k], ring[k + 1]))

    def vdisc(self, mat, swatch, cx, cy, cz, r, nx, nz, seg=24, uv_rad=0.5, phase=0.0):
        """Vertical circular disc (glass porthole / round window) on a wall."""
        N = unit((nx, 0.0, nz))
        R = np.array([N[2], 0.0, -N[0]])
        u0, v0, u1, v1 = self.uvrect(swatch) if swatch else (0, 0, 1, 1)
        cu, cv = (u0 + u1) / 2, (v0 + v1) / 2
        su, sv = (u1 - u0) * uv_rad, (v1 - v0) * uv_rad
        g = self._g(mat)
        C = np.array([cx, cy, cz])
        c = g.vert(C, N, (cu, cv))
        ring = []
        for k in range(seg + 1):
            a = phase + k / seg * math.tau
            p = C + R * (math.cos(a) * r) + UP * (math.sin(a) * r)
            ring.append(g.vert(p, N, (cu + math.cos(a) * su, cv - math.sin(a) * sv)))
        for k in range(seg):
            g.idx.extend((c, ring[k], ring[k + 1]))

    # ------------------------------------------------------------- stats
    def tri_count(self):
        return sum(gr.tris() for gr in self.g.values())


# ===================================================================== GLB export
def _jpeg(arr, quality, name, gray=False):
    """arr HxWx3 float 0..255 (or HxW gray) -> JPEG bytes."""
    a = np.clip(arr, 0, 255).astype(np.uint8)
    im = Image.fromarray(a, "L" if a.ndim == 2 else "RGB")
    bio = io.BytesIO()
    im.save(bio, format="JPEG", quality=quality, optimize=True, subsampling=1)
    return bio.getvalue()


def _orm(atlas):
    """R=1 (AO ignored/white), G=roughness, B=metalness."""
    h, w = atlas.rough.shape
    out = np.zeros((h, w, 3), dtype=np.float32)
    out[..., 0] = 255.0
    out[..., 1] = np.clip(atlas.rough, 0, 1) * 255.0
    out[..., 2] = np.clip(atlas.metal, 0, 1) * 255.0
    return out


def _normal_img(atlas):
    return np.clip(atlas.normal, 0, 255)


def export_glb(path, campus, quality=None):
    """Pack campus geometry + both atlases into a single .glb file."""
    quality = quality or dict(base=82, orm=80, normal=86, emis=78)
    A, B = campus.atlases["A"], campus.atlases["B"]

    # ---- binary buffer + bufferViews + accessors
    blob = bytearray()
    bufferViews = []
    accessors = []

    def add_view(data, target=None):
        while len(blob) % 4:
            blob.append(0)
        off = len(blob)
        blob.extend(data)
        bv = {"buffer": 0, "byteOffset": off, "byteLength": len(data)}
        if target:
            bv["target"] = target
        bufferViews.append(bv)
        return len(bufferViews) - 1

    def add_acc(arr, ctype, atype, count, target=None, minmax=False, normalized=False):
        bv = add_view(arr.tobytes(), target)
        acc = {"bufferView": bv, "componentType": ctype, "count": count, "type": atype}
        if normalized:
            acc["normalized"] = True
        if minmax:
            acc["min"] = [float(x) for x in arr.min(axis=0)]
            acc["max"] = [float(x) for x in arr.max(axis=0)]
        accessors.append(acc)
        return len(accessors) - 1

    # ---- images (JPEG) as bufferViews
    tex_info = {}
    for key, atlas in (("A", A), ("B", B)):
        for kind, arr, q in (
            ("base", atlas.base, quality["base"]),
            ("orm", _orm(atlas), quality["orm"]),
            ("normal", _normal_img(atlas), quality["normal"]),
            ("emis", atlas.emis, quality["emis"]),
        ):
            data = _jpeg(arr, q, f"{key}_{kind}")
            bv = add_view(data)
            tex_info[(key, kind)] = (bv, len(data))

    images = []
    textures = []
    tex_index = {}
    for key in ("A", "B"):
        for kind in ("base", "orm", "normal", "emis"):
            bv, _n = tex_info[(key, kind)]
            images.append({"bufferView": bv, "mimeType": "image/jpeg", "name": f"uth_{key}_{kind}"})
            textures.append({"sampler": 0, "source": len(images) - 1, "name": f"uth_{key}_{kind}"})
            tex_index[(key, kind)] = len(textures) - 1
    samplers = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}]

    def pbr_mat(name, key=None, emissive=1.0, extra=None, base_factor=None, mr_factor=(1.0, 1.0)):
        m = {"name": name, "pbrMetallicRoughness": {
            "metallicFactor": mr_factor[0], "roughnessFactor": mr_factor[1]}}
        if key:
            m["pbrMetallicRoughness"]["baseColorTexture"] = {"index": tex_index[(key, "base")]}
            m["pbrMetallicRoughness"]["metallicRoughnessTexture"] = {"index": tex_index[(key, "orm")]}
            m["normalTexture"] = {"index": tex_index[(key, "normal")], "scale": 1.0}
            if emissive > 0:
                m["emissiveTexture"] = {"index": tex_index[(key, "emis")]}
                m["emissiveFactor"] = [emissive, emissive, emissive]
        else:
            m["pbrMetallicRoughness"]["baseColorFactor"] = base_factor or [1, 1, 1, 1]
        if extra:
            m.update(extra)
        return m

    materials = [
        pbr_mat("UTH_AtlasA", "A", emissive=1.0),
        pbr_mat("UTH_RoofA", "A", emissive=0.0, extra={"extensions": {
            "KHR_materials_clearcoat": {"clearcoatFactor": 0.9, "clearcoatRoughnessFactor": 0.1}}}),
        pbr_mat("UTH_AtlasB", "B", emissive=1.0),
        pbr_mat("UTH_Glass", None, base_factor=[0.06, 0.10, 0.14, 0.55],
                extra={"alphaMode": "BLEND", "doubleSided": True}, mr_factor=(0.2, 0.12)),
        pbr_mat("UTH_PoolWater", None, base_factor=[0.035, 0.10, 0.12, 0.86],
                extra={"alphaMode": "BLEND", "extensions": {
                    "KHR_materials_clearcoat": {"clearcoatFactor": 1.0, "clearcoatRoughnessFactor": 0.04}}},
                mr_factor=(0.25, 0.05)),
    ]

    primitives = []
    total_tris = 0
    total_verts = 0
    for mi, name in enumerate(MAT_ORDER):
        gr = campus.g[name]
        if not gr.idx:
            continue
        pos = np.asarray(gr.pos, dtype=np.float32)
        nrm = np.asarray(gr.nrm, dtype=np.float32)
        uv = np.asarray(gr.uv, dtype=np.float32)
        idx = np.asarray(gr.idx, dtype=np.uint32)
        nv = len(pos)
        a_pos = add_acc(pos, 5126, "VEC3", nv, target=34962, minmax=True)
        a_nrm = add_acc(nrm, 5126, "VEC3", nv, target=34962)
        a_uv = add_acc(uv, 5126, "VEC2", nv, target=34962)
        if nv <= 65535:
            idx16 = idx.astype(np.uint16)
            a_idx = add_acc(idx16, 5123, "SCALAR", len(idx16), target=34963)
        else:
            a_idx = add_acc(idx, 5125, "SCALAR", len(idx), target=34963)
        primitives.append({"attributes": {"POSITION": a_pos, "NORMAL": a_nrm, "TEXCOORD_0": a_uv},
                           "indices": a_idx, "material": mi, "mode": 4})
        total_tris += len(idx) // 3
        total_verts += nv

    # pad blob to 4 bytes
    while len(blob) % 4:
        blob.append(0)

    gltf = {
        "asset": {"version": "2.0", "generator": "black-rain-uth-procedural-builder"},
        "extensionsUsed": ["KHR_materials_clearcoat"],
        "scene": 0,
        "scenes": [{"name": "UTH_Scene", "nodes": [0]}],
        "nodes": [{"name": "UTH_Campus", "mesh": 0}],
        "meshes": [{"name": "UTH_Campus", "primitives": primitives}],
        "materials": materials,
        "textures": textures,
        "images": images,
        "samplers": samplers,
        "accessors": accessors,
        "bufferViews": bufferViews,
        "buffers": [{"byteLength": len(blob)}],
    }

    json_bytes = json.dumps(gltf, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    while len(json_bytes) % 4:
        json_bytes += b" "
    bin_bytes = bytes(blob)
    total = 12 + 8 + len(json_bytes) + 8 + len(bin_bytes)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total))
        f.write(struct.pack("<I4s", len(json_bytes), b"JSON"))
        f.write(json_bytes)
        f.write(struct.pack("<I4s", len(bin_bytes), b"BIN\x00"))
        f.write(bin_bytes)

    stats = dict(tris=total_tris, verts=total_verts, bytes=total,
                 images={f"{k[0]}_{k[1]}": v[1] for k, v in tex_info.items()},
                 prims=[(MAT_ORDER[p["material"]], accessors[p["indices"]]["count"] // 3) for p in primitives])
    return stats
