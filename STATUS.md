# Project Status

## 当前阶段与身份

**v0.2.0-alpha.1 — research，尚未公开发行 GitHub Release（`.science` 研究包）。** 已完成独立 N20→N40 生命周期，以及以用户旧包为基线的新一轮原生扩展迁移；历轮记录分别绑定各自输入与源码。历史上完成 Open-Science 1.4.0 原生导出与再导入验收的包绑定展示实现源码 `1b76c29f96f9d7976201863effeb6f1cc05ed26a`（`presentation.html` v5，影片保持原字节并绑定真实会话 revision 284）。此后 `main` 分支已完成三层语义解耦与 `HostBridge`、零基础学习套件、默认「入门导览」黑板组、放映幕自动循环播放及冻结 `data/` 入库（支持克隆后一键 `npm run preview`），详见本页末节；本轮已在 Open-Science 1.4.5 重新打包并验收，见下文。

此前独立 N20→N40 案例源码提交为 **`0fc99e3803e58d043c094baebc68a6063fcd30a8`**，该轮包与报告继续绑定它。本轮旧包扩展迁移固定源码为 **`fb96da440a76b8641d9120f61ed389d0e7e95323`**；本页收尾更新不回填任一旧记录。产品边界最初依据 Open-Science v1.4.0 固定源码 `3c7ac38a58b41dc98fcaf48a5395332d75009acd`；见 [边界说明](architecture/open-science-boundary.md)。

**产品基准：自 2026-12-20 起为 Open-Science v1.4.5**（提交 `82fe6d4844b3dd3b916e8c8669d7f4aab598345b`）。下文 2026-12-02 ~ 12-03 各轮是 1.4.0 历史验收，保持原身份；2026-12-18 双影片包已在 1.4.5 导出并导入，但尚无 1.4.5 下的 Fork/续做全生命周期记录。切换内容见本页末节。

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
| Research Film | 新包含89.525秒原生研究讲解短片，导入与播放检查通过；旧包的 not-applicable 结论不改写 |
| 公开发布 | GitHub 公开仓库 `main` 已同步含 1.4.5 双影片验收记录、基准切换与 3D 教室空间索引重构（第三方资产保留各自原许可，见 `data/README.md`）；尚未发布任何 `.science` GitHub Release |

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

范围澄清：本节完成的是指定入口及原生交付，页面内容仍为N40副本，未包含原教室与新增研究的完整整合。随后按用户批准的[统一展示设计](architecture/unified-presentation.md)完成了下节的新实现和新包验收。旧报告不升级为内容整合通过。

用户确认一个包只有一个当前 `presentation.html` 入口，允许保留历史页面与版本。此前 N20/N40 并列展示入口不满足该设计；迁移完整性结果仍保留，但不能据此声称入口设计已符合。该轮修正将已验收 N40 作为当时的当前展示，保留 N20 和原教室为历史材料，后续沿用同一个展示 Artifact 版本。新交付及核对另存 `.local/acceptance/single-presentation/`，不改写迁移报告。

修正已完成并实际再导入核对。当轮交付为 `.local/packages/riemann-single-presentation.science`，SHA-256 `72ed6aaea3698f0ebbe3dac7d9aba5ef9afaf233893d7775706768b8b94631ae`。唯一指定当前入口为 `presentation.html`（N40），配套 `PRESENTATION.md` 明确旧页面的历史身份。再导入后80行数据、四个视图正常，前包310个数据文件逐字节保留；产品仍可能在 Files 中显示旧产物，它们不再被本项目指定为当前入口。验收见 `.local/acceptance/single-presentation/report.json`。

## 统一内容与原生交付（2026-12-03 完成）

原教室与新增研究已完整接入同一个当前 `presentation.html`。原研究保留六章、21图、五条声明阅读器的四类页签与三类筛选、完整研究文档和既有交互；OpenAI/math 专题包含实际 N20/N40 的40/80行数据、各两张图、各自参数、来源和实验前序关系。默认打开项目总览；N40只作为OpenAI专题的默认实验。两个专题共用一个教室场景，旧文件和页面版本保留为历史。

