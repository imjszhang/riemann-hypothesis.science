"""Task 001: finite critical-line approximations, not a proof of any zero-free theorem.

CLI and Notebook use the same run_experiment function. Output directories are
immutable: choose a new directory for a rerun. No source is fetched at execution.
"""
from __future__ import annotations

import argparse
import csv
from datetime import datetime, timezone
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import platform
import shutil
import sys
import traceback
import uuid

import mpmath as mp


LIMITATIONS = [
    "mpmath.zetazero constructs approximations on Re(s)=1/2; observing that real part is not an independent search for off-line zeros.",
    "This finite experiment proves neither RH nor the 7/8 zero-free theorem; it supplies no independent completeness certificate.",
    "The 7/8 boundary is a statement from the pinned OpenAI/math source, not a boundary inferred from these samples.",
    "Working-precision residuals include evaluation rounding. The 80-digit reevaluation retains the original binary root approximation; it does not recompute that root.",
    "No Lean, Comparator or independent proof-kernel replay is performed by this script.",
]


def now():
    return datetime.now(timezone.utc).isoformat()


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def binary(value):
    """Store the exact dyadic approximation without JSON integer truncation."""
    sign, mantissa, exponent, bitcount = value._mpf_
    return [int(sign), str(mantissa), int(exponent), int(bitcount)]


def save_json(path, data):
    Path(path).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def figures(out, rows, precisions, n, evaluation_dps):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    matplotlib.rcParams.update({"font.family": "DejaVu Sans", "svg.fonttype": "none"})
    figdir = out / "figures"
    figdir.mkdir()
    highest = [r for r in rows if r["rootDps"] == max(precisions)]
    fig, ax = plt.subplots(figsize=(8, 5), layout="constrained")
    ax.axvspan(.875, 1.03, color="#dce9df", label="Re(s) > 7/8: source claim")
    ax.axvline(.875, color="#779680", linestyle="--", linewidth=1.2)
    ax.axvline(.5, color="#264d4a", linewidth=1)
    ax.scatter([.5] * n, [float(r["height"]) for r in highest], s=22, color="#b76b36",
               label=f"{n} indexed approximations, {max(precisions)} dps")
    ax.set(xlim=(0, 1.03), ylim=(0, float(highest[-1]["height"]) * 1.08), xlabel="Real part σ",
           ylabel="Imaginary part t", title="Critical-line approximations and a literature boundary")
    ax.set_xticks([0, .5, .875, 1], ["0", "1/2", "7/8", "1"])
    ax.legend(loc="upper left", fontsize=8)
    fig.text(.5, -.025, "Points are constructed on the critical line. This plot does not test all zeros.", ha="center", fontsize=8)
    fig.savefig(figdir / "zero-locations.svg", bbox_inches="tight", metadata={"Date": None})
    plt.close(fig)

    fig, ax = plt.subplots(figsize=(8, 5), layout="constrained")
    colors = ["#b76b36", "#235d73", "#6b4e87", "#547644"]
    zero_count = 0
    for k, dps in enumerate(precisions):
        subset = [r for r in rows if r["rootDps"] == dps]
        for key, style, suffix in [("evaluationResidual", "-", f"evaluated at {evaluation_dps} dps"),
                                   ("workingResidual", ":", "evaluated at root precision")]:
            values = [float(r[key]) for r in subset]
            zero_count += sum(v == 0 for v in values)
            # A zero cannot be displayed on a logarithmic axis; never replace it with invented data.
            ys = [v if v > 0 else float("nan") for v in values]
            ax.semilogy([r["index"] for r in subset], ys, linestyle=style, marker="o", markersize=3,
                        color=colors[k % len(colors)], label=f"Root {dps} dps; {suffix}")
    ax.set(xlabel="Zero index", ylabel="|ζ(approximation)|", title=f"Precision experiment · N={n}")
    ax.grid(True, which="major", alpha=.2)
    ax.legend(fontsize=8)
    if zero_count:
        fig.text(.5, -.025, f"{zero_count} exact-zero residual samples omitted from log scale; inspect CSV.", ha="center", fontsize=8)
    fig.savefig(figdir / "residuals.svg", bbox_inches="tight", metadata={"Date": None})
    plt.close(fig)


