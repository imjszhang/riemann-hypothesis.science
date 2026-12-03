"""Beginner starter 1: explicit-formula prime waves from stored Riemann zeros.

Educational and exploratory numerical visualization using stored critical-line
zero ordinates (from legacy results/zeros.csv or OpenAI N40 runs).
Uses only Python stdlib + numpy + matplotlib. Never overwrites existing output dirs.
Does NOT prove RH or the 7/8 zero-free theorem.
"""
from __future__ import annotations

import argparse
import csv
from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path

import numpy as np


LIMITATIONS = [
    "本实验使用有限个已保存的临界线零点纵坐标做显式公式截断演示，不证明黎曼猜想（RH）或 7/8 无零半平面定理。",
    "下半图对比的是加权素数阶梯 ψ(x) = Σ_{p^k ≤ x} ln(p) 与 von Mangoldt 显式公式的有限截断和，不是对无穷多个零点的完备性检验。",
    "输入零点来自包内既有记录（原研究历史快照或本项目有限精度运行），本次执行未重新运行 Lean 证明检查器。",
]


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def find_default_zeros_csv() -> Path:
    candidates = [
        Path("results/zeros.csv"),
        Path("extensions/openai-7-8/runs/n40/zeros.csv"),
        Path("extensions/openai-7-8/runs/n20/zeros.csv"),
    ]
    for candidate in candidates:
        if candidate.is_file():
            return candidate
    raise FileNotFoundError(
        "未在默认位置找到 zeros.csv（results/zeros.csv 或 extensions/openai-7-8/runs/n40/zeros.csv），请用 --zeros-csv 显式指定。"
    )


def load_zeros(csv_path: Path) -> list[float]:
    rows: list[tuple[int, float]] = []
    with csv_path.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        fieldnames = reader.fieldnames or []
        has_root_dps = "rootDps" in fieldnames
        raw_rows = list(reader)
        if has_root_dps:
            max_dps = max(int(r["rootDps"]) for r in raw_rows)
            raw_rows = [r for r in raw_rows if int(r["rootDps"]) == max_dps]
        for r in raw_rows:
            idx = int(r["index"])
            height = float(r["height"])
            rows.append((idx, height))
    rows.sort(key=lambda x: x[0])
    return [h for _, h in rows]


