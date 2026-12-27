# Source Register

## 记录原则

来源核查与本机验证分别记录。本表确认资料存在并说明其用途，不宣称已经编译 Lean、运行 Comparator 或执行本项目实验。下载原件进入工作会话时，另记获取时间、文件 SHA-256、许可及保留位置。

## 主线：OpenAI/math Family 003

初始化时重新核实的 `main` 提交：**`3344da59991ed94f9ba711217b29c1d760badfa6`**（上游提交时间 2026-11-25 00:18:47 UTC）。下表使用固定提交链接；后续更新先比较版本，再修改案例与引用。

| ID | 原始来源 | 用途与边界 |
|---|---|---|
| OAI-README | [仓库说明](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/README.md) | 原始研究资料、不同验证阶段和发布说明；不等于所有稿件已完成学界审阅 |
| OAI-003 | [Family 003 形式化范围](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/lean/docs/003.md) | 7/8 结果及覆盖范围；明确后续应用未全部包含 |
| OAI-PAPER | [2026-09-30 主稿与引用信息](https://github.com/openai/math/tree/3344da59991ed94f9ba711217b29c1d760badfa6/preprints/The-Quasi-Riemann-Hypothesis-September-30-2026) | 首案唯一主论文：zeta 与相关 L 函数的 7/8 无零半平面 |
| OAI-ALT | [2026-10-05 的 11/12 替代证明](https://github.com/openai/math/tree/3344da59991ed94f9ba711217b29c1d760badfa6/preprints/The-Quasi-Riemann-Hypothesis-October-5-2026) | 延伸阅读，README 标明有人类协助写作；日期更晚不表示结论更强 |
| OAI-CHECK | [Comparator 运行说明](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/lean/ComparatorChallenges/README.md) | 官方验证入口；需要额外工具和匹配环境 |
| OAI-CONFIG | [QuasiRiemannHypothesis.json](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/lean/ComparatorChallenges/QuasiRiemannHypothesis.json) | 目标定理、solution module 与允许公理；当前配置未启用 nanoda |
| OAI-SOLUTION | [Nonvanishing.lean](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/lean/OAI/NumberTheory/DirichletL/Nonvanishing.lean) | 实际证明入口；本项目尚未重放其依赖证明 |
| OAI-TOOLCHAIN | [lean-toolchain](https://github.com/openai/math/blob/3344da59991ed94f9ba711217b29c1d760badfa6/lean/lean-toolchain) | 此快照为 Lean v4.34.1；不得静默改用最新工具链 |

仓库 README 将稿件定位为原始研究资料。Family 003 的范围文档是我们转述“上游提供何种形式化”的依据，不是本项目自行复核通过的依据。

## 工具与产品

| ID | 原始来源 | 用途与边界 |
|---|---|---|
| OS-145 | [Open-Science v1.4.5](https://github.com/aipoch/open-science/releases/tag/v1.4.5)（提交 `82fe6d4844b3dd3b916e8c8669d7f4aab598345b`） | 2026-12-20 起本项目唯一生命周期验收目标；产品文档、源码存在不等于本项目实际跑通 |
| OS-140 | [Open-Science v1.4.0](https://github.com/aipoch/open-science/releases/tag/v1.4.0) | 2026-12-02 ~ 12-03 各轮验收的历史基准；对应报告保持原版本身份 |
| OS-README | [v1.4.5 README](https://github.com/aipoch/open-science/blob/v1.4.5/README.md) | 核对导入、Fork、导出与研究流程；不能用开发分支能力替代此版本 |
| MPMATH | [mpmath zeta 文档](https://mpmath.org/doc/current/functions/zeta.html) | `zetazero` 定义为临界线零点数值近似；实际实验另记录安装版本 |
| COMPARATOR | [Comparator 官方说明](https://github.com/leanprover/comparator/blob/master/README.md) | 目标与 solution 的比较、公理检查及工具迁移说明；当前项目需匹配 OAI 固定工具链 |

## 独立来源：现成黎曼课堂 / Alpöge

以下用于核对既有素材所讲的成果，**不作为 OpenAI 7/8 证明的验证证据**。

| ID | 原始来源 | 用途与边界 |
|---|---|---|
| ALPOGE-NOTE | [作者说明](https://alpo.ge/remark.pdf) | Alpöge 与 Claude 合作成果的作者陈述；独立署名与时间线 |
| LEAN-RH | [Lean FRO / Mathlib Initiative 联合声明](https://leanprover-community.github.io/blog/posts/riemann-hypothesis/) | 2026-11-21 对 Alpöge 完整 RH 陈述和形式化证明的验证声明 |
| MIT-RH | [Andrew Sutherland 的验证记录](https://math.mit.edu/~drew/grh/) | 外部重建、声明比对与内核验证记录；不能写成我们本机执行的结果 |
| COMMUNITY-RH | [社区整理仓库](https://github.com/leanprover-community/riemann-hypothesis) | 当前主分支已转向精简版本，原始版本另有保留分支；复用时必须固定所用版本 |
| CLAY-RH | [Clay 问题页](https://www.claymath.org/millennium/riemann-hypothesis/) | 问题背景和该机构页面状态；与形式化社区声明、奖项流程分别描述 |

已调研的现成课堂报告采用 2026-11-23 证据快照，明确没有完成本机完整内核重放。它可提供素材组织参考，不是本项目已完成工作的记录。复用具体文件前，在资产清单记录实际来源、版本、作者、许可与修改，不仅记录这个链接表。

## 更新规则

来源更新时记录旧提交、新提交、变化原因和受影响声明。来源失效或无法核实则标记问题并保留原记录，不猜测内容。对当下 RH 状态应引用具体机构、日期与结论；不能沿用“仍未解决”或“所有机构已接受”等无来源概括。

## 2026-12-27 活的研究室：新增与重新核对的来源

以下来源于 2026-12-27 实际抓取并核对（原件保存在 `.local/research-fetch-2026-12-27/`，未提交）。它们服务于 `presentation/research/archives.json` 的档案与主张；抓取原件不等于本项目编译 Lean 或运行 Comparator。

| ID | 原始来源 | 用途与边界 |
|---|---|---|
| OAI-384-DOC | [Family 384 范围文档](https://github.com/openai/math/blob/2c4c41bc28c6b9ea621a8ca587988cfff55c269c/lean/docs/384.md) | 列出三条 Comparator 目标：经典 RH、原始 Dirichlet 特征 GRH、所有数域 Dedekind ζ 的 ERH；是作者提供的范围说明 |
| OAI-384-PAPER | [Family 384 预印本（December 11, 2026 edition）](https://github.com/openai/math/tree/2c4c41bc28c6b9ea621a8ca587988cfff55c269c/preprints) | 摘要、引言、Theorem 1.1、Corollary 1.2、Section 1.2；本项目只读取部分正文（Section 2 未逐段核读） |
| OAI-384-LEAN | [ExtendedRiemannHypothesis.lean](https://github.com/openai/math/blob/2c4c41bc28c6b9ea621a8ca587988cfff55c269c/lean/OAI/NumberTheory/DedekindZeta/ExtendedRiemannHypothesis.lean) | Comparator 目标陈述（含 sorry 占位，属于待比较模板，不是证明本体）；本项目未重跑 Lean |
| OAI-384-HECKE-ARTIN | [HeckeArtin.lean](https://github.com/openai/math/blob/2c4c41bc28c6b9ea621a8ca587988cfff55c269c/lean/OAI/NumberTheory/DedekindZeta/HeckeArtin.lean) | 推论 1.2 相关的 Hecke/Artin 目标；同样未重跑 |
| OAI-384-README | [openai/math README（commit 2c4c41bc）](https://github.com/openai/math/blob/2c4c41bc28c6b9ea621a8ca587988cfff55c269c/README.md) | 仓库对 Family 384 的定位与“原始研究资料”说明 |
| OAI-HISTORY | [openai/math history.md（commit 2c4c41bc）](https://github.com/openai/math/blob/2c4c41bc28c6b9ea621a8ca587988cfff55c269c/history.md) | 记录 2026-12-12T16:59:06Z 提交 Family 384；属于作者方更新历史 |
| MIT-SHORT | [Andrew Sutherland 的较短证明核对页](https://math.mit.edu/~drew/shortgrh/) | 页面更新 2026-12-24，记录 lsernau/grh-lean 提交 `72fead10`（2026-11-25 公布）；核对的是 Alpöge 较短证明，不是 OpenAI Family 384 |
| ARXIV-41354 | [arXiv:2612.41354](https://arxiv.org/abs/2612.41354)（Keiju Sono，2026-12-24） | 自守 L 函数准黎曼猜想的判据与障碍分析；不证明 QRH |
| ARXIV-39589 | [arXiv:2612.39589](https://arxiv.org/abs/2612.39589)（Conrey 等，2026-12-23） | ζ 函数 champions；结论假设 RH |
| ARXIV-39031 | [arXiv:2612.39031](https://arxiv.org/abs/2612.39031)（Tokuhiro Eto，2026-12-23） | 通过 Alpöge 与 OpenAI 的证明看算术张量几何；综述与视角 |
| CLAY-RH-2026-12-27 | [Clay 黎曼猜想问题页](https://www.claymath.org/millennium/riemann-hypothesis/) | 2026-12-27 抓取：页面仍写 Active，并提及已验证 10 trillion 个零点；未显示接受证明或授奖 |

补充核对：

- 旧视频脚本 `assets/cinematic-classroom/codevideo_stage.js` 中给 OpenAI 扩展黎曼猜想标注的“MIT 验证 ✓”在 2026-12-27 查到的 MIT 页面上没有直接证据；MIT 两个页面核对的是 Alpöge 的原证明与较短证明。见 `research/CLAIMS.md`。
- 独立 Python 起始脚本 `research/starters/zero_calculator.py`、`zero_spacing.py`、`zeta_value.py` 只依赖 mpmath，已在全新 Python 3.13 环境（mpmath 1.4.1）实跑，输出保存在 `.local/acceptance/2026-12-27-research-room/standalone/`。
