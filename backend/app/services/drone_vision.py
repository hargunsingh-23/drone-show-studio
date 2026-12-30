"""Strict multi-stage foreground people segmentation & noise cleanup pipeline.

Primary engine (when `rembg` is installed):
  - `u2net_human_seg` for people isolation, falling back to `isnet-general-use` for general silhouettes.
  - `cv2.connectedComponentsWithStats` drops stray islands smaller than the area threshold (default 1.5%).
  - 3x3 morphological open/close and 1-2px edge feathering eliminate jagged halos.

Fallback engine (zero-C-dependency pure Pillow for slim runtimes like Cloud Run python313):
  - Preserves existing transparent cutouts (including alpha-encoded multi-person IDs).
  - Border k=6 k-means clustering + Sobel edge-aware flood-fill tuned by `tightness` (0.0 Soft .. 1.0 Strict).
  - Connected-component island pruning, 3x3 morphological open/close, and outer rim feathering.
  - Bounding-box detection for multi-person isolation & selective toggling.
"""
from __future__ import annotations

import logging
import math
from collections import deque
from dataclasses import dataclass
from typing import Literal

from PIL import Image, ImageFilter

logger = logging.getLogger(__name__)

SegmentationEngine = Literal[
    "rembg:u2net_human_seg",
    "rembg:isnet-general-use",
    "fallback:edge-kmeans",
    "passthrough:precut",
    "off",
]


@dataclass(frozen=True)
class DetectedPerson:
    id: int
    label: str
    x: float
    y: float
    w: float
    h: float
    area_ratio: float


@dataclass(frozen=True)
class SegmentationResult:
    image: Image.Image
    engine: SegmentationEngine
    foreground_ratio: float
    dropped_islands: int
    low_contrast: bool
    persons: list[DetectedPerson]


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
    """Normalized Sobel edge magnitude so flood-fill respects clothing/turban/hair contours."""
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


def _is_precut_transparent(rgba: Image.Image) -> bool:
    """Detect images that already ship with transparent background cutouts."""
    w, h = rgba.size
    px = rgba.load()
    if px is None or w == 0 or h == 0:
        return False
    border_total = 0
    border_trans = 0
    for x in range(w):
        border_total += 2
        if px[x, 0][3] < 128:
            border_trans += 1
        if px[x, h - 1][3] < 128:
            border_trans += 1
    return border_total > 0 and (border_trans / border_total) > 0.15


def _detect_low_contrast(img: Image.Image) -> bool:
    """Flag very flat/low-contrast photos so the UI can show a subtle hint."""
    sample = img.convert("L").resize((64, 64), Image.Resampling.BILINEAR)
    vals = list(sample.tobytes())
    if not vals:
        return False
    p10 = _percentile([float(v) for v in vals], 0.10)
    p90 = _percentile([float(v) for v in vals], 0.90)
    return (p90 - p10) < 38.0


def _try_rembg_segment(
    rgba: Image.Image,
    prefer_human: bool = True,
) -> tuple[Image.Image | None, SegmentationEngine]:
    """Run rembg u2net_human_seg (or fallback isnet-general-use) when installed."""
    try:
        from rembg import new_session, remove  # type: ignore[import-not-found]
    except ImportError:
        return None, "fallback:edge-kmeans"

    models: list[tuple[str, SegmentationEngine]] = (
        [("u2net_human_seg", "rembg:u2net_human_seg"), ("isnet-general-use", "rembg:isnet-general-use")]
        if prefer_human
        else [("isnet-general-use", "rembg:isnet-general-use")]
    )
    for model_name, engine_tag in models:
        try:
            session = new_session(model_name)
            result = remove(rgba, session=session, alpha_matting=False)
            if isinstance(result, Image.Image):
                out = result.convert("RGBA")
                # Check if the human model actually kept meaningful foreground
                alpha_vals = out.split()[3].resize((64, 64)).tobytes()
                fg_ratio = sum(1 for a in alpha_vals if a > 128) / max(1, len(alpha_vals))
                if fg_ratio >= 0.03:
                    return out, engine_tag
                logger.info("Model %s yielded tiny mask (%.2f%%); trying fallback.", model_name, fg_ratio * 100)
        except Exception as exc:  # pragma: no cover - optional runtime dep
            logger.warning("rembg model %s failed: %s", model_name, exc)
    return None, "fallback:edge-kmeans"


