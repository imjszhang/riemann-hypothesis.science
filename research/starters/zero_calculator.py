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

import argparse
import csv
import math
import sys


LIMITATIONS = [
    "mpmath.zetazero 在 Re(s)=1/2 上构造零点近似；有限零点不证明黎曼猜想，也不能排除线外零点。",
    "本脚本只做数值计算，不运行 Lean/Comparator，也不给出任何无零区域的证明。",
]


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Calculate zeta zeros on the critical line (standalone, mpmath only).")
    p.add_argument("--first", type=int, default=None, help="First zero index (1-based)")
    p.add_argument("--last", type=int, default=None, help="Last zero index (inclusive)")
    p.add_argument("--t-min", type=float, default=None, help="Lower height (Im rho >= t-min)")
    p.add_argument("--t-max", type=float, default=None, help="Upper height (Im rho <= t-max)")
    p.add_argument("--dps", type=int, default=15, help="Working decimal digits (default 15)")
    p.add_argument("--out", default=None, help="Optional CSV output path")
    return p.parse_args()


def main() -> int:
    args = parse_args()
    try:
        import mpmath as mp
    except ImportError:
        print("需要 mpmath：python3 -m pip install mpmath", file=sys.stderr)
        return 2
    if args.dps < 5:
        print("--dps 至少为 5", file=sys.stderr)
        return 2
    mp.mp.dps = max(args.dps + 5, 20)

    rows: list[tuple[int, float]] = []
    if args.t_min is not None or args.t_max is not None:
        t_min = float(args.t_min if args.t_min is not None else 0.0)
        t_max = float(args.t_max if args.t_max is not None else 100.0)
        if t_max <= t_min:
            print("--t-max 必须大于 --t-min", file=sys.stderr)
            return 2
        if t_max > 5000:
            print("为控制运行时间，本脚本的 --t-max 上限为 5000；请分段运行。", file=sys.stderr)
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
            print("--first 必须 >= 1 且 --last >= --first", file=sys.stderr)
            return 2
        if last - first + 1 > 2000:
            print("一次最多计算 2000 个零点；请缩小范围。", file=sys.stderr)
            return 2
        for idx in range(first, last + 1):
            rows.append((idx, float(mp.zetazero(idx).imag)))

    if not rows:
        print("该范围内没有找到零点。")
        return 0
    print(f"共 {len(rows)} 个零点（mpmath.zetazero，dps={args.dps}；只沿 Re(s)=1/2 构造）")
    print(f"{'index':>6}  {'height':>26}  {'gap':>14}")
    prev = None
    for idx, h in rows:
        gap = "" if prev is None else f"{h - prev:.10f}"
        print(f"{idx:6d}  {h:26.16f}  {gap:>14}")
        prev = h
    for line in LIMITATIONS:
        print("注意：" + line, file=sys.stderr)
    if args.out:
        with open(args.out, "w", encoding="utf-8", newline="") as f:
            w = csv.writer(f)
            w.writerow(["index", "height", "gap"])
            prev = None
            for idx, h in rows:
                w.writerow([idx, repr(h), "" if prev is None else repr(h - prev)])
                prev = h
        print(f"已写入 {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