| 对象 | 身份与结果 |
|---|---|
| 冻结实现源码 | `bcacc61304934c40c58b51a06c65a724997e845f`；本次状态文档收尾不改写该身份 |
| 最终原生包 | `.local/packages/riemann-unified-presentation-validated.science`，45,589,680字节 |
| 包 SHA-256 | `e86f9cc3d43c76d3d05ca8248bc38af71416e5101f29cbead297609d78273eae` |
| 当前展示产物 | 同一逻辑 `presentation.html` v3，9,034,993字节，`text/html`；根目录与最新产物字节一致 |
| 页面 SHA-256 | `ab59c54a7f587b419641020eb89ab37dabb20923755d3f2ee376a50578380e19` |
| 实际构建运行 | `notebook-run-1796231913405-27`；导入后按原生receipt核对新ID映射 |
| 再导入目标 | `Riemann — Unified final validated 2026-12-03`，真实只读项目 |
| 验收入口 | `.local/acceptance/unified-presentation/report.json`；最终包细项在其 `final-package/` 子目录 |

实际检查：87项实现测试、801项内容核对及24项身份绑定、最终HTML77项离线浏览检查、85项八章节扩展/无WebGL/窄屏检查；最终包1,156项完整性与历史核对、115项产品内页面检查均通过。216条内容覆盖映射不是216项独立测试。原127份材料、前单入口包313个数据路径及此前统一包348个路径保留；最终包含355个Notebook数据文件、47个上传/产物版本和28条Notebook运行记录。旧别名替换前有字节一致的备份。

首次统一包 `riemann-unified-presentation.science`（SHA `a411c105cfba413eb9eaacb5168f2cd97530e459c667a0c87ce866d2db37d7f0`）的页面与数据通过，但v2来源面板受同内核的执行前取消记录影响，显示辅助代码不完整。保留该包与114/115的检查结果后，原生重启内核、完整重建并发布v3，最终再导入后该提示消除。HTML内容保持同字节，新增执行来源独立核对。过程见 `retry-history.json` 与 [GAP-003](upstream/gaps/GAP-003-cancelled-cell-source-warning.md)。

未来普通阅读专题可通过目录配置和固定哈希文本接入，不要求伪造实验，也不受六块板限制；新数据格式和新交互仍需相应适配器或组件。扩展测试专题未进入交付包。本轮未重跑原数学、N20/N40、Lean或Comparator；未制作影片、未独立生成脚本重放、未公开推送或发行。产品文件追踪仍不因独立哈希核对而宣称完整。此前所有验收报告继续保持各自源码与输入包身份。

## 原生研究讲解影片（2026-12-03 完成）

已在原可写会话补充基于真实材料的导读，通过 Open-Science 1.4.0 桌面 Research explanation 生成原生影片，并以 Full export + Include research films 导出到新文件。当前本地交付为 `.local/packages/riemann-unified-with-film.science`，**67,512,582字节**，SHA-256 **`d0e6cde80d7a95bbfaf097f4b6c8966019f325cc513f61f5b6dcc4f79548f11a`**。此前所有包和验收报告保留，不回填历史。

影片题为 *Riemann zeros: What smaller residuals show*，原生ID `8ad5af46-8d41-4dbb-b6e2-482363156efd`，**89.525秒、英文旁白、七章**。冻结来源为既有会话 `db9de7c7-77f2-4f99-a195-00a7e72319b2`、分支 `34c19568-efdc-4b09-8237-fbd652f5f3cc`、revision 284；导读真实运行ID `457d0e84-4e0a-4c3f-898d-92648988d514`。播放器HTML、源码ZIP、旁白和字幕由产品生成；没有新增第二个当前 presentation.html，也未手工拼接原生包。

新包已导入只读项目 **Riemann — Research film validated 2026-12-03**，项目ID `import-fb08705f-3837-44ac-b61c-b038e864d5b7`，会话ID `import-1a0a7861-14e2-44c3-9146-daefdad881f6`。原生 View research film 可打开新目标中的播放器，实测开始/暂停、时间推进、章节跳转、字幕、横竖屏，并播放至89.53秒末尾。音轨结构、时长和非静音信号检查通过；未作人工听感评分。

