# -*- coding: utf-8 -*-
"""Build the UTH campus ('Truong Dai hoc Giao thong Van tai TP.HCM - 02 Vo Oanh')
procedural geometry + PBR atlases and export:
    public/models/env/uth_campus_detail.glb
    public/models/env/uth_campus_meta.json
Coordinates are local: x -26..26 (west -> east), z 0..56 (road -> back), y up.
The game places the asset at world (60, 0, -84) with no rotation.
"""
from __future__ import annotations

import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT_DIR = os.path.join(ROOT, "public", "models", "env")

from uth_textures import build_all, TILE_M  # noqa: E402
from uth_mesh import Campus, export_glb, MAT_ORDER  # noqa: E402
from uth_site import (build_ground, build_boundary, build_bollards, build_flag,  # noqa: E402
                      build_nha4, build_front_props)
from uth_hall_a import build_hall_a  # noqa: E402
from uth_blocks import build_khu_bc, build_khu_f  # noqa: E402
from uth_hall_d import build_hall_d  # noqa: E402
from uth_yard import build_yard  # noqa: E402

ORIGIN = [60.0, 0.0, -84.0]


def build_campus(debug_dir=None):
    A, B = build_all(debug_dir)
    c = Campus(A, B)
    build_ground(c)
    build_boundary(c)
    build_bollards(c)
    build_flag(c)
    build_hall_a(c)
    build_khu_bc(c, -1, 11)
    build_khu_bc(c, 1, 23)
    build_yard(c)
    build_hall_d(c)
    build_khu_f(c)
    build_nha4(c)
    build_front_props(c)
    return c, A, B


def build_meta(c, stats, A, B):
    pal = {}
    for sw in sorted(B.sw):
        s = B.sw[sw]
        pal[sw] = [round(s["x"] / s["W"], 6), round(s["y"] / s["H"], 6),
                   round((s["x"] + s["w"]) / s["W"], 6), round((s["y"] + s["h"]) / s["H"], 6)]
    # local-space anchors shared with the runtime integration
    meta = {
        "name": "UTH Campus - 02 Vo Oanh",
        "origin": ORIGIN,
        "bounds_local": {"min": [-26.4, 0.0, -0.25], "max": [26.4, 28.4, 56.5]},
        "tris": stats["tris"],
        "verts": stats["verts"],
        "palette_b": pal,
        "lights": [
            {"kind": "sodium", "pos": [0.0, 5.4, 11.0], "color": "#ffaa44", "intensity": 46, "distance": 30},
            {"kind": "yard", "pos": [0.0, 8.5, 33.5], "color": "#ffd9a0", "intensity": 42, "distance": 34},
            {"kind": "pool", "pos": [18.8, 5.5, 49.0], "color": "#7fd4e8", "intensity": 17, "distance": 20},
            {"kind": "canteen", "pos": [-2.5, 3.0, 48.5], "color": "#ffbf78", "intensity": 30, "distance": 22},
        ],
        "gates": {"gate1": [-18.2, 0.0], "gate2": [0.0, 0.0], "gate3": [17.4, 0.0], "gate4": [-8.4, 56.0]},
        "lanes_x": [-10.35, 10.35],
    }
    return meta


def compute_bounds(c):
    import numpy as np
    mn = np.array([1e9, 1e9, 1e9])
    mx = -mn
    for gr in c.g.values():
        if not gr.pos:
            continue
        a = np.asarray(gr.pos)
        mn = np.minimum(mn, a.min(axis=0))
        mx = np.maximum(mx, a.max(axis=0))
    return [round(float(v), 3) for v in mn], [round(float(v), 3) for v in mx]


def main():
    t0 = time.time()
    os.makedirs(OUT_DIR, exist_ok=True)
    debug_dir = os.environ.get("UTH_DEBUG_DIR") or None
    c, A, B = build_campus(debug_dir)
    mn, mx = compute_bounds(c)
    glb_path = os.path.join(OUT_DIR, "uth_campus_detail.glb")
    stats = export_glb(glb_path, c)
    meta = build_meta(c, stats, A, B)
    meta["bounds_geom"] = {"min": mn, "max": mx}
    meta_path = os.path.join(OUT_DIR, "uth_campus_meta.json")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)

    print(f"built in {time.time() - t0:.1f}s")
    print(f"tris={stats['tris']} verts={stats['verts']} bytes={stats['bytes']} ({stats['bytes'] / 1048576:.2f} MB)")
    print(f"bounds min={mn} max={mx}")
    for nm, t in stats["prims"]:
        print(f"  prim {nm}: {t} tris")
    for k, v in stats["images"].items():
        print(f"  image {k}: {v / 1024:.0f} KB")
    print(f"wrote {glb_path}")
    print(f"wrote {meta_path}")


if __name__ == "__main__":
    main()
