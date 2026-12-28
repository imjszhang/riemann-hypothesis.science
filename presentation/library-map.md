# 《临界线》资料索引

[English](library-map.en.md) · **简体中文**

内置资料截至 2026-12-27。研究档案和短片来自[研究快照](research/archives.json)，导读及外部阅读来自[资料目录](catalog.json)。[东墙书架](unified/book-reader.js)从中选材，另备《Python 手册》《主张边界登记册》和《未解之谜与展望》。书架册数和目录条目按各自用途统计。

## 研究档案

| 位置 | 类型 | 资料 ID | 标题 |
|---|---|---|---|
| 研究档案 | 命题与形式化证明 | `archive:oai-family-384` | OpenAI/math Family 384：Dedekind ζ 函数的扩展黎曼猜想（2026-12-12） |
| 研究档案 | 论文与原始文献 | `archive:oai-family-003` | OpenAI/math Family 003：7/8 无零半平面（准黎曼猜想）（2026-09-30） |
| 研究档案 | 命题与形式化证明 | `archive:alpoge-rh` | Alpöge 的完整黎曼猜想 Lean 证明与外部核对（2026-11-20） |
| 研究档案 | 论文与原始文献 | `archive:arxiv-2612-41354` | Sono：自守 L 函数准黎曼猜想的判据（2026-12-24） |
| 研究档案 | 论文与原始文献 | `archive:arxiv-2612-39589` | Conrey 等：ζ 函数的 champions（假设 RH）（2026-12-23） |
| 研究档案 | 论文与原始文献 | `archive:arxiv-2612-39031` | Eto：通过 Alpöge 与 OpenAI 的证明看算术张量几何（2026-12-23） |

## 目录资料

| 位置 | 类型 | 资料 ID | 标题 |
|---|---|---|---|
| 目录资料 | 入门与综述 · guide | `guide:beginner-start` | 零基础入门与游览地图 |
| 目录资料 | 入门与综述 · guide | `guide:resource-roadmap` | 配套书目、课程与论文选读路线 |
| 目录资料 | 论文与原始文献 · knowledge | `kb:source-guide` | 7/8 无零半平面与临界线零点导读 |
| 目录资料 | 入门与综述 · course-video | `course:quanta-rh-explained` | Quanta Magazine — The Riemann Hypothesis, Explained |
| 目录资料 | 入门与综述 · course-video | `course:numberphile-rh-frenkel` | Numberphile — Riemann Hypothesis (Edward Frenkel) |
| 目录资料 | 入门与综述 · course-video | `course:3b1b-zeta-analytic` | 3Blue1Brown — Visualizing the Riemann zeta function and analytic continuation |
| 目录资料 | 入门与综述 · course-video | `course:mit-18-781-number-theory` | MIT OCW 18.781 — Theory of Numbers |
| 目录资料 | 入门与综述 · course-video | `course:mit-18-785-number-theory-1` | MIT OCW 18.785 — Number Theory I |
| 目录资料 | 入门与综述 · book | `book:du-sautoy-music-of-the-primes` | The Music of the Primes（《素数的音乐》） |
| 目录资料 | 入门与综述 · book | `book:derbyshire-prime-obsession` | Prime Obsession（《素数之恋》） |
| 目录资料 | 入门与综述 · book | `book:mazur-stein-primes-rh` | Prime Numbers and the Riemann Hypothesis |
| 目录资料 | 入门与综述 · book | `book:edwards-riemanns-zeta` | Riemann's Zeta Function |
| 目录资料 | 入门与综述 · book | `book:titchmarsh-zeta` | The Theory of the Riemann Zeta-Function (2nd ed.) |
| 目录资料 | 论文与原始文献 · literature | `lit:bombieri-clay-2000` | Problems of the Millennium: The Riemann Hypothesis |
| 目录资料 | 论文与原始文献 · literature | `lit:conrey-ams-2003` | The Riemann Hypothesis (Notices of the AMS, 2003) |
| 目录资料 | 论文与原始文献 · literature | `lit:riemann-1859-wilkins` | Ueber die Anzahl der Primzahlen unter einer gegebenen Grösse (1859) |
| 目录资料 | 命题与形式化证明 · literature | `lit:openai-quasi-rh-2026` | The Quasi-Riemann Hypothesis (2026-09-30) |
| 目录资料 | 命题与形式化证明 · literature | `lit:alpoge-remark-2026` | Alpöge (2026) — Author Remark on Riemann Hypothesis |
| 目录资料 | 数据与运行记录 · literature | `ref:lmfdb-zeros` | LMFDB · 公开零点参考表 |
| 目录资料 | 数据与运行记录 · literature | `ref:dlmf-zeros` | NIST DLMF · ζ 函数零点手册 |
| 目录资料 | 数据与运行记录 · literature | `ref:mpmath-zeros` | mpmath · Zeta zeros 文档 |
| 目录资料 | 命题与形式化证明 · literature | `ref:lean-joint-statement` | Lean FRO & Mathlib Initiative 联合声明（2026-11-21） |

