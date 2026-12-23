# -*- coding: utf-8 -*-
"""Independent validator for public/models/env/uth_campus_detail.glb + meta JSON.

Parses the GLB container by hand (no glTF libs) and checks: structure, byte
ranges, bounds, normals, UV range, indices, material extensions, JPEG payloads,
triangle budget, file size and consistency with uth_campus_meta.json.
Exit code 0 = all checks pass.
"""
from __future__ import annotations

import io
import json
import math
import os
import struct
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
GLB = os.path.join(ROOT, "public", "models", "env", "uth_campus_detail.glb")
META = os.path.join(ROOT, "public", "models", "env", "uth_campus_meta.json")

FAILS = []
WARNS = []
CHECKS = 0


def check(cond, msg):
    global CHECKS
    CHECKS += 1
    if not cond:
        FAILS.append(msg)
    return cond


def read_glb(path):
    data = open(path, "rb").read()
    magic, version, total = struct.unpack_from("<4sII", data, 0)
    check(magic == b"glTF", "magic != glTF")
    check(version == 2, f"version {version} != 2")
    check(total == len(data), f"header length {total} != file size {len(data)}")
    off = 12
    jlen, jtype = struct.unpack_from("<I4s", data, off)
    check(jtype == b"JSON", "first chunk not JSON")
    js = json.loads(data[off + 8:off + 8 + jlen].decode("utf-8"))
    off += 8 + jlen
    blen, btype = struct.unpack_from("<I4s", data, off)
    check(btype == b"BIN\x00", "second chunk not BIN")
    blob = data[off + 8:off + 8 + blen]
    check(off + 8 + blen == len(data), "trailing bytes after BIN chunk")
    check(jlen % 4 == 0 and blen % 4 == 0, "chunks not 4-byte aligned")
    return js, blob, len(data)


CTYPE = {
    5120: ("i1", 1),
    5121: ("u1", 1),
    5122: ("<i2", 2),
    5123: ("<u2", 2),
    5125: ("<u4", 4),
    5126: ("<f4", 4),
}
NCOMP = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def read_accessor(js, blob, idx):
    acc = js["accessors"][idx]
    bv = js["bufferViews"][acc["bufferView"]]
    dt, size = CTYPE[acc["componentType"]]
    nc = NCOMP[acc["type"]]
    count = acc["count"]
    stride = bv.get("byteStride", size * nc)
    start = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    check(start + (count - 1) * stride + size * nc <= bv.get("byteOffset", 0) + bv["byteLength"],
          f"accessor {idx} overruns bufferView")
    raw = np.frombuffer(blob, dtype=np.uint8, count=(count - 1) * stride + size * nc, offset=start)
    if stride == size * nc:
        arr = np.frombuffer(raw.tobytes(), dtype=dt).reshape(count, nc)
    else:
        arr = np.stack([np.frombuffer(raw[i * stride:i * stride + size * nc].tobytes(), dtype=dt)
                        for i in range(count)])
    return acc, arr


