"""Business logic layer: enhanced multi-stage background noise removal, template drone PNG rendering, and HTML export."""
from __future__ import annotations

import base64
import hashlib
import io
import math
import uuid
from collections import deque
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageOps

from app.config import Settings
from app.repositories.show_repository import ShowRecord, ShowRepository
from app.schemas import (
    BgRemovalMode,
    DensityPreset,
    DetectedPersonSchema,
    IntroMode,
    SegmentPreviewResponse,
    ShowDetail,
    ShowSummary,
    ShowUpdateRequest,
    TemplateId,
)
from app.services.drone_vision import segment_foreground

ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/heic",
    "image/heif",
    "image/avif",
}
DENSITY_TARGETS: dict[DensityPreset, int] = {
    "minimal": 3400,
    "balanced": 7500,
    "high": 14000,
}

# RGB tint palette for backend-rendered template preview thumbnails
TEMPLATE_PREVIEW_PALETTE: dict[TemplateId, tuple[tuple[int, int, int], tuple[int, int, int], tuple[int, int, int]]] = {
    # (bg_top, fg_tint, accent_glow)
    "terminal_breach": ((5, 5, 8), (242, 244, 248), (210, 255, 0)),
    "classic_fireworks": ((2, 4, 14), (255, 224, 190), (110, 160, 255)),
    "diwali_lights": ((10, 5, 3), (255, 200, 96), (255, 130, 32)),
    "holi_rangotsav": ((8, 3, 12), (255, 148, 220), (45, 225, 220)),
    "tiranga_pride": ((4, 7, 12), (255, 255, 255), (255, 153, 51)),
    "pongal_kite": ((4, 10, 14), (255, 214, 70), (255, 92, 40)),
    "eid_lantern": ((3, 8, 12), (240, 220, 140), (70, 220, 180)),
    "navratri_garba": ((12, 4, 6), (255, 186, 102), (225, 52, 72)),
    "lohri_bonfire": ((12, 5, 2), (255, 180, 88), (255, 96, 28)),
    "birthday_spark": ((10, 8, 4), (255, 224, 96), (255, 110, 175)),
    "anniversary_rings": ((8, 6, 8), (255, 232, 196), (235, 185, 120)),
    "blueprint_minimal": ((3, 6, 12), (232, 242, 255), (210, 255, 0)),
}

# Single-stroke vector glyph polylines (4x6 units, y down)
_O = [(1, 0), (3, 0), (4, 1), (4, 5), (3, 6), (1, 6), (0, 5), (0, 1), (1, 0)]
_P = [(0, 6), (0, 0), (3, 0), (4, 1), (4, 2), (3, 3), (0, 3)]
_GLYPHS: dict[str, list[list[tuple[float, float]]]] = {
    "A": [[(0, 6), (2, 0), (4, 6)], [(0.7, 4), (3.3, 4)]],
    "B": [_P, [(3, 3), (4, 4), (4, 5), (3, 6), (0, 6)]],
    "C": [[(4, 1), (3, 0), (1, 0), (0, 1), (0, 5), (1, 6), (3, 6), (4, 5)]],
    "D": [[(0, 0), (0, 6), (2.5, 6), (4, 4.5), (4, 1.5), (2.5, 0), (0, 0)]],
    "E": [[(4, 0), (0, 0), (0, 6), (4, 6)], [(0, 3), (3, 3)]],
    "F": [[(4, 0), (0, 0), (0, 6)], [(0, 3), (3, 3)]],
    "G": [[(4, 1), (3, 0), (1, 0), (0, 1), (0, 5), (1, 6), (3, 6), (4, 5), (4, 3.5), (2.5, 3.5)]],
    "H": [[(0, 0), (0, 6)], [(4, 0), (4, 6)], [(0, 3), (4, 3)]],
    "I": [[(1, 0), (3, 0)], [(2, 0), (2, 6)], [(1, 6), (3, 6)]],
    "J": [[(4, 0), (4, 5), (3, 6), (1, 6), (0, 5)]],
    "K": [[(0, 0), (0, 6)], [(4, 0), (0, 3.5)], [(1.3, 2.6), (4, 6)]],
    "L": [[(0, 0), (0, 6), (4, 6)]],
    "M": [[(0, 6), (0, 0), (2, 3), (4, 0), (4, 6)]],
    "N": [[(0, 6), (0, 0), (4, 6), (4, 0)]],
    "O": [_O],
    "P": [_P],
    "Q": [_O, [(2.5, 4.5), (4, 6)]],
    "R": [_P, [(2, 3), (4, 6)]],
    "S": [[(4, 1), (3, 0), (1, 0), (0, 1), (0, 2), (1, 3), (3, 3), (4, 4), (4, 5), (3, 6), (1, 6), (0, 5)]],
    "T": [[(0, 0), (4, 0)], [(2, 0), (2, 6)]],
    "U": [[(0, 0), (0, 5), (1, 6), (3, 6), (4, 5), (4, 0)]],
    "V": [[(0, 0), (2, 6), (4, 0)]],
    "W": [[(0, 0), (1, 6), (2, 3), (3, 6), (4, 0)]],
    "X": [[(0, 0), (4, 6)], [(4, 0), (0, 6)]],
    "Y": [[(0, 0), (2, 3), (4, 0)], [(2, 3), (2, 6)]],
    "Z": [[(0, 0), (4, 0), (0, 6), (4, 6)]],
    "0": [_O],
    "1": [[(1, 1), (2, 0), (2, 6)], [(1, 6), (3, 6)]],
    "2": [[(0, 1), (1, 0), (3, 0), (4, 1), (4, 2), (0, 6), (4, 6)]],
    "3": [[(0, 1), (1, 0), (3, 0), (4, 1), (4, 2), (3, 3), (1.5, 3)], [(3, 3), (4, 4), (4, 5), (3, 6), (1, 6), (0, 5)]],
    "4": [[(3, 6), (3, 0), (0, 4), (4, 4)]],
    "5": [[(4, 0), (0, 0), (0, 3), (3, 3), (4, 4), (4, 5), (3, 6), (0, 6)]],
    "6": [[(4, 0.5), (3, 0), (1, 0), (0, 1), (0, 5), (1, 6), (3, 6), (4, 5), (4, 4), (3, 3), (0, 3)]],
    "7": [[(0, 0), (4, 0), (1.5, 6)]],
    "8": [[(1, 3), (0, 2), (0, 1), (1, 0), (3, 0), (4, 1), (4, 2), (3, 3), (1, 3), (0, 4), (0, 5), (1, 6), (3, 6), (4, 5), (4, 4), (3, 3)]],
    "9": [[(4, 3), (1, 3), (0, 2), (0, 1), (1, 0), (3, 0), (4, 1), (4, 5), (3, 6), (1, 6)]],
    "-": [[(1, 3), (3, 3)]],
    "!": [[(2, 0), (2, 4.2)], [(2, 6), (2, 6)]],
    ".": [[(2, 6), (2, 6)]],
}