1,798项文件/记录/媒体核对通过：旧包355个数据文件与47个管理版本均原样保留，唯一当前展示页仍为同字节v3；旧28条运行记录保留，新增4条只读材料读取记录，总32条。含1份原生Film及48个源码清单文件。唯一omission为产品排除账户凭据、授权和提供方续接身份。内容审阅确认旧归档、OpenAI稿件与本地有限实验各自归因，未宣称本项目运行Lean或证明RH。

验收入口 `.local/acceptance/research-film/report.json`。桌面导出完成证据、实际包与导入结果互相核对；CLI查询桌面发起的导出operation返回unconfirmed，保留原结果，没有把它改写成CLI已验证交付。最初CLI候选未含Film，已取消且未交付；确认桌面独立的Include research films选项后完成新导出。这是选择范围差异，不据此认定产品缺陷。

本版为原生模型压缩后的90秒研究导览，非导读建议的完整4–6分钟课程；产品旁白评分5/9，内部自动画面检查最后仍报告2项issues，本轮关键画面实际审阅另行记录。完整教室内容和来源仍在presentation.html及原始研究记录。未生成MP4、Operation Replay Film，未重跑数学或Lean；本轮不宣称新包完成了一轮新的Fork/续做全生命周期。详见 [影片说明](research/film/README.md)。

## 教室默认入口（2026-12-03）

`presentation.html` 默认打开教室，原研究展区、新增研究展区、图表展台、来源档案柜、实验历史台和阅读台使用同一内容索引。点击场景标牌或对应键盘导航可展开资料，返回后保留当前专题、实验和观察位置。阅读模式保留同一套章节、全文与证据。导航由专题目录生成，未来增加内容不需要另建当前入口。

- 冻结源码：`1b76c29f96f9d7976201863effeb6f1cc05ed26a`；实际 Notebook producer：`notebook-run-1796239049930-33`。新源码另存在 `presentation/implementations/classroom-entry-v2/`，旧实现不覆盖。
- 当前产物：`presentation.html` v5，`text/html`，SHA-256 `afd2063940e48d2c0618fdb3c7a94291b1459a0809e1aa9e71f7b7921cca6932`；根目录与原生 Artifact 字节一致。
- 最终包：`.local/packages/riemann-classroom-entry-validated.science`，79114677 bytes，SHA-256 `cc23215af3717e43af77927f10bb67d35ee8485cce359bb2ec4094615f98a248`。
- 只读验收项目：`Riemann — Classroom final validated 2026-12-03`；项目 `import-bbced840-c4ab-49eb-9f55-e2b3bb7f9c73`，会话 `import-f3bd514b-7bce-493b-b238-e71ddcf7e303`。
- 完整性检查：397 个 Notebook data 文件、57 个受管理文件版本、34 个 Notebook 运行、1 部原生影片；旧127文件、两次实验、旧产物/执行记录及影片字节保持。两条专题数据与152项引用资源哈希均与原统一页一致。
- 实际检查：87项自动化测试、仓库校验、场景标牌点击、完整图集/声明阅读、来源与历史、N20/N40切换、阅读模式及窄屏阅读；最终导入后再次检查默认教室、两次实验、模式返回和影片播放抽查。详细检查区分开发页、v4导入与v5最终导入，见 `.local/acceptance/classroom-entry/final/report.json`。
- 修正记录：v4返回3D后保留旧阅读模式文字；v5修复该提示。v4候选包及导入副本、v1–v4产物和根目录备份全部保留。
- 未做：数学/Lean/Comparator重跑、新一轮完整Fork生命周期、影片重新生成、公开发布。影片仍是旧快照的89.525秒讲解短片，不宣称展示了本轮新场景。

本轮只更新本地源码与原生交付，未推送 GitHub。独立阅读副本为 `.local/deliverables/presentation-classroom.html`；本机验收文件不随源码克隆提供。

## v5 之后的源码与冻结数据同步（2026-12-07 ~ 12-18，待新一轮原生打包）

在保留上述 v5 原生包（`riemann-classroom-entry-validated.science`）及历轮验收报告原样不变的前提下，仓库 `main` 分支已完成以下演进并同步至 GitHub：