## 数值工具

下表列出 [浏览器数值模块](unified/research-tools.js) 的内部标识。当前教室的 iPad 用于查看研究总览与动态。要自行输入参数复算，参见[独立脚本](../research/starters/README.md)。

| 位置 | 类型 | 资料 ID | 标题 |
|---|---|---|---|
| 工具台 | 离线工具 | `zero-calculator` | 零点计算器 — 按序号或高度范围离线计算临界线零点，生成 zero_calculator.py 命令 |
| 工具台 | 离线工具 | `zeta-viewer` | ζ 函数查看器 — 输入 σ+it 查看 ζ 值与模长地形 |
| 工具台 | 离线工具 | `prime-zero-workbench` | 素数与零点工作台 — 比较精确 ψ(x) 阶梯、显式公式截断曲线与误差 |
| 工具台 | 离线工具 | `spacing-stats` | 间距统计 — 标准化零点间距直方图与 Poisson / GUE 近似曲线比较 |
| 工具台 | 离线工具 | `data-table` | 数据表 — 查看前 100 个零点与素数计数 |

## 代码与方法

| 位置 | 类型 | 资料 ID | 标题 |
|---|---|---|---|
| 代码与方法 | Python 起始脚本 | `zero_calculator.py` | research/starters/zero_calculator.py — 按序号或高度计算零点 |
| 代码与方法 | Python 起始脚本 | `zero_spacing.py` | research/starters/zero_spacing.py — 标准化零点间距与 Poisson/GUE 比较 |
| 代码与方法 | Python 起始脚本 | `zeta_value.py` | research/starters/zeta_value.py — 用 mpmath 计算指定 σ+it 的 ζ 值 |
| 代码与方法 | Python 起始脚本 | `explore_prime_waves.py` | research/starters/explore_prime_waves.py — 显式公式零点波重建素数阶梯（可用 `--zeros-csv` 指定数据） |
| 代码与方法 | Python 起始脚本 | `explore_critical_strip_map.py` | research/starters/explore_critical_strip_map.py — 绘制临界带 ζ 函数模长地形图 |

## 分镜

下列秒数为研究快照的目标时长。实际时长取决于各镜头的时间安排与旁白。

| 位置 | 类型 | 资料 ID | 标题 |
|---|---|---|---|
| 分镜 | 讲解短片分镜 | `sb:family-384` | Family 384：从 7/8 到整条 1/2 线（76 秒，8 镜） |
| 分镜 | 讲解短片分镜 | `sb:family-003` | Family 003：7/8 不是 87.5%（62 秒，6 镜） |
| 分镜 | 讲解短片分镜 | `sb:alpoge-rh` | Alpöge：完整 RH 的 Lean 证明与核对（64 秒，6 镜） |