def main():
    js, blob, size = read_glb(GLB)
    print("=" * 72)
    print("FILE  ", os.path.relpath(GLB, ROOT))
    print("SIZE  ", f"{size:,} bytes ({size / 1048576:.2f} MB)")
    check(size < 6 * 1024 * 1024, f"GLB {size} bytes >= 6 MB")

    # ---- asset / structure
    check(js["asset"]["version"] == "2.0", "asset.version != 2.0")
    check(js.get("extensionsUsed") == ["KHR_materials_clearcoat"], f"extensionsUsed {js.get('extensionsUsed')}")
    check(js.get("extensionsRequired") is None, "unexpected extensionsRequired")
    check(len(js["scenes"]) == 1 and js["scenes"][0]["nodes"] == [0], "scene node list")
    check(len(js["nodes"]) == 1 and js["nodes"][0]["name"] == "UTH_Campus", "node UTH_Campus")
    check("translation" not in js["nodes"][0] and "rotation" not in js["nodes"][0], "node has transform")
    check(len(js["meshes"]) == 1, "one mesh expected")
    check(js["buffers"] == [{"byteLength": len(blob)}], "buffer byteLength")

    # ---- bufferViews fit inside blob
    for i, bv in enumerate(js["bufferViews"]):
        check(bv["byteOffset"] + bv["byteLength"] <= len(blob), f"bufferView {i} out of range")
        check(bv["byteOffset"] % 4 == 0, f"bufferView {i} unaligned")

    # ---- materials / textures / images
    mats = {m["name"]: m for m in js["materials"]}
    print("MATS  ", ", ".join(mats))
    for req in ("UTH_AtlasA", "UTH_RoofA", "UTH_AtlasB", "UTH_PoolWater"):
        check(req in mats, f"missing material {req}")
    cc = mats["UTH_RoofA"].get("extensions", {}).get("KHR_materials_clearcoat", {})
    check(abs(cc.get("clearcoatFactor", 0) - 0.9) < 1e-6 and abs(cc.get("clearcoatRoughnessFactor", 0) - 0.1) < 1e-6,
          f"RoofA clearcoat {cc}")
    pw = mats["UTH_PoolWater"]
    pcc = pw.get("extensions", {}).get("KHR_materials_clearcoat", {})
    check(abs(pcc.get("clearcoatFactor", 0) - 1.0) < 1e-6 and abs(pcc.get("clearcoatRoughnessFactor", 0) - 0.04) < 1e-6,
          f"PoolWater clearcoat {pcc}")
    check(pw.get("alphaMode") == "BLEND", "PoolWater not BLEND")
    check(abs(pw["pbrMetallicRoughness"]["roughnessFactor"] - 0.05) < 1e-6 and
          abs(pw["pbrMetallicRoughness"]["metallicFactor"] - 0.25) < 1e-6, "PoolWater factors")
    for nm in ("UTH_AtlasA", "UTH_AtlasB"):
        m = mats[nm]
        pbr = m["pbrMetallicRoughness"]
        check("baseColorTexture" in pbr and "metallicRoughnessTexture" in pbr, f"{nm} missing pbr textures")
        check("normalTexture" in m and "emissiveTexture" in m, f"{nm} missing normal/emissive")
        check(m.get("emissiveFactor") == [1.0, 1.0, 1.0], f"{nm} emissiveFactor")
    check("emissiveTexture" not in mats["UTH_RoofA"], "RoofA should not be emissive")

    ntex = len(js["textures"])
    for m in js["materials"]:
        refs = []
        pbr = m.get("pbrMetallicRoughness", {})
        for k in ("baseColorTexture", "metallicRoughnessTexture"):
            if k in pbr:
                refs.append(pbr[k]["index"])
        for k in ("normalTexture", "emissiveTexture"):
            if k in m:
                refs.append(m[k]["index"])
        for r in refs:
            check(0 <= r < ntex, f"{m['name']} bad texture index {r}")
    for i, im in enumerate(js["images"]):
        bv = js["bufferViews"][im["bufferView"]]
        raw = blob[bv["byteOffset"]:bv["byteOffset"] + bv["byteLength"]]
        try:
            pil = Image.open(io.BytesIO(raw))
            pil.load()
            w, h = pil.size
            check(w in (1024, 2048) and h in (1024, 2048), f"image {im['name']} odd size {w}x{h}")
            print(f"  IMG {im['name']:<14} {w}x{h} {pil.mode:<4} {len(raw):>8,} bytes  {im['mimeType']}")
        except Exception as e:  # noqa: BLE001
            check(False, f"image {im['name']} decode failed: {e}")
    for i, t in enumerate(js["textures"]):
        check(0 <= t["source"] < len(js["images"]) and 0 <= t["sampler"] < len(js["samplers"]), f"texture {i} refs")

    # ---- primitives
    prims = js["meshes"][0]["primitives"]
    total_tris = 0
    total_verts = 0
    gmin = np.array([1e9, 1e9, 1e9])
    gmax = -gmin
    for p in prims:
        mname = js["materials"][p["material"]]["name"]
        check(p.get("mode", 4) == 4, f"{mname} mode != TRIANGLES")
        pos_acc, pos = read_accessor(js, blob, p["attributes"]["POSITION"])
        nrm_acc, nrm = read_accessor(js, blob, p["attributes"]["NORMAL"])
        uv_acc, uv = read_accessor(js, blob, p["attributes"]["TEXCOORD_0"])
        idx_acc, idx = read_accessor(js, blob, p["indices"])
        nv = len(pos)
        nt = len(idx) // 3
        check(len(idx) % 3 == 0, f"{mname} index count not divisible by 3")
        check(len(nrm) == nv and len(uv) == nv, f"{mname} attribute count mismatch")
        check(not np.isnan(pos).any() and not np.isinf(pos).any(), f"{mname} NaN/Inf position")
        check(not np.isnan(nrm).any() and not np.isinf(nrm).any(), f"{mname} NaN/Inf normal")
        check(not np.isnan(uv).any() and not np.isinf(uv).any(), f"{mname} NaN/Inf uv")
        check(int(idx.max()) < nv, f"{mname} index out of range {idx.max()} >= {nv}")
        check(uv.min() >= -1e-4 and uv.max() <= 1 + 1e-4, f"{mname} uv out of [0,1]: {uv.min():.4f}..{uv.max():.4f}")
        nl = np.linalg.norm(nrm, axis=1)
        check(abs(nl - 1).max() < 2e-3, f"{mname} non-unit normals max err {abs(nl - 1).max():.4f}")
        check(pos[:, 1].min() >= -0.02, f"{mname} geometry below ground y={pos[:, 1].min():.3f}")
        # accessor min/max metadata matches actual data
        check(np.allclose(pos_acc["min"], pos.min(axis=0), atol=1e-5) and
              np.allclose(pos_acc["max"], pos.max(axis=0), atol=1e-5), f"{mname} accessor min/max stale")
        # degenerate triangles
        tri = pos[idx.reshape(-1, 3)]
        area = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1) * 0.5
        degen = int((area < 1e-9).sum())
        if degen:
            WARNS.append(f"{mname}: {degen} degenerate triangles")
        # winding vs vertex normals (fraction of outward-facing tris)
        fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
        vn = nrm[idx.reshape(-1, 3)].mean(axis=1)
        dot = (fn * vn).sum(axis=1)
        bad = int((dot < -1e-9).sum())
        if bad:
            WARNS.append(f"{mname}: {bad}/{nt} tris wound against normals")
        gmin = np.minimum(gmin, pos.min(axis=0))
        gmax = np.maximum(gmax, pos.max(axis=0))
        total_tris += nt
        total_verts += nv
        itype = "u16" if idx_acc["componentType"] == 5123 else "u32"
        print(f"  PRIM {mname:<14} tris={nt:>6} verts={nv:>6} idx={len(idx):>6} {itype}  "
              f"y=[{pos[:, 1].min():.2f},{pos[:, 1].max():.2f}] degen={degen} badwind={bad}")
    print(f"TOTAL tris={total_tris} verts={total_verts}")
    check(35000 <= total_tris <= 50000, f"tris {total_tris} outside 35k..50k")
    check(total_verts < 65535 * 4, "unexpectedly many verts")
    check("UTH_PoolWater" in [js["materials"][p["material"]]["name"] for p in prims], "PoolWater primitive missing")
    print("BOUNDS", [round(float(x), 3) for x in gmin], [round(float(x), 3) for x in gmax])
    check(abs(gmin[1]) < 0.01, f"min y {gmin[1]} != 0")

    # ---- meta consistency
    meta = json.load(open(META, encoding="utf-8"))
    check(meta["tris"] == total_tris, f"meta tris {meta['tris']} != glb {total_tris}")
    check(meta["verts"] == total_verts, f"meta verts {meta['verts']} != glb {total_verts}")
    bl = meta["bounds_local"]
    bounds_glb = meta["bounds_geom"]
    check(all(abs(a - b) < 1e-3 for a, b in zip(bounds_glb["min"], gmin)) and
          all(abs(a - b) < 1e-3 for a, b in zip(bounds_glb["max"], gmax)),
          "meta bounds_geom != glb bounds")
    check(all(bl["min"][k] <= bounds_glb["min"][k] + 0.3 and bl["max"][k] >= bounds_glb["max"][k] - 0.3 for k in range(3)),
          "meta bounds_local too tight vs bounds_geom")
    check(bl["max"][0] - bl["min"][0] <= 53.3 and bl["max"][2] - bl["min"][2] <= 57.0, "campus footprint larger than expected")
    check(len(meta["lights"]) == 4, "meta lights != 4")
    for L in meta["lights"]:
        p = L["pos"]
        check(bl["min"][0] <= p[0] <= bl["max"][0] and 0 < p[1] < 12 and bl["min"][2] <= p[2] <= bl["max"][2], f"light out of bounds {L}")
        check(L["intensity"] > 0 and L["distance"] > 0, "light intensity/distance <= 0")
        check(L["color"].startswith("#") and len(L["color"]) == 7, f"light color {L['color']}")
    pal = meta["palette_b"]
    check(len(pal) >= 15, f"palette_b only {len(pal)} swatches")
    for k, r in pal.items():
        check(len(r) == 4 and all(0 <= x <= 1 for x in r) and r[0] < r[2] and r[1] < r[3], f"palette_b {k} bad rect {r}")
    for k in ("gate1", "gate2", "gate3", "gate4"):
        g = meta["gates"][k]
        check(len(g) == 2 and bl["min"][0] <= g[0] <= bl["max"][0] and bl["min"][2] - 0.01 <= g[1] <= bl["max"][2], f"gate {k} out of bounds")
    o = meta["origin"]
    check(len(o) == 3 and abs(o[1]) < 1e-9, "origin")
    print("META  ", f"origin={o} gates={meta['gates']} lanes_x={meta['lanes_x']}")

    # ---- summary
    for w in WARNS:
        print("WARN  ", w)
    for f in FAILS:
        print("FAIL  ", f)
    print("=" * 72)
    print(f"{CHECKS} checks, {len(FAILS)} failed, {len(WARNS)} warnings")
    return 1 if FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