class ServiceError(Exception):
    def __init__(self, status_code: int, code: str, message: str, field: str | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.field = field


def _percentile(values: list[float], p: float) -> float:
    if not values:
        return 0.0
    s = sorted(values)
    idx = max(0.0, min(1.0, p)) * (len(s) - 1)
    lo = int(math.floor(idx))
    hi = int(math.ceil(idx))
    if lo == hi:
        return s[lo]
    return s[lo] + (s[hi] - s[lo]) * (idx - lo)


def _edge_map(img: Image.Image) -> list[float]:
    """Computes normalized grayscale Sobel edge magnitude to prevent flood-fill bleeding into clothes/hair."""
    w, h = img.size
    g_bytes = img.convert("L").filter(ImageFilter.GaussianBlur(radius=1.0)).tobytes()
    edges = [0.0] * (w * h)
    for y in range(1, h - 1):
        row = y * w
        up = (y - 1) * w
        dn = (y + 1) * w
        for x in range(1, w - 1):
            gx = (
                -g_bytes[up + x - 1]
                + g_bytes[up + x + 1]
                - 2 * g_bytes[row + x - 1]
                + 2 * g_bytes[row + x + 1]
                - g_bytes[dn + x - 1]
                + g_bytes[dn + x + 1]
            )
            gy = (
                -g_bytes[up + x - 1]
                - 2 * g_bytes[up + x]
                - g_bytes[up + x + 1]
                + g_bytes[dn + x - 1]
                + 2 * g_bytes[dn + x]
                + g_bytes[dn + x + 1]
            )
            edges[row + x] = min(1.0, math.hypot(gx, gy) / 380.0)
    return edges


def remove_background_noise(img: Image.Image, mode: BgRemovalMode) -> Image.Image:
    """Multi-stage background & noise cleanup:
    1) Keeps existing transparent cutouts intact.
    2) Clusters border colours (k=6) across sky, walls, pillars, and side floors.
    3) Edge-aware border flood-fill stops at strong subject contours so dark clothes/turbans stay solid.
    4) Removes stray small background islands (connected components < 12% of main subject).
    5) Morphological open (MinFilter -> MaxFilter) strips 1-2px speckles & noise halos.
    6) Softens outer rim and trims empty transparent border padding.
    """
    rgba = img.convert("RGBA")
    if mode == "off":
        return rgba

    w, h = rgba.size
    px = rgba.load()
    if px is None:
        return rgba

    # Keep pre-made cutouts intact (e.g., alpha-encoded 4-friend sequence)
    border_total = 0
    border_trans = 0
    for x in range(w):
        border_total += 2
        if px[x, 0][3] < 128:
            border_trans += 1
        if px[x, h - 1][3] < 128:
            border_trans += 1
    if border_total > 0 and (border_trans / border_total) > 0.15:
        return rgba

    # Run segmentation at <= 320px for fast, deterministic noise removal
    work_w = min(320, w)
    work_h = max(1, int(round(h * work_w / w)))
    small = rgba.resize((work_w, work_h), Image.Resampling.LANCZOS)
    spx = small.load()
    if spx is None:
        return rgba

    # 1) Gather rich border colour samples (top 4 rows + outer 4 cols of upper 72% + far side lower corners)
    samples: list[tuple[int, int, int]] = []
    upper = int(work_h * 0.72)
    for y in range(work_h):
        for x in range(work_w):
            in_top = y < 4
            in_upper_sides = y < upper and (x < 4 or x >= work_w - 4)
            in_lower_corners = y >= upper and (x < 2 or x >= work_w - 2)
            if in_top or in_upper_sides or in_lower_corners:
                r, g, b, a = spx[x, y]
                if a >= 128:
                    samples.append((r, g, b))
    if not samples:
        return rgba

    # 2) k=6 k-means clustering captures multi-tone backgrounds (sky + wall + tree + pillar)
    k = min(6, len(samples))
    centers = [list(samples[int(i * len(samples) / k)]) for i in range(k)]
    for _ in range(12):
        sums = [[0.0, 0.0, 0.0] for _ in range(k)]
        counts = [0] * k
        for r, g, b in samples:
            best = 0
            best_d = 1e18
            for c in range(k):
                dr, dg, db = r - centers[c][0], g - centers[c][1], b - centers[c][2]
                d = dr * dr + dg * dg + db * db
                if d < best_d:
                    best_d = d
                    best = c
            sums[best][0] += r
            sums[best][1] += g
            sums[best][2] += b
            counts[best] += 1
        for c in range(k):
            if counts[c]:
                centers[c] = [sums[c][0] / counts[c], sums[c][1] / counts[c], sums[c][2] / counts[c]]

    kept = [centers[c] for c in range(k) if counts[c] >= len(samples) * 0.06]
    if not kept:
        kept = [max(zip(counts, centers), key=lambda t: t[0])[1]]

    def bg_dist(r: int, g: int, b: int) -> float:
        return math.sqrt(min((r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2 for c in kept))

    spread = _percentile([bg_dist(*s) for s in samples], 0.85)
    base_tol = spread * 1.5 + 16.0
    tol = max(26.0, min(80.0 if mode == "strong" else 64.0, base_tol * (1.25 if mode == "strong" else 1.0)))
    edge_stop = 0.42 if mode == "strong" else 0.28

    edges = _edge_map(small)
    total = work_w * work_h
    visited = bytearray(total)
    is_bg = bytearray(total)
    q: deque[tuple[int, int]] = deque()
    cx0, cy0 = work_w * 0.5, work_h * 0.42
    rx0 = max(1.0, work_w * (0.12 if mode == "strong" else 0.16))
    ry0 = max(1.0, work_h * (0.16 if mode == "strong" else 0.21))

    def try_push(x: int, y: int, strict_edge: bool = True) -> None:
        i = y * work_w + x
        if visited[i]:
            return
        if ((x - cx0) / rx0) ** 2 + ((y - cy0) / ry0) ** 2 <= 1.0:
            return
        r, g, b, a = spx[x, y]
        dist = bg_dist(r, g, b)
        # Allow strong-noise mode to punch through low-contrast stray patches without crossing sharp clothing edges
        if a < 128 or (dist < tol and (not strict_edge or edges[i] < edge_stop)):
            visited[i] = 1
            is_bg[i] = 1
            q.append((x, y))

    for x in range(work_w):
        try_push(x, 0, strict_edge=False)
        try_push(x, work_h - 1, strict_edge=False)
    for y in range(work_h):
        try_push(0, y, strict_edge=False)
        try_push(work_w - 1, y, strict_edge=False)

    while q:
        x, y = q.popleft()
        if x > 0:
            try_push(x - 1, y)
        if x < work_w - 1:
            try_push(x + 1, y)
        if y > 0:
            try_push(x, y - 1)
        if y < work_h - 1:
            try_push(x, y + 1)

    # Strong mode: also remove obvious isolated bright sky/blue wall pockets between arms or heads
    if mode == "strong":
        for y in range(int(work_h * 0.72)):
            for x in range(work_w):
                i = y * work_w + x
                if is_bg[i]:
                    continue
                if ((x - cx0) / rx0) ** 2 + ((y - cy0) / ry0) ** 2 <= 1.0:
                    continue
                r, g, b, _ = spx[x, y]
                lum = 0.299 * r + 0.587 * g + 0.114 * b
                if (b > r + 20 and lum > 118) or (bg_dist(r, g, b) < tol * 0.72 and edges[i] < 0.22):
                    is_bg[i] = 1

    # 3) Connected-component noise pruning: keep main subject + any real fellow person (>12% of largest)
    comp = [0] * total
    sizes: list[int] = [0]
    cid = 0
    for i in range(total):
        if is_bg[i] or comp[i]:
            continue
        cid += 1
        sz = 0
        cq: deque[int] = deque([i])
        comp[i] = cid
        while cq:
            cur = cq.popleft()
            sz += 1
            x, y = cur % work_w, cur // work_w
            if x > 0 and not is_bg[cur - 1] and not comp[cur - 1]:
                comp[cur - 1] = cid
                cq.append(cur - 1)
            if x < work_w - 1 and not is_bg[cur + 1] and not comp[cur + 1]:
                comp[cur + 1] = cid
                cq.append(cur + 1)
            if y > 0 and not is_bg[cur - work_w] and not comp[cur - work_w]:
                comp[cur - work_w] = cid
                cq.append(cur - work_w)
            if y < work_h - 1 and not is_bg[cur + work_w] and not comp[cur + work_w]:
                comp[cur + work_w] = cid
                cq.append(cur + work_w)
        sizes.append(sz)

    if cid == 0:
        return rgba
    max_sz = max(sizes)
    min_keep = max(int(total * 0.015), int(max_sz * 0.12))
    keep_ids = {k_id for k_id in range(1, cid + 1) if sizes[k_id] >= min_keep}
    fg_total = sum(sizes[k_id] for k_id in keep_ids)
    frac = fg_total / max(1, total)

    if frac < 0.06 or frac > 0.94:
        return rgba

    # 4) Build crisp small alpha mask, apply morphological noise-speckle removal + slight rim feather
    m_small = Image.new("L", (work_w, work_h), 0)
    mp = m_small.load()
    if mp is None:
        return rgba
    for y in range(work_h):
        row = y * work_w
        for x in range(work_w):
            if comp[row + x] in keep_ids:
                mp[x, y] = 255

    # Remove tiny stray 1-2px noise halos around silhouettes
    m_clean = m_small.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    m_full = m_clean.resize((w, h), Image.Resampling.BILINEAR)
    # Tighten soft halo back down slightly so edges remain razor crisp
    out = rgba.copy()
    out.putalpha(m_full.point(lambda a: 0 if a < 96 else (255 if a > 205 else a)))

    # 5) Trim empty outer transparent margins so the subject fills the drone sky generously
    bbox = out.getbbox()
    if bbox:
        pad = 6
        left = max(0, bbox[0] - pad)
        top = max(0, bbox[1] - pad)
        right = min(w, bbox[2] + pad)
        bottom = min(h, bbox[3] + pad)
        if right - left > 40 and bottom - top > 40:
            out = out.crop((left, top, right, bottom))

    return out


def _draw_drone_name(
    draw: ImageDraw.ImageDraw,
    name: str,
    w: int,
    top: int,
    text_h: int,
    color: tuple[int, int, int],
) -> int:
    clean = name.strip().upper()[:24]
    if not clean or text_h <= 0:
        return 0
    char_w, gap_u, step_u = 4.0, 1.6, 0.72
    total_u = len(clean) * char_w + max(0, len(clean) - 1) * gap_u
    unit = min(text_h / 6.0, (w * 0.82) / max(1.0, total_u))
    start_x = (w - total_u * unit) / 2.0
    start_y = top + (text_h - unit * 6.0) / 2.0
    dot_r = max(1.2, min(2.3, unit * 0.28))
    dots = 0

    for ci, ch in enumerate(clean):
        ox = ci * (char_w + gap_u)
        strokes = _GLYPHS.get(ch)
        if not strokes:
            continue
        for poly in strokes:
            if len(poly) == 1 or (len(poly) == 2 and poly[0] == poly[1]):
                px = start_x + (ox + poly[0][0]) * unit
                py = start_y + poly[0][1] * unit
                draw.ellipse((px - dot_r, py - dot_r, px + dot_r, py + dot_r), fill=(*color, 255))
                dots += 1
                continue
            lengths: list[float] = []
            total_len = 0.0
            for i in range(1, len(poly)):
                ln = math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1])
                lengths.append(ln)
                total_len += ln
            steps = max(1, int(round(total_len / step_u)))
            seg_i = 0
            seg_start = 0.0
            for s in range(steps + 1):
                target = total_len * (s / steps)
                while seg_i < len(lengths) - 1 and seg_start + lengths[seg_i] < target:
                    seg_start += lengths[seg_i]
                    seg_i += 1
                sl = lengths[seg_i] or 1.0
                frac = max(0.0, min(1.0, (target - seg_start) / sl))
                x0, y0 = poly[seg_i]
                x1, y1 = poly[seg_i + 1]
                px = start_x + (ox + x0 + (x1 - x0) * frac) * unit
                py = start_y + (y0 + (y1 - y0) * frac) * unit
                draw.ellipse((px - dot_r, py - dot_r, px + dot_r, py + dot_r), fill=(*color, 255))
                dots += 1
    return dots