def _cleanup_mask_cv2(
    rgba: Image.Image,
    min_island_ratio: float,
    feather_radius: float,
) -> tuple[Image.Image, int, list[DetectedPerson]]:
    """Connected-component island filtering + 3x3 morphological open/close + edge feathering via OpenCV."""
    import cv2  # type: ignore[import-not-found]
    import numpy as np  # type: ignore[import-not-found]

    arr = np.array(rgba, dtype=np.uint8)
    h, w = arr.shape[:2]
    alpha = arr[:, :, 3]
    binary = (alpha >= 120).astype(np.uint8) * 255

    # Light 3x3 morphological open then close to eliminate specks and tiny pinholes
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    binary = cv2.morphologyEx(binary, cv2.MORPH_OPEN, kernel, iterations=1)
    binary = cv2.morphologyEx(binary, cv2.MORPH_CLOSE, kernel, iterations=1)

    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(binary, connectivity=8)
    persons: list[DetectedPerson] = []
    dropped = 0
    if num_labels > 1:
        areas = [int(stats[i, cv2.CC_STAT_AREA]) for i in range(1, num_labels)]
        max_area = max(areas) if areas else 0
        min_keep = max(16, int(round(max_area * min_island_ratio)))
        keep_mask = np.zeros_like(binary)
        kept_components: list[tuple[int, int, int, int, int]] = []

        for label_id in range(1, num_labels):
            area = int(stats[label_id, cv2.CC_STAT_AREA])
            if area >= min_keep:
                keep_mask[labels == label_id] = 255
                x = int(stats[label_id, cv2.CC_STAT_LEFT])
                y = int(stats[label_id, cv2.CC_STAT_TOP])
                bw = int(stats[label_id, cv2.CC_STAT_WIDTH])
                bh = int(stats[label_id, cv2.CC_STAT_HEIGHT])
                kept_components.append((x, y, bw, bh, area))
            else:
                dropped += 1

        # Sort left-to-right for natural multi-person labeling
        kept_components.sort(key=lambda c: c[0])
        total_px = float(max(1, w * h))
        for idx, (x, y, bw, bh, area) in enumerate(kept_components, start=1):
            persons.append(
                DetectedPerson(
                    id=idx,
                    label=f"Subject {idx}",
                    x=round(x / w, 4),
                    y=round(y / h, 4),
                    w=round(bw / w, 4),
                    h=round(bh / h, 4),
                    area_ratio=round(area / total_px, 4),
                )
            )
        binary = keep_mask

    # Feather the outer 1-2px edge to kill jagged halo pixels
    if feather_radius > 0.0:
        ksize = 3 if feather_radius <= 1.2 else 5
        soft = cv2.GaussianBlur(binary, (ksize, ksize), feather_radius)
        arr[:, :, 3] = np.minimum(alpha, soft)
    else:
        arr[:, :, 3] = binary

    return Image.fromarray(arr, mode="RGBA"), dropped, persons


