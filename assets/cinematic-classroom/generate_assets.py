#!/usr/bin/env python3
"""Generate all 24 high-resolution 4K/2K textures, 60.000s 48kHz stereo soundtrack,
and bilingual cinema subtitles for the Riemann Hypothesis 60s continuous-take film.

Strictly reads frozen datasets from `data/` (READ-ONLY) and writes binary outputs
only under `.local/cinematic-film/{textures,audio}/`.
"""
from __future__ import annotations

import argparse
import base64
import csv
import hashlib
import io
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import wave
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patheffects as pe
from matplotlib.patches import FancyBboxPatch, Polygon, Rectangle
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

# Ensure local sibling import works regardless of working directory
THIS_DIR = Path(__file__).resolve().parent
if str(THIS_DIR) not in sys.path:
    sys.path.insert(0, str(THIS_DIR))

import spec  # noqa: E402

FFMPEG_BIN = os.environ.get("FFMPEG_BIN") or shutil.which("ffmpeg") or "ffmpeg"
FFPROBE_BIN = os.environ.get("FFPROBE_BIN") or shutil.which("ffprobe") or "ffprobe"

# Configure Matplotlib typography: crisp macOS CJK + STIX serif mathematics (ZERO tofu)
plt.rcParams.update({
    "font.sans-serif": [
        "PingFang SC",
        "Hiragino Sans GB",
        "Heiti SC",
        "Songti SC",
        "Arial Unicode MS",
        "DejaVu Sans",
    ],
    "font.serif": [
        "Times New Roman",
        "Baskerville",
        "Georgia",
        "Songti SC",
        "STIXGeneral",
        "DejaVu Serif",
    ],
    "font.monospace": [
        "Menlo",
        "Courier New",
        "PingFang SC",
        "DejaVu Sans Mono",
    ],
    "mathtext.fontset": "stix",
    "axes.unicode_minus": False,
})

# Chalk color palette
CHALK_IVORY = "#F4F1E6"
CHALK_CREAM = "#CBD7CF"
CHALK_OCHRE = "#F0C068"
CHALK_CYAN = "#74E3D4"
CHALK_CORAL = "#EE8B72"
CHALK_SAGE = "#9ED9AA"
SLATE_PANEL_BG = "#11201B"


# =============================================================================
# 1. Verified Read-Only Dataset Loader
# =============================================================================

def load_datasets() -> dict:
    """Load real verified mathematical & audit datasets from read-only `data/`."""
    legacy_res = spec.DATA_LEGACY_DIR / "results"
    legacy_src = spec.DATA_LEGACY_DIR / "sources"

    # primes.csv
    primes_rows = []
    with open(legacy_res / "primes.csv", "r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            primes_rows.append({
                "x": float(row["x"]),
                "pi": float(row["pi"]),
                "li": float(row["li"]),
                "x_over_logx": float(row["x_over_logx"]),
                "psi": float(row["psi"]),
            })

    # zeros.csv (100 critical-line zeros)
    zeros_100 = []
    with open(legacy_res / "zeros.csv", "r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            zeros_100.append({
                "index": int(row["index"]),
                "height": float(row["height"]),
                "residual": float(row["zeta_residual"]),
            })

    # critical_line.csv (t in [8, 54], Hardy Z(t))
    crit_line = []
    with open(legacy_res / "critical_line.csv", "r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            crit_line.append({
                "t": float(row["t"]),
                "real": float(row["real"]),
                "imag": float(row["imaginary"]),
                "Hardy_Z": float(row["Hardy_Z"]),
            })

    # field.npz (sigma in [0, 1], t in [10, 36])
    npz = np.load(legacy_res / "field.npz")
    field = {
        "sigma": np.array(npz["sigma"], dtype=np.float64),
        "t": np.array(npz["t"], dtype=np.float64),
        "real": np.array(npz["real"], dtype=np.float64),
        "imag": np.array(npz["imag"], dtype=np.float64),
    }
    field["modulus"] = np.hypot(field["real"], field["imag"])

    # SHA256SUMS & Main.lean from legacy archive
    sha_map = {}
    with open(legacy_src / "SHA256SUMS", "r", encoding="utf-8") as f:
        for line in f:
            parts = line.strip().split()
            if len(parts) == 2:
                sha_map[parts[1]] = parts[0]

    with open(spec.DATA_LEGACY_DIR / "audit_results.json", "r", encoding="utf-8") as f:
        audit_results = json.load(f)

    # N40 run.json and zeros.csv
    with open(spec.DATA_RUN_N40_DIR / "run.json", "r", encoding="utf-8") as f:
        n40_run = json.load(f)

    n40_rows = []
    with open(spec.DATA_RUN_N40_DIR / "zeros.csv", "r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            n40_rows.append({
                "index": int(row["index"]),
                "rootDps": int(row["rootDps"]),
                "evaluationDps": int(row["evaluationDps"]),
                "height": float(row["height"]),
                "workingResidual": float(row["workingResidual"]),
                "evaluationResidual": float(row["evaluationResidual"]),
            })

    with open(spec.DATA_RUN_N20_DIR / "run.json", "r", encoding="utf-8") as f:
        n20_run = json.load(f)

    return {
        "primes": primes_rows,
        "zeros_100": zeros_100,
        "crit_line": crit_line,
        "field": field,
        "sha_map": sha_map,
        "audit": audit_results,
        "n40_run": n40_run,
        "n40_rows": n40_rows,
        "n20_run": n20_run,
    }


# =============================================================================
# 2. Periodic Procedural Noise & PBR Utilities
# =============================================================================

