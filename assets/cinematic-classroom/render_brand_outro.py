#!/usr/bin/env python3
"""Render the 5.0-second (120-frame @ 24fps) 4K official AIPOCH Open-Science brand end-card and 65.000s audio master.

Follows the official AIPOCH Open-Science video design system (`data/media/riemann-research-film.html` F.end_card):
  - Warm archival paper canvas (#F7F7F5) + blueprint dot-grid + pure-white radial lift behind the brand stack.
  - Pure ink (#111111) 3D spherical particles converging directly into the official `open-science-lockup-black.svg`.
  - Idiomatic English attribution "Made with Open-Science" + motto "Science, Open to All".
  - Official solid-ink capsule CTA (`aipoch.com/open-science`) + official `aipoch-logo-primary.svg`.
  - Holds at 100% clarity right through the final frame (`frame_0120.jpg` / `65.000s`) — never fades to black.
"""
from __future__ import annotations

import argparse
import base64
import concurrent.futures
import csv
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
import spec

OUTRO_FPS = spec.FPS
OUTRO_SECONDS = 5.0
OUTRO_FRAMES = int(round(OUTRO_FPS * OUTRO_SECONDS))  # 120 frames (frame_0001 .. frame_0120)
CHROME_BIN = Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
FFMPEG_BIN = os.environ.get("FFMPEG_BIN") or shutil.which("ffmpeg") or "ffmpeg"

FONT_SERIF = "/System/Library/Fonts/Supplemental/Georgia.ttf"
FONT_SANS = "/System/Library/Fonts/HelveticaNeue.ttc"
FONT_MONO = "/System/Library/Fonts/SFNSMono.ttf"

INK_RGB = (17.0, 17.0, 17.0)       # Official --ink #111111
MUTED_RGB = (92.0, 91.0, 86.0)     # Official warm muted ink #5C5B56
AMBER_RGB = (222.0, 132.0, 0.0)    # Official --amber #DE8400