def _cleanup_mask_pillow(
    alpha_img: Image.Image,
    min_island_ratio: float,
    feather_radius: float,
) -> tuple[Image.Image, int, list[DetectedPerson]]:
    """Pure-Pillow connected-component pruning + 3x3 morphological open/close + outer rim feathering."""
    w, h = alpha_img.size
    # Morphological 3x3 open (Min -> Max) then close (Max -> Min)
    opened = alpha_img.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    closed = opened.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))

    raw = closed.tobytes()
    total = w * h
    comp_id = [-1] * total
    comp_stats: list[tuple[int, int, int, int, int]] = []  # (min_x, min_y, max_x, max_y, count)

    for start in range(total):
        if raw[start] < 120 or comp_id[start] != -1:
            continue
        cid = len(comp_stats)
        comp_id[start] = cid
        q: deque[int] = deque([start])
        min_x = w
        max_x = 0
        min_y = h
        max_y = 0
        cnt = 0
        while q:
            idx = q.popleft()
            y = idx // w
            x = idx - y * w
            cnt += 1
            if x < min_x:
                min_x = x
            if x > max_x:
                max_x = x
            if y < min_y:
                min_y = y
            if y > max_y:
                max_y = y
            if x > 0 and comp_id[idx - 1] == -1 and raw[idx - 1] >= 120:
                comp_id[idx - 1] = cid
                q.append(idx - 1)
            if x + 1 < w and comp_id[idx + 1] == -1 and raw[idx + 1] >= 120:
                comp_id[idx + 1] = cid
                q.append(idx + 1)
            if y > 0 and comp_id[idx - w] == -1 and raw[idx - w] >= 120:
                comp_id[idx - w] = cid
                q.append(idx - w)
            if y + 1 < h and comp_id[idx + w] == -1 and raw[idx + w] >= 120:
                comp_id[idx + w] = cid
                q.append(idx + w)
        comp_stats.append((min_x, min_y, max_x, max_y, cnt))

    dropped = 0
    persons: list[DetectedPerson] = []
    if comp_stats:
        max_area = max(s[4] for s in comp_stats)
        min_keep = max(12, int(round(max_area * min_island_ratio)))
        keep_ids: set[int] = set()
        kept_boxes: list[tuple[int, int, int, int, int]] = []
        for cid, (min_x, min_y, max_x, max_y, cnt) in enumerate(comp_stats):
            if cnt >= min_keep:
                keep_ids.add(cid)
                kept_boxes.append((min_x, min_y, max_x - min_x + 1, max_y - min_y + 1, cnt))
            else:
                dropped += 1

        clean_bytes = bytearray(total)
        for i in range(total):
            if comp_id[i] in keep_ids:
                clean_bytes[i] = 255
        clean_mask = Image.frombytes("L", (w, h), bytes(clean_bytes))

        kept_boxes.sort(key=lambda b: b[0])
        total_px = float(max(1, total))
        for idx, (bx, by, bw, bh, area) in enumerate(kept_boxes, start=1):
            persons.append(
                DetectedPerson(
                    id=idx,
                    label=f"Subject {idx}",
                    x=round(bx / w, 4),
                    y=round(by / h, 4),
                    w=round(bw / w, 4),
                    h=round(bh / h, 4),
                    area_ratio=round(area / total_px, 4),
                )
            )
    else:
        clean_mask = closed

    # Soften outer 1-2px edge
    if feather_radius > 0.0:
        clean_mask = clean_mask.filter(ImageFilter.GaussianBlur(radius=feather_radius))

    return clean_mask, dropped, persons


