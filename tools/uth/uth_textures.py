# -*- coding: utf-8 -*-
"""
Procedural PBR texture atlases for the UTH campus GLB (Black Rain: Đêm Phố Cũ).

Two atlases are produced:
  * Atlas A (2048x2048): buildings, roofs, louvers, relief, mural, windows & signs.
  * Atlas B (2048x1024): ground, yard, pool, helipad, tents, Quân Y props and the
    palette swatches shared with the instanced props built in OpenMapBuilder.

Everything is deterministic (fixed seeds) so rebuilding gives the same GLB.
Colours are the recognisable UTH palette (blue roofs, blue-grey walls, deep red
louvers, red barriers, golden ornaments) graded down ~30-40% saturation/value
and weathered for a wet night in the rain.
"""
from __future__ import annotations

import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

FONT_BOLD = r"C:\Windows\Fonts\arialbd.ttf"
FONT_REG = r"C:\Windows\Fonts\arial.ttf"
FONT_IMPACT = r"C:\Windows\Fonts\impact.ttf"
FONT_BAHN = r"C:\Windows\Fonts\bahnschrift.ttf"


# ---------------------------------------------------------------------------
# Small helpers
# ---------------------------------------------------------------------------

def rgb(r, g, b):
    return np.array([r, g, b], dtype=np.float32)


def clamp01(x):
    """Clamp either 0..1 floats or 0..255 image arrays (auto-detected by range)."""
    x = np.asarray(x, dtype=np.float32)
    hi = 255.0 if x.size and float(x.max()) > 1.5 else 1.0
    return np.clip(x, 0.0, hi)


def smoothstep(a, b, x):
    t = clamp01((x - a) / (b - a + 1e-9))
    return t * t * (3.0 - 2.0 * t)


def grade(col, sat=0.66, val=0.72):
    col = np.asarray(col, dtype=np.float32)
    lum = col @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    out = lum[..., None] + (col - lum[..., None]) * sat
    return clamp01(out * val / 255.0) * 255.0


def fft_noise(w, h, seed, beta=2.0):
    """Periodic 1/f^beta noise, normalised to zero mean / unit std."""
    rng = np.random.default_rng(seed)
    white = rng.standard_normal((h, w))
    f = np.fft.fft2(white)
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.fftfreq(w)[None, :]
    r = np.sqrt(fx * fx + fy * fy)
    r[0, 0] = 1.0
    filt = 1.0 / (r ** beta)
    filt[0, 0] = 0.0
    out = np.real(np.fft.ifft2(f * filt))
    out -= out.mean()
    out /= out.std() + 1e-9
    return out.astype(np.float32)


def pil_from(arr):
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")


def arr_from(img):
    return np.asarray(img.convert("RGB"), dtype=np.float32)


def overlay_rgba(base_arr, overlay):
    """Alpha-composite a PIL RGBA overlay on an RGB numpy array."""
    base = pil_from(base_arr).convert("RGBA")
    base.alpha_composite(overlay)
    return arr_from(base)


def add_streaks(base, seed, n=16, color=(22, 32, 24), alpha=0.38, width=(2, 9),
                length=(70, 320), start_y=(0.0, 0.55), horizontal=False, debug=False):
    """Rain / moss drips painted with alpha fade. Works on HxWx3 arrays."""
    h, w = base.shape[:2]
    rng = np.random.default_rng(seed)
    ov = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    for _ in range(n):
        if not horizontal:
            x = rng.uniform(0, w)
            y0 = rng.uniform(start_y[0], start_y[1]) * h
            ln = rng.uniform(*length)
            wd = rng.uniform(*width)
            steps = 10
            pts = []
            for s in range(steps + 1):
                t = s / steps
                pts.append((x + math.sin(t * 3.1 + rng.uniform(-0.4, 0.4)) * wd * 0.8,
                            y0 + ln * t))
            for s in range(steps):
                a = int(255 * alpha * (1.0 - s / steps) ** 1.3)
                ww = max(1, int(wd * (1.0 - 0.6 * s / steps)))
                d.line([pts[s], pts[s + 1]], fill=color + (a,), width=ww)
        else:
            y = rng.uniform(0, h)
            x0 = rng.uniform(start_y[0], start_y[1]) * w
            ln = rng.uniform(*length)
            wd = rng.uniform(*width)
            for s in range(8):
                a = int(255 * alpha * (1.0 - s / 8) ** 1.4)
                d.line([(x0 + ln * s / 8, y), (x0 + ln * (s + 1) / 8, y + rng.uniform(-2, 2))],
                       fill=color + (a,), width=max(1, int(wd * (1 - s / 9))))
    ov = ov.filter(ImageFilter.GaussianBlur(1.1))
    return overlay_rgba(base, ov)


def blend_color(base, mask, color, strength=1.0):
    """mask HxW in [0,1] blends colour over base."""
    m = (mask * strength)[..., None]
    return base * (1.0 - m) + np.asarray(color, dtype=np.float32) * m


def noise_mask(w, h, seed, lo=-0.6, hi=1.2, beta=2.0, power=1.0):
    n = fft_noise(w, h, seed, beta)
    return clamp01((n - lo) / (hi - lo)) ** power


