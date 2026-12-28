# Riemann Hypothesis.science

> **历史文档** · 来源为 `fc9882b` 时的 `README.md`。下文保留当时的说明和命令，链接已按归档位置调整。涉及的路径、版本和验收范围请与[原始记录](../../../STATUS.md)对照。新版用法见[项目首页](../../../README.md)。

**Don't just read science. Continue it.**

An independent research project, reference case and lifecycle benchmark for the `.science` format, extending a legacy Riemann research package with separately attributed OpenAI/math experiments.

**当前开发版本：v0.2.0-alpha.1 · 统一研究展示与分层学习教室。** 原教室、OpenAI/math N20/N40 实算、65 秒无片头独立短片、89.5 秒原生短片、分层学习配套库（零基础指引/书目/课程/论文/新手脚本）已整合到唯一当前 `presentation.html` 架构中，冻结数据与素材随 [`data/`](data.md) 同步入库，新设备克隆后执行 `npm ci && npm run preview` 即可离线构建并体验完整 3D 教室。历轮原生包与验收范围见 [STATUS.md](../../../STATUS.md)。尚未发布 GitHub Release；源码 ZIP 不能作为 `.science` 导入。

仓库当前 **103 项自动化测试通过**（含 `data/` 完整装配、SHA-256 核验与 `story` 声明边界/去术语测试）；最新完成原生导入验收的本地包是 Open-Science 1.4.5 下的 `riemann-screen145.science`（`presentation.html` v7，见 [STATUS.md](../../../STATUS.md)）。`main` 已合入 3D 教室空间索引重构并经无头 Chrome 校验，待用户预览确认与新一轮 1.4.5 原生打包。[VALIDATION.md](../../../VALIDATION.md) 保留初始化阶段 75 项测试的历史身份。

## 项目目标

1. 以黎曼猜想相关研究为入口，制作可理解、可检查、可继续的 `.science` 案例。
2. 用真实制作、导出、导入、Fork 和续做过程建立产品基准。
3. 把可复现的通用产品缺口反馈给 `aipoch/open-science`，用同一场景验证修复。
4. 从本项目的实际经验沉淀未来 `research-topic.science` 仓库的发布与协作惯例。

`.science` 在本项目中指 Open-Science 的现有研究包格式，不宣称已经成为行业标准。`SCI-001` 是本项目的系列标识，未经外部注册机构授予。

## 固定基准

| 对象 | 本版锁定值 |
|---|---|
| 公开源码仓库 | `imjszhang/riemann-hypothesis.science` |
| Open-Science 当前基准（自 2026-12-20） | **v1.4.5** |
| 上游源码提交 | `82fe6d4844b3dd3b916e8c8669d7f4aab598345b` |
| 历史验收基准 | v1.4.0 / `3c7ac38a58b41dc98fcaf48a5395332d75009acd`（2026-12-02 ~ 12-03 各轮报告保持原身份） |
| 包格式 / schema | `open-science-session` / `1` |
| 导出政策 | 原生导出，研究包字节不重写 |
| 案例版本 | `0.2.0-alpha.1`，与软件版本及包 schema 分别管理 |
| 本地工具 | Node.js 22.13+；CI 配置覆盖 Node 22/24 |

固定来源见 [upstream/baseline.json](../../../upstream/baseline.json)。升级基准必须修改实现与验收记录；不能只把 tag 字符串换成新版本。

## 现在就能使用的部分

- 项目章程、Agent 协作规则、状态与首个研究任务。
- 原生导出包装命令及交付状态核对。
- 只读归档、inventory、长度和哈希预检；检测超出预检覆盖范围的能力（v1.4.5 新增的 attachment 系列与 scene-video-film 会明确报告为“未覆盖”）。
- 绑定包哈希与源码提交的 benchmark 报告及发布检查。
- 发行附件准备、SHA256SUMS、项目级 release manifest。
- GitHub Draft Release 和显式 Publish 命令；默认先显示 dry run。
- PR/Push 仓库检查和手动 Draft Release 附件校验工作流。