def _edge_kmeans_mask(rgba: Image.Image, tightness: float) -> Image.Image:
    """Pure-Pillow border k=6 clustering + Sobel edge-aware flood-fill tuned by tightness (0..1)."""
    w, h = rgba.size
    work_w = min(320, w)
    work_h = max(1, int(round(h * work_w / w)))
    small = rgba.resize((work_w, work_h), Image.Resampling.LANCZOS)
    spx = small.load()
    if spx is None:
        return rgba.split()[3]

    samples: list[tuple[int, int, int]] = []
    upper = int(work_h * 0.74)
    for y in range(work_h):
        for x in range(work_w):
            in_top = y < 4
            in_upper_sides = y < upper and (x < 4 or x >= work_w - 4)
            in_lower_corners = y >= upper and (x < 3 or x >= work_w - 3)
            if in_top or in_upper_sides or in_lower_corners:
                r, g, b, a = spx[x, y]
                if a >= 128:
                    samples.append((r, g, b))
    if not samples:
        return rgba.split()[3]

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

    kept = [centers[c] for c in range(k) if counts[c] >= len(samples) * 0.05]
    if not kept:
        kept = [max(zip(counts, centers), key=lambda t: t[0])[1]]

    def bg_dist(r: int, g: int, b: int) -> float:
        return math.sqrt(min((r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2 for c in kept))

    spread = _percentile([bg_dist(*s) for s in samples], 0.85)
    # Map tightness 0.0 (Soft) .. 1.0 (Strict) smoothly
    t = max(0.0, min(1.0, tightness))
    tol = max(24.0, min(88.0, (spread * 1.45 + 14.0) * (0.85 + t * 0.58)))
    edge_stop = 0.24 + t * 0.26

    edges = _edge_map(small)
    total = work_w * work_h
    visited = bytearray(total)
    is_bg = bytearray(total)
    q: deque[tuple[int, int]] = deque()
    cx0, cy0 = work_w * 0.5, work_h * 0.42
    rx0 = max(1.0, work_w * (0.17 - t * 0.06))
    ry0 = max(1.0, work_h * (0.22 - t * 0.06))

    def try_push(x: int, y: int, strict_edge: bool = True) -> None:
        i = y * work_w + x
        if visited[i]:
            return
        if ((x - cx0) / rx0) ** 2 + ((y - cy0) / ry0) ** 2 <= 1.0:
            return
        r, g, b, a = spx[x, y]
        if a < 128 or (bg_dist(r, g, b) < tol and (not strict_edge or edges[i] < edge_stop)):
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
        if x + 1 < work_w:
            try_push(x + 1, y)
        if y > 0:
            try_push(x, y - 1)
        if y + 1 < work_h:
            try_push(x, y + 1)

    alpha_bytes = bytearray(total)
    for i in range(total):
        alpha_bytes[i] = 0 if is_bg[i] else 255

    small_mask = Image.frombytes("L", (work_w, work_h), bytes(alpha_bytes))
    return small_mask.resize((w, h), Image.Resampling.BILINEAR)


def _trim_transparent_padding(rgba: Image.Image, pad: int = 4) -> Image.Image:
    bbox = rgba.getbbox()
    if not bbox:
        return rgba
    x0, y0, x1, y1 = bbox
    w, h = rgba.size
    return rgba.crop((max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + pad), min(h, y1 + pad)))


def _filter_selected_persons(
    rgba: Image.Image,
    persons: list[DetectedPerson],
    selected_ids: list[int] | None,
) -> Image.Image:
    """When user toggles specific detected people off, erase pixels outside kept bounding boxes."""
    if not selected_ids or len(persons) <= 1:
        return rgba
    keep_set = set(selected_ids)
    kept_boxes = [p for p in persons if p.id in keep_set]
    if not kept_boxes or len(kept_boxes) == len(persons):
        return rgba

    w, h = rgba.size
    mask = Image.new("L", (w, h), 0)
    mpx = mask.load()
    if mpx is None:
        return rgba
    for p in kept_boxes:
        x0 = max(0, int(math.floor(p.x * w)) - 4)
        y0 = max(0, int(math.floor(p.y * h)) - 4)
        x1 = min(w, int(math.ceil((p.x + p.w) * w)) + 4)
        y1 = min(h, int(math.ceil((p.y + p.h) * h)) + 4)
        for y in range(y0, y1):
            for x in range(x0, x1):
                mpx[x, y] = 255

    out = rgba.copy()
    orig_alpha = out.split()[3]
    ob = orig_alpha.tobytes()
    mb = mask.tobytes()
    merged = bytes(a if m > 0 else 0 for a, m in zip(ob, mb))
    out.putalpha(Image.frombytes("L", (w, h), merged))
    return out