- **三层语义解耦与宿主协议原型（`4282564`）**：抽离与具体展示形态无关的 `presentation/catalog.json` 与 `catalog-resources.mjs`，新增 `HostBridge`（`presentation/unified/host-bridge.js`）、`window.PresentationApp` 控制接口、URL 深链与受控父窗口 `postMessage`，并起草上游提案 [`upstream/contributions/presentation-host-rfc.md`](upstream/contributions/presentation-host-rfc.md)（未向上游提交）。
- **零基础分层学习研究套件（`1bc29a3`）**：新增 `research/guides/` 三份入门与互动研究指引、按“零基础 / 进阶 / 前沿”分级的公开书籍/视频课程/经典与前沿论文目录，以及 `research/starters/` 两份可运行的新手 Python 探索脚本模板。
- **默认「入门导览」黑板墙与放映幕自动循环播放（`062e21e`）**：3D 教室默认首屏黑板组设为 6 块粉笔手绘「入门导览」（上排 3 分钟看懂素数阶梯、`1/2` vs `7/8` 与“观察 ≠ 证明”，下排一键飞往实验台、转向东墙放映幕与书架、打开 Fork 续做指引），点击东墙放映幕后通过运行时 Hook 自动循环播放（遇浏览器有声自动播放限制时自动静音循环并提供一键开声按钮），关闭抽屉立即销毁媒体帧。
- **冻结数据与素材入库及跨平台预览/CI 修复（`8bc8bf4`、`f15606b`）**：按用户授权将 127 份旧教室档案、N20/N40 实算运行（38 文件）与 89.525 秒原生短片完整纳入 `data/`（`data/** -text` 锁定原始字节与 SHA-256，归因与第三方原许可边界见 [`data/README.md`](data/README.md)），提供纯 Node 跨平台命令 `npm run presentation:build:local` 与 `npm run preview`；同步修复 Node 22 流中止 `AbortError` 与 Windows 换行/路径测试兼容问题。
- **交互理解组件、4 站导览与 WebGL2 渲染管线（`b2c2020`、`a823f47`）**：新增离线交互组件（`presentation/unified/explorable.js`）、4 站非阻断教室导览、Distill 风格 2D 图文导读视图及独立 WebGL2 光照/SSAO/体积光/平滑相机管线（`presentation/unified/stage-fx.js`）。
- **零基础首屏 4 项体验优化（2026-12-10）**：仅修改 Layer 2/3 既有 4 个展示文件（`page.html`、`app.js`、`explorable.js`、`scene.js`）及最小回归断言（`tests/unified-presentation.test.mjs`）：将右上角 `#startGuideBtn` 降级为普通样式并更名为「入门地图」，保留底部 `▶ 3 分钟导览` 为首屏唯一橙色主入口；将 1 号黑板开场实心遮罩替换为 1.4s 非遮挡金色外框脉冲 `pulseBoardFrame()`（遵守 `prefers-reduced-motion`，保留手动 `replayBoard()`）；收紧第 1 站伴随侧栏并为图表+临界带区增加桌面吸顶，同时为 `RMSE`、`γ`、残差科学计数法及 `not-run` 补充不改变原科学口径的简短括号解释；复用 `createDeskPlaque()` 在左、中橡木展台前缘下方挂载「原研究 · 100 零点标尺（历史快照）」与「`ζ(s)` 复平面曲面（原研究模型）」实体铭牌（独立归因，避免旋转曲面穿插），并将第 4 站方位文案改为「此时左侧 3D 视口正对着教室右侧东墙的放映幕与分级书架」。已完成本机 97 项单元测试、`npm run validate`、本地构建（`.local/build/presentation.html`，23,560,850 字节，SHA-256 `8b728fad234302346e3c5aa95b56d64e73aafee22e9fe8d7ae8a90d27db36622`，基于 `a823f47` 演进）与本地浏览器 AC-1 至 AC-5 截图实测（0 控制台报错）。
- **三并列一级域信息架构分层重构（2026-12-10）**：在保留上述 4 项首屏优化基础上，修改 7 个既有文件（`presentation/adapters/catalog-resources.mjs`、`presentation/catalog.json`、`presentation/unified/{page.html,app.js,scene.js}`、`tests/unified-presentation.test.mjs`、`STATUS.md`）：新增可选、与展示无关的语义字段 `meta.section`（`workspace` / `topic` / `continue` / `provenance`）校验与默认推导，将全量 38 项资源精确切分为 `本包实作 (7)` / `主题背景 (17)` / `动手续做 (3)` / `核查与归档 (11，默认折叠且搜索自动展开)`（`kb:source-guide` 归入 `provenance`）；默认首屏落点设为 **`本包实作`**（方案 C），3D 教室底栏改为三并列一级域主栏 + 仅在 `本包实作` 显示的上下文二级子条（`实作总览` / `OpenAI · 7/8（新增）` / `RH 2026（继承基线）`），北墙拆为 `workspace-overview`、`topic-overview`、`continue-overview` 三套职责纯粹的黑板组，右上角 `#startGuideBtn` 改为「不了解主题？」（切入 `主题背景` 后变为「返回本包实作」），4 站导览徽标显式标注所属层级；2D 图文导读与资源目录同步按三域及二级归因分组渲染；新增 `?section=` 与 `window.PresentationApp.setSection()` 并兼容 `?board=intro` 映射至 `topic-overview`。已完成 `node --check`、97 项单元测试、`npm run validate`、本地浏览器 AC-1 至 AC-5 截图实测（`26430754ce39b52fe2dad7c1c39e6807703789f52373faf3ac3ae881b133fbbe`，0 控制台报错），并在去除 2D 续做四步条 4 个字面反引号后复跑 97 项测试并重建最终本地产物（`.local/build/presentation.html`，23,606,103 字节，SHA-256 `b0cb2a3473353a74e41b83b238531d9d37071f5a5d7e52cc05b57ab670299ac2`，该 4 字节文案清理未另行复拍）。
- **极简 3D 黑板门厅减噪（方案 A，2026-12-10）**：基于上述三并列一级域进一步大幅降低 3D 首屏单帧密度（仅改 `presentation/unified/{page.html,app.js,scene.js}`，净精简 80 余行代码；不改 2D 图文版、语义层与 `data/`）：顶栏收束为品牌名 + `目录` / `图文版`（下钻子专题或离开全景视角后才显示 `← 返回`）；底栏收束为单行 `本包实作｜主题背景｜动手续做` + `▶ 导览`（移除左下角常驻快捷键提示，二级黑板子条仅在下钻到 `OpenAI · 7/8` 或 `RH 2026` 专题后显示，4 个机位视角收进右下角折叠 `视角 ▾` 弹层）；北墙三套门厅黑板改为上排居中 96px 大主标（两侧留白且 `clickable: false`）+ 下排 3 块 78px 大字入口板（`01`–`03`，无正文段落与复杂小框图，键盘 `1`–`3` 直接映射这 3 块入口），并在 `OpenAI 7/8` 实验抽屉补充「查看 OpenAI 6 块专题黑板 →」快捷跳转。已完成 `node --check`、97 项单元测试、`npm run validate`、本地构建（`.local/build/presentation.html`，23,599,001 字节，SHA-256 `9cdf55fc96a23a0708dca5a58720f928b6d624b49facb0997d0f0e5568d311ec`）及 `1440×900` / `390×844` 本地浏览器截图复核（0 控制台报错）。
- **电影级 4K 教室与 CodeVideo 69.5s 科普短片构建管线（2026-12-13）**：新增 [`assets/cinematic-classroom/`](assets/cinematic-classroom/README.md) 可复现渲染与视频封装脚本（Blender 5.2 Cycles 教室构建、1440 帧 4K 渲染、5s 官方 `#F7F7F5` 品宣尾版及 69.5s CodeVideo HUD/配乐舞台与 MP4 导出）；所有重型贴图、渲染帧、音频母带与成片输出至 `.local/`（不污染跟踪树，不改动冻结 `data/`，不回填任何历史 `.science` 原生包验收报告）。
- **截至 2026-12-13 未做**：上述 `4282564` 之后的展示改动尚未在 Open-Science 原生真实可写会话中重新构建发布为 `presentation.html` 新 Artifact 版本、导出新 `.science` 包及完成再导入验收；Lean / Comparator 仍为 `not-run`；GitHub Release 仍未发布。本次本地预览、浏览器实测与离线视频管线均不升级为原生包生命周期验收或数学正确性结论。

