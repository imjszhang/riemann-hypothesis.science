# Open-Science 与本项目的边界

> 本文保留早期原生包的设计和验收约定。当前独立网页的构建与运行见[新版教室说明](../presentation/README.md)，旧工具见[归档索引](../docs/archive/open-science/README.md)。

> **基准切换（2026-12-20）**：用户决定将产品基准定为 `v1.4.5`（tag 对象 `3181ed2a16870e0ea5a4f69c35d689053d3883e5` → 提交 `82fe6d4844b3dd3b916e8c8669d7f4aab598345b`，`package.json` 版本 1.4.5；经 GitHub API 与该提交源码核对）。下文第 1–7 节是 2026-12-02 对 v1.4.0 源码的逐项阅读，尚未对 1.4.5 逐条重审。已核对的 1.4.5 差异：
>
> - manifest 顶层字段、inventory kind、`session export` CLI 语法与 `--timeout-ms`（1–300000）不变；`riemann-screen145.science`（1.4.5 实际导出）通过本仓库预检。
> - `packageFeatureSchema` 新增 `attachment`、`attachment-resources-v1`、`attachment-connector-zip-v1`、`attachment-introduction-html-v1`、`attachment-folders-v1`、`attachment-capacity-v1` 与 `scene-video-film`。
> - **包级附件（package attachment）**：包内 `attachment/attachment.json` 索引及 `attachment/*` 文件，不在 manifest inventory 中；可含一份包介绍 `introduction.md` 或 `introduction.html`（HTML 上限 8 MiB），最多 1000 个文件、50 个分类、4 层文件夹。这是与研究展示层直接相关的新原生位置，是否采用尚未决定；当前预检对含这些特性的包明确报告“未覆盖”，不判定为无效。
>
> 下文中的“1.4.0”指当时的阅读对象，相关结论在 1.4.5 中仍需以实际导入/导出结果复核。

核对日期：2026-12-02。当时产品基准为 `v1.4.0`，源码提交 `3c7ac38a58b41dc98fcaf48a5395332d75009acd`；已用本地 Git 对象核对 tag 指向，并阅读该提交的源码，不使用工作区或 main 分支替代。安装服务自报 1.4.0 与源码核对是两项事实，不据此声称重建或认证了运行二进制。

本文区分 **产品原生机制**、**本项目交付约定**和**指定案例的实际验收**。项目约定不扩展原生包 schema；教室、HTML 文件名、内容描述和构建清单都不是产品强制的展示标准。

## 1. 四个存储与管理范围

| 范围 | 谁管理 | 内容与边界 |
|---|---|---|
| Git 仓库 | 本项目 | 源码、研究任务、内容配置、架构、benchmark 和发行工具。Git 跟踪不等于进入 Session 或原生包 |
| 真实 Session | Open-Science | 对话、分支、Notebook 运行与文件、Artifact 版本和相关证据。工作目录中的任意文件不因此自动成为 Artifact |
| 原生 `.science` | Open-Science 导出器 | 单个 Session 的可移植记录及导出器收集的文件；按清单、选项、遗漏记录确定实际内容，不递归打包整个项目仓库 |
| 包外发行与验收目录 | 本项目 | benchmark 报告、截图、发行说明、校验清单和 release manifest，绑定包字节与案例源码提交，不写回原生包内部 |

`.gitignore` 只控制 Git 的跟踪行为，不是原生导出过滤器。`.local/` 中的文件经保存进 Session 或原生发布后可以被收录；反过来，已经提交 Git 的文件也不会自动入包。最终以实际包 inventory、记录、omissions 和原生导入结果为准。

## 2. 原生包如何收集内容

1. **导出单位是单个真实 Session。** 保留该会话的图和分支；原生导出请求没有分支筛选参数，不承诺只导出当前分支。包格式为 `open-science-session`，schemaVersion 为 `1`，另有 requiredFeatures 表达所需能力。
2. **Artifact 发布不是所有文件入包的前置条件。** 1.4.0 会收集该 Session 的 Notebook 目录文件，以及原生记录引用的 storage keys、执行证据和重现材料等；精确追踪所引用版本的依赖，不复制整个外部会话。没有单独发布成 Artifact 的 Notebook data 文件也可能随包交付。
3. **不会整体抓取任意仓库或 workspace。** 在外部工作目录写出一个文件、把链接写进聊天或仅提供原机器绝对路径，都不足以证明该文件会进入包。需要续做的材料应明确保存到该 Session 的 Notebook data 或适用的产品管理存储，再核对实际收录。
4. **收录范围还受产品选择和校验影响。** 产品有文件排除、PDF notes、Research Film 等选择概念；不能从“完整 Session”推断所有磁盘文件、所有可选内容都必然携带。CLI 与桌面的可用选项也不能相互假定。可排除载荷不等于可任意删除记录或 Notebook 文件，证据完整性所必需的内容仍受约束。
5. **安全与遗漏另行处理。** 产品有路径/链接检查、缺失及外部引用处理、凭证配置省略和敏感内容审阅。它们不是对包内所有私人内容或再分发权的保证。本项目核对 omissions/excludedFiles 和实际交付状态，不以“命令返回成功”替代文件交付与内容检查。
6. **导入是恢复记录，不是重跑研究。** 产品重映射目标身份并保留来源关系；导入记录只读，Fork 创建可写副本。发送方 Notebook 历史可以查看，不意味着接收方已经执行过它或恢复了原内存状态。Fork 使用接收方配置与新工作空间，不恢复发送方账号、授权或远端计算选择。续做必须真实运行并生成新结果。