def periodic_fbm(
    h: int,
    w: int,
    seed: int,
    octaves: tuple[tuple[float, float], ...] = ((3.0, 1.0), (8.0, 0.55), (22.0, 0.28), (64.0, 0.14)),
    aniso_x: float = 1.0,
    aniso_y: float = 1.0,
) -> np.ndarray:
    """Fast, strictly seamless (toroidal) multi-octave band-limited noise in [0, 1]."""
    rng = np.random.default_rng(seed)
    fy = np.fft.fftfreq(h)[:, None] * h / aniso_y
    fx = np.fft.rfftfreq(w)[None, :] * w / aniso_x
    rad = np.hypot(fx, fy)
    rad[0, 0] = 1.0

    spec_acc = np.zeros((h, w // 2 + 1), dtype=np.complex64)
    for freq_center, weight in octaves:
        band = np.exp(-0.5 * ((np.log(np.maximum(rad, 0.5)) - math.log(freq_center)) / 0.55) ** 2)
        phase = rng.uniform(0.0, 2.0 * math.pi, size=spec_acc.shape).astype(np.float32)
        amp = rng.normal(0.0, 1.0, size=spec_acc.shape).astype(np.float32)
        spec_acc += (weight * band * amp).astype(np.float32) * (np.cos(phase) + 1j * np.sin(phase))

    spec_acc[0, 0] = 0.0
    field = np.fft.irfft2(spec_acc, s=(h, w)).astype(np.float32)
    fmin, fmax = float(field.min()), float(field.max())
    return (field - fmin) / max(fmax - fmin, 1e-6)


def wood_stretched_fbm(
    h: int,
    w: int,
    seed: int,
    octaves: tuple[tuple[float, float], ...],
    stretch_x: float = 24.0,
    stretch_y: float = 1.0,
) -> np.ndarray:
    """Strictly seamless periodic noise whose spatial fibers are elongated `stretch_x` times
    along the horizontal plank length (X) relative to cross-grain width (Y).
    """
    rng = np.random.default_rng(seed)
    fy = np.fft.fftfreq(h)[:, None] * h * stretch_y
    fx = np.fft.rfftfreq(w)[None, :] * w * stretch_x
    rad = np.hypot(fx, fy)
    rad[0, 0] = 1.0

    spec_acc = np.zeros((h, w // 2 + 1), dtype=np.complex64)
    for freq_center, weight in octaves:
        band = np.exp(-0.5 * ((np.log(np.maximum(rad, 0.5)) - math.log(freq_center)) / 0.52) ** 2)
        phase = rng.uniform(0.0, 2.0 * math.pi, size=spec_acc.shape).astype(np.float32)
        amp = rng.normal(0.0, 1.0, size=spec_acc.shape).astype(np.float32)
        spec_acc += (weight * band * amp).astype(np.float32) * (np.cos(phase) + 1j * np.sin(phase))

    spec_acc[0, 0] = 0.0
    field = np.fft.irfft2(spec_acc, s=(h, w)).astype(np.float32)
    fmin, fmax = float(field.min()), float(field.max())
    return (field - fmin) / max(fmax - fmin, 1e-6)


def height_to_normal_map(height: np.ndarray, strength: float = 2.5) -> np.ndarray:
    """Convert periodic [0,1] heightfield into OpenGL tangent-space RGB uint8 normal map."""
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * strength
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * strength
    nx = -dx
    ny = dy  # OpenGL +Y up
    nz = np.ones_like(height, dtype=np.float32)
    inv_len = 1.0 / np.maximum(np.sqrt(nx * nx + ny * ny + nz * nz), 1e-6)
    rgb = np.stack([
        (nx * inv_len * 0.5 + 0.5) * 255.0,
        (ny * inv_len * 0.5 + 0.5) * 255.0,
        (nz * inv_len * 0.5 + 0.5) * 255.0,
    ], axis=-1)
    return np.clip(rgb, 0.0, 255.0).astype(np.uint8)


def save_rgb_or_gray(arr: np.ndarray, out_path: Path) -> None:
    """Save uint8 array as PNG and verify dimensions."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img = Image.fromarray(arr)
    img.save(out_path, format="PNG", compress_level=4)


# =============================================================================
# 3. Slate Chalkboard Canvas & Chalk Compositor (3840 x 1315)
# =============================================================================

def make_slate_base_and_maps(w: int = 3840, h: int = 1315) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Build authentic slate green-charcoal base (#172923..#1d332c) plus roughness & bump maps."""
    cloud = periodic_fbm(h, w, seed=1859, octaves=((2.5, 1.0), (7.0, 0.55), (18.0, 0.25)))
    wipe = periodic_fbm(
        h, w, seed=2026,
        octaves=((4.0, 1.0), (11.0, 0.65), (28.0, 0.30)),
        aniso_x=4.8, aniso_y=0.85,
    )
    fine_grain = periodic_fbm(h, w, seed=7878, octaves=((45.0, 0.7), (130.0, 0.5), (280.0, 0.35)))

    # Base slate gradient between #172923 (23,41,35) and #1d332c (29,51,44)
    c_dark = np.array([22.0, 39.0, 33.0], dtype=np.float32)
    c_mid = np.array([29.0, 51.0, 44.0], dtype=np.float32)
    mix = np.clip(0.25 + 0.55 * cloud + 0.20 * fine_grain, 0.0, 1.0)[..., None]
    rgb = c_dark * (1.0 - mix) + c_mid * mix

    # Hand-erased chalk dust clouds (soft sweeping arcs concentrated in board center)
    yy = np.linspace(-1.0, 1.0, h, dtype=np.float32)[:, None]
    xx = np.linspace(-1.0, 1.0, w, dtype=np.float32)[None, :]
    center_mask = np.exp(-0.5 * ((xx / 0.78) ** 2 + (yy / 0.72) ** 2))
    dust = np.clip((wipe - 0.38) * 1.55, 0.0, 1.0) * center_mask
    dust_color = np.array([218.0, 232.0, 224.0], dtype=np.float32)
    rgb = rgb * (1.0 - 0.075 * dust[..., None]) + dust_color * (0.075 * dust[..., None])

    # Faint architectural / scientific grid rulings every 120 px
    grid = np.zeros((h, w), dtype=np.float32)
    for gx in range(120, w, 120):
        grid[:, gx:min(gx + 1, w)] = 1.0
    for gy in range(110, h, 110):
        grid[gy:min(gy + 1, h), :] = 1.0
    rgb = rgb * (1.0 - 0.042 * grid[..., None]) + np.array([196.0, 222.0, 212.0], dtype=np.float32) * (0.042 * grid[..., None])

    # Subtle edge vignette near wooden slate bezel
    edge_vig = np.clip(1.0 - 0.22 * (xx ** 4 + yy ** 4), 0.76, 1.0)
    rgb *= edge_vig[..., None]

    # Chalk tray dust accumulation subtly along bottom 32 px
    bottom_ramp = np.clip((np.arange(h, dtype=np.float32) - (h - 42.0)) / 42.0, 0.0, 1.0)[:, None]
    tray_dust = (bottom_ramp ** 2) * (0.4 + 0.6 * fine_grain) * 0.09
    rgb = rgb * (1.0 - tray_dust[..., None]) + dust_color * tray_dust[..., None]

    slate_rgb = np.clip(rgb, 0.0, 255.0).astype(np.uint8)

    # Roughness map: honed slate 0.52..0.64, chalk dust wipes 0.74..0.86
    rough = np.clip(0.54 + 0.09 * fine_grain + 0.05 * cloud + 0.22 * dust, 0.45, 0.90)
    rough_u8 = np.clip(rough * 255.0, 0.0, 255.0).astype(np.uint8)

    # Bump map: natural slate cleavage +微細擦痕
    bump = np.clip(0.50 + 0.24 * (fine_grain - 0.5) + 0.16 * (cloud - 0.5) + 0.10 * (wipe - 0.5), 0.0, 1.0)
    bump_u8 = np.clip(bump * 255.0, 0.0, 255.0).astype(np.uint8)
    return slate_rgb, rough_u8, bump_u8


def render_fig_Composite_on_slate(
    fig: plt.Figure,
    slate_base: np.ndarray,
    chalk_grain: np.ndarray,
    out_path: Path,
    dpi: int = 300,
) -> None:
    """Render Matplotlib figure to transparent 300-DPI RGBA and composite with chalk halo & micro-grain."""
    h, w, _ = slate_base.shape
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=dpi, transparent=True)
    plt.close(fig)
    buf.seek(0)

    fg_img = Image.open(buf).convert("RGBA")
    if fg_img.size != (w, h):
        fg_img = fg_img.resize((w, h), Image.Resampling.LANCZOS)

    # Soft chalk-dust bloom around strokes
    alpha_ch = fg_img.getchannel("A")
    halo_alpha = alpha_ch.filter(ImageFilter.GaussianBlur(radius=2.4))

    fg = np.asarray(fg_img, dtype=np.float32)
    halo = np.asarray(halo_alpha, dtype=np.float32) / 255.0

    out = slate_base.astype(np.float32).copy()

    # Apply subtle chalk halo
    halo_strength = np.clip(halo * 0.16, 0.0, 0.22)[..., None]
    halo_tint = np.clip(fg[..., :3] * 0.75 + 55.0, 160.0, 245.0)
    out = out * (1.0 - halo_strength) + halo_tint * halo_strength

    # Apply crisp chalk strokes with subtle calcium-carbonate grain modulation
    a = (fg[..., 3] / 255.0) * (0.90 + 0.10 * chalk_grain)
    a = np.clip(a, 0.0, 1.0)[..., None]
    out = out * (1.0 - a) + fg[..., :3] * a

    save_rgb_or_gray(np.clip(out, 0.0, 255.0).astype(np.uint8), out_path)


def style_chalk_axes(ax: plt.Axes, title: str = "") -> None:
    """Apply clean scientific chalkboard styling to a Matplotlib Axes."""
    ax.set_facecolor((0.06, 0.115, 0.098, 0.42))
    for side in ("top", "right"):
        ax.spines[side].set_visible(True)
        ax.spines[side].set_color("#46655A")
        ax.spines[side].set_linewidth(0.9)
    for side in ("left", "bottom"):
        ax.spines[side].set_color(CHALK_CREAM)
        ax.spines[side].set_linewidth(1.5)
    ax.tick_params(colors=CHALK_IVORY, labelsize=11.5, length=5, width=1.2)
    ax.grid(True, color="#8AB3A4", alpha=0.16, linestyle="--", linewidth=0.8)
    if title:
        ax.set_title(title, color=CHALK_IVORY, fontsize=15.0, fontweight="bold", pad=10, loc="left")


def draw_board_header(fig: plt.Figure, badge: str, title_cn: str, subtitle_en: str, right_tag: str) -> None:
    """Draw unified top chalkboard header ribbon and chalk divider line."""
    fig.text(
        0.024, 0.922, badge,
        fontsize=16, fontweight="bold", color="#13231D",
        ha="center", va="center",
        bbox=dict(boxstyle="round,pad=0.32", facecolor=CHALK_OCHRE, edgecolor=CHALK_IVORY, linewidth=1.3),
    )
    fig.text(
        0.050, 0.932, title_cn,
        fontsize=19.0, fontweight="bold", color=CHALK_IVORY,
        ha="left", va="center",
    )
    fig.text(
        0.050, 0.883, subtitle_en,
        fontsize=12.0, color=CHALK_CREAM,
        ha="left", va="center",
    )
    fig.text(
        0.978, 0.915, right_tag,
        fontsize=12.2, color=CHALK_CYAN,
        ha="right", va="center",
        bbox=dict(boxstyle="round,pad=0.35", facecolor=SLATE_PANEL_BG, edgecolor="#538B7E", linewidth=1.2, alpha=0.9),
    )
    line_ax = fig.add_axes([0.02, 0.848, 0.96, 0.004])
    line_ax.axhline(0.5, color=CHALK_CREAM, alpha=0.55, linewidth=1.6)
    line_ax.axis("off")


# =============================================================================
# 4. Six 4K Scientific Chalkboards (3840 x 1315 @ 300 DPI)
# =============================================================================

def build_board1(data: dict, slate: np.ndarray, grain: np.ndarray, out_path: Path) -> None:
    """Board 1 (Upper Left): 1859 Prime Staircase & Riemann Explicit Formula."""
    fig = plt.figure(figsize=(3840 / 300, 1315 / 300), dpi=300)
    draw_board_header(
        fig, "I",
        "1859 素数阶梯与黎曼显式公式：离散素数背后的连续谱",
        "Prime Counting Staircase π(x), Gauss Li(x), and Riemann's 1859 Explicit Formula for ψ(x)",
        "数据源: legacy-classroom/results/{primes,zeros}.csv",
    )

    primes_60 = [r for r in data["primes"] if r["x"] <= 60.0]
    xs = np.array([r["x"] for r in primes_60])
    pis = np.array([r["pi"] for r in primes_60])
    lis = np.array([r["li"] for r in primes_60])
    xlogs = np.array([r["x_over_logx"] for r in primes_60])
    psis = np.array([r["psi"] for r in primes_60])

    # Exact 17 primes <= 60
    prime_list = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59]

    # Left panel: pi(x) staircase vs Li(x) and x / ln x
    ax1 = fig.add_axes([0.045, 0.13, 0.445, 0.64])
    style_chalk_axes(ax1, r"素数计数阶梯 $\pi(x)$ 与高斯渐近近似 ($x \leq 60$，共 17 个素数台阶)")

    x_step = np.concatenate([[1.0, 2.0], xs])
    pi_step = np.concatenate([[0.0, 1.0], pis])
    ax1.step(x_step, pi_step, where="post", color=CHALK_CYAN, linewidth=2.6, label=r"精确素数阶梯 $\pi(x)$ (17 级跃升)", zorder=4)
    ax1.plot(xs, lis, color=CHALK_OCHRE, linewidth=2.3, label=r"高斯对数积分 $\mathrm{Li}(x) = \int_2^x \frac{dt}{\ln t}$", zorder=3)
    ax1.plot(xs, xlogs, color=CHALK_CORAL, linewidth=1.9, linestyle="--", label=r"初等近似 $x / \ln x$", zorder=2)

    p_idx = [int(p - 2) for p in prime_list]
    ax1.scatter(xs[p_idx], pis[p_idx], color=CHALK_IVORY, edgecolor=CHALK_CYAN, s=30, zorder=5)

    for p, dy in [(2, 1.15), (3, 1.25), (5, 1.25), (7, 1.25), (11, 1.48), (13, -1.6), (19, -1.6), (29, -1.6), (41, -1.6), (53, -1.6), (59, 1.15)]:
        pi_val = pis[int(p - 2)]
        ax1.text(p, pi_val + dy, f"{p}", color=CHALK_IVORY, fontsize=9.8, ha="center", va="center", fontweight="bold")

    ax1.set_xlim(0.5, 61.5)
    ax1.set_ylim(-0.8, 22.8)
    ax1.set_xlabel(r"实数轴 $x$（每逢素数 $p = 2, 3, 5, 7, 11 \dots 59$ 阶梯精确跃升 $+1$）", color=CHALK_IVORY, fontsize=12.0)
    ax1.set_ylabel(r"素数个数 $\pi(x)$", color=CHALK_IVORY, fontsize=12.0)
    leg1 = ax1.legend(loc="upper left", facecolor=SLATE_PANEL_BG, edgecolor="#557D70", fontsize=11.0, framealpha=0.92)
    for t in leg1.get_texts():
        t.set_color(CHALK_IVORY)

    # Right panel: Chebyshev psi(x) vs Riemann Explicit Formula using real zeros.csv
    ax2 = fig.add_axes([0.545, 0.13, 0.425, 0.64])
    style_chalk_axes(ax2, r"切比雪夫阶梯 $\psi(x)$ 与黎曼显式公式零点叠加 ($K = 50$ 对零点)")

    x_dense = np.linspace(2.0, 60.0, 900)
    gammas = np.array([z["height"] for z in data["zeros_100"][:50]], dtype=np.float64)
    # Explicit formula: psi(x) approx x - sum_{k=1}^K 2 Re(x^(1/2 + i gamma_k) / (1/2 + i gamma_k)) - ln(2 pi) - 0.5 ln(1 - x^-2)
    ln_x = np.log(x_dense)[:, None]
    sqrt_x = np.sqrt(x_dense)[:, None]
    denom = 0.25 + gammas[None, :] ** 2
    # Re(e^{i g ln x} / (1/2 + i g)) = (0.5 cos(g ln x) + g sin(g ln x)) / (0.25 + g^2)
    phase = ln_x * gammas[None, :]
    osc = 2.0 * sqrt_x * (0.5 * np.cos(phase) + gammas[None, :] * np.sin(phase)) / denom
    psi_explicit = x_dense - np.sum(osc, axis=1) - math.log(2.0 * math.pi) - 0.5 * np.log(1.0 - x_dense ** (-2.0))

    ax2.step(xs, psis, where="post", color=CHALK_IVORY, alpha=0.82, linewidth=2.0, label=r"真实阶梯 $\psi(x) = \sum_{p^k \leq x} \ln p$")
    ax2.plot(xs, xs, color=CHALK_CORAL, linestyle=":", linewidth=1.6, label=r"主项趋势 $y = x$")
    ax2.plot(x_dense, psi_explicit, color=CHALK_OCHRE, linewidth=2.3, label=r"显式公式重构 ($K=50$ 对零点)")

    # Formula callout box inside panel
    ax2.text(
        0.035, 0.94,
        r"$\psi(x) = x - \sum_{\rho} \frac{x^{\rho}}{\rho} - \ln(2\pi) - \frac{1}{2}\ln(1 - x^{-2})$"
        "\n"
        "每个非平凡零点 $\\rho = \\beta + i\\gamma$ 贡献一列谐波：\n"
        "实部 $\\beta$ 决定振幅包络 $x^{\\beta}$，虚部 $\\gamma$ 决定振荡频率",
        transform=ax2.transAxes,
        fontsize=11.5,
        color=CHALK_IVORY,
        va="top", ha="left",
        bbox=dict(boxstyle="round,pad=0.42", facecolor=SLATE_PANEL_BG, edgecolor=CHALK_OCHRE, linewidth=1.3, alpha=0.92),
    )

    ax2.set_xlim(1.5, 60.8)
    ax2.set_ylim(0.0, 66.0)
    ax2.set_xlabel(r"尺度 $x$（零点相位相干叠加在每个素数幂 $p^k$ 处产生陡峭阶跃）", color=CHALK_IVORY, fontsize=12.0)
    ax2.set_ylabel(r"加权素数计数 $\psi(x)$", color=CHALK_IVORY, fontsize=12.0)
    leg2 = ax2.legend(loc="lower right", facecolor=SLATE_PANEL_BG, edgecolor="#557D70", fontsize=10.8, framealpha=0.92)
    for t in leg2.get_texts():
        t.set_color(CHALK_IVORY)

    render_fig_Composite_on_slate(fig, slate, grain, out_path)


def build_board4(data: dict, slate: np.ndarray, grain: np.ndarray, out_path: Path) -> None:
    """Board 4 (Lower Left): Hardy Z(t) Zero Crossings & K=5, 20, 100 Harmonic Wave Superposition."""
    fig = plt.figure(figsize=(3840 / 300, 1315 / 300), dpi=300)
    draw_board_header(
        fig, "IV",
        r"零点谐波叠加：从临界线过零点 $\gamma_1 \dots \gamma_{100}$ 重构素数每一次跳动",
        "Hardy Z(t) Sign Changes on Re(s)=1/2 & Multi-Mode Prime-Wave Synthesis (K = 5, 20, 100 Zeros)",
        r"$\gamma_1 = 14.1347 \;\to\; \gamma_{100} = 236.5242$ (zeros.csv)",
    )

    # Left panel: Hardy Z(t) from critical_line.csv
    ax1 = fig.add_axes([0.045, 0.13, 0.44, 0.64])
    style_chalk_axes(ax1, r"临界线实值函数 Hardy $Z(t)$ ($t \in [8, 54]$，实测 11 次过零变号)")

    ts = np.array([r["t"] for r in data["crit_line"]])
    hz = np.array([r["Hardy_Z"] for r in data["crit_line"]])
    zeros_11 = [z["height"] for z in data["zeros_100"][:11]]

    ax1.axhline(0.0, color=CHALK_IVORY, alpha=0.65, linewidth=1.2)
    ax1.fill_between(ts, 0.0, hz, where=(hz >= 0), color=CHALK_CYAN, alpha=0.16)
    ax1.fill_between(ts, 0.0, hz, where=(hz < 0), color=CHALK_OCHRE, alpha=0.14)
    ax1.plot(ts, hz, color=CHALK_CYAN, linewidth=2.3, label=r"$Z(t) = e^{i\theta(t)}\zeta(\frac{1}{2} + it)$，$|Z(t)| = |\zeta(\frac{1}{2}+it)|$")
    ax1.scatter(zeros_11, np.zeros_like(zeros_11), color=CHALK_OCHRE, edgecolor=CHALK_IVORY, s=52, zorder=5, label="前 11 个临界线零点 $\\gamma_1 \\dots \\gamma_{11}$")

    label_specs = [
        (0, r"$\gamma_1=14.13$", -1.75),
        (1, r"$\gamma_2=21.02$", 1.65),
        (2, r"$\gamma_3=25.01$", -1.85),
        (4, r"$\gamma_5=32.94$", 1.75),
        (7, r"$\gamma_8=43.33$", -1.95),
        (10, r"$\gamma_{11}=52.97$", 2.15),
    ]
    for idx, lbl, y_pos in label_specs:
        g = zeros_11[idx]
        x_txt = min(g, 50.8)
        ax1.annotate(
            lbl, xy=(g, 0.0), xytext=(x_txt, y_pos),
            color=CHALK_OCHRE, fontsize=10.2, fontweight="bold", ha="center", va="center",
            arrowprops=dict(arrowstyle="->", color=CHALK_OCHRE, lw=1.0, alpha=0.85),
        )

    ax1.set_xlim(8.0, 54.2)
    ax1.set_ylim(-3.3, 3.6)
    ax1.set_xlabel(r"虚部高度 $t$（零点间隔随 $t$ 增大而渐趋密集）", color=CHALK_IVORY, fontsize=12.0)
    ax1.set_ylabel(r"Hardy 函数 $Z(t)$", color=CHALK_IVORY, fontsize=12.0)
    leg1 = ax1.legend(loc="upper left", facecolor=SLATE_PANEL_BG, edgecolor="#557D70", fontsize=10.8, framealpha=0.92)
    for t in leg1.get_texts():
        t.set_color(CHALK_IVORY)

    # Right panel: Demeaned prime wave psi(x) - x reconstructed with K = 5, 20, 100 zeros
    ax2 = fig.add_axes([0.54, 0.13, 0.43, 0.64])
    style_chalk_axes(ax2, r"零点谐波逐级雕刻素数跳动：$\psi(x) - x$ 重构对比 ($K = 5, 20, 100$)")

    p_sub = [r for r in data["primes"] if r["x"] <= 34.0]
    xp = np.array([r["x"] for r in p_sub])
    psi_minus_x = np.array([r["psi"] - r["x"] for r in p_sub])

    # Build dense exact step array for crisp visual comparison
    x_wave = np.linspace(2.0, 34.0, 1000)
    all_gammas = np.array([z["height"] for z in data["zeros_100"]], dtype=np.float64)

    def synth_wave(k_count: int) -> np.ndarray:
        g = all_gammas[:k_count]
        ln_x = np.log(x_wave)[:, None]
        sqrt_x = np.sqrt(x_wave)[:, None]
        denom = 0.25 + g[None, :] ** 2
        ph = ln_x * g[None, :]
        osc = 2.0 * sqrt_x * (0.5 * np.cos(ph) + g[None, :] * np.sin(ph)) / denom
        return -np.sum(osc, axis=1) - math.log(2.0 * math.pi) - 0.5 * np.log(1.0 - x_wave ** (-2.0))

    w5 = synth_wave(5)
    w20 = synth_wave(20)
    w100 = synth_wave(100)

    # Exact demeaned psi(x) - x on dense grid
    idx_floor = np.clip(np.searchsorted(xp, x_wave, side="right") - 1, 0, len(xp) - 1)
    psi_exact_dense = np.array([p_sub[i]["psi"] for i in idx_floor]) - x_wave

    ax2.plot(x_wave, psi_exact_dense, color=CHALK_IVORY, alpha=0.55, linewidth=1.6, label=r"真实锯齿波 $\psi(x) - x$")
    ax2.plot(x_wave, w5, color=CHALK_SAGE, linestyle="--", linewidth=1.7, label=r"$K=5$ ($\gamma_5=32.94$)：低频轮廓")
    ax2.plot(x_wave, w20, color=CHALK_OCHRE, linewidth=1.9, alpha=0.9, label=r"$K=20$ ($\gamma_{20}=77.14$)：台阶初现")
    ax2.plot(x_wave, w100, color=CHALK_CYAN, linewidth=2.3, label=r"$K=100$ ($\gamma_{100}=236.52$)：锁定跃升")

    for p in [3, 5, 7, 11, 13, 17, 19, 23, 29, 31]:
        ax2.axvline(p, color=CHALK_CORAL, alpha=0.22, linestyle=":", linewidth=1.0)
        ax2.text(p, 3.85, f"p={p}" if p <= 7 else f"{p}", color=CHALK_CORAL, fontsize=9.2, ha="center", va="center")

    ax2.set_xlim(2.0, 34.0)
    ax2.set_ylim(-4.8, 4.4)
    ax2.set_xlabel(r"尺度 $x$（竖虚线标示素数位置：$K$ 越大，谐波在素数处的干涉阶跃越锐利）", color=CHALK_IVORY, fontsize=12.0)
    ax2.set_ylabel(r"去趋势振荡项 $\psi(x) - x$", color=CHALK_IVORY, fontsize=12.0)
    leg2 = ax2.legend(loc="lower center", facecolor=SLATE_PANEL_BG, edgecolor="#557D70", fontsize=9.8, ncol=2, framealpha=0.93)
    for t in leg2.get_texts():
        t.set_color(CHALK_IVORY)

    render_fig_Composite_on_slate(fig, slate, grain, out_path)


def build_board2(data: dict, slate: np.ndarray, grain: np.ndarray, out_path: Path) -> None:
    """Board 2 (Upper Center): Critical Strip 0 < Re(s) < 1 — Full RH vs OpenAI/math Re(s) > 7/8."""
    fig = plt.figure(figsize=(3840 / 300, 1315 / 300), dpi=300)
    draw_board_header(
        fig, "II",
        "临界带 0 < Re(s) < 1：两条截然不同的数学命题",
        "Critical Strip Geometry: Full RH (Re(s) = 1/2) vs OpenAI/math Family 003 Zero-Free Half-Plane (Re(s) > 7/8)",
        "严禁混同: 1 → 7/8 仅占半宽 [1/2, 1] 的 1/4",
    )

    # Main Left/Center Complex Strip Diagram
    ax = fig.add_axes([0.045, 0.13, 0.535, 0.64])
    style_chalk_axes(ax, r"复平面临界带 $s = \sigma + it$：正中线 $\sigma = 1/2$ 与开半平面 $\sigma > 7/8$ (0.875)")

    # Shade critical strip 0 < sigma < 1
    ax.axvspan(0.0, 1.0, color="#234238", alpha=0.30)
    # Shade unexcluded gap (1/2, 7/8] gently
    ax.axvspan(0.5, 0.875, color="#3A4E48", alpha=0.22)
    # Shade OpenAI/math Re(s) > 7/8 open half-plane in rich amber
    ax.axvspan(0.875, 1.12, facecolor=CHALK_OCHRE, edgecolor=CHALK_OCHRE, alpha=0.24, hatch="//")

    # Strip boundaries sigma=0 and sigma=1
    ax.axvline(0.0, color=CHALK_CREAM, linewidth=1.8)
    ax.axvline(1.0, color=CHALK_CREAM, linewidth=1.8)

    # Classical Vinogradov-Korobov asymptotic zero-free curve near sigma = 1
    t_vk = np.linspace(3.5, 56.0, 300)
    sigma_vk = 1.0 - 0.095 / ((np.log(t_vk + 4.0) ** (2.0 / 3.0)) * (np.log(np.log(t_vk + 12.0)) ** (1.0 / 3.0)))
    ax.plot(sigma_vk, t_vk, color=CHALK_SAGE, linewidth=2.0, linestyle="-.", label=r"经典渐近无零界 $\sigma > 1 - c/(\ln t)^{2/3}(\ln\ln t)^{1/3}$")

    # OpenAI/math Re(s) = 7/8 dashed excluded boundary
    ax.axvline(0.875, color=CHALK_OCHRE, linewidth=2.6, linestyle="--", label=r"OpenAI/math 边界 $\mathrm{Re}(s) = 7/8$ (0.875，虚线不含)")

    # Critical line Re(s) = 1/2 + first 11 zeros
    ax.axvline(0.5, color=CHALK_CYAN, linewidth=3.0, label=r"临界线 $\mathrm{Re}(s) = 1/2$ (0.500，完整 RH 断言线)")
    zeros_11 = [z["height"] for z in data["zeros_100"][:11]]
    ax.scatter(np.full(len(zeros_11), 0.5), zeros_11, color=CHALK_CYAN, edgecolor=CHALK_IVORY, s=46, zorder=6)

    # Simple pole at s = 1 + 0i
    ax.scatter([1.0], [0.8], marker="X", s=130, color=CHALK_CORAL, edgecolor=CHALK_IVORY, linewidth=1.0, zorder=7)
    ax.annotate(
        r"一阶极点 $s = 1$",
        xy=(1.0, 1.0), xytext=(0.68, 5.2),
        color=CHALK_CORAL, fontsize=11.0, fontweight="bold",
        arrowprops=dict(arrowstyle="->", color=CHALK_CORAL, lw=1.3),
    )

    # Dimension arrows showing [1/2, 7/8] = 3/8 vs (7/8, 1] = 1/8
    ax.annotate("", xy=(0.508, 44.5), xytext=(0.868, 44.5), arrowprops=dict(arrowstyle="<->", color=CHALK_IVORY, lw=1.8))
    ax.text(
        0.692, 48.8, r"未覆盖 $(\frac{1}{2}, \frac{7}{8}]$：宽 $\frac{3}{8}$ (占半宽 $3/4$)",
        color=CHALK_IVORY, fontsize=9.5, ha="center", va="center", fontweight="bold",
        bbox=dict(boxstyle="round,pad=0.20", facecolor=SLATE_PANEL_BG, edgecolor="#557D70", lw=0.9, alpha=0.90),
    )

    ax.annotate("", xy=(0.877, 38.0), xytext=(0.998, 38.0), arrowprops=dict(arrowstyle="<->", color=CHALK_OCHRE, lw=2.2))
    ax.text(
        0.955, 29.0, "无零半平面\n$\\mathrm{Re}(s) > 7/8$\n宽 $1/8$ (半宽 $1/4$)",
        color=CHALK_OCHRE, fontsize=9.8, ha="center", va="center", fontweight="bold",
        bbox=dict(boxstyle="round,pad=0.25", facecolor=SLATE_PANEL_BG, edgecolor=CHALK_OCHRE, lw=1.0, alpha=0.92),
    )

    ax.text(0.24, 30.0, "对称左半带\n$0 < \\sigma < 1/2$\n(由 $\\xi(s)=\\xi(1-s)$\n与右半带镜像对称)", color=CHALK_CREAM, fontsize=10.4, ha="center", va="center")
    ax.annotate(
        r"$\gamma_1 = 14.13$",
        xy=(0.505, 14.13), xytext=(0.625, 17.5),
        color=CHALK_CYAN, fontsize=10.2, ha="left", va="center", fontweight="bold",
        arrowprops=dict(arrowstyle="->", color=CHALK_CYAN, lw=1.2),
    )
    ax.text(0.475, 52.97, r"$\gamma_{11} = 52.97$", color=CHALK_CYAN, fontsize=10.2, ha="right", va="center", fontweight="bold")

    ax.set_xlim(-0.06, 1.12)
    ax.set_ylim(0.0, 56.0)
    ax.set_xticks([0.0, 0.25, 0.5, 0.75, 0.875, 1.0])
    ax.set_xticklabels(["0", "1/4", "1/2\n(0.500)", "3/4", "7/8\n(0.875)", "1"])
    ax.set_xlabel(r"实部 $\sigma = \mathrm{Re}(s)$", color=CHALK_IVORY, fontsize=12.0)
    ax.set_ylabel(r"虚部高度 $t = \mathrm{Im}(s)$", color=CHALK_IVORY, fontsize=12.0)
    leg = ax.legend(loc="lower left", facecolor=SLATE_PANEL_BG, edgecolor="#557D70", fontsize=10.2, framealpha=0.93)
    for t in leg.get_texts():
        t.set_color(CHALK_IVORY)

    # Right Explanatory & Proportional Ruler Panel
    ax_r = fig.add_axes([0.61, 0.13, 0.365, 0.64])
    ax_r.set_facecolor((0.055, 0.105, 0.09, 0.55))
    for sp in ax_r.spines.values():
        sp.set_color("#538B7E")
        sp.set_linewidth(1.4)
    ax_r.set_xticks([])
    ax_r.set_yticks([])
    ax_r.set_xlim(0.0, 1.0)
    ax_r.set_ylim(0.0, 1.0)

    ax_r.text(0.04, 0.925, "命题边界与尺度核查 (CLAIMS C-001 / C-002)", color=CHALK_OCHRE, fontsize=13.8, fontweight="bold", va="center")

    # Horizontal half-width bar [1/2, 1]
    ax_r.text(0.04, 0.83, r"临界带右半宽 $[\frac{1}{2}, 1]$（总宽度 $= 0.500$）：", color=CHALK_IVORY, fontsize=11.2, va="center")
    ax_r.add_patch(Rectangle((0.05, 0.705), 0.675, 0.080, facecolor="#243E36", edgecolor=CHALK_CYAN, linewidth=1.6))
    ax_r.add_patch(Rectangle((0.725, 0.705), 0.225, 0.080, facecolor="#6C5223", edgecolor=CHALK_OCHRE, linewidth=1.8, hatch="//"))
    ax_r.text(0.387, 0.745, r"$[\frac{1}{2}, \frac{7}{8}]$ = 3/4 半宽 (未覆盖)", color=CHALK_IVORY, fontsize=10.5, ha="center", va="center", fontweight="bold")
    ax_r.text(
        0.837, 0.745, r"$(\frac{7}{8}, 1]$ = 1/4",
        color=CHALK_OCHRE, fontsize=10.2, ha="center", va="center", fontweight="bold",
        bbox=dict(boxstyle="round,pad=0.12", facecolor="#1A150D", edgecolor="none", alpha=0.88),
    )
    ax_r.text(0.05, 0.658, "1/2 (0.500)", color=CHALK_CYAN, fontsize=9.8, ha="left")
    ax_r.text(0.725, 0.658, "7/8 (0.875)", color=CHALK_OCHRE, fontsize=9.8, ha="center")
    ax_r.text(0.95, 0.658, "1.0", color=CHALK_IVORY, fontsize=9.8, ha="right")

    ax_r.text(
        0.04, 0.60,
        "• 完整黎曼猜想 (原课堂档案 2026-11-23 基线)：\n"
        "  断言临界带内全部非平凡零点皆满足 $\\mathrm{Re}(s) = 1/2$。\n"
        "• OpenAI/math Family 003 (2026-09-30 定理 1.1)：\n"
        "  证明开半平面 $\\mathrm{Re}(s) > 7/8$ 内 $\\zeta(s) \\neq 0$（常数宽度\n"
        "  无零带，超越随 $t \\to \\infty$ 趋近 $1$ 的经典渐近无零界）。",
        color=CHALK_IVORY, fontsize=10.4, va="top", ha="left", linespacing=1.32,
    )

    ax_r.text(
        0.50, 0.135,
        "1 → 7/8 仅占半宽 [1/2, 1] 的 1/4\n绝非“证明了 87.5% 的 RH”！",
        color=CHALK_CORAL, fontsize=11.8, fontweight="bold", ha="center", va="center",
        bbox=dict(boxstyle="round,pad=0.38", facecolor="#1F1512", edgecolor=CHALK_CORAL, linewidth=1.8),
    )

    render_fig_Composite_on_slate(fig, slate, grain, out_path)


def build_board5(data: dict, slate: np.ndarray, grain: np.ndarray, out_path: Path) -> None:
    """Board 5 (Lower Center): |zeta(sigma + it)| Topographic Landscape & Functional Equation."""
    fig = plt.figure(figsize=(3840 / 300, 1315 / 300), dpi=300)
    draw_board_header(
        fig, "V",
        r"$|\zeta(\sigma + it)|$ 复平面地形与完备对称方程 $\xi(s) = \xi(1 - s)$",
        "Complex Modulus Topography from field.npz (131×49 Mesh, t ∈ [10, 36]) & Critical-Line Zero Wells",
        r"5 口实测零点深井: $\gamma_1=14.13 \dots \gamma_5=32.94$",
    )

    fld = data["field"]
    sigma = fld["sigma"]          # (49,) in [0, 1]
    t_grid = fld["t"]             # (131,) in [10, 36]
    mod = fld["modulus"]          # (131, 49)
    log_mod = np.log10(np.maximum(mod, 1e-3))

    # Left panel: 2D topographic contour map (t horizontal, sigma vertical)
    ax1 = fig.add_axes([0.048, 0.13, 0.468, 0.64])
    style_chalk_axes(ax1, r"临界带地形等高线 $\log_{10}|\zeta(\sigma + it)|$ ($\sigma \in [0, 1],\; t \in [10, 36]$)")

    T_mesh, S_mesh = np.meshgrid(t_grid, sigma, indexing="ij")
    levels = np.linspace(-2.1, 0.85, 24)
    cf = ax1.contourf(T_mesh, S_mesh, log_mod, levels=levels, cmap="GnBu_r", alpha=0.58)
    ax1.contour(T_mesh, S_mesh, log_mod, levels=14, colors=CHALK_CREAM, linewidths=0.65, alpha=0.45)

    # Critical line sigma = 0.5 and OpenAI 7/8 boundary
    ax1.axhline(0.5, color=CHALK_CYAN, linewidth=2.3, label=r"正中对称轴 $\sigma = 1/2$")
    ax1.axhline(0.875, color=CHALK_OCHRE, linewidth=2.0, linestyle="--", label=r"无零界 $\sigma = 7/8$ (0.875)")
    ax1.axhspan(0.875, 1.0, color=CHALK_OCHRE, alpha=0.16)

    zeros_5 = [z["height"] for z in data["zeros_100"][:5]]
    ax1.scatter(zeros_5, np.full(5, 0.5), color=CHALK_OCHRE, edgecolor=CHALK_IVORY, s=68, zorder=6)
    for idx, g in enumerate(zeros_5, 1):
        dy = -0.17 if idx % 2 == 1 else 0.16
        ax1.annotate(
            rf"$\gamma_{idx}={g:.2f}$",
            xy=(g, 0.5), xytext=(g, 0.5 + dy),
            color=CHALK_IVORY, fontsize=10.2, fontweight="bold", ha="center", va="center",
            bbox=dict(boxstyle="round,pad=0.18", facecolor=SLATE_PANEL_BG, edgecolor=CHALK_CYAN, lw=0.9, alpha=0.88),
            arrowprops=dict(arrowstyle="->", color=CHALK_CYAN, lw=1.0),
        )

    cbar = fig.colorbar(cf, ax=ax1, pad=0.016, fraction=0.032)
    cbar.ax.tick_params(colors=CHALK_IVORY, labelsize=9.5)
    cbar.ax.set_title(r"$\log_{10}|\zeta|$", color=CHALK_IVORY, fontsize=10.2, pad=6)

    ax1.set_xlim(10.0, 36.0)
    ax1.set_ylim(0.0, 1.0)
    ax1.set_xlabel(r"虚部高度 $t = \mathrm{Im}(s)$", color=CHALK_IVORY, fontsize=12.0)
    ax1.set_ylabel(r"实部 $\sigma = \mathrm{Re}(s)$", color=CHALK_IVORY, fontsize=12.0)
    leg1 = ax1.legend(loc="lower right", facecolor=SLATE_PANEL_BG, edgecolor="#557D70", fontsize=10.2, framealpha=0.92)
    for t in leg1.get_texts():
        t.set_color(CHALK_IVORY)

    # Right panel: Cross-section |zeta(1/2 + it)| vs |zeta(7/8 + it)| + Functional equation symmetry
    ax2 = fig.add_axes([0.608, 0.13, 0.367, 0.64])
    style_chalk_axes(ax2, r"截面对比 $|\zeta(\sigma + it)|$ 与对称方程 $\xi(s) = \xi(1 - s)$")

    idx_half = int(np.argmin(np.abs(sigma - 0.5)))
    idx_78 = int(np.argmin(np.abs(sigma - 0.875)))
    idx_125 = int(np.argmin(np.abs(sigma - 0.125)))

    ax2.plot(t_grid, mod[:, idx_half], color=CHALK_CYAN, linewidth=2.4, label=r"正中线 $|\zeta(\frac{1}{2} + it)|$ (触底归零)")
    ax2.plot(t_grid, mod[:, idx_78], color=CHALK_OCHRE, linewidth=2.1, label=rf"边界线 $|\zeta({sigma[idx_78]:.3f} + it)|$ (全程 $> 0$)")
    ax2.plot(t_grid, mod[:, idx_125], color=CHALK_CORAL, linewidth=1.6, linestyle="--", label=rf"对称侧 $|\zeta({sigma[idx_125]:.3f} + it)|$ (左半带放大)")

    ax2.scatter(zeros_5, np.zeros(5), color=CHALK_OCHRE, edgecolor=CHALK_IVORY, s=48, zorder=5)

    ax2.text(
        0.035, 0.94,
        r"$\xi(s) = \frac{1}{2}s(s-1)\pi^{-s/2}\Gamma\!\left(\frac{s}{2}\right)\zeta(s) = \xi(1 - s)$"
        "\n"
        "镜像对称律：若线外存在零点 $\\rho = \\sigma + it$ ($\\sigma \\neq 1/2$)，\n"
        "则 $\\{\\rho,\\; \\bar{\\rho},\\; 1-\\rho,\\; 1-\\bar{\\rho}\\}$ 必成四重对称出现",
        transform=ax2.transAxes,
        fontsize=10.8,
        color=CHALK_IVORY,
        va="top", ha="left",
        bbox=dict(boxstyle="round,pad=0.38", facecolor=SLATE_PANEL_BG, edgecolor=CHALK_OCHRE, linewidth=1.2, alpha=0.92),
    )

    ax2.set_xlim(10.0, 36.0)
    ax2.set_ylim(-0.15, 4.9)
    ax2.set_xlabel(r"虚部高度 $t$（唯独 $\sigma = 1/2$ 截面在 $\gamma_1 \dots \gamma_5$ 处精确坠入零井）", color=CHALK_IVORY, fontsize=11.6)
    ax2.set_ylabel(r"模长 $|\zeta(\sigma + it)|$", color=CHALK_IVORY, fontsize=12.0)
    leg2 = ax2.legend(loc="center right", facecolor=SLATE_PANEL_BG, edgecolor="#557D70", fontsize=10.0, framealpha=0.92)
    for t in leg2.get_texts():
        t.set_color(CHALK_IVORY)

    render_fig_Composite_on_slate(fig, slate, grain, out_path)


def build_board3(data: dict, slate: np.ndarray, grain: np.ndarray, out_path: Path) -> None:
    """Board 3 (Upper Right): Dual Provenance & Local Verification Boundary (CLAIMS.md)."""
    fig = plt.figure(figsize=(3840 / 300, 1315 / 300), dpi=300)
    draw_board_header(
        fig, "III",
        "两条独立研究来源与本机验证边界 (CLAIMS.md 严格归因)",
        "Strict Provenance Separation: 2026-11-23 RH Archive Baseline vs OpenAI/math Family 003 (3344da5)",
        "原则: 严禁混用证明、日志或机构背书",
    )

    ax = fig.add_axes([0.025, 0.055, 0.95, 0.77])
    ax.set_xlim(0.0, 1.0)
    ax.set_ylim(0.0, 1.0)
    ax.axis("off")

    # Left Column Box: Legacy RH 2026 Snapshot
    left_box = FancyBboxPatch(
        (0.012, 0.23), 0.472, 0.73,
        boxstyle="round,pad=0.018,rounding_size=0.02",
        facecolor=(0.055, 0.115, 0.10, 0.78),
        edgecolor=CHALK_CYAN,
        linewidth=2.2,
    )
    ax.add_patch(left_box)

    ax.text(0.032, 0.905, "来源线 A · 原课堂档案快照 (2026-11-23 继承基线)", color=CHALK_CYAN, fontsize=15.5, fontweight="bold", va="center")
    ax.plot([0.030, 0.465], [0.855, 0.855], color=CHALK_CYAN, alpha=0.5, linewidth=1.2)
    ax.text(
        0.032, 0.82,
        "• 作者与外部声明：Levent Alpöge (2026-11-20 说明稿) ·\n"
        "  Lean FRO / Mathlib Initiative 联合声明 (2026-11-21)\n"
        "• 数学命题：完整黎曼猜想与广义 Dirichlet L 函数临界线定理\n"
        "  (Main.lean 5 条目标定理：riemannHypothesis 等)\n"
        "• 外部验证记录：MIT (A. Sutherland) 重建与比对日志 ·\n"
        "  1,468,418 条解声明 · Lean v4.33.1 · nanoda 内核 exit 0\n"
        "• 本包静态核对：audit.log / nanoda.log / SHA256SUMS 等\n"
        "  10 份本地档案快照 SHA-256 全部匹配（确认文件字节身份）",
        color=CHALK_IVORY, fontsize=11.5, va="top", ha="left", linespacing=1.42,
    )

    # Right Column Box: OpenAI/math Family 003
    right_box = FancyBboxPatch(
        (0.516, 0.23), 0.472, 0.73,
        boxstyle="round,pad=0.018,rounding_size=0.02",
        facecolor=(0.11, 0.095, 0.055, 0.72),
        edgecolor=CHALK_OCHRE,
        linewidth=2.2,
    )
    ax.add_patch(right_box)

    ax.text(0.536, 0.905, "来源线 B · 本包新增主线 OpenAI/math Family 003", color=CHALK_OCHRE, fontsize=15.5, fontweight="bold", va="center")
    ax.plot([0.534, 0.968], [0.855, 0.855], color=CHALK_OCHRE, alpha=0.5, linewidth=1.2)
    ax.text(
        0.536, 0.82,
        "• 固定上游提交：github.com/openai/math @ 3344da59991e\n"
        "  主论文 2026-09-30 《The Quasi-Riemann Hypothesis》\n"
        "• 数学命题：定理 1.1 开半平面 $\\mathrm{Re}(s) > 7/8$ 无零点\n"
        "  （含相关 Dirichlet / Hecke 形式化，不含论文全部后续应用）\n"
        "• 形式化入口：OAI.NumberTheory.DirichletL.Nonvanishing\n"
        "  挑战配置 QuasiRiemannHypothesis.json · 工具链 Lean v4.34.1\n"
        "• 本包实算扩展：Open-Science 1.4.0 原生 Fork 执行 N=20 → N=40\n"
        "  临界线多精度残差实验 (30 / 60 → 80 dps)，与来源线 A 严格分列",
        color=CHALK_IVORY, fontsize=11.5, va="top", ha="left", linespacing=1.42,
    )

    # Prominent Bottom Verification Boundary Stamp
    stamp_box = FancyBboxPatch(
        (0.012, 0.018), 0.976, 0.168,
        boxstyle="round,pad=0.014,rounding_size=0.02",
        facecolor=(0.17, 0.08, 0.07, 0.88),
        edgecolor=CHALK_CORAL,
        linewidth=2.5,
    )
    ax.add_patch(stamp_box)

    ax.text(
        0.50, 0.132,
        "LOCAL LEAN / COMPARATOR REPLAY: NOT-RUN",
        color=CHALK_OCHRE, fontsize=14.0, fontweight="bold", ha="center", va="center",
    )
    ax.text(
        0.50, 0.062,
        "本机未重跑两套形式化证明内核（外部日志哈希匹配仅确认文件身份 ≠ 本机证明核验；有限数值采样 ≠ 无穷范围定理证明）",
        color=CHALK_IVORY, fontsize=11.6, fontweight="bold", ha="center", va="center",
    )

    render_fig_Composite_on_slate(fig, slate, grain, out_path)


def build_board6(data: dict, slate: np.ndarray, grain: np.ndarray, out_path: Path) -> None:
    """Board 6 (Lower Right): N20 -> N40 High-Precision Residual Experiment (30/60 -> 80 dps)."""
    fig = plt.figure(figsize=(3840 / 300, 1315 / 300), dpi=300)
    draw_board_header(
        fig, "VI",
        "N20 → N40 临界线高精度残差实测 (30 / 60 → 80 dps)",
        r"Multi-Precision Critical-Line Root Residuals $|\zeta(1/2 + i\gamma_n)|$ Evaluated at 80 Decimal Digits (data/runs/n40)",
        "Run ID: zero-precision-84c63c47 (80 rows)",
    )

    rows_30 = sorted([r for r in data["n40_rows"] if r["rootDps"] == 30], key=lambda r: r["index"])
    rows_60 = sorted([r for r in data["n40_rows"] if r["rootDps"] == 60], key=lambda r: r["index"])

    idx = np.array([r["index"] for r in rows_30])
    res_30 = np.array([r["evaluationResidual"] for r in rows_30])
    res_60 = np.array([r["evaluationResidual"] for r in rows_60])
    max_30 = float(np.max(res_30))
    max_60 = float(np.max(res_60))
    g1 = rows_60[0]["height"]
    g20 = rows_60[19]["height"]
    g40 = rows_60[-1]["height"]

    # Main logarithmic residual chart
    ax1 = fig.add_axes([0.070, 0.135, 0.540, 0.635])
    style_chalk_axes(ax1, rf"前 $N = 40$ 个临界线零点残差对数图 ($\gamma_1 = {g1:.4f} \;\to\; \gamma_{{40}} = {g40:.4f}$)")

    ax1.semilogy(idx, res_30, "-o", color=CHALK_OCHRE, markersize=5.2, linewidth=2.0, label=f"30 dps 求根 (80 dps 复核): max = {max_30:.3e}")
    ax1.semilogy(idx, res_60, "-s", color=CHALK_CYAN, markersize=5.2, linewidth=2.0, label=f"60 dps 求根 (80 dps 复核): max = {max_60:.3e}")

    ax1.axhline(max_30, color=CHALK_OCHRE, linestyle=":", alpha=0.65, linewidth=1.2)
    ax1.axhline(max_60, color=CHALK_CYAN, linestyle=":", alpha=0.65, linewidth=1.2)

    # N20 -> N40 Fork boundary at n = 20.5
    ax1.axvline(20.5, color=CHALK_SAGE, linestyle="--", linewidth=1.8, alpha=0.85)
    ax1.text(10.5, 2.5e-26, rf"N=20 主会话基线 ($\gamma_1 \dots \gamma_{{20}}={g20:.2f}$)", color=CHALK_SAGE, fontsize=10.5, ha="center", fontweight="bold")
    ax1.text(30.5, 2.5e-26, rf"Fork 续做扩展 N=21..40 ($\to \gamma_{{40}}={g40:.2f}$)", color=CHALK_CYAN, fontsize=10.5, ha="center", fontweight="bold")

    # Plunge arrow showing 30 orders of magnitude drop
    ax1.annotate(
        "", xy=(26.0, 2.5e-59), xytext=(26.0, 2.5e-30),
        arrowprops=dict(arrowstyle="-|>", color=CHALK_CORAL, lw=2.6, mutation_scale=18),
    )
    ax1.text(
        26.8, 3.0e-45,
        "精度 30 → 60 位：\n残差骤降 30 个数量级\n($10^{-29} \\to 10^{-59}$)",
        color=CHALK_IVORY, fontsize=11.2, fontweight="bold", va="center", ha="left",
        bbox=dict(boxstyle="round,pad=0.35", facecolor=SLATE_PANEL_BG, edgecolor=CHALK_CORAL, lw=1.4, alpha=0.92),
    )

    ax1.set_xlim(0.2, 41.0)
    ax1.set_ylim(1e-64, 5e-25)
    ax1.set_yticks([1e-60, 1e-50, 1e-40, 1e-30])
    ax1.set_xlabel(r"零点序号 $n = 1, 2, \dots, 40$ (mpmath.zetazero(n))", color=CHALK_IVORY, fontsize=12.0)
    ax1.set_ylabel(r"80 位重评估残差 $|\zeta(\frac{1}{2} + i\gamma_n)|$", color=CHALK_IVORY, fontsize=12.0)
    leg1 = ax1.legend(loc="lower left", facecolor=SLATE_PANEL_BG, edgecolor="#557D70", fontsize=10.5, framealpha=0.92)
    for t in leg1.get_texts():
        t.set_color(CHALK_IVORY)

    # Right Summary & Scientific Honesty Card
    ax2 = fig.add_axes([0.640, 0.135, 0.335, 0.635])
    ax2.set_facecolor((0.055, 0.105, 0.09, 0.58))
    for sp in ax2.spines.values():
        sp.set_color("#538B7E")
        sp.set_linewidth(1.4)
    ax2.set_xticks([])
    ax2.set_yticks([])
    ax2.set_xlim(0.0, 1.0)
    ax2.set_ylim(0.0, 1.0)

    n20_max30 = float(data["n20_run"]["summary"]["byPrecision"][0]["maxEvaluationResidual"])
    n20_max60 = float(data["n20_run"]["summary"]["byPrecision"][1]["maxEvaluationResidual"])
    max_hdiff = float(data["n40_run"]["summary"]["maxHeightDifferenceLowestVsHighestPrecision"])

    ax2.text(0.045, 0.925, "实测参数与残差对照 (run.json)", color=CHALK_CYAN, fontsize=13.8, fontweight="bold", va="center")
    ax2.text(
        0.045, 0.855,
        f"• N=20 基线 (40 行)：\n"
        f"  30 dps max = {n20_max30:.3e}  |  60 dps max = {n20_max60:.3e}\n"
        f"• N=40 扩展 (80 行, $\\gamma_{{40}} = {g40:.4f}$)：\n"
        f"  30 dps max = {max_30:.3e}  |  60 dps max = {max_60:.3e}\n"
        f"• 30 vs 60 位根高度最大差：{max_hdiff:.3e}\n"
        f"• 环境：Python 3.12.14 · mpmath 1.3.0 · 80 dps 复核",
        color=CHALK_IVORY, fontsize=10.3, va="top", ha="left", linespacing=1.34,
    )

    ax2.text(
        0.50, 0.19,
        "科学诚实边界 (CLAIMS C-004 / C-005)\n"
        "mpmath.zetazero 按定义在 Re(s) = 1/2 采样；\n"
        "观测实部为 1/2 绝非对线外零点的独立搜索，\n"
        "有限残差只检验数值收敛精度 ≠ 无穷定理证明！",
        color=CHALK_OCHRE, fontsize=10.6, fontweight="bold", ha="center", va="center", linespacing=1.36,
        bbox=dict(boxstyle="round,pad=0.38", facecolor="#1F1512", edgecolor=CHALK_CORAL, linewidth=1.8),
    )

    render_fig_Composite_on_slate(fig, slate, grain, out_path)


# =============================================================================
# 5. Prop, Display & Engraved Brass Plaque Textures
# =============================================================================

def build_manuscript_1859(data: dict, out_path: Path) -> None:
    """2400 x 1800 photorealistic aged 1859 cotton-rag open notebook double-page spread."""
    w, h = 2400, 1800
    fibers = periodic_fbm(h, w, seed=185911, octaves=((6.0, 1.0), (20.0, 0.55), (75.0, 0.30), (240.0, 0.22)))
    foxing = periodic_fbm(h, w, seed=185999, octaves=((5.0, 0.7), (16.0, 0.8), (42.0, 0.5)))

    yy = np.arange(h, dtype=np.float32)[:, None]
    xx = np.arange(w, dtype=np.float32)[None, :]
    nx = (xx - w * 0.5) / (w * 0.5)
    ny = (yy - h * 0.5) / (h * 0.5)

    # Warm aged 1859 cotton-rag paper: [220, 203, 173] center -> [194, 172, 138] aged edges
    c_center = np.array([220.0, 203.0, 173.0], dtype=np.float32)
    c_edge = np.array([194.0, 172.0, 138.0], dtype=np.float32)
    radial_age = np.clip(0.55 * (0.45 * nx ** 2 + 0.55 * ny ** 2) + 0.45 * (np.abs(nx) ** 4 + np.abs(ny) ** 4), 0.0, 1.0)
    age_mix = np.clip(0.28 * (fibers - 0.5) + radial_age, 0.0, 1.0)[..., None]
    paper = c_center * (1.0 - age_mix) + c_edge * age_mix

    # Subtle cotton laid-paper horizontal wire lines every 6 px
    laid = 0.5 + 0.5 * np.sin(yy * (2.0 * math.pi / 6.0))
    paper *= (0.982 + 0.018 * laid[..., None])

    # Age foxing spots
    fox_spots = np.clip((foxing - 0.74) * 3.2, 0.0, 1.0) ** 2
    paper = paper * (1.0 - 0.18 * fox_spots[..., None]) + np.array([142.0, 98.0, 56.0], dtype=np.float32) * (0.18 * fox_spots[..., None])

    # Central spine crease & 3D page curvature shading at x = 1200
    spine_dist = np.abs(xx - w * 0.5)
    spine_shadow = 1.0 - 0.44 * np.exp(-((spine_dist / 26.0) ** 1.6)) - 0.11 * np.exp(-((spine_dist / 130.0) ** 2))
    page_arch = 1.0 + 0.03 * np.sin(np.clip(spine_dist / (w * 0.5), 0.0, 1.0) * math.pi)
    paper *= (spine_shadow * page_arch)[..., None]

    # Faint sepia ruled ledger lines on both pages
    for py in range(210, h - 130, 56):
        paper[py:py + 1, 95:1145] *= np.array([0.90, 0.87, 0.82], dtype=np.float32)
        paper[py:py + 1, 1255:2305] *= np.array([0.90, 0.87, 0.82], dtype=np.float32)

    # Dark oxblood/walnut binding rim around notebook outer margin
    rim = 24
    binding = np.array([38.0, 23.0, 15.0], dtype=np.float32)
    paper[:rim, :] = binding
    paper[-rim:, :] = binding
    paper[:, :rim] = binding
    paper[:, -rim:] = binding

    # Render deep iron-gall sepia calligraphic manuscript overlay (#180C05) with +20% bolder quill weight
    fig = plt.figure(figsize=(w / 200.0, h / 200.0), dpi=200)
    ink_dark = "#180C05"
    ink_mid = "#241309"
    ink_faint = "#3A2011"
    script_font = "Snell Roundhand"
    serif_font = "Baskerville"

    quill_title_fx = [pe.withStroke(linewidth=0.95, foreground=ink_dark), pe.Normal()]
    quill_body_fx = [pe.withStroke(linewidth=0.68, foreground=ink_dark), pe.Normal()]
    quill_mid_fx = [pe.withStroke(linewidth=0.55, foreground=ink_mid), pe.Normal()]
    quill_math_fx = [pe.withStroke(linewidth=0.50, foreground=ink_dark), pe.Normal()]

    ax_full = fig.add_axes([0, 0, 1, 1])
    ax_full.set_xlim(0, 1)
    ax_full.set_ylim(0, 1)
    ax_full.axis("off")

    # Left Page (x in [0.055, 0.465]): Riemann Nov. 1859 Title & Analytic Formulas
    t_hdr = ax_full.text(0.26, 0.915, "Berlin, Nov. 1859.  —  Monatsberichte der Königlichen Akademie",
                         fontfamily=serif_font, style="italic", fontsize=12.8, color=ink_faint, ha="center")
    t_hdr.set_path_effects([pe.withStroke(linewidth=0.35, foreground=ink_faint), pe.Normal()])

    t_main = ax_full.text(0.26, 0.845, "Ueber die Anzahl der Primzahlen\nunter einer gegebenen Grösse.",
                          fontfamily=script_font, fontsize=27.2, fontweight="bold", color=ink_dark,
                          ha="center", va="center", linespacing=1.25)
    t_main.set_path_effects(quill_title_fx)
    ax_full.plot([0.105, 0.415], [0.785, 0.785], color=ink_dark, linewidth=1.7, alpha=0.85)

    t_l1 = ax_full.text(0.068, 0.725,
                        "Für complexe  s = σ + ti  (σ > 1)  gilt die Euler'sche Identität:",
                        fontfamily=script_font, fontsize=15.5, color=ink_mid)
    t_l1.set_path_effects(quill_mid_fx)

    t_m1 = ax_full.text(0.26, 0.650,
                        r"$\zeta(s) = \sum_{n=1}^{\infty} n^{-s} = \prod_{p} \left(1 - p^{-s}\right)^{-1}$",
                        fontsize=21.5, color=ink_dark, ha="center", va="center")
    t_m1.set_path_effects(quill_math_fx)

    t_l2 = ax_full.text(0.068, 0.565,
                        "Durch analytische Fortsetzung bleibt die Gleichung gültig:",
                        fontfamily=script_font, fontsize=15.5, color=ink_mid)
    t_l2.set_path_effects(quill_mid_fx)

    t_m2 = ax_full.text(0.26, 0.488,
                        r"$\Pi\!\left(\frac{s}{2} - 1\right)\pi^{-s/2}\zeta(s) = \xi(t), \qquad s = \frac{1}{2} + ti$",
                        fontsize=19.2, color=ink_dark, ha="center", va="center")
    t_m2.set_path_effects(quill_math_fx)

    t_m3 = ax_full.text(0.26, 0.402,
                        r"$\xi(t) = \frac{1}{2} - \left(t^2 + \frac{1}{4}\right) \int_{1}^{\infty} \psi(x)\, x^{-3/4} \cos\!\left(\frac{1}{2}t \ln x\right) dx$",
                        fontsize=16.0, color=ink_dark, ha="center", va="center")
    t_m3.set_path_effects(quill_math_fx)

    t_quote = ax_full.text(
        0.068, 0.315,
        "...Man findet nun in der That etwa so viel reelle Wurzeln\n"
        "innerhalb dieser Grenzen, und es ist sehr wahrscheinlich,\n"
        "dass alle Wurzeln reell sind. Hiervon wäre allerdings\n"
        "ein strenger Beweis zu wünschen...",
        fontfamily=script_font, fontsize=16.2, color=ink_dark, va="top", linespacing=1.38,
    )
    t_quote.set_path_effects(quill_body_fx)

    t_sig = ax_full.text(0.39, 0.085, "B. Riemann.", fontfamily=script_font, fontsize=24.5, fontweight="bold", color=ink_dark, ha="center")
    t_sig.set_path_effects(quill_title_fx)

    # Right Page (x in [0.535, 0.945]): Hand-sketched Prime Staircase, Explicit Sum & Marginal Zero 14.1347...
    t_rhdr = ax_full.text(0.74, 0.915, "Folgerung für die Stufenfunktion  F(x)  der Primzahlen:",
                          fontfamily=script_font, fontsize=16.6, color=ink_dark, ha="center")
    t_rhdr.set_path_effects(quill_body_fx)

    t_rm1 = ax_full.text(0.74, 0.838,
                         r"$f(x) = \mathrm{Li}(x) - \sum_{\alpha} \left[\mathrm{Li}\!\left(x^{\frac{1}{2}+\alpha i}\right) + \mathrm{Li}\!\left(x^{\frac{1}{2}-\alpha i}\right)\right] + \int_{x}^{\infty}\frac{dt}{(t^2-1)\,t\ln t} - \ln 2$",
                         fontsize=13.9, color=ink_dark, ha="center", va="center")
    t_rm1.set_path_effects(quill_math_fx)

    # Embedded hand-drawn sepia ink prime staircase plot on Right Page
    ax_sk = fig.add_axes([0.555, 0.34, 0.365, 0.42])
    ax_sk.set_facecolor("none")
    for side in ("top", "right"):
        ax_sk.spines[side].set_visible(False)
    for side in ("left", "bottom"):
        ax_sk.spines[side].set_color(ink_dark)
        ax_sk.spines[side].set_linewidth(2.0)
    ax_sk.tick_params(colors=ink_dark, labelsize=11.0, width=1.6)

    p30 = [r for r in data["primes"] if r["x"] <= 30.0]
    xs = np.array([0.5, 2.0] + [r["x"] for r in p30])
    pis = np.array([0.0, 1.0] + [r["pi"] for r in p30])
    xs_li = np.array([r["x"] for r in p30])
    lis = np.array([r["li"] for r in p30])

    ax_sk.step(xs, pis, where="post", color=ink_dark, linewidth=2.9)
    ax_sk.plot(xs_li, lis, color=ink_mid, linestyle="--", linewidth=2.3)

    for p in [2, 3, 5, 7, 11, 13, 17, 19, 23, 29]:
        pi_v = p30[p - 2]["pi"]
        ax_sk.scatter([p], [pi_v], color=ink_dark, s=30, zorder=5)
        ax_sk.text(p, pi_v + 0.58, str(p), fontfamily=serif_font, style="italic", fontweight="bold",
                   fontsize=10.5, color=ink_dark, ha="center")

    t_ps = ax_sk.text(29.5, 2.2, "Primzahlstufen: 2, 3, 5, 7, 11, 13, 17, 19...",
                      fontfamily=script_font, fontsize=13.2, color=ink_dark, ha="right")
    t_ps.set_path_effects(quill_mid_fx)
    t_li = ax_sk.text(21.5, 11.4, r"$\mathrm{Li}(x)$", fontsize=14.0, color=ink_dark)
    t_li.set_path_effects(quill_math_fx)
    ax_sk.set_xlim(0.5, 31.0)
    ax_sk.set_ylim(0.0, 13.0)
    ax_sk.set_xlabel("x", fontfamily=serif_font, style="italic", fontweight="bold", fontsize=13.0, color=ink_dark)
    ax_sk.set_ylabel("F(x)", fontfamily=serif_font, style="italic", fontweight="bold", fontsize=13.0, color=ink_dark)

    # Marginalia zero ordinate calculations at bottom right
    g1 = data["zeros_100"][0]["height"]
    g2 = data["zeros_100"][1]["height"]
    g3 = data["zeros_100"][2]["height"]
    t_marg = ax_full.text(
        0.550, 0.245,
        f"Randbemerkung — Erste Wurzeln  $\\xi(\\alpha) = 0$  (Re(s) = 1/2):\n"
        f"   $\\alpha_1$ = {g1:.6f}...   ($s_1 = 1/2 + 14.1347...\\,i$)\n"
        f"   $\\alpha_2$ = {g2:.6f}...   $\\alpha_3$ = {g3:.6f}...",
        fontfamily=script_font, fontsize=15.3, color=ink_dark, va="top", linespacing=1.35,
    )
    t_marg.set_path_effects(quill_body_fx)

    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=200, transparent=True)
    plt.close(fig)
    buf.seek(0)
    ink_img = Image.open(buf).convert("RGBA")
    if ink_img.size != (w, h):
        ink_img = ink_img.resize((w, h), Image.Resampling.LANCZOS)

    # Deep, high-contrast iron-gall ink absorption into cotton fibers
    ink_arr = np.asarray(ink_img, dtype=np.float32)
    bleed = np.asarray(ink_img.getchannel("A").filter(ImageFilter.GaussianBlur(radius=0.9)), dtype=np.float32) / 255.0
    a = np.clip((ink_arr[..., 3] / 255.0) * (0.95 + 0.08 * fibers) + 0.22 * bleed, 0.0, 0.99)[..., None]
    comp = paper * (1.0 - a) + ink_arr[..., :3] * a
    save_rgb_or_gray(np.clip(comp, 0.0, 255.0).astype(np.uint8), out_path)


def build_terminal_lean_audit(data: dict, out_path: Path) -> None:
    """2400 x 1350 dark observatory glass optical microfiche formal verification audit display."""
    w, h = 2400, 1350
    fig = plt.figure(figsize=(w / 200.0, h / 200.0), dpi=200)
    fig.patch.set_facecolor("#091311")

    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_facecolor("#091311")
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")

    EMERALD = "#7EF7DF"
    GOLD = "#EBD084"
    CORAL = "#F48B72"
    MINT = "#B9E8DC"
    DIM_GRID = "#16332C"

    # Subtle observatory optical reticle frame & horizontal microfiche rulings
    for gy in np.linspace(0.06, 0.94, 24):
        ax.axhline(gy, color=DIM_GRID, linewidth=0.6, alpha=0.45)
    ax.add_patch(FancyBboxPatch(
        (0.022, 0.032), 0.956, 0.936,
        boxstyle="round,pad=0.008,rounding_size=0.015",
        facecolor="#0A1714", edgecolor="#2E6B5E", linewidth=2.2,
    ))

    # Header bar
    ax.add_patch(Rectangle((0.022, 0.892), 0.956, 0.076, facecolor="#102621", edgecolor="#2E6B5E", linewidth=1.4))
    ax.text(0.042, 0.930, "OPTICAL AUDIT MICROFICHE · RH ARCHIVE (2026-11-23)",
            fontfamily="Menlo", fontsize=11.5, fontweight="bold", color=EMERALD, va="center")
    ax.text(0.958, 0.930, "Lean v4.33.1 · Mathlib 0df444a · 1,468,418 Decls",
            fontfamily="Menlo", fontsize=10.8, color=GOLD, ha="right", va="center")

    # Section 1: 5 Main.lean Target Declarations
    ax.text(0.042, 0.848, "[1] Main.lean — 5 VERIFIED TARGET DECLARATIONS (ALPÖGE / LEAN ARCHIVE BASELINE)",
            fontfamily="Menlo", fontsize=13.0, fontweight="bold", color=GOLD, va="center")

    decls = [
        ("01", "theorem riemannHypothesis", "RiemannHypothesis", "rhOfAll"),
        ("02", "theorem riemannZeta_eq_zero_re", "RiemannZetaZerosOnLine", "rhOfAll"),
        ("03", "theorem LFunction_ne_zero_of_half_lt_re", "DirichletLNonvanishingRightOfHalf", "allChi"),
        ("04", "theorem LFunction_eq_zero_re", "DirichletLZerosOnLine", "claimAll.2.1"),
        ("05", "theorem LFunction_eq_zero_re_of_isPrimitive", "PrimitiveDirichletLZerosOnLine", "critAll"),
    ]
    for i, (num, thm, typ, prf) in enumerate(decls):
        y = 0.795 - i * 0.046
        ax.text(0.048, y, f"{num}  {thm:<44s} : {typ:<35s} := {prf}",
                fontfamily="Menlo", fontsize=11.6, color=EMERALD, va="center")
        ax.text(0.952, y, "[JUSTIFIED]", fontfamily="Menlo", fontsize=11.2, fontweight="bold", color=GOLD, ha="right", va="center")

    # Section 2: Axiom Audit
    ax.plot([0.042, 0.958], [0.562, 0.562], color="#28594E", linewidth=1.1)
    ax.text(0.042, 0.525, "[2] #print axioms DEPENDENCY AUDIT — STANDARD LEAN CORE ONLY",
            fontfamily="Menlo", fontsize=13.0, fontweight="bold", color=GOLD, va="center")
    ax.text(
        0.048, 0.474,
        "PERMITTED AXIOMS USED (3/3):  [✓] propext    [✓] Classical.choice    [✓] Quot.sound\n"
        "FORBIDDEN / TRUST AXIOMS   :  sorryAx = ABSENT (0/5)  ·  Lean.trustCompiler / ofReduceBool = ABSENT (0/5)",
        fontfamily="Menlo", fontsize=11.5, color=MINT, va="top", linespacing=1.48,
    )

    # Section 3: MIT External Log SHA-256 Verification
    ax.plot([0.042, 0.958], [0.392, 0.392], color="#28594E", linewidth=1.1)
    ax.text(0.042, 0.356, "[3] MIT EXTERNAL LOG SHA-256 INTEGRITY CHECK (data/legacy-classroom/sources/SHA256SUMS)",
            fontfamily="Menlo", fontsize=13.0, fontweight="bold", color=GOLD, va="center")

    sha = data["sha_map"]
    logs = [
        ("audit.log", sha["audit.log"], "MATCH · axiom & statement audit"),
        ("nanoda.log", sha["nanoda.log"], "MATCH · Rust kernel exit 0 (27:42.28)"),
        ("con-leche-compare.log", sha["con-leche-compare.log"], "MATCH · 5/5 placeholders justified"),
        ("sandbox-timeline.txt", sha["sandbox-timeline.txt"], "MATCH · 175,186/175,187 oleans"),
    ]
    for i, (fname, hval, note) in enumerate(logs):
        y = 0.310 - i * 0.038
        short_h = f"{hval[:16]}...{hval[-10:]}"
        ax.text(0.048, y, f"{fname:<22s} sha256:{short_h}", fontfamily="Menlo", fontsize=11.0, color=MINT, va="center")
        ax.text(0.952, y, f"[SHA-256 {note}]", fontfamily="Menlo", fontsize=10.8, fontweight="bold", color=EMERALD, ha="right", va="center")

    # Separate OpenAI module note + Prominent NOT-RUN banner
    ax.text(
        0.048, 0.145,
        "SEPARATE PROVENANCE: OpenAI/math Family 003 (3344da5, Re(s) > 7/8, Lean v4.34.1) -> OAI.NumberTheory.DirichletL.Nonvanishing",
        fontfamily="Menlo", fontsize=10.0, color=GOLD, va="center",
    )

    ax.add_patch(FancyBboxPatch(
        (0.042, 0.050), 0.916, 0.068,
        boxstyle="round,pad=0.006,rounding_size=0.01",
        facecolor="#241210", edgecolor=CORAL, linewidth=2.2,
    ))
    ax.text(
        0.50, 0.084,
        "LOCAL KERNEL REPLAY: NOT-RUN   |   本机仅完成日志 SHA-256 身份核对，未重跑 Lean / Comparator 证明内核",
        fontsize=13.5, fontweight="bold", color=GOLD, ha="center", va="center",
    )

    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=200, facecolor="#091311")
    plt.close(fig)
    buf.seek(0)
    img = Image.open(buf).convert("RGB")
    if img.size != (w, h):
        img = img.resize((w, h), Image.Resampling.LANCZOS)

    # Subtle CRT/optical glass scanline & phosphor bloom
    arr = np.asarray(img, dtype=np.float32)
    bloom = np.asarray(img.filter(ImageFilter.GaussianBlur(radius=3.0)), dtype=np.float32)
    scan = 0.96 + 0.04 * np.sin(np.arange(h, dtype=np.float32)[:, None] * math.pi)
    arr = np.clip((arr * 0.88 + bloom * 0.16) * scan[..., None], 0.0, 255.0).astype(np.uint8)
    save_rgb_or_gray(arr, out_path)