## 2026-12-18 双影片放映幕验收

本轮运行 Open-Science 1.4.5，保留 1.4.0 历史基准。源码 `8150b48c13a52ca5f1b4cf430345b26ebfd7baa3`。Notebook 首次调用 Homebrew Node 因沙盒权限失败，改用内置 Node 后运行 `notebook-run-1797601248819-2` 成功。唯一当前入口 `presentation.html` v7 的 SHA-256 为 `6e4ae59becbd273ffc10465c2ec8ae3660a7c988c0e30c0b0227c3ee3ef41183`。原 v6 入口与历史记录保留。

- 桌面端完整导出并包含原生 Film。本地 `.local/packages/riemann-screen145.science` 共 146,876,943 字节，SHA-256 为 `48c4b6b971d7c72804baa03c481932794c7784321df87f4c074666d27561e66d`。产品提示分享前复核敏感内容，未公开分享。
- 导入独立项目 Riemann — Screen 1.4.5 validated，只读会话 `import-943b6546-08c3-41b1-a763-0541fca5b3a1`。本地 `.local/acceptance/screen145/` 的 reimport.json、integrity.json 和 import-media.log 记录导入、2,361 项核对和双影片解包哈希。521 份数据文件、69 个托管版本、39 条 Notebook 运行与 1 份原生 Film。相对上轮 v5 验收包核对了历史文件和运行记录，原生播放器及来源归档字节一致。
- 在导入后的桌面预览中点击「视角 → 放映幕」并点击幕布，默认独立影片在加载初期短暂报告不可播放，随后正常显示黑板、书桌和字幕，进度从 10.25 推进至 29.64 秒，采样确认中文旁白与配乐。影片菜单切换原生 Film 后字幕和进度推进至 12.79 秒。通过 Session package guide → View research film 独立播放，听到英文旁白，跳至 result 后从 51.47 播放至 55.07 秒并暂停。以上为分段实播。
- 97 项仓库测试与 validate 通过。未重新运行数学实验、Lean 或 Comparator，未发布 GitHub Release。

