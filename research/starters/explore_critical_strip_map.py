"""Beginner starter 2: critical-strip terrain map of |zeta(sigma + i*t)|.

Plots log10(|zeta(sigma + i*t)|) over a user-selected rectangle [0, 1] x [t_min, t_max],
overlaying the critical line Re(s)=1/2, the pinned OpenAI/math source claim region Re(s)>7/8,
and any stored zeros falling in the window. Never overwrites existing output dirs.
Does NOT prove RH or the 7/8 zero-free theorem.
"""
from __future__ import annotations

import argparse
import csv
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import sys

import numpy as np


LIMITATIONS = [
    "本图仅在有限离散网格上计算 |ζ(σ + it)| 的近似高度用于建立几何直觉，不是对无零区域的数学证明。",
    "图中阴影标注的 Re(s) > 7/8 来自固定来源 OpenAI/math Family 003 的文献主张，而非由本次有限网格采样推导得出。",
    "叠加显示的参考零点来自包内已保存记录；网格最暗点仅代表离散采样中的局部较小值，不构成独立完备零点搜索。",
]


def import_mpmath():
    try:
        import mpmath as mp
        return mp
    except ImportError:
        for candidate in [
            Path("extensions/openai-7-8/vendor"),
            Path(__file__).resolve().parents[2] / "vendor",
        ]:
            if candidate.is_dir() and str(candidate) not in sys.path:
                sys.path.insert(0, str(candidate))
        import mpmath as mp
        return mp


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load_optional_zeros(csv_path: Path | None) -> tuple[Path | None, list[tuple[int, float]]]:
    candidates = [csv_path] if csv_path else [
        Path("results/zeros.csv"),
        Path("extensions/openai-7-8/runs/n40/zeros.csv"),
    ]
    found = next((p for p in candidates if p and p.is_file()), None)
    if not found:
        return None, []
    with found.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        rows = list(reader)
        if reader.fieldnames and "rootDps" in reader.fieldnames:
            max_dps = max(int(r["rootDps"]) for r in rows)
            rows = [r for r in rows if int(r["rootDps"]) == max_dps]
        parsed = sorted((int(r["index"]), float(r["height"])) for r in rows)
    return found, parsed


