#!/usr/bin/env python3
"""Standalone zero-spacing statistics (only needs mpmath).

Example:
  python3 zero_spacing.py --first 300 --last 500 --bins 15
  python3 zero_spacing.py --first 1 --last 100 --out spacing.json

Normalised spacing: s_n = (gamma_{n+1} - gamma_n) * log(gamma_mid / (2*pi)) / (2*pi).
Compares the histogram with Poisson e^{-s} and the GUE Wigner surmise
(32/pi^2) s^2 exp(-4 s^2 / pi).

Zeros come from mpmath.zetazero, which constructs them on Re(s)=1/2. Finite
samples do not prove RH or any asymptotic distribution theorem.
"""
from __future__ import annotations

import argparse
import csv
import json
import math
import sys


LIMITATIONS = [
    "零点由 mpmath.zetazero 沿 Re(s)=1/2 构造，不是全平面独立搜索，也不证明黎曼猜想。",
    "GUE 曲线是 Wigner 近似，不是对零点间距分布的定理；样本有限。",
]


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Normalised zero spacing statistics (standalone, mpmath only).")
    p.add_argument("--first", type=int, default=1, help="First zero index (1-based)")
    p.add_argument("--last", type=int, default=100, help="Last zero index (inclusive)")
    p.add_argument("--bins", type=int, default=15, help="Histogram bins (5-30)")
    p.add_argument("--max-s", type=float, default=3.0, help="Histogram upper edge for s (default 3.0)")
    p.add_argument("--dps", type=int, default=15, help="Working decimal digits (default 15)")
    p.add_argument("--out", default=None, help="Optional JSON output path")
    return p.parse_args()


def main() -> int:
    args = parse_args()
    try:
        import mpmath as mp
    except ImportError:
        print("需要 mpmath：python3 -m pip install mpmath", file=sys.stderr)
        return 2
    if args.first < 1 or args.last <= args.first:
        print("需要 1 <= --first < --last", file=sys.stderr)
        return 2
    if args.last - args.first + 1 > 2000:
        print("一次最多计算 2000 个零点；请缩小范围。", file=sys.stderr)
        return 2
    bins = max(5, min(30, args.bins))
    mp.mp.dps = max(args.dps + 5, 20)
    zeros = [float(mp.zetazero(i).imag) for i in range(args.first, args.last + 1)]
    spacings: list[float] = []
    for a, b in zip(zeros, zeros[1:]):
        mid = (a + b) * 0.5
        density = math.log(mid / (2 * math.pi)) / (2 * math.pi)
        if density > 0:
            spacings.append((b - a) * density)
    if len(spacings) < 5:
        print("样本太少，无法统计。", file=sys.stderr)
        return 2
    step = args.max_s / bins
    counts = [0] * bins
    for s in spacings:
        i = min(bins - 1, max(0, int(s / step)))
        counts[i] += 1
    density = [c / (len(spacings) * step) for c in counts]
    poisson = lambda s: math.exp(-s)
    gue = lambda s: (32 / (math.pi * math.pi)) * s * s * math.exp(-(4 / math.pi) * s * s)
    rms_p = math.sqrt(sum((density[i] - poisson((i + 0.5) * step)) ** 2 for i in range(bins)) / bins)
    rms_g = math.sqrt(sum((density[i] - gue((i + 0.5) * step)) ** 2 for i in range(bins)) / bins)
    mean = sum(spacings) / len(spacings)
    print(f"零点范围：第 {args.first}–{args.last} 个（共 {len(zeros)} 个零点，{len(spacings)} 个间距）")
    print(f"标准化间距：均值 {mean:.6f}，最小 {min(spacings):.6f}，最大 {max(spacings):.6f}")
    print(f"密度 RMS：对 Poisson {rms_p:.6f}，对 GUE 近似 {rms_g:.6f}")
    print(f"{'bin s':>14}  {'count':>6}  {'density':>10}")
    for i in range(bins):
        print(f"[{i * step:5.2f},{(i + 1) * step:5.2f})  {counts[i]:6d}  {density[i]:10.4f}")
    for line in LIMITATIONS:
        print("注意：" + line, file=sys.stderr)
    if args.out:
        payload = {
            "first": args.first, "last": args.last, "bins": bins, "maxS": args.max_s,
            "zeroCount": len(zeros), "spacingCount": len(spacings),
            "mean": mean, "min": min(spacings), "max": max(spacings),
            "rmsPoisson": rms_p, "rmsGue": rms_g,
            "histogram": [{"from": i * step, "to": (i + 1) * step, "count": counts[i], "density": density[i]} for i in range(bins)],
            "spacings": spacings,
            "limitations": LIMITATIONS,
        }
        with open(args.out, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
            f.write("\n")
        print(f"已写入 {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