def run_experiment(n, out_dir, precisions=(30, 60), evaluation_dps=80,
                   execution_context="shell", operator="unspecified", session_id=None,
                   sources_dir=None, previous_run_id=None):
    """Run in the invoking Python process; execution_context is caller-declared metadata.

    A claim of Open-Science Notebook execution must also have product execution
    evidence. This field alone is not proof of that execution environment.
    """
    n = int(n)
    precisions = sorted(set(int(p) for p in precisions))
    if not 1 <= n <= 1000 or not precisions or min(precisions) < 15:
        raise ValueError("Require 1 <= n <= 1000 and root precisions >= 15 dps")
    if evaluation_dps < max(precisions) + 10:
        raise ValueError("Evaluation precision must be at least 10 digits above all root precisions")
    if execution_context not in ("shell", "open-science-notebook"):
        raise ValueError("Unknown execution context")
    if execution_context == "open-science-notebook" and not session_id:
        raise ValueError("Notebook metadata requires the actual session ID")
    out = Path(out_dir).resolve()
    out.mkdir(parents=True, exist_ok=False)
    started = now()
    run_id = "zero-precision-" + str(uuid.uuid4())
    running = {"runId": run_id, "status": "running", "startedAt": started,
               "parameters": {"n": n, "precisions": precisions, "evaluationDps": evaluation_dps}}
    save_json(out / "execution-status.json", running)
    try:
        code_dir = out / "code"
        code_dir.mkdir()
        script = Path(__file__).resolve()
        shutil.copyfile(script, code_dir / script.name)
        source_info = {"path": "code/" + script.name, "sha256": sha256(script)}
        inputs = []
        if sources_dir is not None:
            source_root = Path(sources_dir).resolve()
            index_path = source_root / "source-index.json"
            index = json.loads(index_path.read_text())
            dest = out / "sources"
            dest.mkdir()
            for entry in index["files"]:
                rel = entry["file"]
                if entry.get("error"):
                    raise ValueError(f"Source fetch was incomplete: {rel}")
                if Path(rel).name != rel or rel in (".", ".."):
                    raise ValueError("Only source-index basename entries are admitted")
                src = source_root / rel
                if sha256(src) != entry["sha256"] or src.stat().st_size != entry["bytes"]:
                    raise ValueError(f"Source identity mismatch: {rel}")
                shutil.copyfile(src, dest / rel)
                inputs.append({"path": "sources/" + rel, "sha256": entry["sha256"], "url": entry["url"]})
            shutil.copyfile(index_path, dest / "source-index.json")
        rows = []
        root_objects = {}
        for dps in precisions:
            for index in range(1, n + 1):
                with mp.workdps(dps):
                    root = mp.zetazero(index)
                    working = abs(mp.zeta(root))
                    root_objects[(dps, index)] = root
                    root_binary = binary(root.imag)
                # Retain the exact object from the lower-precision root operation.
                # Do not parse a rounded display string or recompute the root here.
                with mp.workdps(evaluation_dps):
                    reevaluated = abs(mp.zeta(root))
                    rows.append({"index": index, "rootDps": dps, "evaluationDps": evaluation_dps,
                                 "real": mp.nstr(root.real, 5),
                                 "height": mp.nstr(root.imag, evaluation_dps),
                                 "workingResidual": mp.nstr(working, 20),
                                 "evaluationResidual": mp.nstr(reevaluated, 20),
                                 "heightBinary": root_binary})
        columns = ["index", "rootDps", "evaluationDps", "real", "height", "workingResidual", "evaluationResidual", "heightBinary"]
        with (out / "zeros.csv").open("w", newline="", encoding="utf-8") as stream:
            writer = csv.DictWriter(stream, fieldnames=columns)
            writer.writeheader()
            for row in rows:
                writer.writerow({**row, "heightBinary": json.dumps(row["heightBinary"])})
        with mp.workdps(evaluation_dps):
            summary = {"byPrecision": [], "rowCount": len(rows)}
            for dps in precisions:
                subset = [r for r in rows if r["rootDps"] == dps]
                summary["byPrecision"].append({"rootDps": dps,
                    "maxWorkingResidual": mp.nstr(max(mp.mpf(r["workingResidual"]) for r in subset), 12),
                    "maxEvaluationResidual": mp.nstr(max(mp.mpf(r["evaluationResidual"]) for r in subset), 12)})
            summary["maxHeightDifferenceLowestVsHighestPrecision"] = mp.nstr(max(
                abs(root_objects[(precisions[0], i)].imag - root_objects[(precisions[-1], i)].imag)
                for i in range(1, n + 1)), 20)
        figures(out, rows, precisions, n, evaluation_dps)
        environment = {"python": platform.python_version(), "implementation": platform.python_implementation(),
                       "os": platform.system(), "osRelease": platform.release(), "arch": platform.machine(),
                       "mpmath": mp.__version__, "matplotlib": importlib.metadata.version("matplotlib"),
                       "plotBackend": "Agg", "processId": os.getpid()}
        completed = now()
        lines = ["# Task 001 — actual finite precision experiment", "", f"Run: `{run_id}`", "",
                 f"Started: {started}; completed: {completed}.", "",
                 f"Caller-declared context: `{execution_context}`; operator: `{operator}`.",
                 "Product logs are required separately to establish Notebook/session execution.", "",
                 f"N={n}; independently recomputed root precisions={precisions}; reevaluation={evaluation_dps} dps.", "",
                 "| Root dps | Maximum working residual | Maximum reevaluated residual |", "|---|---|---|"]
        for item in summary["byPrecision"]:
            lines.append(f"| {item['rootDps']} | {item['maxWorkingResidual']} | {item['maxEvaluationResidual']} |")
        lines += ["", "Reevaluation uses the original binary root object, not a displayed decimal rounded and parsed back.",
                  "The dyadic representation (sign, mantissa string, exponent, bit count) is saved in JSON/CSV for checking.",
                  "", "## Limits", ""] + ["- " + v for v in LIMITATIONS]
        lines += ["", "## Continue", "", "Fork the actual research session, change N to 40 (or change the precision pair), run into a new directory, rebuild the presentation and compare the resulting files. Preserve this run.", ""]
        (out / "run-report.md").write_text("\n".join(lines), encoding="utf-8")
        (out / "environment.txt").write_text("\n".join(f"{k}={v}" for k, v in environment.items()) + "\n")
        inventory = [{"path": p.relative_to(out).as_posix(), "sha256": sha256(p), "bytes": p.stat().st_size}
                     for p in sorted(out.rglob("*")) if p.is_file() and p.name != "execution-status.json"]
        result = {"schemaVersion": 1, "experiment": "task-001-zero-precision", "runId": run_id,
                  "status": "completed", "startedAt": started, "completedAt": completed,
                  "previousRunId": previous_run_id,
                  "execution": {"context": execution_context, "operator": operator, "sessionId": session_id,
                                "metadataIsCallerDeclared": True},
                  "parameters": running["parameters"], "environment": environment,
                  "sourceCode": source_info, "inputs": inputs, "summary": summary,
                  "limitations": LIMITATIONS, "rows": rows, "files": inventory}
        save_json(out / "run.json", result)
        save_json(out / "execution-status.json", {**running, "status": "completed", "completedAt": completed,
                                                    "runJsonSha256": sha256(out / "run.json")})
        return result
    except BaseException as error:
        save_json(out / "execution-status.json", {**running, "status": "failed", "failedAt": now(),
                                                   "error": str(error), "traceback": traceback.format_exc()})
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--n", type=int, default=20)
    parser.add_argument("--out-dir", required=True)
    parser.add_argument("--precisions", default="30,60")
    parser.add_argument("--evaluation-dps", type=int, default=80)
    parser.add_argument("--execution-context", choices=["shell", "open-science-notebook"], default="shell")
    parser.add_argument("--operator", default="unspecified")
    parser.add_argument("--session-id")
    parser.add_argument("--sources-dir")
    parser.add_argument("--previous-run-id")
    args = parser.parse_args()
    result = run_experiment(args.n, args.out_dir, [int(v) for v in args.precisions.split(",")],
                            args.evaluation_dps, args.execution_context, args.operator,
                            args.session_id, args.sources_dir, args.previous_run_id)
    print(json.dumps({"runId": result["runId"], "status": result["status"],
                      "parameters": result["parameters"], "summary": result["summary"]}, indent=2))


if __name__ == "__main__":
    main()