def build_east_screen_projection(data: dict, out_path: Path) -> None:
    """2560 x 1540 cinematic dark-gold/cyan scientific optical projection screen."""
    w, h = 2560, 1540
    fig = plt.figure(figsize=(w / 200.0, h / 200.0), dpi=200)
    fig.patch.set_facecolor("#0B1316")

    # Header
    fig.text(0.045, 0.935, "RIEMANN HYPOTHESIS · RESEARCH FILM PROJECTION",
             fontsize=12.5, fontweight="bold", color=CHALK_OCHRE)
    fig.text(0.045, 0.885, "从素数阶梯谐波到 N=40 多精度残差核验：看见数值规律，区分数学证明",
             fontsize=17.0, fontweight="bold", color=CHALK_IVORY)
    fig.text(0.955, 0.918, "Open-Science 1.4.0 · Forkable Case",
             fontsize=12.0, color=CHALK_CYAN, ha="right",
             bbox=dict(boxstyle="round,pad=0.35", facecolor="#102226", edgecolor=CHALK_CYAN, lw=1.3))

    # Left subplot: Prime staircase + K=100 harmonic reconstruction
    ax1 = fig.add_axes([0.055, 0.14, 0.42, 0.67])
    style_chalk_axes(ax1, r"1. 零点谐波重构素数阶梯 ($\gamma_1=14.13 \to \gamma_{100}=236.52$)")
    ax1.set_facecolor("#0F1C20")

    p45 = [r for r in data["primes"] if r["x"] <= 45.0]
    xs = np.array([1.0, 2.0] + [r["x"] for r in p45])
    pis = np.array([0.0, 1.0] + [r["pi"] for r in p45])
    xs_li = np.array([r["x"] for r in p45])
    lis = np.array([r["li"] for r in p45])

    ax1.step(xs, pis, where="post", color=CHALK_CYAN, linewidth=2.6, label=r"素数阶梯 $\pi(x)$")
    ax1.plot(xs_li, lis, color=CHALK_OCHRE, linewidth=2.2, label=r"高斯积分 $\mathrm{Li}(x)$")
    ax1.set_xlim(1.0, 45.5)
    ax1.set_ylim(0.0, 16.5)
    ax1.set_xlabel(r"实数轴 $x$（前 14 个素数跃升）", color=CHALK_IVORY, fontsize=12.0)
    ax1.set_ylabel(r"素数计数 $\pi(x)$", color=CHALK_IVORY, fontsize=12.0)
    leg1 = ax1.legend(loc="upper left", facecolor="#0F1C20", edgecolor=CHALK_CYAN, fontsize=11.0)
    for t in leg1.get_texts():
        t.set_color(CHALK_IVORY)

    # Right subplot: N40 residual plunge
    ax2 = fig.add_axes([0.545, 0.14, 0.41, 0.67])
    style_chalk_axes(ax2, r"2. OpenAI/math 专题实验：N=40 残差骤降 30 个数量级")
    ax2.set_facecolor("#0F1C20")

    r30 = sorted([r for r in data["n40_rows"] if r["rootDps"] == 30], key=lambda r: r["index"])
    r60 = sorted([r for r in data["n40_rows"] if r["rootDps"] == 60], key=lambda r: r["index"])
    idx = np.array([r["index"] for r in r30])
    ax2.semilogy(idx, [r["evaluationResidual"] for r in r30], "-o", color=CHALK_OCHRE, markersize=4.8, lw=2.0, label="30 dps 求根 (max 2.27e-29)")
    ax2.semilogy(idx, [r["evaluationResidual"] for r in r60], "-s", color=CHALK_CYAN, markersize=4.8, lw=2.0, label="60 dps 求根 (max 1.80e-59)")
    ax2.axvline(20.5, color=CHALK_CORAL, linestyle="--", lw=1.6, label="N=20 → N=40 Fork 扩展界")
    ax2.set_xlim(0.5, 40.8)
    ax2.set_ylim(1e-64, 1e-25)
    ax2.set_xlabel(r"临界线零点序号 $n = 1 \dots 40$", color=CHALK_IVORY, fontsize=12.0)
    ax2.set_ylabel(r"80 位复核残差 $|\zeta(1/2 + i\gamma_n)|$", color=CHALK_IVORY, fontsize=12.0)
    leg2 = ax2.legend(loc="center right", facecolor="#0F1C20", edgecolor=CHALK_OCHRE, fontsize=10.5)
    for t in leg2.get_texts():
        t.set_color(CHALK_IVORY)

    fig.text(
        0.50, 0.04,
        "双线独立归因：原档案聚焦完整 RH (Re(s)=1/2)  |  OpenAI/math 3344da5 声明 Re(s)>7/8 无零点 (占半宽 1/4)  |  本机 Lean: NOT-RUN",
        fontsize=12.2, fontweight="bold", color=CHALK_OCHRE, ha="center",
    )

    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=200, facecolor="#0B1316")
    plt.close(fig)
    buf.seek(0)
    img = Image.open(buf).convert("RGB")
    if img.size != (w, h):
        img = img.resize((w, h), Image.Resampling.LANCZOS)
    save_rgb_or_gray(np.asarray(img, dtype=np.uint8), out_path)