def render_drone_preview(
    cutout: Image.Image,
    name: str,
    density: DensityPreset,
    template_id: TemplateId = "terminal_breach",
) -> tuple[bytes, int, bool]:
    """Renders a template-styled halftone drone-show PNG preview."""
    bg_rgb, fg_tint, accent = TEMPLATE_PREVIEW_PALETTE.get(
        template_id, TEMPLATE_PREVIEW_PALETTE["terminal_breach"]
    )
    cw, ch = cutout.size
    is_group = (cw / max(1, ch)) > 1.25
    out_w, out_h = 1280, 720
    canvas = Image.new("RGBA", (out_w, out_h), (*bg_rgb, 255))
    draw = ImageDraw.Draw(canvas)

    # Subtle template backdrop accent
    for y in range(out_h - 110, out_h - 24):
        t = (y - (out_h - 110)) / 86.0
        r = int(bg_rgb[0] + (accent[0] - bg_rgb[0]) * t * 0.22)
        g = int(bg_rgb[1] + (accent[1] - bg_rgb[1]) * t * 0.22)
        b = int(bg_rgb[2] + (accent[2] - bg_rgb[2]) * t * 0.22)
        draw.line([(0, y), (out_w, y)], fill=(r, g, b, 255))

    clean_name = name.strip()
    text_h = 44 if clean_name else 0
    gap = 16 if clean_name else 0
    room_h = out_h - 68
    scale = min((out_w * (0.9 if is_group else 0.72)) / cw, (room_h - text_h - gap) / ch)
    pw = max(1, int(round(cw * scale)))
    ph = max(1, int(round(ch * scale)))
    left = (out_w - pw) // 2
    top = max(24, (room_h - ph - gap - text_h) // 2)

    resized = cutout.resize((pw, ph), Image.Resampling.LANCZOS)
    rpx = resized.load()
    if rpx is None:
        buf = io.BytesIO()
        canvas.save(buf, format="PNG")
        return buf.getvalue(), 0, is_group

    fg_lums: list[float] = []
    step_s = max(1, (pw * ph) // 20000)
    for idx in range(0, pw * ph, step_s):
        x, y = idx % pw, idx // pw
        r, g, b, a = rpx[x, y]
        if a >= 128:
            fg_lums.append((0.299 * r + 0.587 * g + 0.114 * b) / 255.0)
    p2 = _percentile(fg_lums, 0.02) if fg_lums else 0.0
    p98 = _percentile(fg_lums, 0.985) if fg_lums else 1.0
    span = max(1e-4, p98 - p2)
    fg_est = max(500.0, len(fg_lums) * step_s)

    target = DENSITY_TARGETS[density]
    if is_group and density == "high":
        target = 18500
    sp = max(2.4, math.sqrt(fg_est / (target * 0.866)))
    row_step = sp * 0.866
    base_r = max(0.85, sp * 0.34)
    drone_count = 0

    y_f = 0.0
    row_idx = 0
    while y_f < ph:
        iy = int(y_f)
        x_f = (sp * 0.5) if (row_idx % 2 == 1) else 0.0
        while x_f < pw:
            ix = int(x_f)
            r, g, b, a = rpx[ix, iy]
            if a >= 128:
                raw_l = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
                norm_l = max(0.0, min(1.0, (raw_l - p2) / span))
                lum = norm_l ** 0.8
                if template_id == "tiranga_pride":
                    band = y_f / max(1, ph)
                    tint = (255, 153, 51) if band < 0.33 else ((248, 250, 255) if band < 0.66 else (19, 136, 8))
                elif template_id == "holi_rangotsav":
                    ang = (x_f / max(1, pw)) + (y_f / max(1, ph)) * 0.6
                    tint = (255, 70, 180) if ang < 0.5 else ((255, 210, 40) if ang < 0.9 else (32, 224, 210))
                else:
                    tint = fg_tint
                cr = int((34 + lum * 221) * (tint[0] / 255.0))
                cg = int((34 + lum * 221) * (tint[1] / 255.0))
                cb = int((34 + lum * 221) * (tint[2] / 255.0))
                dot_r = base_r * (0.78 + 0.36 * lum)
                sx, sy = left + x_f, top + y_f
                draw.ellipse((sx - dot_r, sy - dot_r, sx + dot_r, sy + dot_r), fill=(cr, cg, cb, 255))
                drone_count += 1
            x_f += sp
        y_f += row_step
        row_idx += 1

    if clean_name:
        drone_count += _draw_drone_name(draw, clean_name, out_w, top + ph + gap, text_h, fg_tint)

    draw.rectangle((0, out_h - 24, out_w, out_h), fill=(2, 2, 4, 255))
    buf = io.BytesIO()
    canvas.convert("RGB").save(buf, format="PNG", optimize=True)
    return buf.getvalue(), drone_count, is_group


def _build_shareable_html(
    name: str,
    cutout_data_url: str,
    density: DensityPreset,
    intro_mode: IntroMode,
    template_id: TemplateId,
    is_seq: bool,
) -> str:
    safe_name = name.replace("\\", "\\\\").replace('"', '\\"').replace("<", "\\u003c")
    target_num = DENSITY_TARGETS[density]
    bg_rgb, fg_tint, accent = TEMPLATE_PREVIEW_PALETTE.get(
        template_id, TEMPLATE_PREVIEW_PALETTE["terminal_breach"]
    )
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Drone Show — {safe_name or template_id}</title>
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{ width: 100%; height: 100%; overflow: hidden; background: rgb{bg_rgb}; color: #fff; font-family: ui-monospace, monospace; }}
  canvas {{ position: fixed; inset: 0; width: 100%; height: 100%; display: block; cursor: pointer; }}
  .bar {{ position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%); display: flex; gap: 10px; padding: 8px 14px; border: 1px solid #262933; background: rgba(12,13,17,.75); backdrop-filter: blur(8px); font-size: 12px; }}
  button {{ background: #14161c; color: #f4f5f7; border: 1px solid #2e323e; padding: 6px 12px; cursor: pointer; font-family: inherit; }}
  button:hover {{ border-color: #fff; }}
</style>
</head>
<body>
<canvas id="c"></canvas>
<div class="bar"><button id="r">Replay</button><button id="s">Save PNG</button></div>
<script>
(() => {{
  const PHOTO = "{cutout_data_url}";
  const NAME = "{safe_name}";
  const TARGET = {target_num};
  const TPL = "{template_id}";
  const BG = "rgb{bg_rgb}";
  const TINT = [{fg_tint[0]},{fg_tint[1]},{fg_tint[2]}];
  const ACC = [{accent[0]},{accent[1]},{accent[2]}];
  const HACKED = {"true" if intro_mode == "hacked" else "false"};
  const SEQ = {"true" if is_seq else "false"};
  const c = document.getElementById('c');
  const ctx = c.getContext('2d');
  let W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  let t = 0, last = 0, drones = [], cache = null;
  const ss = x => {{ x = Math.max(0, Math.min(1, x)); return x*x*x*(x*(x*6-15)+10); }};
  const img = new Image();
  img.onload = () => {{ rebuild(); requestAnimationFrame(loop); }};
  img.src = PHOTO;
  addEventListener('resize', rebuild);
  document.getElementById('r').onclick = () => {{ t = 0; }};
  document.getElementById('s').onclick = () => {{
    if (!cache) return;
    const a = document.createElement('a'); a.download = 'drone-show.png'; a.href = cache.toDataURL('image/png'); a.click();
  }};
  c.onclick = () => {{ if (HACKED && t < 2.2) t = 2.2; }};
  function rebuild() {{
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = W * dpr; c.height = H * dpr;
    const aw = Math.min(640, img.width), ah = Math.round(img.height * aw / img.width);
    const o = document.createElement('canvas'); o.width = aw; o.height = ah;
    const ox = o.getContext('2d'); ox.drawImage(img, 0, 0, aw, ah);
    const d = ox.getImageData(0, 0, aw, ah).data;
    const lums = []; for (let i = 0; i < d.length; i += 4) if (d[i+3] >= 128) lums.push((.299*d[i]+.587*d[i+1]+.114*d[i+2])/255);
    lums.sort((a,b) => a-b);
    const p2 = lums[Math.floor(lums.length*0.02)] || 0, span = Math.max(1e-4, (lums[Math.floor(lums.length*0.985)] || 1) - p2);
    const sc = Math.min(W * 0.88 / aw, (H - (NAME ? 110 : 70)) / ah);
    const pw = aw * sc, ph = ah * sc, left = (W - pw) / 2, top = (H - 40 - ph - (NAME ? 56 : 0)) / 2;
    const sp = Math.max(2.6, Math.sqrt((lums.length * sc * sc) / (TARGET * 0.866)));
    drones = [];
    for (let y = 0, r = 0; y < ph; y += sp * 0.866, r++) {{
      for (let x = (r % 2 ? sp / 2 : 0); x < pw; x += sp) {{
        const ix = Math.floor(x / sc), iy = Math.floor(y / sc), i = (iy * aw + ix) * 4;
        if (d[i+3] < 128) continue;
        const l = Math.pow(Math.max(0, Math.min(1, ((.299*d[i]+.587*d[i+1]+.114*d[i+2])/255 - p2) / span)), 0.8);
        const v = 36 + l * 219;
        let ti = TINT;
        if (TPL === 'tiranga_pride') {{ const b = y / ph; ti = b < .33 ? [255,153,51] : b < .66 ? [248,250,255] : [19,136,8]; }}
        else if (TPL === 'holi_rangotsav') {{ const b = (x/pw)+(y/ph)*.5; ti = b < .5 ? [255,70,180] : b < .9 ? [255,210,40] : [32,224,210]; }}
        const col = `rgb(${{Math.round(v*ti[0]/255)}},${{Math.round(v*ti[1]/255)}},${{Math.round(v*ti[2]/255)}})`;
        drones.push({{ tx: left + x, ty: top + y, sx: Math.random() * W, sy: -Math.random() * H, d: Math.random() * (SEQ ? 0.8 : 0.45), col, R: Math.max(0.95, sp * 0.34 * (0.8 + 0.35 * l)) }});
      }}
    }}
    cache = document.createElement('canvas'); cache.width = W * dpr; cache.height = H * dpr;
    const cx = cache.getContext('2d'); cx.scale(dpr, dpr);
    cx.fillStyle = BG; cx.fillRect(0, 0, W, H);
    for (const p of drones) {{ cx.fillStyle = p.col; cx.beginPath(); cx.arc(p.tx, p.ty, p.R, 0, Math.PI * 2); cx.fill(); }}
    if (NAME) {{ cx.fillStyle = `rgb(${{TINT[0]}},${{TINT[1]}},${{TINT[2]}})`; cx.font = '600 28px ui-monospace, monospace'; cx.textAlign = 'center'; cx.fillText(NAME.toUpperCase(), W/2, top + ph + 40); }}
  }}
  function loop(ts) {{
    if (!last) last = ts; const dt = Math.min(0.05, (ts - last) / 1000); last = ts; t = (t + dt) % 20;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    const startT = HACKED ? 2.2 : 0.1;
    if (t >= startT + 3.8) {{ ctx.drawImage(cache, 0, 0, W, H); }}
    else if (t >= startT) {{
      const u = (t - startT) / 3.8;
      const step = Math.max(1, Math.floor(drones.length / 5500));
      for (let i = 0; i < drones.length; i += step) {{
        const p = drones[i], q = ss((u - p.d * 0.6) / (1 - p.d * 0.6));
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.sx + (p.tx - p.sx) * q, p.sy + (p.ty - p.sy) * q, p.R, 0, Math.PI * 2); ctx.fill();
      }}
    }}
    requestAnimationFrame(loop);
  }}
}})();
</script>
</body>
</html>"""


class DroneShowService:
    def __init__(self, settings: Settings, repo: ShowRepository) -> None:
        self._settings = settings
        self._repo = repo
        self._settings.storage_dir.mkdir(parents=True, exist_ok=True)

    def seed_default_if_empty(self) -> None:
        if self._repo.count() > 0 or not self._settings.seed_group_path:
            return
        if not self._settings.seed_group_path.exists():
            return
        raw = self._settings.seed_group_path.read_bytes()
        self.create_show_from_bytes(
            raw=raw,
            filename="squad-drone-show.png",
            content_type="image/png",
            name="",
            density="high",
            intro_mode="hacked",
            template_id="terminal_breach",
            bg_removal="off",
            sequence_enabled=True,
        )

    def _to_summary(self, rec: ShowRecord) -> ShowSummary:
        return ShowSummary(
            id=rec.id,
            title=rec.title,
            name=rec.name,
            density=rec.density,  # type: ignore[arg-type]
            intro_mode=rec.intro_mode,  # type: ignore[arg-type]
            template_id=rec.template_id,  # type: ignore[arg-type]
            bg_removal=rec.bg_removal,  # type: ignore[arg-type]
            drone_count=rec.drone_count,
            width=rec.width,
            height=rec.height,
            is_group=rec.is_group,
            sequence_enabled=rec.sequence_enabled,
            source_sha256=rec.source_sha256,
            image_url=f"/api/shows/{rec.id}/image",
            source_url=f"/api/shows/{rec.id}/source",
            download_html_url=f"/api/shows/{rec.id}/download-html",
            file_size_bytes=rec.file_size_bytes,
            created_at=datetime.fromisoformat(rec.created_at),
        )

    def _to_detail(self, rec: ShowRecord) -> ShowDetail:
        cutout_path = Path(rec.cutout_path)
        if not cutout_path.exists():
            raise ServiceError(404, "ASSET_MISSING", "Processed image file is missing on disk.")
        b64 = base64.b64encode(cutout_path.read_bytes()).decode("ascii")
        summary = self._to_summary(rec)
        return ShowDetail(**summary.model_dump(), cutout_data_url=f"data:image/png;base64,{b64}")

    def list_shows(self, limit: int = 24, offset: int = 0) -> tuple[list[ShowSummary], int]:
        records = self._repo.list_shows(limit=limit, offset=offset)
        total = self._repo.count()
        return [self._to_summary(r) for r in records], total

    def get_show(self, show_id: str) -> ShowDetail:
        rec = self._repo.get_by_id(show_id)
        if not rec:
            raise ServiceError(404, "NOT_FOUND", f"Drone show '{show_id}' was not found.")
        return self._to_detail(rec)

    def get_preview_bytes(self, show_id: str) -> bytes:
        rec = self._repo.get_by_id(show_id)
        if not rec:
            raise ServiceError(404, "NOT_FOUND", f"Drone show '{show_id}' was not found.")
        path = Path(rec.preview_path)
        if not path.exists():
            raise ServiceError(404, "ASSET_MISSING", "Preview image not found.")
        return path.read_bytes()

    def get_source_bytes(self, show_id: str) -> bytes:
        rec = self._repo.get_by_id(show_id)
        if not rec:
            raise ServiceError(404, "NOT_FOUND", f"Drone show '{show_id}' was not found.")
        path = Path(rec.cutout_path)
        if not path.exists():
            raise ServiceError(404, "ASSET_MISSING", "Source cutout image not found.")
        return path.read_bytes()

    def build_download_html(self, show_id: str) -> tuple[str, str]:
        detail = self.get_show(show_id)
        html = _build_shareable_html(
            detail.name,
            detail.cutout_data_url,
            detail.density,
            detail.intro_mode,
            detail.template_id,
            detail.sequence_enabled,
        )
        slug = (detail.name or detail.template_id or "drone-show").lower().replace(" ", "-").replace("_", "-")
        safe_slug = "".join(ch for ch in slug if ch.isalnum() or ch == "-").strip("-") or "drone-show"
        return html, f"{safe_slug}.html"

    def preview_segmentation(
        self,
        *,
        raw: bytes,
        content_type: str | None,
        bg_removal: BgRemovalMode = "auto",
        tightness: float = 0.55,
        selected_person_ids: list[int] | None = None,
    ) -> SegmentPreviewResponse:
        if not raw:
            raise ServiceError(400, "EMPTY_FILE", "Uploaded file is empty.", field="file")
        if len(raw) > self._settings.max_upload_bytes:
            raise ServiceError(413, "FILE_TOO_LARGE", f"File exceeds the {self._settings.max_upload_mb} MB limit.", field="file")
        if content_type and content_type.lower() not in ALLOWED_MIME_TYPES:
            raise ServiceError(415, "UNSUPPORTED_MEDIA_TYPE", "Only JPEG, PNG, and WebP images are supported.", field="file")
        try:
            with Image.open(io.BytesIO(raw)) as img:
                oriented = ImageOps.exif_transpose(img).convert("RGBA")
        except Exception as exc:
            raise ServiceError(400, "INVALID_IMAGE", "Could not decode image file.", field="file") from exc

        if max(oriented.size) > 520:
            oriented.thumbnail((520, 520), Image.Resampling.LANCZOS)

        seg = segment_foreground(
            oriented,
            mode=bg_removal,
            tightness=tightness,
            selected_person_ids=selected_person_ids,
        )
        buf = io.BytesIO()
        seg.image.save(buf, format="PNG", optimize=True)
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")
        return SegmentPreviewResponse(
            mask_data_url=f"data:image/png;base64,{b64}",
            engine=seg.engine,
            foreground_ratio=seg.foreground_ratio,
            dropped_islands=seg.dropped_islands,
            low_contrast=seg.low_contrast,
            width=seg.image.width,
            height=seg.image.height,
            persons=[
                DetectedPersonSchema(
                    id=p.id,
                    label=p.label,
                    x=p.x,
                    y=p.y,
                    w=p.w,
                    h=p.h,
                    area_ratio=p.area_ratio,
                )
                for p in seg.persons
            ],
        )

    def create_show_from_bytes(
        self,
        *,
        raw: bytes,
        filename: str,
        content_type: str | None,
        name: str,
        density: DensityPreset,
        intro_mode: IntroMode,
        template_id: TemplateId = "terminal_breach",
        bg_removal: BgRemovalMode = "auto",
        tightness: float = 0.55,
        selected_person_ids: list[int] | None = None,
        sequence_enabled: bool = False,
    ) -> ShowDetail:
        if not raw:
            raise ServiceError(400, "EMPTY_FILE", "Uploaded file is empty.", field="file")
        if len(raw) > self._settings.max_upload_bytes:
            raise ServiceError(
                413,
                "FILE_TOO_LARGE",
                f"File exceeds the {self._settings.max_upload_mb} MB limit.",
                field="file",
            )
        if content_type and content_type.lower() not in ALLOWED_MIME_TYPES:
            raise ServiceError(
                415,
                "UNSUPPORTED_MEDIA_TYPE",
                "Only JPEG, PNG, and WebP images are supported.",
                field="file",
            )

        clean_name = " ".join(name.strip().split())
        if len(clean_name) > self._settings.max_name_length:
            raise ServiceError(
                422,
                "NAME_TOO_LONG",
                f"Custom name must be {self._settings.max_name_length} characters or fewer.",
                field="name",
            )

        sha = hashlib.sha256(raw).hexdigest()
        # Only reuse cache when using default tightness and full person selection
        if abs(tightness - 0.55) < 0.02 and not selected_person_ids:
            existing = self._repo.get_by_signature(sha, clean_name, density, template_id, bg_removal)
            if existing:
                return self._to_detail(existing)

        try:
            with Image.open(io.BytesIO(raw)) as opened:
                opened.verify()
            with Image.open(io.BytesIO(raw)) as img:
                oriented = ImageOps.exif_transpose(img).convert("RGBA")
        except Exception as exc:
            raise ServiceError(400, "INVALID_IMAGE", "Could not decode image file.", field="file") from exc

        max_dim = 760
        if max(oriented.size) > max_dim:
            oriented.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)

        seg = segment_foreground(
            oriented,
            mode=bg_removal,
            tightness=tightness,
            selected_person_ids=selected_person_ids,
        )
        cutout = seg.image
        preview_bytes, drone_count, is_group = render_drone_preview(cutout, clean_name, density, template_id)

        show_id = uuid.uuid4().hex[:12]
        cutout_path = self._settings.storage_dir / f"{show_id}_cutout.png"
        preview_path = self._settings.storage_dir / f"{show_id}_preview.png"

        cutout.save(cutout_path, format="PNG", optimize=True)
        preview_path.write_bytes(preview_bytes)

        title = clean_name.title() if clean_name else Path(filename or "Portrait").stem.replace("_", " ").replace("-", " ").title()[:40]
        record = ShowRecord(
            id=show_id,
            title=title or "Drone Portrait",
            name=clean_name,
            density=density,
            intro_mode=intro_mode,
            template_id=template_id,
            bg_removal=bg_removal,
            drone_count=drone_count,
            width=cutout.width,
            height=cutout.height,
            is_group=is_group,
            sequence_enabled=sequence_enabled,
            source_sha256=sha,
            preview_path=str(preview_path),
            cutout_path=str(cutout_path),
            file_size_bytes=len(raw),
            created_at=datetime.now(timezone.utc).isoformat(),
        )
        self._repo.create(record)
        return self._to_detail(record)

    def update_show(self, show_id: str, payload: ShowUpdateRequest) -> ShowDetail:
        existing = self._repo.get_by_id(show_id)
        if not existing:
            raise ServiceError(404, "NOT_FOUND", f"Drone show '{show_id}' was not found.")

        new_name = existing.name if payload.name is None else payload.name
        new_density: DensityPreset = existing.density if payload.density is None else payload.density  # type: ignore[assignment]
        new_intro: IntroMode = existing.intro_mode if payload.intro_mode is None else payload.intro_mode  # type: ignore[assignment]
        new_template: TemplateId = existing.template_id if payload.template_id is None else payload.template_id  # type: ignore[assignment]

        new_count = existing.drone_count
        if payload.name is not None or payload.density is not None or payload.template_id is not None:
            cutout_path = Path(existing.cutout_path)
            if not cutout_path.exists():
                raise ServiceError(404, "ASSET_MISSING", "Source cutout missing.")
            with Image.open(cutout_path) as cutout:
                preview_bytes, new_count, _ = render_drone_preview(
                    cutout.convert("RGBA"), new_name, new_density, new_template
                )
                Path(existing.preview_path).write_bytes(preview_bytes)

        updated = self._repo.update(
            show_id,
            name=new_name,
            density=new_density,
            intro_mode=new_intro,
            template_id=new_template,
            drone_count=new_count,
        )
        if not updated:
            raise ServiceError(404, "NOT_FOUND", f"Drone show '{show_id}' was not found.")
        return self._to_detail(updated)

    def delete_show(self, show_id: str) -> None:
        existing = self._repo.get_by_id(show_id)
        if not existing:
            raise ServiceError(404, "NOT_FOUND", f"Drone show '{show_id}' was not found.")
        self._repo.delete(show_id)
        for p in (Path(existing.preview_path), Path(existing.cutout_path)):
            if p.exists():
                p.unlink(missing_ok=True)
