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

import argparse
import cmath
import sys


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Evaluate the Riemann zeta function at sigma + i t (standalone, mpmath only).")
    p.add_argument("--sigma", type=float, default=0.5, help="Real part sigma")
    p.add_argument("--t", type=float, default=14.134725, help="Imaginary part t")
    p.add_argument("--dps", type=int, default=30, help="Decimal digits (default 30)")
    return p.parse_args()


def main() -> int:
    args = parse_args()
    try:
        import mpmath as mp
    except ImportError:
        print("需要 mpmath：python3 -m pip install mpmath", file=sys.stderr)
        return 2
    if args.dps < 5 or args.dps > 200:
        print("--dps 需在 5–200 之间", file=sys.stderr)
        return 2
    mp.mp.dps = args.dps + 10
    z = mp.zeta(mp.mpc(args.sigma, args.t))
    re, im = z.real, z.imag
    print(f"ζ({args.sigma} + {args.t}i)  [mpmath dps={args.dps}]")
    print(f"Re = {mp.nstr(re, args.dps + 2)}")
    print(f"Im = {mp.nstr(im, args.dps + 2)}")
    print(f"|ζ| = {mp.nstr(abs(z), args.dps + 2)}")
    print(f"arg = {mp.nstr(mp.arg(z), 12)} rad")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