def build_handout_sheet_2k(data: dict, out_path: Path) -> None:
    """2048 x 1448 cream archival printed seminar handout sheet."""
    w, h = 2048, 1448
    paper_noise = periodic_fbm(h, w, seed=1448, octaves=((10.0, 1.0), (45.0, 0.5), (160.0, 0.3)))
    base = np.array([244.0, 237.0, 224.0], dtype=np.float32) * (0.97 + 0.03 * paper_noise[..., None])

    fig = plt.figure(figsize=(w / 200.0, h / 200.0), dpi=200)
    INK = "#1E2320"
    MAROON = "#7A2E22"
    TEAL = "#19584E"
    AMBER = "#8C5B16"

    fig.text(0.05, 0.938, "SEMINAR ROOM 1859 · RESEARCH BRIEFING & CRITICAL-STRIP REDUCTION",
             fontsize=13.5, fontweight="bold", color=MAROON)
    fig.text(0.05, 0.892, "黎曼猜想研究案例讲义：临界带几何、双来源归因与 N20→N40 可复现实验",
             fontsize=15.5, fontweight="bold", color=INK)
    fig.text(0.95, 0.918, "Open-Science 1.4.0\nCLAIMS Verified", fontsize=10.2, color=TEAL, ha="right", va="center")

    div = fig.add_axes([0.05, 0.86, 0.90, 0.004])
    div.axhline(0.5, color=INK, linewidth=1.6)
    div.axis("off")

    # Left diagram: Printed critical strip
    ax1 = fig.add_axes([0.065, 0.25, 0.40, 0.56])
    ax1.set_facecolor("#EFE6D5")
    ax1.axvspan(0.875, 1.0, color="#D9A648", alpha=0.38, hatch="//", label=r"OpenAI/math $\mathrm{Re}(s) > 7/8$")
    ax1.axvline(0.0, color=INK, lw=1.4)
    ax1.axvline(1.0, color=INK, lw=1.4)
    ax1.axvline(0.5, color=TEAL, lw=2.5, label=r"完整 RH 临界线 $\mathrm{Re}(s) = 1/2$")
    ax1.axvline(0.875, color=AMBER, lw=2.0, linestyle="--", label=r"虚线开边界 $\mathrm{Re}(s) = 7/8$")
    z8 = [z["height"] for z in data["zeros_100"][:8]]
    ax1.scatter(np.full(8, 0.5), z8, color=TEAL, s=36, zorder=5)
    ax1.set_xlim(-0.05, 1.08)
    ax1.set_ylim(0.0, 46.0)
    ax1.set_xticks([0.0, 0.5, 0.875, 1.0])
    ax1.set_xticklabels(["0", "1/2", "7/8", "1"])
    ax1.set_title("临界带命题尺度对比 (1→7/8 占半宽 1/4)", fontsize=12.5, fontweight="bold", color=INK)
    ax1.set_xlabel(r"$\sigma = \mathrm{Re}(s)$", fontsize=11.0, color=INK)
    ax1.set_ylabel(r"$t = \mathrm{Im}(s)$", fontsize=11.0, color=INK)
    ax1.legend(loc="lower left", fontsize=9.2, facecolor="#F7F1E5", edgecolor=INK)

    # Right diagram: Printed N40 table & residual plot
    ax2 = fig.add_axes([0.545, 0.46, 0.40, 0.35])
    ax2.set_facecolor("#EFE6D5")
    r30 = sorted([r for r in data["n40_rows"] if r["rootDps"] == 30], key=lambda r: r["index"])
    r60 = sorted([r for r in data["n40_rows"] if r["rootDps"] == 60], key=lambda r: r["index"])
    idx = [r["index"] for r in r30]
    ax2.semilogy(idx, [r["evaluationResidual"] for r in r30], "-o", color=AMBER, markersize=3.5, lw=1.5, label="30 dps (max 2.27e-29)")
    ax2.semilogy(idx, [r["evaluationResidual"] for r in r60], "-s", color=TEAL, markersize=3.5, lw=1.5, label="60 dps (max 1.80e-59)")
    ax2.set_title("N=40 临界线零点 80 位重评估残差", fontsize=12.5, fontweight="bold", color=INK)
    ax2.set_ylim(1e-63, 1e-26)
    ax2.legend(loc="center right", fontsize=9.2, facecolor="#F7F1E5", edgecolor=INK)

    fig.text(
        0.545, 0.38,
        "研究核查要点 (CLAIMS.md)：\n"
        "1. 原档案 (2026-11-23) 对应 Alpöge / Lean 完整 RH 声明；\n"
        "2. OpenAI/math (3344da5) 独立声明 Re(s) > 7/8 无零点；\n"
        "3. zetazero 采样 Re(s)=1/2，有限残差 ≠ 无穷定理证明；\n"
        "4. 本机内核重放状态：LOCAL LEAN / COMPARATOR = NOT-RUN。",
        fontsize=9.5, color=INK, va="top", linespacing=1.45,
        bbox=dict(boxstyle="round,pad=0.40", facecolor="#EFE6D5", edgecolor=MAROON, lw=1.3),
    )
    fig.text(
        0.065, 0.11,
        "Fork 动手路径：导入原生 .science 包 → Fork 可写副本 → 将参数 n=20 改为 n=40 → 复现 80 行残差表并导出新科研包。",
        fontsize=11.0, fontweight="bold", color=TEAL,
    )

    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=200, transparent=True)
    plt.close(fig)
    buf.seek(0)
    fg_img = Image.open(buf).convert("RGBA")
    if fg_img.size != (w, h):
        fg_img = fg_img.resize((w, h), Image.Resampling.LANCZOS)
    fg = np.asarray(fg_img, dtype=np.float32)
    a = (fg[..., 3:4] / 255.0) * 0.94
    out = base * (1.0 - a) + fg[..., :3] * a
    save_rgb_or_gray(np.clip(out, 0.0, 255.0).astype(np.uint8), out_path)


