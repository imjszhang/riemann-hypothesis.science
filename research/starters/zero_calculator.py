#!/usr/bin/env python3
"""Standalone zero calculator for the Riemann zeta function (only needs mpmath).

Examples:
  python3 zero_calculator.py --first 300 --last 500
  python3 zero_calculator.py --t-min 100 --t-max 200
  python3 zero_calculator.py --first 1 --last 100 --out zeros.csv

mpmath.zetazero constructs zeros on the critical line Re(s)=1/2. A finite list of
such zeros is NOT a proof of the Riemann Hypothesis and cannot rule out zeros off
the line. This script does not run Lean or any proof checker.
"""
from __future__ import annotations

import csv
from argparse import Namespace
import sys

if __package__:
    from .classroom_locale import StarterParser, translator
else:
    from classroom_locale import StarterParser, translator


def limitations(tr) -> list[str]:
    return [
        tr("mpmath.zetazero constructs approximate zeros on Re(s)=1/2. A finite sample cannot prove RH or exclude off-line zeros.",
           "mpmath.zetazero 在 Re(s)=1/2 上构造零点近似；有限零点不证明黎曼猜想，也不能排除线外零点。"),
        tr("This is a numerical calculation only. It runs neither Lean nor Comparator and proves no zero-free region.",
           "本脚本只做数值计算，不运行 Lean/Comparator，也不给出任何无零区域的证明。"),
    ]


def parse_args() -> Namespace:
    p = StarterParser("Calculate zeta zeros on the critical line (standalone, mpmath only).", "用 mpmath 计算黎曼 ζ 函数在临界线上的零点。")
    p.add_argument("--first", type=int, default=None, help=p.tr("First zero index (1-based)", "起始零点序号（从 1 开始）"))
    p.add_argument("--last", type=int, default=None, help=p.tr("Last zero index (inclusive)", "末尾零点序号（含）"))
    p.add_argument("--t-min", type=float, default=None, help=p.tr("Lower height (Im rho >= t-min)", "高度下界（Im ρ ≥ t-min）"))
    p.add_argument("--t-max", type=float, default=None, help=p.tr("Upper height (Im rho <= t-max)", "高度上界（Im ρ ≤ t-max）"))
    p.add_argument("--dps", type=int, default=15, help=p.tr("Working decimal digits (default 15)", "工作精度（默认 15 位十进制数字）"))
    p.add_argument("--out", default=None, help=p.tr("Optional CSV output path", "可选的 CSV 输出路径"))
    return p.parse_args()


def main() -> int:
    args = parse_args()
    tr = translator(args.lang)
    try:
        import mpmath as mp
    except ImportError:
        print(tr("Install mpmath with python3 -m pip install mpmath", "需要 mpmath：python3 -m pip install mpmath"), file=sys.stderr)
        return 2
    if args.dps < 5:
        print(tr("--dps must be at least 5", "--dps 至少为 5"), file=sys.stderr)
        return 2
    mp.mp.dps = max(args.dps + 5, 20)

    rows: list[tuple[int, float]] = []
    if args.t_min is not None or args.t_max is not None:
        t_min = float(args.t_min if args.t_min is not None else 0.0)
        t_max = float(args.t_max if args.t_max is not None else 100.0)
        if t_max <= t_min:
            print(tr("--t-max must be greater than --t-min", "--t-max 必须大于 --t-min"), file=sys.stderr)
            return 2
        if t_max > 5000:
            print(tr("To limit runtime, --t-max cannot exceed 5000. Choose a smaller range.", "为控制运行时间，本脚本的 --t-max 上限为 5000；请分段运行。"), file=sys.stderr)
            return 2
        # find first index with height >= t_min using nzeros (number of zeros with 0 < Im < t)
        lo = max(1, int(mp.nzeros(t_min)) if t_min > 0 else 1)
        idx = lo
        if idx > 1 and float(mp.zetazero(idx).imag) >= t_min:
            while idx > 1 and float(mp.zetazero(idx - 1).imag) >= t_min:
                idx -= 1
        elif idx == 1 and float(mp.zetazero(1).imag) < t_min:
            idx = max(1, int(mp.nzeros(t_min)))
        # walk forward until height exceeds t_max
        guard = idx + 20000
        while idx <= guard:
            h = float(mp.zetazero(idx).imag)
            if h > t_max:
                break
            if h >= t_min:
                rows.append((idx, h))
            idx += 1
    else:
        first = int(args.first if args.first is not None else 1)
        last = int(args.last if args.last is not None else first)
        if first < 1 or last < first:
            print(tr("Use 1 <= --first <= --last", "--first 必须 >= 1 且 --last >= --first"), file=sys.stderr)
            return 2
        if last - first + 1 > 2000:
            print(tr("Choose at most 2000 zeros per run.", "一次最多计算 2000 个零点；请缩小范围。"), file=sys.stderr)
            return 2
        for idx in range(first, last + 1):
            rows.append((idx, float(mp.zetazero(idx).imag)))

    if not rows:
        print(tr("No zeros found in this range.", "该范围内没有找到零点。"))
        return 0
    print(tr(f"Zeros found: {len(rows)} (mpmath.zetazero, dps={args.dps}, constructed only on Re(s)=1/2)", f"共 {len(rows)} 个零点（mpmath.zetazero，dps={args.dps}；只沿 Re(s)=1/2 构造）"))
    print(tr(f"{'index':>6}  {'height':>26}  {'gap':>14}", "  序号                        高度            间距"))
    prev = None
    for idx, h in rows:
        gap = "" if prev is None else f"{h - prev:.10f}"
        print(f"{idx:6d}  {h:26.16f}  {gap:>14}")
        prev = h
    for line in limitations(tr):
        print(tr("Note: ", "注意：") + line, file=sys.stderr)
    if args.out:
        with open(args.out, "w", encoding="utf-8", newline="") as f:
            w = csv.writer(f)
            w.writerow(["index", "height", "gap"])
            prev = None
            for idx, h in rows:
                w.writerow([idx, repr(h), "" if prev is None else repr(h - prev)])
                prev = h
        print(tr(f"Wrote {args.out}", f"已写入 {args.out}"))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