## 2026-12-20 产品基准切换至 Open-Science 1.4.5

用户决定将产品基准由 1.4.0 定为 1.4.5。经 GitHub API 核对：tag `v1.4.5` 指向标签对象 `3181ed2a16870e0ea5a4f69c35d689053d3883e5`，对应提交 `82fe6d4844b3dd3b916e8c8669d7f4aab598345b`（`package.json` 1.4.5）。

- 已更新 `upstream/baseline.json`（新增 `upstreamRequiredFeatures` 与 `historicalBaselines`）、导出包装器版本校验、benchmark 初始化/核对、release manifest schema、预检常量及相关测试；面向读者的 Fork 指引改为 1.4.5。
- 已对照两版源码：manifest 顶层字段、inventory kind、`session export` 语法和 `--timeout-ms` 上限不变。1.4.5 新增包级附件（`attachment/` 下的索引、文件与 `introduction.md`/`introduction.html`，HTML 上限 8 MiB）及 `scene-video-film`。预检尚未检查这些内容，遇到时明确报 `SCIENCE_PACKAGE_FEATURE_NOT_COVERED`，不判为无效包。
- 实际检查：100 项测试（新增 3 项“未覆盖特性”）、`npm run validate`、`npm run status` 均通过；`riemann-screen145.science` 在新基准下预检通过（SHA-256 不变）。
- 当前优先级（用户 2026-12-20 确定）：研究展示层是本项目与旧黎曼教室包的核心区别，现有体验仍不足，作为首要方向推进；独立读者验收、上游 issue/PR 提交与 GitHub Release 暂缓。见下节本地 3D 教室空间索引重构。
- 未做：1.4.5 下的完整 Fork/续做/再导出/再导入；边界文档第 1–7 节仍是 1.4.0 时的源码阅读，尚未针对 1.4.5 逐条重审。历史报告的 1.4.0 身份不变，1.4.5 版 `benchmark check` 不会把它们判为通过。

