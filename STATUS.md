# Project Status

## 当前阶段与身份

**v0.2.0-alpha.1 — research，尚未公开发行此研究版本。** 已完成独立 N20→N40 生命周期，以及以用户旧包为基线的新一轮原生扩展迁移；两轮记录分别绑定各自输入与源码。

此前独立 N20→N40 案例源码提交为 **`0fc99e3803e58d043c094baebc68a6063fcd30a8`**，该轮包与报告继续绑定它。本轮旧包扩展迁移固定源码为 **`fb96da440a76b8641d9120f61ed389d0e7e95323`**；本页收尾更新不回填任一旧记录。产品边界依据 Open-Science v1.4.0 固定源码 `3c7ac38a58b41dc98fcaf48a5395332d75009acd`；见 [边界说明](architecture/open-science-boundary.md)。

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

## 此前独立 N20→N40 运行记录

本机证据入口：`.local/acceptance/lifecycle/report.json`、`retry-history.json`、`benchmark-check.txt`；这些文件被 Git 忽略，不随源码克隆提供。验收环境为 macOS arm64、Open-Science 1.4.0 本地 Web UI 与官方 CLI；不是用源码阅读替代产品操作，也未认证安装二进制的源码提交。

| 对象 | SHA-256 |
|---|---|
| 本轮输入 N20 包 `riemann-n20.science` | `09755cda63e8dd5cc5a08fa5de372ffd4bcd0b676c221d6bebaad29215239eff` |
| 最终 N40 子包 `riemann-n40-mime-fixed.science` | `418d42bf16073e2ce1caaec685650936c80054e5408c27d057c43ba7e96a8bf5` |

包位于 `.local/packages/`。N40 页面的本地查看副本为 `.local/deliverables/riemann-n40.html`；实际产品中最终只读项目为 `Riemann Presentation — N40 validated 2026-12-02`。原 N40 预览失败包另存，未覆盖。

## 边界整理后的工作

- 已将产品原生机制、项目交付约定、Git 与包内外分工写入 `architecture/open-science-boundary.md`。
- 已明确主要成果发布的 MIME/producer 核对与元数据修正流程；支持文件无需为入包而逐个发布为 Artifact。
- 边界文档整理本身没有改写此前研究代码、原生包、运行证据或报告身份；后续旧包迁移使用下述新记录。
- 后续若以新的源码提交或以 N40 子包为发行输入，须建立对应身份与受影响检查的记录，不能修改旧 N20 报告冒充新输入验收。公开发行还需处理参考资产许可和发行附件。

## 旧包扩展迁移（2026-12-03 完成）

已在 Open-Science 1.4.0 完成旧包原生导入、只读基线检查、原生 Fork、新 N20/N40 实算、兼容修正、原生导出和新目标再导入。原 127 个 Notebook 数据文件、6 个上传版本和4个原产物版本完整保留。执行证据入口为 `.local/acceptance/legacy-migration/report.json`，失败与修正见同目录 `retry-history.json`；这些本机文件被 Git 忽略。

| 对象 | 身份与结果 |
|---|---|
| 原始旧包 SHA-256 | `d6001159314de303c587e10007bd0fc7ba9b7416a11808430222215c323641df`，原件未改 |
| 最终本地包 | `.local/packages/riemann-legacy-extended-v2.science`，38,495,189 字节 |
| 最终包 SHA-256 | `8d10aff1a99545ddbc2610b422fc6596610e6a342c66ace1c00123361161bd16` |
| 扩展方式 | `extensions/openai-7-8/` 下携带实现、来源、依赖和真实运行；在旧包 Fork 中新增实验，未拼接会话或包记录 |
| 页面入口 | 原 `Proof Classroom v3.html`；`proof_reading.html` 最新 v3；`openai-n20-presentation.html` / `openai-n40-presentation.html` 最新 v2 |
| 实际检查 | 容器完整性、原文件与版本、实际数值和构建、旧新页面呈现、Notebook 历史及原生往返核对通过 |
| 只读验收项目 | `Riemann Legacy — Extended v2 validated 2026-12-03` |

旧阅读器缺 MIME 导致的预览问题通过真实 Notebook 字节复制和新版本发布修正。首次构建失败后出现的辅助代码不完整警告，通过原生重启内核及完整自包含的新构建单元格修正；再导入后最新页面仍无该警告。原文件、旧产物版本、失败历史及首份迁移包全部保留。新复制运行只代表兼容操作，不代表重新验证旧证明。

此报告限定于本次迁移，未将我们没有执行的旧包导出记为通过，也未套用此前 N20 的九项 benchmark。未执行 Lean/Comparator、产品独立脚本生成或重放；产品的文件读写追踪仍标为 partial，独立哈希核对不升级为完整读写追踪。未制作影片，未公开发布；第三方参考资产再分发许可仍待确认。完整关系见 [迁移记录](architecture/legacy-migration.md)。

## 单一展示入口修正（2026-12-03 完成）

范围澄清：本节完成的是指定入口及原生交付，页面内容仍为N40副本，未包含原教室与新增研究的完整整合。用户现已要求完整整合并先评审设计；[统一展示设计](architecture/unified-presentation.md) 已形成提案，用户已授权按设计实施；当前实现与新包验收进行中。旧报告不升级为内容整合通过。

用户确认一个包只有一个当前 `presentation.html` 入口，允许保留历史页面与版本。此前 N20/N40 并列展示入口不满足该设计；迁移完整性结果仍保留，但不能据此声称入口设计已符合。当前修正将已验收 N40 作为当前展示，保留 N20 和原教室为历史材料，后续沿用同一个展示 Artifact 版本。新交付及核对另存 `.local/acceptance/single-presentation/`，不改写迁移报告。

修正已完成并实际再导入核对。当前交付改为 `.local/packages/riemann-single-presentation.science`，SHA-256 `72ed6aaea3698f0ebbe3dac7d9aba5ef9afaf233893d7775706768b8b94631ae`。唯一指定当前入口为 `presentation.html`（N40），配套 `PRESENTATION.md` 明确旧页面的历史身份。再导入后80行数据、四个视图正常，前包310个数据文件逐字节保留；产品仍可能在 Files 中显示旧产物，它们不再被本项目指定为当前入口。验收见 `.local/acceptance/single-presentation/report.json`。

## 统一内容实现（本轮进行中）

已实现项目目录、原档案与精度实验适配器、统一阅读界面及共用教室。两专题、原六章/21图/五声明阅读器/旧交互、N20/N40及各自来源与历史已接入同一页面。87项自动测试通过，独立内容复核801项通过，完整页面77项浏览检查通过；尚未将这些本地检查提升为新包导入通过。真实会话构建、同一展示产物的新版本发布和原生往返验收正在执行，证据另存 `.local/acceptance/unified-presentation/`。
