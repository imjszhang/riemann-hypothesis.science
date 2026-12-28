#!/usr/bin/env python3
"""Standalone zero-spacing statistics (only needs mpmath).

Example:
  python3 zero_spacing.py --first 300 --last 500 --bins 15
  python3 zero_spacing.py --first 1 --last 100 --out spacing.json

Normalized spacing: s_n = (gamma_{n+1} - gamma_n) * log(gamma_mid / (2*pi)) / (2*pi).
Compares the histogram with Poisson e^{-s} and the GUE Wigner surmise
(32/pi^2) s^2 exp(-4 s^2 / pi).

Zeros come from mpmath.zetazero, which constructs them on Re(s)=1/2. Finite
samples do not prove RH or any asymptotic distribution theorem.
"""
from __future__ import annotations

import json
import math
from argparse import Namespace
import sys

if __package__:
    from .classroom_locale import StarterParser, translator
else:
    from classroom_locale import StarterParser, translator


def limitations(tr) -> list[str]:
    return [
        tr("mpmath.zetazero constructs zeros on Re(s)=1/2. This does not search the whole plane or prove RH.",
           "零点由 mpmath.zetazero 沿 Re(s)=1/2 构造，不是全平面独立搜索，也不证明黎曼猜想。"),
        tr("The GUE curve is the Wigner surmise. A finite sample does not establish a spacing law.",
           "GUE 曲线采用维格纳近似。有限样本无法证明零点间距的分布规律。"),
    ]


def parse_args() -> Namespace:
    p = StarterParser("Normalized zero spacing statistics (standalone, mpmath only).", "用 mpmath 统计零点的归一化间距。")
    p.add_argument("--first", type=int, default=1, help=p.tr("First zero index (1-based)", "起始零点序号（从 1 开始）"))
    p.add_argument("--last", type=int, default=100, help=p.tr("Last zero index (inclusive)", "末尾零点序号（含）"))
    p.add_argument("--bins", type=int, default=15, help=p.tr("Histogram bins (5-30)", "直方图区间数（5–30）"))
    p.add_argument("--max-s", type=float, default=3.0, help=p.tr("Upper limit of the plotted range (default 3.0). Larger gaps go in the last bin.", "直方图的显示上限（默认 3.0），更大的间距计入最后一组"))
    p.add_argument("--dps", type=int, default=15, help=p.tr("Working decimal digits (default 15)", "工作精度（默认 15 位十进制数字）"))
    p.add_argument("--out", default=None, help=p.tr("Optional JSON output path", "可选的 JSON 输出路径"))
    return p.parse_args()


def main() -> int:
    args = parse_args()
    tr = translator(args.lang)
    try:
        import mpmath as mp
    except ImportError:
        print(tr("Install mpmath with python3 -m pip install mpmath", "需要 mpmath：python3 -m pip install mpmath"), file=sys.stderr)
        return 2
    if args.first < 1 or args.last <= args.first:
        print(tr("Use 1 <= --first < --last", "需要 1 <= --first < --last"), file=sys.stderr)
        return 2
    if args.last - args.first + 1 > 2000:
        print(tr("Choose at most 2000 zeros per run.", "一次最多计算 2000 个零点；请缩小范围。"), file=sys.stderr)
        return 2
    if args.max_s <= 0:
        print(tr("--max-s must be positive", "--max-s 必须为正数"), file=sys.stderr)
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
        print(tr("Too few samples. Choose at least six zeros.", "样本太少，请至少选择 6 个零点。"), file=sys.stderr)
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
    print(tr(f"Indices {args.first}–{args.last} ({len(zeros)} zeros, {len(spacings)} gaps)", f"零点范围：第 {args.first}–{args.last} 个（共 {len(zeros)} 个零点，{len(spacings)} 个间距）"))
    print(tr(f"Normalized spacing: mean {mean:.6f}, min {min(spacings):.6f}, max {max(spacings):.6f}", f"归一化间距：均值 {mean:.6f}，最小 {min(spacings):.6f}，最大 {max(spacings):.6f}"))
    print(tr(f"RMS differences in density: Poisson {rms_p:.6f}, GUE approximation {rms_g:.6f}", f"密度的均方根差：与泊松模型相比为 {rms_p:.6f}，与 GUE 近似相比为 {rms_g:.6f}"))
    print(tr(f"{'bin s':>14}  {'count':>6}  {'density':>10}", "        区间 s    计数        密度"))
    for i in range(bins):
        print(f"[{i * step:5.2f},{(i + 1) * step:5.2f})  {counts[i]:6d}  {density[i]:10.4f}")
    notes = limitations(tr)
    if max(spacings) >= args.max_s:
        notes.append(tr(
            f"The last bin also includes gaps with s ≥ {args.max_s:g}. Its density uses the same bin width as the other bars.",
            f"间距 s ≥ {args.max_s:g} 的样本也计入最后一组。计算密度时仍使用与其他组相同的组距。"))
    for line in notes:
        print(tr("Note: ", "注意：") + line, file=sys.stderr)
    if args.out:
        payload = {
            "first": args.first, "last": args.last, "bins": bins, "maxS": args.max_s,
            "zeroCount": len(zeros), "spacingCount": len(spacings),
            "mean": mean, "min": min(spacings), "max": max(spacings),
            "rmsPoisson": rms_p, "rmsGue": rms_g,
            "histogram": [{"from": i * step, "to": (i + 1) * step, "count": counts[i], "density": density[i]} for i in range(bins)],
            "spacings": spacings,
            "language": args.lang, "limitations": notes,
        }
        with open(args.out, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
            f.write("\n")
        print(tr(f"Wrote {args.out}", f"已写入 {args.out}"))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