预检器不取代上游完整 schema／引用关系验证，更不代表数学正确性。**原生导入、Fork、续做和再次导出仍要在真实应用中执行。**

## 旧包扩展迁移

已以用户提供的旧 Proof Verification `.science` 完成原生导入、Fork、OpenAI/math 扩展实算、导出与再次导入。127 个旧数据文件及原生历史保留；新 N20/N40 页面独立归因，旧阅读器的预览类型与新版本执行来源已修正。迁移包保留为 `.local/packages/riemann-legacy-extended-v2.science`；此前 `.local/packages/riemann-single-presentation.science` 只统一为N40入口；统一展示验收包为 `.local/packages/riemann-unified-presentation-validated.science`，其唯一当前 `presentation.html` 已完整整合原研究和 OpenAI/math 专题，旧页面作为历史证据保留，结果及边界见 [迁移记录](../../../architecture/legacy-migration.md) 和 [STATUS.md](../../../STATUS.md)。本地包及证据被 Git 忽略，未公开发行。此前独立 N20/N40 链路的报告保持原身份。

最新本地包为 `.local/packages/riemann-screen145.science`。在 Open-Science 1.4.5 导入后打开 `presentation.html` v7，选择「视角 → 放映幕」，点击幕布播放无片头独立短片。影片菜单可切换原生 Research Film，详见 [验收记录](../../../STATUS.md)。

历史本地交付已补充原生研究讲解影片：`.local/packages/riemann-unified-with-film.science`（67.5 MB，英文89.525秒）。已完成原生导入与横竖屏播放检查，原页面、旧包和历史全部保留；影片是短篇研究导览，详见 [影片说明](../../../research/film/README.md)。

## 研究展示页

[研究展示层](../../../architecture/presentation.md) 与 [统一设计](../../../architecture/unified-presentation.md) 将语义资源目录（`catalog.json`）、宿主能力桥（`HostBridge` / `window.PresentationApp`）与可替换展示驱动（世界 `critical`、3D `classroom` 与无 WebGL/「纯文字版」同源 2D `story` 视图）严格分层。裸地址首先进入可游历的 3D 世界《临界线》（一个正面主视角与五个地点），3D 教室是其中 43 号岛大殿里的讲堂与藏书室：北墙默认挂出 6 块动态粉笔图「全景讲义」并在全景顶部居中支持切换「全景讲义 | 旧包原版 | OpenAI 专题」；底部收束为单行 5 站空间栏（黑板讲义 · 实验台 · 曲面与证明 · 放映幕 · 书架与续做），辅以全景空间引脚、东墙提示与随光标中文提示；右侧伴随卡统一为两层结构（首层简洁并联动左侧 3D 展品，二层折叠原始数据/图表/哈希/源码）；资料库按 4 组收纳全部 39 项内容。东墙放映幕支持 65 秒无片头独立短片与 89.5 秒原生英文短片切换，书架提供 Fork 续做命令与分层入门书课指引。构建与发布方法见 [presentation/README.md](presentation.md)。

[Open-Science 边界](../../../architecture/open-science-boundary.md) 明确 Git 仓库、Session、原生包与包外发行材料的职责。Artifact 发布用于主要成果的身份、版本和呈现；Notebook 支持文件也可由原生导出收集，Git 跟踪和 `.gitignore` 不决定入包范围。

## 开始使用

```sh
npm ci
npm test
npm run validate
npm run status
npm run preview
```

上述命令不安装 Open-Science、不连接模型、不创建 GitHub 仓库、不发布科研包。其中 `npm run preview`（或单独执行 `npm run presentation:build:local`）会直接读取仓库随附的冻结数据目录 [data/](data.md)（旧包 127 份历史档案与教室模型、N20/N40 实算运行与原生讲解短片），在 `.local/build/presentation.html` 离线构建完整 3D 教室并在本机 `127.0.0.1` 打开预览。