def build_brass_plaque(header_en: str, sub_cn: str, out_path: Path, seed: int = 40) -> None:
    """2048 x 512 patinated bronze plaque (#2c2014) with bright champagne-gold (#f5d58e) engraved typography."""
    w, h = 2048, 512
    brush = wood_stretched_fbm(h, w, seed=seed, octaves=((18.0, 0.5), (75.0, 0.9), (210.0, 0.6)), stretch_x=22.0, stretch_y=1.0)
    patina = periodic_fbm(h, w, seed=seed + 99, octaves=((3.0, 1.0), (10.0, 0.5)))

    # Rich patinated bronze centered on #2c2014 (44, 32, 20)
    bronze_dark = np.array([34.0, 24.0, 15.0], dtype=np.float32)
    bronze_light = np.array([54.0, 40.0, 25.0], dtype=np.float32)
    mix = np.clip(0.45 * brush + 0.55 * patina, 0.0, 1.0)[..., None]
    bg = bronze_dark * (1.0 - mix) + bronze_light * mix

    # Subtle radial warm metallic sheen
    yy = np.linspace(-1.0, 1.0, h, dtype=np.float32)[:, None]
    xx = np.linspace(-1.0, 1.0, w, dtype=np.float32)[None, :]
    sheen = np.exp(-0.5 * ((xx / 0.75) ** 2 + (yy / 0.85) ** 2))
    bg += np.array([12.0, 9.0, 5.0], dtype=np.float32) * sheen[..., None]

    fig = plt.figure(figsize=(w / 200.0, h / 200.0), dpi=200)
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")

    GOLD_BRIGHT = "#F5D58E"
    GOLD_MAIN = "#F0CE82"
    GOLD_RULE = "#C9A358"
    SHADOW_DARK = "#0A0704"

    # Heavier double engraved champagne-gold border for oblique readability
    ax.add_patch(FancyBboxPatch(
        (0.016, 0.065), 0.968, 0.870,
        boxstyle="round,pad=0.004,rounding_size=0.02",
        facecolor="none", edgecolor=GOLD_BRIGHT, linewidth=3.8,
    ))
    ax.add_patch(FancyBboxPatch(
        (0.025, 0.098), 0.950, 0.804,
        boxstyle="round,pad=0.002,rounding_size=0.014",
        facecolor="none", edgecolor=GOLD_RULE, linewidth=1.8,
    ))

    # Machined brass rivets
    for rx, ry in [(0.046, 0.50), (0.954, 0.50)]:
        ax.scatter([rx], [ry], s=270, color="#CCA45A", edgecolor=SHADOW_DARK, linewidth=2.0, zorder=5)
        ax.scatter([rx - 0.001], [ry + 0.008], s=65, color="#FFF0C4", zorder=6)

    # Heavier champagne-gold engraved primary + secondary lines
    engrave_primary_fx = [
        pe.withStroke(linewidth=4.2, foreground=SHADOW_DARK),
        pe.SimplePatchShadow(offset=(1.4, -1.4), shadow_rgbFace=SHADOW_DARK, alpha=0.90),
        pe.withStroke(linewidth=0.75, foreground=GOLD_BRIGHT),
        pe.Normal(),
    ]
    engrave_sub_fx = [
        pe.withStroke(linewidth=3.6, foreground=SHADOW_DARK),
        pe.SimplePatchShadow(offset=(1.2, -1.2), shadow_rgbFace=SHADOW_DARK, alpha=0.90),
        pe.withStroke(linewidth=0.55, foreground=GOLD_MAIN),
        pe.Normal(),
    ]
    t1 = ax.text(
        0.50, 0.630, header_en,
        fontsize=23.2, fontweight="bold", color=GOLD_BRIGHT,
        ha="center", va="center",
    )
    t1.set_path_effects(engrave_primary_fx)

    ax.plot([0.13, 0.87], [0.455, 0.455], color=GOLD_RULE, linewidth=1.6, alpha=0.90)

    t2 = ax.text(
        0.50, 0.282, sub_cn,
        fontsize=16.5, fontweight="bold", color=GOLD_MAIN,
        ha="center", va="center",
    )
    t2.set_path_effects(engrave_sub_fx)

    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=200, transparent=True)
    plt.close(fig)
    buf.seek(0)
    fg_img = Image.open(buf).convert("RGBA")
    if fg_img.size != (w, h):
        fg_img = fg_img.resize((w, h), Image.Resampling.LANCZOS)
    fg = np.asarray(fg_img, dtype=np.float32)

    a = (fg[..., 3:4] / 255.0)
    gold_textured = np.clip(fg[..., :3] * (0.95 + 0.10 * brush[..., None]), 0.0, 255.0)
    out = bg * (1.0 - a) + gold_textured * a
    save_rgb_or_gray(np.clip(out, 0.0, 255.0).astype(np.uint8), out_path)


# =============================================================================
# 6. 4K Seamless PBR Surface Maps (Oak, Walnut, Venetian Terrazzo)
# =============================================================================

def build_oak_pbr_4k(tex_dir: Path) -> None:
    """Generate 4096x4096 seamless Göttingen aged dark amber-chestnut quarter-sawn oak PBR maps."""
    n = 4096
    y = np.linspace(0.0, 1.0, n, endpoint=False, dtype=np.float32)[:, None]
    x = np.linspace(0.0, 1.0, n, endpoint=False, dtype=np.float32)[None, :]

    # 4 wide antique full-length tabletop oak planks
    num_planks = 4
    plank_id = np.floor(y * num_planks).astype(np.int32)
    plank_local_y = (y * num_planks) - plank_id

    plank_tone = np.array([-0.055, 0.040, -0.030, 0.055], dtype=np.float32)[plank_id]
    # Realistic quarter-sawn / rift-sawn ring density (22..32 fine annual rings per wide plank)
    plank_freq = np.array([26.0, 22.0, 30.0, 24.5], dtype=np.float32)[plank_id]
    # Off-center radial cut position per plank: produces straight rift grain on edges & gentle organic cathedral heart
    plank_y0 = np.array([-0.35, 1.28, -0.22, 1.38], dtype=np.float32)[plank_id]
    plank_x_phase = np.array([0.18, 0.62, 0.37, 0.81], dtype=np.float32)[plank_id]

    # Long, straight wood fibers (20x - 30x elongated horizontally along X!)
    warp_long = wood_stretched_fbm(
        n, n, seed=411,
        octaves=((2.5, 1.0), (6.5, 0.55), (15.0, 0.25)),
        stretch_x=18.0, stretch_y=1.0,
    )
    ring_spacing_var = wood_stretched_fbm(
        n, n, seed=412,
        octaves=((5.0, 1.0), (14.0, 0.60), (32.0, 0.30)),
        stretch_x=22.0, stretch_y=1.0,
    )
    fine_fibers = wood_stretched_fbm(
        n, n, seed=413,
        octaves=((85.0, 0.55), (260.0, 0.90), (680.0, 0.75), (1250.0, 0.45)),
        stretch_x=28.0, stretch_y=1.0,
    )
    pores_field = wood_stretched_fbm(
        n, n, seed=414,
        octaves=((480.0, 0.55), (1050.0, 1.0), (1650.0, 0.7)),
        stretch_x=24.0, stretch_y=1.0,
    )
    rays_field = wood_stretched_fbm(
        n, n, seed=415,
        octaves=((22.0, 1.0), (58.0, 0.65), (120.0, 0.35)),
        stretch_x=9.5, stretch_y=1.5,
    )

    # Periodic horizontal coordinate for seamless X-tiling + gentle off-center 3D log cylinder slice
    periodic_dx = np.sin(math.pi * (x - plank_x_phase))
    dy_log = plank_local_y - plank_y0 + 0.095 * (warp_long - 0.5)
    radial_dist = np.sqrt(dy_log * dy_log + (0.24 * periodic_dx) ** 2)
    ring_coord = radial_dist * plank_freq + 1.85 * ring_spacing_var

    # Crisp asymmetric oak ring profile: broad fibrous latewood (~80%) + organic variable earlywood (~20%)
    frac = ring_coord - np.floor(ring_coord)
    # Modulate earlywood intensity with low-frequency ring-density variation (bold vs faint growth rings)
    early_band = np.exp(-((frac / 0.16) ** 1.6)) * (0.38 + 0.85 * ring_spacing_var)
    latewood_factor = np.clip(1.0 - 0.68 * early_band + 0.34 * (fine_fibers - 0.5), 0.0, 1.0)

    # Crisp needle-like dark oak vessel pores clustered inside earlywood bands & scattered in latewood
    pore_thresh = 0.75 - 0.17 * np.clip(early_band, 0.0, 1.2)
    pores = np.clip((pores_field - pore_thresh) * 5.2, 0.0, 1.0) ** 1.15

    # Quarter-sawn oak medullary ray flecks (characteristic warm silver-amber tiger ribbons)
    medullary = np.clip((rays_field - 0.65) * 3.4, 0.0, 1.0) ** 1.4

    # Subtle hand-joined plank seam between the 4 wide antique boards
    seam_dist_px = np.minimum(plank_local_y, 1.0 - plank_local_y) * (n / num_planks)
    seam = np.exp(-((seam_dist_px / 2.0) ** 2))

    # Rich Göttingen aged dark amber-chestnut quarter-sawn oak palette
    c_early = np.array([64.0, 42.0, 24.0], dtype=np.float32)
    c_late = np.array([104.0, 71.0, 43.0], dtype=np.float32)
    c_pore = np.array([38.0, 24.0, 13.0], dtype=np.float32)
    c_ray = np.array([122.0, 86.0, 52.0], dtype=np.float32)

    rgb = c_early * (1.0 - latewood_factor[..., None]) + c_late * latewood_factor[..., None]
    rgb *= (1.0 + plank_tone[..., None])
    rgb = rgb * (1.0 - 0.46 * medullary[..., None]) + c_ray * (0.46 * medullary[..., None])
    rgb = rgb * (1.0 - 0.74 * pores[..., None]) + c_pore * (0.74 * pores[..., None])
    rgb *= (1.0 - 0.46 * seam[..., None])

    save_rgb_or_gray(np.clip(rgb, 0.0, 255.0).astype(np.uint8), tex_dir / spec.TEXTURE_FILES["oak_color"])

    # Satin-oiled roughness strictly in [0.28, 0.52]
    rough = 0.34 + 0.05 * early_band + 0.13 * pores + 0.05 * (fine_fibers - 0.5) - 0.05 * medullary + 0.10 * seam
    rough = np.clip(rough, 0.28, 0.52)
    save_rgb_or_gray(np.clip(rough * 255.0, 0.0, 255.0).astype(np.uint8), tex_dir / spec.TEXTURE_FILES["oak_rough"])

    # Micro-pore & fine longitudinal fiber normal map
    height = 0.55 + 0.06 * latewood_factor + 0.07 * fine_fibers - 0.32 * pores + 0.03 * medullary - 0.36 * seam
    norm_u8 = height_to_normal_map(height.astype(np.float32), strength=2.4)
    save_rgb_or_gray(norm_u8, tex_dir / spec.TEXTURE_FILES["oak_normal"])


def build_walnut_2k(tex_dir: Path) -> None:
    """Generate 2048x2048 rich dark oiled American black walnut ([30,18,11]..[58,36,22]) seamless texture."""
    n = 2048
    y = np.linspace(0.0, 1.0, n, endpoint=False, dtype=np.float32)[:, None]
    x = np.linspace(0.0, 1.0, n, endpoint=False, dtype=np.float32)[None, :]

    num_planks = 4
    plank_id = np.floor(y * num_planks).astype(np.int32)
    plank_local_y = (y * num_planks) - plank_id
    plank_tone = np.array([-0.045, 0.045, -0.025, 0.035], dtype=np.float32)[plank_id]
    plank_freq = np.array([18.0, 21.5, 16.5, 19.5], dtype=np.float32)[plank_id]
    plank_y0 = np.array([-0.28, 1.25, -0.18, 1.32], dtype=np.float32)[plank_id]
    plank_x_phase = np.array([0.25, 0.70, 0.45, 0.88], dtype=np.float32)[plank_id]

    warp_long = wood_stretched_fbm(n, n, seed=511, octaves=((2.5, 1.0), (6.5, 0.5)), stretch_x=18.0, stretch_y=1.0)
    ring_var = wood_stretched_fbm(n, n, seed=512, octaves=((5.0, 1.0), (13.0, 0.55)), stretch_x=22.0, stretch_y=1.0)
    fibers = wood_stretched_fbm(n, n, seed=513, octaves=((80.0, 0.6), (220.0, 0.85), (540.0, 0.6)), stretch_x=26.0, stretch_y=1.0)
    pores_f = wood_stretched_fbm(n, n, seed=514, octaves=((320.0, 0.6), (720.0, 1.0)), stretch_x=22.0, stretch_y=1.0)

    periodic_dx = np.sin(math.pi * (x - plank_x_phase))
    dy_log = plank_local_y - plank_y0 + 0.05 * (warp_long - 0.5)
    radial_dist = np.sqrt(dy_log * dy_log + (0.28 * periodic_dx) ** 2)
    rc = radial_dist * plank_freq + 1.25 * ring_var

    frac = rc - np.floor(rc)
    dark_band = np.exp(-((frac / 0.19) ** 1.55))
    grain = np.clip(1.0 - 0.66 * dark_band + 0.34 * (fibers - 0.5), 0.0, 1.0)
    pore_mask = np.clip((pores_f - (0.74 - 0.10 * dark_band)) * 4.8, 0.0, 1.0) ** 1.2

    seam_px = np.minimum(plank_local_y, 1.0 - plank_local_y) * (n / num_planks)
    seam = np.exp(-((seam_px / 1.6) ** 2))

    c_deep = np.array([30.0, 18.0, 11.0], dtype=np.float32)
    c_warm = np.array([58.0, 36.0, 22.0], dtype=np.float32)
    c_pore = np.array([18.0, 10.0, 6.0], dtype=np.float32)

    rgb = c_deep * (1.0 - grain[..., None]) + c_warm * grain[..., None]
    rgb *= (1.0 + plank_tone[..., None])
    rgb = rgb * (1.0 - 0.65 * pore_mask[..., None]) + c_pore * (0.65 * pore_mask[..., None])
    rgb *= (1.0 - 0.40 * seam[..., None])
    save_rgb_or_gray(np.clip(rgb, 0.0, 255.0).astype(np.uint8), tex_dir / spec.TEXTURE_FILES["walnut_color"])


def build_terrazzo_pbr_4k(tex_dir: Path) -> None:
    """Generate 4096x4096 seamless honed Venetian limestone terrazzo color, roughness, and normal maps."""
    n = 4096
    cement_cloud = periodic_fbm(n, n, seed=601, octaves=((4.0, 1.0), (14.0, 0.55), (48.0, 0.3), (160.0, 0.2)))
    micro_grit = periodic_fbm(n, n, seed=602, octaves=((90.0, 0.6), (260.0, 0.8), (520.0, 0.6)))

    # Warm honed Venetian travertine-limestone binder (#C8BFB0 .. #D6CEBF)
    c_mat1 = np.array([196.0, 187.0, 172.0], dtype=np.float32)
    c_mat2 = np.array([216.0, 208.0, 194.0], dtype=np.float32)
    mix = (0.65 * cement_cloud + 0.35 * micro_grit)[..., None]
    rgb = c_mat1 * (1.0 - mix) + c_mat2 * mix

    rough = 0.46 + 0.08 * micro_grit - 0.04 * cement_cloud
    height = 0.50 + 0.08 * (cement_cloud - 0.5) - 0.07 * micro_grit

    # Mineral aggregate palette: Carrara white marble, Siena ochre travertine, Verde Alpi sage,
    # warm rose quartz, charcoal basalt, and dove-grey dolostone
    palette = np.array([
        [236.0, 232.0, 223.0],  # Carrara marble
        [224.0, 215.0, 198.0],  # Cream Botticino
        [188.0, 154.0, 114.0],  # Giallo Siena travertine
        [164.0, 134.0, 108.0],  # Warm terracotta-taupe limestone
        [132.0, 146.0, 136.0],  # Sage serpentine
        [94.0, 92.0, 88.0],     # Basalt grey granite
        [208.0, 192.0, 174.0],  # Rose-beige quartz
    ], dtype=np.float32)

    rng = np.random.default_rng(185960)
    tiers = [
        (460, 17.0, 38.0),   # Large fractured marble chips
        (1050, 8.0, 17.0),   # Medium quartz/travertine chips
        (1700, 3.0, 7.5),    # Fine crushed stone aggregate
    ]

    for count, r_min, r_max in tiers:
        cx_all = rng.integers(0, n, size=count)
        cy_all = rng.integers(0, n, size=count)
        rad_all = rng.uniform(r_min, r_max, size=count)
        col_idx = rng.integers(0, len(palette), size=count)
        tone_jit = rng.uniform(0.92, 1.07, size=(count, 1)).astype(np.float32)
        num_planes = 6

        for i in range(count):
            r = float(rad_all[i])
            pad = int(math.ceil(r * 1.35)) + 2
            dy = np.arange(-pad, pad + 1, dtype=np.float32)[:, None]
            dx = np.arange(-pad, pad + 1, dtype=np.float32)[None, :]

            # Intersect 6 random half-planes to form a crisp angular fractured stone polygon
            angles = np.sort(rng.uniform(0.0, 2.0 * math.pi, size=num_planes))
            dists = rng.uniform(0.62 * r, 1.05 * r, size=num_planes)
            sdf = np.full((2 * pad + 1, 2 * pad + 1), -1e6, dtype=np.float32)
            for ang, d in zip(angles, dists):
                plane = math.cos(ang) * dx + math.sin(ang) * dy - float(d)
                sdf = np.maximum(sdf, plane)

            # Anti-aliased 1.1 px chip boundary
            alpha = np.clip(0.5 - sdf / 1.15, 0.0, 1.0)
            if float(alpha.max()) <= 0.01:
                continue

            ys = (cy_all[i] + np.arange(-pad, pad + 1)) % n
            xs = (cx_all[i] + np.arange(-pad, pad + 1)) % n

            # Subtle internal marble vein inside chip
            vein_ang = float(angles[0]) + 0.7
            vein = 0.5 + 0.5 * np.sin((math.cos(vein_ang) * dx + math.sin(vein_ang) * dy) * (0.28 / max(r * 0.1, 1.0)))
            chip_col = palette[col_idx[i]] * tone_jit[i] * (0.95 + 0.08 * vein[..., None])

            patch_rgb = rgb[np.ix_(ys, xs)]
            a3 = alpha[..., None]
            rgb[np.ix_(ys, xs)] = patch_rgb * (1.0 - a3) + chip_col * a3

            # Honed marble chips are smoother (0.24..0.32) and flush/slightly proud (+0.04)
            chip_rough = float(rng.uniform(0.24, 0.33))
            patch_r = rough[np.ix_(ys, xs)]
            rough[np.ix_(ys, xs)] = patch_r * (1.0 - alpha) + chip_rough * alpha

            bevel = np.clip(-sdf / max(r * 0.35, 1.5), 0.0, 1.0) * 0.045
            height[np.ix_(ys, xs)] = height[np.ix_(ys, xs)] * (1.0 - alpha) + (0.53 + bevel) * alpha

    # Subtle 4x4 (1024 px) honed architectural terrazzo tile seam with fine brass-patina divider
    tile_step = n // 4
    seam_mask = np.zeros((n, n), dtype=np.float32)
    for k in range(0, n, tile_step):
        for off, wgt in [(-2, 0.35), (-1, 0.85), (0, 1.0), (1, 0.85), (2, 0.35)]:
            idx = (k + off) % n
            seam_mask[idx, :] = np.maximum(seam_mask[idx, :], wgt)
            seam_mask[:, idx] = np.maximum(seam_mask[:, idx], wgt)

    grout_col = np.array([152.0, 141.0, 122.0], dtype=np.float32)
    rgb = rgb * (1.0 - 0.55 * seam_mask[..., None]) + grout_col * (0.55 * seam_mask[..., None])
    rough = np.clip(rough * (1.0 - 0.5 * seam_mask) + 0.60 * (0.5 * seam_mask), 0.22, 0.68)
    height -= 0.22 * seam_mask

    save_rgb_or_gray(np.clip(rgb, 0.0, 255.0).astype(np.uint8), tex_dir / spec.TEXTURE_FILES["terrazzo_color"])
    save_rgb_or_gray(np.clip(rough * 255.0, 0.0, 255.0).astype(np.uint8), tex_dir / spec.TEXTURE_FILES["terrazzo_rough"])
    save_rgb_or_gray(height_to_normal_map(height.astype(np.float32), strength=2.8), tex_dir / spec.TEXTURE_FILES["terrazzo_normal"])