def sha256_bytes(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def clamp(v: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return lo if v < lo else (hi if v > hi else v)


def ease_cubic_in_out(t: float) -> float:
    t = clamp(t)
    return 4.0 * t * t * t if t < 0.5 else 1.0 - ((-2.0 * t + 2.0) ** 3) / 2.0


def ease_out_cubic(t: float) -> float:
    t = clamp(t)
    return 1.0 - (1.0 - t) ** 3


def ease_out_back(t: float, s: float = 1.25) -> float:
    t = clamp(t) - 1.0
    return 1.0 + t * t * ((s + 1.0) * t + s)


def seg(t: float, t0: float, t1: float, fn=ease_out_cubic) -> float:
    if t1 <= t0:
        return 1.0 if t >= t1 else 0.0
    return float(fn(clamp((t - t0) / (t1 - t0))))


def extract_brand_sources(html_path: Path) -> tuple[list[dict], dict[str, bytes]]:
    """Read embedded LOGO_DOTS and official SVG data URIs from data/media/riemann-research-film.html (read-only)."""
    html = html_path.read_text(encoding="utf-8")

    dots_match = re.search(r"const LOGO_DOTS = \[(.*?)\]", html, re.DOTALL)
    if not dots_match:
        raise RuntimeError(f"Could not find LOGO_DOTS in {html_path}")
    raw_dots = "[" + dots_match.group(1) + "]"
    json_dots = re.sub(r"(\b[xy]\b|\bradius\b)\s*:", r'"\1":', raw_dots)
    logo_dots = json.loads(json_dots)
    if len(logo_dots) != 84:
        raise RuntimeError(f"Expected 84 LOGO_DOTS entries, found {len(logo_dots)}")

    svgs: dict[str, bytes] = {}
    for name in ("open-science-lockup-black.svg", "open-science-symbol-black.svg", "aipoch-logo-primary.svg"):
        m = re.search(rf'{re.escape(name)}":"data:image/svg\+xml;base64,([^"]+)"', html)
        if not m:
            raise RuntimeError(f"Could not find embedded SVG '{name}' in {html_path}")
        svgs[name] = base64.b64decode(m.group(1))

    return logo_dots, svgs


def rasterize_svg_white_mask_via_chrome(svg_bytes: bytes, width: int, height: int, work_dir: Path, stem: str) -> Image.Image:
    """Rasterize any monochrome SVG into a crisp anti-aliased L-mode coverage mask (0..255) using headless Chrome."""
    if not CHROME_BIN.exists():
        raise FileNotFoundError(f"Google Chrome not found at {CHROME_BIN}")

    svg_path = work_dir / f"{stem}.svg"
    html_path = work_dir / f"{stem}.html"
    shot_path = work_dir / f"{stem}_raw.png"
    mask_path = work_dir / f"{stem}_mask.png"

    svg_path.write_bytes(svg_bytes)
    b64 = base64.b64encode(svg_bytes).decode("ascii")
    html_doc = f"""<!doctype html>
<html>
<head><meta charset="utf-8">
<style>
  html, body {{
    margin: 0; padding: 0;
    width: {width}px; height: {height}px;
    overflow: hidden;
    background: #000000;
  }}
  img {{
    display: block;
    width: {width}px;
    height: {height}px;
    filter: brightness(0) invert(1);
  }}
</style>
</head>
<body><img src="data:image/svg+xml;base64,{b64}" alt="" /></body>
</html>
"""
    html_path.write_text(html_doc, encoding="utf-8")

    cmd = [
        str(CHROME_BIN),
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--force-device-scale-factor=1",
        f"--window-size={width},{height}",
        f"--screenshot={shot_path}",
        html_path.resolve().as_uri(),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    raw_img = Image.open(shot_path).convert("RGB")
    if raw_img.size != (width, height):
        raw_img = raw_img.crop((0, 0, width, height))

    arr = np.asarray(raw_img, dtype=np.uint8)
    mask_arr = arr.max(axis=2)
    if int(mask_arr.max()) < 220:
        raise RuntimeError(f"Rasterized SVG mask {stem} appears empty/dim (max={mask_arr.max()})")
    if int(mask_arr[0, 0]) > 8 or int(mask_arr[-1, -1]) > 8:
        raise RuntimeError(f"Rasterized SVG mask {stem} corner is not black/transparent ({mask_arr[0,0]})")

    mask_img = Image.fromarray(mask_arr, mode="L")
    mask_img.save(mask_path)
    return mask_img


def extract_and_rasterize_brand_assets(outro_dir: Path) -> tuple[list[dict], Image.Image, Image.Image]:
    """Extract official brand vectors and return (logo_dots, os_lockup_mask, aipoch_mask)."""
    assets_dir = outro_dir / "assets"
    assets_dir.mkdir(parents=True, exist_ok=True)
    html_src = spec.REPO_ROOT / "data" / "media" / "riemann-research-film.html"
    logo_dots, svgs = extract_brand_sources(html_src)

    os_lock_2x = rasterize_svg_white_mask_via_chrome(
        svgs["open-science-lockup-black.svg"], 2006, 298, assets_dir, "open-science-lockup"
    )
    aipoch_2x = rasterize_svg_white_mask_via_chrome(
        svgs["aipoch-logo-primary.svg"], 2478, 600, assets_dir, "aipoch-logo-primary"
    )
    (assets_dir / "logo_dots.json").write_text(json.dumps(logo_dots, indent=2) + "\n", encoding="utf-8")
    return logo_dots, os_lock_2x, aipoch_2x


def build_official_paper_plate(w: int = spec.RES_X, h: int = spec.RES_Y) -> np.ndarray:
    """Build official Open-Science #F7F7F5 archival paper stage with blueprint dot-grid & pure-white center halo."""
    # Base paper #F7F7F5 -> (247, 247, 245)
    plate = np.empty((h, w, 3), dtype=np.float32)
    plate[:, :, 0] = 247.0
    plate[:, :, 1] = 247.0
    plate[:, :, 2] = 245.0

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    # Blueprint dot grid (80px spacing at 4K = 40px at 1080p, 2.2px dot radius, rgba(17,17,17,0.14))
    spacing = 80.0
    gx = ((xx + 40.0) % spacing) - 40.0
    gy = ((yy + 40.0) % spacing) - 40.0
    gd = np.sqrt(gx * gx + gy * gy)
    dot_cov = np.clip(2.45 - gd, 0.0, 1.0) * 0.145
    for c_i, ink_v in enumerate(INK_RGB):
        plate[:, :, c_i] = plate[:, :, c_i] * (1.0 - dot_cov) + ink_v * dot_cov

    # Official .brand-block::before radial pure-white lift so typography sits cleanly above the blueprint grid
    dx = (xx - w * 0.50) / (w * 0.34)
    dy = (yy - h * 0.49) / (h * 0.36)
    r = np.sqrt(dx * dx + dy * dy)
    white_lift = np.clip((0.92 - r) / 0.44, 0.0, 1.0) ** 1.35 * 0.94
    for c_i in range(3):
        plate[:, :, c_i] = plate[:, :, c_i] * (1.0 - white_lift) + 255.0 * white_lift

    # Subtle outer gallery vignette (rgba(17,17,17,0.055) at corners)
    vx = (xx - w * 0.50) / (w * 0.52)
    vy = (yy - h * 0.48) / (h * 0.54)
    vr2 = np.clip(vx * vx + vy * vy - 0.32, 0.0, 1.4)
    vign = 1.0 - 0.042 * vr2
    plate *= vign[:, :, None]

    # Fine deterministic archival paper micro-grain
    rng = np.random.default_rng(20260413)
    grain = rng.normal(0.0, 0.85, size=(h // 2, w // 2, 1)).astype(np.float32)
    plate[0::2, 0::2] += grain
    plate[1::2, 0::2] += grain
    plate[0::2, 1::2] += grain
    plate[1::2, 1::2] += grain
    return np.clip(plate, 0.0, 255.0)


def render_tracked_text_mask(text: str, font_path: str, font_size: int, tracking_px: float, font_index: int = 0) -> Image.Image:
    """Pre-render crisp 2x supersampled antialiased L-mode mask for a tracked text string."""
    scale = 2
    font = ImageFont.truetype(font_path, font_size * scale, index=font_index)
    tmp = Image.new("L", (16, 16), 0)
    dtmp = ImageDraw.Draw(tmp)
    trk = tracking_px * scale
    advs = [dtmp.textlength(ch, font=font) for ch in text]
    tot_w = sum(advs) + trk * max(0, len(text) - 1)
    pad = 36 * scale
    mw = int(math.ceil(tot_w)) + pad * 2
    mh = int(font_size * scale * 1.6) + pad
    hi = Image.new("L", (mw, mh), 0)
    draw = ImageDraw.Draw(hi)
    xc = float(pad)
    yc = float(pad * 0.4)
    for ch, adv in zip(text, advs):
        draw.text((xc, yc), ch, font=font, fill=255)
        xc += adv + trk
    bbox = hi.getbbox()
    if bbox:
        # Keep a clean symmetric 8px pad after crop
        b0 = max(0, bbox[0] - 16)
        b1 = max(0, bbox[1] - 16)
        b2 = min(mw, bbox[2] + 16)
        b3 = min(mh, bbox[3] + 16)
        hi = hi.crop((b0, b1, b2, b3))
    out_w = max(1, round(hi.width / scale))
    out_h = max(1, round(hi.height / scale))
    return hi.resize((out_w, out_h), Image.Resampling.LANCZOS)


def build_cta_pill_sprite(url_text: str = "aipoch.com/open-science") -> tuple[np.ndarray, np.ndarray]:
    """Build 2x-supersampled official .cta.mono solid #111111 rounded capsule + soft shadow RGBA arrays."""
    text_mask = render_tracked_text_mask(url_text, FONT_MONO, 46, tracking_px=1.2)
    tw, th = text_mask.size
    pill_w = tw + 132
    pill_h = 104
    pad = 72  # room for soft elevation shadow
    cw, ch = pill_w + pad * 2, pill_h + pad * 2

    # Supersample 2x for ultra-clean capsule arc
    hi_pill = Image.new("L", (cw * 2, ch * 2), 0)
    hdraw = ImageDraw.Draw(hi_pill)
    x0, y0 = pad * 2, pad * 2
    x1, y1 = (pad + pill_w) * 2, (pad + pill_h) * 2
    hdraw.rounded_rectangle([x0, y0, x1, y1], radius=pill_h, fill=255)
    pill_mask = hi_pill.resize((cw, ch), Image.Resampling.LANCZOS)

    # Soft shadow offset +14px Y, radius 20px, alpha ~0.12
    sh_img = Image.new("L", (cw, ch), 0)
    sh_img.paste(pill_mask, (0, 14))
    sh_blur = np.asarray(sh_img.filter(ImageFilter.GaussianBlur(radius=20.0)), dtype=np.float32) / 255.0 * 0.13

    pill_cov = np.asarray(pill_mask, dtype=np.float32) / 255.0
    # Composite shadow + #111111 capsule + #FFFFFF centered monospace text into (rgb, alpha) arrays
    alpha = np.clip(sh_blur + pill_cov * (1.0 - sh_blur), 0.0, 1.0)
    rgb = np.zeros((ch, cw, 3), dtype=np.float32)
    for c_i, v in enumerate(INK_RGB):
        rgb[:, :, c_i] = v

    # Paste white URL text inside capsule center
    tx0 = pad + (pill_w - tw) // 2
    ty0 = pad + (pill_h - th) // 2 - 1
    t_cov = np.asarray(text_mask, dtype=np.float32) / 255.0
    for c_i in range(3):
        sub = rgb[ty0:ty0 + th, tx0:tx0 + tw, c_i]
        rgb[ty0:ty0 + th, tx0:tx0 + tw, c_i] = sub * (1.0 - t_cov) + 255.0 * t_cov

    return rgb, alpha


def composite_tinted_mask(frame: np.ndarray, mask_arr: np.ndarray, x0: int, y0: int, rgb: tuple[float, float, float], opacity: float) -> None:
    if opacity <= 0.002:
        return
    h, w, _ = frame.shape
    mh, mw = mask_arr.shape
    ix0 = max(0, x0)
    iy0 = max(0, y0)
    ix1 = min(w, x0 + mw)
    iy1 = min(h, y0 + mh)
    if ix1 <= ix0 or iy1 <= iy0:
        return
    a = (mask_arr[iy0 - y0:iy1 - y0, ix0 - x0:ix1 - x0] * opacity)[:, :, None]
    reg = frame[iy0:iy1, ix0:ix1]
    col = np.array(rgb, dtype=np.float32)[None, None, :]
    frame[iy0:iy1, ix0:ix1] = reg * (1.0 - a) + col * a


_CTX: dict = {}


def _init_worker(ctx_data: dict) -> None:
    global _CTX
    _CTX = ctx_data


def _render_single_frame(idx: int) -> str:
    ctx = _CTX
    w, h = spec.RES_X, spec.RES_Y
    tau = idx / float(OUTRO_FPS)  # 0.000 .. 4.958s — NO fade-to-black at the end!

    # 1. Official #F7F7F5 paper stage; during 0.00s -> 0.84s, smoothly lift as an archival veil over frame_1440
    paper = ctx["paper_plate"].copy()
    veil_p = seg(tau, 0.00, 0.84, ease_cubic_in_out)
    if veil_p < 0.999:
        z = 1.0 + 0.025 * veil_p
        cw = int(round(w / z))
        ch = int(round(h / z))
        x0 = (w - cw) // 2
        y0 = (h - ch) // 2
        sharp_crop = ctx["last_frame_img"].crop((x0, y0, x0 + cw, y0 + ch)).resize((w, h), Image.Resampling.BILINEAR)
        blur_crop = ctx["last_frame_blur"].crop((x0, y0, x0 + cw, y0 + ch)).resize((w, h), Image.Resampling.BILINEAR)
        b_mix = seg(tau, 0.00, 0.72, ease_out_cubic)
        classroom = np.asarray(sharp_crop, dtype=np.float32) * (1.0 - b_mix) + np.asarray(blur_crop, dtype=np.float32) * b_mix
        frame = classroom * (1.0 - veil_p) + paper * veil_p
    else:
        frame = paper

    lock_x, lock_y, lock_w, lock_h = ctx["lock_rect"]
    sym_cx, sym_cy = ctx["sym_center"]

    # 2. Official 3D Particle Convergence (`logoParticles` ported to 4K, 0.08s -> 1.92s)
    gather = seg(tau, 0.10, 1.68, ease_cubic_in_out)
    part_fade = seg(tau, 1.54, 1.92, ease_cubic_in_out)
    part_enter = seg(tau, 0.08, 0.42, ease_out_cubic)
    if part_enter > 0.01 and part_fade < 0.999:
        pc_size = ctx["particle_canvas_size"]
        pc = Image.new("RGBA", (pc_size, pc_size), (0, 0, 0, 0))
        p_draw = ImageDraw.Draw(pc)
        half_c = pc_size * 0.5
        ms = tau * 1000.0
        T = ease_cubic_in_out(gather)
        fade_mul = part_enter * (1.0 - part_fade)

        for q in ctx["particles"]:
            lt = clamp(T + q["delay"], 0.0, 1.0)
            settle = lt * lt * lt
            travel = math.sin(lt * math.pi)
            yaw = ms * 0.00038 + q["phase"] * 0.035
            pitch = math.sin(ms * 0.00024 + q["phase"]) * 0.16
            x1 = q["sx"] * math.cos(yaw) - q["sz"] * math.sin(yaw)
            z1 = q["sx"] * math.sin(yaw) + q["sz"] * math.cos(yaw)
            ry = q["sy"] * math.cos(pitch) - z1 * math.sin(pitch)
            rz = q["sy"] * math.sin(pitch) + z1 * math.cos(pitch)
            persp = 1.0 + rz / (pc_size * 1.55)
            depth = clamp((rz / (pc_size * 0.36) + 1.0) * 0.5, 0.0, 1.0)

            px = half_c + x1 * persp + (q["tx"] - x1 * persp) * lt + math.cos(q["phase"] + ms * 0.0012) * travel * (1.0 - settle) * 15.0
            py = half_c + ry * persp + (q["ty"] - ry * persp) * lt + math.sin(q["phase"] + ms * 0.0014) * travel * (1.0 - settle) * 10.5
            op = clamp((0.22 + depth * 0.58 + lt * 0.20) * q["alpha"] * fade_mul, 0.0, 1.0)
            if op < 0.015:
                continue
            r_px = q["r"] * (0.70 + depth * 0.72) * (0.85 + lt * 0.12)
            # Subtle warm-amber accent particles during flight settle smoothly into pure #111111 ink
            cr = int(round(q["c"][0] * (1.0 - settle) + 17.0 * settle))
            cg = int(round(q["c"][1] * (1.0 - settle) + 17.0 * settle))
            cb = int(round(q["c"][2] * (1.0 - settle) + 17.0 * settle))
            ca = int(round(op * 255.0))
            p_draw.ellipse([px - r_px, py - r_px, px + r_px, py + r_px], fill=(cr, cg, cb, ca))

        bx0 = int(round(sym_cx - half_c))
        by0 = int(round(sym_cy - half_c))
        bx1 = min(w, bx0 + pc_size)
        by1 = min(h, by0 + pc_size)
        cx0 = max(0, -bx0)
        cy0 = max(0, -by0)
        bx0 = max(0, bx0)
        by0 = max(0, by0)
        cw_p, ch_p = bx1 - bx0, by1 - by0

        sharp_arr = np.asarray(pc, dtype=np.float32)[cy0:cy0 + ch_p, cx0:cx0 + cw_p]
        s_a = sharp_arr[:, :, 3:4] / 255.0
        frame[by0:by1, bx0:bx1] = frame[by0:by1, bx0:bx1] * (1.0 - s_a) + sharp_arr[:, :, :3] * s_a

    # 3. Official Black Open-Science Lockup (`open-science-lockup-black.svg`, 1.52s -> 5.00s HOLD)
    lock_op = seg(tau, 1.52, 1.94, ease_cubic_in_out)
    if lock_op > 0.005:
        composite_tinted_mask(frame, ctx["os_lock_mask_arr"], lock_x, lock_y, INK_RGB, lock_op)

    # 4. Primary English Attribution Display: "Made with Open-Science" (1.82s -> 5.00s HOLD)
    made_p = seg(tau, 1.82, 2.48, ease_out_cubic)
    if made_p > 0.005:
        m_arr = ctx["made_mask_arr"]
        mh, mw = m_arr.shape
        mx0 = (w - mw) // 2
        my0 = ctx["made_y"] + int(round((1.0 - made_p) * 26.0))
        composite_tinted_mask(frame, m_arr, mx0, my0, INK_RGB, made_p)

    # 5. Official Motto Subline: amber square accent + "Science, Open to All" (2.08s -> 5.00s HOLD)
    motto_p = seg(tau, 2.08, 2.72, ease_out_cubic)
    if motto_p > 0.005:
        s_arr = ctx["motto_mask_arr"]
        sh, sw = s_arr.shape
        dot_sz = 14
        gap = 22
        tot_row_w = dot_sz + gap + sw
        rx0 = (w - tot_row_w) // 2
        ry0 = ctx["motto_y"] + int(round((1.0 - motto_p) * 18.0))
        # Official warm gold/amber square bullet (.label-dot / .sq in style.css)
        dy0 = ry0 + (sh - dot_sz) // 2 + 1
        reg_d = frame[dy0:dy0 + dot_sz, rx0:rx0 + dot_sz]
        frame[dy0:dy0 + dot_sz, rx0:rx0 + dot_sz] = reg_d * (1.0 - motto_p) + np.array([236.0, 178.0, 38.0], dtype=np.float32) * motto_p
        composite_tinted_mask(frame, s_arr, rx0 + dot_sz + gap, ry0, MUTED_RGB, motto_p)

    # 6. Official Solid-Ink Pill URL CTA: "aipoch.com/open-science" (2.36s -> 5.00s HOLD)
    cta_p = seg(tau, 2.36, 2.98, ease_out_back)
    cta_op = seg(tau, 2.36, 2.86, ease_out_cubic)
    if cta_op > 0.005:
        p_rgb, p_alpha = ctx["pill_rgb"], ctx["pill_alpha"]
        ph, pw = p_alpha.shape
        px0 = (w - pw) // 2
        py0 = ctx["pill_y"] + int(round((1.0 - clamp(cta_p, 0.0, 1.08)) * 20.0))
        a = (p_alpha * cta_op)[:, :, None]
        reg = frame[py0:py0 + ph, px0:px0 + pw]
        frame[py0:py0 + ph, px0:px0 + pw] = reg * (1.0 - a) + p_rgb * a

    # 7. Official AIPOCH Primary Logo (`aipoch-logo-primary.svg`, 2.66s -> 5.00s HOLD)
    aip_p = seg(tau, 2.66, 3.30, ease_out_cubic)
    if aip_p > 0.005:
        a_arr = ctx["aipoch_mask_arr"]
        ah, aw = a_arr.shape
        ax0 = (w - aw) // 2
        ay0 = ctx["aipoch_y"] + int(round((1.0 - aip_p) * 16.0))
        composite_tinted_mask(frame, a_arr, ax0, ay0, INK_RGB, aip_p)

    out_u8 = np.clip(frame, 0.0, 255.0).astype(np.uint8)
    out_path = ctx["frames_dir"] / f"frame_{idx + 1:04d}.jpg"
    Image.fromarray(out_u8, mode="RGB").save(out_path, quality=96, subsampling=0)
    return out_path.name


def render_outro_frames(outro_dir: Path, main_frames_dir: Path, logo_dots: list[dict], os_lock_2x: Image.Image, aipoch_2x: Image.Image) -> Path:
    """Render all 120 4K official light-paper brand end-card frames, holding cleanly through frame_0120."""
    frames_dir = outro_dir / "frames"
    frames_dir.mkdir(parents=True, exist_ok=True)

    last_frame_path = main_frames_dir / f"frame_{spec.TOTAL_FRAMES:04d}.jpg"
    if not last_frame_path.exists():
        raise FileNotFoundError(f"Expected main film final frame at {last_frame_path}")

    last_frame_img = Image.open(last_frame_path).convert("RGB")
    half = last_frame_img.resize((spec.RES_X // 2, spec.RES_Y // 2), Image.Resampling.BILINEAR)
    last_frame_blur = half.filter(ImageFilter.GaussianBlur(radius=16.0)).resize((spec.RES_X, spec.RES_Y), Image.Resampling.BILINEAR)

    # Vertical stack layout centered harmoniously on 3840 x 2160
    lock_h = 232
    lock_w = round(lock_h * 1003.0 / 149.0)  # 1562 px
    lock_x = (spec.RES_X - lock_w) // 2       # 1139
    lock_y = 540
    sym_cx = lock_x + (75.5 / 149.0) * lock_h
    sym_cy = lock_y + (74.5 / 149.0) * lock_h

    os_lock_mask_arr = np.asarray(os_lock_2x.resize((lock_w, lock_h), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0

    made_mask = render_tracked_text_mask("Made with Open-Science", FONT_SERIF, 108, tracking_px=-1.2)
    made_mask_arr = np.asarray(made_mask, dtype=np.float32) / 255.0
    made_y = 875

    motto_mask = render_tracked_text_mask("Science, Open to All", FONT_SANS, 46, tracking_px=1.2, font_index=0)
    motto_mask_arr = np.asarray(motto_mask, dtype=np.float32) / 255.0
    motto_y = 1040

    pill_rgb, pill_alpha = build_cta_pill_sprite("aipoch.com/open-science")
    pill_y = 1132  # includes 72px shadow pad -> visual capsule top sits at 1204..1308

    aipoch_h = 84
    aipoch_w = round(aipoch_h * 1239.0 / 300.0)  # 347 px
    aipoch_mask_arr = np.asarray(aipoch_2x.resize((aipoch_w, aipoch_h), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
    aipoch_y = 1445

    # Build 84 x 18 = 1,512 3D spherical particles converging directly onto exact LOGO_DOTS
    pc_size = 1280
    logo_size = float(lock_h)
    rng = np.random.default_rng(20261028)
    particles = []
    for i in range(len(logo_dots) * 18):
        dot = logo_dots[i % len(logo_dots)]
        ang = i * 2.399963 + float(rng.uniform(-0.18, 0.18))
        rad = math.sqrt(float(rng.random())) * float(dot["radius"])
        tx = (float(dot["x"]) + math.cos(ang) * rad) * logo_size
        ty = (float(dot["y"]) + math.sin(ang) * rad) * logo_size
        sph = pc_size * float(rng.uniform(0.20, 0.32))
        lon = i * 2.399963 + float(rng.uniform(-0.18, 0.18))
        lat = math.asin(float(rng.uniform(-0.92, 0.92)))
        vol = (float(rng.uniform(0.56, 1.0)) ** 0.38) * sph
        # 84% pure #111111 ink + 16% official warm amber accent during orbital flight
        c_init = AMBER_RGB if (i % 6 == 0) else INK_RGB
        particles.append({
            "tx": tx,
            "ty": ty,
            "sx": math.cos(lat) * math.cos(lon) * vol,
            "sy": math.sin(lat) * vol * 0.92,
            "sz": math.cos(lat) * math.sin(lon) * vol,
            "r": float(rng.uniform(1.7, 3.4)),
            "phase": float(rng.uniform(0.0, 6.28318)),
            "delay": float(rng.uniform(-0.038, 0.052)),
            "alpha": float(rng.uniform(0.55, 1.0)),
            "c": c_init,
        })

    ctx_data = {
        "frames_dir": frames_dir,
        "paper_plate": build_official_paper_plate(),
        "last_frame_img": last_frame_img,
        "last_frame_blur": last_frame_blur,
        "lock_rect": (lock_x, lock_y, lock_w, lock_h),
        "sym_center": (sym_cx, sym_cy),
        "os_lock_mask_arr": os_lock_mask_arr,
        "made_mask_arr": made_mask_arr,
        "made_y": made_y,
        "motto_mask_arr": motto_mask_arr,
        "motto_y": motto_y,
        "pill_rgb": pill_rgb,
        "pill_alpha": pill_alpha,
        "pill_y": pill_y,
        "aipoch_mask_arr": aipoch_mask_arr,
        "aipoch_y": aipoch_y,
        "particle_canvas_size": pc_size,
        "particles": particles,
    }

    workers = min(8, os.cpu_count() or 4)
    print(f"[outro] Rendering {OUTRO_FRAMES} 4K official light-paper brand frames with {workers} workers -> {frames_dir}")
    with concurrent.futures.ProcessPoolExecutor(max_workers=workers, initializer=_init_worker, initargs=(ctx_data,)) as ex:
        done_names = list(ex.map(_render_single_frame, range(OUTRO_FRAMES), chunksize=4))

    if len(done_names) != OUTRO_FRAMES:
        raise RuntimeError(f"Expected {OUTRO_FRAMES} frames, got {len(done_names)}")
    # Verify final frame is bright paper (#F7F7F5), NOT black!
    final_arr = np.asarray(Image.open(frames_dir / f"frame_{OUTRO_FRAMES:04d}.jpg"))
    mean_luma = float(final_arr.mean())
    if mean_luma < 200.0:
        raise RuntimeError(f"Final frame frame_{OUTRO_FRAMES:04d}.jpg unexpectedly dark (mean={mean_luma:.1f})")
    print(f"[outro] Rendered {len(done_names)} 4K frames cleanly (final frame mean luma={mean_luma:.1f}, parked on brand card).")
    return frames_dir


def load_first_zeros(csv_path: Path, count: int = 8) -> list[float]:
    gammas: list[float] = []
    with csv_path.open("r", encoding="utf-8", newline="") as fh:
        for row in csv.DictReader(fh):
            val = float(row.get("height") or row.get("gamma") or row.get("t") or next(iter(row.values())))
            gammas.append(val)
            if len(gammas) >= count:
                break
    return gammas


def stereo_reverb_tail(stereo: np.ndarray, sr: int = 48000, rt60: float = 2.4, wet: float = 0.34) -> np.ndarray:
    ir_len = int(rt60 * sr)
    t = np.arange(ir_len, dtype=np.float32) / sr
    rng = np.random.default_rng(185965)
    decay = np.exp(-6.9078 * t / rt60) * (1.0 - np.exp(-t / 0.018))
    ir_l = rng.normal(0.0, 1.0, size=ir_len).astype(np.float32) * decay
    ir_r = rng.normal(0.0, 1.0, size=ir_len).astype(np.float32) * decay
    for delay_ms, gl, gr in [(17.0, 0.34, 0.22), (29.0, 0.20, 0.35), (43.0, 0.24, 0.18), (61.0, 0.16, 0.24)]:
        idx = int(delay_ms * 0.001 * sr)
        if idx < ir_len:
            ir_l[idx] += gl
            ir_r[idx] += gr
    ir_freqs = np.fft.rfftfreq(ir_len, d=1.0 / sr)
    lp = 1.0 / np.sqrt(1.0 + (ir_freqs / 3600.0) ** 2)
    ir_l = np.fft.irfft(np.fft.rfft(ir_l) * lp, n=ir_len).astype(np.float32)
    ir_r = np.fft.irfft(np.fft.rfft(ir_r) * lp, n=ir_len).astype(np.float32)
    ir_l /= max(float(np.linalg.norm(ir_l)), 1e-6)
    ir_r /= max(float(np.linalg.norm(ir_r)), 1e-6)

    n_in = stereo.shape[0]
    n_fft = 1 << (n_in + ir_len - 1).bit_length()
    wet_l = np.fft.irfft(np.fft.rfft(stereo[:, 0], n=n_fft) * np.fft.rfft(ir_l, n=n_fft), n=n_fft)[:n_in]
    wet_r = np.fft.irfft(np.fft.rfft(stereo[:, 1], n=n_fft) * np.fft.rfft(ir_r, n=n_fft), n=n_fft)[:n_in]
    out = np.empty_like(stereo)
    out[:, 0] = stereo[:, 0] * (1.0 - wet) + wet_l.astype(np.float32) * wet
    out[:, 1] = stereo[:, 1] * (1.0 - wet) + wet_r.astype(np.float32) * wet
    return out


def build_65s_audio_master(outro_dir: Path, main_audio_path: Path) -> Path:
    """Seamlessly extend the 60.000s master to 65.000s with clearly audible harmonic swell + 61.60s Logo Sting."""
    if not main_audio_path.exists():
        raise FileNotFoundError(f"Main audio master not found: {main_audio_path}")

    with wave.open(str(main_audio_path), "rb") as wf:
        sr = wf.getframerate()
        ch = wf.getnchannels()
        n60 = wf.getnframes()
        raw60 = np.frombuffer(wf.readframes(n60), dtype=np.int16).astype(np.float32) / 32768.0
    if sr != 48000 or ch != 2 or n60 != 60 * sr:
        raise RuntimeError(f"Unexpected main audio shape: sr={sr}, ch={ch}, frames={n60}")
    main60 = raw60.reshape(n60, 2)

    gammas = load_first_zeros(spec.DATA_LEGACY_DIR / "results" / "zeros.csv", count=8)
    freqs = [8.0 * g for g in gammas]

    t0_tail = 58.00
    total_s = 65.00
    n_tail = int(round((total_s - t0_tail) * sr))
    t_abs = t0_tail + np.arange(n_tail, dtype=np.float32) / sr

    def smooth_gate(t_arr: np.ndarray, ton: float, toff: float, rise: float, fall: float) -> np.ndarray:
        return ((0.5 + 0.5 * np.tanh((t_arr - ton) / rise)) * (0.5 - 0.5 * np.tanh((t_arr - toff) / fall))).astype(np.float32)

    tail_l = np.zeros(n_tail, dtype=np.float32)
    tail_r = np.zeros(n_tail, dtype=np.float32)

    # 1. Rich bowed cello + upper viola harmonic chord swelling into the brand reveal
    pad_specs = [
        (freqs[0] * 0.5, 0.090, 0.00),
        (freqs[0], 0.115, -0.18),
        (freqs[1], 0.088, 0.22),
        (freqs[2], 0.075, -0.26),
        (freqs[0] * 2.0, 0.082, 0.20),
        (freqs[1] * 2.0, 0.062, -0.24),
    ]
    pad_env = smooth_gate(t_abs, 58.8, 63.7, 1.0, 0.95)
    for idx_p, (f0, amp, pan) in enumerate(pad_specs):
        det = 0.24 + 0.05 * idx_p
        ph_l = 2.0 * math.pi * (f0 - det * 0.5) * t_abs + 0.14 * np.sin(2.0 * math.pi * 0.19 * t_abs)
        ph_r = 2.0 * math.pi * (f0 + det * 0.5) * t_abs + 0.14 * np.cos(2.0 * math.pi * 0.17 * t_abs)
        wl = (0.74 * np.sin(ph_l) + 0.19 * np.sin(2.0 * ph_l) + 0.07 * np.sin(3.0 * ph_l)) * pad_env * amp
        wr = (0.74 * np.sin(ph_r) + 0.19 * np.sin(2.0 * ph_r) + 0.07 * np.sin(3.0 * ph_r)) * pad_env * amp
        tail_l += (wl * math.sqrt(0.5 * (1.0 - pan))).astype(np.float32)
        tail_r += (wr * math.sqrt(0.5 * (1.0 + pan))).astype(np.float32)

    # 2. Felt-piano & crystalline Logo Sting arpeggio resolving at 61.60s (emblem lock-in) & 62.45s
    sting_events = [
        (59.40, freqs[0] * 2.0, 0.085, -0.25),
        (60.25, freqs[1] * 2.0, 0.090, 0.20),
        (60.95, freqs[2] * 2.0, 0.095, -0.18),
        # Emblem lock-in crystalline chord at 61.60s
        (61.60, freqs[0] * 2.0, 0.125, -0.18),
        (61.62, freqs[1] * 2.0, 0.105, 0.22),
        (61.65, freqs[2] * 2.0, 0.088, -0.30),
        (61.68, freqs[0] * 4.0, 0.074, 0.28),
        # Warm resolving bell on "Made with Open-Science" & pill settle
        (62.45, freqs[3] * 2.0, 0.078, 0.12),
        (63.15, freqs[0] * 3.0, 0.072, 0.00),
    ]
    for tb, fb, amp, pan in sting_events:
        i0 = int(round((tb - t0_tail) * sr))
        blen = min(int(3.1 * sr), n_tail - i0)
        if blen <= 0:
            continue
        bt = np.arange(blen, dtype=np.float32) / sr
        benv = (1.0 - np.exp(-bt / 0.009)) * np.exp(-bt / 1.35)
        bwave = (
            0.72 * np.sin(2.0 * math.pi * fb * bt)
            + 0.22 * np.sin(2.0 * math.pi * fb * 2.0015 * bt) * np.exp(-bt / 0.55)
            + 0.06 * np.sin(2.0 * math.pi * fb * 3.003 * bt) * np.exp(-bt / 0.28)
        ) * benv * amp
        tail_l[i0:i0 + blen] += bwave * math.sqrt(0.5 * (1.0 - pan))
        tail_r[i0:i0 + blen] += bwave * math.sqrt(0.5 * (1.0 + pan))

    tail_stereo = stereo_reverb_tail(np.column_stack([tail_l, tail_r]), sr=sr, rt60=2.3, wet=0.35)
    # Calibrate outro musical energy to clearly audible ~0.165 RMS (-15.6 dBFS) before smooth fade
    raw_tail_rms = float(np.sqrt(np.mean(tail_stereo * tail_stereo) + 1e-9))
    if raw_tail_rms > 0:
        tail_stereo *= (0.165 / raw_tail_rms)

    in_ramp = np.clip((t_abs - 58.35) / 1.35, 0.0, 1.0)[:, None]
    out_ramp = np.clip((64.96 - t_abs) / 0.65, 0.0, 1.0)[:, None] ** 1.35
    tail_stereo *= in_ramp * out_ramp

    n65 = int(round(65.0 * sr))
    out65 = np.zeros((n65, 2), dtype=np.float32)
    out65[:n60] = main60
    i_tail0 = int(round(t0_tail * sr))
    out65[i_tail0:i_tail0 + n_tail] += tail_stereo

    fade_end = int(0.08 * sr)
    out65[-fade_end:] *= np.linspace(1.0, 0.0, fade_end, dtype=np.float32)[:, None]
    tail_peak = float(np.max(np.abs(out65[i_tail0:])))
    if tail_peak > 0.84:
        out65[i_tail0:] *= (0.82 / tail_peak)

    out_wav = outro_dir / "audio_master_65s.wav"
    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes((np.clip(out65, -1.0, 1.0) * 32767.0).astype(np.int16).tobytes())

    eb = subprocess.run(
        [FFMPEG_BIN, "-hide_banner", "-nostats", "-i", str(out_wav), "-af", "ebur128=peak=true", "-f", "null", "-"],
        capture_output=True, text=True, check=True,
    )
    lufs = [ln.strip() for ln in eb.stderr.splitlines() if ln.strip().startswith(("I:", "Peak:"))]
    print(f"[outro] Wrote 65.000s stereo master -> {out_wav} | sha256={sha256_bytes(out_wav.read_bytes())[:16]}... | {lufs}")
    return out_wav


def main() -> int:
    parser = argparse.ArgumentParser(description="Render 5s official light-paper Open-Science brand end-card and 65s audio master.")
    parser.add_argument("--outro-dir", type=Path, default=spec.WORK_DIR / "outro")
    parser.add_argument("--frames-dir", type=Path, default=spec.FRAMES_DIR)
    parser.add_argument("--main-audio", type=Path, default=spec.AUDIO_DIR / "audio_master.wav")
    args = parser.parse_args()

    outro_dir = args.outro_dir.resolve()
    outro_dir.mkdir(parents=True, exist_ok=True)

    logo_dots, os_lock_2x, aipoch_2x = extract_and_rasterize_brand_assets(outro_dir)
    render_outro_frames(outro_dir, args.frames_dir.resolve(), logo_dots, os_lock_2x, aipoch_2x)
    build_65s_audio_master(outro_dir, args.main_audio.resolve())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