def segment_foreground(
    img: Image.Image,
    mode: Literal["off", "auto", "strong"] = "auto",
    tightness: float = 0.55,
    selected_person_ids: list[int] | None = None,
) -> SegmentationResult:
    """Run the full foreground-only segmentation and noise cleanup pipeline."""
    rgba = img.convert("RGBA")
    low_contrast = _detect_low_contrast(rgba)

    if mode == "off":
        return SegmentationResult(
            image=rgba,
            engine="off",
            foreground_ratio=1.0,
            dropped_islands=0,
            low_contrast=low_contrast,
            persons=[],
        )

    # Preserve pre-made transparent cutouts (e.g. alpha-encoded 4-friend sequence)
    if _is_precut_transparent(rgba):
        return SegmentationResult(
            image=rgba,
            engine="passthrough:precut",
            foreground_ratio=0.65,
            dropped_islands=0,
            low_contrast=low_contrast,
            persons=[],
        )

    # Blend explicit mode preset with user's continuous Cleanup/Detail slider (0..1)
    effective_tightness = max(0.0, min(1.0, tightness + (0.2 if mode == "strong" else 0.0)))
    # Drop stray islands smaller than 1.5% (strictest up to ~4%) of largest subject area
    min_island_ratio = 0.015 + effective_tightness * 0.025
    feather_radius = 1.0 + (1.0 - effective_tightness) * 0.7

    # 1) Primary AI human segmentation via rembg when available
    rembg_out, engine = _try_rembg_segment(rgba, prefer_human=True)
    has_cv2 = False
    try:
        import cv2  # type: ignore[import-not-found]  # noqa: F401
        has_cv2 = True
    except ImportError:
        has_cv2 = False

    if rembg_out is not None:
        if has_cv2:
            cleaned, dropped, persons = _cleanup_mask_cv2(rembg_out, min_island_ratio, feather_radius)
        else:
            small_alpha = rembg_out.split()[3].resize(
                (min(320, rembg_out.width), max(1, int(round(rembg_out.height * min(320, rembg_out.width) / rembg_out.width)))),
                Image.Resampling.BILINEAR,
            )
            clean_small, dropped, persons = _cleanup_mask_pillow(small_alpha, min_island_ratio, feather_radius)
            clean_full = clean_small.resize(rembg_out.size, Image.Resampling.BILINEAR)
            cleaned = rembg_out.copy()
            orig_a = cleaned.split()[3].tobytes()
            new_a = clean_full.tobytes()
            cleaned.putalpha(Image.frombytes("L", cleaned.size, bytes(min(a, b) for a, b in zip(orig_a, new_a))))
    else:
        # 2) Pure-Pillow edge-aware k-means fallback (works on slim Cloud Run python313)
        raw_alpha = _edge_kmeans_mask(rgba, effective_tightness)
        work_w = min(320, rgba.width)
        work_h = max(1, int(round(rgba.height * work_w / rgba.width)))
        small_alpha = raw_alpha.resize((work_w, work_h), Image.Resampling.BILINEAR)
        clean_small, dropped, persons = _cleanup_mask_pillow(small_alpha, min_island_ratio, feather_radius)
        clean_full = clean_small.resize(rgba.size, Image.Resampling.BILINEAR)
        cleaned = rgba.copy()
        cleaned.putalpha(clean_full)
        engine = "fallback:edge-kmeans"

    # Compute foreground ratio; guard against over-aggressive masking
    alpha_sample = cleaned.split()[3].resize((96, 96)).tobytes()
    fg_ratio = sum(1 for a in alpha_sample if a > 120) / max(1, len(alpha_sample))
    if fg_ratio < 0.04 or fg_ratio > 0.985:
        # Graceful fallback so low-contrast photos never disappear
        return SegmentationResult(
            image=rgba,
            engine=engine,
            foreground_ratio=round(fg_ratio, 4),
            dropped_islands=dropped,
            low_contrast=True,
            persons=persons,
        )

    cleaned = _filter_selected_persons(cleaned, persons, selected_person_ids)
    cleaned = _trim_transparent_padding(cleaned, pad=4)

    return SegmentationResult(
        image=cleaned,
        engine=engine,
        foreground_ratio=round(fg_ratio, 4),
        dropped_islands=dropped,
        low_contrast=low_contrast,
        persons=persons,
    )