开始研究前，依次阅读：

1. [PROJECT.md](PROJECT.md)：项目范围与成功标准。
2. [AGENTS.md](../../../AGENTS.md)：Agent 工作规则。
3. [STATUS.md](../../../STATUS.md)：真实进度与下一步。
4. [首个研究任务](../../../research/tasks/001-openai-zero-check.md)：OpenAI 来源与轻量零点实验。
5. [发布指南](../../../release/README.md)：从原生导出到 GitHub Release。

## 初始化个人 GitHub 仓库

在本目录初始化并提交源码；实际操作会采用你已有的 Git 身份：

```sh
git init -b main
git add .
git commit -m "Initialize riemann-hypothesis.science v0.1.0"
```

需要公开创建远端时，可自行执行下面的命令；它会在指定账户创建公开仓库并推送：

```sh
gh repo create imjszhang/riemann-hypothesis.science --public --source . --remote origin --push
```

如果目标仓库已经存在，使用其既有 remote，不重复创建。本仓库已完成首次公开初始化；以上命令仅供另建仓库时参考。

## 首个原生研究包

在 Open-Science v1.4.5 中完成真实的主会话后，使用已配置且正在运行的同一工作配置：

```sh
npm run export -- --project PROJECT_ID --session SESSION_ID --output .local/riemann.science --dry-run
npm run export -- --project PROJECT_ID --session SESSION_ID --output .local/riemann.science
npm run validate -- --file .local/riemann.science
```

`PROJECT_ID` / `SESSION_ID` 替换为实际值。桌面原生导出同样可以使用；随后将导出文件交给预检与验收流程。包装命令不会自行生成伪会话、拼接包或修复内部 manifest。

默认查找 `open-science` 可执行文件。也可用 `--cli PATH_TO_CLI` 或 `OPEN_SCIENCE_CLI` 指定已安装 CLI。Windows 可指向原生可执行文件或安装包内的 `cli.mjs`；本工具不通过 shell 执行 `.cmd/.bat` 包装器。

## 版本、验收与发行

首次研究内容形成后，更新 `science-project.json` 的实际阶段，选择下一版本，提交准备发布的源码：

```sh
npm run version:set -- 0.2.0-alpha.1
```

版本命令只同步项目/npm/lock 版本，不改研究阶段、不创建 tag、不发布。更新 CHANGELOG 与状态并提交后，对导出的同一份包建立待执行报告：

```sh
npm run benchmark -- init --file .local/riemann.science --out .local/acceptance/report.json
```

按 [benchmark/specification.md](../../../benchmark/specification.md) 在真实应用中执行检查，保存证据并如实填写报告。`init` 不运行检查；`not-run` 模板不能通过发布门禁。

```sh
npm run benchmark -- check --file .local/riemann.science --report .local/acceptance/report.json
npm run package -- --file .local/riemann.science --evidence .local/acceptance/report.json --notes .local/release-notes.md
npm run release:check -- --dir dist/v0.2.0-alpha.1
```

创建并明确推送匹配 `sourceCommit` 的版本 tag 后，再准备 Draft Release：

```sh
git tag -a v0.2.0-alpha.1 -m "Riemann research case 0.2.0-alpha.1"
git push origin v0.2.0-alpha.1
npm run release:draft -- --dir dist/v0.2.0-alpha.1
npm run release:draft -- --dir dist/v0.2.0-alpha.1 --execute
```

第一个 draft 命令是本地预演；带 `--execute` 才会写 GitHub。CI 可手动下载这个 draft 的附件进行只读检查。准备正式公开时：

```sh
npm run release:publish -- --dir dist/v0.2.0-alpha.1
npm run release:publish -- --dir dist/v0.2.0-alpha.1 --execute
```

发布命令会重新下载并校验远端附件，确认与本地已验收版本一致后，才将 draft 转为公开 release。不会覆盖既有发布资产，也不自动创建或移动 tag。

