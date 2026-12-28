# 新手友好探索脚本模板（Starter Templates）

> **历史文档** · 来源为 `fc9882b` 时的 `research/starters/README.md`。下文保留当时的说明和命令，链接已按归档位置调整。涉及的路径、版本和验收范围请与[原始记录](../../../STATUS.md)对照。新版用法见[项目首页](../../../README.md)。

这两个极简 Python 脚本面向**第一次打开本 `.science` 包、希望尽快跑出一张直观真图**的学习者与新研究者。

- 它们**不会覆盖**原研究（`results/`）或 OpenAI/math `7/8`（`extensions/openai-7-8/runs/`）的任何原始数据：输出目录如果已存在，脚本会主动拒绝写入，防止误覆历史证据。
- 它们**不联网下载任何外部文件**，直接利用包内已有数据或本地 Python 数学库运行。
- **科学边界**：这两个脚本都是帮助建立直觉和探索有限数值现象的工具，**不证明黎曼猜想（RH），也不证明 OpenAI/math 的 `Re(s) > 7/8` 无零半平面定理**。

---

## 模板 1：`explore_prime_waves.py` — 用零点“声波”重建素数阶梯

### 直观问题
如果只用包里记录的前 `K` 个真实零点（例如 `0, 5, 20, 50` 个），把它们对应的余弦/正弦波叠加到平滑直线 `y = x` 上，能把加权素数阶梯 `ψ(x) = Σ ln(p)`（对所有 `p^k ≤ x` 求和）还原到多像？如果把范围 `max-x` 调大到 `150` 或 `200`，需要多少个零点才能把台阶“震”出来？

### 依赖
仅需 Python 标准库 + `numpy` + `matplotlib`（Open-Science 默认 Python 内核自带）。

### 在 Fork 会话中运行示例
```bash
python extensions/openai-7-8/starters/explore_prime_waves.py \
  --out-dir my-runs/prime-waves-x100 \
  --max-x 100 \
  --ks 0,5,20,50
```
- `--zeros-csv`：可选，默认自动查找 `results/zeros.csv`（原研究前 100 零点），若不存在则退回 `extensions/openai-7-8/runs/n40/zeros.csv`。
- `--max-x`：探索上限（建议先试 `60`、`100`、`200`）。
- `--ks`：逗号分隔的零点个数序列，例如 `0,3,10,40,100`。

### 输出文件
- `prime-waves-comparison.png` & `.svg`：上半图展示经典素数计数阶梯 `π(x)` 与对数积分 `Li(x)`；下半图展示加权素数阶梯 `ψ(x)` 与不同 `K` 值零点叠加波的对比。
- `summary.json`：参数、输入零点文件 SHA-256、不同 `K` 下的均方根误差（RMSE）与最大误差。
- `report.md`：中文简要解读与科学边界声明。

---

## 模板 2：`explore_critical_strip_map.py` — 绘制临界带地形图与 7/8 文献边界

### 直观问题
在复平面临界带 `0 ≤ Re(s) ≤ 1` 里，选定一段你好奇的高度区间（例如 `t = 10 → 35` 或 `t = 35 → 60`），函数高度 `|ζ(σ + it)|` 的二维地形长什么样？零点“深井”出现在哪里？`Re(s) = 1/2` 临界线与文献声明的 `Re(s) > 7/8` 无零区在图上处于什么位置？

### 依赖
Python 标准库 + `numpy` + `matplotlib` + `mpmath`（若系统环境未安装 `mpmath`，脚本会自动探测包内携带的 `extensions/openai-7-8/vendor/`）。

### 在 Fork 会话中运行示例
```bash
python extensions/openai-7-8/starters/explore_critical_strip_map.py \
  --out-dir my-runs/strip-map-t10-35 \
  --t-min 10 \
  --t-max 35
```
- `--t-min` / `--t-max`：纵轴高度窗口（例如 `35` 到 `60`、`50` 到 `75`）。
- `--grid-sigma` / `--grid-t`：网格分辨率（默认 `49 x 75`，约 1–3 秒跑完；想要更细腻的图可提高到 `81 x 140`）。

### 输出文件
- `critical-strip-map.png` & `.svg`：`log10(|ζ(σ+it)|)` 地形热力图，标出 `Re(s)=1/2`、文献声明区域 `Re(s)>7/8` 及落入该窗口的已存零点位置。
- `summary.json`：窗口参数、网格最小值位置、落入窗口的已存零点列表、输入哈希与科学局限。
- `report.md`：中文简要解读与科学边界声明。