def add_cracks(base, seed, n=7, color=(18, 20, 20), alpha=0.55, max_len=180, width=2):
    h, w = base.shape[:2]
    rng = np.random.default_rng(seed)
    ov = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    for _ in range(n):
        x = rng.uniform(0, w)
        y = rng.uniform(0, h)
        ang = rng.uniform(0, math.tau)
        pts = [(x, y)]
        for _ in range(rng.integers(5, 14)):
            ang += rng.uniform(-0.8, 0.8)
            x += math.cos(ang) * rng.uniform(6, 22)
            y += math.sin(ang) * rng.uniform(6, 22)
            pts.append((x, y))
        if sum(math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(len(pts) - 1)) > max_len:
            pts = pts[: len(pts) // 2 + 1]
        d.line(pts, fill=color + (int(255 * alpha),), width=width)
    ov = ov.filter(ImageFilter.GaussianBlur(0.6))
    return overlay_rgba(base, ov)


def draw_text_fit(draw, box, text, fill, max_size, font_path=FONT_BOLD, stroke=0, stroke_fill=None, min_size=8, spacing=0):
    x0, y0, x1, y1 = box
    bw, bh = x1 - x0, y1 - y0
    size = max_size
    while size > min_size:
        f = ImageFont.truetype(font_path, size)
        bb = draw.textbbox((0, 0), text, font=f, stroke_width=stroke)
        if (bb[2] - bb[0]) <= bw and (bb[3] - bb[1]) <= bh:
            break
        size -= 2
    f = ImageFont.truetype(font_path, size)
    bb = draw.textbbox((0, 0), text, font=f, stroke_width=stroke)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    cx = (x0 + x1) / 2 - tw / 2 - bb[0]
    cy = (y0 + y1) / 2 - th / 2 - bb[1]
    if spacing == 0:
        draw.text((cx, cy), text, font=f, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill)
    else:
        total = sum(draw.textlength(ch, font=f) for ch in text) + spacing * (len(text) - 1)
        xx = (x0 + x1) / 2 - total / 2
        for ch in text:
            draw.text((xx, cy), ch, font=f, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill)
            xx += draw.textlength(ch, font=f) + spacing
    return f


# ---------------------------------------------------------------------------
# Atlas container
# ---------------------------------------------------------------------------

class Atlas:
    def __init__(self, W, H, name):
        self.W, self.H, self.name = W, H, name
        self.base = np.zeros((H, W, 3), dtype=np.float32)
        self.normal = np.zeros((H, W, 3), dtype=np.float32)
        self.normal[..., 0] = 128.0
        self.normal[..., 1] = 128.0
        self.normal[..., 2] = 255.0
        self.rough = np.full((H, W), 0.78, dtype=np.float32)
        self.metal = np.zeros((H, W), dtype=np.float32)
        self.emis = np.zeros((H, W, 3), dtype=np.float32)
        self.sw = {}
        self.pad = 4

    def pack(self, items, pad=4):
        """items: list of (name, w, h[, ...]). MaxRects (best short-side fit) packer."""
        gap = 10
        order = sorted(items, key=lambda it: (-max(it[1], it[2]), -it[1] * it[2]))
        free = [(pad, pad, self.W - pad * 2, self.H - pad * 2)]
        for it in order:
            name, w, h = it[0], it[1], it[2]
            need_w, need_h = w + gap, h + gap
            best = None
            for (fx, fy, fw, fh) in free:
                if need_w <= fw and need_h <= fh:
                    score = (min(fw - need_w, fh - need_h), max(fw - need_w, fh - need_h), fy, fx)
                    if best is None or score < best[0]:
                        best = (score, fx, fy)
            if best is None:
                raise RuntimeError(f"{self.name}: atlas overflow placing {name} ({w}x{h})")
            _, x, y = best
            self.sw[name] = dict(x=x, y=y, w=w, h=h, atlas=self.name, W=self.W, H=self.H)
            # split free rects
            px, py, pw, ph = x, y, need_w, need_h
            newfree = []
            for (fx, fy, fw, fh) in free:
                if px >= fx + fw or px + pw <= fx or py >= fy + fh or py + ph <= fy:
                    newfree.append((fx, fy, fw, fh))
                    continue
                if px > fx:
                    newfree.append((fx, fy, px - fx, fh))
                if px + pw < fx + fw:
                    newfree.append((px + pw, fy, fx + fw - (px + pw), fh))
                if py > fy:
                    newfree.append((fx, fy, fw, py - fy))
                if py + ph < fy + fh:
                    newfree.append((fx, py + ph, fw, fy + fh - (py + ph)))
            # prune contained rects
            newfree = [r for r in newfree if r[2] > 0 and r[3] > 0]
            keep = []
            for i, a in enumerate(newfree):
                contained = False
                for j, b in enumerate(newfree):
                    if i != j and a[0] >= b[0] and a[1] >= b[1] and a[0] + a[2] <= b[0] + b[2] and a[1] + a[3] <= b[1] + b[3]:
                        if a != b or i > j:
                            contained = True
                            break
                if not contained:
                    keep.append(a)
            free = keep
        used = sum(it[1] * it[2] for it in items)
        print(f"[atlas {self.name}] packed {len(items)} swatches, usage {used / (self.W * self.H) * 100:.1f}%")
        return self.sw

    def rect(self, name):
        s = self.sw[name]
        return s["x"], s["y"], s["w"], s["h"]

    def put(self, name, base, height=None, rough=None, metal=None, emis=None, n_strength=2.2,
            normal_invert=False):
        s = self.sw[name]
        x, y, w, h = s["x"], s["y"], s["w"], s["h"]
        base = np.asarray(base, dtype=np.float32)
        if base.ndim == 1:
            base = np.broadcast_to(base, (h, w, 3)).copy()
        if base.shape[0] != h or base.shape[1] != w:
            base = np.asarray(pil_from(base).resize((w, h), Image.LANCZOS), dtype=np.float32)
        if rough is None:
            rough = np.full((h, w), 0.78, dtype=np.float32)
        if metal is None:
            metal = np.zeros((h, w), dtype=np.float32)
        if height is None:
            height = np.zeros((h, w), dtype=np.float32)
        if emis is None:
            emis = np.zeros((h, w, 3), dtype=np.float32)
        rough = np.broadcast_to(np.asarray(rough, dtype=np.float32), (h, w)).copy()
        metal = np.broadcast_to(np.asarray(metal, dtype=np.float32), (h, w)).copy()
        height = np.broadcast_to(np.asarray(height, dtype=np.float32), (h, w)).copy()
        emis = np.asarray(emis, dtype=np.float32)
        if emis.ndim == 1:
            emis = np.broadcast_to(emis, (h, w, 3)).copy()
        p = self.pad
        # edge-pad arrays by p pixels so mipmaps never bleed black
        def bp(a, mode="edge"):
            return np.pad(a, ((p, p), (p, p)) + (((0, 0),) if a.ndim == 3 else ()), mode=mode)
        self.base[y - p:y + h + p, x - p:x + w + p] = bp(base)
        self.rough[y - p:y + h + p, x - p:x + w + p] = bp(rough)
        self.metal[y - p:y + h + p, x - p:x + w + p] = bp(metal)
        self.emis[y - p:y + h + p, x - p:x + w + p] = bp(emis)
        # normal map from height (wrap for tiling swatches)
        if height.std() > 1e-6 and n_strength > 0:
            gx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * n_strength * 12.0
            gy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * n_strength * 12.0
            if normal_invert:
                gx, gy = -gx, gy
            nx = -gx
            ny = gy
            nz = np.ones_like(gx)
            ln = np.sqrt(nx * nx + ny * ny + nz * nz)
            nrm = np.stack([nx / ln, ny / ln, nz / ln], axis=-1)
            enc = clamp01(nrm * 0.5 + 0.5) * 255.0
            self.normal[y - p:y + h + p, x - p:x + w + p] = bp(enc)
        else:
            flat = np.zeros((h, w, 3), dtype=np.float32)
            flat[..., 0] = 128
            flat[..., 1] = 128
            flat[..., 2] = 255
            self.normal[y - p:y + h + p, x - p:x + w + p] = bp(flat)

    def emis_array(self):
        return self.emis

    def save_debug(self, folder, quality=85):
        import os
        os.makedirs(folder, exist_ok=True)
        pil_from(self.base).save(os.path.join(folder, f"{self.name}_base.png"))
        pil_from(self.emis).save(os.path.join(folder, f"{self.name}_emis.png"))
        pil_from(self.normal).save(os.path.join(folder, f"{self.name}_normal.png"))


# ---------------------------------------------------------------------------
# Shared drawing helpers
# ---------------------------------------------------------------------------

def plaster_base(w, h, seed, color, mottle=10.0, low_tint=None):
    col = np.asarray(color, dtype=np.float32)
    base = np.ones((h, w, 3), dtype=np.float32) * col
    n1 = fft_noise(w, h, seed, 2.2)
    n2 = fft_noise(w, h, seed + 1, 1.2)
    base += n1[..., None] * mottle
    base += n2[..., None] * (mottle * 0.35)
    if low_tint is not None:
        m = noise_mask(w, h, seed + 2, 0.0, 1.6, 2.8)
        base = blend_color(base, m, low_tint, 0.55)
    return base


def sign_plate(w, h, text, bg, fg, border, emis_gain=1.0, sub=None, sub_color=None,
               text_box=None, border_px=6, max_size=None, font_path=FONT_BOLD,
               emis_bg=0.0, cross=False, badge=None, protect_band=0.80):
    """Draw a rectangular sign; returns (base, emis)."""
    bg = tuple(int(v) for v in bg)
    fg = tuple(int(v) for v in fg)
    border = tuple(int(v) for v in border)
    img = Image.new("RGB", (w, h), bg)
    d = ImageDraw.Draw(img)
    # subtle vertical gradient
    grad = np.linspace(1.05, 0.86, h, dtype=np.float32)[:, None, None]
    arr = clamp01(arr_from(img) * grad)
    img = pil_from(arr)
    d = ImageDraw.Draw(img)
    # border
    for k in range(2):
        off = 4 + k * 5
        d.rectangle([off, off, w - 1 - off, h - 1 - off], outline=border, width=2 if k else 4)
    em = Image.new("RGB", (w, h), (0, 0, 0))
    de = ImageDraw.Draw(em)

    def blit_text(box, txt, fill_base, fill_emis, size_max, fpath=font_path, stroke=0):
        draw_text_fit(d, box, txt, fill_base, size_max, fpath, stroke=stroke,
                      stroke_fill=tuple(max(0, c - 40) for c in fill_base))
        draw_text_fit(de, box, txt, fill_emis, size_max, fpath, stroke=stroke,
                      stroke_fill=fill_emis)

    if cross:
        # red cross badge on the left
        cx0 = int(h * 0.30)
        cyc = h // 2
        arm = int(h * 0.26)
        th = int(h * 0.10)
        d.rectangle([cx0 - th, cyc - arm, cx0 + th, cyc + arm], fill=(150, 28, 24))
        d.rectangle([cx0 - arm, cyc - th, cx0 + arm, cyc + th], fill=(150, 28, 24))
        de.rectangle([cx0 - th, cyc - arm, cx0 + th, cyc + arm], fill=(70, 10, 8))
        de.rectangle([cx0 - arm, cyc - th, cx0 + arm, cyc + th], fill=(70, 10, 8))
        if badge is None:
            badge = cx0 + arm + 18

    x0 = badge if badge is not None else int(w * 0.06)
    x1 = int(w * 0.94)
    if sub:
        top = (x0, int(h * 0.14), x1, int(h * 0.64))
        bot = (x0, int(h * 0.62), x1, int(h * 0.88))
        blit_text(top, text, fg, fg, max_size or int(h * 0.52))
        blit_text(bot, sub, sub_color or border, sub_color or border, int(h * 0.24), FONT_REG)
    else:
        blit_text((x0, int(h * 0.10), x1, int(h * 0.90)), text, fg, fg, max_size or int(h * 0.66))

    base = arr_from(img)
    emis = arr_from(em) * emis_gain + arr * emis_bg
    # light weathering
    noise = fft_noise(w, h, w * 7 + h, 1.6)
    base = clamp01(base * (1.0 + noise[..., None] * 0.035))
    ov = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    rng = np.random.default_rng(w + h * 3)
    for _ in range(max(2, w // 140)):
        sx = rng.uniform(0, w)
        sy = rng.uniform(0, h * 0.4)
        ll = rng.uniform(h * 0.3, h * 0.9)
        od.line([(sx, sy), (sx + rng.uniform(-4, 4), sy + ll)], fill=(20, 22, 20, 70), width=int(rng.uniform(1, 4)))
    ov = ov.filter(ImageFilter.GaussianBlur(1.6))
    base = overlay_rgba(base, ov)
    return base, clamp01(emis)


def window_swatch(w, h, lit, seed, kind="warm", frame_color=(120, 122, 118)):
    """Apartment/block window with frame, panes, reflections; returns base, emis, rough."""
    rng = np.random.default_rng(seed)
    img = Image.new("RGB", (w, h), (24, 28, 30))
    d = ImageDraw.Draw(img)
    em = Image.new("RGB", (w, h), (0, 0, 0))
    de = ImageDraw.Draw(em)
    # outer frame
    d.rectangle([0, 0, w - 1, h - 1], fill=frame_color)
    d.rectangle([3, 3, w - 4, h - 4], fill=(46, 52, 54))
    inset = max(6, int(w * 0.085))
    gx0, gy0, gx1, gy1 = inset, inset, w - inset, h - inset
    # glass backdrop
    if kind == "warm":
        c_top, c_bot = (236, 178, 92), (255, 214, 130)
    elif kind == "cool":
        c_top, c_bot = (108, 160, 198), (162, 208, 232)
    else:
        c_top, c_bot = (16, 26, 36), (28, 44, 58)
    if lit:
        g = np.linspace(0, 1, gy1 - gy0, dtype=np.float32)[:, None]
        pane = (np.asarray(c_top) * (1 - g) + np.asarray(c_bot) * g)
        pane = np.repeat(pane[:, None, :], gx1 - gx0, axis=1)
        n = fft_noise(gx1 - gx0, gy1 - gy0, seed + 5, 1.4)
        pane = clamp01((pane + n[..., None] * 14.0) / 255.0) * 255.0
        # curtains
        cur = Image.fromarray(pane.astype(np.uint8), "RGB")
        cd = ImageDraw.Draw(cur)
        cw = gx1 - gx0
        ch = gy1 - gy0
        for side in (0, 1):
            cwid = int(cw * rng.uniform(0.16, 0.34))
            x0 = 0 if side == 0 else cw - cwid
            shade = (92, 66, 44) if kind == "warm" else (62, 82, 100)
            cd.rectangle([x0, 0, x0 + cwid, ch], fill=shade)
            for k in range(0, cwid, 6):
                cd.line([(x0 + k, 0), (x0 + k + 2, ch)], fill=(max(0, shade[0] - 22), max(0, shade[1] - 18), max(0, shade[2] - 14)), width=1)
        # silhouettes: shelf / fan / figure
        if rng.random() < 0.55:
            fy = int(ch * rng.uniform(0.45, 0.78))
            cd.rectangle([cw * 0.30, fy, cw * 0.72, fy + max(2, ch // 30)], fill=(40, 34, 30))
        if rng.random() < 0.35:
            fx = int(cw * rng.uniform(0.35, 0.65))
            cd.rectangle([fx - cw // 12, ch * 0.42, fx + cw // 12, ch * 0.80], fill=(30, 26, 24))
        pane = arr_from(cur)
        if not lit:
            pane = np.zeros_like(pane)
        img.paste(pil_from(pane), (gx0, gy0))
        if lit:
            em.paste(pil_from(pane), (gx0, gy0))
    else:
        # dark glass with diagonal sky reflection
        yy, xx = np.mgrid[0:gy1 - gy0, 0:gx1 - gx0].astype(np.float32)
        t = (xx / max(1, gx1 - gx0) * 0.7 + yy / max(1, gy1 - gy0) * 0.5)
        streak = np.exp(-((t - 0.55) ** 2) / 0.010) * 0.6 + np.exp(-((t - 0.95) ** 2) / 0.02) * 0.3
        base = np.asarray(c_top) * (1 - 0.5 * yy[..., None] / (gy1 - gy0)) + (np.asarray(c_bot) - np.asarray(c_top)) * (yy[..., None] / (gy1 - gy0)) * 0.5
        pane = clamp01((base + streak[..., None] * np.array([46, 62, 78]) + fft_noise(gx1 - gx0, gy1 - gy0, seed + 9, 1.5)[..., None] * 4) / 255.0) * 255.0
        img.paste(pil_from(pane), (gx0, gy0))
    # mullions
    mw = max(3, int(w * 0.05))
    mcol = (22, 26, 27) if lit else (70, 74, 74)
    cx = w // 2
    d.rectangle([cx - mw // 2, gy0, cx + mw // 2, gy1], fill=frame_color if not lit else (d_img := (150, 132, 96)))
    d.rectangle([gx0, gy0 + (gy1 - gy0) // 3 - mw // 2, gx1, gy0 + (gy1 - gy0) // 3 + mw // 2], fill=(48, 52, 52))
    # bottom sill
    d.rectangle([0, h - 6, w - 1, h - 1], fill=(84, 86, 82))
    base = arr_from(img)
    emis = arr_from(em)
    rough = np.full((h, w), 0.22 if not lit else 0.62, dtype=np.float32)
    # frame rougher
    rough[:inset, :] = 0.7
    rough[-inset:, :] = 0.7
    rough[:, :inset] = 0.7
    rough[:, -inset:] = 0.7
    return base, emis, rough


# ---------------------------------------------------------------------------
# Atlas A swatches
# ---------------------------------------------------------------------------

def make_wall_bluegrey(w=512, h=512):
    base = plaster_base(w, h, 101, grade(rgb(112, 126, 140), 0.62, 0.66), 9.0, low_tint=(58, 74, 62))
    # damp dark patches
    m = noise_mask(w, h, 103, 0.3, 1.5, 2.4)
    base = blend_color(base, m, (40, 52, 56), 0.38)
    # moss
    moss = noise_mask(w, h, 104, 0.9, 1.9, 2.2)
    base = blend_color(base, moss, (48, 68, 44), 0.5)
    base = add_streaks(base, 105, n=24, color=(26, 46, 32), alpha=0.42, width=(3, 12), length=(90, 380))
    base = add_streaks(base, 106, n=10, color=(22, 28, 30), alpha=0.3, width=(2, 6), length=(60, 220))
    # horizontal floor grime band
    yy = np.linspace(0, 1, h, dtype=np.float32)[:, None]
    band = np.exp(-((yy - 0.97) ** 2) / 0.004) * 0.35
    base = base * (1 - band[..., None] * 0.5) + np.array([34, 42, 38]) * band[..., None] * 0.5
    base = add_cracks(base, 107, n=6, alpha=0.4)
    height = fft_noise(w, h, 108, 1.4) * 0.25 + noise_mask(w, h, 109, 0.4, 2.0, 1.8) * 0.4
    rough = 0.80 - noise_mask(w, h, 110, 0.4, 1.8, 2.0) * 0.28 + moss * 0.1
    return dict(base=base, height=height, rough=clamp01(rough), metal=np.zeros((h, w), np.float32) + 0.02, n_strength=1.5)


def make_wall_cream(w=512, h=512):
    base = plaster_base(w, h, 201, grade(rgb(198, 178, 128), 0.62, 0.68), 10.0, low_tint=(120, 116, 86))
    m = noise_mask(w, h, 203, 0.4, 1.6, 2.4)
    base = blend_color(base, m, (96, 88, 64), 0.42)
    moss = noise_mask(w, h, 204, 1.1, 2.0, 2.4)
    base = blend_color(base, moss, (64, 78, 52), 0.45)
    base = add_streaks(base, 205, n=26, color=(52, 50, 38), alpha=0.42, width=(2, 10), length=(80, 360))
    base = add_streaks(base, 206, n=9, color=(44, 66, 48), alpha=0.36, width=(2, 8), length=(60, 260))
    base = add_cracks(base, 207, n=8, alpha=0.45)
    yy = np.linspace(0, 1, h, dtype=np.float32)[:, None]
    band = np.exp(-((yy - 0.98) ** 2) / 0.005) * 0.42
    base = blend_color(base, np.broadcast_to(band, (h, w)), (52, 48, 38), 0.8)
    height = fft_noise(w, h, 208, 1.4) * 0.25 + noise_mask(w, h, 209, 0.4, 2.0, 1.8) * 0.35
    rough = 0.82 - noise_mask(w, h, 210, 0.4, 1.8, 2.0) * 0.25
    return dict(base=base, height=height, rough=clamp01(rough), metal=np.zeros((h, w), np.float32) + 0.02, n_strength=1.4)


def make_roof_blue(w=512, h=512):
    """Deep blue wet tile roof, tiled swatch (2.6m)."""
    rng = np.random.default_rng(301)
    img = Image.new("RGB", (w, h), (26, 46, 88))
    d = ImageDraw.Draw(img)
    cols, rows = 8, 16
    tw, th = w // cols, h // rows
    for r in range(rows):
        off = (r % 2) * tw // 2
        for c in range(-1, cols + 1):
            x0 = c * tw + off
            y0 = r * th
            shade = rng.uniform(-1, 1)
            col = grade(rgb(38 + shade * 10, 66 + shade * 12, 122 + shade * 16), 0.66, 0.62)
            d.rectangle([x0 + 1, y0 + 1, x0 + tw - 2, y0 + th - 1], fill=tuple(int(v) for v in col))
            # wet highlight ridge
            d.line([(x0 + 2, y0 + 2), (x0 + tw - 3, y0 + 2)], fill=tuple(int(min(255, v * 1.55 + 14)) for v in col), width=2)
            # shadow under lip
            d.line([(x0 + 1, y0 + th - 1), (x0 + tw - 2, y0 + th - 1)], fill=(10, 18, 34), width=2)
            # vertical tile joint
            d.line([(x0 + tw - 1, y0 + 2), (x0 + tw - 1, y0 + th - 2)], fill=(12, 20, 38), width=2)
    base = arr_from(img).astype(np.float32)
    n = fft_noise(w, h, 302, 1.8)
    base = blend_color(base, noise_mask(w, h, 303, 0.5, 1.8, 2.2), (16, 26, 40), 0.5)
    moss = noise_mask(w, h, 304, 1.1, 2.1, 2.0)
    base = blend_color(base, moss, (46, 64, 48), 0.42)
    base = clamp01(base * (1 + n[..., None] * 0.05))
    # wet sheen streaks
    base = add_streaks(base, 305, n=16, color=(120, 160, 220), alpha=0.14, width=(2, 7), length=(80, 260))
    # height: tile lips
    yy = np.arange(h, dtype=np.float32)[:, None] / h * rows
    xx = np.arange(w, dtype=np.float32)[None, :] / w * cols
    frac_y = yy - np.floor(yy)
    height = (1 - frac_y) * 0.8 + 0.15 * np.sin(np.pi * (xx - np.floor(xx)))
    rough = np.full((h, w), 0.32, dtype=np.float32) - noise_mask(w, h, 306, 0.3, 1.6, 2.0) * 0.08 + moss * 0.25
    return dict(base=base, height=height, rough=clamp01(rough), metal=np.zeros((h, w), np.float32) + 0.12, n_strength=2.6)


def make_concrete_wall(w=512, h=512):
    base = plaster_base(w, h, 401, grade(rgb(138, 142, 140), 0.6, 0.64), 9.0, low_tint=(70, 82, 72))
    # formwork lines
    img = pil_from(base)
    d = ImageDraw.Draw(img)
    for y in range(0, h, 128):
        d.line([(0, y), (w, y)], fill=(62, 66, 64), width=3)
    for x in range(0, w, 256):
        d.line([(x, 0), (x, h)], fill=(66, 70, 68), width=2)
    base = arr_from(img)
    base = blend_color(base, noise_mask(w, h, 402, 0.3, 1.6, 2.4), (44, 54, 56), 0.4)
    base = blend_color(base, noise_mask(w, h, 403, 1.1, 2.1, 2.2), (52, 70, 46), 0.42)
    base = add_streaks(base, 404, n=22, color=(26, 34, 34), alpha=0.4, width=(3, 12), length=(90, 360))
    base = add_cracks(base, 405, n=8, alpha=0.4)
    height = fft_noise(w, h, 406, 1.4) * 0.3
    rough = clamp01(0.8 - noise_mask(w, h, 407, 0.4, 1.8, 2.0) * 0.3)
    return dict(base=base, height=height, rough=rough, metal=np.zeros((h, w), np.float32) + 0.03, n_strength=1.5)


def make_gold_ornament(w=512, h=512):
    """Wet antique gold/yellow embossed ornament pattern (tiếng Việt: hoa văn nổi)."""
    rng = np.random.default_rng(501)
    base = np.ones((h, w, 3), dtype=np.float32) * grade(rgb(196, 152, 62), 0.62, 0.62)
    n = fft_noise(w, h, 502, 2.0)
    base = clamp01((base + n[..., None] * 12) / 255.0) * 255.0
    img = pil_from(base)
    d = ImageDraw.Draw(img)
    hm = Image.new("L", (w, h), 40)
    dh = ImageDraw.Draw(hm)
    gold_hi = tuple(int(v) for v in clamp01(grade(rgb(236, 194, 96), 0.62, 0.66) / 255.0) * 255)
    gold_lo = tuple(int(v) for v in clamp01(grade(rgb(96, 70, 26), 0.6, 0.62) / 255.0) * 255)
    # 4x4 rosettes inside a lattice
    cell = w // 4
    for gy in range(4):
        for gx in range(4):
            cx = gx * cell + cell // 2
            cy = gy * cell + cell // 2
            r = cell * 0.40
            # outer ring
            d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=gold_hi, width=7)
            d.ellipse([cx - r + 9, cy - r + 9, cx + r - 9, cy + r - 9], outline=gold_lo, width=4)
            dh.ellipse([cx - r, cy - r, cx + r, cy + r], outline=210, width=8)
            dh.ellipse([cx - r + 9, cy - r + 9, cx + r - 9, cy + r - 9], outline=120, width=4)
            # petals
            for k in range(8):
                a = k * math.pi / 4
                px = cx + math.cos(a) * r * 0.52
                py = cy + math.sin(a) * r * 0.52
                pr = r * 0.24
                d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=gold_hi if k % 2 == 0 else tuple(int(v * 0.82) for v in gold_hi))
                dh.ellipse([px - pr, py - pr, px + pr, py + pr], fill=200, outline=80)
                d.ellipse([px - pr * 0.45, py - pr * 0.45, px + pr * 0.45, py + pr * 0.45], fill=gold_lo)
                dh.ellipse([px - pr * 0.45, py - pr * 0.45, px + pr * 0.45, py + pr * 0.45], fill=90)
            # centre boss
            d.ellipse([cx - r * 0.2, cy - r * 0.2, cx + r * 0.2, cy + r * 0.2], fill=gold_hi, outline=gold_lo, width=3)
            dh.ellipse([cx - r * 0.2, cy - r * 0.2, cx + r * 0.2, cy + r * 0.2], fill=250)
            # corner diamonds
            for sx in (-1, 1):
                for sy in (-1, 1):
                    qx = cx + sx * cell * 0.44
                    qy = cy + sy * cell * 0.44
                    q = cell * 0.09
                    d.polygon([(qx, qy - q), (qx + q, qy), (qx, qy + q), (qx - q, qy)], fill=gold_lo)
                    dh.polygon([(qx, qy - q), (qx + q, qy), (qx, qy + q), (qx - q, qy)], fill=170)
    # grid ridges between cells
    for i in range(5):
        p = i * cell
        d.line([(p, 0), (p, h)], fill=gold_lo, width=4)
        d.line([(0, p), (w, p)], fill=gold_lo, width=4)
        dh.line([(p, 0), (p, h)], fill=110, width=5)
        dh.line([(0, p), (w, p)], fill=110, width=5)
    base = arr_from(img)
    height = fft_noise(w, h, 503, 1.5) * 0.12 + np.asarray(hm.filter(ImageFilter.GaussianBlur(1.0)), dtype=np.float32) / 255.0
    # grime in crevices: darken where height low
    grime = clamp01((0.45 - height) * 2.2)
    base = blend_color(base, grime, (36, 32, 24), 0.6)
    base = add_streaks(base, 504, n=14, color=(30, 34, 26), alpha=0.35, width=(3, 9), length=(70, 260))
    moss = noise_mask(w, h, 505, 1.2, 2.0, 2.0)
    base = blend_color(base, moss, (52, 66, 42), 0.35)
    rough = clamp01(0.36 + noise_mask(w, h, 506, 0.2, 1.6, 2.0) * 0.3)
    metal = np.full((h, w), 0.55, dtype=np.float32) - grime * 0.25
    return dict(base=base, height=height, rough=rough, metal=clamp01(metal), n_strength=3.2)


def make_bronze_relief(w=512, h=256):
    """Golden bronze bas-relief for Hall A pediment (stylised gears, sun, waves, figures)."""
    rng = np.random.default_rng(601)
    base = np.ones((h, w, 3), dtype=np.float32) * grade(rgb(178, 136, 56), 0.62, 0.62)
    n = fft_noise(w, h, 602, 2.0)
    base = clamp01((base + n[..., None] * 10) / 255.0) * 255.0
    hm = Image.new("L", (w, h), 50)
    dh = ImageDraw.Draw(hm)
    cm = Image.new("RGB", (w, h), (0, 0, 0))
    d = ImageDraw.Draw(cm)
    # frame
    dh.rectangle([6, 6, w - 7, h - 7], outline=235, width=10)
    dh.rectangle([18, 18, w - 19, h - 19], outline=110, width=6)
    # sunburst at the left third
    cx, cy = int(w * 0.30), int(h * 0.52)
    for k in range(24):
        a = k * math.tau / 24
        r0, r1 = 30, 96 if k % 2 == 0 else 74
        dh.line([(cx + math.cos(a) * r0, cy + math.sin(a) * r0 * 0.9), (cx + math.cos(a) * r1, cy + math.sin(a) * r1 * 0.9)], fill=230, width=9)
    dh.ellipse([cx - 40, cy - 40, cx + 40, cy + 40], fill=250)
    dh.ellipse([cx - 20, cy - 20, cx + 20, cy + 20], fill=120)
    # gear (right)
    gx, gy, gr = int(w * 0.72), int(h * 0.48), 58
    for k in range(16):
        a = k * math.tau / 16
        dh.ellipse([gx + math.cos(a) * (gr + 8) - 12, gy + math.sin(a) * (gr + 8) - 12,
                    gx + math.cos(a) * (gr + 8) + 12, gy + math.sin(a) * (gr + 8) + 12], fill=235)
    dh.ellipse([gx - gr, gy - gr, gx + gr, gy + gr], fill=190, outline=80, width=10)
    dh.ellipse([gx - 22, gy - 22, gx + 22, gy + 22], fill=60, outline=230, width=8)
    # waves / road ribbons along the bottom
    for k in range(4):
        yb = int(h * 0.80 + k * 10)
        pts = [(x, yb + math.sin(x * 0.05 + k * 1.3) * 9) for x in range(30, w - 30, 12)]
        dh.line(pts, fill=225 - k * 25, width=9)
    # stylised standing figures (between sun and gear)
    for idx, fx in enumerate([0.50, 0.56, 0.62]):
        fx = int(w * fx)
        hh = 74 - idx * 8
        fy = int(h * 0.58)
        dh.ellipse([fx - 9, fy - hh, fx + 9, fy - hh + 20], fill=235)
        dh.polygon([(fx - 14, fy - hh + 20), (fx + 14, fy - hh + 20), (fx + 10, fy + 18), (fx - 10, fy + 18)], fill=210)
        dh.line([(fx - 4, fy + 18), (fx - 10, fy + 46)], fill=210, width=9)
        dh.line([(fx + 4, fy + 18), (fx + 12, fy + 46)], fill=210, width=9)
        dh.line([(fx + 8, fy - hh + 34), (fx + 26, fy - hh + 12)], fill=215, width=8)
    height = np.asarray(hm.filter(ImageFilter.GaussianBlur(2.2)), dtype=np.float32) / 255.0
    height += fft_noise(w, h, 603, 1.6) * 0.05
    hi = clamp01((height - 0.5) * 2.2)
    base = base * (0.62 + hi[..., None] * 0.75)
    base = blend_color(base, clamp01((0.45 - height) * 2.0), (30, 24, 18), 0.65)
    base = clamp01(base)
    base = add_streaks(base, 604, n=8, color=(26, 30, 24), alpha=0.3, width=(2, 6), length=(40, 160))
    rough = clamp01(0.34 + noise_mask(w, h, 605, 0.2, 1.6, 2.0) * 0.3)
    metal = clamp01(0.62 - (1 - hi) * 0.2)
    return dict(base=clamp01(base), height=height, rough=rough, metal=metal, n_strength=3.4)


def make_mural(w=1024, h=512):
    """Large blue-yellow mosaic mural (darkened), UTH Hall D."""
    rng = np.random.default_rng(701)
    img = Image.new("RGB", (w, h), (22, 44, 86))
    d = ImageDraw.Draw(img)
    # sky bands
    for i in range(24):
        t = i / 23
        col = tuple(int(v) for v in (np.array([20, 40, 82]) * (1 - t) + np.array([34, 70, 122]) * t))
        d.rectangle([0, int(t * h * 0.62), w, int((t + 1 / 23) * h * 0.62) + 1], fill=col)
    # sun
    cx, cy, r = int(w * 0.30), int(h * 0.30), 66
    for k in range(20):
        a = k * math.tau / 20
        r1 = r + (92 if k % 2 == 0 else 64)
        d.line([(cx + math.cos(a) * (r + 8), cy + math.sin(a) * (r + 8)), (cx + math.cos(a) * r1, cy + math.sin(a) * r1)], fill=(196, 156, 56), width=7)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(214, 172, 62))
    d.ellipse([cx - r * 0.55, cy - r * 0.55, cx + r * 0.55, cy + r * 0.55], fill=(236, 198, 92))
    # rays fanning right
    for k in range(8):
        a = -0.55 + k * 0.16
        d.line([(cx + r * 0.8, cy), (cx + r * 0.8 + math.cos(a) * 330, cy + math.sin(a) * 330)], fill=(176, 140, 52), width=10)
    # hills / waves (yellow-green & teal ribbons)
    for k, (yb, col, amp, fr) in enumerate([
        (0.62, (30, 82, 104), 24, 0.012), (0.70, (176, 142, 54), 18, 0.016),
        (0.79, (24, 62, 88), 22, 0.010), (0.88, (150, 122, 48), 14, 0.018),
    ]):
        pts = [(x, yb * h + math.sin(x * fr + k * 1.4) * amp) for x in range(0, w + 20, 16)]
        d.line(pts + [(w, h), (0, h)], fill=col)
    # big gear
    gx, gy, gr = int(w * 0.63), int(h * 0.44), 70
    for k in range(18):
        a = k * math.tau / 18
        d.rectangle([gx + math.cos(a) * (gr + 14) - 13, gy + math.sin(a) * (gr + 14) - 13,
                     gx + math.cos(a) * (gr + 14) + 13, gy + math.sin(a) * (gr + 14) + 13], fill=(204, 166, 64))
    d.ellipse([gx - gr, gy - gr, gx + gr, gy + gr], fill=(184, 146, 54))
    d.ellipse([gx - 34, gy - 34, gx + 34, gy + 34], fill=(26, 52, 92), outline=(228, 192, 92), width=10)
    # bridge / train silhouette
    d.rectangle([int(w * 0.42), int(h * 0.58), int(w * 0.86), int(h * 0.65)], fill=(172, 136, 50))
    for k in range(7):
        bx = int(w * (0.44 + k * 0.06))
        d.line([(bx, int(h * 0.65)), (bx, int(h * 0.77))], fill=(172, 136, 50), width=7)
    # stylised figures raising arms (right bottom)
    for idx in range(4):
        fx = int(w * (0.70 + idx * 0.055))
        fy = int(h * 0.80) - idx * 6
        d.ellipse([fx - 11, fy - 70, fx + 11, fy - 46], fill=(208, 170, 68))
        d.polygon([(fx - 17, fy - 46), (fx + 17, fy - 46), (fx + 12, fy), (fx - 12, fy)], fill=(196, 158, 60))
        d.line([(fx - 12, fy - 34), (fx - 34, fy - 68 - idx * 4)], fill=(208, 170, 68), width=8)
        d.line([(fx + 12, fy - 34), (fx + 30, fy - 60)], fill=(208, 170, 68), width=8)
    # birds
    for _ in range(9):
        bx = rng.uniform(w * 0.46, w * 0.95)
        by = rng.uniform(h * 0.10, h * 0.36)
        s = rng.uniform(9, 18)
        d.line([(bx - s, by - s * 0.4), (bx, by), (bx + s, by - s * 0.4)], fill=(196, 178, 122), width=4)
    base = arr_from(img).astype(np.float32)
    # mosaic tile grid: 16px cells, dark grout, per-tile jitter
    tile = 16
    yy, xx = np.mgrid[0:h, 0:w]
    grout = ((xx % tile) < 2) | ((yy % tile) < 2)
    jitter = rng.uniform(-1, 1, size=(h // tile + 1, w // tile + 1)).astype(np.float32)
    jit = np.repeat(np.repeat(jitter, tile, axis=0), tile, axis=1)[:h, :w]
    base = base * (1.0 + jit[..., None] * 0.07)
    base[grout] *= 0.42
    # darken & weather
    base = grade(base, 0.68, 0.66)
    base = blend_color(base, noise_mask(w, h, 702, 0.2, 1.7, 2.2), (16, 24, 34), 0.35)
    base = add_streaks(base, 703, n=30, color=(14, 18, 22), alpha=0.45, width=(4, 16), length=(90, 420))
    base = blend_color(base, noise_mask(w, h, 704, 1.2, 2.0, 2.2), (46, 62, 46), 0.22)
    # vignette dark edges
    vy = np.minimum(yy, h - 1 - yy) / (h * 0.5)
    vx = np.minimum(xx, w - 1 - xx) / (w * 0.5)
    edge = clamp01(np.minimum(vy, vx) * 3.5)
    base = base * (0.55 + 0.45 * edge[..., None])
    height = np.where(grout, 0.0, 0.5).astype(np.float32) + jit * 0.15
    rough = clamp01(0.55 + jit * 0.15)
    # faint emissive so the mural stays readable at night (very low)
    emis = base * 0.06
    return dict(base=clamp01(base), height=height, rough=rough, metal=np.zeros((h, w), np.float32) + 0.06, emis=emis, n_strength=1.2)


def make_stone_steps(w=256, h=256):
    base = plaster_base(w, h, 801, grade(rgb(146, 150, 146), 0.55, 0.62), 12.0)
    img = pil_from(base)
    d = ImageDraw.Draw(img)
    # 2x2 slabs with seams
    for x in (0, w // 2):
        for y in (0, h // 2):
            d.rectangle([x + 2, y + 2, x + w // 2 - 3, y + h // 2 - 3], outline=(40, 44, 44), width=4)
    base = arr_from(img)
    base = blend_color(base, noise_mask(w, h, 802, 0.5, 1.8, 2.2), (34, 46, 40), 0.42)
    base = add_streaks(base, 803, n=8, color=(24, 30, 30), alpha=0.35, width=(3, 8), length=(40, 140))
    xx = np.abs((np.arange(w)[None, :] / w * 2) % 1 - 0.5)
    yy = np.abs((np.arange(h)[:, None] / h * 2) % 1 - 0.5)
    seam = clamp01((np.maximum(xx, yy) > 0.47).astype(np.float32))
    height = 0.5 - seam * 0.5 + fft_noise(w, h, 804, 1.3) * 0.2
    rough = clamp01(0.45 + noise_mask(w, h, 805, 0.2, 1.6, 2.0) * 0.35)
    return dict(base=base, height=height, rough=rough, metal=np.zeros((h, w), np.float32) + 0.04, n_strength=2.4)


def make_red_louver(w=256, h=256):
    """Deep red vertical louvers (lam đỏ thẫm) tiled swatch (1.2m)."""
    cols = 8
    sw = w // cols
    img = Image.new("RGB", (w, h), (18, 10, 10))
    d = ImageDraw.Draw(img)
    for i in range(cols):
        x0 = i * sw
        c = np.array([116, 38, 32], dtype=np.float32)
        rng = np.random.default_rng(900 + i)
        c = c * rng.uniform(0.86, 1.08)
        d.rectangle([x0 + 2, 0, x0 + sw - 5, h], fill=tuple(int(v) for v in c))
        d.rectangle([x0 + 3, 0, x0 + 7, h], fill=tuple(int(min(255, v * 1.35 + 10)) for v in c))
        d.rectangle([x0 + sw - 8, 0, x0 + sw - 5, h], fill=tuple(int(v * 0.5) for v in c))
    # horizontal mounting rails
    for y in (40, h - 44):
        d.rectangle([0, y, w, y + 10], fill=(52, 22, 20))
        d.line([(0, y), (w, y)], fill=(120, 60, 52), width=2)
    base = arr_from(img).astype(np.float32)
    base = blend_color(base, noise_mask(w, h, 901, 0.4, 1.9, 2.2), (26, 22, 18), 0.38)
    base = add_streaks(base, 902, n=8, color=(16, 12, 12), alpha=0.4, width=(2, 6), length=(50, 180))
    xloc = (np.arange(w, dtype=np.float32)[None, :] % sw) / sw
    height = (1.0 - np.abs(xloc - 0.42) * 2.2).clip(0, 1) * 0.8 + 0.1
    rough = clamp01(0.42 + noise_mask(w, h, 903, 0.2, 1.6, 2.0) * 0.32)
    return dict(base=base, height=np.broadcast_to(height, (h, w)).copy(), rough=rough,
                metal=np.zeros((h, w), np.float32) + 0.38, n_strength=2.2)


def make_wall_dark(w=256, h=256):
    base = plaster_base(w, h, 1001, grade(rgb(86, 94, 98), 0.6, 0.6), 9.0, low_tint=(44, 56, 54))
    base = blend_color(base, noise_mask(w, h, 1002, 0.5, 1.7, 2.2), (28, 36, 38), 0.45)
    base = add_streaks(base, 1003, n=10, color=(18, 26, 24), alpha=0.4, width=(2, 8), length=(50, 190))
    height = fft_noise(w, h, 1004, 1.4) * 0.25
    return dict(base=base, height=height, rough=clamp01(0.72 - noise_mask(w, h, 1005, 0.4, 1.8, 2.0) * 0.25),
                metal=np.zeros((h, w), np.float32) + 0.04, n_strength=1.4)


def make_column_white(w=128, h=128):
    base = plaster_base(w, h, 1101, grade(rgb(206, 202, 186), 0.58, 0.68), 8.0)
    base = blend_color(base, noise_mask(w, h, 1102, 0.4, 1.6, 2.2), (92, 104, 86), 0.38)
    base = add_streaks(base, 1103, n=10, color=(48, 58, 48), alpha=0.42, width=(2, 6), length=(30, 110))
    height = fft_noise(w, h, 1104, 1.4) * 0.2
    return dict(base=base, height=height, rough=clamp01(0.7 - noise_mask(w, h, 1105, 0.3, 1.7, 2.0) * 0.22),
                metal=np.zeros((h, w), np.float32) + 0.02, n_strength=1.4)


def make_metal_dark(w=128, h=128):
    base = np.ones((h, w, 3), dtype=np.float32) * grade(rgb(56, 64, 70), 0.55, 0.62)
    base += fft_noise(w, h, 1201, 1.4)[..., None] * 7
    base = blend_color(base, noise_mask(w, h, 1202, 0.9, 1.9, 2.0), (96, 58, 36), 0.4)
    base = add_streaks(base, 1203, n=6, color=(20, 22, 22), alpha=0.35, width=(2, 5), length=(30, 100))
    return dict(base=clamp01(base), height=fft_noise(w, h, 1204, 1.5) * 0.15,
                rough=clamp01(0.48 + noise_mask(w, h, 1205, 0.2, 1.7, 2.0) * 0.3),
                metal=np.zeros((h, w), np.float32) + 0.62, n_strength=1.2)


def make_arch_inner(w=128, h=128, kind="warm"):
    """Recessed corridor back wall seen through the arcades."""
    base = np.ones((h, w, 3), dtype=np.float32) * np.array([26, 30, 34], dtype=np.float32)
    em = np.zeros((h, w, 3), dtype=np.float32)
    img = pil_from(base)
    d = ImageDraw.Draw(img)
    eimg = Image.new("RGB", (w, h), (0, 0, 0))
    de = ImageDraw.Draw(eimg)
    # wall panel + door/lamp
    d.rectangle([8, 8, w - 9, h - 1], fill=(44, 48, 50))
    d.rectangle([14, 80, w - 15, h - 1], fill=(30, 34, 36))
    if kind == "warm":
        lc, ec, glow = (196, 138, 66), (255, 190, 96), (54, 40, 22)
        d.rectangle([44, 42, 84, h - 4], fill=(120, 86, 46))
        de.rectangle([44, 42, 84, h - 4], fill=(236, 168, 82))
        de.ellipse([58, 14, 70, 26], fill=(255, 214, 140))
        d.ellipse([58, 14, 70, 26], fill=(220, 180, 110))
        d.line([(64, 2), (64, 14)], fill=(20, 22, 24), width=2)
        d.rectangle([40, 34, 88, 42], fill=(86, 60, 40))
    elif kind == "cool":
        d.rectangle([22, 36, 70, h - 6], fill=(70, 96, 112))
        de.rectangle([22, 36, 70, h - 6], fill=(112, 168, 196))
        de.rectangle([78, 20, 104, 62], fill=(58, 96, 118))
        d.rectangle([78, 20, 104, 62], fill=(64, 86, 98))
        d.line([(64, h - 10), (w - 12, h - 10)], fill=(14, 16, 18), width=4)
    elif kind == "door":
        d.rectangle([48, 40, 80, h - 2], fill=(18, 24, 28))
        d.rectangle([52, 44, 76, 84], fill=(52, 68, 78))
        de.rectangle([52, 44, 76, 84], fill=(34, 58, 72))
        de.ellipse([57, 16, 71, 30], fill=(210, 160, 84))
        d.ellipse([57, 16, 71, 30], fill=(170, 130, 74))
    else:
        d.rectangle([34, 54, 94, h - 1], fill=(16, 20, 22))
        de.rectangle([34, 54, 94, h - 1], fill=(18, 24, 28))
        de.ellipse([60, 18, 68, 26], fill=(90, 70, 42))
    # railing bars
    for x in range(10, w, 22):
        d.line([(x, h - 26), (x, h - 8)], fill=(22, 26, 28), width=3)
    base = arr_from(img).astype(np.float32)
    base = base * (1 + fft_noise(w, h, 1300 + w + h, 1.5)[..., None] * 0.08)
    emis = arr_from(eimg).astype(np.float32)
    emis = emis * (1.0 if kind in ("warm", "cool") else 0.75)
    rough = np.full((h, w), 0.72, dtype=np.float32)
    return dict(base=clamp01(base), height=None, rough=rough, metal=None, emis=emis, n_strength=0)


def make_round_window(w=512, h=512):
    """Big circular glass window on the Hall D tower (planar mapped disc)."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    cx = cy = (w - 1) / 2
    dx, dy = (xx - cx) / (w * 0.5), (yy - cy) / (h * 0.5)
    r = np.sqrt(dx * dx + dy * dy)
    # glass: cool teal-blue glow, brighter toward bottom centre
    t = clamp01((dy + 0.6) / 1.2)
    col = (np.array([22, 58, 82]) * (1 - t[..., None]) + np.array([70, 132, 156]) * t[..., None])
    n = fft_noise(w, h, 1401, 1.8)
    col = col + n[..., None] * 8.0
    # reflections streaks
    refl = np.exp(-(((dx * 0.9 + dy * 0.5) - 0.25) ** 2) / 0.012) * 30
    col = col + refl[..., None] * np.array([0.8, 1.0, 1.1])
    emis = col * 0.82
    # radial mullions (8 spokes) and 2 concentric rings
    ang = np.arctan2(dy, dx)
    spoke = (np.abs(np.sin(ang * 4)) < 0.085)
    ring = (np.abs(r - 0.60) < 0.022) | (np.abs(r - 0.92) < 0.03)
    frame = (spoke & (r < 0.94)) | ring
    col[frame] = (26, 32, 36)
    emis[frame] = 0
    # centre boss
    boss = r < 0.12
    col[boss] = (30, 36, 40)
    emis[boss] = 0
    base = clamp01(col)
    rough = np.where(frame | boss, 0.5, 0.12).astype(np.float32)
    height = np.where(frame | boss, 0.6, 0.1).astype(np.float32)
    return dict(base=base, height=height, rough=rough, metal=np.where(frame | boss, 0.5, 0.0).astype(np.float32),
                emis=clamp01(emis), n_strength=1.6)


def make_lamp_globe(w=64, h=64):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt((xx - w / 2 + 0.5) ** 2 + (yy - h / 2 + 0.5) ** 2) / (w * 0.5)
    g = clamp01(1.0 - d * 0.85)
    col = np.stack([232 * g + 24, 186 * g + 22, 104 * g + 14], axis=-1)
    emis = np.stack([clamp01(g * 1.05) * 255, clamp01(g * 0.78) * 255, clamp01(g * 0.38) * 255], axis=-1)
    return dict(base=clamp01(col), height=None, rough=0.2, metal=0.0, emis=clamp01(emis), n_strength=0)


# ---------------------------------------------------------------------------
# Atlas B swatches
# ---------------------------------------------------------------------------

def make_brick_red(w=512, h=512):
    """Dark wet red-brown brick paving (front yard). Tiled swatch 3m."""
    rng = np.random.default_rng(2001)
    rows, cols = 20, 8
    bh, bw = h / rows, w / cols
    img = Image.new("RGB", (w, h), (30, 26, 24))
    d = ImageDraw.Draw(img)
    for r in range(rows):
        off = (r % 2) * bw * 0.5
        for c in range(-1, cols + 1):
            x0 = c * bw + off
            y0 = r * bh
            sh = rng.uniform(-1, 1)
            col = grade(rgb(126 + sh * 16, 70 + sh * 12, 58 + sh * 10), 0.6, 0.62)
            d.rectangle([x0 + 2, y0 + 2, x0 + bw - 2, y0 + bh - 2], fill=tuple(int(v) for v in col))
            d.line([(x0 + 3, y0 + 3), (x0 + bw - 4, y0 + 3)], fill=tuple(int(min(255, v * 1.28 + 8)) for v in col), width=2)
    base = arr_from(img).astype(np.float32)
    base = blend_color(base, noise_mask(w, h, 2002, -0.2, 1.4, 2.4), (20, 22, 24), 0.45)
    moss = noise_mask(w, h, 2003, 0.9, 1.9, 2.2)
    base = blend_color(base, moss, (44, 62, 40), 0.55)
    base = clamp01(base * (1 + fft_noise(w, h, 2004, 1.5)[..., None] * 0.06))
    # height: bricks raised, mortar low
    yy = (np.arange(h, dtype=np.float32)[:, None] / h * rows) % 1
    xx = (np.arange(w, dtype=np.float32)[None, :] / w * cols + ((np.floor(np.arange(h)[:, None] / h * rows) % 2) * 0.5)) % 1
    mortar = ((xx < 0.035) | (xx > 0.965) | (yy < 0.10) | (yy > 0.90)).astype(np.float32)
    height = 0.55 - mortar * 0.45 + fft_noise(w, h, 2005, 1.3) * 0.12
    rough = clamp01(0.42 + noise_mask(w, h, 2006, 0.0, 1.6, 2.0) * 0.34 + mortar * 0.15)
    return dict(base=base, height=height, rough=rough, metal=np.zeros((h, w), np.float32) + 0.04, n_strength=2.2)


def make_yard_concrete(w=512, h=512):
    base = plaster_base(w, h, 2101, grade(rgb(116, 122, 124), 0.55, 0.62), 9.0, low_tint=(56, 66, 66))
    img = pil_from(base)
    d = ImageDraw.Draw(img)
    for p in (0, w // 2):
        d.line([(p, 0), (p, h)], fill=(34, 38, 40), width=5)
        d.line([(0, p), (w, p)], fill=(34, 38, 40), width=5)
    base = arr_from(img)
    base = blend_color(base, noise_mask(w, h, 2102, -0.2, 1.5, 2.6), (26, 34, 38), 0.5)
    base = blend_color(base, noise_mask(w, h, 2103, 1.0, 2.0, 2.2), (48, 66, 46), 0.5)
    base = add_cracks(base, 2104, n=9, alpha=0.5, max_len=210)
    base = add_streaks(base, 2105, n=8, color=(22, 28, 30), alpha=0.3, width=(4, 14), length=(60, 220))
    xx = np.abs((np.arange(w, dtype=np.float32)[None, :] / w * 2) % 1 - 0.5)
    yy = np.abs((np.arange(h, dtype=np.float32)[:, None] / h * 2) % 1 - 0.5)
    joint = ((np.maximum(xx, yy) > 0.49)).astype(np.float32)
    height = 0.5 - joint * 0.5 + fft_noise(w, h, 2106, 1.3) * 0.18
    rough = clamp01(0.38 + noise_mask(w, h, 2107, 0.0, 1.6, 2.0) * 0.34)
    return dict(base=clamp01(base), height=height, rough=rough, metal=np.zeros((h, w), np.float32) + 0.04, n_strength=2.0)


def make_yard_tile(w=256, h=256):
    rng = np.random.default_rng(2201)
    cell = 64
    img = Image.new("RGB", (w, h), (34, 36, 36))
    d = ImageDraw.Draw(img)
    for gx in range(4):
        for gy in range(4):
            sh = rng.uniform(-1, 1)
            col = grade(rgb(134 + sh * 12, 136 + sh * 12, 128 + sh * 10), 0.58, 0.64)
            d.rectangle([gx * cell + 3, gy * cell + 3, (gx + 1) * cell - 3, (gy + 1) * cell - 3], fill=tuple(int(v) for v in col))
            d.line([(gx * cell + 4, gy * cell + 4), ((gx + 1) * cell - 4, gy * cell + 4)], fill=tuple(int(min(255, v * 1.2)) for v in col), width=2)
    base = arr_from(img).astype(np.float32)
    base = blend_color(base, noise_mask(w, h, 2202, 0.1, 1.6, 2.4), (24, 30, 32), 0.42)
    base = blend_color(base, noise_mask(w, h, 2203, 1.0, 2.0, 2.2), (46, 62, 42), 0.48)
    base = add_streaks(base, 2204, n=7, color=(20, 26, 28), alpha=0.3, width=(2, 8), length=(40, 150))
    yy = (np.arange(h, dtype=np.float32)[:, None] % cell) / cell
    xx = (np.arange(w, dtype=np.float32)[None, :] % cell) / cell
    grout = ((xx < 0.05) | (xx > 0.95) | (yy < 0.05) | (yy > 0.95)).astype(np.float32)
    height = 0.55 - np.broadcast_to(grout, (h, w)) * 0.5 + fft_noise(w, h, 2205, 1.3) * 0.12
    rough = clamp01(0.4 + noise_mask(w, h, 2206, 0.0, 1.6, 2.0) * 0.32)
    return dict(base=clamp01(base), height=height, rough=rough, metal=np.zeros((h, w), np.float32) + 0.04, n_strength=2.0)


def make_pool_tile(w=256, h=256):
    rng = np.random.default_rng(2301)
    cell = 16
    img = Image.new("RGB", (w, h), (44, 58, 62))
    d = ImageDraw.Draw(img)
    for gy in range(h // cell):
        for gx in range(w // cell):
            sh = rng.uniform(-1, 1)
            kind = rng.random()
            if kind < 0.18:
                col = (96, 128, 138)
            elif kind < 0.5:
                col = (40, 96, 118)
            else:
                col = (30, 74, 104)
            col = grade(rgb(col[0] + sh * 10, col[1] + sh * 12, col[2] + sh * 12), 0.62, 0.66)
            d.rectangle([gx * cell + 1, gy * cell + 1, (gx + 1) * cell - 2, (gy + 1) * cell - 2], fill=tuple(int(v) for v in col))
    base = arr_from(img).astype(np.float32)
    base = blend_color(base, noise_mask(w, h, 2302, 0.2, 1.6, 2.4), (14, 28, 34), 0.35)
    yy = (np.arange(h, dtype=np.float32)[:, None] % cell) / cell
    xx = (np.arange(w, dtype=np.float32)[None, :] % cell) / cell
    grout = ((xx < 0.1) | (xx > 0.9) | (yy < 0.1) | (yy > 0.9)).astype(np.float32)
    height = 0.55 - np.broadcast_to(grout, (h, w)) * 0.5
    rough = np.full((h, w), 0.22, dtype=np.float32) + np.broadcast_to(grout, (h, w)) * 0.3
    return dict(base=clamp01(base), height=height, rough=rough, metal=np.zeros((h, w), np.float32) + 0.06, n_strength=1.8)


def make_pool_deck(w=256, h=256):
    base = plaster_base(w, h, 2401, grade(rgb(120, 124, 122), 0.5, 0.62), 8.0, low_tint=(52, 62, 62))
    img = pil_from(base)
    d = ImageDraw.Draw(img)
    for x in range(0, w, 32):
        d.line([(x, 0), (x, h)], fill=(66, 70, 70), width=2)
    base = arr_from(img)
    base = blend_color(base, noise_mask(w, h, 2402, 0.0, 1.6, 2.4), (30, 40, 42), 0.45)
    base = blend_color(base, noise_mask(w, h, 2403, 1.0, 2.0, 2.2), (46, 66, 48), 0.45)
    xx = (np.arange(w, dtype=np.float32)[None, :] % 32) / 32
    height = np.broadcast_to((np.abs(xx - 0.5) * 2).clip(0, 1), (h, w)) * 0.5 + fft_noise(w, h, 2404, 1.3) * 0.15
    rough = clamp01(0.45 + noise_mask(w, h, 2405, 0.0, 1.6, 2.0) * 0.3)
    return dict(base=clamp01(base), height=height, rough=rough, metal=np.zeros((h, w), np.float32) + 0.03, n_strength=1.8)


def make_helipad(w=512, h=512):
    """Square swatch mapped 1:1 on the round pad: worn green-grey pad, yellow rings, big H, LED ring."""
    rng = np.random.default_rng(2501)
    base = np.ones((h, w, 3), dtype=np.float32) * np.array([44, 48, 48], dtype=np.float32)
    base += fft_noise(w, h, 2502, 1.6)[..., None] * 7
    img = pil_from(base)
    d = ImageDraw.Draw(img)
    em = Image.new("RGB", (w, h), (0, 0, 0))
    de = ImageDraw.Draw(em)
    cx = cy = w // 2
    R = w * 0.48
    pad_col = tuple(int(v) for v in grade(rgb(52, 78, 66), 0.55, 0.62))
    d.ellipse([cx - R, cy - R, cx + R, cy + R], fill=pad_col)
    d.ellipse([cx - R, cy - R, cx + R, cy + R], outline=(30, 36, 34), width=8)
    yel = tuple(int(v) for v in grade(rgb(208, 174, 78), 0.62, 0.7))
    # rings (some dashes)
    r1 = R * 0.90
    for k in range(36):
        a0 = k * math.tau / 36
        if k % 9 == 4:
            continue
        d.arc([cx - r1, cy - r1, cx + r1, cy + r1], math.degrees(a0) + 1, math.degrees(a0) + 8, fill=yel, width=7)
    r2 = R * 0.72
    d.ellipse([cx - r2, cy - r2, cx + r2, cy + r2], outline=yel, width=6)
    # big H
    hw, hh = int(w * 0.085), int(h * 0.20)
    d.rectangle([cx - int(w * 0.14) - hw // 2, cy - hh, cx - int(w * 0.14) + hw // 2, cy + hh], fill=yel)
    d.rectangle([cx + int(w * 0.14) - hw // 2, cy - hh, cx + int(w * 0.14) + hw // 2, cy + hh], fill=yel)
    d.rectangle([cx - int(w * 0.14), cy - hw // 2, cx + int(w * 0.14), cy + hw // 2], fill=yel)
    # corner ticks outside circle
    for k in range(12):
        a = k * math.tau / 12
        x0, y0 = cx + math.cos(a) * R * 0.76, cy + math.sin(a) * R * 0.76
        x1, y1 = cx + math.cos(a) * R * 0.86, cy + math.sin(a) * R * 0.86
        if (hw * 0.9 < abs(y0 - cy) < hh):
            continue
        d.line([(x0, y0), (x1, y1)], fill=yel, width=6)
    # LED ring dots (emissive): 24 dots alternating green / amber-white
    led_r = R * 0.965
    for k in range(24):
        a = k * math.tau / 24
        lx, ly = cx + math.cos(a) * led_r, cy + math.sin(a) * led_r
        if k % 2 == 0:
            d.ellipse([lx - 6, ly - 6, lx + 6, ly + 6], fill=(130, 228, 164))
            de.ellipse([lx - 6, ly - 6, lx + 6, ly + 6], fill=(112, 255, 156))
        else:
            d.ellipse([lx - 5, ly - 5, lx + 5, ly + 5], fill=(240, 210, 130))
            de.ellipse([lx - 5, ly - 5, lx + 5, ly + 5], fill=(255, 208, 120))
        # tiny glow halo in emissive
        de.ellipse([lx - 10, ly - 10, lx + 10, ly + 10], outline=(0, 0, 0), width=1)
    # H faint edges emissive so it reads at night
    de.rectangle([cx - int(w * 0.14) - hw // 2, cy - hh, cx - int(w * 0.14) + hw // 2, cy + hh], fill=(34, 30, 16))
    de.rectangle([cx + int(w * 0.14) - hw // 2, cy - hh, cx + int(w * 0.14) + hw // 2, cy + hh], fill=(34, 30, 16))
    de.rectangle([cx - int(w * 0.14), cy - hw // 2, cx + int(w * 0.14), cy + hw // 2], fill=(34, 30, 16))
    base = arr_from(img).astype(np.float32)
    emis = arr_from(em).astype(np.float32)
    # wear: scratches & dark stains on base only
    base = blend_color(base, noise_mask(w, h, 2503, 0.3, 1.7, 2.4), (24, 30, 30), 0.42)
    base = add_streaks(base, 2504, n=14, color=(20, 24, 26), alpha=0.35, width=(3, 12), length=(60, 260))
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    rr = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / (w * 0.5)
    height = np.where(rr < 0.969, 0.55, 0.35).astype(np.float32) + fft_noise(w, h, 2505, 1.4) * 0.12
    rough = clamp01(0.42 + noise_mask(w, h, 2506, 0.0, 1.6, 2.0) * 0.3)
    return dict(base=clamp01(base), height=height, rough=rough, metal=np.zeros((h, w), np.float32) + 0.06,
                emis=clamp01(emis), n_strength=1.6)


def make_tent_canvas(w=256, h=256):
    base = plaster_base(w, h, 2601, grade(rgb(96, 104, 78), 0.56, 0.62), 8.0, low_tint=(50, 58, 42))
    # fabric weave
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    weave = (np.sin(xx * 1.15) * 0.5 + np.sin(yy * 1.15) * 0.5) * 4.0
    base = base + weave[..., None]
    base = blend_color(base, noise_mask(w, h, 2602, 0.2, 1.6, 2.3), (34, 38, 28), 0.45)
    base = add_streaks(base, 2603, n=10, color=(26, 28, 22), alpha=0.38, width=(3, 10), length=(40, 150))
    # seams
    for p in (0, h // 2):
        base[p:p + 3, :, :] *= 0.72
    height = np.sin(xx / 2.0) * 0.12 + np.sin(yy / 2.0) * 0.12 + fft_noise(w, h, 2604, 1.5) * 0.3
    return dict(base=clamp01(base), height=height, rough=clamp01(0.72 + noise_mask(w, h, 2605, 0.2, 1.6, 2.0) * 0.2),
                metal=np.zeros((h, w), np.float32) + 0.02, n_strength=1.6)


def make_tent_medic(w=256, h=256):
    canvas = make_tent_canvas(w, h)
    base = plaster_base(w, h, 2701, grade(rgb(188, 186, 170), 0.52, 0.68), 8.0)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    weave = (np.sin(xx * 1.15) * 0.5 + np.sin(yy * 1.15) * 0.5) * 3.0
    base = clamp01((base + weave[..., None]) * 0.92)
    base = blend_color(base, noise_mask(w, h, 2702, 0.4, 1.7, 2.3), (76, 80, 68), 0.38)
    img = pil_from(base)
    d = ImageDraw.Draw(img)
    cx = cy = w // 2
    arm, th = int(w * 0.30), int(w * 0.095)
    red = tuple(int(v) for v in grade(rgb(176, 34, 28), 0.66, 0.68))
    d.rectangle([cx - th, cy - arm, cx + th, cy + arm], fill=red)
    d.rectangle([cx - arm, cy - th, cx + arm, cy + th], fill=red)
    base = arr_from(img)
    base = add_streaks(base, 2703, n=8, color=(40, 42, 38), alpha=0.34, width=(2, 8), length=(40, 140))
    out = dict(canvas)
    out["base"] = base
    return out


def make_container_green(w=256, h=256):
    x = np.arange(w, dtype=np.float32)[None, :]
    ridge = (np.sin(x / w * math.tau * 16) * 0.5 + 0.5)
    base = np.ones((h, w, 3), dtype=np.float32) * grade(rgb(76, 98, 72), 0.55, 0.62)
    base = base * (0.72 + ridge[..., None] * 0.42)
    base = blend_color(base, noise_mask(w, h, 2801, 0.3, 1.7, 2.3), (32, 42, 34), 0.42)
    base = blend_color(base, noise_mask(w, h, 2802, 1.0, 2.0, 2.1), (98, 60, 36), 0.5)
    base = add_streaks(base, 2803, n=10, color=(40, 28, 20), alpha=0.4, width=(2, 6), length=(40, 170))
    height = np.broadcast_to(ridge, (h, w)).astype(np.float32) * 0.8 + fft_noise(w, h, 2804, 1.4) * 0.1
    return dict(base=clamp01(base), height=height, rough=clamp01(0.5 + noise_mask(w, h, 2805, 0.2, 1.6, 2.0) * 0.25),
                metal=np.zeros((h, w), np.float32) + 0.35, n_strength=2.2)


def make_gen_metal(w=128, h=128):
    base = np.ones((h, w, 3), dtype=np.float32) * grade(rgb(152, 132, 76), 0.56, 0.64)
    img = pil_from(base)
    d = ImageDraw.Draw(img)
    for y in range(14, 90, 12):
        d.line([(10, y), (w - 12, y)], fill=(40, 38, 30), width=4)
    base = arr_from(img).astype(np.float32)
    base = blend_color(base, noise_mask(w, h, 2901, 0.4, 1.8, 2.2), (44, 40, 32), 0.42)
    base = blend_color(base, noise_mask(w, h, 2902, 1.0, 2.0, 2.0), (104, 58, 34), 0.45)
    return dict(base=clamp01(base), height=fft_noise(w, h, 2903, 1.4) * 0.2,
                rough=clamp01(0.46 + noise_mask(w, h, 2904, 0.2, 1.6, 2.0) * 0.28),
                metal=np.zeros((h, w), np.float32) + 0.45, n_strength=1.4)


def make_flag_vn(w=192, h=128):
    base = np.ones((h, w, 3), dtype=np.float32) * grade(rgb(188, 34, 30), 0.7, 0.72)
    base += fft_noise(w, h, 3001, 1.5)[..., None] * 5
    img = pil_from(base)
    d = ImageDraw.Draw(img)
    cx, cy, R = w // 2, h // 2, 34
    pts = []
    for k in range(10):
        a = -math.pi / 2 + k * math.pi / 5
        rr = R if k % 2 == 0 else R * 0.42
        pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr))
    d.polygon(pts, fill=tuple(int(v) for v in grade(rgb(236, 202, 70), 0.65, 0.72)))
    base = arr_from(img)
    # folds
    xx = np.arange(w, dtype=np.float32)[None, :] / w
    fold = np.sin(xx * math.tau * 3.0) * 0.14
    base = clamp01(base * (1 + fold[..., None]))
    return dict(base=base, height=None, rough=0.8, metal=0.0, n_strength=0)


def make_palette_swatch(kind, w=64, h=64):
    rng = np.random.default_rng(4000 + sum(ord(c) for c in kind))
    col, rough_v, metal_v, emis_mul = {
        "p_red_paint": ((150, 42, 34), 0.42, 0.25, 0),
        "p_blue_wood": ((46, 86, 112), 0.58, 0.04, 0),
        "p_black_iron": ((30, 32, 34), 0.46, 0.55, 0),
        "p_white_metal": ((182, 186, 182), 0.42, 0.35, 0),
        "p_stone": ((122, 124, 120), 0.72, 0.02, 0),
        "p_leaf": ((48, 76, 42), 0.82, 0.0, 0),
        "p_bike_body": ((42, 54, 70), 0.32, 0.45, 0),
        "p_bike_metal": ((112, 118, 122), 0.36, 0.72, 0),
        "p_rubber": ((20, 22, 24), 0.86, 0.0, 0),
        "p_seat": ((44, 34, 28), 0.72, 0.0, 0),
        "p_yellow_paint": ((178, 148, 62), 0.58, 0.05, 0),
        "p_lamp_glow": ((255, 206, 128), 0.25, 0.0, 1),
        "p_dark_wood": ((58, 44, 34), 0.72, 0.0, 0),
        "p_soil": ((36, 30, 24), 0.9, 0.0, 0),
        "p_glass": ((30, 52, 66), 0.12, 0.3, 0),
    }[kind]
    base = np.ones((h, w, 3), dtype=np.float32) * grade(rgb(*col), 0.64, 0.7) if kind != "p_lamp_glow" else np.ones((h, w, 3), np.float32) * np.array(col, np.float32)
    n = fft_noise(w, h, 4100 + rng.integers(0, 999), 1.5)
    base = base * (1.0 + n[..., None] * 0.08)
    if kind == "p_blue_wood":
        yy = np.arange(h, dtype=np.float32)[:, None]
        plank = (np.sin(yy / 8.0 * math.pi) * 0.5 + 0.5)
        base = base * (0.82 + plank[..., None] * 0.25)
        for p in (0, 21, 42):
            base[p:p + 2, :, :] *= 0.6
    elif kind == "p_stone":
        sp = fft_noise(w, h, 4999, 0.6)
        base = base * (1.0 + sp[..., None] * 0.1)
    elif kind == "p_yellow_paint":
        wear = noise_mask(w, h, 4998, -0.2, 1.3, 1.8)
        base = blend_color(base, wear, (70, 74, 72), 0.55)
    elif kind == "p_lamp_glow":
        base = np.clip(base, 0, 255)
    else:
        base = blend_color(base, noise_mask(w, h, 4997, 0.8, 1.9, 2.2), (24, 26, 26), 0.28)
    emis = np.zeros((h, w, 3), np.float32)
    if emis_mul:
        emis = np.clip(base * np.array([1.0, 0.82, 0.55]) * 1.25, 0, 255)
    return dict(base=clamp01(base), height=n * 0.4, rough=np.full((h, w), rough_v, np.float32),
                metal=np.full((h, w), metal_v, np.float32), emis=emis, n_strength=1.6 if kind != "p_lamp_glow" else 0.5)


# ---------------------------------------------------------------------------
# Build both atlases
# ---------------------------------------------------------------------------

def build_atlas_a():
    A = Atlas(2048, 2048, "uth_atlasA")
    items = [
        ("wall_bluegrey", 512, 512), ("wall_cream", 512, 512), ("roof_blue", 384, 384),
        ("concrete_wall", 384, 384), ("gold_ornament", 384, 384),
        ("mural", 1024, 512), ("bronze_relief", 512, 256),
        ("stone_steps", 256, 256), ("red_louver", 256, 256), ("wall_dark", 256, 256),
        ("column_white", 128, 128), ("metal_dark", 128, 128),
        ("round_window", 384, 384),
        ("win_warm", 128, 160), ("win_cool", 128, 160), ("win_dark", 128, 160),
        ("win_warm2", 128, 160), ("door_glass", 128, 160),
        ("arch_warm", 128, 128), ("arch_cool", 128, 128), ("arch_dark", 128, 128), ("arch_door", 128, 128),
        # signs
        ("sign_school", 1024, 128), ("sign_gate2", 512, 128), ("sign_gate1", 384, 128),
        ("sign_gate3", 384, 128), ("sign_gate4", 384, 128), ("sign_canteen", 512, 128),
        ("sign_canteen_uth", 512, 128), ("sign_exit", 256, 96), ("sign_p", 128, 128),
        ("sign_quany", 512, 128), ("sign_trangbi", 512, 128), ("sign_house4", 256, 128),
        ("lamp_globe", 64, 64),
    ]
    A.pack(items)

    # tiles
    A.put("wall_bluegrey", **make_wall_bluegrey())
    A.put("wall_cream", **make_wall_cream())
    A.put("roof_blue", **make_roof_blue(384, 384))
    A.put("concrete_wall", **make_concrete_wall(384, 384))
    A.put("gold_ornament", **make_gold_ornament(384, 384))
    A.put("mural", **make_mural())
    A.put("bronze_relief", **make_bronze_relief())
    A.put("stone_steps", **make_stone_steps())
    A.put("red_louver", **make_red_louver())
    A.put("wall_dark", **make_wall_dark())
    A.put("column_white", **make_column_white())
    A.put("metal_dark", **make_metal_dark())
    A.put("round_window", **make_round_window(384, 384))

    # windows
    for name, lit, kind, seed in [
        ("win_warm", True, "warm", 5011), ("win_warm2", True, "warm", 5012),
        ("win_cool", True, "cool", 5013), ("win_dark", False, "dark", 5014),
    ]:
        b, e, r = window_swatch(128, 160, lit, seed, kind)
        if kind == "warm":
            e = e * 0.92
        elif kind == "cool":
            e = e * 0.82
        A.put(name, base=b, emis=e, rough=r, metal=np.zeros((160, 128), np.float32) + 0.1, n_strength=0)
    # door glass (double door, warm interior)
    b, e, r = window_swatch(128, 160, True, 5015, "warm")
    db = Image.new("RGB", (128, 160), (64, 66, 62))
    b2 = arr_from(db)
    b2[6:152, 8:120] = b[8:154, 8:120] if b.shape[0] >= 154 else b[6:152, 8:120]
    # Large 3.7 x 4.2 m entrance doors: keep the warm interior readable without
    # tripping the 0.78 HDR bloom threshold. The door is matte (rough 0.9) so the
    # player flashlight / sodium light cannot create an HDR specular hotspot.
    A.put("door_glass", base=b2 * 0.52, emis=e * 0.40, rough=np.full((160, 128), 0.90, np.float32),
          metal=np.zeros((160, 128), np.float32), n_strength=0)
    for name, kind in [("arch_warm", "warm"), ("arch_cool", "cool"), ("arch_dark", "dark"), ("arch_door", "door")]:
        A.put(name, **make_arch_inner(kind=kind))

    # signs (base, emis)
    signs = []
    b, e = sign_plate(1024, 128, "TRƯỜNG ĐẠI HỌC GIAO THÔNG VẬN TẢI", (196, 182, 144), (122, 26, 22),
                       (150, 120, 86), emis_gain=0.34, emis_bg=0.10, border_px=4, max_size=84)
    signs.append(("sign_school", b, e))
    b, e = sign_plate(512, 128, "CỔNG 2", (20, 42, 78), (228, 198, 122), (176, 142, 70),
                      emis_gain=0.92, sub="02 VÕ OANH", sub_color=(176, 190, 202), emis_bg=0.12)
    signs.append(("sign_gate2", b, e))
    for nm, txt, n in [("sign_gate1", "CỔNG 1", 1), ("sign_gate3", "CỔNG 3", 3), ("sign_gate4", "CỔNG 4", 4)]:
        b, e = sign_plate(384, 128, txt, (20, 42, 78), (222, 206, 162), (168, 136, 72),
                          emis_gain=(0.92 if n == 4 else 0.62), emis_bg=0.12)
        signs.append((nm, b, e))
    b, e = sign_plate(512, 128, "Căn tin", (52, 20, 16), (255, 224, 168), (170, 96, 58),
                      emis_gain=1.0, emis_bg=0.2, max_size=84)
    signs.append(("sign_canteen", b, e))
    b, e = sign_plate(512, 128, "Canteen UTH", (14, 30, 44), (190, 238, 242), (72, 136, 152),
                      emis_gain=1.0, emis_bg=0.22, max_size=74, font_path=FONT_BOLD)
    signs.append(("sign_canteen_uth", b, e))
    # EXIT green sign
    img = Image.new("RGB", (256, 96), (14, 96, 52))
    d = ImageDraw.Draw(img)
    d.rectangle([4, 4, 251, 91], outline=(190, 240, 200), width=3)
    draw_text_fit(d, (14, 8, 242, 88), "EXIT", (226, 255, 232), 76, FONT_BOLD)
    b = arr_from(img)
    em = Image.new("RGB", (256, 96), (0, 0, 0))
    de = ImageDraw.Draw(em)
    de.rectangle([4, 4, 251, 91], outline=(150, 255, 180), width=4)
    draw_text_fit(de, (14, 8, 242, 88), "EXIT", (215, 255, 225), 76, FONT_BOLD)
    signs.append(("sign_exit", b, arr_from(em)))
    # P sign
    img = Image.new("RGB", (128, 128), (18, 56, 124))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([4, 4, 123, 123], radius=14, outline=(170, 200, 232), width=5)
    draw_text_fit(d, (16, 8, 112, 122), "P", (226, 236, 246), 100, FONT_BOLD)
    b = arr_from(img)
    em = Image.new("RGB", (128, 128), (0, 0, 0))
    de = ImageDraw.Draw(em)
    de.rounded_rectangle([4, 4, 123, 123], radius=14, outline=(70, 110, 178), width=5)
    draw_text_fit(de, (16, 8, 112, 122), "P", (170, 200, 240), 100, FONT_BOLD)
    signs.append(("sign_p", b, arr_from(em) * 0.82))
    b, e = sign_plate(512, 128, "TRẠM QUÂN Y", (38, 50, 38), (218, 214, 190), (132, 44, 38),
                      emis_gain=0.4, cross=True, emis_bg=0.05, max_size=64)
    signs.append(("sign_quany", b, e))
    b, e = sign_plate(512, 128, "TRẠM TRANG BỊ", (14, 30, 26), (176, 236, 210), (60, 140, 116),
                      emis_gain=0.66, emis_bg=0.1, max_size=64)
    signs.append(("sign_trangbi", b, e))
    b, e = sign_plate(256, 128, "NHÀ 4", (156, 144, 112), (40, 52, 76), (96, 84, 60),
                      emis_gain=0.36, emis_bg=0.06, max_size=62)
    signs.append(("sign_house4", b, e))
    for nm, b, e in signs:
        rough = np.full(b.shape[:2], 0.42, np.float32)
        metal = np.zeros(b.shape[:2], np.float32) + 0.15
        A.put(nm, base=b, emis=e, rough=rough, metal=metal, n_strength=0)
    A.put("lamp_globe", **make_lamp_globe())
    return A


def build_atlas_b():
    B = Atlas(2048, 1024, "uth_atlasB")
    palette = ["p_red_paint", "p_blue_wood", "p_black_iron", "p_white_metal", "p_stone",
               "p_leaf", "p_bike_body", "p_bike_metal", "p_rubber", "p_seat", "p_yellow_paint",
               "p_lamp_glow", "p_dark_wood", "p_soil", "p_glass"]
    items = [
        ("brick_red", 512, 512), ("yard_concrete", 512, 512), ("helipad", 512, 512),
        ("pool_tile", 256, 256), ("pool_deck", 256, 256), ("yard_tile", 256, 256),
        ("tent_canvas", 256, 256), ("tent_medic", 256, 256), ("container_green", 256, 256),
        ("gen_metal", 128, 128), ("flag_vn", 192, 128),
    ] + [(p, 64, 64) for p in palette]
    B.pack(items)
    B.put("brick_red", **make_brick_red())
    B.put("yard_concrete", **make_yard_concrete())
    B.put("helipad", **make_helipad())
    B.put("pool_tile", **make_pool_tile())
    B.put("pool_deck", **make_pool_deck())
    B.put("yard_tile", **make_yard_tile())
    B.put("tent_canvas", **make_tent_canvas())
    B.put("tent_medic", **make_tent_medic())
    B.put("container_green", **make_container_green())
    B.put("gen_metal", **make_gen_metal())
    B.put("flag_vn", **make_flag_vn())
    for p in palette:
        B.put(p, **make_palette_swatch(p))
    return B


# Swatch tiling metadata (metres per UV tile; None = unique 1:1)
TILE_M = {
    # Atlas A
    "wall_bluegrey": 4.0, "wall_cream": 4.0, "roof_blue": 2.6, "concrete_wall": 4.0,
    "gold_ornament": 2.5, "bronze_relief": None, "mural": None, "stone_steps": 2.0,
    "red_louver": 1.2, "wall_dark": 3.0, "column_white": 1.2, "metal_dark": 1.0,
    "round_window": None, "win_warm": None, "win_warm2": None, "win_cool": None,
    "win_dark": None, "door_glass": None, "arch_warm": None, "arch_cool": None,
    "arch_dark": None, "arch_door": None, "sign_school": None, "sign_gate2": None,
    "sign_gate1": None, "sign_gate3": None, "sign_gate4": None, "sign_canteen": None,
    "sign_canteen_uth": None, "sign_exit": None, "sign_p": None, "sign_quany": None,
    "sign_trangbi": None, "sign_house4": None, "lamp_globe": None,
    # Atlas B
    "brick_red": 3.0, "yard_concrete": 4.0, "helipad": None, "pool_tile": 1.6,
    "pool_deck": 2.0, "yard_tile": 2.0, "tent_canvas": 2.0, "tent_medic": None,
    "container_green": 2.0, "gen_metal": 1.2, "flag_vn": None,
    "p_red_paint": None, "p_blue_wood": None, "p_black_iron": None, "p_white_metal": None,
    "p_stone": None, "p_leaf": None, "p_bike_body": None, "p_bike_metal": None,
    "p_rubber": None, "p_seat": None, "p_yellow_paint": None, "p_lamp_glow": None,
    "p_dark_wood": None, "p_soil": None, "p_glass": None,
}

ATLAS_OF = {}


def build_all(debug_dir=None):
    A = build_atlas_a()
    B = build_atlas_b()
    ATLAS_OF.clear()
    for k in A.sw:
        ATLAS_OF[k] = "A"
    for k in B.sw:
        ATLAS_OF[k] = "B"
    if debug_dir:
        A.save_debug(debug_dir)
        B.save_debug(debug_dir)
    return A, B


if __name__ == "__main__":
    import sys, os, time
    t0 = time.time()
    out = sys.argv[1] if len(sys.argv) > 1 else None
    A, B = build_all(out)
    print(f"atlases built in {time.time() - t0:.1f}s")
