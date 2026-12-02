# Task 001 executable experiment

`run_zero_precision.py` performs the finite calculation described in
`research/tasks/001-openai-zero-check.md`. It writes into a **new** directory
and refuses to overwrite existing runs. It does not create an Open-Science
session or package, and it does not execute Lean.

## Dependencies

The actual implementation smoke environment was Python 3.13.14 on Darwin
arm64, with mpmath 1.3.0 and Matplotlib 3.11.2. `requirements.lock.txt`
records that environment's installed packages; it is not a claim of support
for every Python/platform combination. The script records the versions
actually used at execution. Matplotlib uses its Agg backend and bundled
DejaVu font; no GUI or network is required for calculation.

## Shell execution

```sh
python research/experiment/run_zero_precision.py \
  --n 20 --precisions 30,60 --evaluation-dps 80 \
  --out-dir .local/runs/zero-n20 \
  --sources-dir .local/sources/openai-math-3344da5 \
  --operator ACTUAL_OPERATOR
```

This records `shell`, not Notebook execution. A shell run is not a substitute
for the actual Open-Science Notebook execution required by task 001.

## Notebook execution

Run in the actual product Notebook after the files and dependencies are
available to its Python runtime. Use the actual session ID:

```python
import runpy
experiment = runpy.run_path("research/experiment/run_zero_precision.py")
result = experiment["run_experiment"](
    n=20,
    out_dir="runs/zero-n20",
    precisions=(30, 60),
    evaluation_dps=80,
    execution_context="open-science-notebook",
    operator="ACTUAL_OPERATOR",
    session_id="ACTUAL_SESSION_ID",
    sources_dir="sources/openai-math-3344da5",
)
print(result["runId"], result["parameters"], result["summary"])
```

Paths are examples resolved by the actual runtime. Caller-declared metadata
is marked as such; retain product execution logs separately to substantiate
the environment. If this runtime cannot read these files, record the error
and use supported product file/Notebook operations; do not relabel a shell
run as a Notebook run.

## Outputs

- `run.json`: run identity, parameters, rows, dependency versions, input
  identities, output hashes, limitations, and optional previous run ID.
- `zeros.csv`: every index and precision, root height, working and
  higher-precision evaluation residuals, exact binary height representation.
- `figures/zero-locations.svg`, `figures/residuals.svg`: standalone plots.
- `run-report.md`: observed maxima, execution description and limitations.
- `code/run_zero_precision.py`: exact script snapshot.
- `sources/`: optional verified copies of pinned originals and their index.
- `execution-status.json`: completed or failed execution; a failed directory
  remains for diagnosis rather than being silently reused.

Decimal values remain strings. `heightBinary` stores
`[sign, mantissa_as_string, exponent, bit_count]`, preserving the exact dyadic
number even when consumed by JavaScript. The `files` inventory excludes
`run.json` and `execution-status.json` to avoid circular hashes; the latter
records the final `run.json` hash.

Fork continuation sets N=40, writes another new directory, and supplies
`previous_run_id` / `--previous-run-id` from the parent result. The presentation
must be regenerated from that directory; browsing an existing zero slider
does not count as computing the continuation.

See [source-guide.md](source-guide.md) for the read scope and attribution.