## 2026-12-20 3D 教室为核心的空间索引重构（已提交并推送源码，待用户预览与 1.4.5 原生打包）

基于 `1220882`（v1.4.5 基准切换），按用户确认的方向将 `presentation.html` 重构为 **以阳光 3D 教室为默认首屏与核心空间索引**，保留全部 39 项资源与原有科学声明边界，并将 4 幕 2D `story` 视图保留为右上角「纯文字版」及无 WebGL 自动回退：

- **主要改动**：
  - `scripts/build-unified-presentation.mjs`：接入 `presentation/unified/story.js`（`/*STORY*/`）与 `presentation/unified/story.css`（`/*STORYCSS*/`），导出 `window.RiemannStory` 可复用组件（临界带图、N20/N40 精度阶梯、Fork 命令卡片）及科学/去术语扫描函数。
  - `presentation/unified/scene.js`：新增 6 张动态粉笔图（`story-strip-half`、`story-strip-78`、`story-legacy`、`story-precision`、`story-limits`、`story-continue`），去除前排实验台铭牌 `dps` 术语，新增 `surface-proof` 视角、竖屏取景适配、`projectWorldPoints()` / `isOverview()` / `onFrame` 及悬停屏幕坐标透传，并区分东墙书架框架点击（打开书架与续做中心）与单本书籍点击。
  - `presentation/unified/page.html`、`presentation/unified/app.js`：默认 `<body class="mode-classroom">` 暖纸加载帷幕直接进入 3D 教室；北墙默认挂出「全景讲义」6 块板，顶部居中仅在全景下提供「全景讲义 | 旧包原版 | OpenAI 专题」切换；底部收束为单行 5 站空间栏（`黑板讲义 · 实验台 · 曲面与证明 · 放映幕 · 书架与续做`）；全景显示轻盈玻璃空间引脚与东墙提示，鼠标悬停随光标显示中文提示；右侧伴随卡统一为「两层结构」（首层去内部术语并联动左侧 3D 展品，二层折叠原始数据表/图表/哈希/源码），资料库按 4 组收纳全部 39 项；补充 `story` 深链 `act` 参数、暴露 `goToStation` / `openStoryBoard` / `openShelfHub` 并修复伴随卡视频框 16:9 比例、移动端展开底栏时隐藏顶部切换条与重复「放大」按钮。
  - `tests/story-presentation.test.mjs`：新增并更新模板槽位、6 张粉笔图、`dps` 禁忌、数值动态计算（来自冻结 N40 `run.json`）及声明边界/去术语回归测试。
- **构建产物与本机证据**：
  - 本地产物：`.local/build/presentation.html`，**45,679,091 字节**，SHA-256 `7aaaff85c22a6db413dc54a89b00cec7a2bcd2a7ab7335df688e12f67c86ea53`（本轮提交前本地预览构建验证产物，绑定 `HEAD 1220882` + 当时工作树）。
  - 预览服务：`http://127.0.0.1:4173/presentation.html`（HTTP 200，字节数一致）。
  - 归档证据：`.local/acceptance/classroom-3d-core/`（含 12 张截图、`verify-results.json`、`build-record.json` 与 `presentation.sha256`）。
- **实际检查**：
  - `npm test`：**103 pass, 0 fail**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
  - Playwright 无头 Chrome（`--use-angle=metal` 及 `--disable-webgl`）：覆盖 `1440×900`、`1024×700`、`390×844` 及无 WebGL 自动回退；0 `consoleError`、0 `pageError`、0 HTTP≥400、0 外部请求；已通过 `read_file` 人工复核全部 12 张截图（并修复视觉发现的 3 处细节后重跑复查 `05`/`06`/`09`/`11`）。
- **未做（不升级为已通过）**：用户本人上手预览及下一轮展开页（点开后页面）体验优化；在 Open-Science 1.4.5 真实可写会话内重新构建发布为 `presentation.html` 新 Artifact、原生导出与再导入验收；`introduction.html`（1.4.5 附件）制作；讲解影片重制；Lean / Comparator 复核；GitHub Release。