def sieve_primes(limit: int) -> list[int]:
    if limit < 2:
        return []
    flags = bytearray(b"\x01") * (limit + 1)
    flags[0:2] = b"\x00\x00"
    for p in range(2, int(limit ** 0.5) + 1):
        if flags[p]:
            flags[p * p : limit + 1 : p] = b"\x00" * (((limit - p * p) // p) + 1)
    return [i for i, ok in enumerate(flags) if ok]


def compute_exact_pi_and_psi(xs: np.ndarray, max_x: int) -> tuple[np.ndarray, np.ndarray]:
    primes = sieve_primes(max_x)
    pi_vals = np.zeros_like(xs, dtype=float)
    psi_vals = np.zeros_like(xs, dtype=float)
    for p in primes:
        pi_vals += (xs >= p).astype(float)
        log_p = math.log(p)
        pk = p
        while pk <= max_x:
            psi_vals += (xs >= pk).astype(float) * log_p
            pk *= p
    return pi_vals, psi_vals


def approx_li(xs: np.ndarray) -> np.ndarray:
    """Numerical logarithmic integral Li(x) = integral_2^x dt / ln(t) via fine trapezoid grid."""
    t_grid = np.linspace(2.0, float(xs[-1]), 8000)
    inv_log = 1.0 / np.log(t_grid)
    dt = np.diff(t_grid)
    cum = np.concatenate([[0.0], np.cumsum(0.5 * (inv_log[:-1] + inv_log[1:]) * dt)])
    return np.interp(xs, t_grid, cum)


def explicit_psi(xs: np.ndarray, gammas: list[float], k: int) -> np.ndarray:
    """von Mangoldt explicit formula truncated to the first k conjugate zero pairs."""
    log_x = np.log(xs)
    sqrt_x = np.sqrt(xs)
    base = xs - math.log(2.0 * math.pi) - 0.5 * np.log(1.0 - xs ** (-2.0))
    if k <= 0:
        return base
    wave = np.zeros_like(xs, dtype=float)
    for gamma in gammas[:k]:
        theta = gamma * log_x
        denom = 0.25 + gamma * gamma
        wave += 2.0 * sqrt_x * (0.5 * np.cos(theta) + gamma * np.sin(theta)) / denom
    return base - wave


def run_exploration(
    out_dir: Path,
    max_x: int = 100,
    ks: list[int] | None = None,
    zeros_csv: Path | None = None,
    points: int = 1200,
) -> dict:
    if max_x < 10:
        raise ValueError("--max-x must be at least 10")
    if out_dir.exists():
        raise FileExistsError(f"输出目录已存在，为避免覆盖历史记录请指定新目录：{out_dir}")

    csv_path = zeros_csv if zeros_csv is not None else find_default_zeros_csv()
    gammas = load_zeros(csv_path)
    if not gammas:
        raise ValueError(f"零点文件为空：{csv_path}")

    requested_ks = ks if ks is not None else [0, 5, 20, min(50, len(gammas))]
    usable_ks = sorted({min(max(0, int(k)), len(gammas)) for k in requested_ks})

    xs = np.linspace(2.05, float(max_x), points)
    pi_exact, psi_exact = compute_exact_pi_and_psi(xs, max_x)
    li_vals = approx_li(xs)

    curves: dict[int, np.ndarray] = {}
    metrics: list[dict] = []
    for k in usable_ks:
        approx = explicit_psi(xs, gammas, k)
        curves[k] = approx
        diff = approx - psi_exact
        metrics.append(
            {
                "kZeros": k,
                "rmse": round(float(np.sqrt(np.mean(diff ** 2))), 6),
                "maxAbsError": round(float(np.max(np.abs(diff))), 6),
            }
        )

    out_dir.mkdir(parents=True, exist_ok=False)

    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    matplotlib.rcParams.update({"font.family": "DejaVu Sans", "svg.fonttype": "none"})
    fig, (ax1, ax2) = plt.subplots(2, 1, figsize=(9.2, 7.6), layout="constrained")

    ax1.step(xs, pi_exact, where="post", color="#16392f", linewidth=1.8, label="Exact prime staircase π(x)")
    ax1.plot(xs, li_vals, color="#a85030", linestyle="--", linewidth=1.5, label="Smooth trend Li(x)")
    ax1.set_title(f"1. Prime Staircase π(x) vs Smooth Trend Li(x)  (x ≤ {max_x})")
    ax1.set_xlabel("x")
    ax1.set_ylabel("Count of primes ≤ x")
    ax1.grid(True, alpha=0.22)
    ax1.legend(loc="upper left", fontsize=9)

    ax2.step(xs, psi_exact, where="post", color="#10251f", linewidth=2.0, label="Exact weighted staircase ψ(x)")
    palette = ["#9aa79f", "#d48c46", "#2c6d5c", "#a85030", "#3a5f8a"]
    for i, k in enumerate(usable_ks):
        style = ":" if k == 0 else "-"
        lw = 1.2 if k == 0 else (1.8 if k == usable_ks[-1] else 1.3)
        alpha = 0.85 if k == usable_ks[-1] else 0.75
        ax2.plot(
            xs,
            curves[k],
            linestyle=style,
            linewidth=lw,
            alpha=alpha,
            color=palette[i % len(palette)],
            label=f"Explicit formula with K={k} zeros",
        )
    ax2.set_title(f"2. Reconstructing ψ(x) by Adding Real Riemann Zeros (from {csv_path.name})")
    ax2.set_xlabel("x")
    ax2.set_ylabel("ψ(x) = Σ ln(p) for p^k ≤ x")
    ax2.grid(True, alpha=0.22)
    ax2.legend(loc="upper left", fontsize=8.5)
    fig.text(
        0.5,
        -0.015,
        "Exploratory finite-truncation plot using stored critical-line zeros. Does not prove RH or 7/8.",
        ha="center",
        fontsize=8.5,
        color="#555555",
    )

    png_path = out_dir / "prime-waves-comparison.png"
    svg_path = out_dir / "prime-waves-comparison.svg"
    fig.savefig(png_path, dpi=160, bbox_inches="tight")
    fig.savefig(svg_path, bbox_inches="tight", metadata={"Date": None})
    plt.close(fig)

    summary = {
        "schemaVersion": 1,
        "kind": "starter-prime-waves-exploration",
        "completedAt": datetime.now(timezone.utc).isoformat(),
        "parameters": {
            "maxX": max_x,
            "ks": usable_ks,
            "points": points,
        },
        "inputZeros": {
            "path": str(csv_path),
            "sha256": sha256_file(csv_path),
            "availableZeroCount": len(gammas),
        },
        "metrics": metrics,
        "outputs": {
            "png": {"path": png_path.name, "sha256": sha256_file(png_path)},
            "svg": {"path": svg_path.name, "sha256": sha256_file(svg_path)},
        },
        "limitations": LIMITATIONS,
    }
    (out_dir / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    lines = [
        "# 零点“声波”重建素数阶梯 — 探索运行报告",
        "",
        f"- 运行时间（UTC）：`{summary['completedAt']}`",
        f"- 探索上限：`max_x = {max_x}`（采样点 `{points}`）",
        f"- 零点输入：`{csv_path}`（共 `{len(gammas)}` 个零点，SHA-256 `{summary['inputZeros']['sha256'][:16]}…`）",
        "",
        "## 不同零点个数 K 下的拟合误差（相对真实加权素数阶梯 ψ(x)）",
        "",
        "| 叠加零点个数 K | 均方根误差 (RMSE) | 最大绝对误差 |",
        "|---:|---:|---:|",
    ]
    for m in metrics:
        lines.append(f"| {m['kZeros']} | {m['rmse']} | {m['maxAbsError']} |")
    lines += [
        "",
        "## 怎么看这张图",
        "",
        "- **上半图**：真实素数阶梯 $\\pi(x)$ 围绕光滑趋势 $\\operatorname{Li}(x)$ 上下轻微摆动。",
        "- **下半图**：`K=0` 只是一条光滑直线；随着叠加的真实零点个数 `K` 增加，合成波在素数和素数幂的位置自动“起跳”，越来越贴近真实阶梯 $\\psi(x)$。",
        "- 你可以试着把 `--max-x` 改成 `200` 或把 `--ks` 改成 `0,5,20,100`，另存到新目录继续对比！",
        "",
        "## 科学边界",
        "",
    ]
    for lim in LIMITATIONS:
        lines.append(f"- {lim}")
    (out_dir / "report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Explore prime staircase reconstruction from stored Riemann zeros.")
    parser.add_argument("--out-dir", required=True, help="New output directory (must not already exist)")
    parser.add_argument("--max-x", type=int, default=100, help="Upper bound x for prime staircase (default: 100)")
    parser.add_argument("--ks", default="0,5,20,50", help="Comma-separated zero counts K (default: 0,5,20,50)")
    parser.add_argument("--zeros-csv", default=None, help="Optional path to zeros.csv")
    parser.add_argument("--points", type=int, default=1200, help="Horizontal grid resolution (default: 1200)")
    args = parser.parse_args()
    ks = [int(part.strip()) for part in args.ks.split(",") if part.strip()]
    summary = run_exploration(
        out_dir=Path(args.out_dir),
        max_x=args.max_x,
        ks=ks,
        zeros_csv=Path(args.zeros_csv) if args.zeros_csv else None,
        points=args.points,
    )
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
