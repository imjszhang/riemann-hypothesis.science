# 自己算一遍

这五个脚本可在本机独立运行。网页内置的零点表来自预先计算的样本。用这些脚本可以重复计算其中一段、换一个范围，或者观察有限个零点对应的波形。

## 运行环境

以下命令从仓库根目录运行。请在自己的 Python 3 虚拟环境中安装所需依赖。前三个脚本只用 `mpmath`，绘图还需要 `numpy` 和 `matplotlib`。

```sh
python3 -m pip install mpmath
python3 -m pip install numpy matplotlib
```

## 数值计算

```sh
python3 research/starters/zero_calculator.py --first 1 --last 5 --dps 15
python3 research/starters/zero_spacing.py --first 1 --last 100 --bins 15
python3 research/starters/zeta_value.py --sigma 0.5 --t 14.134725 --dps 25
```

1. [零点计算器](zero_calculator.py)按序号输出高度和相邻间隔。也可用 `--t-min 100 --t-max 200` 按高度筛选，用 `--out` 另存到新的 CSV 文件。
2. [间距统计](zero_spacing.py)比较标准化间距直方图、Poisson 曲线与 GUE 的 Wigner 近似。可以改变样本范围观察变化，用 `--out` 另存到新的 JSON 文件。
3. [ζ 函数值](zeta_value.py)允许输入复数的实部和虚部。例子里的高度已四舍五入，代回后可以观察到非零的残差。

## 绘图

```sh
python3 research/starters/explore_prime_waves.py --out-dir .local/prime-waves-x100 --max-x 100 --ks 0,5,20,50
python3 research/starters/explore_critical_strip_map.py --out-dir .local/strip-t10-35 --t-min 10 --t-max 35
```

- [素数波形](explore_prime_waves.py)展示素数计数与加权台阶，比较使用不同数量的零点近似台阶时的误差。
- [临界带地形](explore_critical_strip_map.py)在指定的网格上计算 ζ 函数模长，把临界线、文献中的 7/8 边界和落在窗口内的参考零点叠加在图上。

两条绘图命令默认使用 [教室的零点表](../../presentation/assets/zeros-100.csv)，可用 `--zeros-csv` 选择含 `index` 和 `height` 的其他 CSV 文件。每次使用尚不存在的输出目录，脚本会保存 PNG、SVG、`summary.json` 和 `report.md`。

也可以通过[教室 CLI 或 MCP](../../mcp/README.md)运行这些脚本。若默认解释器缺少依赖，请将 `RIEMANN_PYTHON` 指向安装了相关库的 Python 可执行文件。

## 结果能说明什么

`mpmath.zetazero` 沿 `Re(s) = 1/2` 构造近似零点。有限的零点表、间距统计或网格采样无法排除临界带其他位置的零点，也不能证明黎曼猜想或 7/8 无零命题。图上的 7/8 边界来自[文献声明](../CLAIMS.md)。