原生 manifest、记录、receipt、ID 映射和 provenance 均由产品生成；原生身份和部分元数据会重映射，不能承诺所有包内元数据字节跨导入不变。研究文件字节一致性需单独核对。本项目的 `run.json`、`presentation-source.json`、`build-record.json` 是普通研究文件，不代替这些原生记录。

## 3. 本案例应保存什么

下表是**本项目对可理解、可检查、可续做的交付要求**，不是 Open-Science 的强制目录 schema。相对路径以实际 Session Notebook data 为根；下游项目可以采用其他组织方式。

| 材料 | Git / 本机维护位置 | 本次 Session 中的安排 | 是否必须逐个发布为 Artifact |
|---|---|---|---|
| 项目章程、架构、CI、发行工具 | 仓库根、`architecture/`、`benchmark/`、`release/`、`.github/` | 不默认复制整个仓库；必要说明可单独加入 | 否 |
| 固定来源与范围说明 | `research/`；来源原件本地保存 | `source-inputs/`、实验来源导读及每次运行的来源快照 | 核心导读发布；所有来源不必逐个发布 |
| 实验代码、依赖信息 | `research/experiment/` | `experiment/`、本次携带的 `vendor/` 及运行代码快照 | 否，但必须可查、可续做；并不承诺携带完整解释器环境 |
| 原始数值、图表、报告、运行清单 | 实际运行输出 | `runs/n20/`、`runs/n40/`，新运行另存 | 本项目发布面向读者的主要结果 |
| 展示配置、模板、构建器 | `presentation/`、`scripts/build-presentation.mjs` | `implementation/` 与 `presentation-source.json`，携带重建所需的固定源码文件 | 不必逐文件发布；必须核对携带源码哈希 |
| 必需参考资产 | `.local/presentation-reference/` | `reference/classroom/` 中本次必要文件及来源/许可记录 | 否；许可与是否入包分别判断 |
| 页面、静态场景、构建记录 | 本地生成目录 | `presentations/n20/`、`presentations/n40/` | 页面及构建记录发布；场景可以作为支持文件携带 |
| 会话、分支、Notebook、产物版本 | 产品管理 | 原生记录，禁止人工编造 | 由产品管理 |
| 最终生命周期报告、截图、发行清单 | `.local/acceptance/`、未来 `dist/` | 本轮最终报告在包外，绑定已导出的字节 | 否；不能声称它已包含在此前导出的包内 |

自包含 HTML 提供离线阅读；完整生成输入和原件仍应随研究保存。仅携带 HTML 不满足本案例的 Fork 续做要求。浏览页面的滑块不算一次研究运行。

## 4. Artifact 发布边界

这里的“产物注册”是对产品原生 `write_artifact_file` 发布过程的说明用语，不是本项目新增的 `.science` 子协议。

| 项目 | 1.4.0 原生接口/机制 | 本项目执行约定 |
|---|---|---|
| `filename` | 显示文件名 | 使用清楚的 N20/N40 产物名称 |
| `source` | 支持 localPath/inline；可省略并用 filename 解析本地文件，产品复制字节 | 已生成文件用 localPath 指向实际文件，不复制模型生成的替代内容 |
| `mimeType` | schema 可选；接口说明允许省略并按扩展名推断 | 对交付产物显式填写，再核对实际存储值和预览 |
| `producerRunId` | schema 可选；接口语义要求 Notebook 执行产生的文件传入真实 run ID；无此执行来源时省略 | 数值文件关联数值运行，页面关联构建运行；引用来源文件不冒充本机计算 |
| Session/消息归属与 ID | 产品运行上下文分配；产品管理产物、版本、校验与来源记录 | 不伪造 ID、不用自写清单冒充原生 provenance |
| 修正 | 产品支持产物版本；相同逻辑产物的实际新版本需核对响应和列表 | 保留旧版本与失败记录；元数据修正不伪装为重新计算 |

