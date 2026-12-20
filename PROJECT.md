# Riemann Hypothesis Science Case

## 项目定位

公开源码仓库：`imjszhang/riemann-hypothesis.science`。这是个人维护的公开研究案例项目，与 OpenAI、Lean 社区及 Open-Science 官方不存在默认的合作或背书关系。

项目按用户当前方向，以提供的 **Riemann Hypothesis 2026 — Proof Verification 旧原生包作为内容与历史迁移基线**，在保留原研究、教室和证据的基础上扩展。OpenAI/math **Family 003 的 7/8 无零半平面结果**是本项目新增的首个研究模块，保持独立归因。已在旧包的原生 Fork 中执行新的 N20/N40 实验并完成往返验收，见 [旧包扩展迁移](architecture/legacy-migration.md) 与 `STATUS.md`。此前独立会话的成果和验收身份保持不变。项目承担三项相连的工作：

1. **标杆案例**：把准确的研究问题、原始来源、计算、人工判断和局限保存在真实会话中。
2. **生命周期 benchmark**：记录原生导出、导入、检查、Fork、续做、再导出、再导入和可选影片的实际结果。
3. **上游改进**：从真实运行中提炼可复现的产品缺口，再提交范围明确的 Open-Science issue 或 PR。

仓库名中的 `.science` 表明项目面向这种交付形式。仓库目录、源码 ZIP 与 Open-Science 原生导出的 `.science` 文件是不同交付物。

## v0.1.0 的承诺

v0.1.0 是 **repository bootstrap**：建立研究范围、任务、状态记录和 benchmark 协议。它不包含已经验收的科研包，不宣称数学证明已被本项目复核，也不宣称任何产品生命周期已经跑通。

唯一目标版本为 **Open-Science 1.4.5**（2026-12-20 由用户决定从 1.4.0 切换；固定提交见 `upstream/baseline.json`）。这是限定的验收目标；已有指定源码和指定包的本地验收，不构成对所有案例的通用兼容性声明。2026-12-02 ~ 12-03 在 1.4.0 完成的各轮验收保留原版本身份，不改写为 1.4.5 通过；其他版本需独立留下运行记录；不能用 `main` 分支的新功能替代 1.4.5 的实际验收。

## 第一条用户路径

用户先看懂“7/8 无零区究竟表示什么”，再导入案例检查来源和实验记录；Fork 后更改一个零点计算参数，重新得到表格、图和解释，最后导出自己的原生 `.science` 副本。

第一项轻量任务见 [research/tasks/001-openai-zero-check.md](research/tasks/001-openai-zero-check.md)。有限数值实验帮助理解对象和计算方法，不证明无限范围的无零定理。Lean 验证属于单独的进阶工作，需要固定工具链和独立执行证据。

## 案例组织

案例围绕一个主会话组织。Open-Science 1.4.x 的原生导出以单个 session 为输入，包含该会话的分支记录；导出请求没有分支筛选参数。研究材料应在这个会话内组织，不承诺导出时只挑某个分支。不设计自有多会话包格式，不编造 manifest 或 provenance，也不把普通 ZIP 改名为 `.science`。多次尝试、失败和人工修正按真实发生顺序保留。

Research Film 从完成并审核的真实会话生成。影片是研究内容的传播形式，其生成成功与数学正确性分别评价。v0.1.0 不包含影片；后续版本若交付影片，则影片必须进入该版本的验收范围。

## 来源分界

OpenAI/math 是本项目首案的研究主线。现成黎曼课堂案例采用的 Alpöge / Lean 社区完整 RH 成果属于另一条来源线。可以在许可与来源清楚的前提下复用通用数值、图表和交互场景，但需要重写 OpenAI 案例的命题说明、证据引用和影片叙事。不得把 Alpöge 的验证日志、证明结论或署名转用于 OpenAI 的 7/8 结果。

当前来源和声明边界分别记录在 [research/SOURCES.md](research/SOURCES.md) 与 [research/CLAIMS.md](research/CLAIMS.md)。

## 成功标准

首份案例的成功标准是：一位未参与制作的人能在指定版本中，依据同一包的哈希，完成检查、Fork、一次有意义的修改和再导入；研究说明准确区分原始文献的主张、外部核验、本项目执行结果及尚未完成的工作。缺陷修复以对应检查从失败或受阻变为有证据的通过来评价。

视频播放量、下载量和仓库关注数可作为传播指标，但不能替代上述验收。阶段安排见 [ROADMAP.md](ROADMAP.md)，当前事实见 [STATUS.md](STATUS.md)。

## 研究展示层与首个实现

建立可复用于不同研究项目的 [研究展示层](architecture/presentation.md)，统一研究身份、内容与证据关联、续做入口和构建记录，允许不同页面形态。以既有 Proof Classroom 为 [第一个实际实现的参考](architecture/interactive-classroom.md)，保留教室交互并分离内容、静态场景与动态研究展品。展示页作为真实会话的普通成果随原生包交付；这不是 Open-Science 已有展示标准。已实现构建器并完成真实 N20→N40 原生交接；结果绑定原源码和包身份，见 `STATUS.md`。

仓库、Session、原生包与包外发行材料按 [Open-Science 边界](architecture/open-science-boundary.md) 分工。必要支持文件保存在 Session Notebook data，主要读者成果发布为 Artifact；无需为入包而将所有文件注册为产物。产品负责原生 ID、版本和包结构，本项目负责研究内容、续做输入、显式产物类型与实际验收。