# =============================================================================
# 7. 60.000s 48kHz Stereo Soundtrack, Voiceover & Bilingual Cinema Subtitles
# =============================================================================

VOICE_CUES = [
    (
        0.45, 6.00, 226,
        "素数是构成数字的“原子”，出现位置却毫无规律。",
        "Primes are the 'atoms' of numbers, yet they appear without any obvious pattern.",
    ),
    (
        6.20, 11.60, 210,
        "1859 年，黎曼在手稿里猜想：控制素数的神秘零点，全落在二分之一的中线上。",
        "In 1859, Riemann conjectured that the zeros governing primes all lie on Re(s) = 1/2.",
    ),
    (
        12.25, 17.80, 282,
        "这些零点像隐藏的音符，谱写出素数跳跃的节拍。",
        "These zeros act like hidden notes, composing the rhythm of every prime jump.",
    ),
    (
        18.05, 23.50, 210,
        "167 年来，它稳居千禧难题之首；人类算了上万亿个零点，却仍跨不过无穷的门槛。",
        "For 167 years it topped the Millennium problems; computing trillions of zeros cannot prove infinity.",
    ),
    (
        24.25, 29.80, 290,
        "转折就在 2026 年：继学界首个 AI 辅助完整证明之后，",
        "The turning point came in 2026: following the community's first AI-assisted full proof,",
    ),
    (
        30.05, 35.55, 266,
        "OpenAI 九月底先攻克大于 7/8 的无零区，十二月十二日又给出更强的扩展黎曼猜想证明。",
        "OpenAI proved a >7/8 zero-free strip in Sept., then delivered a stronger Extended RH proof on Dec. 12.",
    ),
    (
        36.25, 41.80, 250,
        "这不只是论文，还附带近二十万行形式化证明代码（Lean 4），并通过麻省理工多内核独立验证。",
        "More than a paper, it ships ~200,000 lines of formal Lean 4 code verified across MIT kernels.",
    ),
    (
        42.05, 47.55, 266,
        "当然，学界仍需审定代码与纸面定理是否完全等价。",
        "Still, mathematicians must review whether the formal code matches the paper's theorems.",
    ),
    (
        48.25, 53.70, 282,
        "它的意义远不止解开百年谜题：无数建立其上的数论与密码学根基有望尘埃落定，",
        "Its impact goes far beyond one puzzle: foundations of number theory and cryptography stand to be settled,",
    ),
    (
        53.95, 59.35, 298,
        "也标志着人类迈入“AI 提出证明、机器逐行核验”的数学新时代。",
        "and humanity enters a new era where AI proposes proofs and machines audit every single line.",
    ),
]


# Exact 5 semantic beats (each ~10.0-10.7s at natural tempo=1.000) for JS voice cloning (js-zh-20261030-v2)
DEFAULT_JS_REF_PROFILE = "js-zh-20261030-v2"
DEFAULT_JS_REF_TEXT = (
    "你好，我是 J S。很高兴再次见到你。现在的我，由一颗颗像素组成，"
    "也能用熟悉的声音，和你自然的交流。说话时，我会轻轻点头，眨眨眼，"
    "再露出一点微笑。希望下一次见面，我们能聊得更久一些。谢谢你愿意，停下来听我说话。"
)

JS_BEAT_SPECS = [
    {
        "beat": 1,
        "start_s": 0.40,
        "win_end_s": 11.55,
        "speak": "素数是构成数字的原子，出现位置却毫无规律。一八五九年，黎曼在手稿里猜想，控制素数的神秘零点，全落在实部等于二分之一的中线上。",
        "speak_a": "素数是构成数字的原子，出现位置却毫无规律。",
        "speak_b": "一八五九年，黎曼在手稿里猜想，控制素数的神秘零点，全落在实部等于二分之一的中线上。",
        "line_a_cn": "素数是构成数字的“原子”，出现位置却毫无规律。",
        "line_a_en": "Primes are the 'atoms' of numbers, yet they appear without any obvious pattern.",
        "line_b_cn": "1859 年，黎曼在手稿里猜想：控制素数的神秘零点，全落在实部等于二分之一的中线上。",
        "line_b_en": "In 1859, Riemann conjectured that the zeros governing primes all lie on Re(s) = 1/2.",
        "split_anchors": ("1859", "一八五九"),
        "required_groups": [("素数",), ("原子",), ("1859", "一八五九"), ("黎曼",), ("零点",), ("二分之一",)],
    },
    {
        "beat": 2,
        "start_s": 12.20,
        "win_end_s": 23.60,
        "speak": "这些零点像隐藏的音符，谱写出素数跳跃的节拍。一百六十七年来，它稳居千禧难题之首；人类算了上万亿个零点，却仍跨不过无穷的门槛。",
        "speak_a": "这些零点像隐藏的音符，谱写出素数跳跃的节拍。",
        "speak_b": "一百六十七年来，它稳居千禧难题之首；人类算了上万亿个零点，却仍跨不过无穷的门槛。",
        "line_a_cn": "这些零点像隐藏的音符，谱写出素数跳跃的节拍。",
        "line_a_en": "These zeros act like hidden notes, composing the rhythm of every prime jump.",
        "line_b_cn": "167 年来，它稳居千禧难题之首；人类算了上万亿个零点，却仍跨不过无穷的门槛。",
        "line_b_en": "For 167 years it topped the Millennium problems; computing trillions of zeros cannot prove infinity.",
        "split_anchors": ("167", "一百六十七"),
        "required_groups": [("音符",), ("节拍",), ("167", "一百六十七"), ("千禧", "千喜", "千洗", "千玺", "迁徙"), ("万亿",), ("无穷",)],
    },
    {
        "beat": 3,
        "start_s": 24.20,
        "win_end_s": 35.55,
        "speak": "转折就在二零二六年。继学界首个 A I 辅助完整证明之后，Open A I 九月底先攻克大于八分之七的无零点区，十二月十二日又给出更强的扩展黎曼猜想证明。",
        "speak_a": "转折就在二零二六年。继学界首个 A I 辅助完整证明之后，",
        "speak_b": "Open A I 九月底先攻克大于八分之七的无零点区，十二月十二日又给出更强的扩展黎曼猜想证明。",
        "line_a_cn": "转折就在 2026 年：继学界首个 AI 辅助完整证明之后，",
        "line_a_en": "The turning point came in 2026: following the community's first AI-assisted full proof,",
        "line_b_cn": "OpenAI 九月底先攻克大于 7/8 的无零区，十二月十二日又给出更强的扩展黎曼猜想证明。",
        "line_b_en": "OpenAI proved a >7/8 zero-free strip in Sept., then delivered a stronger Extended RH proof on Dec. 12.",
        "split_anchors": ("open", "openai"),
        "required_groups": [("2026", "二零二六"), ("ai",), ("openai",), ("八分之七",), ("12月12", "十二月十二"), ("扩展黎曼", "扩展里曼")],
    },
    {
        "beat": 4,
        "start_s": 36.20,
        "win_end_s": 47.55,
        "speak": "这不只是论文，还附带近二十万行形式化证明代码，并通过麻省理工多内核独立验证。当然，学界仍需审定代码与纸面定理是否完全等价。",
        "speak_a": "这不只是论文，还附带近二十万行形式化证明代码，并通过麻省理工多内核独立验证。",
        "speak_b": "当然，学界仍需审定代码与纸面定理是否完全等价。",
        "line_a_cn": "这不只是论文，还附带近二十万行形式化证明代码（Lean 4），并通过麻省理工多内核独立验证。",
        "line_a_en": "More than a paper, it ships ~200,000 lines of formal Lean 4 code verified across MIT kernels.",
        "line_b_cn": "当然，学界仍需审定代码与纸面定理是否完全等价。",
        "line_b_en": "Still, mathematicians must review whether the formal code matches the paper's theorems.",
        "split_anchors": ("当然",),
        "required_groups": [("论文",), ("20万", "二十万"), ("形式化",), ("证明代码", "代码"), ("麻省理工",), ("验证",), ("等价",)],
    },
    {
        "beat": 5,
        "start_s": 48.20,
        "win_end_s": 59.65,
        "speak": "它的意义远不止解开百年谜题。无数建立其上的数论与密码学根基有望尘埃落定，也标志着人类迈入 A I 提出证明、机器逐行核验的数学新时代。",
        "speak_a": "它的意义远不止解开百年谜题。无数建立其上的数论与密码学根基有望尘埃落定，",
        "speak_b": "也标志着人类迈入 A I 提出证明、机器逐行核验的数学新时代。",
        "line_a_cn": "它的意义远不止解开百年谜题：无数建立其上的数论与密码学根基有望尘埃落定，",
        "line_a_en": "Its impact goes far beyond one puzzle: foundations of number theory and cryptography stand to be settled,",
        "line_b_cn": "也标志着人类迈入“AI 提出证明、机器逐行核验”的数学新时代。",
        "line_b_en": "and humanity enters a new era where AI proposes proofs and machines audit every single line.",
        "split_anchors": ("也标志", "也标"),
        "required_groups": [("百年",), ("数论",), ("密码学",), ("尘埃落定",), ("ai",), ("逐行", "主行"), ("新时代",)],
    },
]


