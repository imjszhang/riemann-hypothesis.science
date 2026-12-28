# Run a finite experiment

**English** · [简体中文](README.md)

Use these scripts to recompute part of the classroom's precomputed table, change the range or draw waves from a finite set of zeros.

## Set up Python

From the classroom folder, run `node scripts/classroom-cli.mjs run zero_calculator --first 1 --last 5`. The [CLI and MCP](../../mcp/README.en.md) use the same [on-demand setup](setup.md) and save each run for verification.

To run the scripts directly, use a Python 3.10+ virtual environment from the project root. The first three scripts use `mpmath`. For plots install `numpy` and `matplotlib` as well.

```sh
python3 -m pip install mpmath
python3 -m pip install numpy matplotlib
```

Keep [classroom_locale.py](classroom_locale.py) beside the scripts. The default output is English. Pass `--lang zh-CN` or `--lang zh` for Chinese, including with `--help`. Parameter names, numeric fields and CSV columns remain stable.

## Calculate

```sh
python3 research/starters/zero_calculator.py --first 1 --last 5 --dps 15
python3 research/starters/zero_spacing.py --first 1 --last 100 --bins 15
python3 research/starters/zeta_value.py --sigma 0.5 --t 14.134725 --dps 25
```

1. The [zero calculator](zero_calculator.py) lists heights and neighboring gaps by index. Filter by height with `--t-min 100 --t-max 200`. Use `--out` for a new CSV file.
2. The [spacing script](zero_spacing.py) compares the density of normalized gaps with the exponential density for a Poisson process and the Wigner surmise for the GUE. Select at least six zeros. The last bin includes gaps at or above `--max-s`. Use `--out` to save the results as JSON.
3. The [ζ evaluator](zeta_value.py) takes the real and imaginary parts of a complex argument. The rounded height above leaves a small nonzero residual.

## Plot

```sh
python3 research/starters/explore_prime_waves.py --out-dir .local/prime-waves-en-x100 --max-x 100 --ks 0,5,20,50
python3 research/starters/explore_critical_strip_map.py --out-dir .local/strip-en-t10-35 --t-min 10 --t-max 35
```

- [Prime waves](explore_prime_waves.py) compares the prime count and the weighted staircase, then measures approximation errors as the number of zeros varies.
- [Critical strip](explore_critical_strip_map.py) evaluates the magnitude of ζ on a grid. It marks the critical line, the cited 7/8 boundary and reference zeros within the selected window.

The default input is the [classroom table](../../presentation/assets/zeros-100.csv). Override it with `--zeros-csv` and a file containing `index` and `height` columns. Supply a new output directory for each run. It will contain PNG, SVG, `summary.json` and `report.md` files.

For Chinese labels, Matplotlib loads the bundled [Plot CJK subset](fonts/OFL.txt) for the current process. If neither the subset nor a supported system font is available, the plot uses English labels and the report stays in Chinese. Check `language` and `plotLanguage` in the summary.

## Interpret the result

`mpmath.zetazero` constructs approximate zeros on `Re(s) = 1/2`. These samples, histograms and finite grids cannot rule out zeros elsewhere or prove RH or the 7/8 statement. The boundary shown on the plot comes from a [source claim](../CLAIMS.en.md).