## 命令表

| 命令 | 实际作用 |
|---|---|
| `npm run status` | 显示项目阶段与固定基准 |
| `npm run presentation:build:local` | 从仓库 `data/` 离线构建含短片的 `.local/build/presentation.html`（加 `-- --no-film` 可生成无片轻量版） |
| `npm run preview` | 从仓库 `data/` 构建并启动 `127.0.0.1` 本地预览服务 |
| `npm run version:set -- VERSION` | 同步项目版本，支持 alpha/beta/rc |
| `npm run export -- ...` | 调用真实 v1.4.5 原生导出 |
| `npm run validate` | 检查仓库上下文、配置与依赖锁 |
| `npm run validate -- --file FILE` | 只读科研包容器预检 |
| `npm run benchmark -- init/check ...` | 初始化待执行报告／核对报告与证据绑定 |
| `npm run package -- ...` | 复制已导出包，整理版本化发行附件 |
| `npm run release:check -- --dir DIR` | 复算附件与包哈希、检查元数据和验收记录 |
| `npm run release:draft -- ...` | 预演；加 `--execute` 创建 GitHub draft |
| `npm run release:publish -- ...` | 预演；加 `--execute` 校验远端后公开发布 |
| `npm run release:list` | 通过已登录的 GitHub CLI 读取发行历史 |

各命令支持 `--help`。普通科研读者只需下载未来的 `.science` Release Asset，不需要运行本仓库的发布工具。

## 科学范围与素材

首案聚焦 OpenAI/math Family 003 的准黎曼猜想材料。原始主张、形式化覆盖、有限数值计算和本项目实际验证分开记录；计算若干临界线零点不证明无限范围的无零区结论。

现成 Alpöge／Lean／MIT 黎曼课堂是另一条研究来源。可以检查并复用通用展示材料，但不能把该证明或其外部日志改称 OpenAI 的成果。详见 [SOURCES](../../../research/SOURCES.md)、[CLAIMS](../../../research/CLAIMS.md) 和 [资产说明](../../../assets/README.md)。

## 目录入口

| 目录 | 内容 |
|---|---|
| `research/` | 来源、问题、主张台账、首个任务 |
| `data/` | 冻结研究数据与素材（旧教室 127 份历史档案、N20/N40 实算与原生讲解短片），支持新设备克隆即构建 |
| `assets/` | 可视化与影片的复用／制作约定 |
| `benchmark/` | 生命周期验收协议及空白运行模板 |
| `upstream/` | 锁定基准、产品缺口、上游贡献 |
| `release/` | 发行指南、政策、检查清单、外部元数据 schema |
| `scripts/` | 原生导出对接、只读预检、版本与发行工具 |
| `tests/` | 工具的自动化回归测试；合成输入仅存在于临时目录 |
| `.github/` | CI、手动 draft 校验、Issue/PR 模板 |

本版没有公开发布任何科研包。自动化工具测试通过也不代表上表中的科研流程已经执行。

## 许可与贡献

原创代码与文档采用 [Apache-2.0](../../../LICENSE)。第三方论文、数据、模型与资产保留各自许可，未整体转授。项目独立维护；引用 OpenAI 或 AIPOCH 不表示官方背书。

参见 [CONTRIBUTING.md](../../../CONTRIBUTING.md) 和 [CITATION.cff](../../../CITATION.cff)。本仓库不是新的 `.science` 文件格式实现；规范与原生行为以锁定的上游源码为准。

当前源码构建的 `presentation.html` 默认进入带「入门导览」黑板墙与自动循环放映幕的 3D 研究教室，保留同源 2D 阅读视图（`?view=2d`），可通过 `npm run preview` 直接在本地体验；上轮 Open-Science 1.4.0 验收包 `.local/packages/riemann-classroom-entry-validated.science` 保留为 v5 历史对照，完整演进与验收边界见 [STATUS.md](../../../STATUS.md)。