字段格式和版本行为以固定源码及实际返回为准。不是所有上游导出文件都必须经过这一发布接口；本项目通过它让主要成果可发现、可预览、可按版本追溯。

本次 N40 首次发布没有 MIME，导入后 HTML 预览以 `application/octet-stream` 返回并触发 sandbox 下载阻断。补正 MIME、保留同字节和原 producer 的第2版本后恢复。该观察不把可选字段改成上游强制字段，也不能描述为“导入丢失 MIME”。详见 [GAP-002](../upstream/gaps/GAP-002-artifact-mime-preview.md)；具体发布步骤见 [展示交付说明](../docs/archive/open-science/presentation.md#发布到真实-session)。

## 5. 原生导出与项目发行的边界

- `scripts/export.mjs` 调用产品原生导出并核对交付；不从源码目录拼装 `.science`。
- `scripts/package.mjs` 整理**发行附件**并复制已有原生包，不修改包内格式。项目 release manifest 是包外清单。
- 当前发行 schema 没有独立 presentation 附件角色。HTML 首先随原生包交付；本地单独查看的 HTML 不等于已支持把它作为 GitHub Release 附件。不能把它冒充 Research Film。
- 页面构建清单的 `--release` 模式仅核对源码身份，不代表已通过生命周期、数学审查或许可审查。
- Git commit、项目 SemVer、Artifact version、实验 run ID 和包 SHA-256 分别管理，不能相互替代。Notebook 参数变化产生新运行；MIME 修正产生新产物版本；再次原生导出产生新包身份。
- 包内含影片或发行另附影片时，执行 film 验收；旧无影片包保留 `not-applicable`；当前含影片包另行执行生成、打包、导入和播放检查，见 `research/film/README.md`。本项目工具的预检限制与验收门禁不是上游完整 schema 或通用科学认证。

## 6. 本次已验证到哪里

2026-12-02 的 N20→N40 本地链路绑定案例源码 `0fc99e3803e58d043c094baebc68a6063fcd30a8`：八个必需检查通过，film 不适用。输入 N20 包 SHA-256 为 `09755cda63e8dd5cc5a08fa5de372ffd4bcd0b676c221d6bebaad29215239eff`；修正后 N40 子包为 `418d42bf16073e2ce1caaec685650936c80054e5408c27d057c43ba7e96a8bf5`。证据位于本机 `.local/acceptance/lifecycle/report.json`、`retry-history.json`、`benchmark-check.txt`；不随公开源码自动提供。

这次边界文档更新晚于上述冻结构建。旧包、旧构建记录和验收报告保持原身份；不将旧报告 sourceCommit 改成未来提交，也不声称新文档已在旧包内。若未来发行更新后的源码或选择 N40 子包作为新的发行输入，应按既有协议建立匹配该输入与源码身份的验收记录，不能直接把 N20 报告套到 N40 包上。

## 固定源码依据

以下链接均指向同一 v1.4.0 提交，可用于复核本文，不引用浮动 main：

- [Session 包请求、文件选择、manifest 与 receipt](https://github.com/aipoch/open-science/blob/3c7ac38a58b41dc98fcaf48a5395332d75009acd/src/shared/session-package.ts)
- [原生收集与导出/导入流程](https://github.com/aipoch/open-science/blob/3c7ac38a58b41dc98fcaf48a5395332d75009acd/src/main/session-package/service.ts)
- [Notebook 文件与原生快照收集](https://github.com/aipoch/open-science/blob/3c7ac38a58b41dc98fcaf48a5395332d75009acd/src/main/session-package/native-snapshot.ts)
- [文件选择与证据依赖](https://github.com/aipoch/open-science/blob/3c7ac38a58b41dc98fcaf48a5395332d75009acd/src/main/session-package/selection.ts)
- [导入记录的 Fork](https://github.com/aipoch/open-science/blob/3c7ac38a58b41dc98fcaf48a5395332d75009acd/src/main/session-package/fork-session.ts)
- [Artifact 发布接口：字段、路径解析、原生归属](https://github.com/aipoch/open-science/blob/3c7ac38a58b41dc98fcaf48a5395332d75009acd/src/main/artifacts/mcp-server.ts#L92-L164)
- [Artifact 文件身份与版本字段](https://github.com/aipoch/open-science/blob/3c7ac38a58b41dc98fcaf48a5395332d75009acd/src/shared/artifacts.ts)
- [CLI 包操作能力](https://github.com/aipoch/open-science/blob/3c7ac38a58b41dc98fcaf48a5395332d75009acd/packages/open-science/agent-package-capabilities.mjs)
