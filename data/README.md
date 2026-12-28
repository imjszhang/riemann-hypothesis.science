# 历史研究数据与素材

这里保存早期研究案例的只读快照。新版[独立教室](../presentation/README.md)从 [presentation/assets](../presentation/assets/) 读取场景和数表，构建与浏览无需本目录。

原始数据、档案和影片按原路径保留。复查时以对应的[验收记录](../STATUS.md)和文件哈希为准。新增实验请另存到新目录，避免覆盖历史证据。

## 来源与范围

| 目录 | 内容与数量 | 来源与归因边界 |
|---|---|---|
| `data/legacy-classroom/` | 127 份历史文件 + `extraction-record.json`（~18 MB） | 继承自旧原生包 *Riemann Hypothesis 2026 — Proof Verification*（包 SHA-256 `d6001159314de303c587e10007bd0fc7ba9b7416a11808430222215c323641df`）的历史快照（2026-11-23），含原 3D 教室模型、六章讲义、21 幅图与五条声明阅读器。与 OpenAI/math 7/8 严格分开归因；本仓库未重跑其旧计算或 Lean 证明。 |
| `data/runs/n20/`、`data/runs/n40/` | 38 份文件（~3.3 MB） | 本项目在旧包原生 Fork 中实际执行的 OpenAI/math Family 003 有限零点精度实验（N20 → N40，30/60 位求根、80 位重评估），含 `run.json`、`zeros.csv`、`run-report.md`、SVG 图表、代码与上游来源快照。有限数值实验不证明无限范围的 RH 或 7/8 无零定理。 |
| `data/media/classroom-cut.html` | 1 份离线 HTML 播放器 | 旧版东墙放映幕的独立短片。4K 去片头原片 SHA-256 为 `6006501d14d740771c345d4bf9ceeb61988a4f918e55869674872d2f159e867a`。内嵌 1080p H.264/AAC 副本共 1,559 帧、64.958 秒，MP4 SHA-256 为 `0ec4b19a7d51cd2742ab5b3b12c5d71f0dd5f6ceb13f785a01010d84da2f3d17`。旧版影片菜单可切换至原生影片。 |
| `data/media/riemann-research-film.html` | 1 份离线 HTML 播放器（~23.2 MB） | Open-Science 1.4.0 原生生成的 89.525 秒研究讲解短片（Film ID `8ad5af46-8d41-4dbb-b6e2-482363156efd`，冻结于会话 revision 284，SHA-256 `e4dd06c2af8c6eb6acedbcf3e1645ee59c1af9c01844bab764bccf94b5582b6a`）。属于研究传播形式，不代表数学证明通过。 |

## 许可与追溯

仓库原创代码和文档使用 [Apache-2.0](../LICENSE)。第三方文献、网页、PDF、字体、Three.js 与历史参考资产保留各自许可和署名。

[原数据说明](../docs/archive/open-science/data.md)与[历史案例索引](../docs/archive/open-science/README.md)保留原有使用方法和版本边界。冻结快照只用于历史复查，不能当作原生科研包导入。
