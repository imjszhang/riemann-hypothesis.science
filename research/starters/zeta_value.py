#!/usr/bin/env python3
"""Standalone ζ(σ + it) value calculator (only needs mpmath).

Example:
  python3 zeta_value.py --sigma 0.5 --t 14.134725 --dps 30
  python3 zeta_value.py --sigma 0.875 --t 100

This prints a numerical value computed by mpmath; it is not a proof of any
statement about zeros. The browser viewer only opens the range that was sampled
against mpmath (0.1 <= sigma <= 2, |t| <= 100); this script has no such limit
other than practical runtime.
"""
from __future__ import annotations

from argparse import Namespace
import sys

if __package__:
    from .classroom_locale import StarterParser, translator
else:
    from classroom_locale import StarterParser, translator


def parse_args() -> Namespace:
    p = StarterParser("Evaluate the Riemann zeta function at sigma + i t (standalone, mpmath only).", "用 mpmath 计算 σ + it 处的黎曼 ζ 函数值。")
    p.add_argument("--sigma", type=float, default=0.5, help=p.tr("Real part sigma", "实部 σ"))
    p.add_argument("--t", type=float, default=14.134725, help=p.tr("Imaginary part t", "虚部 t"))
    p.add_argument("--dps", type=int, default=30, help=p.tr("Decimal digits (default 30)", "十进制位数（默认 30）"))
    return p.parse_args()


def main() -> int:
    args = parse_args()
    tr = translator(args.lang)
    try:
        import mpmath as mp
    except ImportError:
        print(tr("Install mpmath with python3 -m pip install mpmath", "需要 mpmath：python3 -m pip install mpmath"), file=sys.stderr)
        return 2
    if args.dps < 5 or args.dps > 200:
        print(tr("--dps must be between 5 and 200", "--dps 需在 5–200 之间"), file=sys.stderr)
        return 2
    if args.sigma == 1 and args.t == 0:
        print(tr("ζ(s) has a pole at s = 1. Choose another point.", "ζ(s) 在 s = 1 处有极点，请改用其他点。"), file=sys.stderr)
        return 2
    mp.mp.dps = args.dps + 10
    z = mp.zeta(mp.mpc(args.sigma, args.t))
    re, im = z.real, z.imag
    point = str(args.sigma) if args.t == 0 else f"{args.sigma} {'−' if args.t < 0 else '+'} {abs(args.t)}i"
    print(f"ζ({point})  [mpmath dps={args.dps}]")
    print(f"Re = {mp.nstr(re, args.dps + 2)}")
    print(f"Im = {mp.nstr(im, args.dps + 2)}")
    print(f"|ζ| = {mp.nstr(abs(z), args.dps + 2)}")
    print(f"arg = {mp.nstr(mp.arg(z), 12)} rad")
    print(tr("Note: This numerical value is not a proof of any claim about zeros.",
             "注意：数值近似不能证明任何有关零点的命题。"), file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