def run_exploration(
    out_dir: Path,
    t_min: float = 10.0,
    t_max: float = 35.0,
    grid_sigma: int = 49,
    grid_t: int = 75,
    zeros_csv: Path | None = None,
) -> dict:
    if t_max <= t_min:
        raise ValueError("--t-max must be greater than --t-min")
    if out_dir.exists():
        raise FileExistsError(f"输出目录已存在，为避免覆盖历史记录请指定新目录：{out_dir}")

    mp = import_mpmath()
    mp.mp.dps = 18

    sigmas = np.linspace(0.0, 1.0, grid_sigma)
    ts = np.linspace(t_min, t_max, grid_t)
    abs_grid = np.zeros((grid_t, grid_sigma), dtype=float)
    for j, t_val in enumerate(ts):
        for i, s_val in enumerate(sigmas):
            val = abs(mp.zeta(mp.mpc(float(s_val), float(t_val))))
            abs_grid[j, i] = float(val)

    log_grid = np.log10(abs_grid + 1e-6)
    min_j, min_i = np.unravel_index(int(np.argmin(abs_grid)), abs_grid.shape)

    found_csv, all_zeros = load_optional_zeros(zeros_csv)
    window_zeros = [{"index": idx, "height": h} for idx, h in all_zeros if t_min <= h <= t_max]

    out_dir.mkdir(parents=True, exist_ok=False)

    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    matplotlib.rcParams.update({"font.family": "DejaVu Sans", "svg.fonttype": "none"})
    fig, ax = plt.subplots(figsize=(8.6, 5.8), layout="constrained")

    mesh = ax.imshow(
        log_grid,
        origin="lower",
        aspect="auto",
        extent=[0.0, 1.0, t_min, t_max],
        cmap="viridis",
        vmin=-2.5,
        vmax=1.2,
    )
    cbar = fig.colorbar(mesh, ax=ax, pad=0.02)
    cbar.set_label("log10(|ζ(σ + it)| + 1e-6)   (darker = closer to zero)")

    ax.axvspan(0.875, 1.0, color="#f6e7dc", alpha=0.28, label="Re(s) > 7/8 (OpenAI source claim)")
    ax.axvline(0.875, color="#f2c48d", linestyle="--", linewidth=1.4, label="Re(s) = 7/8 boundary")
    ax.axvline(0.5, color="#ffffff", linestyle=":", linewidth=1.3, label="Re(s) = 1/2 critical line")
    if window_zeros:
        ax.scatter(
            [0.5] * len(window_zeros),
            [z["height"] for z in window_zeros],
            s=42,
            facecolors="none",
            edgecolors="#ffcf6e",
            linewidths=1.5,
            label=f"Stored zeros in window ({len(window_zeros)})",
        )
    ax.set_xticks([0.0, 0.25, 0.5, 0.75, 0.875, 1.0], ["0", "1/4", "1/2", "3/4", "7/8", "1"])
    ax.set_xlabel("Real part σ = Re(s)")
    ax.set_ylabel("Imaginary part t = Im(s)")
    ax.set_title(f"Critical Strip Terrain Map: |ζ(σ + it)| for t ∈ [{t_min}, {t_max}]")
    ax.legend(loc="upper left", fontsize=8.2, framealpha=0.9)
    fig.text(
        0.5,
        -0.02,
        "Discrete numerical terrain map for visual intuition. 7/8 region is a pinned literature claim, not proven by this grid.",
        ha="center",
        fontsize=8.2,
        color="#555555",
    )

    png_path = out_dir / "critical-strip-map.png"
    svg_path = out_dir / "critical-strip-map.svg"
    fig.savefig(png_path, dpi=160, bbox_inches="tight")
    fig.savefig(svg_path, bbox_inches="tight", metadata={"Date": None})
    plt.close(fig)

    summary = {
        "schemaVersion": 1,
        "kind": "starter-critical-strip-map",
        "completedAt": datetime.now(timezone.utc).isoformat(),
        "parameters": {
            "tMin": t_min,
            "tMax": t_max,
            "gridSigma": grid_sigma,
            "gridT": grid_t,
            "mpmathDps": 18,
        },
        "gridMinimum": {
            "sigma": round(float(sigmas[min_i]), 6),
            "t": round(float(ts[min_j]), 6),
            "absZeta": float(abs_grid[min_j, min_i]),
        },
        "storedZerosSource": {
            "path": str(found_csv),
            "sha256": sha256_file(found_csv),
        } if found_csv else None,
        "storedZerosInWindow": window_zeros,
        "outputs": {
            "png": {"path": png_path.name, "sha256": sha256_file(png_path)},
            "svg": {"path": svg_path.name, "sha256": sha256_file(svg_path)},
        },
        "limitations": LIMITATIONS,
    }
    (out_dir / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    lines = [
        "# 临界带地形图探索 — 运行报告",
        "",
        f"- 运行时间（UTC）：`{summary['completedAt']}`",
        f"- 高度窗口：`t ∈ [{t_min}, {t_max}]`，网格分辨率 `{grid_sigma} × {grid_t}`",
        f"- 本次离散网格最低点：`σ = {summary['gridMinimum']['sigma']}`，`t = {summary['gridMinimum']['t']}`，`|ζ| ≈ {summary['gridMinimum']['absZeta']:.4e}`",
        f"- 落入该窗口的已存零点数量：`{len(window_zeros)}`",
        "",
        "## 怎么看这张图",
        "",
        "- 颜色越深代表 $|\\zeta(\\sigma + it)|$ 越接近 0；白色虚线是黎曼猜想关注的正中线 `Re(s) = 1/2`。",
        "- 右侧浅色阴影标出的是 OpenAI/math Family 003 文献声明的无零半平面 `Re(s) > 7/8`（注意这是文献主张标注，不是由网格采样证出来的）。",
        "- 你可以试着把窗口移到更高处（例如 `--t-min 35 --t-max 60`），另存到新目录看看更高处零点“深井”是不是更密集！",
        "",
        "## 科学边界",
        "",
    ]
    for lim in LIMITATIONS:
        lines.append(f"- {lim}")
    (out_dir / "report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Plot a 2D terrain map of |zeta(sigma + i*t)| in the critical strip.")
    parser.add_argument("--out-dir", required=True, help="New output directory (must not already exist)")
    parser.add_argument("--t-min", type=float, default=10.0, help="Lower imaginary height t (default: 10)")
    parser.add_argument("--t-max", type=float, default=35.0, help="Upper imaginary height t (default: 35)")
    parser.add_argument("--grid-sigma", type=int, default=49, help="Grid points along sigma in [0,1] (default: 49)")
    parser.add_argument("--grid-t", type=int, default=75, help="Grid points along t (default: 75)")
    parser.add_argument("--zeros-csv", default=None, help="Optional path to zeros.csv for overlay")
    args = parser.parse_args()
    summary = run_exploration(
        out_dir=Path(args.out_dir),
        t_min=args.t_min,
        t_max=args.t_max,
        grid_sigma=args.grid_sigma,
        grid_t=args.grid_t,
        zeros_csv=Path(args.zeros_csv) if args.zeros_csv else None,
    )
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
