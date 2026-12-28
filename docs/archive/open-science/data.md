# Frozen Research Data & Classroom Assets

> **历史文档** · 来源为 `fc9882b` 时的 `data/README.md`。下文保留当时的说明和命令，链接已按归档位置调整。涉及的路径、版本和验收范围请与[原始记录](../../../STATUS.md)对照。新版用法见[项目首页](../../../README.md)。

本目录保存构建与运行 `Riemann Hypothesis.science` 所需的只读冻结研究数据、历史参考档案与原生讲解短片，确保在任何新设备上 `git clone` 后均可离线完成本地构建与预览。

> **不要直接就地改写本目录下的冻结文件。** 所有构建适配器在装配时都会逐文件核验 SHA-256；如需开展新实验或修改参数，请在新目录（或 Open-Science Fork 会话）中执行并保存新的运行记录。

## 目录结构与来源归因

| 目录 | 内容与数量 | 来源与归因边界 |
|---|---|---|
| `data/legacy-classroom/` | 127 份历史文件 + `extraction-record.json`（~18 MB） | 继承自旧原生包 *Riemann Hypothesis 2026 — Proof Verification*（包 SHA-256 `d6001159314de303c587e10007bd0fc7ba9b7416a11808430222215c323641df`）的历史快照（2026-11-23），含原 3D 教室模型、六章讲义、21 幅图与五条声明阅读器。与 OpenAI/math 7/8 严格分开归因；本仓库未重跑其旧计算或 Lean 证明。 |
| `data/runs/n20/`、`data/runs/n40/` | 38 份文件（~3.3 MB） | 本项目在旧包原生 Fork 中实际执行的 OpenAI/math Family 003 有限零点精度实验（N20 → N40，30/60 位求根、80 位重评估），含 `run.json`、`zeros.csv`、`run-report.md`、SVG 图表、代码与上游来源快照。有限数值实验不证明无限范围的 RH 或 7/8 无零定理。 |
| `data/media/classroom-cut.html` | 1 份离线 HTML 播放器 | 东墙放映幕默认播放的独立短片。4K 去片头原片 SHA-256 为 `6006501d14d740771c345d4bf9ceeb61988a4f918e55869674872d2f159e867a`。内嵌 1080p H.264/AAC 副本共 1,559 帧、64.958 秒，MP4 SHA-256 为 `0ec4b19a7d51cd2742ab5b3b12c5d71f0dd5f6ceb13f785a01010d84da2f3d17`。影片菜单可切换至原生影片。 |
| `data/media/riemann-research-film.html` | 1 份离线 HTML 播放器（~23.2 MB） | Open-Science 1.4.0 原生生成的 89.525 秒研究讲解短片（Film ID `8ad5af46-8d41-4dbb-b6e2-482363156efd`，冻结于会话 revision 284，SHA-256 `e4dd06c2af8c6eb6acedbcf3e1645ee59c1af9c01844bab764bccf94b5582b6a`）。属于研究传播形式，不代表数学证明通过。 |

## 许可与原生包边界

- 仓库原创代码与文档遵循根目录 [LICENSE](../../../LICENSE)（Apache-2.0）；`data/` 中包含的第三方文献、外部网页/PDF 快照、字体（如 Inter SIL OFL）、Three.js 与历史参考资产各自保留原有许可与署名，不因纳入本目录而转为 Apache-2.0。
- 本目录用于本地复现构建与阅读；完整的 Open-Science 原生 `.science` 研究包（含会话图谱、分支与原生记录）仍须由 Open-Science 原生导出（历史基准 1.4.0，双影片验收 1.4.5），不能将本目录压缩改后缀当作 `.science` 包。

## 快速使用

```sh
npm ci
npm run presentation:build:local   # 从 data/ 构建含短片的 .local/build/presentation.html
npm run preview                    # 构建并启动本地静态预览服务（127.0.0.1）
```
