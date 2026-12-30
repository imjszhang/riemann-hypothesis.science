"""Compare six fixed grids with mpmath at the same binary64 coordinates."""
import csv
import hashlib
import json
import math
from pathlib import Path
import sys

import mpmath as mp


def measure(path):
    with path.open(encoding="utf-8", newline="") as data:
        rows = list(csv.DictReader(data))
    assert len(rows) == 65 * 65
    errors, hidden = [], 0
    for index, row in enumerate(rows):
        assert int(row["column"]) == index % 65 and int(row["row"]) == index // 65
        # float() recovers the JS input, including any binary rounding.
        point = mp.mpc(float(row["sigma"]), float(row["t"]))
        reference = mp.zeta(point)
        value = mp.mpc(float(row["zeta_re"]), float(row["zeta_im"]))
        errors.append(float(abs(reference - value)))
        magnitude = float(row["abs_zeta"])
        assert abs(magnitude - float(abs(value))) < 1e-14
        assert bool(row["phase_rad"]) == (magnitude >= 1e-10)
        if row["phase_rad"]:
            phase = float(mp.arg(value)) - float(row["phase_rad"])
            assert abs(math.remainder(phase, math.tau)) < 1e-13
        else:
            hidden += 1
    worst = max(errors)
    sample = rows[errors.index(worst)]
    return {
        "file": path.name, "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "points": len(rows), "phase_hidden": hidden, "max_abs_error": worst,
        "at": [float(sample[k]) for k in ("sigma", "t")],
        "mean_abs_error": math.fsum(errors) / len(errors),
    }


if __name__ == "__main__":
    if not __debug__:
        sys.exit("Run with assertions enabled")
    base = Path(sys.argv[1])
    mp.mp.dps = 40
    names = ["1-wide", "1-near", "2-detail", "14-wide", "28-wide", "28-detail"]
    grids = [measure(base / (name + ".csv")) for name in names]
    print(json.dumps({
        "python": sys.version.split()[0], "mpmath": mp.__version__, "dps": mp.mp.dps,
        "inputs": "CSV parsed as binary64", "grids": grids,
        "total_points": sum(g["points"] for g in grids),
        "max_abs_error": max(g["max_abs_error"] for g in grids),
    }, indent=2, allow_nan=False))