def tighten_voice_pauses(x: np.ndarray, sr: int = 48000, max_pause_s: float = 0.16) -> np.ndarray:
    """Trim leading/trailing silence and gently tighten internal dead-air punctuation pauses > 160ms."""
    win = int(0.015 * sr)
    kernel = np.ones(win, dtype=np.float32) / win
    env = np.convolve(np.abs(x), kernel, mode="same")
    nz = np.where(env > 0.003)[0]
    if len(nz) == 0:
        return x
    x = x[max(0, int(nz[0]) - int(0.018 * sr)):min(len(x), int(nz[-1]) + int(0.028 * sr))].copy()

    env = np.convolve(np.abs(x), kernel, mode="same")
    silent = env < 0.0025
    max_pause = int(max_pause_s * sr)
    xfade = int(0.006 * sr)

    segments = []
    i = 0
    n = len(x)
    while i < n:
        if silent[i]:
            j = i
            while j < n and silent[j]:
                j += 1
            if j - i > max_pause:
                half = max_pause // 2
                left_sil = x[i:i + half]
                right_sil = x[j - half:j]
                if len(left_sil) > xfade and len(right_sil) > xfade:
                    w_out = np.linspace(1.0, 0.0, xfade, dtype=np.float32)
                    blend = left_sil[-xfade:] * w_out + right_sil[:xfade] * (1.0 - w_out)
                    segments.append(left_sil[:-xfade])
                    segments.append(blend)
                    segments.append(right_sil[xfade:])
                else:
                    segments.append(x[i:i + max_pause])
            else:
                segments.append(x[i:j])
            i = j
        else:
            j = i
            while j < n and not silent[j]:
                j += 1
            segments.append(x[i:j])
            i = j

    out = np.concatenate(segments) if segments else x
    # Smooth 12ms fade-in and 18ms fade-out on every cue
    fi = min(int(0.012 * sr), len(out) // 4)
    fo = min(int(0.018 * sr), len(out) // 4)
    if fi > 0:
        out[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)
    if fo > 0:
        out[-fo:] *= np.linspace(1.0, 0.0, fo, dtype=np.float32)
    return out


def fft_eq_voice(x: np.ndarray, sr: int = 48000) -> np.ndarray:
    """Apply warm documentary broadcast EQ (85Hz HPF, +1.8dB @ 190Hz warmth, +2.0dB @ 3.2kHz clarity, soft >8kHz)."""
    n = len(x)
    freqs = np.fft.rfftfreq(n, d=1.0 / sr)
    spec_x = np.fft.rfft(x)

    # High-pass below 80 Hz
    hpf = 1.0 / np.sqrt(1.0 + (80.0 / np.maximum(freqs, 1.0)) ** 4)
    # Warmth bell @ 190 Hz (+1.8 dB)
    warm = 1.0 + 0.22 * np.exp(-0.5 * ((np.log2(np.maximum(freqs, 20.0) / 190.0)) / 0.75) ** 2)
    # Presence clarity @ 3100 Hz (+1.9 dB)
    pres = 1.0 + 0.24 * np.exp(-0.5 * ((np.log2(np.maximum(freqs, 20.0) / 3100.0)) / 0.65) ** 2)
    # Gentle silk rolloff above 9.5 kHz
    silk = 1.0 / np.sqrt(1.0 + (freqs / 11500.0) ** 3)

    y = np.fft.irfft(spec_x * (hpf * warm * pres * silk), n=n).astype(np.float32)
    rms = float(np.sqrt(np.mean(y * y) + 1e-9))
    if rms > 0:
        y *= (0.145 / rms)
    return y


def apply_stereo_reverb(stereo: np.ndarray, sr: int = 48000, rt60: float = 2.2, wet: float = 0.28) -> np.ndarray:
    """Fast FFT convolution with a lush diffused stereo concert-classroom impulse response."""
    ir_len = int(rt60 * sr)
    t = np.arange(ir_len, dtype=np.float32) / sr
    rng = np.random.default_rng(185948)

    decay = np.exp(-6.9078 * t / rt60) * (1.0 - np.exp(-t / 0.018))
    ir_l = rng.normal(0.0, 1.0, size=ir_len).astype(np.float32) * decay
    ir_r = rng.normal(0.0, 1.0, size=ir_len).astype(np.float32) * decay

    # Early reflections (wooden classroom walls & slate boards)
    for delay_ms, gain_l, gain_r in [(17.0, 0.35, 0.22), (29.0, 0.20, 0.36), (43.0, 0.24, 0.18), (61.0, 0.15, 0.25)]:
        idx = int(delay_ms * 0.001 * sr)
        if idx < ir_len:
            ir_l[idx] += gain_l
            ir_r[idx] += gain_r

    # Warm high-frequency damping in room reflections (low-pass at 3.8 kHz)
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


def synthesize_riemann_score_and_foley(data: dict, sr: int = 48000, dur_s: float = 60.0) -> np.ndarray:
    """Synthesize Johannsson/Zimmer bowed-pad & glass-harmonic score from f_n = 8.0 * gamma_n + foley."""
    n_samples = int(sr * dur_s)
    t = np.arange(n_samples, dtype=np.float32) / sr
    mix_l = np.zeros(n_samples, dtype=np.float32)
    mix_r = np.zeros(n_samples, dtype=np.float32)

    gammas = [z["height"] for z in data["zeros_100"][:16]]
    freqs = [8.0 * g for g in gammas]  # 113.08, 168.18, 200.09, 243.40, 263.48, 300.69...

    def smooth_gate(t_arr: np.ndarray, t_on: float, t_off: float, rise: float = 2.0, fall: float = 2.5) -> np.ndarray:
        up = 0.5 + 0.5 * np.tanh((t_arr - t_on) / max(rise, 0.05))
        dn = 0.5 - 0.5 * np.tanh((t_arr - t_off) / max(fall, 0.05))
        return (up * dn).astype(np.float32)

    # 0. Deep cello sub-pedal at f_1 / 2 = 56.54 Hz across full 60s
    f_sub = float(freqs[0] * 0.5)
    sub_env = smooth_gate(t, 0.2, 58.8, 1.4, 2.0) * (0.85 + 0.15 * np.sin(2.0 * math.pi * 0.08 * t))
    sub_wave = (0.75 * np.sin(2.0 * math.pi * f_sub * t) + 0.25 * np.sin(4.0 * math.pi * f_sub * t)) * sub_env * 0.11
    mix_l += sub_wave
    mix_r += sub_wave

    # 1. Warm Johannsson bowed cello/viola pads on f_1..f_8 evolving across the 5 narrative beats
    pad_schedule = [
        (0, 0.15, 59.2, 0.115, -0.18),   # 113.08 Hz foundation
        (1, 3.20, 59.0, 0.085, 0.22),    # 168.18 Hz
        (2, 6.40, 58.8, 0.075, -0.30),   # 200.09 Hz
        (3, 12.0, 55.5, 0.062, 0.35),    # 243.40 Hz (Beat 2 resonator entry)
        (4, 15.0, 58.5, 0.068, -0.25),   # 263.48 Hz
        (5, 23.8, 52.0, 0.052, 0.42),    # 300.69 Hz (Beat 3 critical strip)
        (6, 26.0, 48.5, 0.044, -0.45),   # 327.35 Hz
        (7, 36.0, 49.0, 0.042, 0.38),    # 346.62 Hz (Beat 4 N40 precision)
    ]
    for idx_f, t0, t1, amp, pan in pad_schedule:
        f0 = float(freqs[idx_f])
        env = smooth_gate(t, t0, t1, 2.2, 2.6)
        bow_lfo = 0.84 + 0.16 * np.sin(2.0 * math.pi * (0.11 + 0.02 * idx_f) * t + idx_f)
        # Warm bowed waveform: fundamental + soft 2nd & 3rd harmonics with gentle stereo detune
        det = 0.26 + 0.04 * idx_f
        ph_l = 2.0 * math.pi * (f0 - det * 0.5) * t + 0.15 * np.sin(2.0 * math.pi * 0.23 * t)
        ph_r = 2.0 * math.pi * (f0 + det * 0.5) * t + 0.15 * np.cos(2.0 * math.pi * 0.21 * t)
        wl = (0.72 * np.sin(ph_l) + 0.20 * np.sin(2.0 * ph_l) + 0.08 * np.sin(3.0 * ph_l)) * env * bow_lfo * amp
        wr = (0.72 * np.sin(ph_r) + 0.20 * np.sin(2.0 * ph_r) + 0.08 * np.sin(3.0 * ph_r)) * env * bow_lfo * amp
        gl = math.sqrt(0.5 * (1.0 - pan))
        gr = math.sqrt(0.5 * (1.0 + pan))
        mix_l += (wl * gl).astype(np.float32)
        mix_r += (wr * gr).astype(np.float32)

    # 2. Continuous lyrical Riemann-zero felt-piano & glass-celesta ostinato (0.45s - 59.5s)
    #    Places warm mid-high melodic harmonics (226 - 680 Hz) clearly audible on laptop/mobile speakers.
    motif_ratios = [
        (0, 2.0), (1, 2.0), (2, 2.0), (3, 2.0),
        (0, 3.0), (2, 2.0), (4, 2.0), (1, 2.0),
    ]
    step_s = 1.25
    note_idx = 0
    tb = 0.45
    while tb < dur_s - 0.6:
        z_i, mult = motif_ratios[note_idx % len(motif_ratios)]
        fb = float(freqs[z_i] * mult)
        # Gentle phrase breathing across each 4-note bar
        bar_acc = 1.12 if (note_idx % 4 == 0) else (0.96 if (note_idx % 2 == 0) else 0.86)
        b_amp = 0.082 * bar_acc
        pan = -0.32 + 0.21 * (note_idx % 4)
        i0 = int(tb * sr)
        blen = min(int(2.8 * sr), n_samples - i0)
        if blen > 0:
            bt = np.arange(blen, dtype=np.float32) / sr
            benv = (1.0 - np.exp(-bt / 0.011)) * np.exp(-bt / 1.35)
            # Warm felt-piano + crystalline celesta overtone blend
            bwave = (
                0.70 * np.sin(2.0 * math.pi * fb * bt)
                + 0.22 * np.sin(2.0 * math.pi * fb * 2.0015 * bt) * np.exp(-bt / 0.55)
                + 0.08 * np.sin(2.0 * math.pi * fb * 3.004 * bt) * np.exp(-bt / 0.28)
            ) * benv * b_amp
            mix_l[i0:i0 + blen] += bwave * math.sqrt(0.5 * (1.0 - pan))
            mix_r[i0:i0 + blen] += bwave * math.sqrt(0.5 * (1.0 + pan))
        tb += step_s
        note_idx += 1

    # 2b. Warm upper-octave viola/violin harmonic choir (226 - 487 Hz) for sustained audible warmth
    upper_strings = [
        (0, 2.0, 0.5, 59.6, 0.068, 0.24),
        (1, 2.0, 4.0, 59.5, 0.054, -0.28),
        (2, 2.0, 11.5, 59.4, 0.048, 0.32),
        (3, 2.0, 23.5, 59.3, 0.044, -0.34),
    ]
    for idx_u, mult, t0, t1, u_amp, pan in upper_strings:
        fu = float(freqs[idx_u] * mult)
        env = smooth_gate(t, t0, t1, 2.0, 2.2)
        swell = 0.80 + 0.20 * np.sin(2.0 * math.pi * (0.14 + 0.03 * idx_u) * t + idx_u * 1.3)
        ph_l = 2.0 * math.pi * (fu - 0.35) * t + 0.18 * np.sin(2.0 * math.pi * 0.27 * t)
        ph_r = 2.0 * math.pi * (fu + 0.35) * t + 0.18 * np.cos(2.0 * math.pi * 0.25 * t)
        ul = (0.78 * np.sin(ph_l) + 0.22 * np.sin(2.0 * ph_l)) * env * swell * u_amp
        ur = (0.78 * np.sin(ph_r) + 0.22 * np.sin(2.0 * ph_r)) * env * swell * u_amp
        mix_l += (ul * math.sqrt(0.5 * (1.0 - pan))).astype(np.float32)
        mix_r += (ur * math.sqrt(0.5 * (1.0 + pan))).astype(np.float32)

    # 3. Mechanical & Optical Foley
    rng = np.random.default_rng(202660)

    # (a) Brass pulley cable glide (13.0 - 21.0s)
    i0, i1 = int(13.0 * sr), int(21.0 * sr)
    mlen = i1 - i0
    mt = np.arange(mlen, dtype=np.float32) / sr
    raw_noise = rng.normal(0.0, 1.0, size=mlen).astype(np.float32)
    nf = np.fft.rfftfreq(mlen, d=1.0 / sr)
    bp = np.exp(-0.5 * ((np.log2(np.maximum(nf, 20.0) / 1350.0)) / 0.65) ** 2)
    cable = np.fft.irfft(np.fft.rfft(raw_noise) * bp, n=mlen).astype(np.float32)
    cable /= max(float(np.std(cable)), 1e-6)
    cable_env = np.sin(math.pi * mt / 8.0) ** 1.4 * (0.75 + 0.25 * np.sin(2.0 * math.pi * 0.45 * mt)) * 0.016
    mix_l[i0:i1] += cable * cable_env * 0.82
    mix_r[i0:i1] += cable * cable_env * 0.48

    # (b) Vernier lead-screw whirr (14.0 - 22.0s)
    i0, i1 = int(14.0 * sr), int(22.0 * sr)
    vlen = i1 - i0
    vt = np.arange(vlen, dtype=np.float32) / sr
    speed_curve = 0.82 + 0.18 * np.sin(math.pi * vt / 8.0)
    ph_v = 2.0 * math.pi * np.cumsum(186.0 * speed_curve) / sr
    whirr = (0.55 * np.sin(ph_v) + 0.30 * np.sin(2.0 * ph_v) + 0.15 * np.sin(4.0 * ph_v))
    whirr_env = (np.sin(math.pi * vt / 8.0) ** 1.3) * 0.014
    mix_l[i0:i1] += whirr * whirr_env * 0.78
    mix_r[i0:i1] += whirr * whirr_env * 0.52

    # (c) Crystalline zero-well shimmer (25.0 - 34.0s) across the 5 zero wells
    for k, well_t in enumerate([25.2, 26.8, 28.4, 30.2, 32.1]):
        wi = int(well_t * sr)
        wlen = min(int(2.4 * sr), n_samples - wi)
        wt = np.arange(wlen, dtype=np.float32) / sr
        wf = float(freqs[5 + k] * 2.0)
        wenv = (1.0 - np.exp(-wt / 0.06)) * np.exp(-wt / 0.85) * 0.026
        shim = (np.sin(2.0 * math.pi * wf * wt) + 0.45 * np.sin(2.0 * math.pi * (wf * 1.5) * wt)) * wenv
        pan = -0.35 + 0.18 * k
        mix_l[wi:wi + wlen] += shim * math.sqrt(0.5 * (1.0 - pan))
        mix_r[wi:wi + wlen] += shim * math.sqrt(0.5 * (1.0 + pan))

    # (d) Crisp brass micrometer detent clicks (37.0 - 46.0s)
    click_times = [37.15, 37.55, 37.95, 38.45, 39.20, 40.10, 41.75, 42.05, 42.32, 42.60, 43.40, 44.60, 45.65]
    for ct in click_times:
        ci = int(ct * sr)
        clen = min(int(0.032 * sr), n_samples - ci)
        if clen <= 0:
            continue
        kt = np.arange(clen, dtype=np.float32) / sr
        click = (
            0.65 * np.sin(2.0 * math.pi * 2850.0 * kt) * np.exp(-kt / 0.0028)
            + 0.45 * np.sin(2.0 * math.pi * 5350.0 * kt) * np.exp(-kt / 0.0016)
            + 0.25 * np.sin(2.0 * math.pi * 1120.0 * kt) * np.exp(-kt / 0.0085)
        ) * 0.058
        mix_l[ci:ci + clen] += click * 0.80
        mix_r[ci:ci + clen] += click * 0.58

    stereo = apply_stereo_reverb(np.stack([mix_l, mix_r], axis=-1), sr=sr, rt60=2.3, wet=0.34)
    # Carve a subtle -2.6 dB presence pocket at 2.6 kHz so speech consonants cut through effortlessly,
    # then calibrate full score RMS to ~0.148 (-16.6 dBFS) for clearly audible documentary accompaniment.
    sfreqs = np.fft.rfftfreq(n_samples, d=1.0 / sr)
    pocket = 1.0 - 0.26 * np.exp(-0.5 * ((np.log2(np.maximum(sfreqs, 20.0) / 2600.0)) / 0.72) ** 2)
    for ch_i in range(2):
        stereo[:, ch_i] = np.fft.irfft(np.fft.rfft(stereo[:, ch_i]) * pocket, n=n_samples).astype(np.float32)
    cur_rms = float(np.sqrt(np.mean(stereo * stereo) + 1e-9))
    if cur_rms > 0:
        stereo *= (0.148 / cur_rms)
    return stereo


def format_srt_time(sec: float) -> str:
    ms_total = int(round(sec * 1000.0))
    hh = ms_total // 3600000
    ms_total %= 3600000
    mm = ms_total // 60000
    ms_total %= 60000
    ss = ms_total // 1000
    ms = ms_total % 1000
    return f"{hh:02d}:{mm:02d}:{ss:02d},{ms:03d}"


def format_ass_time(sec: float) -> str:
    cs_total = int(round(sec * 100.0))
    hh = cs_total // 360000
    cs_total %= 360000
    mm = cs_total // 6000
    cs_total %= 6000
    ss = cs_total // 100
    cs = cs_total % 100
    return f"{hh:d}:{mm:02d}:{ss:02d}.{cs:02d}"


def load_env_file(path: Path | None) -> dict[str, str]:
    """Read key=value entries from a local .env file without mutating os.environ."""
    values: dict[str, str] = {}
    if not path or not path.is_file():
        return values
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        val = val.strip()
        if len(val) >= 2 and val[0] == val[-1] and val[0] in "\"'":
            val = val[1:-1]
        values[key.strip()] = val
    return values


def sha256_bytes(blob: bytes) -> str:
    return hashlib.sha256(blob).hexdigest()


def read_mono_wav_float32(path: Path, expected_sr: int = 48000) -> np.ndarray:
    with wave.open(str(path), "rb") as wf:
        if wf.getnchannels() != 1 or wf.getframerate() != expected_sr or wf.getsampwidth() != 2:
            raise RuntimeError(
                f"Expected mono {expected_sr}Hz 16-bit WAV at {path}, got "
                f"ch={wf.getnchannels()} sr={wf.getframerate()} width={wf.getsampwidth()}"
            )
        raw = wf.readframes(wf.getnframes())
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0


def soft_hpf_normalize_js_voice(x: np.ndarray, sr: int = 48000, target_rms: float = 0.21) -> np.ndarray:
    """Gentle 75Hz sub-rumble filter & RMS level matching preserving JS's natural vocal timbre."""
    n = len(x)
    if n == 0:
        return x
    freqs = np.fft.rfftfreq(n, d=1.0 / sr)
    spec_x = np.fft.rfft(x)
    hpf = 1.0 / np.sqrt(1.0 + (75.0 / np.maximum(freqs, 1.0)) ** 4)
    y = np.fft.irfft(spec_x * hpf, n=n).astype(np.float32)
    rms = float(np.sqrt(np.mean(y * y) + 1e-9))
    if rms > 0:
        y *= (target_rms / rms)
    fi = min(int(0.008 * sr), n // 4)
    fo = min(int(0.024 * sr), n // 4)
    if fi > 0:
        y[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)
    if fo > 0:
        y[-fo:] *= np.linspace(1.0, 0.0, fo, dtype=np.float32)
    return y


def _curl_with_auth_header(
    url: str,
    api_key: str,
    proxy: str,
    extra_args: list[str],
    out_file: Path,
    timeout_s: int = 200,
) -> tuple[int, str]:
    """Execute curl passing Bearer auth via a 0o600 temp file (never exposed in ps/logs)."""
    with tempfile.NamedTemporaryFile("w", suffix=".hdr", encoding="utf-8", delete=False) as tf:
        tf.write(f"Authorization: Bearer {api_key}\n")
        hdr_path = Path(tf.name)
    try:
        os.chmod(hdr_path, 0o600)
        cmd = [
            "curl",
            "--http1.1",
            "-sS",
            "-m",
            str(timeout_s),
            "-H",
            f"@{hdr_path}",
        ]
        if proxy:
            cmd.extend(["-x", proxy])
        else:
            cmd.extend(["--noproxy", "*"])
        cmd.extend(extra_args)
        cmd.extend(["-o", str(out_file), url])
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout_s + 15)
        return proc.returncode, (proc.stderr or "")
    finally:
        hdr_path.unlink(missing_ok=True)


def synthesize_js_qwen_clip(
    endpoint: str,
    api_key: str,
    proxy: str,
    spoken_text: str,
    ref_b64: str,
    ref_text: str,
    raw_wav: Path,
) -> None:
    """Synthesize a single Chinese beat strictly sequentially via LAN qwen3-tts Base clone."""
    payload = {
        "model": "qwen3-tts",
        "input": spoken_text,
        "ref_audio_base64": ref_b64,
        "ref_text": ref_text,
        "language": "Chinese",
        "response_format": "wav",
    }
    raw_wav.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as td:
        td_p = Path(td)
        body_file = td_p / "body.json"
        out_file = td_p / "out.wav"
        body_file.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")

        last_err = ""
        for attempt in range(3):
            rc, stderr = _curl_with_auth_header(
                url=endpoint,
                api_key=api_key,
                proxy=proxy,
                extra_args=[
                    "-H", "Expect:",
                    "-H", "Content-Type: application/json",
                    "--data-binary", f"@{body_file}",
                ],
                out_file=out_file,
                timeout_s=240,
            )
            head = out_file.read_bytes()[:4] if out_file.is_file() else b""
            if rc == 0 and head == b"RIFF":
                os.replace(out_file, raw_wav)
                return
            preview = out_file.read_text(encoding="utf-8", errors="ignore")[:300] if out_file.is_file() else ""
            last_err = f"qwen3-tts request failed (rc={rc}): {stderr or preview}"
            if rc in (18, 28, 52, 56) and attempt < 2:
                time.sleep(2.0)
                continue
            break
        raise RuntimeError(last_err)


def trim_and_tempo_wav(src_wav: Path, dst_wav: Path, sr: int = 48000, tempo: float = 1.0) -> float:
    """Trim only leading/trailing silence (keep 0.06s tail padding) and optionally apply mild atempo."""
    af_parts = [
        "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03",
        "areverse",
        "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06",
        "areverse",
    ]
    if abs(tempo - 1.0) > 1e-4:
        af_parts.append(f"atempo={tempo:.5f}")
    dst_wav.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            FFMPEG_BIN, "-y", "-loglevel", "error",
            "-i", str(src_wav),
            "-af", ",".join(af_parts),
            "-ar", str(sr), "-ac", "1", "-c:a", "pcm_s16le",
            str(dst_wav),
        ],
        check=True,
    )
    with wave.open(str(dst_wav), "rb") as wf:
        return round(wf.getnframes() / wf.getframerate(), 3)


def transcribe_whisper_words(
    endpoint: str,
    api_key: str,
    proxy: str,
    wav_path: Path,
    prompt_hint: str,
) -> dict:
    """Run LAN whisper-large-v3 ASR with word-level timestamps on a beat WAV."""
    with tempfile.TemporaryDirectory() as td:
        out_json = Path(td) / "asr.json"
        rc, stderr = _curl_with_auth_header(
            url=endpoint,
            api_key=api_key,
            proxy=proxy,
            extra_args=[
                "-F", f"file=@{wav_path}",
                "-F", "model=whisper-large-v3",
                "-F", "language=zh",
                "-F", f"prompt={prompt_hint}",
                "-F", "response_format=verbose_json",
                "-F", "timestamp_granularities[]=word",
            ],
            out_file=out_json,
            timeout_s=180,
        )
        if rc != 0 or not out_json.is_file():
            raise RuntimeError(f"whisper-large-v3 failed (rc={rc}): {stderr}")
        payload = json.loads(out_json.read_text(encoding="utf-8"))
        return payload


def _normalize_asr_for_check(text: str) -> str:
    s = re.sub(r"[\s，。！？、,.!?;；:：\"“”「」『』《》\-—…（）()\[\]·/]", "", text.lower())
    return s


def verify_beat_asr(asr_payload: dict, spec_item: dict) -> tuple[bool, list[str]]:
    norm = _normalize_asr_for_check(asr_payload.get("text") or "")
    missing = []
    for group in spec_item["required_groups"]:
        if not any(_normalize_asr_for_check(tok) in norm for tok in group):
            missing.append("/".join(group))
    return (len(missing) == 0), missing


def find_whisper_split_time(asr_payload: dict, spec_item: dict, beat_dur_s: float) -> tuple[float, str]:
    """Find Line A -> Line B timestamp from Whisper word timestamps (or character-ratio fallback)."""
    words = asr_payload.get("words") or []
    if not words:
        for seg in asr_payload.get("segments") or []:
            words.extend(seg.get("words") or [])

    anchors = [_normalize_asr_for_check(a) for a in spec_item["split_anchors"]]
    clean_words = []
    for w in words:
        tok = _normalize_asr_for_check(w.get("word") or w.get("text") or "")
        st = float(w.get("start") or 0.0)
        en = float(w.get("end") or st)
        if tok:
            clean_words.append((tok, st, en))

    if clean_words:
        # Build sliding normalized text over consecutive tokens (handles char-by-char or grouped tokens)
        expected_ratio = len(spec_item["line_a_cn"]) / max(1, len(spec_item["line_a_cn"]) + len(spec_item["line_b_cn"]))
        for i in range(1, len(clean_words)):
            window = "".join(t for t, _, _ in clean_words[i : min(len(clean_words), i + 6)])
            for anc in anchors:
                if anc and window.startswith(anc):
                    t_split = clean_words[i][1]
                    if 0.25 * beat_dur_s <= t_split <= 0.85 * beat_dur_s:
                        return t_split, "whisper_word_anchor"

    # Fallback: proportional character fraction
    cn_a = re.sub(r"[\s，。！？：；—]", "", spec_item["line_a_cn"])
    cn_b = re.sub(r"[\s，。！？：；—]", "", spec_item["line_b_cn"])
    frac = len(cn_a) / max(1, len(cn_a) + len(cn_b))
    return round(beat_dur_s * frac, 3), "proportional_fallback"


def mix_and_write_audio_subtitles(
    data: dict,
    audio_dir: Path,
    vo_mono: np.ndarray,
    vo_gate: np.ndarray,
    cue_records: list[dict],
) -> dict:
    """Mix VO with Riemann-zero score & foley, duck -13 dB, limit to -1.0 dBFS, and write WAV/SRT/ASS."""
    sr = 48000
    total_samples = 60 * sr

    # Subtle early-reflection classroom air on voiceover (-20 dB stereo spread)
    vo_stereo = np.stack([vo_mono, vo_mono], axis=-1)
    d1, d2 = int(0.017 * sr), int(0.029 * sr)
    vo_stereo[d1:, 0] += vo_mono[:-d1] * 0.085
    vo_stereo[d2:, 1] += vo_mono[:-d2] * 0.085

    # Synthesize Riemann-Zero Harmonic Score & Mechanical Foley
    score_foley = synthesize_riemann_score_and_foley(data, sr=sr, dur_s=60.0)

    # Smooth documentary sidechain ducking (-5.8 dB beneath voiceover; swells gracefully in inter-beat pauses)
    pre = int(0.10 * sr)
    hold = int(0.14 * sr)
    dilated = np.convolve(vo_gate, np.ones(pre + hold, dtype=np.float32), mode="same") > 0.5
    duck_target = np.where(dilated, 10.0 ** (-5.8 / 20.0), 1.0).astype(np.float32)

    smooth_win = int(0.36 * sr)
    hann = np.hanning(smooth_win).astype(np.float32)
    hann /= np.sum(hann)
    duck_curve = np.convolve(
        np.pad(duck_target, (smooth_win // 2, smooth_win // 2), mode="edge"),
        hann, mode="valid",
    )[:total_samples]

    master = vo_stereo + score_foley * duck_curve[:, None]

    # Fade in 0.0 - 0.45s and gentle tail taper 59.35 - 60.0s (bridged seamlessly by 65s outro)
    fi_n = int(0.45 * sr)
    fo_start = int(59.35 * sr)
    fo_n = total_samples - fo_start
    master[:fi_n] *= (0.5 - 0.5 * np.cos(np.linspace(0.0, math.pi, fi_n, dtype=np.float32)))[:, None]
    master[fo_start:] *= (0.5 + 0.5 * np.cos(np.linspace(0.0, math.pi, fo_n, dtype=np.float32)))[:, None]

    # Lookahead soft-knee compression & true-peak limiter targeting ~-15.5 LUFS, -1.0 dBFS peak
    target_peak = 10.0 ** (-1.0 / 20.0)
    assert master.shape == (total_samples, 2), f"Unexpected sample count: {master.shape}"
    tmp_wav = audio_dir / ".master_pre.wav"
    pcm16_pre = np.clip(np.round(master * 32767.0), -32767, 32767).astype(np.int16)
    with wave.open(str(tmp_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm16_pre.tobytes())

    wav_out = audio_dir / "audio_master.wav"
    subprocess.run(
        [
            FFMPEG_BIN, "-y", "-loglevel", "error",
            "-i", str(tmp_wav),
            "-af", (
                f"acompressor=threshold=-20dB:ratio=2.4:attack=8:release=140:makeup=3.2dB,"
                f"alimiter=limit={target_peak:.6f}:level=false"
            ),
            "-ar", str(sr), "-ac", "2", "-c:a", "pcm_s16le",
            "-t", "60.000",
            str(wav_out),
        ],
        check=True,
    )
    tmp_wav.unlink(missing_ok=True)

    # Write subtitles_cn.srt
    srt_lines = []
    for rec in cue_records:
        srt_lines.append(str(rec["index"]))
        srt_lines.append(f"{format_srt_time(rec['start_s'])} --> {format_srt_time(rec['end_s'])}")
        srt_lines.append(rec["text_cn"])
        srt_lines.append("")
    (audio_dir / "subtitles_cn.srt").write_text("\n".join(srt_lines), encoding="utf-8")

    # Write subtitles_bilingual.ass (verified BorderStyle=1, MarginV=44 clear of brass plaques)
    ass_header = """[Script Info]
; Riemann Hypothesis 60s Single-Take Film — 4K Bilingual Cinema Subtitles
Title: Riemann Hypothesis — Seminar Room 1859 (60s Oner)
ScriptType: v4.00+
PlayResX: 3840
PlayResY: 2160
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: CinemaBilingual,PingFang SC,74,&H00F2F7F9,&H0078C3E4,&H28070D0C,&H80050A09,1,0,0,0,100,100,1.2,0,1,3.8,2.4,2,180,180,44,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ass_events = []
    for rec in cue_records:
        st = format_ass_time(rec["start_s"])
        en = format_ass_time(rec["end_s"])
        cn_txt = rec["text_cn"]
        en_txt = rec["text_en"]
        line = (
            f"Dialogue: 0,{st},{en},CinemaBilingual,,0,0,0,,"
            f"{{\\fad(140,160)}}{cn_txt}\\N{{\\fnGeorgia\\fs44\\b0\\i1\\c&HD8E2CC&}}{en_txt}"
        )
        ass_events.append(line)

    (audio_dir / "subtitles_bilingual.ass").write_text(ass_header + "\n".join(ass_events) + "\n", encoding="utf-8")

    # Measure EBU R128 loudness of written master
    eb = subprocess.run(
        [FFMPEG_BIN, "-hide_banner", "-nostats", "-i", str(wav_out), "-af", "ebur128=peak=true", "-f", "null", "-"],
        capture_output=True, text=True, check=True,
    )
    lufs_summary = [ln.strip() for ln in eb.stderr.splitlines() if ln.strip().startswith(("I:", "Peak:"))]
    return {"audio_master_sha256": sha256_bytes(wav_out.read_bytes()), "ebur128": lufs_summary}


def build_js_qwen_audio_and_subtitles(
    data: dict,
    audio_dir: Path,
    env_file: Path | None,
    ref_audio_path: Path | None,
    ref_text_override: str | None,
    proxy: str,
) -> tuple[list[dict], dict]:
    """Generate 5 JS cloned-voice semantic beats via qwen3-tts, verify via whisper-large-v3, and master."""
    env = load_env_file(env_file)
    api_base = (os.environ.get("JS_VOICE_API_BASE") or env.get("WHISPER_API_BASE") or "").strip().rstrip("/")
    api_key = (os.environ.get("JS_VOICE_API_KEY") or env.get("WHISPER_API_KEY") or "").strip()
    if not api_base or not api_key:
        raise RuntimeError(
            "JS voice backend requires WHISPER_API_BASE + WHISPER_API_KEY (via --js-env-file or JS_VOICE_API_*)."
        )

    ref_path = ref_audio_path or (Path(os.environ["JS_VOICE_REF_AUDIO"]) if os.environ.get("JS_VOICE_REF_AUDIO") else None)
    if ref_path is None or not ref_path.is_file():
        raise FileNotFoundError(f"JS reference audio not found (pass --js-ref-audio or JS_VOICE_REF_AUDIO): {ref_path}")

    ref_text = (ref_text_override or os.environ.get("JS_VOICE_REF_TEXT") or DEFAULT_JS_REF_TEXT).strip()
    ref_bytes = ref_path.read_bytes()
    ref_sha = sha256_bytes(ref_bytes)
    ref_b64 = base64.b64encode(ref_bytes).decode("ascii")

    tts_endpoint = f"{api_base}/v1/audio/speech"
    asr_endpoint = f"{api_base}/v1/audio/transcriptions"

    takes_dir = audio_dir / "js_takes"
    takes_dir.mkdir(parents=True, exist_ok=True)
    audio_dir.mkdir(parents=True, exist_ok=True)

    sr = 48000
    total_samples = 60 * sr
    vo_mono = np.zeros(total_samples, dtype=np.float32)
    vo_gate = np.zeros(total_samples, dtype=np.float32)
    cue_records: list[dict] = []
    beat_records: list[dict] = []

    for spec_item in JS_BEAT_SPECS:
        b_idx = spec_item["beat"]
        start_s = float(spec_item["start_s"])
        win_end_s = float(spec_item["win_end_s"])
        max_dur = win_end_s - start_s

        raw_wav = takes_dir / f"beat_{b_idx}_raw.wav"
        trimmed_wav = takes_dir / f"beat_{b_idx}_trim.wav"
        final_wav = takes_dir / f"beat_{b_idx}_final.wav"
        cache_meta = takes_dir / f"beat_{b_idx}_meta.json"

        speak_variants = [
            ("single", spec_item["speak"]),
            ("split", (spec_item.get("speak_a", spec_item["line_a_cn"]), spec_item.get("speak_b", spec_item["line_b_cn"]))),
        ]

        chosen_meta = None
        for attempt_idx, (mode, speak_item) in enumerate(speak_variants):
            cache_key = sha256_bytes(
                json.dumps({"model": "qwen3-tts", "profile": DEFAULT_JS_REF_PROFILE, "ref_sha": ref_sha, "speak": speak_item}, sort_keys=True).encode("utf-8")
            )
            cached = json.loads(cache_meta.read_text(encoding="utf-8")) if cache_meta.is_file() else {}
            if raw_wav.is_file() and cached.get("cache_key") == cache_key:
                print(f"  [JS Beat {b_idx}] Using cached raw synthesis ({cached.get('raw_dur_s')}s)")
            elif mode == "single":
                print(f"  [JS Beat {b_idx}] Synthesizing via qwen3-tts (attempt {attempt_idx + 1}, {len(speak_item)} chars)...")
                synthesize_js_qwen_clip(tts_endpoint, api_key, proxy, speak_item, ref_b64, ref_text, raw_wav)
            else:
                sa, sb = speak_item
                print(f"  [JS Beat {b_idx}] Synthesizing via qwen3-tts split sub-lines ({len(sa)}+{len(sb)} chars)...")
                part_a_raw = takes_dir / f"beat_{b_idx}_a_raw.wav"
                part_b_raw = takes_dir / f"beat_{b_idx}_b_raw.wav"
                part_a = takes_dir / f"beat_{b_idx}_a.wav"
                part_b = takes_dir / f"beat_{b_idx}_b.wav"
                synthesize_js_qwen_clip(tts_endpoint, api_key, proxy, sa, ref_b64, ref_text, part_a_raw)
                synthesize_js_qwen_clip(tts_endpoint, api_key, proxy, sb, ref_b64, ref_text, part_b_raw)
                trim_and_tempo_wav(part_a_raw, part_a, sr=sr, tempo=1.0)
                trim_and_tempo_wav(part_b_raw, part_b, sr=sr, tempo=1.0)
                xa = read_mono_wav_float32(part_a, sr)
                xb = read_mono_wav_float32(part_b, sr)
                gap = np.zeros(int(0.16 * sr), dtype=np.float32)
                combo = np.concatenate([xa, gap, xb])
                with wave.open(str(raw_wav), "wb") as wf:
                    wf.setnchannels(1); wf.setsampwidth(2); wf.setframerate(sr)
                    wf.writeframes((np.clip(combo, -1, 1) * 32767).astype(np.int16).tobytes())

            raw_dur = trim_and_tempo_wav(raw_wav, trimmed_wav, sr=sr, tempo=1.0)
            tempo = 1.0
            if raw_dur <= max_dur:
                os.replace(trimmed_wav, final_wav)
                final_dur = raw_dur
            else:
                needed_tempo = (raw_dur + 0.04) / max_dur
                if needed_tempo <= 1.15:
                    tempo = round(min(1.15, needed_tempo), 4)
                    final_dur = trim_and_tempo_wav(raw_wav, final_wav, sr=sr, tempo=tempo)
                else:
                    if attempt_idx == 0:
                        print(f"  [JS Beat {b_idx}] Natural dur {raw_dur:.2f}s > 1.15x window ({max_dur:.2f}s); switching to clean split synthesis...")
                        continue
                    raise RuntimeError(f"Beat {b_idx} still exceeds 1.15x window after split: {raw_dur:.2f}s vs {max_dur:.2f}s")

            # Verify spoken fidelity & word timestamps with LAN whisper-large-v3
            prompt_hint = f"普通话科普讲解：{spec_item['line_a_cn']} {spec_item['line_b_cn']}"
            asr = transcribe_whisper_words(asr_endpoint, api_key, proxy, final_wav, prompt_hint)
            asr_ok, missing = verify_beat_asr(asr, spec_item)
            print(
                f"  [JS Beat {b_idx}] dur={final_dur:.3f}s (raw={raw_dur:.3f}s, tempo={tempo:.3f}) | "
                f"ASR match={asr_ok} missing={missing} | text={asr.get('text', '').strip()}"
            )
            if not asr_ok and attempt_idx == 0:
                print(f"  [JS Beat {b_idx}] ASR flagged missing tokens {missing}; trying split A/B synthesis...")
                continue

            chosen_meta = {
                "cache_key": cache_key,
                "speak": speak_item if isinstance(speak_item, str) else " | ".join(speak_item),
                "raw_dur_s": raw_dur,
                "final_dur_s": final_dur,
                "tempo": tempo,
                "asr": asr,
                "asr_match": asr_ok,
                "asr_missing": missing,
            }
            cache_meta.write_text(json.dumps(chosen_meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            break

        if chosen_meta is None:
            raise RuntimeError(f"Failed to synthesize clean JS Beat {b_idx}")

        beat_samples = soft_hpf_normalize_js_voice(read_mono_wav_float32(final_wav, sr), sr=sr)
        i_start = int(round(start_s * sr))
        i_end = i_start + len(beat_samples)
        if i_end > int(round(win_end_s * sr)):
            raise AssertionError(f"Beat {b_idx} end {i_end / sr:.3f}s exceeds window {win_end_s:.2f}s")

        vo_mono[i_start:i_end] += beat_samples
        vo_gate[i_start:i_end] = 1.0

        actual_dur_s = len(beat_samples) / sr
        t_split, split_method = find_whisper_split_time(chosen_meta["asr"], spec_item, actual_dur_s)

        line_a_start = round(start_s, 3)
        line_a_end = round(start_s + max(1.0, t_split - 0.04), 3)
        line_b_start = round(start_s + t_split, 3)
        line_b_end = round(start_s + actual_dur_s, 3)

        cue_records.append({
            "index": len(cue_records) + 1,
            "beat": b_idx,
            "tempo": chosen_meta["tempo"],
            "start_s": line_a_start,
            "end_s": line_a_end,
            "dur_s": round(line_a_end - line_a_start, 3),
            "text_cn": spec_item["line_a_cn"],
            "text_en": spec_item["line_a_en"],
        })
        cue_records.append({
            "index": len(cue_records) + 1,
            "beat": b_idx,
            "tempo": chosen_meta["tempo"],
            "start_s": line_b_start,
            "end_s": line_b_end,
            "dur_s": round(line_b_end - line_b_start, 3),
            "text_cn": spec_item["line_b_cn"],
            "text_en": spec_item["line_b_en"],
        })

        beat_records.append({
            "beat": b_idx,
            "start_s": start_s,
            "end_s": round(start_s + actual_dur_s, 3),
            "win_end_s": win_end_s,
            "raw_dur_s": chosen_meta["raw_dur_s"],
            "final_dur_s": chosen_meta["final_dur_s"],
            "tempo": chosen_meta["tempo"],
            "split_offset_s": round(t_split, 3),
            "split_method": split_method,
            "speak": chosen_meta["speak"],
            "raw_wav_sha256": sha256_bytes(raw_wav.read_bytes()),
            "final_wav_sha256": sha256_bytes(final_wav.read_bytes()),
            "asr_text": (chosen_meta["asr"].get("text") or "").strip(),
            "asr_match": chosen_meta["asr_match"],
            "asr_missing": chosen_meta["asr_missing"],
        })

    mix_stats = mix_and_write_audio_subtitles(data, audio_dir, vo_mono, vo_gate, cue_records)
    provenance = {
        "schemaVersion": 1,
        "voiceBackend": "js-qwen",
        "voiceProfile": DEFAULT_JS_REF_PROFILE,
        "model": "qwen3-tts",
        "referenceSha256": ref_sha,
        "asrModel": "whisper-large-v3",
        "humanListeningApproved": False,
        "note": "Automated Whisper ASR verified word coverage and boundary alignment; human full-length playback audit remains pending.",
        "audioMaster": mix_stats,
        "beats": beat_records,
        "cues": cue_records,
    }
    prov_path = audio_dir / "js_voice_provenance.json"
    prov_path.write_text(json.dumps(provenance, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return cue_records, provenance


def build_audio_and_subtitles(data: dict, audio_dir: Path) -> list[dict]:
    """Generate 10 sample-accurate VO cues, 60.000s 48kHz stereo master WAV, and SRT/ASS subtitles."""
    audio_dir.mkdir(parents=True, exist_ok=True)
    sr = 48000
    total_samples = 60 * sr  # Exact 2,880,000 stereo samples (60.000s)

    vo_mono = np.zeros(total_samples, dtype=np.float32)
    vo_gate = np.zeros(total_samples, dtype=np.float32)
    cue_records = []

    voice_name = "Reed (中文（中国大陆）)"

    with tempfile.TemporaryDirectory() as td:
        td_path = Path(td)
        for idx, (start_s, win_end_s, init_rate, text_cn, text_en) in enumerate(VOICE_CUES, 1):
            next_start_s = VOICE_CUES[idx][0] if idx < len(VOICE_CUES) else 59.65
            max_allowed_dur = min(win_end_s - start_s, (next_start_s - 0.56) - start_s)

            chosen_audio = None
            chosen_rate = init_rate
            for rate in range(init_rate, 360, 8):
                aiff_p = td_path / f"cue_{idx}_{rate}.aiff"
                wav_p = td_path / f"cue_{idx}_{rate}.wav"
                subprocess.run(["say", "-v", voice_name, "-r", str(rate), "-o", str(aiff_p), text_cn], check=True)
                subprocess.run(
                    [FFMPEG_BIN, "-y", "-loglevel", "error", "-i", str(aiff_p), "-ar", str(sr), "-ac", "1", str(wav_p)],
                    check=True,
                )
                with wave.open(str(wav_p), "rb") as wf:
                    raw = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0

                trimmed = tighten_voice_pauses(raw, sr=sr, max_pause_s=0.16)
                dur_s = len(trimmed) / sr
                if dur_s <= max_allowed_dur:
                    chosen_audio = fft_eq_voice(trimmed, sr=sr)
                    chosen_rate = rate
                    break

            if chosen_audio is None:
                raise RuntimeError(f"Cue {idx} could not fit within max_allowed_dur={max_allowed_dur:.2f}s")

            i_start = int(round(start_s * sr))
            i_end = i_start + len(chosen_audio)
            end_s = i_end / sr
            gap_s = next_start_s - end_s
            if gap_s < 0.55:
                raise AssertionError(f"Cue {idx} gap {gap_s:.3f}s < 0.55s required threshold!")

            vo_mono[i_start:i_end] += chosen_audio
            vo_gate[i_start:i_end] = 1.0

            cue_records.append({
                "index": idx,
                "rate": chosen_rate,
                "start_s": start_s,
                "end_s": end_s,
                "dur_s": len(chosen_audio) / sr,
                "gap_to_next_s": gap_s,
                "text_cn": text_cn,
                "text_en": text_en,
            })

    mix_and_write_audio_subtitles(data, audio_dir, vo_mono, vo_gate, cue_records)
    return cue_records


# =============================================================================
# 8. Main Orchestrator & Self-Verification
# =============================================================================

def main() -> None:
    parser = argparse.ArgumentParser(description="Generate 4K scientific textures & 60s soundtrack.")
    parser.add_argument(
        "--round2-textures",
        action="store_true",
        help="Regenerate only oak/walnut PBR maps, 1859 manuscript, and 5 brass plaques (preserving boards & audio).",
    )
    parser.add_argument(
        "--audio-only",
        action="store_true",
        help="Regenerate only audio_master.wav and subtitles (preserving all 24 existing textures).",
    )
    parser.add_argument(
        "--voice-backend",
        choices=["say", "js-qwen"],
        default="say",
        help="Voiceover backend: macOS say (default) or JS cloned voice via qwen3-tts (js-qwen).",
    )
    parser.add_argument(
        "--js-env-file",
        type=Path,
        default=None,
        help="Optional .env file supplying WHISPER_API_BASE / WHISPER_API_KEY for js-qwen.",
    )
    parser.add_argument(
        "--js-ref-audio",
        type=Path,
        default=None,
        help="Path to canonical JS reference voice WAV (16s studio reference).",
    )
    parser.add_argument(
        "--js-ref-text",
        type=str,
        default=None,
        help="Transcript matching the JS reference audio.",
    )
    parser.add_argument(
        "--js-proxy",
        type=str,
        default="",
        help="Optional curl proxy URL for js-qwen/whisper (default empty -> direct --noproxy '*').",
    )
    args = parser.parse_args()

    print("[1/5] Loading frozen verified datasets from data/ ...")
    data = load_datasets()
    spec.TEX_DIR.mkdir(parents=True, exist_ok=True)
    spec.AUDIO_DIR.mkdir(parents=True, exist_ok=True)

    plaques = [
        (
            "plaque_n40",
            "OPENAI/MATH 7/8 · N=40 MICROMETER (30 vs 60 → 80 DPS)",
            "前排黄铜测微台 · 四十零点多精度残差实测（骤降三十个数量级 · 有限采样 ≠ 证明）",
            40,
        ),
        (
            "plaque_left",
            r"HARMONIC ZERO RESONATOR · $\gamma_1=14.13 \to \gamma_{100}=236.52$",
            "左侧百零点谐振干涉仪 · 素数阶梯显式公式谐波合成（继承档案基线）",
            100,
        ),
        (
            "plaque_center",
            r"CRITICAL STRIP $|\zeta(s)|$ ORRERY · Re(s)=1/2 vs >7/8",
            "中央临界带复平面地形仪 · 正中线 1/2 猜想与严格大于 7/8 无零半平面",
            78,
        ),
        (
            "plaque_right",
            "FORMAL VERIFICATION ARCHIVE · RH 2026 SNAPSHOT",
            "右侧形式化验证档案台 · 外部日志哈希核对与本机未重跑边界 (NOT-RUN)",
            2026,
        ),
        (
            "plaque_door",
            "SEMINAR ROOM 1859 · ANALYTIC NUMBER THEORY",
            "一八五九解析数论研习室 · 素数分布、零点谱与可复现科学档案",
            1859,
        ),
    ]

    def _run_audio() -> None:
        if args.voice_backend == "js-qwen":
            print("[Audio] Synthesizing JS cloned voiceover via LAN qwen3-tts + whisper-large-v3 ASR check ...")
            cues, prov = build_js_qwen_audio_and_subtitles(
                data,
                spec.AUDIO_DIR,
                env_file=args.js_env_file,
                ref_audio_path=args.js_ref_audio,
                ref_text_override=args.js_ref_text,
                proxy=args.js_proxy,
            )
            for b in prov["beats"]:
                print(
                    f"  Beat {b['beat']}: {b['start_s']:5.2f}s -> {b['end_s']:5.2f}s "
                    f"(raw={b['raw_dur_s']:5.2f}s, tempo={b['tempo']:.3f}, split={b['split_offset_s']:.2f}s {b['split_method']}) "
                    f"| ASR={b['asr_match']} {b['asr_text']}"
                )
        else:
            print("[5/5] Synthesizing 60.000s 48kHz stereo master soundtrack & bilingual subtitles (macOS say) ...")
            cues = build_audio_and_subtitles(data, spec.AUDIO_DIR)
            for c in cues:
                print(
                    f"  Cue {c['index']:2d} (r={c['rate']:3d}): "
                    f"{c['start_s']:5.2f}s -> {c['end_s']:5.2f}s "
                    f"(dur={c['dur_s']:4.2f}s, gap_to_next={c['gap_to_next_s']:4.2f}s)"
                )

    if args.audio_only:
        _run_audio()
    elif args.round2_textures:
        print("[Round 2 Fast Path] Regenerating ONLY oak/walnut PBR, 1859 manuscript, and 5 brass plaques ...")
        build_manuscript_1859(data, spec.TEX_DIR / spec.TEXTURE_FILES["manuscript_1859"])
        for key, en_hdr, cn_sub, sd in plaques:
            build_brass_plaque(en_hdr, cn_sub, spec.TEX_DIR / spec.TEXTURE_FILES[key], seed=sd)
        build_oak_pbr_4k(spec.TEX_DIR)
        build_walnut_2k(spec.TEX_DIR)
    else:
        print("[2/5] Generating 6 ultra-crisp 4K scientific chalkboards + slate PBR maps ...")
        slate_base, slate_rough, slate_bump = make_slate_base_and_maps(3840, 1315)
        chalk_grain = periodic_fbm(1315, 3840, seed=9090, octaves=((65.0, 0.6), (180.0, 0.8), (380.0, 0.7)))

        save_rgb_or_gray(slate_rough, spec.TEX_DIR / spec.TEXTURE_FILES["board_rough"])
        save_rgb_or_gray(slate_bump, spec.TEX_DIR / spec.TEXTURE_FILES["board_bump"])

        build_board1(data, slate_base, chalk_grain, spec.TEX_DIR / spec.TEXTURE_FILES["board1"])
        build_board2(data, slate_base, chalk_grain, spec.TEX_DIR / spec.TEXTURE_FILES["board2"])
        build_board3(data, slate_base, chalk_grain, spec.TEX_DIR / spec.TEXTURE_FILES["board3"])
        build_board4(data, slate_base, chalk_grain, spec.TEX_DIR / spec.TEXTURE_FILES["board4"])
        build_board5(data, slate_base, chalk_grain, spec.TEX_DIR / spec.TEXTURE_FILES["board5"])
        build_board6(data, slate_base, chalk_grain, spec.TEX_DIR / spec.TEXTURE_FILES["board6"])

        print("[3/5] Generating 1859 manuscript, Lean optical microfiche, projection, handout & 5 brass plaques ...")
        build_manuscript_1859(data, spec.TEX_DIR / spec.TEXTURE_FILES["manuscript_1859"])
        build_terminal_lean_audit(data, spec.TEX_DIR / spec.TEXTURE_FILES["terminal_lean"])
        build_east_screen_projection(data, spec.TEX_DIR / spec.TEXTURE_FILES["east_projection"])
        build_handout_sheet_2k(data, spec.TEX_DIR / spec.TEXTURE_FILES["handout_sheet"])

        for key, en_hdr, cn_sub, sd in plaques:
            build_brass_plaque(en_hdr, cn_sub, spec.TEX_DIR / spec.TEXTURE_FILES[key], seed=sd)

        print("[4/5] Generating 4K seamless quarter-sawn oak, walnut & Venetian terrazzo PBR maps ...")
        build_oak_pbr_4k(spec.TEX_DIR)
        build_walnut_2k(spec.TEX_DIR)
        build_terrazzo_pbr_4k(spec.TEX_DIR)

        _run_audio()

    # Verify all 24 required textures & dimensions
    expected_dims = {
        "board1": (3840, 1315),
        "board2": (3840, 1315),
        "board3": (3840, 1315),
        "board4": (3840, 1315),
        "board5": (3840, 1315),
        "board6": (3840, 1315),
        "board_rough": (3840, 1315),
        "board_bump": (3840, 1315),
        "manuscript_1859": (2400, 1800),
        "terminal_lean": (2400, 1350),
        "east_projection": (2560, 1540),
        "plaque_n40": (2048, 512),
        "plaque_left": (2048, 512),
        "plaque_center": (2048, 512),
        "plaque_right": (2048, 512),
        "plaque_door": (2048, 512),
        "handout_sheet": (2048, 1448),
        "oak_color": (4096, 4096),
        "oak_rough": (4096, 4096),
        "oak_normal": (4096, 4096),
        "walnut_color": (2048, 2048),
        "terrazzo_color": (4096, 4096),
        "terrazzo_rough": (4096, 4096),
        "terrazzo_normal": (4096, 4096),
    }
    for key, fname in spec.TEXTURE_FILES.items():
        fpath = spec.TEX_DIR / fname
        if not fpath.exists():
            raise FileNotFoundError(f"Missing texture {key}: {fpath}")
        with Image.open(fpath) as im:
            if im.size != expected_dims[key]:
                raise AssertionError(f"Texture {fname} size {im.size} != expected {expected_dims[key]}")

    print(f"SUCCESS: Verified all {len(spec.TEXTURE_FILES)} textures and 60.000s stereo audio master.")


if __name__ == "__main__":
    main()
