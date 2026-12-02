# Project Status

## 当前阶段与身份

**v0.2.0-alpha.1 — research，尚未公开发行此研究版本。** N20→N40 本地生命周期已经通过；本次架构边界与操作文档整理发生在验收之后。

已验收的案例源码提交为 **`0fc99e3803e58d043c094baebc68a6063fcd30a8`**。旧包、构建记录和报告仍绑定该提交，不能理解为此后所有工作区变更都已打包或验收。产品边界依据 Open-Science v1.4.0 固定源码 `3c7ac38a58b41dc98fcaf48a5395332d75009acd`；见 [边界说明](architecture/open-science-boundary.md)。

| 工作项 | 状态与证据 |
|---|---|
| 来源与范围 | OpenAI/math 固定提交；`research/SOURCES.md`、`research/experiment/source-guide.md` |
| 展示层 | 内容、证据、构建身份与教室实现分离；`architecture/`、`presentation/README.md` |
| 原版参考 | 127 个文件提取核对及实际浏览检查通过；`docs/reviews/classroom-reference-static.md` |
| 真实计算 | N20 主会话与 N40 Fork 均执行；30/60 位求根、80 位重评估，分别40/80行 |
| 页面与交接 | N20/N40 独立浏览器检查通过；修正 MIME 后 N40 原生再导入页面及 Notebook 历史可查看 |
| 生命周期 | export/import/inspect/fork/continue/reexport/reimport/science-review 八项通过；门禁校验36个证据文件 |
| 失败与修正 | 首次 N20 候选过期；原 N40 包缺 MIME 导致预览空白；旧包、失败与产物 v1 保留，v2 同字节修正；见 `upstream/gaps/` |
| 科学审阅 | 限定来源、数值、精度与展示一致性；N20 文档审阅及本机 N40 独立审阅。不包含完整证明复核 |
| Lean / Comparator | not-run |
| Research Film | 未制作；实际交付无影片，film 为 not-applicable |
| 公开发布 | GitHub 初始化源码已发布；当前开发改动及本地科研包未公开发布，参考资产整体再分发许可仍待确认 |

## 实际运行记录

本机证据入口：`.local/acceptance/lifecycle/report.json`、`retry-history.json`、`benchmark-check.txt`；这些文件被 Git 忽略，不随源码克隆提供。验收环境为 macOS arm64、Open-Science 1.4.0 本地 Web UI 与官方 CLI；不是用源码阅读替代产品操作，也未认证安装二进制的源码提交。

| 对象 | SHA-256 |
|---|---|
| 本轮输入 N20 包 `riemann-n20.science` | `09755cda63e8dd5cc5a08fa5de372ffd4bcd0b676c221d6bebaad29215239eff` |
| 最终 N40 子包 `riemann-n40-mime-fixed.science` | `418d42bf16073e2ce1caaec685650936c80054e5408c27d057c43ba7e96a8bf5` |

包位于 `.local/packages/`。N40 页面的本地查看副本为 `.local/deliverables/riemann-n40.html`；实际产品中最终只读项目为 `Riemann Presentation — N40 validated 2026-12-02`。原 N40 预览失败包另存，未覆盖。

## 边界整理后的工作

- 已将产品原生机制、项目交付约定、Git 与包内外分工写入 `architecture/open-science-boundary.md`。
- 已明确主要成果发布的 MIME/producer 核对与元数据修正流程；支持文件无需为入包而逐个发布为 Artifact。
- 本次仅更新项目文档与操作规则，不改研究代码、原生包、运行证据或报告身份。
- 后续若以新的源码提交或以 N40 子包为发行输入，须建立对应身份与受影响检查的记录，不能修改旧 N20 报告冒充新输入验收。公开发行还需处理参考资产许可和发行附件。

## 旧包扩展迁移（当前任务）

用户指定以原 Proof Verification 包为基础扩展。已重新核对旧包SHA、原生容器及内容清单：297项inventory、6个UploadVersion、4个ArtifactVersion；127文件的Notebook data参考集身份匹配。方案见 [旧包扩展迁移](architecture/legacy-migration.md)。用户已授权执行：旧包原生导入完成，原内容UI检查、Fork扩展及新包往返验收进行中。执行证据入口为 `.local/acceptance/legacy-migration/`，最终结果以其中的 `report.json` 为准。之前的N20→N40通过记录继续有效于原输入，不转作此迁移验收。
