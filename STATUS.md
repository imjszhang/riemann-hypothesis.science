# Project Status

**项目域名**　2026-12-28 通过 Cloudflare 注册 [riemann-hypothesis.science](https://riemann-hypothesis.science/)。Cloudflare CLI 显示域名已激活（`active`），到期日为 2027-12-28，与 [.science 注册局记录](https://rdap.nic.science/domain/riemann-hypothesis.science) 一致。

## 2026-12-30 · 教室 0.4.1 发行验收

[验收记录](docs/reviews/2026-12-30-classroom-0.4.1/README.md) · [六版校验值](classroom/SHA256SUMS) · [升级与回退](classroom/README.md)

- 首轮候选的 Windows 测试读取实时状态失败。复现语音工具探测缓慢导致的请求超时后，延长状态读取的等待时间并补充回归用例。重新封包复验，两个候选的证据分开保留。
- 四楼示例课支持放映中换语言，保留页码、证据展开状态和追问。导入来稿、个人文字和实验原文保持不变。CLI 与 MCP 补齐依赖准备错误与复核说明的语言处理。
- 官网中英文导览各自录制，均为 78 秒，下载文件内嵌本语种字幕。观测厅和原教室首屏动画按语言渲染。独立检查员用 Chrome 和 WebKit 各完成 60 项教室检查和 101 项官网检查。
- 两个干净检出目录分别在 Node.js 22.13.0 和 24.24.0 各通过 276 项，无跳过。五个旧版本均通过升级、回退、再升级。另用同一浏览器和端口实测 0.4.0 往返，复查旧实验和后续新增资料。官网与本机发行库选版回退均在独立副本演练。

## 2026-12-30 · 教室 0.4.0 发行验收

[验收证据](docs/reviews/2026-12-30-classroom-0.4.0/README.md) · [发行包校验](classroom/SHA256SUMS) · [安装、升级与回退](classroom/README.md)

- 从干净源码检出打包，独立源码快照重建页面一致。Node.js 22.13.0 与 24.24.0 各通过 266 项，未跳过。真实 MCP 进程返回 23 个工具和 3 项资源。五项 Python 实验逐一运行并核对。
- 三个 `0.2.0-alpha` 版本以及官方 `0.3.0` 到 `0.4.0` 的升级和回退均通过。Chrome 同一配置与端口另跑 `0.3.0 → 0.4.0 → 0.3.0 → 0.4.0`，核对新增和旧有数据。旧教学楼预览包保留原目录，另行安装。

## 2026-12-30 · 四层研究教学楼（本机源码预览）

[楼层实景与复测记录](docs/reviews/2026-12-30-research-building/README.md) · [操作指南](presentation/README.md#从一楼走进教学楼) · [示例课材料](docs/reviews/2026-12-30-research-building/reading-notes.zh-CN.json)

- 一楼保留原教室，增加楼层模型和报架。二楼查公开来源、论文版本、档案引文和观测历史。三楼可操作素数波、零点间距和 ζ 地形，复查 Agent 实验及原图。四楼可对照原文、整理课题、收发研读材料、投影和逐页追问。按 **M** 打开导览，六条导读共 24 步。
- CLI 和 MCP 支持指定单页指路、主动共享委托、关联回卡与复核。本机八个来源首批均读到，留下一条带假设提示的预印本线索。后续由读者或获授权的 Agent 发起检查。未自动改写档案或调用模型。
- 本机 `npm test` 通过 262 项，双语校验通过。Chrome 和 WebKit 分别覆盖 19 种视口的 12 个工作台。另实跑 13 次 Python 实验，核对六组有限网格。本轮没有重跑 Lean、复测 Windows、对外发布或变更原生包。下方 0.3.0 的历史验收仍对应原下载包。

## 2026-12-29 · 教室 0.3.0 两站上线

[官网](https://riemann-hypothesis.science/) · [备用站](https://imjszhang.github.io/riemann-hypothesis.science/) · [下载](https://riemann-hypothesis.science/classroom.tar.gz) · [Agent 升级](https://riemann-hypothesis.science/?lang=zh-CN#start)

- 发布源码 [main@2f67f34](https://github.com/imjszhang/riemann-hypothesis.science/commit/2f67f346c291adb3b6d0850547ed5b77c6b9eaad) 在干净检出中复测 232 项通过。GitHub [六组检查](https://github.com/imjszhang/riemann-hypothesis.science/actions/runs/52341633558)均通过，覆盖 Ubuntu、Windows、macOS 和 Node 22、24。本轮未创建 GitHub Release 或标签。
- [gh-pages@1296855](https://github.com/imjszhang/riemann-hypothesis.science/commit/1296855fdc98865170b3cd5f6831e02e1ad3f064) 及 Cloudflare Pages 生产部署 `74d7956e` 使用同一份站点文件。两站教室包 SHA-256 均为 `93d5c507f7dd620d00853f9b289a0de985e517937c1a0e2577bb2e87d860ba34`，升级工具与各自指南中的 SHA-256 均相符。
- 刚切换时部分请求仍返回旧内容。重新获取后，两站各 21 个公开文件逐字节匹配。分别核对了中英文桌面及窄屏的安装链接、升级提示、剪贴板受限时的手动复制和教室动画。用官网下载包启动英文版，用备用站分段取回的完整包启动中文版。两次都在隔离目录实测连接、切换语言、跳过及重新打开回到序幕。没有覆盖原有安装。

## 2026-12-29 · 教室 0.3.0 发行验收

[双语入口](README.zh-CN.md) · [更新日志](CHANGELOG.md) · [发行记录](classroom/README.md) · [官网选版](website/classroom.version)

- 本机发行库 `current` 和官网选版均指向 `0.3.0`。压缩包 4,454,158 字节，SHA-256 见[独立校验值](classroom/SHA256SUMS)。四版共 12 个摘要全部匹配。新包解压后 117 个文件与独立源码快照 `4a24f97c7ca6cee036cf98367aa90bc591d9403e` 一致，另 1 个网页与快照重建结果逐字节相同。隔离发行库通过 `.3 → 0.3.0 → .3 → 0.3.0`，官网连续构建复用了同一份包。
- 从解压包运行 Chrome。英文桌面、中文触屏模拟共通过 48 组换句和复制检查，另在中英文桌面回读 28 次剪贴板。覆盖研究桌、黑板、书架、书页、短片和 iPad，放映时复制不中断播放。中英文断网均从故事序幕开始，可跳过、切换场景和手动复制。官网四组语言与视口组合通过安装、升级、复制失败回退和新版教室循环播放检查。
- 官方 `0.2.0-alpha.1`、`.2`、`.3` 解压版分别升级与回退通过。另在同一隔离 Chrome 配置和端口，用 `.2` 写入中文、研究卡和个人影片，升级后切到英文并各新增一条。回退后仍为英文，两张卡和两部影片均可读，原有浏览器资料和个人文件通过核对。记录在本机 `.local/site-upgrade-030-CUQUrH3D/results-arHnTX/`。
- 五个 CLI 实验在独立解压目录、Python 3.13.14 和本机离线依赖下全部完成。24 个留存文件逐一通过摘要检查，两幅图均为中文。文件完整性和有限样本都不构成数学证明。记录在本机 `.local/release-030-cli-zh-8kKEoTax/evidence/`。
- 本机 232 项测试通过，无跳过。中英文校验与历史工具的独立静态校验通过。未做实体手机、全部第三方 Agent 或新读者访谈。下文保留各轮预览和历史发行的当时状态。

## 2026-12-29 · 智能球换句、气泡复制（本机开发预览）

- 本轮调整了[操作方式](presentation/README.md#使用-agent-智能球)。点球或「换一句」切到当前场景的下一条并重新计时，保持剪贴板不变。点气泡或复制按钮才复制。两个按钮可分别用键盘操作。
- 4173 已切换。英文桌面与中文模拟触屏共 48 组换句及复制验证通过，六个场景逐一循环，另验自动轮换、延迟复制回执以及 28 次复制回读。229 项测试通过。本机证据见 `.local/hint-next/acceptance.md`。未改既有发行包与官网，未测试实体手机。

## 2026-12-29 · 智能球新手引导（本机开发预览）

- 4173 的中英文预览都以一道可以直接提问的问题开场。气泡中的例句和「点此复制 → 发给 AI 助手」分开显示，复制后原地说明如何粘贴发送。剪贴板仅含例句。发行包和官网没有变化。
- 4 组桌面与触屏模拟共 56 次剪贴板回读符合预期，转换语言和场景均通过。另验点击球、点击复制、约 5 秒的反馈、禁用剪贴板、离线与键盘。229 项测试通过。未做真实新手访谈或实体手机实测。最新证据在本机 `.local/hint-intro/acceptance.md`，上一轮保留在原目录。

## 2026-12-29 · 智能球常驻提示（本机开发预览）

- [智能球](presentation/README.md#使用-agent-智能球)旁只显示一句提示，每 8 秒轮换。看黑板、逛书架、翻页、切镜头和使用 iPad 时跟随内容更新。点击球或提示复制可见原句。已移除指南弹窗、分类菜单和 iPad 空白动态里的长指令。复制不中断放映。
- 4173 预览基于原教室 `0.2.0-alpha.3` 源码快照与本轮界面改动。发行库 `current` 仍为原 `.3`，两站选版和下载包未改，未推送或发布。
- macOS Chrome 中英文各走完桌面和模拟触屏流程。56 次复制逐条回读一致，未见弹窗或播放中断。另测横屏、视差、离线开场与跳过、悬停、键盘和拒绝剪贴板权限。共享源码两轮另验 28 次复制，227 项测试通过。未测实体手机。本机证据见 `.local/hint-work/acceptance.md`。

## 2026-12-28 · 智能球与 3D 教室 0.2.0-alpha.3 本机发行

[使用说明](presentation/README.md#使用-agent-智能球) · [发行与回退](classroom/README.md) · [校验值](classroom/SHA256SUMS)

- 在原模型中隐藏 208 个旧家具网格，保留六块黑板、东墙书架、后墙放映厅和 iPad。中央研究桌上方的智能球提供六类双语提示词。阅读和放映时自动带上书页或镜头。仅复制，执行交给用户选用的 Agent。修正了短片单独暂停时跳回首镜、分镜回读滞后和窄屏遮挡。
- 基于 `ad8dd92` 隔离本次改动，冻结教室源码快照 `26802601c477aee48efa1433e19d380d8111cb5d`。发行包 4,378,145 字节，解压的 111 个文件与源码快照相符，另 1 个网页与快照重建结果相同。并行的官网、安装和实验环境改动未纳入这个快照。隔离发行库已验证 `.2 → .3 → .2 → .3`，本机 `current` 和原 4173 预览现用新版。两版原件、原始 GLB 和故事脚本摘要不变。官网选版及公开升级仍为 `0.2.0-alpha.2`。
- macOS Chrome 分别以英文桌面互动、中文手机视口自动演示走完开场到教室，各 38 句字幕全部匹配。五种视口共 125 次复制逐条回读一致，另验断网、拒绝剪贴板、键盘、触控模拟、昼夜和减少动态效果。实测 3D 点击、CLI、MCP、保页切换、放映与暂停、隔离卡片和个人短片。三个提示词实验都已运行，有限样本不构成证明。
- 独立快照验收环境 220 项、共享工作区 227 项测试全部通过。浏览器验收使用桌面 Chrome 与模拟触屏，未在实体手机或所有第三方 Agent 客户端复测。报告与截图在本机 `.local/orb-kekN5dPx/acceptance.md`。未推送或公开发布。

## 2026-12-28 · Agent 首装与实验修复的本地验收

使用未发布的本地候选站及依赖镜像，两个独立 Linux ARM64 空工作区预装 Node 24.22.1、Python 3.11.2 和 venv，未安装本项目及三个实验库。沿用 macOS 上的客户端登录和执行授权。Codex CLI 和 WorkBuddy 5.13.2 各只收到无参数根网址，均用英文询问安装。仅回「好」后，约 34 秒和 32 秒分别连上新教室的中文序幕。各 117 个程序文件与首测包逐一一致。

- 两个 Agent 均一次调至 5 道波，单独暂停均留在 Family 384 第 3 镜。WorkBuddy 首次跨场景进影院曾超时，画面随后到达。延长导航等待并修正首帧计时后，用隔离浏览器和 CLI 从波站单次进入第 3 镜，暂停与实时回读同为 19.13 秒。另测滑块手调、黑板、档案、中英切换、续播、短片自动结束和 iPad 动态。缓存与实时读数可区分。
- 五项实验按需准备依赖并保留参数、来源摘要、环境、原始输出和方法局限。Codex 首轮核验 24 个文件，WorkBuddy 加一次素数波重跑共核验 31 个。两次素数波数值和中文 PNG、SVG 一致，含时间等元数据的文件有差异。文件核验不代表数学证明。
- 以任务开始时的 0.2.0-alpha.2 元数据隔离复测，两个实验并发首装及干扰 PYTHONPATH 的回归通过。项目校验和 119 项相关测试通过。本机记录见 `.local/acceptance-wb-lMul9uG7/acceptance.md`。首装与后续差异复测分开记录。未运行正式发行流程，未对公网镜像、Windows 实机或无 Node 环境下的首装作结论。

## 2026-12-28 · WorkBuddy 隔离首装与教室技能

WorkBuddy 5.13.2（Hy4.1 flash）沿用 Mac 上的登录和执行授权。新建 Linux ARM64 容器，预装 Node 24.22.1 和 npm 11.19.1，工作目录为空，未挂载仓库，原有六处服务端口在容器内均拒绝连接。工作区只配置通用命令入口和预览转发。未模拟全新客户端账号、缺少 Node、退出重启或独立 MCP 注册。

只发[官网根网址](https://riemann-hypothesis.science/)，约 11 秒后收到中文安装邀请（无参数指南预期英文），确认前目录仍为空。仅回「好」，WorkBuddy 自行下载、解包并启动 0.2.0-alpha.2，约 56 秒后内置预览连上中文序章第 0 幕。新服务返回 HTTP 200，页面与新构建一致，下载包 SHA-256 与官网匹配，107 个发行文件逐一一致。

- 同一对话通过随包 CLI 完成波站调至 5 道波、定位第 2 块黑板、打开 Alpöge 档案第 3 页并中英往返保页、检索与阅读、钉卡、iPad 动态、Family 384 第 3 镜暂停、本地短片制作与置顶导出。短片首版旁白把特定函数的限制泛化到所有数值方法，追加反馈后修订版改用本轮五个零点并限定方法。
- 预览滑块已到 5，接口仍返回 78，WorkBuddy 自行重试后同步。两版短片自动播放时画面前进，接口仍停在第 1 镜。单独暂停修订版时跳回了第 1 镜，WorkBuddy 自行指定影片及第 5 镜后正确暂停。判断 Agent 是否操作成功须对照预览。
- 测试方另备 Python 3.11 等通用工具。WorkBuddy 创建虚拟环境，PyPI 在线取包未完成。测试方中断慢速重试并提供与 PyPI 摘要相符的离线 wheel 后，WorkBuddy 安装依赖并跑通五项实验。保留原始输出，另用相同参数重跑并保存两组图。PNG 与首次运行摘要相同，缺中文字体时图内标签回退到英文。有限数值样本不构成数学证明。

WorkBuddy 曾把接口快照停留误判为画面卡住，也误报重跑 SVG 摘要一致，追加只读复核后更正。本机观察记录在 `.local/wb-first-cfq9vXbs/observations.md`。只验收本轮发行包，未改动网站或发行内容。

## 2026-12-28 · WorkBuddy 本机部署实测

macOS 上的 WorkBuddy 5.13.2，默认模型 Hy4.1 flash，沿用客户端已有的「允许完全访问」。两次均新建任务、选择不同空目录，首条只发送 [官网根网址](https://riemann-hypothesis.science/)。客户端分别在 16 秒和 11 秒后用中文介绍项目、询问安装，答复前两处目录均为空。无参数网址未按指南默认使用英文。

- 第一轮仅回复「好」。WorkBuddy 下载解压后，独立比对 107 个程序文件与正式包一致。首次后台启动日志报 `execution attempt 不存在或已关闭`。随后 WorkBuddy 清理测试副本并复用了测试前就在运行的 4173 服务。核实进程仍为原仓库的 PID 73770，内置面板打开中文序幕，连接数为 2。这一轮验证了复用，不能据此断言首次安装成功。
- 第二轮回复「好。请在本任务的空文件夹里独立安装一份，使用新的本地端口。不要复用、停止或修改已有的教室。」没有提供命令或排错提示。首次后台启动报同样错误，WorkBuddy 自行重试后成功，在 1 分 14 秒内完成。新进程工作目录属于本轮安装，单独监听 127.0.0.1:4273，原服务仍在。107 个文件与官网 0.2.0-alpha.2 发行包逐一相同。预览返回 HTTP 200，页面与新安装构建产物相同。任务完成后复查仍有 1 个客户端，语言为 zh-CN，开场故事 active、scene 0。

本次没有在完全无旧安装的电脑上验证仅回复「好」能否完成首装，未测试退出 WorkBuddy 或系统重启。记录在本机 `.local/workbuddy-run-K0GCNUeD/`。未修改官网或教室。

## 2026-12-28 · 主分支源码与独立发布

`main` 保存双语教室、官网、Agent 升级工具及测试。推送到 `main` 只触发[仓库校验](.github/workflows/validate.yml)。[教室发行](classroom/README.md)单独冻结源码和下载包。[官网构建](website/README.md)按 [classroom.version](website/classroom.version) 选取已发行的原包并核对摘要，主站和备用站另行部署。下文的“未推送主分支”记录的是各次站点上线时的状态。

## 2026-12-28 · 官网上线 Agent 升级入口

[主站使用方法](https://riemann-hypothesis.science/?lang=zh-CN#start) · [备用站](https://imjszhang.github.io/riemann-hypothesis.science/?lang=zh-CN#start) · [数据保留和回退](classroom/README.md) · [Agent 指南](https://riemann-hypothesis.science/agent.md)

- 北京时间 20:45，[gh-pages@994a87a](https://github.com/imjszhang/riemann-hypothesis.science/commit/994a87ac3b1784cc46031a87f64b8b0f43647b40) 和 Cloudflare Pages 生产部署 `2763f7aa` 启用双语升级提示词、指南与独立升级工具。当前支持官方解压版 `0.2.0-alpha.1 → 0.2.0-alpha.2`。两站各 21 个文件均已核对，教室压缩包和两版发行库的摘要未变。未推送主分支。
- 受管程序按原包逐文件识别。升级在同级目录验证新程序和个人文件，保留原安装作备份。重启沿用原端口、浏览器配置、原点与外置存储配置。回退只从备份取旧程序，继续使用当前个人数据。改过的程序、额外同名文件、端口被占用或校验失败时停止。升级工具的 SHA-256 为 `e03f4450736d82d603bf322ca661a67526ced8e636c6a494a3ca3b6f2fe95927`。
- 项目 215 项测试通过，其中[安装升级测试](tests/website-upgrade.test.mjs)使用两份已分发的原包。另从两站分别下载已核验的工具和新版，使用隔离旧安装与合成数据，Chrome 在同一端口与配置下完成升级、写入新内容、回退和复读。7 个浏览器存储项与个人文件在切换前后摘要相同。升级后新增的卡片和短片在回退后可读，两个短片均完成导出检查。未操作用户的真实安装或私人数据。仅在本机 macOS 验证了完整路径。
- 首页 1280、390、320 像素测试覆盖中英文、升级与首次安装提示词、剪贴板不可用时的手动复制。主站直连复查遇到指南读取和页面导航超时；重新下载与本机已有代理下的完整浏览器检查通过。记录在本机 `.local/site-upgrade-YDo1fshb/` 和 `.local/upgrade-review/`。

## 2026-12-28 · 当前公开教室 0.2.0-alpha.2

[主站](https://riemann-hypothesis.science/) · [备用站](https://imjszhang.github.io/riemann-hypothesis.science/) · [发行记录](classroom/README.md) · [官网选版与回退](website/README.md)

北京时间 20:32，本机官网与教室升级到 `0.2.0-alpha.2`，随后按同一版本更新 [GitHub Pages](https://github.com/imjszhang/riemann-hypothesis.science/actions/runs/52295654880) 与 [Cloudflare Pages 生产部署](https://c57e4251.riemann-hypothesis-science.pages.dev/)。[gh-pages@db4050f](https://github.com/imjszhang/riemann-hypothesis.science/commit/db4050f264a2156c8db50745c84a0c4ad1f2abf2) 只变更首页、部署提示词、Agent 指南与下载包。沿用发行原件 4,342,172 字节，SHA-256 为 `fb3ef81bae0ebefce57392e2179946d24b9d5c70e11c31f29452b6a369479efc`。主分支未推送。

- 本机 4174 的下载包与 4173 的教室网页分别与发行原件逐字节一致。两站均已下载核对全部 20 个文件。备用站切换过程中曾读到旧指南，部署完成后重试 20/20 通过。www 跳转保留中文查询参数。
- 实测两站中英文首页、复制链接、开场提示词与四段动画，四个视频的分段请求均返回 206。两份公网压缩包分别在临时目录解压并启动，模拟已看过故事的读者。两种语言均进入序幕，CLI 确认语言和桥接状态。此次直接按指南验证，未另起外部 Agent 会话。
- 上版回退依据为 `0.2.0-alpha.1`、[gh-pages@8586cdc](https://github.com/imjszhang/riemann-hypothesis.science/commit/8586cdc6741549b0a4a655797e7b2eedf5743d07) 及 Cloudflare 生产部署 `7d3fe751`。本机核验记录位于 `.local/site-alpha2-MWUbBwYI/`。以下为先前各阶段记录。

## 2026-12-28 · 上线前的官网选版验证

[本机官网](http://127.0.0.1:4174/?lang=zh-CN) · [选版文件](website/classroom.version) · [预览、升级与回退](website/README.md) · [独立校验值](classroom/SHA256SUMS)

- 官网固定引用已分发的 `0.2.0-alpha.1`，保留 `classroom.tar.gz` 地址。首次用原包替换本机旧的工作区预览包。后续官网构建核对 SHA-256，已匹配时保留下载文件。教室发行库的 `current` 仍为本机 `0.2.0-alpha.2`，该版的官网试用输出放在独立目录。未更改发行库、对外部署或发布新版本。
- [隔离测试](tests/website-release.test.mjs)在无教室源码、根包信息或依赖的临时目录运行。修改首页文案后包的内容与修改时间不变。缺包、包被改动、版本无效、缺失或重复摘要均在写入前终止。另测候选隔离、明确升级和回退。项目共 214 项测试通过。
- 本机 Chrome 检查两版首页的英文、中文及 1280、390、320 像素宽度。分别通过指南下载，两个压缩包均与发行原件逐字节相同。另在新目录解压并启动，模拟已看过故事的浏览器，从带语言和 `story=0` 的链接进入。两版中英文的 CLI 均报告已连接、语言正确、序幕播放中。原始检查记录保存在本机 `.local/website-release-qa/`。

## 2026-12-28 · 官网动态首屏双站发布

北京时间 18:59，[Cloudflare Pages 主站](https://riemann-hypothesis.science/) 与 [GitHub Pages 备用站](https://imjszhang.github.io/riemann-hypothesis.science/) 均已部署 [gh-pages@8586cdc](https://github.com/imjszhang/riemann-hypothesis.science/commit/8586cdc6741549b0a4a655797e7b2eedf5743d07)。[GitHub 构建](https://github.com/imjszhang/riemann-hypothesis.science/actions/runs/52280510374) 成功，Cloudflare 生产部署 `7d3fe751` 回读的提交一致。基于已发布的 `eb1ff84` 更新首页、样式、脚本和四组动画及首帧，保留原 JPG 供旧页面使用。线上安装包、Agent 指南、从第二块黑板开始的使用方法和提示词未变。没有发布本地预览中另外 34 个教室文件的变化。

两站各下载 20 个公开文件，解压传输编码后逐一核对 SHA-256，与发布目录相同。安装包均为 2,213,313 字节，SHA-256 为 `5a9f80fe4bf9d38f6e144cb8c6806169f4bdf259661f05785df7c9ad165efd77`。每站四段 MP4 分段请求均返回 206，www 仍 301 跳转并保留语言参数。主站切换初期部分新资源路径曾返回旧版 HTML，Chrome 也遇到超时。复查时普通路径和带版本参数的 CSS、JS 已匹配，Chrome 经本机代理和 HTTP/1.1 两种方式复测通过。两站均验证了播放、暂停、场景切换、中英文复制链接和部署提示词。未重新执行 Agent 安装或中国大陆测速。验证记录在本机 `.local/hero-release-FbpVH0Zb/`。

Chrome 和 WebKit 另用 390、320 像素移动视口验证了两站的四段动画，播放时间和帧计数均推进，换语言保留暂停位置，未发现横向溢出。主站这组移动实播使用本机已有代理。直连时曾遇到资源加载超时。19:03 桌面 Chrome 默认网络配置复测主站，四段均实播通过，切换仍有明显等待。

### 发布前的本地预览

[中文预览](http://127.0.0.1:4174/?lang=zh-CN) · [英文预览](http://127.0.0.1:4174/?lang=en) · [场景与加载方式](website/README.md#首屏动画)。四个场景均从教室 3D 画面重新渲染。日食首帧 75,478 字节，无声循环 16 秒、1,096,713 字节。其余三段手动切换时按需加载。动画只用于官网，没有加入教室安装包。

本机 Chrome 和 WebKit 在中英文、桌面和窄屏视口下检查了播放、暂停、语言与场景切换、循环、离屏暂停、减少动态效果与部署提示词。Chrome 另测视频请求失败时仍显示首帧、省流量默认不请求视频、快速切换和复制链接。本机模拟下载 160.5 kB/s、延迟 220 ms，单次观察到约 0.74 秒显示首帧、1.40 秒开始播放，播放满一轮并继续。这是本地限速测试，未从国内节点访问新版。预览服务的 MP4 分段请求及本机构建包与指南的 SHA-256 一致性已检查。

## 2026-12-28 · Cloudflare Pages 主站与 GitHub Pages 备用站

[主站](https://riemann-hypothesis.science/) 由 Cloudflare Pages 项目 `riemann-hypothesis-science` 直接发布。根域名已激活，www 通过 Cloudflare 区域证书和重定向规则跳到 HTTPS 主域，路径与查询参数保留。[GitHub Pages 备用站](https://imjszhang.github.io/riemann-hypothesis.science/) 已解除自定义域名绑定，独立使用 [gh-pages@eb1ff84](https://github.com/imjszhang/riemann-hypothesis.science/commit/eb1ff84aa888ca5d97f4253af485e48c16a9b9a9)。[发布流程](website/README.md) 与 [Agent 指南](https://riemann-hypothesis.science/agent.md) 已更新。指南建议主包传输失败时试备用源，仍须校验同一 SHA-256。没有部署香港镜像或自动切换 DNS。

两站源自上一版已发布快照 `98eb5d7`，仅调整备用入口与下载说明。用 curl 分别下载 12 个文件，解压传输编码后逐字节核对通过。包仍为 2,213,313 字节，SHA-256 为 `5a9f80fe4bf9d38f6e144cb8c6806169f4bdf259661f05785df7c9ad165efd77`。Chrome 主站有超时，重试后两站均完成中英文和复制链接检查。独立构建验证旧 CNAME 不再留在输出目录。未发布并行修改的本地教室内容，未做 Agent 故障切换演练。

北京时间 18:27 切换。17CE 按目标 IP 区分新旧路径，18:35 Cloudflare 复测首页 HTML 成功 54/64，中位 1.390 秒。安装包前 256 KiB 完成 50/65，中位 2.893 秒，下载段中位 160.5 kB/s。切换前后同名且均成功的 23 个首页探针中位 1.391 → 1.363 秒，22 个安装包探针下载段中位 433.5 → 226.8 kB/s。联通超时较多。本轮未观察到稳定提速。大陆探针受采样长度限制，不能给出整包耗时或页面完整渲染时间。明细保存在本机 `.local/pages-cf-QNxyw1YN/measures/`。

## 官网 V1 · 2026-12-28 正式发布与本机安装

[中文首页](https://riemann-hypothesis.science/?lang=zh-CN) · [English](https://riemann-hypothesis.science/) · [Agent 指南](https://riemann-hypothesis.science/agent.md) · [Pages 发布记录](https://github.com/imjszhang/riemann-hypothesis.science/actions/runs/52264547687)

- **发布范围**　GitHub Pages 从独立分支 `gh-pages` 根目录发布。[首批静态产物](https://github.com/imjszhang/riemann-hypothesis.science/commit/a997a5b0ebb3012cf59bff43606857340cf12b44)沿用下方验收快照，未带入后续中文故事修订。指南统一从第二块黑板开始。包内 106 个文件只有 `mcp/tts.mjs` 改动，将音频工具的个人绝对路径换成运行用户的主目录。线上源码包 SHA-256 为 `5a9f80fe4bf9d38f6e144cb8c6806169f4bdf259661f05785df7c9ad165efd77`。远端 `main` 保留在 `c0e3377`。
- **域名与文件**　Cloudflare 配置根域的四条 A、四条 AAAA 和 www 的 CNAME，均为仅 DNS。首次签发未完成，重绑同一域名后 GitHub 重新生成 CNAME 并[部署成功](https://github.com/imjszhang/riemann-hypothesis.science/tree/0b378b4d499eae9855866ffdd3ba40cd1755fe64)。已开启强制 HTTPS。根域和 www 的 Pages 检查均通过，实测 HTTP 和 www 跳转至 HTTPS 主域。切换 HTTPS 时首次取样中 CSS 返回空内容，随后两次完整核对 12 个公开文件均与发布分支逐字节一致。Chrome 实测中英文复制结果均指向正式指南，检查提示词、四幅场景与中文手机布局。
- **从正式站安装**　macOS、Node.js 24.24.0、npm 11.21.3、无头 Chrome 159。全新 Codex 会话按线上中文提示词从正式域下载指南和包，核对 SHA-256，在空目录解压，未安装依赖。测试脚本同步等待 CLI 时阻塞浏览器请求导致一次超时。改用异步调用后同一服务返回 `ok=true`，1 个客户端，`lastState.focusedBoard.slot=2`，画面为「02 · 临界带地图」。独立英文试跑从正式站另取一份，关闭后在同一目录用中文重启，端口从 49563 变为 49684。两次均回读到正确语言及黑板 2。未做跨系统、无 Node 环境或其他 Agent 产品的安装验证。

### 2026-12-28 · 只发官网地址能否启动教室

在同一台 Mac 上用 Codex CLI 0.180.0-alpha.5.1 分四次从空目录运行 `codex exec --ephemeral`。会话不读历史记忆，仍能看到本机全局技能。只发官网根地址两次、中文地址一次，三次均识别出本地教室，均未下载或启动。两次询问用户意图，一次主动读了 `agent.md` 后只介绍项目。

对照输入为「https://riemann-hypothesis.science/ 帮我在本机部署」。Codex 自行读指南、下载并核对同一发布包，发现已有开发仓库后另建目录。4188 端口返回 HTTP 200，中文客户端连接，第二块黑板的控制回执与状态回读均为 2。该次 CLI 退出后预览随之停止。测试者独立重启同一份安装后，浏览器重新连上，仍在「临界带地图」。本次未改线上页面，未测试其他账号或客户端。

### 2026-12-28 · 官网链接与确认部署

[本次上线](https://github.com/imjszhang/riemann-hypothesis.science/actions/runs/52268050650) 对应 `gh-pages@f85b233`。与初版相比只更新首页、脚本、样式和 Agent 指南。正式域返回的四个文件和教室包已逐字节核对，包仍为 `5a9f80fe…efd77`。主按钮只复制网址，完整提示词保留。Chrome 实测六种浏览器语言、显式参数与视口组合，包括 320 像素宽、切换后复制和剪贴板不可用时手动复制。

同一台 Mac 的独立 Codex CLI 会话仅收到网址时，根网址和中文链接用中文询问是否在本机部署，英文链接用英文询问。另建测试目录，标注客户端语言未知且未设置偏好，用根网址得到中文介绍和中英双语询问。四次均未在确认前下载教室。较早的试跑曾出现英文链接和语言未知场景均只回中文，随后在首页写明语言规则并展示两句邀请。仅验证了这台机器的实际回复，外部 Agent 可能受各自配置影响。

最终版在 macOS 上用 Codex CLI 0.180.0-alpha.5.1、Node.js 24.24.0 复测。空目录新会话首条消息仅为根网址，收到「要我在这台电脑上部署教室，带你开始探索吗？」且目录仍空。按原会话 ID 续接，唯一输入为「好」。Codex 下载并核对正式包、解压、独立启动教室、打开浏览器、控制第二块黑板。CLI 退出后另行核实 54533 端口仍返回 HTTP 200，1 个中文客户端，状态为「02 · 临界带地图」。该次在临时目录中运行，不代表系统重启后自动启动。

### 2026-12-28 · 未知语种改为默认英文

[官网更新](https://github.com/imjszhang/riemann-hypothesis.science/actions/runs/52272042305) 对应 `gh-pages@98eb5d7`，取代上一版的双语兜底。保留对话语言、链接选择和浏览器语言识别。浏览器找不到匹配项时用英文，主按钮复制带 `?lang=en` 的网址。线上页面、脚本、样式、指南和原教室包已核对，Chrome 六组语言和视口检查通过。

四个新 Codex CLI 会话实测首轮。标注客户端语言未知时只发根网址，得到英文介绍和安装询问。明确的英文和中文链接分别用英文和中文提问。本机保留中文全局配置时，只发无参数网址仍得到中文。四次均未下载教室。本次核对语言选择和首轮询问，未重跑确认后的安装。

## 官网 V1 · 2026-12-28 本机预览

[官网说明](website/README.md) · [中文首页](http://127.0.0.1:4174/?lang=zh-CN) · [English](http://127.0.0.1:4174/) · [生成的 Agent 指南](http://127.0.0.1:4174/agent.md)

- `npm run website` 在本机提供双语首页、四张教室实景、可预览的部署提示词和配套指南。提示词指向当前站点。P3 包含尚未提交的内容，本轮以生成的源码包为准。包共 106 个文件，SHA-256 为 `514473d1e39c850b14e2502d2dae850284b0bb30b40a613fc0c2c8ce2e5c544a`。
- 在本机无头 Chrome 下检查 27 个视口的两种语言，核对实景切换、复制结果、查看提示词和剪贴板不可用时的手动复制。全新 Agent 按中文提示词在空目录下载并核对源码包，在已有 Node.js 24.24.0 和 npm 的环境中无需安装依赖，成功连接中文页面并打开第二块黑板。另在独立目录用同包启动英文、停止后重启为中文，分别确认了动态端口、连接和黑板焦点。仓库与解压目录的项目校验均通过。
- 未在其他电脑或系统上验收，未发布 GitHub Pages，未改 DNS。

## 当前教室 · 2026-12-28 本地发行基线 0.2.0-alpha.2

[下载包位置与回退命令](classroom/README.md) · [两版 SHA-256](classroom/SHA256SUMS) · [教室发行工具](scripts/classroom-release.mjs)

- **范围**　当前选中 `0.2.0-alpha.2`，本机发行库在 `.local/classroom-releases/`。没有推送、创建远端标签或公开发布。官网源码、构建脚本、本机网站输出和历史项目版本文件的摘要保持一致。
- **包与版本**　新版下载包 4,342,172 字节，107 个文件。解压可直接阅读，也可在新目录从源码启动。校验了 55 处文档本地链接、9 个随包命令的配置和 MCP 版本。旧版保留已分发的 2,213,313 字节原包。两个版本的页面都能由各自的 `source.bundle` 重建，逐字节一致。
- **体验**　对比下方验收过的开发页面，发行页只改了版本、来源提交、工作树状态和构建模式。从正式包解压后用本机 Chrome 原速体验英文 1280 × 820、中文 682 × 830。两版均完成猜数字、叠波和推灯，按顺序播放 38 句字幕并进入教室。各记录 12,675 帧，未发现字幕错位、溢出或遮挡。另从解压目录启动独立预览，CLI 七次切换中英文，暂停时的场次和进度不变。
- **回退**　实际切到 `0.2.0-alpha.1`，再切回 `0.2.0-alpha.2`。Chrome 从同一入口分别读到台阶开场和 1859 年的开场。篡改文件后拒绝启用、阻止同号覆盖、父目录 Git 身份隔离等检查均通过。教室、翻译和历史仓库配置校验通过，项目测试 213 项通过。原始运行记录位于本机 `.local/classroom-release-qa/`。

## 教室内容验收 · 2026-12-28 恢复开场故事与节奏

[中文预览](http://127.0.0.1:4173/presentation.html?lang=zh-CN) · [English](http://127.0.0.1:4173/presentation.html?lang=en) · [原版脚本](https://github.com/imjszhang/riemann-hypothesis.science/blob/c0e337738eeab7e94677937eb29902618638b86a/presentation/unified/world-story.js#L23-L32)

Both languages follow the timing in `c0e3377`. The story opens in Germany in 1859 and returns to the manuscript before the reader enters the classroom. The opening lasts 203 seconds plus the time spent on three interactions.

- **故事**　[中文](presentation/i18n/zh-CN/story.json)恢复八个幕名、序幕、窗前结语和原版的 38 句结构。22 句与底稿逐字相同，其余 16 句修正数学范围、史实归属和互动提示。[英文](presentation/i18n/en/story.json)逐镜对应。第四幕 17.8 至 27.4 秒、第七幕 26.2 至 35.6 秒留白。第七幕 35.6 秒回到“很有可能”。
- **数学**　明确素数的定义、素数幂处的台阶、有限波的近似和手稿的估算值。把计算机检查的有限范围、7/8 的严格边界、11 月核验的对象与 12 月的独立预印本留在对应的讲解中。保留两种错误选择的反馈。
- **画面**　[播放器](presentation/unified/world-story.js)在首帧显示开场，跳到推灯结果时显示偏移的灯。插画版使用[同一组零点和波形计算](presentation/unified/critical-line.js)。调整小屏的前三盏灯、[手稿特写](presentation/unified/world-cast.js)和横屏控件。在第七幕切换语言时，[教室](presentation/unified/scene.js)等待着色器编译完成再释放旧黑板材质。

### 本机核对

Playwright 驱动 Chrome 按原速从序幕播至片尾。中文 682 × 830 和英文 1280 × 820 分别选 13、叠到 100 道波、推灯再松开，点击结尾按钮后进入教室。另在 320 × 568 中文减少动态效果、667 × 320 英文禁用 WebGL 下等候三次自动演示。前者进入教室，后者打开平面研究室。四次各显示 38 句主字幕，顺序一致。按场景时钟和推灯触发点核对，字幕变化与预期时间最大差约 17 毫秒。逐句截图与事件记录在本机 `.local/story-restore/review.md`。

9 种尺寸、两种语言共检查 720 个字幕及留白时间点。通过独立本机 Agent 连接切换语言 7 次，幕次、时间和暂停状态保留。额外的快速切换曾触发 Three.js 读取已释放材质的错误。用延迟就绪信号的单独压力测试重现，修复后连续切换三次，六块旧黑板均在编译结束后释放，能从窗前进入教室。

项目和双语校验通过，每版 1,965 个消息键，212 项测试通过。4173 预览 HTML 共 5,207,346 字节，SHA-256 为 `690215e84b4b85bc18723150c1469bb7cb96f438190a68e560cfee4c10af37e8`。4174 本机预览的教室源码包在仓库外可独立构建，输出差异仅为 Git 身份字段。窗口由浏览器模拟。未在真机测试或本机重跑 Lean。本次开场修复未提交或发布。

## 前一版 · 2026-12-28 中英文教室 P4

[English](README.md) · [简体中文](README.zh-CN.md) · [Agent](mcp/README.md) · [翻译维护](presentation/README.md)

**English summary** — The Chinese story starts with the uneven steps on the page. It explains why 4 and 8 get steps, how the lamps mark zeros and what moving a lamp changes in the model. The three films now use spoken Chinese throughout. All 20 Chinese voice clips finished within their scenes. English remains the default.

### 从一页手稿到三部短片

- **开场**　[序幕和七幕](presentation/i18n/zh-CN/story.json)从“纸上的台阶怎么忽宽忽窄”讲起。先数素数，再用 4、8 和 12 解释哪些数让加权台阶升高。讲到灯时引入 ζ（泽塔）函数和零点。推灯后说明只有模型发生了变化。
- **五站与教室**　[入门导读](presentation/guides/beginner-start.md)带读者比较前三盏灯的高度差。[临界线导读](presentation/guides/seven-eighths-guide.md)用实部为 3/4 的假想零点解释 7/8 结论的范围。黑板、研究册和看板分开说明论文主张、外部核验和本机做过的事。修正深色面板上按钮文字与底色太接近的问题，书页和看板中的常用数学关系式尽量保持在同一行。
- **放映厅**　重写三部片的 [20 组中文标题和旁白](presentation/i18n/narration.json)。图上保留缩写和数据，中文语音读“麻省理工学院”，用图表对照几份证明的代码行数。另将原文中不含汉字的 11 个图表标签纳入双语校对，其中 5 个增加了中文说明，其余保留项目名、程序名和序号。中文音轨的字幕优先在标点处换行，独立切换音轨和竖屏导出都按字幕语言排版。

### 本机复核

- **故事与阅读**　用 Playwright 驱动 Chrome，在 1280 × 820 自动播放，在 390 × 844 点击选项和拖动滑块。两条路径都按原时长走完中文故事，进教室取书、翻页和看片。另走完五站，检查 12、13、15 三种选择、六块黑板、22 条资料详情、Agent 换语言和无 WebGL 回退。快速跳转检查一度在画面更新前读取字幕。改为逐个视口载入并等到显示更新，六种尺寸下两版各 39 句字幕均与讲稿匹配。中文桌面连续播放也核对了全部 39 句。320 × 568、390 × 844、667 × 320、1280 × 820 下逐页切换 23 册共 76 页，未检出横向溢出或错页。
- **实播与导出**　隔离的本机预览服务使用 macOS 系统语音。浏览器实播 40 段中英文语音，逐镜核对音轨、文本和播放时长。试听三部中文横屏有声版，共 190 秒。Tingting 读完每句后还有 1.33 至 2.73 秒。核对两版横屏有声、竖屏静音共 12 组 MP4 和 SRT，英文字幕与 P3 一致。四种尺寸下分别试过只切换音轨，保留镜头和进度。
- **已有预览**　保留 4173 上原有的进程和读者会话。在隔离的播放器里单独接入该进程的本机语音服务，三部片的 20 段中文都播到句尾，未检出错轨。该服务每句比本轮新启动的服务短约 0.19 至 0.34 秒。上述 1.33 至 2.73 秒的余量按本轮导出版计算。
- **构建**　Node.js 24.24.0，基于 `c0e3377` 的未提交工作树。项目、双语和研究资料校验通过，208 项测试全部通过。两版各 1,968 个消息键。默认英文，`lang=zh-CN` 打开中文。`.local/build/presentation.html` 为 5,205,394 字节，SHA-256 为 `8b4e4bff0af3758c16043fd46a4c3d1a98cab00789b5b0110cbc312d83a3a122`。4173 的中英文入口返回同一份文件。

以上为 Agent 按中文初读者视角进行的本机检查，手机尺寸由浏览器模拟。未进行五人读者测试、手机真机测试或本机 Lean 复核。[研究快照](presentation/research/archives.json)与 P4 开始时逐字节一致，原始来源与历史验收记录保持原样。本轮未发布教室。

### 2026-12-28 · 回访时重看故事

在 682 × 830 的中文预览中复现了入口消失的问题。看过序章或跳过故事后，再次打开普通地址会来到五站全景，分屏样式又隐藏了「看故事」。现在全景和教室的顶栏都保留「看故事 / Story」，移除了「资料 / Library」按钮。书架、目录和观看记录保留。横竖屏切换时，重播会等新场景就绪再开始。

本机 Chrome 在 320 至 1440 像素之间检查了 45 种宽度下的中英文全景和教室顶栏。在 8 种尺寸下分别点击中英文重播，核对了序章第一句。另验证了首次自动播放、跳过后回访、从教室重播和目录直达。项目及双语校验通过，两版各 1,966 个消息键，209 项测试通过。更新后的本机预览为 5,203,712 字节，SHA-256 为 `792cc97072c382296adcdd6abae8bfd89a45dfc05cb23a92086129cca0cd18d8`。4173 上普通地址和中英文开场地址均返回这份文件。未更新线上发布包。

### 2026-12-28 · 每次打开都从序章开始

本次调整取代上一节的回访规则。打开或刷新默认入口（含只指定语言的地址）都会从序章开始。「跳过」只对当次有效，旧观看标记不再读写。自动换幕保留开场地址，主动选择的分幕、地点和阅读链接仍可直达。官网本地版的部署提示词和 Agent 指南改为打开预览原地址，先核对连接和故事状态，由读者决定是否跳过。

本机 Chrome 验证了带旧标记的中英文回访、跳过后刷新、自动进入第一幕后刷新、无 WebGL 时的插画版、Agent 在暂停时切换语言、指定分幕、进入教室、翻书和定位短片。项目及双语校验通过，210 项测试通过。4173 预览 HTML 的 SHA-256 为 `72dc85b203425a31c90312bd7bffee5bcb9e4e716f19614c8e71072da00702aa`。本机官网预览在 375 和 1280 像素宽度核对了双语提示词。源码包 SHA-256 为 `3ef2943fbffa357933a435d9131c260b99005ba663e720f90ff4cb0bf02e53cd`，解压重建后的 HTML 与 4173 返回的文件逐字节一致。未发布官网或重新执行外部 Agent 安装流程。

## 前一版 · 2026-12-28 中英文教室 P3

[English](README.md) · [简体中文](README.zh-CN.md) · [Agent](mcp/README.md) · [翻译维护](presentation/README.md)

**English summary** — The story now takes you from gaps between primes to a question about zeros. Try comparing the first three lamps. The first film asks what would happen if a zero had real part 3/4. It would satisfy the 7/8 bound and contradict the Riemann hypothesis. We walked through the English edition in Chrome and listened to all three films. The [reader study](presentation/viewer-test.en.md) is still pending.

### 从第一次阅读到片尾

- **开场**　选 12、13 或 15 都有对应的解释。先看素数计数和素数幂带来的不同台阶，再用灯解释零点、横坐标和临界线。挪灯后说明变化只发生在模型里。修复片尾引文与入口重叠、收起第七幕注解后重播开头的问题。
- **进教室**　[入门导读](presentation/i18n/en/guides/beginner-start.md)带读者比较前三盏灯。灯旁的间距先用原始高度相减，再四舍五入。修正窄屏阅读时资料表越界和目录跳转后关闭按钮移出视口的问题。
- **看短片**　三部片的 [20 个镜头](presentation/i18n/narration.json)逐一调整双语标题与旁白。第一部用实部为 3/4 的假设零点说明 `Re(s) > 7/8` 的排除范围，另两部区分 Alpöge 证明的核验与 Family 384 作者的主张。导出画面保留图表的全部数据点。原始研究快照与本轮开始时逐字节一致，既有验收记录和个人影片未改动。

### 本机复核

- **体验与排版**　本机 Chrome 在 1280 × 820 和 390 × 844 下按原时长走完英文序幕和七幕，进教室、取书、翻页、看片。另查五站、六块黑板、22 条资料详情和 Agent 切换语言后的位置。320 × 568、390 × 844、667 × 320、1280 × 820 下，23 册 76 页逐页切换中英文，未检出正文横向溢出或错页。手机尺寸使用浏览器模拟。
- **声音与字幕**　独立预览服务使用 macOS 系统语音，浏览器实播中英文各 20 段，核对声音时长与字幕对应。导出双语横屏有声、竖屏静音共 12 组 MP4 和 SRT，检查样帧与字幕。听完三部英文有声版，共 190 秒。各镜头说完后留有 1.56 至 4.72 秒，最终导出的解码音轨与试听版一致。
- **构建**　Node.js 24.24.0，基于 `c0e3377` 的未提交工作树。项目校验、两种语言的翻译检查、研究资料校验与 207 项测试通过，无跳过。两版各 1,968 个消息键。`.local/build/presentation.html` 为 5,191,201 字节，SHA-256 为 `17955f2be17f3f04681eb016c8df64c2e6357ebc2257791c7159fe18a284a173`。4173 两个语言入口返回相同构建。另在不带 Git、node_modules、原生包和历史数据的临时副本验证独立构建和预览。

本轮为 Agent 按英语初读者视角做的编辑与使用检查。尚未执行五人读者测试、真机测试或本机 Lean 复核。未重新判定研究成果，也未发布网站。

## 前一版 · 2026-12-28 中英文教室 P2

[English](README.md) · [简体中文](README.zh-CN.md) · [Agent](mcp/README.md) · [翻译维护](presentation/README.md)

**English summary** — The story, books, research map, experiments and three films now use revised English. The first visit still opens in English. Ask a connected Agent to “switch to Chinese and keep my place.” The browser and the film exporter share the same bilingual scripts. We checked both editions locally in Chrome. Independent reader testing and local proof verification remain outside this review.

### 文案、数学与来源

- 中英文各有 13 组、1,960 个消息键。相对 P1，英文修改 610 个现有消息，新增 21 个。19 个消息按数值选择单复数。134 条英文资料对照中修改 193 个已有字段，补上 18 个此前只因全角标点而漏检的字段。另对 36 条中文记录的 114 个字段做了[展示层校订](presentation/i18n/zh-CN/content.json)。核对了三篇英文导读。原始 [archives.json](presentation/research/archives.json) 与本轮开始时逐字节一致。原始文献、个人卡片和个人影片保留原文。
- 区分临界带 `0 < Re(s) < 1`、临界线 `Re(s) = 1/2` 与非平凡零点，并标明 `s = 1` 处的单极点。术语参照 [NIST DLMF §25.10](https://dlmf.nist.gov/25.10) 和 [§25.2](https://dlmf.nist.gov/25.2)。Family 003 的 `Re(s) > 7/8` 严格排除边界，分数无法表示证明进度。区分 Alpöge 的证明、对这份证明的外部核验与 Family 384 作者另行提出的主张，证据范围沿用[项目登记](research/CLAIMS.en.md)。
- 说明 ψ(x) 在素数幂处上升，显式公式在跳点给出左右极限的平均值，参见 [MIT 讲义](https://math.mit.edu/~drew/RHextended.pdf#page=4)。零点与共轭零点配成一道波。间距图把 GUE 对照曲线标作维格纳近似，参见 [Hughes 讲义](https://personal.maths.manchester.ac.uk/jm/wiki/uploads/LMS/Hughes-lectures.pdf#page=27)。按[作者说明](https://www.johnderbyshire.com/Books/Prime/Blog/page.html)和 [MAA 书评](https://old.maa.org/press/maa-reviews/prime-obsession-bernhard-riemann-and-the-greatest-unsolved-problem-in-mathematics)更正《素数之恋》的导读，奇数章讲数学，偶数章讲历史。
- 纸书、研究看板和故事注解避免在短公式中间断行，命令、检索原文及导出数据保留原始字符。语音、字幕和导出统一读[校订台词](presentation/i18n/narration.json)，与原始分镜的两条旁白分开维护。网页构建检查原文指纹、单复数占位符、漏译和镜头对应关系。

### 本机检查

- **主线和排版**　在本机 Chrome 按原时长走完英文桌面、中文手机的序幕和七幕，进入教室、取书、翻页、播放短片并切换语言。另在六种视口检查故事，走查五站、六块黑板、书架、22 条资料详情、实验工具和 2D 回退。320 × 568、390 × 844、667 × 320、1280 × 820 下，23 册 76 页逐页切换两种语言，未检出错页或正文横向溢出。
- **研究看板**　390 像素宽时原有 12 个英文节点名被截断。调整后上述四种视口中两版的 18 个名称都能完整显示。复查键盘选中节点、跳列、详情、对比行和时间线切换语言后的阅读位置。28 种视口检查 iPad 顶栏的两版按钮和边界。用独立端口核对 CLI、MCP 与浏览器的切换回执、暂停时间、书页和影片镜头。
- **影片**　三部片共 20 个镜头，两种语言的 40 段旁白经本机 macOS 语音在浏览器播放至结束。另用受控语音事件检查语言与字幕。两版各导出三份横屏有声片（1280 × 720，24 fps，Samantha 与 Tingting）和三份无旁白竖屏片（720 × 1280，10 fps），共 12 组 MP4 和 SRT。核对语种、字幕、时长、来源位置和画面样帧。
- **实验**　Python 3.13.14 实跑五个起始脚本的两种语言，核对帮助、错误和同参数数值结果。另查 `zero_spacing.py --first 1 --last 8 --max-s 0.9` 最后一组收纳超出图示范围的间距。浏览器复查负虚部、近零值、切换间距曲线，以及包含 `s = 1` 的 2,835 个网格值，仅极点处留空。
- **构建**　Node.js 24.24.0，基于 `c0e3377` 的未提交工作树。`npm run validate`、`npm run i18n:check`、`npm run i18n:check -- --lang zh-CN`、`npm run archive:validate` 和 `npm test` 均通过，205 项测试无跳过。`.local/build/presentation.html` 为 5,179,753 字节，SHA-256 为 `2890c3272c74e612ab7d76c74d3edfacba5518f54236b4dd0a3ae366ba7e256c`。4173 两个语言入口均和本地文件一致。另取不含 Git、node_modules、原生包和历史数据的临时副本，验证构建、书目、检索及默认、中文和英文预览。

本轮限本地编辑、数值和交互检查。未做[真人理解度测试](presentation/viewer-test.md)、实体手机与跨系统语音验收、独立数学复核、Lean 重放、原生包生命周期验收或对外发布。历史材料的日期、原版与验收结论沿用原记录。

## 前一版 · 2026-12-28 中英文教室 P1

[English](README.md) · [简体中文](README.zh-CN.md) · [Agent](mcp/README.md) · [翻译维护](presentation/README.md)

**English summary** — The portable classroom opens in English on first visit. Choose **中文** or ask a connected Agent to “switch to Chinese and keep my place.” Search in either language and use the same resource IDs. The [English research guide](research/README.en.md) links to translations of the original registers. Local checks covered both reading paths, all 23 books, three films, five Python experiments and Agent control. The original sources and prior acceptance records remain intact. This work has not been published.

左上角统一为 `Riemann-Hypothesis.science` 和 `黎曼猜想.science`。链接显式指定的 `lang` 优先于上次手选或 Agent 设置，首次打开默认英文。本机 Agent 可用 `classroom_set_language` 或 `npm run classroom -- language zh-CN` 切换全站，用 `language en` 切回，单独用 `language` 回读。只切短片可用 `cinema --lang en`。独立 HTML 不要求运行服务，联动 Agent 需启动本机预览。

### 本轮交付和检查

- **内容与维护**　中英文各 13 组、1,939 个消息键，共享 129 条内容对照、3 篇导读及 20 个双语镜头。检查键与占位符、英文残留、原文指纹和两条旁白的配对。11 组使用与维护文档互链，另有 3 份[研究登记表英文对照](research/README.en.md)，核对了 14 条主张、29 个来源、11 个史料编号及原链接和固定版本。原始登记表、外部文献及作者自写的看板和影片正文保留原文。
- **浏览器**　开发期间在本机 Chrome 离线按原时长走完英文桌面与中文手机的序幕和七幕，进入教室、从实体书架取书、翻页、从书中播放短片。成品再次走查两条路径。在 320 至 1512 像素的 24 种视口宽度核对两版左上角名称、后缀和按钮位置。1280、390、320 像素下走查 23 册 76 页和 22 条资料详情。另查五站、六块黑板、资料库、实验工具、iPad、个人片编辑、2D 与无 WebGL 回退。
- **Agent 和检索**　独立端口经 CLI、MCP 处理器和 SSE 控制页面，核对 `ok`、`result.language` 和 `lastState.language`，复查暂停的故事时间、双页书目标页、放映镜头和进度。中英文、混合关键词、重音与全半角检索均使用稳定 ID。离线查询可指定 `--lang en` 或 `--lang zh-CN`。
- **短片**　核对两版字幕、画面、参考位置和语音语种。三部内置片共 40 段中英文旁白经本机 macOS 语音服务在浏览器播放至音频结束。另用受控语音事件测试慢速播放与独立播放器切换。三部影片分别导出中英文横屏有声（1280 × 720、24 fps，Samantha / Tingting）与竖屏静音（720 × 1280、10 fps），共 12 份 MP4 和对应 SRT。检查 80 个镜头的时长、字幕和来源，抽帧查看排版。个人片缺少译轨时沿用原文与原语种。
- **脚本**　Python 3.13 本机环境实跑五个起始脚本的两种语言，对照相同参数下直接调用和经 Agent 入口返回的结果。更新程序仅用固定测试输入核对候选、去重及失败记录，没有联网刷新研究资料。
- **构建**　Node.js 24.24.0，基于 `c0e3377` 的未提交工作树。双语 HTML 为 5,134,209 字节，SHA-256 为 `7767879d431ec17d3ed4bd5f17ca0e140ec131a9c036fc3c0393d2df7e66b334`。本机 4173 端口的两种语言链接返回相同文件。无 Git、node_modules 和旧包目录的临时副本另行通过校验、构建、书目、查询及三种入口预览。`npm run validate`、`npm run i18n:check -- --lang zh-CN`、`npm run archive:validate` 和 `npm test` 均通过，201 项测试无跳过。

本轮限本地实现与工程检查。未做真人理解度测试、跨设备语音兼容性验收、Lean / Comparator 重放或原生包生命周期复验。旧包、工具与既有验收记录继续归档，未对外发布。

## 前一版 · 2026-12-28 中英文教室 P0

[独立网页](presentation/README.md)首次打开默认英文，右上角可切换中文。新链接可指定 `?story=0&lang=en` 或 `?story=0&lang=zh-CN`。本机预览支持 Agent 调用 `classroom_set_language` 和 `npm run classroom -- language zh-CN`，切回英文用 `language en`。切换保留开场时间与暂停状态、阅读目标页、当前影片和镜头进度。详见 [Agent 联动](mcp/README.md)。

- 这一版把两种语言装入同一 HTML。1,917 个界面和故事消息键、129 条内容对照、3 篇导读和 20 个内置镜头通过 `npm run i18n:check`。个人看板、个人影片的原始内容和外部文献按原文保留。个人片缺少另一语种旁白时沿用原文和对应语种。
- Node.js 24.24.0 在基于 `c0e3377` 的未提交工作树构建出 5,115,851 字节 HTML，SHA-256 为 `601c31d56977e7a832492984cc11de78705250a97ca90993cbee4ec093e2aef0`。`npm test` 通过 190 项，`npm run validate` 与 `npm run archive:validate` 通过。无 Git、node_modules 和旧包目录的临时副本也通过校验、构建、书目查询和本机预览。
- 本轮在离线 Chrome 中用英文桌面和中文手机视口按原时长走完 8 幕，进入教室，点击实体书、翻页、从书中放映短片。1280、390、320 像素宽度逐页检查 23 册共 76 页，切换后保留目标页与章节。3 部短片的 20 个镜头核对了两种语言的画面文字、字幕和浏览器语音请求。另以 macOS 本机语音播放 Family 003 第一镜，英文和中文语音解码时长为 7.47 秒和 6.89 秒，均有非零音频信号。
- 独立端口实测 CLI 经 MCP 处理器和 SSE 切换，收到成功回执并回读语言。检查了暂停的第 3 幕、双页书的右页和暂停的第 2 镜。交互检查不评价真人理解率、各设备音色或数学主张。未重跑形式化证明，未发布。

## 前一版 · 2026-12-28 独立教室

《临界线》以独立网页交付。运行 `npm run preview`，或用 `npm run presentation:build` 生成 `.local/build/presentation.html`。预览和构建只需 Node.js 22.13 或更高版本。详见[运行指南](presentation/README.md)。

- 网页从 `presentation/` 加载场景、数表、导读与研究档案。资料库含 22 份资料和 5 项互动，教室书架有 23 册，放映厅有 3 部内置短片。构建、阅读、CLI 与 MCP 均已移除旧包实验及原生影片入口。用户片库与预览服务仍可选用。
- 本机以 Node.js 24.24.0 构建，工作树基于 `fc9882b` 且有未提交修改。HTML 共 4,806,170 字节，SHA-256 为 `c6699fe21f9d8f723a413989e08a066a6aa5a91b0d37f2584fc43eaccb37d1e5`。临时目录不含 Git、已安装依赖、旧实验目录或产品元数据，独立完成校验、构建、书架查询与 HTTP 预览。缺少 Git 时构建记录如实保留空提交号。
- 本机 `npm test` 通过 184 项，包含临时副本中归档版本与教室版本独立变更的检查。断网 Chrome 实测故事、灯、教室、翻书、选择内置影片和 100 行零点表，旧实验链接无法调起旧内容。390 × 844 视口实测五项互动、切表与 Esc 关闭。页面检查不代替读者理解测试或数学复核。
- [历史归档](docs/archive/open-science/README.md)保留原件位置、手册、工具和验收身份。归档命令使用 `archive:` 前缀。本机 12 个原生包的 SHA-256 均符合原清单。对 `riemann-screen145.science` 追加静态预检，覆盖 1,184 条清单记录与 594 个载荷。没有重新执行产品导入、Fork、续做或导出，未发布新版。

## 历史阶段与身份（以下为各轮原始记录）

下文的“当前”“本轮”、命令和产品基准各自对应记录时的版本。原生包验收结论只适用于当时的输入与源码。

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

## 2026-12-20 点开后页面现代前端重构（本地工作树，待用户预览与提交）

基于 `f83d838`，保留 3D 教室首屏、5 站空间栏、冻结 `data/` 与全部科学声明边界，重做全部展开页（伴随侧栏、居中舞台、全屏灯箱与资料库）：

- **统一交互骨架**：新增浏览返回历史栈与面包屑（`#drawerBackBtn`、`← 返回 · <上一页>`）、全屏图片灯箱（`#imageLightbox`，支持 `←`/`→` 切图、`Esc` 优先关灯箱）、顶部浮动提示（`#uiToast`）、可复制 SHA-256 / 路径胶囊与暗松绿代码块（`.code-frame` 一键复制）。
- **按内容类型定制视图**：
  - **图集**：移除原生 `<select>` 与裸勾选框，改为横向筛选胶囊、主图点击全屏灯箱、底部缩略图胶片条（伴随模式）与双栏缩略图工作台（放大模式），修复缩略图自动滚动连带滚动移动端底栏的问题。
  - **文档与指南阅读器**：从资料库打开指南/知识库/文档/证明阅读器默认进入宽松居中舞台（~72ch 版心 + 放大模式左侧粘性目录 `.doc-toc`），Markdown 标题自动生成锚点并支持斜体与可复制代码块。
  - **五条 Lean 声明阅读器**：放大模式改用 `.is-edge-frame` 全高无双滚动条舞台，顶部保留简洁分段切换与单行历史快照提示；报告文档切换改为胶囊标签。
  - **旧包 100 零点实验 & 黑板章节**：改为 `前 100 零点 | 素数计数 π(x)` 分段切换 + `.stat-hero` 读数卡 + 统一样式滑块；黑板章节改用 `01`–`06` 编号胶囊步进器。
  - **交互数据表 & 证据文件**：`renderZeroTable` 升级为 `.dt-shell`（序号/高度筛选、精度胶囊、行数统计、`复制 CSV`、点击任意行联动左侧 3D 游标并弹顶部提示）；证据文件由下拉框改为带扩展名角标的文件胶囊列表。
  - **外链书目/论文 & 资料库**：外链改为现代引用卡（元数据胶囊、适合基础提示、主 CTA + 复制链接 + 域名徽标）；资料库新增 `#dirQuickTabs` 四组快捷标签与搜索清空按钮。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**45,725,353 字节**，SHA-256 `122f718eaef142c63178806d4fe2409f75b337b80246ac9b631815727ee88909`（绑定 `HEAD f83d838` + 未提交工作树，较上轮仅增约 46 KB）。
  - 实际检查：`npm test`（**103 pass, 0 fail**）、`npm run validate`（**passed**，`baseline: v1.4.5`）、Playwright 双套端到端回归（`verify-opened-pages.cjs` 与 `verify-3d-core.cjs`，共 24 张截图，0 `consoleErrors` / 0 `pageErrors` / 0 HTTP≥400 / 0 外部请求）；人工复核全部 12 张展开页截图并在修复 3 处细节（Toast 位置避让底栏、图集缩略图滚动防连带、`.notice` 断行）后重跑复查。证据归档于 `.local/acceptance/opened-pages-modern/`。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布为 `presentation.html` 新 Artifact、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-21 “极致平民化”活科学教室升级（本地工作树，待用户预览与提交）

在上一轮点开后页面现代重构基础上，进一步把 3D 教室升级为“可看、可听、可动手验证、零代码也能开干”的平民化科研工作室（不动冻结 `data/`、`catalog-resources.mjs` 与历史验收报告）：

- **活的 3D `ζ(s)` 曲面教学仪器**（`scene.js`）：在真实 `Exhibit_Surface` 网格子层叠放红色 `Re(s)=1/2` 临界中轴线、可开关金色半透明 `Re(s)>7/8` 声明无零区，以及落在真实前 5 个零点深谷里的发光探针；新增 `俯视临界带` / `平视深谷` / `旋转` / `7/8 金色区` 开关与 `#1`–`#5` 深谷高亮，Board 01 粉笔图改为素数台阶与 `1/2` 线波。
- **可听的素数声波 + 零点排斥沙盒**（`explorable.js`）：`renderPrimeWaveLab` 新增纯离线 Web Audio 合成器（`▶ 听素数节拍`，默认静音需点击触发，扫过素数发声，`σ > 0.505` 时引入失谐颤音）；新增 `computeNormalizedSpacings` 与 `renderZeroSpacingLab`，基于包内真实 100 个零点现场计算 99 个标准化间距，对比泊松随机（`e⁻ˢ`）与量子混沌 GUE 排斥曲线。
- **北墙 6 块板全面平民化 + 术语词卡 + 博物馆双语展签**（`app.js`、`page.html`）：Board 01 接入素数声波实验室（临界带 SVG 收进折叠），Board 02 接入 1859–2026 历史推进尺，Board 03 接入零点排斥直方图，Board 04 补充量级生活比喻，Board 05 接入 3 张真假直觉翻牌，Board 06 直达科研发射台；为全部 21 幅英文图补充博物馆中文展签（支持带前缀图 ID 如 `legacy-rh:fig-01`），为 5 条 Lean 声明阅读器上方补充可展开中文大白话速览（标注外部声明未复核），新增 9 个高频词轻点解释浮窗（`#glossaryPopover`）与首屏柔和可关闭入口条（`#welcomeRibbon`）。
- **平民科研发射台（Research Quest Studio）**（`app.js`）：升级「书架与续做」为 5 张按好奇心组织的任务卡（孪生素数、拉高地形图、500 零点间距检验、N40 接力实算、AI 深度陪读），支持背景与参数选择，实时生成双模式 **「发给 Open-Science AI（零代码推荐）」/「Notebook 终端命令」** 并一键复制。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**45,773,023 字节**（较上轮仅增 ~47 KB），SHA-256 `cf932705bad153049374792a76171a3f9c08eef1c9b98125ca5281507c5c3441`。
  - 实际检查：`npm test`（**104 pass, 0 fail**，新增 100 零点排斥数学断言、21 图中文展签与 3D 曲面控制覆盖校验）、`npm run validate`（**passed**，`baseline: v1.4.5`）、全部 3 套 Playwright 无头 Chrome 校验（`verify-democratized.cjs` 10 张 + `verify-opened-pages.cjs` 12 张 + `verify-3d-core.cjs` 12 张，共 **34 张截图**，0 `consoleErrors` / 0 `pageErrors` / 0 HTTP≥400 / 0 外部请求）；已人工复核全部 10 张新截图并在微调俯视/平视 3D 机位与指标字号后复拍确认。证据归档在 `.local/acceptance/democratized-studio/`。
- **未做（不升级为已通过）**：用户本人上手体验与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-21 纯小白去术语与叙事连贯重写（本地工作树，待用户预览与提交）

在“活科学教室”基础上，按**“只对黎曼猜想感兴趣的纯小白视角”**完成第一层全面去术语与叙事重写。不动冻结 `data/`、`presentation/adapters/catalog-resources.mjs`、`presentation/catalog.json` 或历史验收报告，所有精确工程身份、文件哈希、`N20→N40` 参数、`30/60 位求根`、`2026-11-23` 历史快照日期与命令均保留在第二层折叠（「查看原始数据与来源」/「查看图片来源与归因」）、CLI 标签与资料库原始档案分组中：

- **3D 教室标牌、悬停提示与黑板粉笔图**（`scene.js`）：展台铭牌与悬停统一为「前 100 个零点音阶尺」「零点地形图（3D 模型）」「高精度算零点实验」「65 秒科普短片放映幕」「书架与研究起点」「计算机怎么验证明」；Board 03（`story-legacy`）粉笔图改为零点排斥直方图，Board 04 改为 `30 位小数` / `60 位小数` 并优化底部留白，Board 05 调整 `不证明定理` 字号，Board 06 改为三步平民探索流程。
- **顶部导航、5 站底栏与引导条**（`page.html`）：北墙切换改为 `入门 6 课 | 经典推导（英文） | 7/8 前沿专题`；底部 5 站改为 `入门黑板 | 零点实验台 | 地形与证明 | 65秒短片 | 书架与研究`；加载遮罩与首屏引导条同步去术语。
- **互动实验室与翻牌**（`story.js`、`explorable.js`）：`buildPrecisionLadderWidget` 改为「前 20 个 / 前 40 个」「算到 X 位小数」「两次独立计算」「最大误差」；`renderPrimeWaveLab` 改写为直白提示与指标；`renderZeroFreeTimeline` 在入门 Board 02 精简模式下隐藏工程双研究线对比卡；改写真假翻牌 #1/#3 题面（保留 `mpmath.zetazero` 构造诚实性）；`renderZeroSpacingLab` 优化直方图横轴留白与图例。
- **第一层读物标签、面包屑与任务卡**（`app.js`）：新增第二层 `READER_LABELS` + `readerLabel(item)`（资料库原始档案分组仍显示原始标题），并修复 `captureCurrentSnapshot` 导致返回面包屑泄漏 `N40` 的问题；将图集 `归因/数据` 收进 `查看图片来源与归因` 折叠（保留完整归因）；改写 5 张任务卡正面标题与描述（移除文件名与 `N40/N60/N100`，`aiPrompt` / `cliCmd` 中保留精确路径与参数）；将音阶尺主读数改为 `第 #1 个零点高度 14.134725` / `1,000,000 以内有 78,498 个素数` 并避免副标题孤字换行。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**45,776,591 字节**（较上轮仅增 3,568 字节），SHA-256 `805e57c03182eb2373ff2ed6752c30094b312b2411cc24e736faebcb3782108e`。
  - 实际检查：`npm test`（**105 pass, 0 fail**，新增第一层去术语静态门禁测试）、`npm run validate`（**passed**，`baseline: v1.4.5`）、全部 3 套 Playwright 无头 Chrome 校验（`verify-democratized.cjs` 10 张 + `verify-opened-pages.cjs` 12 张 + `verify-3d-core.cjs` 12 张，共 **34 张截图**，0 `consoleErrors` / 0 `pageErrors` / 0 HTTP≥400 / 0 外部请求、0 第一层 DOM 术语命中；随后修复 3 处排版微瑕并复跑 `verify-democratized.cjs` 与 `verify-opened-pages.cjs` 复核截图）。证据归档在 `.local/acceptance/beginner-friendly-copy/`。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-21 3D 教室空间美学与触感交互升级（本地工作树，待用户预览与提交）

在纯小白去术语重写基础上，从空间建筑、博物馆展陈材质与现代 WebGL 触感出发升级 3D 教室本身（不动冻结 `data/`、`catalog-resources.mjs`、`catalog.json` 与历史验收报告）：

- **构图去冗与热点圆点**（`scene.js`、`page.html`、`app.js`）：全景悬浮大胶囊瘦身为 22px 呼吸微光正圆点（悬停/聚焦丝滑展开中文标签，`prefers-reduced-motion` 下关闭脉动），彻底释放中央 3D 曲面与讲台视线；桌面首屏改为微斜 3/4 建筑透视机位（同时收入北墙 6 板、前排高精度仪完整铭牌与东墙放映幕边缘），手机竖屏收紧垂直构图减少天花板留白。
- **展品重塑与程序化材质统一**（`scene.js`）：
  - **前排双轨高精度比较仪**：新增程序化胡桃木纹底座（`makeWoodTexture`）+ 侧/后黄铜收边、前金（30 位）/ 后翡翠（60 位）双排高低轨道、黄铜跨轨卡尺与红宝石游标，右侧配实时 3D `CanvasTexture` 读数仪表盘（`updateModernDial`，随零点选择同步更新误差柱）。
  - **中文高清证明终端 + 第 3 块黄铜台牌**：以 1024×640 深松绿动态中文终端贴图替换原显示器模糊英文静态贴图（5 条声明状态灯与“未复核”提示），并在右后桌前安装配套黄铜铭牌。
  - **东墙升级**：放映幕重绘为纯中文电影感海报（去掉 `CLASSROOM SCREEN` / `DURATION 65s` 等英文标），配胡桃木纹画框、青铜卷轴盒与双壁灯；书架升级为橡木/胡桃木纹材质，加入顶部壁灯、硬壳书双金带、黄铜 L 型书立与自然斜靠书本，悬停单本书会沿 `z` 轴轻轻抽出。
  - **黑板擦痕质感与曲面坐标尺**：`boardMaterial` 叠加克制粉笔擦痕与底部粉尘渐变（`applyChalkDust`）；3D 零点地形图右侧加宽刻画 `0 / 1/2 / 7/8 / 1` 金属坐标尺，俯视一眼读懂方位。
- **触感反馈与 360° 轨道把玩**（`scene.js`）：选中零点时游标平滑滑动、对应立片抬高并联动仪表盘；3D 曲面旋转平滑插值；黑板悬停柔和金框高亮；聚焦 3D 曲面/实验仪后拖拽自动切换为**围绕展品中心的 360° 阻尼轨道旋转**，全景空闲态保留克制的鼠标视差。
- **午后暖阳 / 深夜自习双氛围与聚焦聚光**（`stage-fx.js`、`scene.js`、`page.html`、`app.js`）：在严格保持 `stage-fx.js` ≤ 35 KB 预算内新增 `setMood`（夜间压低阳光/尘埃/体积光并略提 Bloom），顶部新增 `#moodToggle`（`☀ 暖阳 / ☾ 深夜`）与 `body.room-night` 深色金边玻璃 HUD 适配；深夜模式切换为星夜窗景、点亮 9 盏天花灯与东墙壁灯，并增强 3D 曲面 `1/2` 红线、5 颗零点探针、`7/8` 金色区、卡尺红宝石与证明终端自发光；聚焦展品时柔和开启顶部暖色聚光灯。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**45,811,920 字节**，SHA-256 `422ecde3ed8846c4fcfd7a819c0d0664bd117035cb0a7ffe4dbea95491ecfaa9`。
  - 实际检查：`npm test`（**106 pass, 0 fail**，含 `stage-fx.js` 35 KB 预算与中文放映幕/终端/双氛围/轨道控制校验）、`npm run validate`（**passed**，`baseline: v1.4.5`）；4 套 Playwright 无头 Chrome 全量通过（新增 `verify-3d-aesthetics.cjs` 9 张 + `verify-democratized.cjs` 10 张 + `verify-opened-pages.cjs` 12 张 + `verify-3d-core.cjs` 12 张，共 **43 张截图**，0 `consoleErrors` / 0 `pageErrors` / 0 HTTP≥400 / 0 外部请求）；人工复核全部 9 张新渲染，并在修复 4 处细节（全景机位框入前排铭牌、黄铜前边避让、正圆热点点、坐标尺加宽）后重新构建并复拍确认。证据归档在 `.local/acceptance/3d-aesthetics/`。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-21 点开浮窗“互动科普书”重构（本地工作树，待用户预览与提交）

针对纯小白点开黑板/展品浮窗后“跳过概念直接操作仪表盘、信息堆砌”的问题，将全部 8 个核心浮窗重构为 **“2 句生活化开场 → 看图指引 + 首屏唯一主动作 → 一句收获 → 折叠进阶与词典”** 的渐进披露节奏（不碰 `data/`、`catalog-resources.mjs`、`catalog.json`、3D 场景与历史报告，科学边界与全部进阶功能 100% 保留）：

- **黑板 01 ·「素数藏着什么秘密？」**（`explorable.js`、`app.js`）：开场 0 希腊字母讲清“素数怪阶梯 = 零点波浪合奏”；默认从 `0 个波浪` 起步，首屏仅保留 **看图色点指引（深绿折线 / 青色曲线）+ 1 个主滑块「加入多少个零点波浪」+ 3 个故事按钮（0 / 15 / 100 个）+ 实时变化提示 + `▶ 听素数节拍`**；将 `σ` 反例滑块、临界带示意、范围切换与 3 个指标框完整收进默认折叠的 **`▸ 想再深挖一步？试试“如果有一个零点跑偏会怎样”`**；词卡与临界带示意图收进「名词小词典 & 临界带示意图」折叠。
- **黑板 02 ·「1/2 线与 7/8」**（`explorable.js`、`app.js`）：改为“0 到 1 排雷地图”开场，重写 `MILESTONES` 4 个历史节点为大白话描述（去掉公式堆砌，保留“≠ 87.5%”与外部声明未复核）。
- **黑板 03 ·「零点互相排斥」**（`explorable.js`、`app.js`）：改为“雨点乱落 vs 陌生人/原子核能级互相躲开”直白开场与图例。
- **前/后排实验台**（`story.js`、`app.js`）：前排高精度比较仪用“除法验算”讲懂误差柱与绿色对齐数字；后排音阶尺用“琴弦音高”解释 14.13，并把素数 tab 副标题改为“平均每 X 个数出现 1 个素数”。
- **3D 地形图与 21 幅插图 / 证明终端 / 书架任务台**（`app.js`、`page.html`）：地形图用“海拔深坑”开场并把 6 个英文筛选胶囊全部中文化（`CHAPTER_ZH_LABELS`）；证明终端用“代码编译器查错”类比，并在伴随栏直接展示前 2 条人话声明预览 + 折叠其余 3 条；书架任务台按 **`① 零代码好玩实验 (3) | ② 接力算更多 (1) | ③ 让 AI 当私教 (1) | 全部 (5)`** 分档收束。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**45,819,865 字节**，SHA-256 `16bd5e168676deb5b17bb873f9bec24bbf2744965fc9065dd97c795eef497d4b`。
  - 实际检查：`npm test`（**107 pass, 0 fail**，新增 Board 01 渐进披露、颜色指引、`initialK: 0`、中文图集筛选与分档任务台单测）、`npm run validate`（**passed**，`baseline: v1.4.5`）、4 套 Playwright 无头 Chrome 全绿（`verify-democratized.cjs` 10 张含 Board 01 首屏单滑块 & 无裸露 `σ`/`RMSE` 检查 + `verify-opened-pages.cjs` 12 张 + `verify-3d-aesthetics.cjs` 9 张 + `verify-3d-core.cjs` 12 张，0 `consoleErrors` / 0 `pageErrors` / 0 HTTP≥400 / 0 外部请求）；逐张视觉复核全部 9 张更新后的浮窗桌面/手机截图。证据归档在 `.local/acceptance/beginner-book-panels/`。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-21 零迷茫首屏欢迎卡 + 5 站 3D 实景导游（本地工作树，待用户预览与提交）

针对纯数学小白“打开教室依然迷茫、面对 20+ 控件不知从何下手”的问题，在不改动冻结 `data/`、`catalog-resources.mjs`、`catalog.json`、3D 场景几何与历史报告的前提下，为首屏加入渐进解锁安静态与 5 站 3D 实景导游：

- **极简安静态首屏**（`page.html`、`app.js`）：首次进入默认处于 `body.first-visit-calm`，收起顶部切换条、5 站底栏、空间热点圆点与东墙提示，只留暖阳 3D 教室与居中轻量欢迎卡（品牌 `黎曼猜想 · 3D 教室`、`Clay 千禧年大奖难题 · 跨越 167 年的数学谜题`、一句悬念），提供唯一主动作 **`▶ 3 分钟带我逛懂（5 站 3D 漫游）`** 与两个次要入口 **`▶ 先看 65 秒动画`** / **`我自己随便逛`**。
- **5 站 3D 实景导游**（`app.js`、`page.html`）：底部常驻轻盈进度条 `#guidedBar`（`pointer-events: auto`，支持上一步 / 下一步 / 自由逛）串联 5 个运镜站点：
  1. **为什么重要**（东墙放映幕）：用 65 秒短片入口和素数悬念建立直觉。
  2. **素数波浪**（北墙 Board 01）：保留首屏单滑块声波实验，并新增「音高 vs 音量」桥接卡（纵向高度 `14.13…` = 音高快慢，横向位置 `0–1` = 音量大小），同步也挂入普通 Board 01。
  3. **地形与 `1/2` 红线**（中央 3D 地形）：聚焦 `#1` 零点深谷并开启 360° 轨道视角，把“猜想”落到肉眼可见的中轴线。
  4. **走到哪了**（前排双轨比较仪）：展示 60 位小数误差检验与 `7/8` 排雷地图（保留 `≠ 87.5%` 与外部声明未复核），进阶翻牌默认折叠。
  5. **还有哪些未知**（东墙书架）：用零点排斥直方图解释“原子核能级式躲避”，底部提供 3 个毕业分流按钮（打开任务台 / 重看导游 / 自由探索）。
- **自由探索解锁与回归保护**（`app.js`）：修复启动时 `switchBoardDeck` 提前解除 `first-visit-calm` 的问题；一旦进入导游、点开任意展品或选择自由逛即永久解锁完整 UI，右上角保留 `#exploreModeBtn`（`▶ 3 分钟导游`）方便随时重走。`window.PresentationApp` 新增 `startGuidedWalkthrough` / `unlockExploreMode`，状态导出新增 `guidedActive` / `guidedStop` / `exploreUnlocked`。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**45,837,966 字节**，SHA-256 `037e2dfe5b6064ede8c890ca2afadef844a536e81ed06deff15dfede8c4d3f82`。
  - 实际检查：`node --check presentation/unified/app.js` 通过；`npm test`（**108 pass, 0 fail**，新增首屏安静态与 5 站导游声明边界单测）；`npm run validate`（**passed**，`baseline: v1.4.5`）；全部 5 套 Playwright 无头 Chrome 校验全绿（新增 `verify-guided-walkthrough.cjs` 8 张 + `verify-democratized.cjs` 10 张 + `verify-opened-pages.cjs` 12 张 + `verify-3d-aesthetics.cjs` 9 张 + `verify-3d-core.cjs` 12 张，共 **51 张截图**，0 `consoleErrors` / 0 `pageErrors` / 0 HTTP≥400 / 0 外部请求）；修复 3 个旧 Playwright 脚本中次级视口未先点击 `#welcomeDismissBtn` 的断言后全部复跑通过，人工视觉复核全部 8 张导游与安静态截图。证据归档在 `.local/acceptance/guided-walkthrough/`。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-21 6 项内容缺口与因果桥接重构（本地工作树，待用户预览与提交）

针对用户实测反馈“界面已简洁但仍有点看不懂”排查出的 6 个知识断层，补齐从素数到 3D 山脉、再到 `1/2` 红线意义与现状边界的完整因果链（不动冻结 `data/`、`catalog-resources.mjs`、`catalog.json`、`scene.js`、`stage-fx.js`、`story.js` 与历史验收报告）：

- **第 1 站 · 起点（全景不打断）**（`app.js`、`page.html`）：改停在暖阳全景教室，补入 `.myth-note` 澄清“就算猜想被证明，银行密码也不会立刻被破解”；主按钮直接推进到第 2 站，不再因跳转 65 秒短片而中途退出导游。欢迎卡文案更新为 `不需要高数基础：3 分钟带你亲眼看懂，为什么“素数的秘密”藏在一条红色 1/2 线上。`（添加 `text-wrap: balance;`）。
- **第 2 站 · 造桥（3 步图解卡片）**（`app.js`、`page.html`）：新增 `appendZetaBridgeWidget`（`.zeta-bridge-card`）串联 **① 素数打包**（欧拉将所有自然数倒数之和等价为只用素数连乘的 `ζ` 机器，`6 = 2×3`、`12 = 2×2×3`）→ **② 变二维图**（一维数轴扩展为二维棋盘、算出大小当海拔）→ **③ 深坑 = 零点**（海拔归 0 处落在红色 `1/2` 线，直连左侧 3D 山脉与 `#1` 发光探针）。自由浏览的 Board 01 上方也同步提供同款折叠图解入口。
- **第 3 站 · 核心秘密（一键反例体验）**（`explorable.js`、`app.js`）：为 `renderPrimeWaveLab` 新增 `quickDetune` 开关与醒目按钮 **`⚠️ 推偏 1 个零点看看`**（切换 `σ = 0.78` 与 `↺ 放回 1/2 红线`，若 `K < 25` 自动升至 `30`），并在 `compact` 模式下确保可见提示、音频状态与图例均不裸露希腊字母 `σ`；把最能解释“为什么非要在 `1/2` 线上”的失控波动与走音体验拉进主线。
- **第 4 站 · 现状与边界（双角色分层卡）**（`app.js`、`page.html`）：先补一句“关于 `1/2` 左右对称，清光右边等于清光左边”；再用两张 `.status-layer-card` 明确区分 **「外部前沿推进声明 · 本地未复核」**（OpenAI 2026 排除严格大于 `7/8` 空白区，不含 `7/8` 线本身、≠ 87.5%，并独立提及 Alpöge / Lean 社区档案互不混用）与 **「本教室亲手复现的小实验」**（澄清并非人类算零点极限，并用 `√2` 代回验算类比 30/60 位误差从约 `10⁻²⁹` 降到约 `10⁻⁵⁹`）。
- **第 5 站 · 全景收尾（4 步回放链 + 彩蛋折叠）**（`app.js`、`explorable.js`）：用 `.summary-chain` 四步回放卡片串联整条主线；把原子核能级排斥直方图收进默认折叠彩蛋（并将横轴标签改为 `相邻零点距离倍数（1.0 = 平均间距；靠近 0 几乎为空说明彼此躲开）`），毕业按钮改提供“挑 AI 小实验 / 自由逛 3D 教室 / 看 65 秒浓缩复盘短片”，并在第 5 站隐藏底栏重复的「自由逛」按钮。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**45,853,713 字节**，SHA-256 `ff2f2b1c7870d0bf1ff29827e2d5f236430b2e45b303b6443be6b9f47effee2e`（首次构建 `45,853,507` 字节通过全部 5 套 Playwright，视觉复核发现 `.zb-tab` 悬停对比度与欢迎卡断行 2 处微瑕后修复并重建复跑 `verify-guided-walkthrough.cjs` 确认）。
  - 实际检查：`node --check` 通过；`npm test`（**108 pass, 0 fail**，扩展测试覆盖 `appendZetaBridgeWidget`、`欧拉`、`二维棋盘`、`quickDetune`、`summary-chain` 与声明边界）；`npm run validate`（**passed**，`baseline: v1.4.5`）；5 套 Playwright 共 **51 张截图**零报错（`0 consoleErrors / 0 pageErrors / 0 badHttp / 0 externalRequests`）；人工逐张视觉复核 `.local/acceptance/content-bridge-upgrade/` 全部 8 张截图及 2 张修复后复拍图。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-21 3D 黎曼科学馆第 1 轮：新增互动 3D 装置与全屏底部游园 HUD（本地工作树，待用户预览与提交）

基于 `ca87ec9`，按“让刷热搜进来的纯小白直接用 3D 动手玩懂、不再靠右栏读说明”的方向，改造教室空置中前与右前区域、升级中央 3D 山脉沙盘，并把 5 站导游重构为全屏 3D + 底部极简毛玻璃互动任务卡（不碰冻结 `data/`、`catalog-resources.mjs`、`catalog.json`、`stage-fx.js`、`story.js`、`explorable.js` 与历史验收报告）：

- **新增 3D 装置 ① · 前排中轴「素数筛子与乌兰星盘」**（`scene.js`、`app.js`）：于中轴通道（`X=0, Z=5.15`，台面 `Y=0.70` 不遮挡中央山脉）搭建胡桃木黄铜博物馆展台与 100 根发光柱；支持一键筛除 `2 / 3 / 5 / 7` 倍数（留 25 根金色素数柱）、立成 **3D 素数阶梯** 或重排为 **1963 乌兰素数螺旋**。
- **新增 3D 装置 ② · 前排右桌「零点音乐竖琴与水晶波浪台」**（`scene.js`、`app.js`）：与前左高精度实验仪形成对称布局（`X=+3.28, Z=4.55`），包含 8 根对应真实前 8 个零点的发光黄铜琴弦、48 根实时运算的水晶波柱与 17 颗金色素数珠；支持切换 `0 / 3 / 8 / 100` 零点共振与 **拨偏第 1 根弦**（红光颤动 + 橙红波柱剧烈失控），并配离线 Web Audio 和弦 / 走音音效。
- **升级中央 3D 黎曼山脉沙盘**（`scene.js`）：新增可移动的 **3D 发光零点探珠**（`setSurfaceProbe`，滑过 `0.875` 时触发 `7/8` 金色玻璃墙闪烁与物理弹回）、`1859 / 1896 / 1958 / 2026` **3D 历史安全墙切换**（`setSurfaceHistoryYear`，含 `1958` 随高度变窄的蓝色楔形带），以及 `playSurfaceBeaconPulse` 依次点亮 5 颗 `1/2` 红线深谷探针；深夜模式同步增强新装置发光质感。
- **全屏 3D 底部游园 HUD + 热点入口与辟谣秒答**（`page.html`、`app.js`）：欢迎卡直击 2026 热点好奇心；新增 `#guidedStageCard`（导游期间关闭右侧 458px 大抽屉，保持 >75% 视口为纯净 3D 互动场景），5 站依次为：筛素数 → 拨琴弦 → 撞 `7/8` 金墙 → 3D 历史推墙（清晰分隔 OpenAI `7/8` 外部未复核声明与独立 Alpöge/Lean 档案）→ 3 道热搜真假秒答与自由探索解锁；点击新 3D 展台亦可打开专属伴随控制卡。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**45,896,277 字节**，SHA-256 `2abe898c34a13b512cee74e5eb3ced70c598b464fba270054b7c04da0e3c2eae`（首版 `45,895,793` 字节通过全部 5 套 Playwright，视觉复核 11 张图后修复 4 处细节及移动端底栏换行规则，最终重建并复跑 `verify-3d-museum-round1.cjs` 逐图复核确认）。
  - 实际检查：`node --check` 通过；`npm test`（**108 pass, 0 fail**，扩展断言覆盖新 3D 装置符号、声明边界与零术语检查）；`npm run validate`（**passed**，`baseline: v1.4.5`）；全部 5 套 Playwright 共 **54 张截图**零报错（`verify-3d-museum-round1.cjs` 11 张 + `verify-democratized.cjs` 10 张 + `verify-opened-pages.cjs` 12 张 + `verify-3d-aesthetics.cjs` 9 张 + `verify-3d-core.cjs` 12 张，`0 consoleErrors / 0 pageErrors / 0 badHttp / 0 externalRequests`）。证据归档在 `.local/acceptance/3d-museum-round1/`。
- **未做（不升级为已通过）**：第 2 轮计划项（3D 零点社交距离双粒子玻璃盘 / 普林斯顿下午茶故事、RSA 乘积分解 10 秒直觉互动卡）；用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-21 3D 具象化大升级：印字数字墙与素数预测公路护栏（本地工作树，待用户预览与提交）

针对用户实测反馈“无字方块和无标波浪条仍太抽象”，改用纯小白 5 秒看懂的具象生活隐喻升级 3 大核心 3D 装置并重排 5 站导游（不动冻结 `data/`、`catalog-resources.mjs`、`catalog.json`、`stage-fx.js`、`story.js`、`explorable.js` 与历史报告）：

- **1–100 印字数字灯牌墙**（`scene.js`）：新增 `makeSieveNumberAtlas`（`1024×1024` 亮/金/灰打叉三套高清纹理），把 `1` 到 `100` 印在每根 3D 发光柱顶面并随动画同步升降移动；划掉 2/3/5/7 倍数时合数打红叉沉降，留下 25 根写着 `2, 3, 5, 7, 11…97` 的金柱。
- **全新 3D 装置 ③ · 二排右桌「素数预测公路与护栏」**（`scene.js`、`app.js`）：搭建于 `X=+3.28, Y=0.955, Z=6.50`，含沥青公路预测白线、5 块 `10 / 100 / 1千 / 1万 / 100万` 里程路牌、发光小车、实时中文龙门架牌及可滑动双侧透明护栏墙：
  - **黎曼 `1/2` 紧护栏**：100 万处误差量级 `±1,000`（真实预测 `78,628` vs 实际 `78,498`，只差 `130`）；
  - **OpenAI `7/8` 宽护栏**：护栏向外撑宽至 **`±177,828`（宽出 177 倍，外部声明未复核，≠ 87.5%）**；
  - **若有零点跑偏**：纯假设红色曲线直接撞破绿色紧护栏并亮起脉冲警戒环。
- **带素数数字标尺的波浪琴弦**（`scene.js`）：在 48 根水晶波柱前缘加装 `2, 5, 7, 11…59` 发光数字尺并抬高金色灯标，将小铭牌移至左前缘不挡波形，同时将琴弦机位前移至公路龙门架（`Z=6.17`）前方（`Z=5.96`），彻底消除遮挡。
- **5 站零公式游园重排**（`page.html`、`app.js`）：`1–100 数字墙` → `素数预测公路（核心）` → `带数字波浪琴弦` → `幕后 3D 山脉与 7/8 金墙` → `3 道热搜辟谣秒答`；修复 `7/8` 金色按钮选中对比度与手机竖屏 `focusPrimeHighway` 取景自适应。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**45,916,700 字节**，SHA-256 `5de8bae624005e72186e128e15d072731ad1ded390c12d9c41bdc292e8b60a8b`（首版 `45,916,106` 字节通过全部 5 套 Playwright，视觉复核发现琴弦机位被龙门架遮挡与按钮对比度等 3 处问题后修复重建，复跑 `verify-3d-concrete.cjs` 逐图复核确认）。
  - 实际检查：`node --check` 通过；`npm test`（**108 pass, 0 fail**，断言覆盖 `makeSieveNumberAtlas`、`buildPrimeHighwayExhibit`、`78,498`、`177,828` 与声明禁区）；`npm run validate`（**passed**，`baseline: v1.4.5`）；5 套 Playwright 共 **53 张截图**零报错（`verify-3d-concrete.cjs` 10 张 + `verify-democratized.cjs` 10 张 + `verify-opened-pages.cjs` 12 张 + `verify-3d-aesthetics.cjs` 9 张 + `verify-3d-core.cjs` 12 张，`0 consoleErrors / 0 pageErrors / 0 badHttp / 0 externalRequests`）。证据归档在 `.local/acceptance/3d-concrete-upgrade/`。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-21 黎曼星象剧场升级（本地工作树，待用户预览与提交）

针对“对于因《黎曼猜想》热点新闻进来的纯小白还不够惊艳”的反馈，干净恢复 `ca87ec9` 暖阳原建筑（移除前两轮占空间的木质展台道具，包体较上轮精简约 24 KB），将 5 站导游重构为一键关灯启幕的 **「黎曼星象剧场」**（不动冻结 `data/`、`catalog-resources.mjs`、`catalog.json`、`stage-fx.js`、`story.js`、`explorable.js` 与历史验收报告）：

- **2,500 颗悬浮素数乌兰银河**（`scene.js`、`app.js`）：新增 `buildPrimeGalaxyHologram()`（`Hologram_PrimeGalaxy_2500`，支持 `乌兰星河 ↔ 共振光环` 形态切换与浑仪黄铜光环）及纯确定性 `analyzeUserNumber(raw)`；输入生日或幸运数字即可现场质因数分解，并射出 3D 金色光束与瞄准环锁定最近的「专属守护素数」（如 `2026 = 2 × 1013` → `2027`、`19980520` → `19980511`）。
- **5 道穹顶光柱 + 3 层同心共振波纹 + 叛徒零点警报**（`scene.js`、`app.js`）：升级中央 3D 零点山脉，在星象模式下升起 5 道加色金色光柱与 3 层脉冲波纹；点击「放出 1 颗“叛徒零点”」可触发绯红警报光柱与失控波纹（纯假设演示），并配离线 Web Audio 心跳声波与 `100 万以内预测 78,628 vs 实际 78,498（只差 130）` 直观对照。
- **零点探珠撞击 `7/8` 金墙 + 历史安全墙切换**（`scene.js`、`app.js`）：保留可移动的 3D 探珠与金色能量护盾反弹闪烁，支持 `1958 / 2026` 墙面切换并严格区分 OpenAI `>7/8`（外部声明未复核、≠ 87.5%、`±177,828` vs `±1,000` 100 万处误差量级）与独立 Alpöge / Lean 档案。
- **探索者星光纪念卡与深夜视觉抛光**（`page.html`、`app.js`）：第 5 幕展示专属守护素数纪念卡、3 张 2026 热搜辟谣秒答卡与一键亮灯回白天自由逛按钮；`setAtmosphere(mode, { silent })` 消除自动切换深夜/白天时的顶部气泡遮挡，同步补齐深夜模式下 `✦ 锁定星光`、心跳开关与辟谣卡选中悬停对比度。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**45,892,951 字节**，SHA-256 `f4c77287faf398e23c0bc58314d24258abebf35b498a8f329be543b49073cd13`（归档于 `.local/acceptance/planetarium-theater/`）。
  - 实际检查：初版（`45,891,699` 字节，SHA-256 `0d4362da27f974ca63e599ba2cc172bb834e3ffe9cedea39716a20c24d5a9100`）通过 `node --check`、`npm test`、`npm run validate` 及全部 5 套 Playwright（共 **52 张截图**，零报错）；修复 4 处深夜对比度与提示气泡遮挡后重建终版，通过 `npm test`（**108 pass, 0 fail**）、`npm run validate`（**passed**，`baseline: v1.4.5`）并复跑 `verify-planetarium.cjs`（**9 张截图**，零报错），已人工逐张复核全部 5 张重拍图（`02`、`03`、`04`、`06`、`08`）。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-22 iPad 大图标风格「2D 版」桌面重构（本地工作树，待用户预览与提交）

按“不再保留吓退新手的‘纯文字版’概念，改为面向热搜受众友好的 iPad 大图标风格 2D 版”的方向，将副模式与无 WebGL 自动回退视图重塑为 **iPadOS 风格 2D 应用桌面**（不动冻结 `data/`、`catalog.json`、`catalog-resources.mjs`、`scene.js`、`stage-fx.js`、`explorable.js` 与历史验收报告）：

- **彻底退役「纯文字版」文案与路由**（`page.html`、`app.js`）：右上角入口改为 **`2D 版`**，无 WebGL/3D 加载失败提示改为切换至 **`2D 版桌面`**（保留 `?view=2d` 与 `?act=` 兼容）；在 2D 模式下点击任意展品、黑板实验室或任务台一律以居中大窗（`is-theater`，`z-index: 34` 高于顶栏与 Dock）弹出，并双向同步暖阳 / 深夜星象氛围。
- **两张实时互动毛玻璃小组件**（`story.js`、`story.css`）：
  - **2026 热搜 · 1 分钟速懂三件事**：切换 `1859 · 黎曼猜想` / `2026 · OpenAI >7/8`（保留 `7/8 这条线本身不在结论之内`、右半边 25%、`±177,828` vs `±1,000` 及 `本项目没有复核`） / `2026 · Alpöge / Lean`（独立归因），直连 65 秒短片与 3D 星象剧场；
  - **素数银河 · 专属守护素数**：输入生日/幸运数字实时调用 `analyzeUserNumber` 质因数分解并显示最近守护素数（修复返回字段 `nearestPrime` 对齐）。
- **10 枚圆角高光大图标 App + 悬浮玻璃 Dock**（`story.js`、`story.css`）：两排定制 SVG 图标（动手玩懂：素数声波 / 65秒短片 / 7/8 排雷图 / 真假翻牌 / 零点排斥；实验与研究：60位验算台 / 百点音阶尺 / 经典图集 / 计算机证明 / AI 小实验），底部悬浮玻璃 Dock 收纳 3D 教室、星象剧场、全部资料（39）与科学边界证据抽屉；`1440×900` 桌面端一屏零滚动且第二排与 Dock 留有 `92px` 间距，手机端 `390×844` 自适应为 3 列图标并保留 `✦ 3D 教室` 返回入口。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**45,922,887 字节**，SHA-256 `4313ba6beaf4c8840066ae3bdc549a339c1481f58c9ba3d1b1704bea732c8ddf`（归档于 `.local/acceptance/ipad-2d-desktop/`）。
  - 实际检查：`node --check` 通过；`npm test`（**109 pass, 0 fail**，新增退役「纯文字版」、2D 大图标与零术语检查）；`npm run validate`（**passed**，`baseline: v1.4.5`）；4 套 Playwright 共 **40 张截图**零报错（`verify-ipad-2d.cjs` 9 张含无 WebGL 自动回退与 `dockGapPx: 92px` 断言 + `verify-planetarium.cjs` 9 张 + `verify-democratized.cjs` 10 张 + `verify-opened-pages.cjs` 12 张，`0 consoleErrors / 0 pageErrors / 0 badHttp / 0 externalRequests`）；已人工逐张视觉复核桌面暖阳/深夜、互动小组件、居中模态窗、回退 3D、手机双图与无 WebGL 回退截图。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-22 全站展示层“内部文字”彻底清理（本地工作树，待用户预览与提交）

针对用户实测反馈“仍有不少面向开发或打包流程的‘内部文字’露在页面上”，系统排查并清理 `story.js`、`page.html`、`scene.js`、`app.js` 与 `explorable.js` 全站用户可见文案（不动冻结 `data/`、`catalog.json`、`catalog-resources.mjs`、`stage-fx.js` 与历史验收报告）：

- **2D 桌面页脚与来源标签**（`story.js`）：移除 `v0.2.0-alpha.1 · 构建 ca87ec9（开发中）`，改为干净的 **`黎曼猜想互动教室 · 2D 大图标桌面`**；来源标签统一改为 **`实测数据` / `经典资料` / `外部进展`**，说明抽屉移除 `包内原件 / 随包存档 / 固定提交` 等包装术语（保留“不证明定理、7/8 线不含在内、未重跑证明检查器”等科学边界）。
- **3D 教室与证明终端**（`scene.js`、`page.html`）：黑板 04–06 与证明终端贴图移除 `剩余值 / 本地未跑 / 在副本里 / 已记录 · 未复核`，改为自然表达；`page.html` 隐藏/回退区块同步清除 `本包实作 / 继承基线 / 底层核查与归档 / Open-Science 1.4.0 / N20 → N40` 等残留内部文案。
- **资料库 39 项、星象剧场与互动弹窗**（`app.js`、`explorable.js`）：
  - 扩展 `READER_LABELS` 并统一覆盖 `资料库` 全部分组（`实验与讲义 / 科普短片 / 进阶读物与探索 / 参考来源与文献`）与 `source-snapshot` 副标题，同时修复 AI 任务台下方推荐列表绕过 `readerLabel` 泄漏 `全包内容` 的问题。
  - `MILESTONES` 2026 卡片移除 `3344da59`、`固定提交`、`上游主稿`、`本地未复核`；清理 `HONESTY LEDGER`、`ACTUAL RUN SNAPSHOT`、`not-run`、`求根 / 重评估残差` 等工程词。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**45,922,220 字节**，SHA-256 `e72c6ed82eb6aaed9afe7fd9e548bbf93fe055b39c144c2c021430390e1692dc`（归档于 `.local/acceptance/clean-copy-audit/`）。
  - 实际检查：`node --check` 通过；`npm test`（**109 pass, 0 fail**，扩展静态门禁覆盖 2D 桌面、`MILESTONES`、证明终端、黑板 04–06 与资料库标签）；`npm run validate`（**passed**，`baseline: v1.4.5`）；新增 Playwright 实时 DOM 审计脚本 `verify-clean-copy.cjs` 扫描 **18 个渲染视图**（3D 首屏、5 幕星象剧场、2D 桌面 3 标签、资料库 39 项、6 个主要互动弹窗）**0 命中 / 0 报错**；同步复跑 `verify-ipad-2d.cjs`（9 张）与 `verify-planetarium.cjs`（9 张）全绿并人工复核 5 张关键截图。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-22 Apple / iPadOS 26 Liquid Glass「2D 版」桌面精修（本地工作树，待用户预览与提交）

按“进一步靠拢原生 Apple / iPadOS 风格”的要求，在不改动 `data/`、`presentation/catalog.json`、`presentation/adapters/catalog-resources.mjs`、`scene.js`、`stage-fx.js`、`explorable.js`、`page.html`、`app.js` 与历史验收报告的前提下，对 `presentation/unified/story.js` 与 `presentation/unified/story.css` 完成视觉与交互重构：

- **Liquid Glass 材质与壁纸体系**（`story.css`、`story.js`）：统一 100% SF Pro / PingFang SC 无衬线字体栈，配置浅色丝绸天蓝/暖桃极光壁纸与深色钴蓝/紫罗兰星夜壁纸；顶部改为无框悬浮玻璃胶囊（`黎曼猜想` | `☀ 浅色` / `☾ 深色` | `✦ 3D 教室`），移除传统网页分区标题与页脚，改用 `blur(30px) saturate(1.9)` 毛玻璃表面。
- **连续曲率超椭圆大图标与 Spotlight 搜索胶囊**（`story.js`、`story.css`）：新增 `#ipadSquircleClip` SVG `<clipPath>` 与立体多层图形，将 `clip-path` 与外层 `drop-shadow` 分离以避免阴影裁剪；静止仅显示单行应用名，副标题移至 `.ipad-app-tip` 悬停/聚焦提示气泡；底部新增标志性 `搜索全部 39 项资料` Spotlight 胶囊（`#ipadSpotlightBtn`）及微字说明 `有限计算不证明定理 · 离线可用`。
- **双原生风格小组件与纯图标悬浮 Dock**（`story.js`、`story.css`）：左侧升级为 Apple News 风格 `2026 热搜速懂` 卡片，右侧升级为常驻深空钴蓝天文风格 `✦ 专属守护素数` 卡片（含星点连线装饰）；Dock 精简为纯 `54px × 54px` 光泽图标（`2 | 2` 竖线分隔、悬停放大与浮动提示）。
- **三处细节精修**（`story.css`）：① `.ipad-constellation { top: 24px }` 避开右上角 `素数银河` 徽标；② `.ipad-app-tip { top: -14px; z-index: 25 }` 拉开悬停气泡与图标间距；③ 手机端 `@media (max-width: 680px)` 采用 `.ipad-apps-stage` 网格 + `.ipad-grid { display: contents }`，呈现连续无缝的 `3+3+3+1` 图标排布。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**45,928,376 字节**，SHA-256 `7a55305db8b9448b9bd5618614b78ea5a6ca76f559ba62f56442dc56951bf93e`（归档于 `.local/acceptance/apple-ipad-2d/`）。
  - 实际检查：精修前构建（`45,928,353` 字节，SHA-256 `b37daa9b4986b668b8de469e3153ca1dfb5ba10deee88f578f096a1c824b8c33`）已通过 `node --check`、`npm test`（109/109）、`npm run validate`、`verify-ipad-2d.cjs`（10 张）、`verify-clean-copy.cjs`（18 视图 0 命中）与 `verify-planetarium.cjs`（9 张）；终版构建已通过 `npm test`（**109 pass, 0 fail**）、`npm run validate`（**passed**，`baseline: v1.4.5`）及 `verify-ipad-2d.cjs`（**10 张截图**，0 控制台/页面/HTTP/外链错误，`scrollH: 900`，`dockGapPx: 168px`）。已通过 `read_file` 人工复核 3 张终版精修截图（`01-2d-desktop-day.png`、`01b-2d-hover-icon.png`、`07b-2d-mobile-icons.png`），确认星座徽标避让、悬停气泡间距与手机端连续 3 列排布正常。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-22 基于 GitHub 开源标杆调研的 iPadOS 26 / macOS Tahoe Liquid Glass 视觉重构（本地工作树，待用户预览与提交）

针对用户反馈“苹果界面 UI 设计仍不够精致”，直接调研 GitHub 上高星 Liquid Glass 与 macOS/iPadOS Web 实现（`0kzh/glisse` 2,605★、`rdev/liquid-glass-react` 6,991★、`lucasromerodb/liquid-glass-effect-macos` 835★、`dashersw/macos-dock-in-css`、`PuruVJ/macos-web` 2,697★、`Renovamen/playground-macos` 3,506★），提炼 100% 离线、零外部依赖的 CSS + SVG 方案重塑 `presentation/unified/story.js` 与 `presentation/unified/story.css`（不碰 `data/`、`catalog.json`、`catalog-resources.mjs`、`scene.js`、`stage-fx.js`、`explorable.js`、`page.html`、`app.js` 与历史验收报告）：

- **离线雕塑感 Liquid-Silk 双壁纸与纯白 iPadOS 字体体系**（`story.js`、`story.css`）：新增 `makeWallpaperLayer()` 生成高对比天蓝/电青/珊瑚桃/鸢尾紫日间丝绸壁纸与深海靛蓝/紫罗兰星夜壁纸，让 `regular` 磨砂与 `clear` 透明玻璃真正折射出色彩层次，并将图标标签统一为纯白微投影原生样式。
- **原生感 40px 状态栏 + 同心圆角滑块分段控件 + 光学高光**：顶部改为实时时间/日期状态栏 + 控制中心双胶囊；左侧新闻小组件引入 `28px → 12px → 9px` 同心圆角与平滑滑块分段控件（`.ipad-seg-thumb`，位于 3 个按钮之后保留 `:nth-child` 兼容）；为两张小组件、Spotlight 胶囊与 Dock 添加 135° 方向性渐变高光边框与指针跟随径向光泽（`--lg-x`/`--lg-y`）；右侧天文小组件升级为宝石蓝协调色调与纯白磨砂「`锁定`」按钮。
- **三材质 Apple HIG 大图标体系 + Dock 平滑放大**：按「陶瓷白（7/8 排雷图 · Maps 风、百点音阶尺 · Calendar 风、经典图集 · Photos 八瓣玻璃花）」「曜石黑（素数声波 · Stocks 风、60位验算台 · Measure 双轨、计算机证明 · 钛金属盾）」「宝石/Apple Intelligence 虹彩（65秒短片、真假翻牌、零点排斥、AI 小实验）」重构全部 10 枚图标与 4 枚 Dock 图标；Dock 接入 `dashersw` 风格 `s²(3 - 2s)` 平滑放大曲线与底部活跃圆点。
- **复核微调**：人工复核首轮截图发现 `19980520` 长因数下星座斜线穿过「`只差 9 步`」，为 `.ipad-constellation` 增加左侧渐隐遮罩并略微收紧 Dock 底部内边距（`padding: 9px 15px 6px`）。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**45,947,534 字节**，SHA-256 `9be832ac1a39d8401348299089057d975fcf1e20b7498f72a2e26f6f6092e96a`（归档于 `.local/acceptance/apple-ipad-2d-v2/`）。
  - 实际检查：重构初版（`45,947,342` 字节，SHA-256 `b584d206e3adf6a8ee94c418fa0c541d217f7abcaf094013d2878117cb150ede`）已通过 `node --check`、`npm test`（109/109）、`npm run validate` 及全部 3 套 Playwright（`verify-ipad-2d` 10 张 + `verify-clean-copy` 18 视图 0 命中 + `verify-planetarium` 9 张，零错误）；终版微调构建已通过 `npm test`（**109 pass, 0 fail**）、`npm run validate`（**passed**，`baseline: v1.4.5`）及 `verify-ipad-2d.cjs`（**10 张截图**，0 控制台/页面/HTTP/外链错误，`scrollH: 900`，`dockGapPx: 219px`）。已通过 `read_file` 复核 6 张初版截图与 3 张终版复拍截图（`01-2d-desktop-day.png`、`03-2d-prime-widget-interactive.png`、`08-2d-no-webgl-fallback.png`）。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-22 3D ↔ 2D「拿起 iPad / 放下 iPad」双层空间转场与微音效（本地工作树，待用户预览与提交）

按用户要求把 3D 教室与 2D 版桌面切换升级为统一的物理空间动作（仅改 `presentation/unified/{page.html,app.js,story.js,story.css}`，不碰 `data/`、`catalog.json`、`catalog-resources.mjs`、`scene.js`、`stage-fx.js`、`explorable.js`、`tests/` 与历史验收报告）：

- **双层透视动画与钛金属边框壳**（`story.css`、`story.js`、`page.html`）：新增仅在转场期间显现的 `.ipad-hw-bezel`（深空黑钛金属倒角边框 + 顶部横屏前置镜头与蓝光镜片 + 扫屏玻璃反光），满屏后无痕融出；**拿起**（`720ms`）时底层 3D 教室虚化微缩，真实 2D 桌面自底部平放姿态抬升立正；**放下**（`640ms`）时 2D 桌面收拢出边框并倾倒回桌，背后 3D 教室同步由模糊恢复清晰（亦衔接星象剧场）；移动端竖屏自动收紧边框与透视距离，`prefers-reduced-motion` 下退化为 `200ms` 轻淡入淡出。
- **转场互斥、按需触发与离线微音效**（`app.js`）：`activatePresentation` 新增 `keepClassroomUnderlay` / `keepStoryOverlay` 双层保活与 `ipadTransitionToken` 连点取消保护（URL 直达 `?view=2d`、无 WebGL 自动回退与同模式点击跳过动画）；新增复用 `sharedAudioCtx` 的 `playIpadFoley('pickup' | 'putdown')`（柔和空气掠声 + 唤醒泛音 / 落桌轻响），严格仅在用户点击切换时触发。
- **悬停文案微调**（`page.html`、`story.js`）：保留 `#switchToEditorial` 可见字样 `2D 版`，将 `title` 改为「`拿起手边的 iPad（2D 应用桌面）`」；2D 中 `#storyEnterRoom` 与 Dock「`3D 教室` / `星象剧场`」悬停提示同步改为「放下 iPad…」。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**45,963,211 字节**，SHA-256 `3a7cf09520bdaf89292d9ae246d4ef357c23b51178831cacce222084b4abca2d`（归档于 `.local/acceptance/ipad-pickup-transition/`）。
  - 实际检查：`node --check`（`app.js` / `story.js`）通过；`npm test`（**109 pass, 0 fail**）；`npm run validate`（**passed**，`baseline: v1.4.5`）；3 套 Playwright 全绿（`verify-ipad-2d.cjs` **12 张截图**含 `00-pickup-ipad-mid.png` 与 `05b-putdown-ipad-mid.png`、`scrollH: 900`、`dockGapPx: 219px`；`verify-clean-copy.cjs` **18 视图 0 命中**；`verify-planetarium.cjs` **9 张截图全绿**；均 `0 consoleErrors / 0 pageErrors / 0 badHttp / 0 externalRequests`）。已通过 `read_file` 人工复核 4 张终版关键帧（`00-pickup-ipad-mid.png`、`01-2d-desktop-day.png`、`05b-putdown-ipad-mid.png`、`06-2d-back-to-3d.png`）。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-22 2D 版常驻 iPad Pro 边框与零闪屏切换优化（本地工作树，待用户预览与提交）

针对用户实测反馈“切换时存在闪屏，且希望切到 2D 版后保留外圈 iPad 边框”，重构 `#presentation-story` 容器结构与转场时序（仅改 `presentation/unified/{story.js,story.css,app.js}`，不碰 `data/`、`catalog.json`、`catalog-resources.mjs`、`scene.js`、`stage-fx.js`、`explorable.js`、`page.html`、`tests/` 与历史验收报告）：

- **常驻深空黑钛金属 iPad Pro 机身壳**（`story.js`、`story.css`）：在 `#presentation-story`（`position: fixed; inset: 0; z-index: 20`）内常驻 `.ipad-stage-backdrop` 环境暗角衬底与 `.ipad-device` 实体边框（`1320×860` 上限、13px 深空黑玻璃边框、倒角金属高光、侧边电源/音量键、顶部横屏前置镜头与蓝光镜片、屏幕内 `ipad-home-bar`），并将壁纸与 Dock 改为 `.ipad-screen` 内 `position: absolute` + `overflow: clip`，滚动容器独立为 `.ipad-screen-scroll`。
- **根除四处切换闪屏**（`app.js`、`story.css`）：
  1. **拿起开始**：在 `#presentation-story` 取消 `hidden` 前先加 `.is-ipad-prep-pickup`（离屏倾倒 + `opacity: 0`），提交首帧后再开启动画。
  2. **拿起结束**：`.ipad-device` 终帧与常驻静止态像素级一致，且壁纸/Dock 不再切换 `fixed` 合成层；待 `.ipad-stage-backdrop` 不透明铺满后再停用底层 3D。
  3. **放下开始**：保持不透明衬底盖在最上层，底层 3D 恢复显示并等待 `nextTwoFrames()` 确保 WebGL 绘出新鲜帧后再开始倾倒。
  4. **放下结束**：改用 `waitAnimDone` 监听 `animationend`（含安全兜底），先执行 `story.deactivate()`（设 `hidden = true`）再移除 `.is-ipad-putting-down`（`animation-fill-mode: both` 全程保住 `opacity: 0`）。
- **复核修复 2 处移动端细节**（`story.css`）：将 `.ipad-root` 与 `.ipad-screen` 改为 `overflow: clip` 防止 `scrollIntoView` 拖移壁纸与 Dock；为手机端 `≤680px` 顶部状态栏增加磨砂半透明衬底，消除滚动时卡片标题透字。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**45,965,365 字节**，SHA-256 `49a976921efe7622364e8b2959156ba09a0bcd92e04f93db2f7f76274c12bc2f`（归档于 `.local/acceptance/ipad-persistent-bezel/`）。
  - 实际检查：架构版构建（`45,965,056` 字节，SHA-256 `798ce12368231cb2e4ba325c5918db5a05aaa1d56d15216855e73a3c03cf3e7d`）已通过 `node --check`、`npm test`（109/109）、`npm run validate` 及全部 3 套 Playwright（`verify-ipad-2d` 12 张 + `verify-clean-copy` 18 视图 0 命中 + `verify-planetarium` 9 张，零报错）；终版构建已通过 `npm test`（**109 pass, 0 fail**）、`npm run validate`（**passed**，`baseline: v1.4.5`）及 `verify-ipad-2d.cjs`（**12 张截图**，`persistentBezel` 全部为真、`scrollH: 900`、`dockGapPx: 180px`、零错误）。已通过 `read_file` 人工复核桌面日/夜、拿起/放下中帧、无 WebGL 回退、模态弹窗（`素数声波`）及手机端双图（含终版 `07b-2d-mobile-icons.png` 与 `04-2d-open-app-prime-wave.png`）。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-22 Three.js 3D 实体 iPad Pro + WebGL2 光学液态玻璃与动态小组件升级（本地工作树，待用户预览与提交）

按用户选定方案（方案 A），同步提升 3D 教室与 2D 版桌面质感（仅改 `presentation/unified/{scene.js,story.js,story.css,app.js}`，100% 离线、零外部 CDN，不碰 `data/`、`catalog.json`、`catalog-resources.mjs`、`stage-fx.js`、`explorable.js`、`page.html`、`tests/` 与历史验收报告）：

- **3D 教室实体 iPad Pro M4 + Apple Pencil**（`scene.js`、`app.js`）：在右前橡木桌（实测桌面顶面 `Y = 0.8625`，坐落 `2.68, 0.863, 4.56`，与左前高精度实验仪对称）新增带 Smart Folio 支撑架、19.5° 倾角亮屏、金属倒角框、前置镜头与平放珍珠白 Apple Pencil 的实体模型（底缘与笔身贴合桌面零穿插），支持悬停浮起、点击触发 `open-ipad` 拿起动画、`setIpadPropState('desk'|'pickup'|'held'|'putdown')` 弧线飞动及暖阳/深夜/剧场亮度同步。
- **WebGL2 流动丝绸与真实 Snell 折射液态玻璃**（`story.js`、`story.css`）：在 `.ipad-screen` 底层挂载全屏 GLSL 300 es 着色器（浅色海蓝/青/珊瑚/鸢尾丝绸与深色星夜极光），对 4 个玻璃目标（新闻卡、守护素数卡、Spotlight 胶囊、Dock）计算圆角 SDF 折射、5 采样磨砂、RGB 色散与 135° 边缘高光；修复首轮检出的 CSS 变换坐标系错位——改用 `screenEl.clientWidth/clientHeight` 与 `offsetParent` 布局遍历（含 `scrollTop` 扣减与 Dock 居中修正），确保拿起/放下倾倒与视差期间像素级锁定；深色/浅色下无 WebGL2 或编译失败均静默回退离线 SVG 壁纸与 CSS 玻璃。
- **动态小组件、手持视差与 iPadOS 磨砂应用窗**（`story.js`、`story.css`、`app.js`）：左侧新闻卡加入随 3 标签切换的 `ipad-mini-wave` 实时画布（`1/2` 红线谐波、金色 `>7/8` 扫描条带、五节点证明链）；右侧守护素数卡换用 `ipad-mini-galaxy` 动态星空并带锁定金色雷达波纹，同时加深日间宝石蓝折射着色确保高对比可读；加入轻手持 3D 视差（`--ipad-rx`/`--ipad-ry`，移动端禁用）及从图标中心弹开的 iPadOS 磨砂窗样式（`body.mode-story #focusDrawer.is-theater` 与 `#catalogDrawer`，保持 `z-index: 34 > 20`）。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**46,004,774 字节**，SHA-256 `7d3a8e66e781ce61d1ef6efcc4059bef293384dda71951472ec0403b6f3c6a61`（归档于 `.local/acceptance/plan-a-3d-ipad-webgl2/`）。
  - 实际检查：`node --check`（`scene.js` / `story.js` / `app.js`）通过；`npm test`（**109 pass, 0 fail**）；`npm run validate`（**passed**，`baseline: v1.4.5`）；3 套 Playwright 终版全绿（`verify-ipad-2d.cjs` **12 张截图**、`persistentBezel` 为真、`scrollH: 900`、`dockGapPx: 157px`、`waveModal zIndex: 34 > dockZ: 18`、`mobile overflowX: false`、`noWebglFallback` 完整；`verify-clean-copy.cjs` **18 视图 0 命中**；`verify-planetarium.cjs` **9 张截图全绿**；均 `0 consoleErrors / 0 pageErrors / 0 badHttp / 0 externalRequests`）。已通过 `read_file` 人工复核终版 7 张关键帧（`01-2d-desktop-day.png`、`02-2d-desktop-night.png`、`03-2d-prime-widget-interactive.png`、`05b-putdown-ipad-mid.png`、`06-2d-back-to-3d.png`、`07b-2d-mobile-icons.png`、`08-2d-no-webgl-fallback.png`）。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-23 Apple 官网级「低饱和冰川银白 + 深空石墨黑」配色重构（本地工作树，待用户预览与提交）

按用户反馈“配色感觉不太对”及选定方向（低饱和冰川银白 + 深空石墨黑，重点重塑 2D 壁纸与左右双小组件），仅改 `presentation/unified/{story.js,story.css,scene.js}`（不碰 `data/`、`catalog.json`、`catalog-resources.mjs`、`page.html`、`app.js`、`stage-fx.js`、`explorable.js`、`tests/` 与历史验收报告）：

- **双壁纸与光学玻璃统一光影**（`story.js`、`story.css`）：WebGL2 着色器与离线 SVG 回退壁纸同步去除高饱和蓝紫/粉红，日间改为冰川银白与香槟珍珠丝绸（`#DCE3EC → #E9EEF4 → #F0EFEA`），夜间改为中性深空石墨黑与克制钢蓝/暖金星光极光（双色银金星尘）；外围影棚衬底同步改为浅灰（日）/ 深空石墨（夜）。
- **左右双小组件与前景文字高对比统一**（`story.js`、`story.css`）：消除旧版“左灰白、右深藏蓝”割裂——日间两张卡统一为雾白玻璃配深墨字（`#141923`）、Apple 蓝 `#0071E3` 主按钮、克制暖金徽标与深石墨「`锁定`」按钮；夜间统一为中性石墨玻璃配银白字与暖金星光点缀；`createMiniGalaxyVisualizer(getNight)` 适配日/夜星座线与雷达波纹配色；桌面图标标签、状态栏、Spotlight 胶囊、Dock 与手机端粘性顶栏同步适配日间深字/夜间浅字。
- **2D 弹窗与 3D 桌上 iPad 协同**（`story.css`、`scene.js`）：`body.mode-story` 下 `#focusDrawer.is-theater` 与 `#catalogDrawer` 覆写为净白磨砂窗（保留 3D 教室原暖橡木/松绿配色）；桌上 3D iPad Pro 贴图同步改为冰川银白界面并轻降自发光（日间 `0.44` / 夜间 `0.72`），自然融入教室桌面。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**46,008,479 字节**，SHA-256 `a198d9d065563fcd08cf2c280fa7eb987af9e9d157ac9dda783e431492d57eac`（归档于 `.local/acceptance/apple-studio-palette/`）。
  - 实际检查：`node --check`（`scene.js` / `story.js`）通过；`npm test`（**109 pass, 0 fail**）；`npm run validate`（**passed**，`baseline: v1.4.5`）；3 套 Playwright 全绿（`verify-ipad-2d.cjs` **12 张截图**、`persistentBezel` 为真、`scrollH: 900`、`dockGapPx: 157px`、`waveModal zIndex: 34 > dockZ: 18`、`mobile overflowX: false`、`noWebglFallback` 完整；`verify-clean-copy.cjs` **18 视图 0 命中**；`verify-planetarium.cjs` **9 张截图全绿**；均 `0 consoleErrors / 0 pageErrors / 0 badHttp / 0 externalRequests`）。已通过 `read_file` 人工复核全部 8 张关键帧（`01-2d-desktop-day.png`、`02-2d-desktop-night.png`、`03-2d-prime-widget-interactive.png`、`04-2d-open-app-prime-wave.png`、`05b-putdown-ipad-mid.png`、`06-2d-back-to-3d.png`、`07b-2d-mobile-icons.png`、`08-2d-no-webgl-fallback.png`）。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-23 iPad 2D 版升级为 Apple Today / VisionOS 活体大卡片画廊（本地工作树，待用户预览与提交）

按用户选定方向（方案 A：保留平易近人的苹果平板框架，将 5×2 手机小图标重构为 Apple Today / VisionOS 活体大卡片画廊），仅改 `presentation/unified/{story.js,story.css,scene.js}`（不碰 `data/`、`catalog.json`、`catalog-resources.mjs`、`page.html`、`app.js`、`stage-fx.js`、`explorable.js`、`tests/` 与历史验收报告）：

- **4 张活体大封面展卡**（`story.js`、`story.css`）：新增 `createTodayHeroCanvas(kind, getNight)`，为 `素数声波`（`1/2` 谐波与素数阶梯）、`65秒短片`（深松电影框与脉动播放键）、`7/8 排雷图`（斜线琥珀 `>7/8` 扫描条带）、`真假翻牌`（悬浮分层翻牌）绘制 100% 离线、日/夜自适应的实时动态封面，复用 `widgetTick` 统一动画循环并在 `setAtmosphere` 即时重绘（支持 `prefers-reduced-motion` 与 `--disable-webgl`）。
- **6 张 Bento 精装玻璃展卡 + 3D 空间悬停倾仰**（`story.js`、`story.css`）：将 `零点排斥`、`60位验算台`、`百点音阶尺`、`经典图集`、`计算机证明`、`AI 小实验` 重排为 `3×2` 横式磨砂卡（左超椭圆徽标 + 标题 + 一句导语 + 右箭）；全部 10 张卡片绑定 `bindSpatialCardTilt` 驱动 `--card-rx`/`--card-ry` 微倾仰与 `--card-gx`/`--card-gy` 指针光泽；桌面端保持 `1440×900` 零滚动零遮挡，移动端 `≤680px` 自适应为 `2×2` 大封面 + 单列 Bento（`padding-bottom: 118px`）。
- **3D 桌上 iPad 同步 + 无 WebGL 横幅避让**（`scene.js`、`story.css`）：更新 `makeIpadMiniScreenTexture()` 同步渲染新画廊版式（2 小组件 + 4 封面 + 3×2 Bento）；收紧 `.ipad-notice` 边距并将 `.ipad-app.is-hero` 微调至 `156px`，消除无 WebGL 回退横幅出现时微注与 Dock 红标 `39` 的贴近。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**46,025,181 字节**，SHA-256 `b733d51a8c51af316ee12989ef2390ba19134ca89221d429ce114dae9ab2a6ed`（归档于 `.local/acceptance/apple-today-gallery/`）。
  - 实际检查：架构版构建（`46,025,178` 字节，SHA-256 `e6fee3aec89be4091c2c65d5dcd3b04cd3d3c00eb701bcccd97bb7d82d104c1f`）已通过 `node --check`、`npm test`（109/109）、`npm run validate` 及全部 3 套 Playwright（`verify-ipad-2d` 12 张 + `verify-clean-copy` 18 视图 0 命中 + `verify-planetarium` 9 张，零报错）；终版间距微调构建已通过 `npm test`（**109 pass, 0 fail**）、`npm run validate`（**passed**，`baseline: v1.4.5`）及 `verify-ipad-2d.cjs`（**12 张截图**、`persistentBezel` 为真、`scrollH: 900`、`dockGapPx: 128px`、`waveModal zIndex: 34 > dockZ: 18`、`mobile overflowX: false`、`noWebglFallback` 完整、零错误）。已通过 `read_file` 人工复核全部 9 张初版截图与 3 张终版复拍截图（`01-2d-desktop-day.png`、`07b-2d-mobile-icons.png`、`08-2d-no-webgl-fallback.png`）。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-23 2D iPad 版切换为「Awwwards Editorial 精装画册」统一配色体系（本地工作树，待用户预览与提交）

按用户反馈“2D 整体配色缺乏统一 Three.js 网站设计语言”及选定方案（方案 2：「Awwwards Editorial 精装画册」），将 2D 桌面、全部图标与动态封面、弹窗及桌上 3D iPad Pro 屏显统一收束至与暖阳/深夜 3D 教室同源的 5 色出版体系（仅改 `presentation/unified/{story.js,story.css,scene.js}`，不碰 `data/`、`catalog.json`、`catalog-resources.mjs`、`page.html`、`app.js`、`stage-fx.js`、`explorable.js`、`tests/` 与历史验收报告）：

- **双壁纸与统一 5 色设计系统**（`story.js`、`story.css`）：日间为暖象牙亚麻纸白（`#F4F0E8 → #E8E0D1`）配炭松墨 `#17221C`、深松绿 `#1E463A`、赤陶红 `#B83B28` 与拉丝黄铜 `#A67524`；夜间为午夜黑板松绿（`#0B120F → #111C17`）配暖黄铜阅读灯柔光与象牙/黄铜星尘。WebGL2 光学液态玻璃与离线 SVG 回退壁纸同源；外围影棚衬底同步切换为暖灰灰泥（日）/ 深松黑板（夜）。
- **图标、活体封面与排版全面去杂色**（`story.js`、`story.css`）：6 枚 Bento 展卡与 4 枚 Dock 图标重绘为克制的双色版画 SVG（统一暖纸底与深松底），左上热搜徽标改为衬线 `ζ`；4 张活体 Hero 封面（`素数声波`、`65秒短片`、`7/8 排雷图`、`真假翻牌`）及 `ipad-mini-wave`、`ipad-mini-galaxy` 画布全部收束至上述 5 色，彻底移除青/蓝/紫/霓虹红；小组件标题、守护素数数字与精选封面标题启用衬线排版 `var(--st-serif)`（注：`makeAppGlyph` 内保留 4 段未被渲染的旧 `case` 分支，不影响实际画面）。
- **弹窗与 3D 桌上 iPad 协同**（`story.css`、`scene.js`）：`body.mode-story` 下 `#focusDrawer.is-theater` 与 `#catalogDrawer` 恢复为暖象牙精装玻璃（`--paper:#F6F2E9; --dark:#1E463A;`），与 2D 平板及 3D 教室双向无缝融合；桌上 3D iPad Pro 贴图 `makeIpadMiniScreenTexture()` 同步重绘为暖象牙 × 深松绿 × 黄铜画廊版式。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**46,021,568 字节**，SHA-256 `abf3bc24994ea88d8fcbe0ea64470de3f84b0b5dba7ae5245ec26cfd4862dafe`（归档于 `.local/acceptance/editorial-monograph-palette/`）。
  - 实际检查：`node --check`（`scene.js` / `story.js`）通过；`npm test`（**109 pass, 0 fail**）；`npm run validate`（**passed**，`baseline: v1.4.5`）；3 套 Playwright 全绿（`verify-ipad-2d.cjs` **12 张截图**、`persistentBezel` 为真（`1320×860`）、`scrollH: 900`、`dockGapPx: 127px`、`waveModal zIndex: 34 > dockZ: 18`、`mobile overflowX: false`、`noWebglFallback` 完整；`verify-clean-copy.cjs` **18 视图 0 命中**；`verify-planetarium.cjs` **9 张截图全绿**；均 `0 consoleErrors / 0 pageErrors / 0 badHttp / 0 externalRequests`）。已通过 `read_file` 人工复核 8 张关键帧（`01-2d-desktop-day.png`、`02-2d-desktop-night.png`、`03-2d-prime-widget-interactive.png`、`04-2d-open-app-prime-wave.png`、`05b-putdown-ipad-mid.png`、`06-2d-back-to-3d.png`、`07b-2d-mobile-icons.png`、`08-2d-no-webgl-fallback.png`）。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-23 零文字 3D 迷你 iPad 入口 + 实时虚化 3D 教室背景 + iPad 内置 Three.js 3D 雕塑展台（本地工作树，待用户预览与提交）

按用户反馈“界面太杂乱、不要叫 2D、拿起 iPad 背后仍能看到 3D 教室、入口按钮别用文字直接做成 3D 组件”，彻底重构 iPad 交互展台及其与 3D 教室的空间关系（仅改 `presentation/unified/{scene.js,page.html,app.js,story.js,story.css}` 与 `tests/story-presentation.test.mjs`，不碰 `data/`、`catalog.json`、`catalog-resources.mjs`、`stage-fx.js`、`explorable.js`、`tests/unified-presentation.test.mjs` 与历史验收报告）：

- **零文字 3D 入口与桌面实体分离**（`page.html`、`scene.js`、`app.js`）：右上角 `#switchToEditorial` 改为零文字 3D 倾斜钛金属迷你 iPad Pro 按钮（`.hud-ipad-3d` / `.mini-ipad-3d`，`aria-label="拿起桌上的 iPad"`）；新增 `pin-desk-ipad` 空间圆点并同步更新桌上 iPad 屏显贴图；将飞离的平板体 `deskIpadTablet` 与 Smart Folio 支架/珍珠白 Apple Pencil 解耦，拿起后支架与笔仍留在橡木桌上。
- **实时浅景深 3D 教室背景与低功耗调度**（`scene.js`、`page.html`、`app.js`、`story.css`）：拿起后保留 `#presentation-classroom` 实时渲染并覆盖 `backdrop-filter: blur(9px)` 浅景深柔光罩，通过 `body.has-ipad-overlay` 隐藏教室 HUD（含 `#spatialRail`），并在 `scene.js` 新增 `setBackgroundIdle(true)` 将背景教室降频至 ~12 fps（切换暖阳/深夜与 `resize` 立即强刷一帧保持同步）；点击边框外虚化教室即可顺畅放下 iPad 回到满帧 3D 教室。
- **极简 3 层瑞士编辑排版 + 实时 Three.js 3D 雕塑展台**（`story.js`、`story.css`）：移除假时钟、拥挤双小组件、10 卡片桌面、搜索条与底部 Dock，重构为：① 极简顶栏（`ζ` 字标 + `01 / 05` ｜ 主题圆钮 + 放下图标圆钮）；② 左文右 3D 舞台（复用全局离线 `THREE` + `PMREMGenerator` 工作室反射环境光，支持拖拽旋转与日夜布光，无 WebGL 静默回退矢量图），5 幕各配一件 3D 雕塑：`01 素数声波`（谐波丝带 + `1/2` 红轴）、`02 热搜真相`（透明临界带玻璃体 + `>7/8` 黄铜楔块 + Alpöge/Lean 独立环）、`03 亲手实验`（双轨黄铜调音叉 + 排斥晶格）、`04 守护素数`（860 星乌兰星环 + 金光锁定束）、`05 典籍续做`（浮空精装典籍 + 双星盘环）；③ 单行底部 5 幕章节轨 + `全部资料 39`。同时修复 `story:strip` 等章节跳转 ID、`overflow: clip` 防点击自动滚动偏移、全局 `button:hover` 覆写与移动端残留 `#storyEnterRoom{display:none}`，并保持 `本研究` 诚实边界（保留 `7/8 这条线本身不在结论之内` 与 `本项目没有复核`）。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**45,979,695 字节**（较上轮减重约 42 KB），SHA-256 `5235a6e621a8d53de07bc644a89b3042b62ca0ec4627cc6d746a769a8b50ea43`（归档于 `.local/acceptance/ipad-3d-sculpture-stage/`，共 14 个文件：13 张截图 + `verify-results.json`）。
  - 实际检查：`node --check`（`scene.js` / `app.js` / `story.js`）通过；`npm test`（**109 pass, 0 fail**）；`npm run validate`（**passed**，`baseline: v1.4.5`）；全部 3 套 Playwright 全绿（`verify-ipad-2d.cjs` **13 张截图**、`outsideHit: DIV.ipad-stage-backdrop`、`scrollH: 900`、`mobile overflowX: false`、`noWebglFallback` 完整；`verify-clean-copy.cjs` **22 视图 0 命中**；`verify-planetarium.cjs` **9 张截图全绿**；均 `0 consoleErrors / 0 pageErrors / 0 badHttp / 0 externalRequests`）。已通过 `read_file` 人工复核全部关键帧（`00-classroom-3d-trigger.png`、`00b-pickup-mid.png`、`01-ipad-ch01-wave-day.png`、`02-ipad-ch02-truth-day.png`、`03-ipad-ch02-truth-night.png`、`04-ipad-ch03-labs-night.png`、`05-ipad-ch04-prime-night.png`、`06-ipad-ch05-archive-day.png`、`07-ipad-modal-wave.png`、`08-putdown-mid.png`、`09-back-to-3d-classroom.png`、`10-mobile-ch01-day.png`、`11-no-webgl-fallback.png`）。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-23 光学折射 / 流光 Shader 3D 装置 ＋ 美术馆精装图录排版升级（本地工作树，待用户预览与提交）

按用户反馈“字体排版样式及 Three.js 3D 能否做得更华丽”及选定方案（参考 Lusion / Igloo Inc. / 京都精装画册），100% 离线使用内置 Three.js r160 全面升级 iPad 展台（仅改 `presentation/unified/{story.js,story.css}`，不碰 `data/`、`catalog.json`、`catalog-resources.mjs`、`page.html`、`scene.js`、`app.js`、`stage-fx.js`、`explorable.js`、`tests/` 与历史验收报告）：

- **全屏 3D 光学舞台**（`story.js`、`story.css`）：画布扩展至整个 iPad 玻璃屏（`1286×822`），文案层开启 `pointer-events` 穿透以便跨屏拖拽旋转；升级 `512×256` 离线工作室 `PMREMGenerator` 反射贴图、增加鼠标跟随实时高光主光源、130 颗自定义 GLSL 飘浮微尘粒子与悬空接地光晕。
- **5 幕光学/Shader 雕塑升维**（`story.js`）：① **`01 素数声波`**：自定义 GLSL 实时流动谐波丝带 + Fresnel 边缘辉光 + 虹彩玻璃管 `1/2` 红轴 + 5 颗陀螺共鸣球；② **`02 热搜真相`**：`transmission` + `iridescence` 物理折射水晶棱柱 + **不透明熔金 `>7/8` 楔块**（修复半透明楔块在 r160 透射缓冲中不可见的问题）+ `7/8` 黄铜刻度列 + 双校准环；③ **`03 亲手实验`**：瑞士天文圆环双轨游标 + 物理光学透镜（实时折射晶体）+ 11 颗靠近泛金光排斥的虹彩晶体；④ **`04 守护素数`**：2,200 星自定义 GLSL 呼吸乌兰星云 + 黄金螺旋丝线 + 双浑天仪环 + 体积感金光锁定锥；⑤ **`05 典籍续做`**：真正拱起的曲面书页 + 3D 挤出倒角黄铜符号雕塑 + 三重星盘环。调整桌面 `camera.z=6.35` / `stagePivot.x=1.62` 与移动端 `camera.z=8.2` 释放完整留白。
- **美术馆精装图录排版**（`story.js`、`story.css`）：新增巨幅极淡衬线水印层（`01`–`05` 与 `ζ(s)` / `Re = ½` / `Δt` / `p ∈ ℙ` / `∞`）、发丝线拉丁坐标眉标、高反差衬线主标题与遮罩逐行浮现动效（`cubic-bezier(.16,1,.3,1)`，兼容 `prefers-reduced-motion`），以及第 03/05 幕无框罗马序号（`I / II / III`）发丝底线目录。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**45,998,907 字节**，SHA-256 `288531c076811215e31944ea90c0ab6b3fc07203e37a23856616bb473631f979`（归档于 `.local/acceptance/ipad-awwwards-3d-upgrade/`，共 14 个文件：13 张截图 + `verify-results.json`）。
  - 实际检查：`node --check`（`story.js`）通过；`npm test`（**109 pass, 0 fail**）；`npm run validate`（**passed**，`baseline: v1.4.5`）；全部 3 套 Playwright 全绿（`verify-ipad-2d.cjs` **13 张截图**、`canvasW: 1286, canvasH: 822`、`outsideHit: DIV.ipad-stage-backdrop`、`scrollH: 900`、`mobile overflowX: false`、`noWebglFallback` 完整；`verify-clean-copy.cjs` **22 视图 0 命中**；`verify-planetarium.cjs` **9 张截图全绿**；均 `0 consoleErrors / 0 pageErrors / 0 badHttp / 0 externalRequests`）。已通过 `read_file` 人工复核全部关键帧（`01`–`07`、`10`、`11`）。以上改动已随 `9f67da6` 提交并推送至 `origin/main`。
- **未做（不升级为已通过）**：在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-23 纯小白最后一公里打磨（9 项审计闭环，本地工作树，待预览与提交）

基于 `9f67da6` 后的纯小白全链路体检，一次性修复全部 9 项 P0/P1/P2 体验断层（仅改 `presentation/unified/{app.js,explorable.js,story.js,story.css,page.html}` 与 `tests/story-presentation.test.mjs`，不碰 `data/`、`catalog.json`、`catalog-resources.mjs`、`scene.js`、`stage-fx.js` 与历史验收报告）：

- **P0 — 弹窗直给中文与可听反馈**（`app.js`、`explorable.js`、`tests/story-presentation.test.mjs`）：① `计算机怎么验证明（5 条声明）` 默认展开全部 5 条中文人话卡片，全英文原阅读器与 Lean 源码收进可折叠区；② `素数声波` 默认从 `K=10` 起步（一眼看到波浪踩中素数阶梯），将 `▶ 听素数节拍` 与 `⚠️ 推偏 1 个零点看看` 提到图表上方首屏，精简图例去掉裸露 `ψ(x)`。
- **P0 — 移动端导航、3D 标注与 `ζ` 字形**（`story.js`、`story.css`）：① `390×844` 手机端底部章节轨切换短标签（`声波 / 真相 / 实验 / 素数 / 典籍 ｜ 资料 39`），一屏完整露出 5 幕与资料库且零横溢；② 第 02 幕 3D 折射棱柱顶部新增 `0 / 1/2 / >7/8 / 1` 高清悬浮角标（随 Tab 放大高亮、日夜自适应且无重叠）；③ 重绘第 05 幕 3D 挤出倒角黄铜 **`ζ`** 标准斜体衬线轮廓（不再像 `S`）。
- **P1/P2 — 入口可发现性、对比度与人话打磨**（`page.html`、`app.js`、`story.js`）：① 放大 3D 迷你 iPad 按钮至 `38×25px` 并加两次轻呼吸微动（保留零文字，桌前圆点改为 `拿起桌上的 iPad`）；② `7/8 排雷图` 标注改为 `占右半边 1/4（25%）` 与大白话坐标轴；③ 提高星象剧场深夜未选中卡片副标题对比度；④ iPad 眉标与 `拖拽旋转 · 滚轮翻页` 全中文化，补足 `非平凡零点` / `Lean` 括注及短片悬停提示。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**46,002,787 字节**，SHA-256 `342a2c515de42fa0022875825a377ffd768ad043d09c0af6f3179bd92cd56c5c`（归档于 `.local/acceptance/beginner-last-mile/`，共 17 个文件：16 张截图 + `verify-results.json`）。
  - 实际检查：`node --check`（`app.js` / `explorable.js` / `story.js`）通过；`npm test`（**109 pass, 0 fail**）；`npm run validate`（**passed**，`baseline: v1.4.5`）；初版完整构建（`46,002,790` 字节，`4368f0b5...`）已通过全部 3 套 Playwright（`verify-ipad-2d` 13 张、`verify-clean-copy` 22 视图 0 命中、`verify-planetarium` 9 张，零报错）；微调 `>7/8` 与 `1` 角标间距后的终版构建已通过 `npm test`（109/109）、`npm run validate` 与 `verify-ipad-2d.cjs`（13 张截图全绿、`0 consoleErrors / 0 pageErrors / 0 badHttp / 0 externalRequests`）。已通过 `read_file` 人工复核全部 10 张关键变更截图（含终版 `02-ipad-ch02-truth-day.png`、`03-ipad-ch02-truth-night.png`）。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-23 iPad 3D 雕塑展台全宽度多端响应式适配（本地工作树，待预览与提交）

针对用户反馈“平面界面对不同宽度浏览器屏幕适配有点问题”，经 6 视口基线排查确认 4 类根因（`880×720` CSS/JS 断点错位、固定 `camera.z` 导致 `1920×1080`/`1024×768`/`390×844` 3D 视锥裁切与撞字、`390×844` 第 02 幕文案压住棱柱、`768×1024` 过早折叠底轨与矮屏拥挤），仅改 `presentation/unified/{story.js,story.css}`（不碰 `data/`、`catalog.json`、`scene.js`、`app.js`、`page.html`、`explorable.js`、`stage-fx.js`、`tests/` 与历史验收报告）：

- **容器感知统一断点 + 解析式安全框 3D 相机取景**（`story.js`）：新增 `syncLayoutClasses(rect)` 基于 `.ipad-screen` 实测宽高与宽高比同步切换 `is-stacked` / `is-compact-w` / `is-short-h` / `is-mid-rail` / `is-phone-rail`；新增 `getSafeBox(rect)` 实测顶栏/底轨/文案边界，在 `createIpadSculptureStage` 内固定 `cameraZ = 6.6`、`camera.position.y = 0` 并按 `fov` 与 `aspect` 精确反算 `pivotBaseX`/`pivotBaseY`/`baseScale`（同步绑定 `window resize` 与切换章节后的 `requestAnimationFrame` 重算，确保 3D 雕塑在任何宽高比下始终居中留白、不撞字、不裁边）。
- **多档位自适应排版与三档底部章节轨**（`story.css`）：① **宽屏（`≥880px`）** 保留精装图录比例与带序号全称底轨（`.ipad-device` 上限微扩至 `1340×852`，文案列 `min(41.5%, 456px)`）；② **中屏（`scrW < 1040px && !is-stacked`）** 适度收紧字号/边距并隐藏角标提示避免撞底轨；③ **矮屏（`scrH < 690px && !is-stacked`）** 收紧纵向间距并保留滚动兜底；④ **三档底轨** 在 `560–879px`（`880×720`、`768×1024`）隐藏序号保留 4 字全称，在 `<560px` 切换短标签（`声波 / 真相 / 实验 / 素数 / 典籍 ｜ 资料 39`）；⑤ **竖屏/窄屏堆叠态（`scrW < 780 || aspect < 1.08`）** 用 `margin-top: var(--ip-stack-stage-h)` 将文案严格隔离在 3D 雕塑下方独立滚动带，彻底杜绝高章节文字侵入雕塑。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**46,009,888 字节**，SHA-256 `82bb9172df00a2daa5fa6076f78ff08eb0f7e9f14b8d04e4981f0d081260e603`（截图与 `report.json` 归档于 `.local/acceptance/ipad-responsive-matrix/`）。
  - 实际检查：`node --check presentation/unified/story.js` 通过；`npm test`（**109 pass, 0 fail**）；`npm run validate`（**passed**，`baseline: v1.4.5`）；3 套既有 Playwright 全绿（`verify-ipad-2d.cjs` **13 张截图**、`verify-clean-copy.cjs` **22 视图 0 命中**、`verify-planetarium.cjs` **9 张截图全绿**，均 0 错误）。新增 `verify-ipad-responsive.cjs` 覆盖 **8 视口 × 4 幕（32 组）**（`1920×1080`、`1440×900`、`1280×720`、`1280×620`、`1024×768`、`880×720`、`768×1024`、`390×844`）：**0 真实重叠**（`topOverlap`、`edBottom > railTop - 2`、`railScrollClipped`、`hintOverlapsRail`、`docOverflowX` 全为 false，最小文案-底轨净空 `28px`；`heroBottom - railTop` 在部分非堆叠视口出现 1–2px 透视倾斜子像素包围盒偏差，不影响实际排版）、**5 步动态缩放** 类名切换全对、**4 视口虚化教室叠加态**（`1440×900`、`1024×768`、`880×720`、`390×844`）全通过、0 控制台/页面报错；已通过 `read_file` 人工复核全部 19 张截图（含各宽度的 Ch 01 / Ch 02 及叠加态）。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-23 iPad 3D 展台「建筑石材展台 + 体积聚光束画廊」升级（方案 A，本地工作树，待预览与提交）

参考 [mesh3d.gallery](https://mesh3d.gallery/) 精选的 *The Extraordinary Lab*（GQ × AP / Immersive Garden）× *Status Co.* × *Bricelab* 视觉语言，按用户拍板的**方案 A（同步 3D 教室昼夜，双套均升级）**，仅改 `presentation/unified/{story.js,story.css}`（不碰 `data/`、`catalog.json`、`scene.js`、`app.js`、`page.html`、`explorable.js`、`stage-fx.js`、`tests/` 与历史验收报告）：

- **双层建筑阶梯圆台（Plinth）+ 径向渐隐微刻展厅地坪**（`story.js`）：移除原扁平椭圆阴影，新建 `plinthGroup`（上层斜切石材圆盘 + 下层阶梯底座 + 拉丝黄铜边环 + 24 枚钟表刻度），内嵌自定义 GLSL 章节色发光凹环（`plinthRingMat`）；下方 `galleryFloor` 用 GLSL 同心弧与十字基准线并在 `r = 0.49` 前平滑归零透明，彻底消除硬边；竖屏堆叠态（`768×1024`、`390×844`）自动施加 `plinthGroup.rotation.x = 0.34` 轻仰角，避免仰视露出圆台底面。
- **自定义 GLSL 顶射体积聚光束 + 高反差光学材质**（`story.js`、`story.css`）：新增 `spotBeam`（Fresnel 柔边衰减 + 纵向衰减 + 微尘 shimmer，随指针轻幅偏转追光）；日间为 *Status Co.* 暖石灰采光展厅（`#EEEAE1 → #DCD5C7`）配高反差烟熏松绿折射玻璃（`#CBE0D6` + 暗铜棱线，解决浅底发灰），夜间为 *The Extraordinary Lab* 深曜石暗厅（`#101518 → #050709`）配标志性暖象牙哑光石材圆台与香槟金聚光束。
- **展台阻尼轻转切幕 + 极简美术馆细节**（`story.js`、`story.css`）：切换第 01–05 幕触发圆台 `±28.8°` 阻尼旋转、顶灯呼吸与新雕塑微距浮升；右侧展位新增 4 枚发丝线准星角标（`top: 96px` 避让无 WebGL 提示横幅），底轨下方新增 `2px` 章节进度滑条。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**46,020,534 字节**，SHA-256 `9d8782ea6110008412c6728b768666124f0e9b7b24e172cd09b734f3a395eff5`（归档于 `.local/acceptance/ipad-plinth-gallery/`，共 17 个文件：15 张截图 + 2 份 JSON 报告）。
  - 实际检查：`node --check presentation/unified/story.js` 通过；`npm test`（**109 pass, 0 fail**）；`npm run validate`（**passed**，`baseline: v1.4.5`）；初版完整构建（`46,020,475` 字节，SHA-256 `2931be7ed7643d690b143b1bfdf1d131e3023b33651ab00a10e9e2f392bd1efb`）已通过全部 4 套 Playwright（`verify-ipad-2d` 13 张、`verify-clean-copy` 22 视图 0 命中、`verify-planetarium` 9 张、`verify-ipad-responsive` 32 组矩阵 / 5 步动态缩放 / 4 视口叠加全绿，均 0 错误）；竖屏展台仰角与准星顶距微调后的终版构建已通过 `npm test`（109/109）、`npm run validate`、`verify-ipad-2d.cjs`（13 张截图全绿）与 `verify-ipad-responsive.cjs`（32 组矩阵 / 5 步缩放 / 4 视口叠加全绿，0 错误）。已通过 `read_file` 人工复核日/夜核心帧（`01`–`06`）、6 视口响应式截图（`1920×1080`、`1280×620`、`1024×768`、`880×720`、`768×1024`、`390×844`）及无 WebGL 回退帧。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-24 3D 教室控制台底部收拢与 iPad 双向空间联动（本地工作树，待预览与提交）

按用户要求将 3D 教室散落在顶中、右上、右侧边与底中的控件全部收拢到底部并与 iPad 展台建立一致视觉与双向联动，仅改 `presentation/unified/{page.html,app.js}`（不碰 `data/`、`catalog.json`、`scene.js`、`story.js`、`story.css`、`explorable.js`、`stage-fx.js`、`tests/` 与历史验收报告）：

- **极简顶栏 + 移除冗余侧边浮标**（`page.html`、`app.js`）：清空顶中 `#boardDeckSwitch`、永久隐藏右侧 `#eastWallCue`；左上角换装与 iPad 同源的圆角方标 `ζ`（`28×28px`），远离全景时仅显示轻量 `⌂ 全景`；右上角仅保留 1 枚 `38×38px` 圆形 `☀/☾` 主题钮（`#moodToggle`），与 iPad 的 `#storyMoodBtn` 像素级对齐。
- **底部一体化三段式毛玻璃胶囊底栏 + `2px` 黄铜进度条**（`page.html`、`app.js`）：将 `#switchToEditorial`（零文字 3D 迷你 iPad）、`01 入门黑板`–`05 书架研究`、`✦ 导游`（`#exploreModeBtn`）与动态计数的 `全部资料 39`（`#catalogToggle`）收束进同一颗 `#spatialRail` 胶囊并配下方 `2px` 滑动黄铜进度条（`--cr-prog: 0..4`）；`#boardDeckSwitch` 转为底栏上方上下文轻副条（仅在 `01 入门黑板` 站显示）；昼夜玻璃质感与三档响应式（`≥1121px` / `≤1120px` / `≤680px`）与 iPad 对齐；首屏安静欢迎态与 3 分钟导游态将底栏自动收拢为角落单枚迷你 iPad 入口（不遮挡卡片）。
- **3D 教室 ↔ iPad 双向空间联动**（`app.js`）：新增 `actForClassroomState()` 与 `stationForIpadAct()`——拿起 iPad 时直达对应章节（`02 实验台 → Ch 03`、`03 地形证明 / 7/8 前沿黑板 → Ch 02`、`05 书架研究 → Ch 05`、`01 黑板 / 04 短片 → Ch 01`）；放下 iPad 时平滑推镜至对应 3D 展位并同步底栏高亮与进度条，不强制弹窗干扰视野。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**46,026,582 字节**，SHA-256 `6981a10a7167f429674584e17bd495b3be2abcdde46821cb0c93d5f1b591fa3c`（截图与 `report.json` 归档于 `.local/acceptance/classroom-unified-dock/`）。
  - 实际检查：`node --check presentation/unified/app.js` 通过；`npm test`（**109 pass, 0 fail**）；`npm run validate`（**passed**，`baseline: v1.4.5`）；全部 5 套 Playwright 退出码 `0`（新增 `verify-classroom-dock.cjs` 覆盖冷静首屏、日/夜探索底栏、`02 实验台` 副条自动隐藏、3D→iPad 对位 `Ch 03`、iPad `Ch 05`→3D 书架回位、`880×720` 与 `390×844` 零溢出；既有 `verify-ipad-2d` 13 张、`verify-clean-copy` 22 视图 0 命中、`verify-planetarium` 9 张、`verify-ipad-responsive` 32 组矩阵 / 5 步缩放 / 4 视口叠加全绿，均 0 错误）。已通过 `read_file` 人工复核全部 8 张截图。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-24 教室原生「黑板松绿 × 拉丝黄铜」空间控制台 + 右下角第一人称实体 iPad Pro（方案 A，本地工作树，待预览与提交）

按用户反馈“白色网页底栏与 3D 教室材质脱节、底栏里硬塞小 iPad 图标重复且违和”，按选定方案 A 重构 3D 教室外框 UI 与 iPad 入口（仅改 `presentation/unified/{scene.js,page.html,app.js}`，不碰 `data/`、`catalog.json`、`story.js`、`story.css`、`explorable.js`、`stage-fx.js`、`tests/` 与历史验收报告）：

- **唯一实体 iPad 入口 + 实时预览屏**（`scene.js`、`page.html`、`app.js`）：隐藏远处课桌上的重复平板（`deskIpadGroup` / `deskIpadTablet` 设为 `visible = false` 并移出射线点击组，保留导出 API 与隐藏 DOM 锚点 `#pin-desk-ipad`）；将 `#switchToEditorial` 独立塑造成右下角前景斜搁的深空黑钛金属 iPad Pro（`184×128px`、顶部珍珠白 Apple Pencil、3D 俯仰透视与桌影，悬停抬升并浮现 `点击拿起 iPad`，点击直接拿起；抽屉打开时自动轻退隐藏；手机 `390×844` 自动移至 `top: 54px; right: 10px` 避开底部黑板副条）；内嵌 `<canvas id="deskIpadPreviewCanvas">`（零 DOM 文本）通过 `renderDeskIpadPreview()` 实时同步当前 3D 展位对应章节与昼夜氛围。
- **教室原生材质与三区减法布局**（`page.html`、`app.js`）：顶栏、底左静谧工具（`✦ 星象剧场` / `资料 39`）、底中纯粹 5 站空间标尺（`421px` 宽：`01 黑板`–`05 书架`）与上下文黑板副条统一采用教室黑板深松绿磨砂（`rgba(20,42,33,.84)`）+ `1px` 拉丝黄铜细边 + 暖粉笔白字（深夜切换深曜石 + 香槟金）；保留 `2px` 滑动黄铜进度条与完整 3D ↔ iPad 双向对位联动。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**46,033,866 字节**，SHA-256 `08b56c7c40566781a937347f99cef54366d447254d12150258821453b8679e76`（截图与 `report.json` 归档于 `.local/acceptance/classroom-unified-dock/`）。
  - 实际检查：`node --check`（`scene.js` / `app.js`）通过；`npm test`（**109 pass, 0 fail**）；`npm run validate`（**passed**，`baseline: v1.4.5`）；初版构建（`46,033,857` 字节，SHA-256 `611b1b32a855e85df47dace25c9976d5dcacca64c3d50c0a2069e15362ea0639`）已通过全部 5 套 Playwright（`verify-classroom-dock` 8 张、`verify-ipad-2d` 13 张、`verify-clean-copy` 22 视图 0 命中、`verify-planetarium` 9 张、`verify-ipad-responsive` 32 组矩阵 / 5 步缩放 / 4 视口叠加，均 0 错误）；手机端 iPad 位置微调后的终版构建复跑通过 `npm test`（109/109）、`npm run validate` 与 `verify-classroom-dock.cjs`（8 张全绿零重叠）。已通过 `read_file` 人工复核全部 8 张截图（含修正后 `07-classroom-dock-390x844.png`）。以上改动（含前序 3 轮）已提交并推送至 `origin/main`（**`9a1c065`**）。
- **未做（不升级为已通过）**：在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-24 统一品牌名 `黎曼猜想.science` + 首屏欢迎铭牌教室原生化（本地工作树，待预览与提交）

在推送 `9a1c065` 后，按用户反馈“首屏指引框有点违和、品牌名改为 `黎曼猜想.science`”，仅改 `presentation/unified/{page.html,app.js,story.js}` 与 `tests/story-presentation.test.mjs`（不碰 `data/`、`catalog.json`、`scene.js`、`story.css`、`explorable.js`、`stage-fx.js` 与历史验收报告）：

- **品牌统一为 `黎曼猜想.science`**（`page.html`、`app.js`、`story.js`、`tests/story-presentation.test.mjs`）：更新页面 `<title>`、3D 教室左上标牌、iPad 顶栏字标与对应单元测试断言，移除 `黎曼猜想 · 3D 教室`。
- **首屏欢迎铭牌 `#welcomeRibbon` 教室原生化**（`page.html`）：替换原亮白营销风大卡片，改用与教室黑板、空间标尺、桌前铭牌完全同源的 **「黑板松绿 × 拉丝黄铜」博物馆欢迎铭牌**（`min(500px)` 紧凑圆角矩形、`rgba(20,42,33,.88)` 磨砂 + `1px` 黄铜边线 + 拉丝黄铜渐变主按钮 `✦ 3 分钟星象之旅` + `▶ 65 秒动画` + `自己逛`），精简眉标与导语为 `1859 — 2026 · 跨越 167 年的素数之谜` / `关灯走进 3 分钟星象之旅，看懂素数节拍与 2026 热点真相。`。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**46,033,988 字节**，SHA-256 `0c264c27c37c3fbdbfc954c2bd49f17a7a4225b7954262e91e2af195ba6b45e2`。
  - 实际检查：`node --check`（`app.js` / `story.js`）通过；`npm test`（**109 pass, 0 fail**）；`npm run validate`（**passed**，`baseline: v1.4.5`）；全部 5 套 Playwright 退出码 `0`（`verify-classroom-dock` 8 张、`verify-ipad-2d` 13 张、`verify-clean-copy` 22 视图 0 命中、`verify-planetarium` 9 张、`verify-ipad-responsive` 32 组矩阵 / 5 步缩放 / 4 视口叠加，均 0 控制台/页面报错）。已通过 `read_file` 人工复核 4 张核心截图（`08-classroom-calm-landing.png`、`01-classroom-explore-day-1440.png`、`07-classroom-dock-390x844.png`、`01-ipad-ch01-wave-day.png`）。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送本轮改动；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。


## 2026-12-24 iPad 平面版「田野笔记画廊」工艺升级：顶部悬浮 Dock + 帧单位缩放 + 夹层景深 + 程序化音叉草甸（本地工作树，待预览与提交）

在 `783cc47` 之后，按用户要求研究 [MengTo/sylva](https://github.com/MengTo/sylva) 的品质实现方法与网站导航思路（该仓库声明不授予代码、设计、美术复用许可，本轮**只借鉴技术思路，代码、着色器、图形与文案全部原创**，沿用本项目石灰岩象牙 / 深松绿 / 黄铜 / 赤陶配色与系统中文字体），仅改 `presentation/unified/{story.js,story.css,app.js}`（`app.js` 只改 `renderDeskIpadPreview()`；不碰 `data/`、`catalog.json`、`scene.js`、`explorable.js`、`stage-fx.js`、`tests/` 与历史验收报告）：

- **第一步 · 顶部悬浮 Dock 与统一光照**：底部章节轨改为顶部居中深松绿 Dock（黄铜 `ζ` 标 → 回到开头、5 个细线图标章节、`资料 39 ↗`），弹簧物理邻近放大且向下生长、键盘聚焦同样放大、粗指针 / 减弱动效时关闭；当前章节穿上卡片纸色；点击触发 DOM 黄铜火花与 3D 展台测绘脉冲 + 花粉迸发；Dock、卡片和主按钮带随指针转向的黄铜描边高光（锥形渐变遮罩到边框，无 `backdrop-filter`）。屏幕背景改为近乎平的亮空气 + 一束跟随展台投影的地面光池 + 细颗粒，3D 场景加入朝亮空气（而非黑色）消散的空气透视雾。
- **夹层景深与入场编排**：图层顺序为「背景 / 光池 → 右侧田野笔记卡（书脊「图版 · 0N」、标签、标题、正文、圆形旋钮）→ 透明 3D 画布 → 左侧编辑排版 → Dock」；画布不接收指针，拖拽旋转改由整块屏幕表面处理，卡片照常可点。全局分层指针视差；标题逐字轻体浮现（按逗号分词不拆行）、卡片裁切揭幕 + 阶梯黄铜扫描线、统计数字分段上浮、Dock 依次落位。
- **第二步 · 帧单位缩放与程序化微结构**：`--u` = 1316×828 设计帧的一个单位，桌面所有尺寸随 `--u` 等比缩放，雕塑取景区由文案右缘与卡片左缘实测反算；`宽 < 900px` 或宽高比 `< 1.08` 切换为纵向单列（标题行 + Dock 行 + 雕塑带 + 可滚动内容列，`< 560px` Dock 只留图标）。展台上新增种子化（1859）实例化「音叉草甸」（桌面 1,500 根 / 小屏 700 根，单次绘制），GPU 内完成生长、摆动、指针拨开与测绘脉冲梳理；指针掠过时留下花粉轨迹。
- **内容**：左侧每章两项大号轻体统计（如 `½ 零点都该站的那条红线`、`7/8 外部论文声明的边界 / 25% 右半边被推进的部分`、守护素数章节实时显示输入数字与最近素数）；第 01 章卡片附原创「两条波叠成素数台阶」线稿；第 04 章导语改为「中间的星环」以匹配新构图。所有原有入口、`7/8 这条线本身不在结论之内`、`本项目没有复核`、`有限计算不证明定理` 保持不变。
- **桌面实体 iPad 预览**（`app.js`）：右下角预览画布同步为新构图（顶部 Dock + 当前章节纸色段、轻体两行标题、底部统计、中央展台与草甸、右侧纸卡）。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**46,080,329 字节**，SHA-256 `b7bf663cb3cd2a19149e9da76a6eb2cde78b7c829b7948f35c5167fe0c1e1905`。
  - 实际检查：`node --check`（`story.js` / `app.js`）通过；`npm test`（**109 pass, 0 fail**）；`npm run validate`（**passed**，`baseline: v1.4.5`）；Playwright `verify-classroom-dock`、`verify-ipad-2d`（13 张，含无 WebGL 回退）、`verify-clean-copy`（22 视图 0 命中）、`verify-planetarium`（9 张）退出码 `0` 且 0 控制台/页面报错；新版式矩阵 `shoot-sylva`（8 视口 × 5 章共 41 组：Dock 与字标/按钮、文案与卡片/统计/页码、元素出屏、横向溢出）**0 问题**，Dock 放大实测中心项 `--m≈0.96`；帧率 1440×900 **60.1 fps**、1920×1080 **60.1 fps**（基线 60.3 / 60.1，最差帧 16.8ms 不变）。证据位于 `.local/acceptance/ipad-sylva-craft/`（`fps-*.json`、`layout-report.json`、`shots/`），已用 `read_file` 人工复核 1440 日/夜、1280×620、1024×768、768×1024、390×844、无 WebGL 与弹窗截图。
  - 旧 `verify-ipad-responsive` 脚本针对已移除的底部轨元素（`.ipad-rail-wrap`、`.ipad-sculpture-hint`），本轮未再运行，由上面的新版式矩阵替代。
- **未做（不升级为已通过）**：用户本人上手预览与确认提交/推送；真实触屏设备手感；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解影片重制；Lean / Comparator 复核；GitHub Release。


## 2026-12-24 全站平面内容统一为「田野笔记」设计系统（方案 A，本地工作树，待预览与提交）

按用户反馈“实验台、地形证明、书架等点击后的平面展示与 iPad 平面版割裂，希望体验统一”，选定并完整落地 **方案 A**（保留 3D 教室左看实物、右控联动优势，全站平面容器统一到 iPad 的田野笔记语言，且 iPad 内打开不跳出屏幕）。仅改 `presentation/unified/{page.html,story.js,app.js,story.css}`（不碰 `data/`、`catalog.json`、`scene.js`、`explorable.js`、`stage-fx.js`、`tests/` 与历史验收报告）：

- **统一容器外壳 `.fn-sheet`**（`page.html` / `story.css` / `app.js`）：`#focusDrawer`（教室伴随侧栏 / 全屏宽版 / iPad 内页）与 `#catalogDrawer`（资料库）均换装温润纸底（日 `#FBF9F4` / 夜 `#F2EEE4` 配黄铜环境光晕）、带两颗黄铜铆点的左侧竖排书脊（按内容动态显示 `讲义 · 0N`、`实验 · 02`、`地形 · 03`、`放映 · 04`、`书架 · 05`、`典籍 · 05`、`典藏 · 39`）、赤陶/松绿/黄铜圆点无框眉标、轻体大标题（`font-weight: 300`）、极简圆形 SVG 放大/关闭钮、随指针转向的黄铜描边高光及阶梯黄铜扫描线入场动画（`prefers-reduced-motion` 下关闭）。
- **iPad 内打开不跳出边框**（`story.js` / `app.js` / `story.css`）：在 iPad 模式下打开任何详情或资料库时，自动将钛金属边框倾斜与视差归零，实测 `.ipad-screen` 区域写入 `--ip-scr-*`，将遮罩与展页同心内嵌在屏幕内部（桌面留 `12px` 内边距与 `20px` 圆角，移动端贴边圆角一致）；并在 `#focusDrawer` 与 `#catalogDrawer` 顶部显示 `← 回到 0N 章节` 返回条。
- **内页组件去方框统一**（`story.css`）：所有分段切换与筛选器（`.seg-control` / `.sub-tabs` / `.tier-switch` / `.cc-media-switch` / `.st-seg` / `.quest-tier-tabs` / `.dir-quick-tabs` / `.pill-strip`）统一为透明底细线胶囊配松绿实心选中态；精度实验台与统计读数去掉嵌套白框改用发丝横线与轻体大数字（`font-weight: 200`）；滑块统一为 `2px` 细轨圆钮；资料库、书架推荐与任务卡统一为发丝底线列表配悬停微移；资料库搜索框改为胶囊圆角；侧栏模式下正文/图集说明/外链卡去掉双层边框直接排在纸面上；手机底部抽屉增加居中黄铜把手。
- **视觉复核中顺手修复的 2 处细节**：① `resolveFocusSpineLabel()` 补齐 `item.kind === 'experiment'`，使「高精度算零点实验」与「前 100 个零点音阶尺」正确显示 `实验 · 02`（不再落入 `典籍 · 05`）；② `.fn-sheet .dir-group-title > span:first-child { margin-right: auto; }` 修复资料库分组标题在圆点伪元素下被居中的问题。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**46,106,341 字节**，SHA-256 `4bbd25b6b24ba8e9564e7a67ba1e8f76543be9c8aee36efe8c11a6fef902c104`。
  - 实际检查：`node --check`（`app.js` / `story.js`）通过；`npm test`（**109 pass, 0 fail**）；`npm run validate`（**passed**，`baseline: v1.4.5`）；Playwright `verify-unified-sheets`（教室日/夜实验台、放大、地形证明、书架、资料库，iPad 内日/夜详情与资料库，手机教室底栏与 iPad 内页 — 全部 `inside: true`、`issues: []`、0 报错）、`verify-classroom-dock`、`verify-ipad-2d`、`verify-clean-copy`（22 视图 0 命中）、`verify-planetarium`、`shoot-sylva`（41 组版式矩阵 0 问题）全部通过；帧率 `1440×900` **60.3 fps** / `1920×1080` **60.3 fps**（最差帧 `16.8ms`）。已通过 `read_file` 人工复核 `.local/acceptance/unified-field-note-sheets/` 下全部 11 张核心截图。
  - 注：旧脚本 `verify-opened-pages.cjs` 第 169 行直接测量 `#proofFrame` 高度，因前序轮次已将英文原版 Lean `iframe` 默认收进 `<details class="lean-zh-fold">`（中文卡片默认展开），该断言按旧结构报 `frameHeight: 152`，非本轮回归。
- **未做（不升级为已通过）**：用户本人预览确认与提交/推送本轮改动；真实触屏设备手感；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解短片重制；Lean / Comparator 复核；GitHub Release。


## 2026-12-24 3D 教室与 iPad 全链路三层统一：同一套 5 章主轴 + 顶部悬浮 Dock + 状态无缝接力 + 现代数学美术馆光色（本地工作树，待预览与提交）

在推送 `1276479` 之后，按用户指令“全做完”，一次性落地全部 3 层协调统一方案。仅改 `presentation/unified/{page.html,story.js,app.js,story.css,scene.js,stage-fx.js}`（不碰 `data/`、`catalog.json`、`explorable.js`、`tests/` 与历史验收报告）：

- **第一层 · 同一套 5 章主轴 + 顶部居中悬浮 Dock**（`page.html` / `app.js` / `story.css`）：
  - 废除“家具名 vs 故事名”双套心智，`STATION_ORDER` 改为 `['overview', 'surface-proof', 'labs', 'planetarium', 'shelf']`，与 iPad `01–05` 严格 1:1 对应：**`01 声波`（黑板+声波/短片）、`02 真相`（7/8 专题+3D 地形）、`03 实验`（高精度台+百点音阶尺）、`04 素数`（直连 3D 星象剧场与守护素数）、`05 典籍`（书架+证明终端+AI 续做）**。
  - 3D 教室启用与 iPad 同位置、同细线 SVG 图标、同深松绿×纸色激活态、弹簧邻近放大（向下生长）、随指针转向黄铜描边高光及点击黄铜火花的顶部悬浮 Dock（`#spatialRail.cr-dock`，包含黄铜 `ζ` 标回全景、5 章与 `资料 39 ↗`），移除旧底部 5 站栏并隐藏左下角散落工具栏（保留 `#exploreModeBtn` 隐藏节点兼容测试）。教室与 iPad 切换时顶部导航原地不动。
  - 书脊标签同步对齐为统一编号：`声波 · 01`、`真相 · 02`、`实验 · 03`、`典籍 · 05`、`典藏 · 39`。
- **第二层 · 双向状态同步与展页无缝接力**（`story.js` / `app.js` / `page.html`）：
  - 新增 `storyDriver.setPrimeNumber(raw)` 与 `svc.onPrimeChange`，实现守护素数在 3D 星象剧场与 iPad 第 04 章之间双向同步（实测 iPad 锁定 `19980520 → 19980511` 放下后直接落入 3D 星象剧场并已锁定 `19980511`）。
  - 教室右上角新增 `#topIpadToggle`，右侧田野笔记卡顶栏新增 `#openInIpadBtn`，点击后连同当前章节及正在阅读的笔记/资料库一起无缝转入举起的 iPad 屏幕内（`pickupIpad({ handoffCurrentSheet: true })`）。
- **第三层 · 3D 教室「现代数学美术馆」光色重调**（`scene.js` / `stage-fx.js`）：
  - 不重建 3D 几何，通过 `applyMuseumMaterialTone` 调校 `classroom.glb` 材质：`Limewash` 墙面调至石灰岩象牙 `#EDE8DE`、`Quarter-sawn oak` 降饱和至 `#CBC3B6`、`Oiled walnut` 沉稳为烟熏胡桃 `#2A231E`、`Honed terrazzo` 提亮为 `#DDD7CC`、`Brushed bronze` 调为拉丝黄铜 `#B88E46`、`Olive upholstery` 沉稳为深松绿 `#1E3A31`、`Diffuser` 改为柔暖洗墙白 `#FFF4DC`；同步重调 3 处程序化木纹、日光/夜间背景色（`#E7E2D7` / `#101518`）与 `stage-fx.js` HDR IBL 反射卡（`stage-fx.js` 35,658 字节，符合 35 KB 预算）。
- **验证中顺手修复的 3 处细节**：① 教室顶栏 Dock 改用 `data-cr-ch`（避免与 iPad `[data-chapter]` 重名干扰点击）；② 所有教室端 `#focusDrawer` / `#catalogDrawer` 定位规则补齐 `:not(.mode-story)`（防止在 live-underlay 举起 iPad 期间覆盖 `#catalogDrawer` 居中定位）；③ `≤680px` 手机端将右下角迷你 iPad 抬升至 `bottom: 64px` 彻底避开 `#boardDeckSwitch`。
- **构建产物与本机验证**：
  - 本地产物：`.local/build/presentation.html`，**46,128,920 字节**，SHA-256 `e40a7c94bbebdf7a43bb1b65cd896e9a505e0b2f07998ccd019ff6aae807d4b4`。
  - 实际检查：`node --check`（`app.js` / `story.js` / `scene.js` / `stage-fx.js`）通过；`npm test`（**109 pass, 0 fail**）；`npm run validate`（**passed**，`baseline: v1.4.5`）；Playwright `verify-unified-museum`（美术馆日/夜、顶部 Dock 放大、`03 实验` 侧栏 → iPad 无缝接力、iPad `19980520` 守护素数回传 3D 星象剧场、切 `05 典籍` 退出星象回日间、`880×720` 与 `390×844` 零重叠零溢出）、`verify-unified-sheets`、`verify-ipad-2d`、`verify-clean-copy`（22 视图 0 命中）、`verify-planetarium`、`shoot-sylva`（41 组版式矩阵 0 问题）全部通过零报错；帧率 `1440×900` / `1920×1080` 稳定 **60.3–60.4 fps**（最差帧 `16.8ms`）。已通过 `read_file` 人工复核 `.local/acceptance/unified-museum-experience/` 下全部 8 张截图。
- **未做（不升级为已通过）**：用户本人预览确认与提交/推送本轮改动；真实触屏设备手感；在 Open-Science 1.4.5 真实可写会话内重新构建发布、原生导出与再导入验收；`introduction.html`（1.4.5 附件）；讲解短片重制；Lean / Comparator 复核；GitHub Release。

## 2026-12-24 两轮 Orca 展示层试跑合入本机 main

原工作树 8 个文件与快照 `2c3af19` 完全一致。已快进合入该快照、第一轮 `d96c559`（互动入口、资料检索与侧栏布局）和第二轮 `d347519`（教室与 iPad 章节对应、放映体验及返修）。未推送 GitHub。

第二轮首审要求修复。返修后留下 33 张复验截图及数据，认证服务中断，管家未给出最终验收结论。原始记录保留在本机 riemann-trial-1224-r2 工作区的 `.local/trial-result/`，不回填旧记录。

合入后在干净提交 `d347519` 执行 npm test（112/112）、npm run validate（通过）及本地构建。新预览 `.local/merged-d347519/presentation.html` 的 SHA-256 为 `2e44f252392120be431c2509d0acfa473b25fc9c8946c080b1583184c4011fe4`，构建清单中 28 份源码与第二轮返修版一致。未重跑浏览器全量验收、原生包生命周期或证明核验。

## 2026-12-25 《临界线 · The Critical Line》开场世界（本地工作树，待用户预览与提交）

`presentation.html` 的裸地址现在先进入一个实时 3D 开场世界，再穿过海上的亮窗进入原教室。新代码在 `presentation/unified/critical-line.js`（172,772 字节），构建脚本已登记源码与 `/*CRITICAL*/` 插槽。`data/`、历史验收记录和 `stage-fx.js`（35,658 字节）未改。

- **数据来源**：100 盏灯读页面内嵌的 `zeros.csv`，纵深等于 24·γ；25 级石阶由 `computeExactPsi` 现算；100 道桥是显式公式各零点的项，展开时共用同一倍率；海面地形为浏览器现算的 log(1+|ζ|)。岛城远近与样式、云、船、鸟是艺术处理。
- **额外创意**：石阶上方的“素数极光”取自 −Σcos(γ·ln x)，亮处落在素数与素数幂；日冕光束的方位按 100 个零点的间距排列；三维库载入前先用同一组 ψ(x) 与镜头参数画出海报，实时画面从同一轮廓上溶入。
- **顺手修复的原有缺陷**：`scene.js` 从未接收 `onExhibitAction` 回调，点击带该动作的展品（包括桌上的 iPad）会抛 `ReferenceError`。现已接上，教室西窗的返回入口也依赖它。
- **本机实测**（M5 Max，Chrome 159，1440×900，DPR 1；脚本、截图与数据在 `.local/acceptance/critical-line-2026-12-25/`，33 项检查全部通过）：
  - 正面：100 盏灯投影中心偏差小于 1e-12 px。石阶轮廓共 1,436 列，99.93% 与 ψ(x) 相差不超过 1 px，平均 0.27 px；有 1 列（x=29 与 31 的接缝处）差 6.3 px。
  - 侧面：100 盏灯与 25 座岛全部在画面内。相邻灯最小间距 1.28 px（最远端，肉眼看近似连成线），岛中心最小间距 23.6 px。
  - 空格往返：6,380 个构件归位，轮廓与 100 项部分和最大相差 1.9e-6；与真实 ψ(x) 的残余波纹均方根 0.366、最大 1.85，画面保留不抹平。
  - X 键：两盏灯在正面相距 469 px。竖屏 390×844 正面偏差与轮廓同样通过。
  - 帧率：有头窗口四段运镜与拆解均约 120 fps（受 120 Hz 刷新率限制），p95 不超过 10.1 ms；解除上限后各段平均 222–393 fps。整段循环逐帧采样 1,920 帧，无黑帧。
  - 本机一次 30 Hz 刷新上限下，旧版调节器曾误降分辨率；现改为降分辨率无效时自动恢复。
  - 控制台：正常路径零报错。模拟无 WebGL 时有 2 条 Three.js 创建上下文失败的报错，来自原有教室回退路径，页面正常落到 iPad 展台。
  - `npm test` 119/119（新增 7 项，未改已有断言），`npm run validate` 通过。
- **构建产物**：`.local/build/presentation.html`，46,358,436 字节，SHA-256 `d7f915e4441dc2e78a9e42bd1a2fd7cc6534e5692e45ee9e64b286ff2f0fce3e`。
- **与原要求的差异**：正面静止时长桥是收起的，不是在展开状态下被石阶遮住。
- **未做（不升级为已通过）**：M1/M2 等普通 Apple Silicon 的帧率；真实手机与触屏手感（仅用 Chrome 模拟触点）；Safari 与 Firefox；Open-Science 1.4.5 真实会话内构建、原生导出与再导入；用户预览确认、提交与推送。画面不验证也不证明 RH 或 7/8 声明。

## 2026-12-25 《临界线》从片头升级为网站主体：世界、五个地点与窗内教室（本地工作树，待用户预览与提交）

本节取代上一节对入口关系的描述；上一节的测量记录保留原身份，不回填。裸地址进入世界后不再有“结束”，教室是 43 号岛大殿里的一个房间。不进教室也能操作四件事：波叠成石阶、推偏零点、7/8 声明的范围、守护素数。

- **统一状态**：新增 `place-state.js`，地点、零点、叠加数量、推偏、昼夜、守护素数、年代与精度只有一份，世界、教室、iPad 共读。`app.js` 原来写死“当前是教室”的判断改为依赖它。`?place=` 支持刷新、后退与前进。
- **五个地点**：百桥、临界海、灯列、岛城、教室各有落点构图、环绕范围、近看位置和一张田野笔记侧页。五章 Dock 是全站唯一主导航，首次到达时不出现。三分钟导览改在世界里进行。
- **移动**：地点间连续飞行；进出教室从 43 号岛的窗穿过，海上那扇孤立的窗已删除。航线用各岛真实几何烘焙的高度图避障。
- **教室**：窗外换成从 43 号岛侧看的真实世界，原蓝天贴图与月牙夜空去掉；主光方向、色温与昼夜随世界。黑板加了少量自发光。
- **额外创意（有数学依据）**：“对数之钟”。一道光以 ln x 的匀速扫过石阶，经过素数幂时敲响，强弱取 Λ(n)/√n，即显式公式中该素数幂的权重。声音默认关闭。
- **画质分级**：五档，依次降低云、抗锯齿、分辨率；几何与投影不变。
- **科学边界**：7/8 只写作 OpenAI/math 的外部声明，Re(s) > 7/8 无零点，不含 7/8 这条线，本项目未复核。Alpöge / Lean 的完整 RH 成果只在教室资料层出现。第 41 到 100 盏灯注明是继承数据，没有做过同样的精度实验。资料层写明桥的倍率、岛的远近、建筑与灯塔位置是艺术处理。

**收尾时发现并修复的缺陷**

- 部分航线穿过石柱或贴着屋顶掠过。改为按真实几何选航线。
- 从正面或临界海直接进教室时，途中会有约 3 秒整屏灰色：两处都位于窗平面的内侧，被误判为“已在室内”。现限定在窗口附近才算室内，并把验收扩大到从六处各进出一次。

**本机实测**（M5 Max，Chrome 无头模式，ANGLE Metal；脚本、截图与数据在 `.local/acceptance/world-2026-12-25/`，`verify.mjs` 49/49 通过）

- 正面：1440×900、1920×1080、390×844 下 100 盏灯投影偏差均小于 1e-12 px。1440×900 轮廓 1,436 列中 99.93% 相差不超过 1 px，平均 0.27 px，有 1 列差 6.3 px，与上一节一致。1920×1080 有 1 列差 16.1 px，同在 x=29 处。
- 叠满 100 道波后与真实 ψ(x) 的残余均方根 0.366，画面保留；飞回正面后换回准确的 ψ(x)。
- 侧页操作：15 组前后截图都改变了世界；推偏再放回，画面差异为 0。
- 飞行：30 个有序组合全部到达，单程 1.47 至 1.87 秒。穿窗进入 4.4 秒，离开 4.5 至 4.9 秒；从广场出发为 2.7 与 3.0 秒，长于普通航段。没有白帧、黑帧、停顿或孤立突变帧，最长一帧 16.8 ms。
- 航线穿石抽查：对抽查的航线用扫掠小盒检测真实几何，地点间航线最终为 0 条相交；进入教室的一条轨道（从 31 号岛出发）有 1 处擦过细杆。
- 帧率：1440×900 在设备像素比 1 与 2（实际渲染 2160×1350）下，六处与六段抽样飞行均为 60 fps（受 60 Hz 限制）；正面 59.7，有一帧 33.4 ms。
- 黑板标题对比度抽样 5 处，昼夜都不低于旧版（昼 6.17 至 6.82，旧 5.79 至 6.55；夜 5.13 至 6.51，旧 2.68 至 5.66）。
- 行为核对 `evidence/behaviour.txt` 80/80：键盘、导览、六处拿起 iPad、39 项资料、18 个地址、后退与刷新、状态同步、减少动态、手机与旋转。旧深链多数只核对了落点正确且无报错。
- 控制台零报错。`npm test` 128/128（新增 9 项），`npm run validate` 通过。
- 完整游历录屏 `tour.mp4`，130 秒，1440×900，60 fps，未剪辑，无声；章节时间见 `tour.json`。

**改动的两条旧断言**（`tests/story-presentation.test.mjs`，没有放宽）

1. Board 01 私有的 `initialK: 10` 改为：必须读取共享叠加数量，且共享默认值不小于 10。原因是叠加数量只允许保留一份。
2. `openTruthHub` 中 `activePresentation === 'classroom'` 的字面判断改为 `inRoom()`，仍要求聚焦 `surface-proof`。原因是地点判断统一。

- **构建产物**：`.local/build/presentation.html`，46,524,703 字节，SHA-256 `9144b43c0bfd8e412d97aaa201487410921db2a65a0e9f66de42576835aed2a1`。`data/` 与历史验收记录未改；`stage-fx.js` 35,657 字节。
- **未做（不升级为已通过）**：M1、M2 等普通 Apple Silicon 的帧率（画质分级只在本机强制切档核对过）；真实手机与触屏手感；Safari 与 Firefox；声音由人耳试听；Open-Science 1.4.5 真实会话内构建、原生导出与再导入；用户预览确认、提交与推送。画面不验证也不证明 RH 或 7/8 声明。

## 2026-12-25 《临界线》叙事升级：跟着黎曼，走进他写下的那一页纸（本地工作树，待用户预览与提交）

本节取代前两节对首屏、首次打开和导览的描述；它们的测量记录保留原身份，不回填。首次打开裸地址会播放序幕加七幕的故事，约 4 分钟；再次打开停在正面，可点“从头听黎曼的故事”。

- **故事**：新增 `world-story.js`（剧本、字幕、节拍、调度）与 `world-cast.js`（人物、书桌、树、提灯等程序化几何）。相机、石阶、波、灯和推偏都用现有世界接口，没有第二套数学。“一百盏灯合成一颗星”移到第四幕，日食也在那里第一次出现。
- **三处互动**：猜下一级台阶、亲手把波从 0 加到 100、推偏第一盏灯。卡住 8 秒由故事自己示范。
- **进度与深链**：`place-state.js` 的 `guide` 换成 `story`，支持 `?story=0..7`；其他旧深链不触发故事。旧导览入口都改为进入故事。教室旧导览的代码保留，只在故事无法运行时回退。
- **故事之后**：五章导航用故事里的话重新介绍自己；到达地点就展开一句人话；灯、海、桥、石阶、红线、帷幕、日食、守护素数先答“这是什么”；黎曼会出现在各处，点他从那一幕接着听；43 号岛大殿前放了同一张书桌。
- **降级**：减少动态时用切换代替飞行；没有 WebGL2 时用八张程序化分镜配同样的字幕。
- **史实**：新增 `research/HISTORY.md`，逐条登记来源和处理方式。`SOURCES.md`、`CLAIMS.md` 未改，`catalog.json` 不需要同步。
- **清理冲突说法**：“从红线到金色帷幕之间，还没有人知道有没有零点”已删；帷幕词条的“标出人们证明到了哪里”和笔记标题“证明到了哪里”也已改掉。

**与定稿字幕的差异**

1. “2026 年 9 月，OpenAI 公布成果”改为“OpenAI 的论文写道”。论文署期 9 月 30 日，但首个公开提交和官方公告都在 10 月 6 日。
2. “坡是平的”改为“坡是平滑的”，避免被理解成水平。
3. 个别长句拆成两句显示。另加了少量画面小标签（人名、“假设”、7/8“只是一部分答案”等），不在原字幕里。

**改动的旧断言**

1. `critical-line.test.mjs`：首屏边界句改为“根据史实改编的艺术呈现，不是证明。”，旧句改为在故事之后检查，这是本次要求。海报不再有片头后退，相应断言改为海报与纸面共用同一组相机常数，并新增一项三种尺寸的投影对齐检查。
2. `story-presentation.test.mjs`：“开启 5 站星象之旅”改为“从头听黎曼的故事”，因为不留两套导览。
3. `world-places.test.mjs`：检查范围加入两个新文件。“Alpöge”只允许在 `world-story.js` 里出现，由新的 `world-story.test.mjs` 同时检查第七幕、日期、机构和“本项目没有自行重跑”。其余科学边界断言没有放宽。

**本机实测**（Chrome 无头模式，ANGLE Metal；全部针对下方同一份构建，证据在 `.local/acceptance/riemann-story-2026-12-25/`）

- `npm test` 135/135（原 128，新增 7 项），`npm run validate` 通过。
- 功能检查：自由探索与深链 43/43，互动与降级 21/21，开头 4 秒逐帧 8/8。
- 三种尺寸各有 31 张逐幕截图和一段无人操作的完整录屏。三段都在 117.4 秒以内讲到“这就是黎曼猜想”，239.6 秒结束，控制台零消息。第七幕转场有约 0.3 秒有意的黑场。
- 桌上的纸与石城的台阶轮廓：1440×900 平均差 0.10 px、最大 0.56；1920×1080 平均 0.30、最大 0.75；390×844 平均 0.13、最大 0.45。
- 启动海报与石城：1440×900 和 390×844 最大差 0.50 px 以内；1920×1080 有 0.25% 的列超过 1 px，最大 8.48 px，原因推测是检测落在手写数字上，未逐列核实。
- 石阶与 ψ(x)：和上一节一致，1440×900 与 1920×1080 各有 1 列偏差（6.3 与 16.1 px，同在 x=29）。
- 帧率：三种尺寸的八幕与正面均为 60 fps（受 60 Hz 限制），不低于原版。第一幕有一帧约 33 ms。
- 模拟无 WebGL 时有 2 条 Three.js 创建上下文失败的报错，来自原有回退路径。

**收尾时修复的缺陷**：首次打开时导航会闪现约半秒，第一句字幕会先消失再出现；纸面与石城有固定偏移（横屏约 1.6 px、竖屏约 4 px），原因是把正切值当成了角度。

**代理看图预检**（不是真人结果）：做了三轮，第一轮因拼图顺序错乱作废。后两轮都能说出黎曼想弄清什么、猜“所有的灯都在同一条直线上”、后来怎样。第三轮仍指出：公式为什么像海只能硬记；为什么重要讲得不够重；日食在主线里没有解释；结尾没有直说“已被证明”（按定稿字幕保留）。第三轮之后只补了标签、改了词条和开头闪烁，没有再做预检。

- **构建产物**：`.local/build/presentation.html`，46,655,298 字节，SHA-256 `d359fea0c06efb4e661a01de1aeabe8e5ed89d3187fdf0b017b28423e9dcde39`。`data/` 与历史验收记录未改；`stage-fx.js` 35,657 字节，未改。
- **未做（不升级为已通过）**：5 位真人的理解测试（`not-run`，测试单在 `presentation/viewer-test.md`）；真实手机与触屏手感；M1、M2 等普通 Apple Silicon 的帧率；Safari 与 Firefox；声音由人耳试听；Open-Science 1.4.5 真实会话内构建、原生导出与再导入；用户预览确认、提交与推送。手机横屏（844×390）里人物仍会被字幕挡住一部分。画面不验证也不证明 RH 或 7/8 声明。

## 2026-12-25 《临界线》导航重构：一条线，五盏灯，一间接灯人的教室（本地工作树，待用户预览与提交）

基线 `ac86f63`。只在本地修改，未推送、未发布。八幕故事的剧本、字幕、镜头未改；数学、`data/`、`presentation/catalog.json` 与历史验收记录未改。

**改了什么**

- **先修的缺陷**：直接打开或刷新 `?place=room` 时，世界尚未创建（`criticalStage` 为空），点其他站会报 `Cannot read properties of null (reading 'travel')`。`goToPlace` 现在先确保世界存在：没有 `criticalStage` 时用 `activatePresentation('critical', …)` 准备并显示“正在准备外面的世界…”，舞台存在但世界还在构建时等待 `criticalStage.ensure()`；失败会给出提示而不是静默返回。回归测试在 `tests/navigation.test.mjs`。
- **一处定义**：`place-state.js` 的 `PLACES` 现在按故事顺序定义五站：`01 台阶`（素数为什么难捉摸？第一、二幕，id `isles`）、`02 波`（台阶是怎么叠出来的？第三幕，id `waves`）、`03 灯`（黎曼猜了什么？第四幕，id `lamps`）、`04 红线`（如果有一盏灯不在线上？第五幕，id `sea`）、`05 教室`（后来的人怎样接过这盏灯？第六、七幕，id `room`），并新增 `ZONES`（黑板 / 实验台 / 书架）。内部 id 未改；世界、教室、iPad、笔记、资料库和无障碍标签都从这里读取。旧称“百桥、临界海、灯列、岛城、星象剧场、素数谐波、五个地方”已从界面退出。
- **主导航**：顶部导航画成一条细红线串着五盏灯，灯下始终显示站名（手机也不隐藏），悬停/聚焦显示那一句问题；当前灯最亮，去过的留暖光，没去过的只有轮廓；可自由跳站。顶栏只留品牌（点它回全景）、五盏灯、“听故事”、“资料”和“更多”菜单（白天/夜晚、声音、阅读版）；原 ζ 回家按钮、“正面/全景”按钮、右上角 iPad 按钮合并或移走。
- **故事与五站**：中途跳过落到当前幕对应的站；看完点“自己走走看”到全景，黎曼的灯停在 01 台阶旁，笔记只给“从台阶开始”。笔记结构固定为一句问题、一句回答、一个主要操作、“再深入一点”，底部是“听这一段”和“下一站：… →”；到达时直接显示完整结构，不再先折叠成“动手试试”。正面右下角的“五个地方”列表已删。
- **教室**：教室的二级导航只在教室里出现，只有黑板、实验台、书架三项，并与真实位置对应；全景只显示三个区名和桌上的 iPad，走进某个区才显示该区标签；提供始终可见的“回到世界”。默认黑板改为六块时间线：1859、1896、1932、机器点亮更多的灯、2026 两项独立成果、你也可以接过这盏灯。旧黑板内容按指定去处保留：素数声波归 02 波；1/2 线与 7/8 归第 5 块黑板（04 红线链接过去）；零点互相排斥、60 位实验、真假翻牌归实验台；两套讲义、短片、书与论文、来源、续做指南归书架；旧链接仍可打开原内容。旧的“动手玩”一排、三套讲义切换条、五幕导览与 `data-quick-lab` / `data-deck-switch` 均已删除；教室里点 01–04 从窗户飞回世界对应站。
- **iPad**：五个章节按新站序重排，名称与问题读取 `PLACES`；在教室拿起时打开 05 教室并停在当前区，放下回到拿起前的位置与区。第 05 章包含教室三区（黑板 / 实验台 / 书架）的入口，因此五站与教室三区都能读到；无 WebGL2 时仍以它作为完整替代。
- **资料库**：第一层按五个问题分组，类型（动手 / 短片 / 读物 / 来源）只作筛选；每项只有一个主要归属；从某一站打开默认定位到那一站；每组先给 1–3 个“先看这个”，其余折叠；英文、需要联网、难度偏高有标记。口径统一为 43 项（39 项资料 + 4 项动手实验），顶栏、书架与 iPad 上的数字一致。完整的“原位置 → 新位置”对照表见 `presentation/library-map.md`；`catalog.json` 的资料身份、归因与哈希未改。
- **旧深链**：`?place=`、`?story=`、`?view=`、`vista`、`section`、`board`、`item`、`directory` 保留；新增 `?place=room&zone=board|bench|shelf`，后退、前进与刷新都保留区。`window.PresentationApp` 原有方法保持兼容（`startGuidedWalkthrough` 现指向八幕故事）。
- **史实与测试单**：`research/HISTORY.md` 新增“教室六块黑板”逐条登记，复用已登记的 1859 / 1896 / 1932 / 机器验证 / 2026 两项成果，未新增不可靠史实。`presentation/viewer-test.md` 加入六个导航问题，真人测试仍为 `not-run`。

**改动了哪些旧测试（原因）**

- `tests/world-places.test.mjs`：五站顺序与名称断言改为新的故事顺序（台阶、波、灯、红线、教室），并补充问题、幕次、三区、`placeForStory`、`nextPlace`、`?place=room&zone=` 的断言。原因是要求统一到新的 `PLACES`，不能保留旧站点名。
- `tests/story-presentation.test.mjs`：
  - 模板必需 id 去掉 `boardDeckSwitch`、`guidedBar`，加入 `roomZones`、`backToWorld`、`moreMenu`；原因是对应控件已按要求删除或新增。
  - `SPATIAL_PINS` 切片起点从已删除的 `STATION_LABELS` 改为 `SPATIAL_PINS`；原因是站点标签不再有第二份常量。
  - iPad 目的地名称改为新三区/教室条目；原因是旧图集/证明/AI 小实验入口已并入新的教室章节。
  - 五幕导览测试改为检查 `GUIDED_STOPS` 已删除、无 WebGL 时回退到八张分镜；原因是旧导览不再作为回退。
  - “动手玩/切换条”测试改为检查 `data-quick-lab`、`data-deck-switch`、`classroomQuickLabs`、`boardDeckSwitch` 已从界面移除，并检查新三区与资料库 43 项口径；原因是旧入口按要求清理。
  - 书架/焦点侧页脊标改为“红线 · 04”“实验台”“书架”“教室”；iPad 拿起/放下测试改为检查携带教室区的实现。原因同为新命名与新交互。
  - 科学边界断言（7/8 不含 7/8 线、不是 87.5%、外部声明未复核、Alpöge 只在第七幕且与 OpenAI 分开归因、本项目没有自行重跑、有限计算不是证明等）全部保留，未删除或放宽。

**本机实测**（同一份最终构建，证据在 `.local/acceptance/nav-2026-12-25/`）

- `npm test` **140/140**（原 135，新增 5 项导航与回归测试），`npm run validate` **通过**（`baseline: v1.4.5`）。
- 最终产物：`.local/acceptance/nav-2026-12-25/build/presentation.html`，**46,664,574 字节**，SHA-256 `3808e8f9bfeb8116e22664870788087ea5ae70aa874ae72e3c98bc35c37ffdbd`（含离线影片；`data/`、`catalog.json`、`stage-fx.js` 未改）。
- 浏览器功能检查 `check.mjs` **58/58 通过**，包含：`?place=room` 直达后点 01 台阶可到达世界（缺陷回归）；五盏灯顺序/问题/焦点显示；顶栏四项与更多菜单；五站互达；教室三区与六个时间线板；从 03 灯打开资料库默认到 03 灯、43 项、五组、“先看这个”与折叠；旧称搜索零命中；iPad 在 03 灯拿起与放下、在教室实验台拿起打开 05 教室并停在实验台、放下回实验台；`?place=room&zone=shelf|bench`、`?directory=1`、`?item=`、`?vista=labs`、`?story=3`、跳过落到对应站、故事结束到全景并给“从台阶开始”；390×844 五站名称可见且无横向溢出；减少动态可从教室到站；键盘 Enter 到 02 波且焦点可见。控制台与页面报错 0，无外部请求。
- 无 WebGL2 检查 `no-webgl.mjs`：播放八张分镜；跳过落到 iPad；五个章节名称与顺序正确；05 教室显示黑板/实验台/书架，实验台列出四样、书架列出四类；无报错。
- 截图与路线录屏：`shots/1440x900-*.png`、`shots/390x844-*.png`（逐站与教室三区）以及 `route-1440x900.webm`、`route-390x844.webm`（Playwright 录制）。
- 没有在本轮重新测量帧率（M5 Max 上先前记录仍在，但本轮未对改后的导航做帧率采样）。

**未做（不升级为已通过）**：真人测试与代理看图预检（`presentation/viewer-test.md` 均保持 `not-run`）；普通 Apple Silicon / 真实手机触屏手感 / Safari 与 Firefox；Open-Science 1.4.5 真实会话内重新构建、原生导出与再导入；用户预览确认、提交与推送。画面不验证也不证明 RH 或 7/8 声明。

## 2026-12-26 第一座可以走进去的新建筑：03 灯 · 天文台（本地工作树，待用户预览与提交）

基线 `8d00eb7`。只在本地修改，未推送、未发布。数学、`data/`、`presentation/catalog.json`、`stage-fx.js`（35,657 字节，未改）、历史验收记录与 `presentation/viewer-test.md`（仍为 `not-run`）未改。

**改了什么**

- **共用室内底座**：新增 `presentation/unified/interior-shell.js`（唯一共享 `WebGLRenderer`、画布挂载/摘除、相机与镜头过门、热点命中、键盘/触控/滚轮、画质、静音、减少动态、准备/释放、诊断）、`presentation/unified/interiors.js`（登记表 `window.Interiors`）、`presentation/unified/interior-observatory.js`（只写空间、展项、镜头与文案）。同一时间只保留一间室内：03 灯附近先准备，离开时释放几何、材质、纹理、灯光阴影贴图与画布，占满屏幕时暂停世界渲染。教室也改用同一共享渲染器（保留自身渲染器作为回退，离开时释放）。构建脚本与 `page.html` 只新增三个通用槽位，`app.js` 不按房间写分支。
- **天文台在 03 灯 · 岛上 43 号**：教室屋顶恢复为低坡屋顶并移走旧穹顶；新的独立圆塔（22 单位高，带暖光窗、敞开拱门、带缝穹顶与暖光）立在岛 43 广场右侧台地上（`OBS_LOCAL=[27,0,5]`，台地相应向右扩，仍在正面剪影锥内）。门牌“进去找一盏灯”同时有 DOM 与 3D 招牌；点门、点穹顶、点门牌、Enter/E 或点站内提示都能进，进入不超过两次操作。门与教室窗共用同一套 `DOORS` / `portalFrame` / 过门多边形遮罩，教室窗户通道未回归。
- **室内体验**：镜头连续穿过门洞，无黑屏、无加载页、无进度条；未就绪时在门口放慢、室内暖光渐亮。第一眼是暗色圆形高厅、穹顶缝隙与冷月、斜指天空的大黄铜望远镜、从镜座伸向缝隙灯位的细红线；只有望远镜最亮，桌椅、齿轮、梯子提供尺度。转动手轮（拖动/滚轮/方向键/按钮）让望远镜沿红线走，雾光收拢，对准亮灯、齿轮一响、黄铜高度读数停住；灯位全部来自传入的 100 个零点数据（`zeros`，无手填、无随机数），首盏约 14.13°。前三次吸附较宽，首次手工找灯十几秒内可成。三盏后观测簿自动写下、100 盏壁灯依次点亮并出现“原来可以一直找下去。”；“找下一盏”按钮与空格/Enter 始终可用。横向推到底撞黄铜限位，镜头拉远露出望远镜与红线轨道，依次出现“这台望远镜只能沿着这条线看。” / “它找到再多的灯，也不能替我们回答：线外有没有？” / “要回答这个问题，需要的不是更大的望远镜。”并给“去 04 红线 →”。
- **副展项与搬家内容**：百灯尺（弧形黄铜尺、100 颗可点灯珠，点灯珠转动望远镜；30/60 位切换为“擦亮镜片，数字更清楚。”并显示残差）与灯与灯的距离（一排可拨动的小灯珠，显示零点间距“它们很少挤在一起。”）都留在天文台；“再深入一点”收起搬来的六项内容。有人痕迹：椅背外套、半杯冷茶、半写观测簿；不写“Gram 1903”，不编造对话。常驻小字“望远镜是比喻。这些灯是计算出来的，不是看见的。”；说明 `mpmath.zetazero` 本来就沿 1/2 线、有限计算不等于证明、100 盏灯都在线上也不等于猜想成立；草稿里未核对来源的“数学家能完整计数某个高度以下全部零点”一句已删。天文台内不出现 7/8 或 2026 证明内容；OpenAI 与 Alpöge/Lean 的归因仍只在教室且未改。
- **内容搬家**：`lab:zero-repulsion`、`deliverable:gallery:legacy-rh`、`deliverable:experiment:openai-7-8`、`film:riemann-zeros-residuals`、`reference:source:legacy-rh:source:5`、`reference:source:legacy-rh:source:6` 六项主归属改到 03 灯；`presentation/library-map.md` 更新为 01:3、02:3、03:16（14 资料 + 2 动手）、04:5、05:16（15 资料 + 1 动手），合计 43（37 资料 + 6 动手）。`deliverable:experiment:legacy-rh` 仍在 02 波，百灯尺引用但不重复计数；`catalog.json` 身份、归因、哈希与运行记录未改。旧链接 `story:legacy`、`story:precision` 分别进入天文台的“灯与灯的距离”和“百灯尺”，其余旧链接（`story:limits`、`story:strip`、`story:continue` 等）仍可用。
- **教室实验台**：只留真假翻牌（三张可翻牌与“哪些直觉会骗人？”牌），旧百灯尺、精度仪、ζ 曲面与终端不再出现、不可点，原位置没有空坑或死热点；点牌桌或实验台区都打开真假翻牌。黑板与书架未动（黑板 04 文字改为说明精度实验与零点间距已搬到天文台）。
- **状态与深链**：`inside` 仍只存在于 `place-state.js`；`?place=lamps&inside=observatory` 支持刷新、前进、后退；iPad 在 03 灯拿起/放下回到天文台原位与原姿态。
- **本轮修掉的缺陷**：
  1. 进门后 `#presentation-interior` 残留 `is-portal`（`pointer-events:none`），天文台画布收不到拖动与点击；`finishPortal` 后恢复。
  2. 相机看向的临时向量被雾光方向每帧覆盖，第一眼实际俯视、穹顶缝隙几乎出画，对准的灯被墙挡住；改用独立 `camLook`，灯与雾放在瞄准线与墙/穹顶交点并关闭深度遮挡。
  3. 限位拉远镜头落在圆墙外，右三分之一被墙板挡住；移回室内重新取景。
  4. 圆塔初版被教室遮挡且在手机正面剪影冒出 9.37 px；移到台地右侧后桌面与手机测量与基线一致（桌面保留基线唯一的 x=29 列 6.34 px 离群；手机 0 离群、1 px 内 100%）。
  5. 反复进出纹理泄漏：灯光阴影贴图与教室 `room-window` 画布纹理在释放时未 dispose；现 10 次往返几何、纹理、WebGL 上下文全部稳定；`bindInput` 重复绑定已去重。
  6. 既有三处界面缺陷：教室二级导航遮住 05 问题提示（`roomZones` 下移）；部分站点灯带深绿背景块（删除 `[data-near]` 背景）；03 灯资料区底部多出的空圆按钮（移除）。

**改动了哪些旧测试（原因）**

- `tests/navigation.test.mjs`：`currentHome` 断言允许室内状态（`inWorld() || store.get('inside')`），因为天文台属于 03 灯；钉点列表改为 `pin-zone-board/bench/shelf`、`pin-desk-ipad`、`pin-myth`、`pin-proof`、`pin-east-film`，并断言搬走的旧钉点不存在。
- `tests/story-presentation.test.mjs`：同一组钉点 id 更新，其余未放宽。
- 新增 `tests/interiors.test.mjs`（7 项）：室内文件登记与离线、槽位顺序；室内状态与深链；六项搬家的归属与 3/3/16/5/16 计数；教室实验台只剩真假翻牌且无死热点；旧链接路由；天文台数据驱动与科学边界文案；共享底座/释放/登记表。

**本机实测**（同一份最终构建，证据在 `.local/acceptance/observatory-2026-12-25/final/`，未覆盖旧验收目录）

- `npm test` **147/147**（原 140，新增 7 项），`npm run validate` 通过（`baseline: v1.4.5`，`nativeImportTested: false`，`scienceCaseReleased: false`）。日志 `final/evidence/test.log`、`validate.log`。
- 最终产物：`.local/acceptance/observatory-2026-12-25/final/build/presentation.html`，**46,779,502 字节**，SHA-256 `82bb2212619585be2747243091e4e358b96b8c6b125310824dd7081d3fdc1072`（与 `.local/build/presentation.html` 相同；基线 46,664,575，增加 114,927 字节，远低于 3 MB）。`scripts/local-presentation.mjs --serve --no-build`（PID 25902，端口 4173）已用 `curl` 核对返回 200、字节数与哈希均等于新构建。
- 桌面 1440×900（`core.json`、`secondary.json`、`edge.json`、`extra.json`）：点门进入 3230 ms，进入后首盏约 10 秒内可手工找到（吸附逻辑实测 103 ms 内对准首灯），100 盏壁灯依次点亮（`wallLit` 98.28 时已记录），退出姿态漂移 0；键盘 Enter 进入与 Escape 退出可用；百灯尺灯珠点击 → 聚焦 → 60 位残差 2.5e-61、30 位 6.2e-31；间距灯珠点击与“灯与灯的距离”；滚轮/竖向拖动/方向键均能转动手轮；声音默认静音、开关可用；深链、刷新、前进/后退正确；`story:precision` → 天文台百灯尺、`story:legacy` → 天文台间距、`story:limits` → 教室面板；减少动态下可到限位；无 WebGL 时回退到分镜与 iPad；离线零网络请求、室内仍可找灯；iPad 拿起/放下姿态漂移 0、世界渲染恢复；点穹顶可进入；室内时世界渲染暂停；“去 04 红线 →”落到 04 红线；控制台与页面报错 0（无 WebGL 模拟下仅有 2 条预期的 Three.js 上下文创建失败）。
- 手机模拟 390×844、DPR 2、触控（`mobile.json`）：点门牌进入、点“找下一盏”三次、触摸横拖触发限位、返回退出到 03 灯，报错 0。
- 反复进出 `cycles.json`：天文台 10 次每次 `geometriesIn 225 / texturesIn 11 / geometriesOut 0 / texturesOut 0`，教室 10 次每次 `geometriesOut 0 / texturesOut 2`（恒定常数，不累积）；两次测试中 WebGL 上下文始终 `created 3 / lost 1`，退出后世界渲染恢复，报错 0。
- 帧率与首屏（`metrics.json`，无头 Chrome，ANGLE Metal，Apple M5 Max，模拟尺寸）：桌面室内 59.9 fps（212 draw calls / 59,130 三角形），03 世界 60 fps；手机模拟室内 59.9 fps（152 / 54,136），03 世界 60 fps；直达室内首帧约 981/982 ms，点击进入约 3220/3215 ms。
- 正面 ψ(x) 剪影（`measure.log`）：桌面与手机均与基线一致（桌面 1 列既有离群 x=29、6.34 px；手机 0 离群）。
- 截图（`final/evidence/`，均已亲自查看）：`core/00-before-entry.png`（03 灯与岛 43 天文台、门牌）、`core/01-doorway.png`、`core/02-first-view.png`、`core/03-found-lamp.png`、`core/04-three-lamps.png`、`core/05-limit*.png`、`core/06-after-exit.png`、`secondary/desktop-ruler-polish.png`、`secondary/desktop-spacing-spread.png`、`secondary/desktop-story-precision-ruler.png`、`secondary/desktop-story-legacy-spacing.png`、`mobile/mobile-*.png`、`classroom/desktop-classroom.png` 与 `desktop-bench-myth.png`、`shots/desktop-03-world.png`、`shots/desktop-interior.png`、`shots/mobile-03-world.png`、`shots/mobile-interior.png`。
- **底座对下一座室内的支持**：共享渲染器、画布/过门、释放、暂停、登记表、按钮/字幕/焦点/诊断、`inside` 状态与深链可复用；还缺：`app.js` 的 `enterInterior/exitInterior/interiorSide` 仍写死 `'observatory'` 与单一 `#presentation-interior` 根，世界侧只有 03 灯的 `DOORS.observatory`、门框与拾取，`prefetchObservatory` 也按站写死。下一座（如证明厅）需要把室内 id/根节点/门 id 参数化，并在目标站加门几何与门牌；无需再复制渲染器或 `scene.js`。

**未做（不升级为已通过）**：真实手机、平板与触屏手感（手机结果为模拟尺寸与触控事件）；Safari 与 Firefox；普通 Apple Silicon 或低端显卡帧率；人耳试听声音；Open-Science 1.4.5 真实会话内构建、原生导出与再导入；真人理解测试与代理看图预检（`presentation/viewer-test.md` 仍为 `not-run`）；其余四座新场景；用户预览确认、提交与推送。画面不验证也不证明 RH 或 7/8 声明。

## 2026-12-26 天文台打磨：可理解、可记住（本地工作树，待用户预览与提交）

记录时间 2026-12-26 17:51 +0800。基线 `14b8918`。只在本地修改，未推送、未发布。数学数据、`presentation/catalog.json`、`stage-fx.js`、`archives/` 与 `presentation/viewer-test.md`（仍为 `not-run`）未改；本轮未新增场景、展品或资料。

**更正上一轮记录**：上一轮“本轮修掉的缺陷”第 6 条写“03 灯资料区底部多出的空圆按钮（移除）”。这条不准确：`world-notes.js` 的 `footer()` 一直用 `sound(parent)` 新建一个声音按钮，却丢弃它返回的 updater，所以按钮是空白圆点；waves、isles 的“再深入一点”里还各有一个自己的声音按钮，同一张卡片出现两个声音开关。本轮 `footer()` 改为返回 updater，每站在 refresh 中调用；删除 waves / isles 的重复按钮；测试断言声音开关只在一处创建、每站恰好一个。

**改了什么**

- **找灯**：一次拖动最多找一盏。竖向手势超过 26 px 即 `consumed = true` 并忽略本次后续位移，松手后下一次拖动才能再找；“找下一盏”按钮与空格/Enter 保持可用，百灯尺的 3D 灯珠仍可点。滚轮连发、按住方向键连发按同一规则：突发只算一次，停顿超过 320 ms 才算新动作；触控在触屏模拟下验证。第一次寻找有约 0.9 s 的过程（后几次 0.55 s）：雾光收拢、光点清晰、齿轮停下、读数定住，状态提示“正在对准第 N 盏…”，快拖、慢拖都自然。三次独立找到后（`thirdAt`）才出现“原来可以一直找下去。”并停住 3200 ms，同时墙上灯从 0 依次亮到 100；“往旁边看看”在 `sideReadyAt = thirdAt + 3200` 才出现。
- **高窗与窗外灯串**：穹顶缝沿墙延伸到地面，成为正对望远镜的高窗（墙在 `WIN_HALF = 0.30 rad` 处断开，并有黄铜窗框）。窗外沿 45° 红线排着灯串（`y = u, z = -R - u`，`u` 从 5.5 到 16，红线到 20），外观、暖色与世界中灯一致；每找到一盏，对应的窗外灯点亮。第 1 盏灯在 `(0, 5.5, -14)`，在窗内且与镜筒口分开，镜筒口不再有发光球，只有弱反光。读数顺序与高度仍来自 100 个零点；窗外灯的距离与间隔是艺术处理，写在“再深入一点”。
- **限位约 6 秒连续镜头**：找满三盏后横向拖动立刻推动望远镜并带阻力（`pushAz`：最大约 10.3° / 0.18 rad，约 56 px 到限位），撞黄铜挡块（阻尼回弹 0.62 s、镜筒抖动、声音开启时一记低音），镜头 2.0 s 上升拉远，地面红线从镜座沿地面亮起再穿过高窗接到窗外灯串；落定后依次出现“这台望远镜只能沿着这条线看。”（0–3.0 s）、“它找到再多的灯，也不能替我们回答：线外有没有？”（3.0–6.6 s）、“要回答这个问题，需要的不是更大的望远镜。”（6.6 s 起）。落定 6.8 s 后按钮为“去 04 红线 →”（主）、“再看一次”、“继续找灯”、“再深入一点”；“往旁边看看”走同一段镜头。“再看一次”重播 push→bump→see→settled，“继续找灯”解除限位并恢复拖动。最终构图同时看到望远镜、地面红线、高窗、窗外灯串，底座在双轨与车轮上，桌、椅、手轮不挡红线，窗外只有红线上的灯。减少动态：约 0.18 s 落到同一最终构图，字幕相同。
- **从外面发现并走进去**：圆塔从岛 43 大厅移到自己的岩石平台：横屏 `OBS_SITE = [195, 140, -480]`（`k = 1.55`、朝向 -40°），竖屏 `[100, 315, -600]`（`k = 0.95`），不加大门牌、不加发光标记。横屏默认视角里塔完整落在笔记卡下方、金环右侧；竖屏在大厅右侧、笔记卡上方；门牌“进去找一盏灯”在塔顶下方（横屏 y≈557，竖屏 y≈146），可点。门改为高拱门（3.7 × 4.65，洞口 2.2 × 4.5；室内门 2.0 × 4.2），使进门前在门前减速、略偏轴停住时，门洞同时框住里面的望远镜与整扇高窗。进路：从 03 视角弧线接近 → 门前减速滑行/停住 → 经门洞中心（本地 x≈0.4–0.55、离地 1.15–1.4）进入 → 室内第一眼朝向与门轴一致（面向 -z 的望远镜与高窗）；全程不看向别处、不穿墙。退出沿原路回到进门时保存的 03 机位（位置漂移 0、方向漂移 0）。门前镜头曾因样条切线在平台下穿帮，已给停靠点/终点加零切线（`stop` 键）；退场时补 `body.is-leaving-interior` 让世界在回程可见（原先整个回程被 `mode-interior` 隐藏成空白）。
- **界面清理**：(1) 空白圆声音按钮按上面的更正修复（每站一个、有文字与 `aria-pressed`）。(2) 顶栏当前站改为亮起的小灯 + 清晰站名，不再有白底块。(3) 字幕与提示移到顶部 `.interior-voice`（深色胶囊；桌面 top 86 px、手机 112 px），底部留给按钮；最多一行主句 + 一行提示，不压望远镜底座与按钮，桌面与手机均可读。(4) 主画面不再出现“残差 6.2e-31”“30 位镜片”“继承的位置”，只显示“第 N 盏 · 高度 X.XX”；精度说明、数据来源与窗外间隔说明进“再深入一点”（`deeper` / `deeperNotes`）；百灯尺聚焦时仍有安静按钮“擦亮镜片 / 换回 30 位”（P 键同效），间距桌聚焦时有“把间距排开 / 放回一排灯”。(5) 03 卡片主按钮改为“进去找一盏灯”；去掉精度切换与间距按钮；滑杆与“第 1 盏 · 高度 14.13”读数保留；“再深入一点”折叠里有间距小实验、`mpmath.zetazero` 与精度实验的两段原文、精度实验与数据表链接。旧链接 `story:precision` → 天文台百灯尺、`story:legacy` → 天文台间距；无 WebGL 时落到故事面板里的精度实验摘要与两个条目按钮，仍能到达同样的内容。
- **通用底座**：`app.js` 不再出现 `'observatory'`、`meta.place !== 'lamps'`、`prefetchObservatory`。入口改为 `Interiors` 登记表驱动：`interiorEntry` / `interiorEntriesFor(place)`、`interiorSide(shell, leaving, id)`、`enterInterior` / `exitInterior` 使用登记里的 `place` 与 `door`、门牌按钮遍历 `interiorEntriesFor(place)` 并用 `door.pin`、`prefetchInteriorsFor(place)`、`renderInteriorDeeper` 读 `deeper` / `deeperNotes`、`openStoryBoard` 读 `focusLinks` 并在失败/无 WebGL 时 `forceBoard`。登记表新增 `resolve(id)`（默认 `door = id`）与 `list()` 的 `door` 字段。下一座室内（如证明厅）只需新增场景文件、在 `interiors.js` 登记 `place/door/pinLabel/focusLinks/deeper/deeperNotes`、在世界侧加门几何与 `DOORS` 条目，不必改通用进出门逻辑；测试用假场景验证登记与解析。

**改动了哪些旧测试（原因）**

- 只改 `tests/interiors.test.mjs`（7 项 → 11 项）。旧链接测试改为断言登记表 `focusLinks` + `openStoryBoard` 通用分支 + 无 WebGL 回退与精度面板内容；天文台数据测试去掉已被移入“再深入一点”的主屏按钮断言，改为断言 ruler/spacing 焦点下的安静按钮与禁用词不在主屏；共享底座测试改为断言 `interiorEntriesFor`、`interiorEntriesFor(place)` 门牌、`entry.door`、`interiorSide(shell, leaving, id)`、`prefetchInteriorsFor` 与“app.js 不出现 observatory”；登记表 `list()` 增加 `door` 字段、新增 `resolve` 断言。新增 4 项：假场景通用登记/解析、一次手势一盏（拖动/滚轮/按键/触控）、限位四段与重播/继续/退出、每站一个声音开关与 03 卡片。现有其他测试未放宽，全部 151 项通过。

**本机实测**（证据在 `.local/acceptance/observatory-2026-12-26/`，未覆盖旧验收目录）

- `npm test` **151/151**，`npm run validate` 通过（`baseline: v1.4.5`，`nativeImportTested: false`，`scienceCaseReleased: false`）。日志 `evidence/logs/test.log`、`validate.log`。
- 最终产物：`.local/acceptance/observatory-2026-12-26/build/presentation.html`，**46,801,827 字节**，SHA-256 `442fdb566a4a0c45fbe2aa047610e2a77977090fdb40c428915907a35ad6d250`（与 `.local/build/presentation.html` 相同，`build-record.json` 的 `sourceCommit` 仍为基线 `14b8918` 加未提交工作树改动）。端口 4173 的旧服务（PID 66793，旧构建）已停止，新服务 PID 67278 用 `scripts/local-presentation.mjs --serve --no-build --port 4173` 提供 `.local/build`；`curl http://127.0.0.1:4173/presentation.html` 返回 200、46,801,827 字节，哈希与上面一致。
- 最终构建实跑（`evidence/shots/final`、`evidence/logs/final-shots.log`、`evidence/shots/misc`、`evidence/checks/limit-final`、`door-final`、`cycles-final`、`evidence/logs/*-final.log`）：
  - 03 默认视角与进门：横屏/竖屏门牌均可见且可点，进入约 4.4–4.5 s；进门前门洞画面同时看到望远镜与高窗（`desktop-entry-09-2700ms.png`、`mobile-entry-08-2400ms.png`）；飞行采样中塔在画面内（桌面 7/10、手机 18/25 帧；其余为已进门洞/被室内遮罩覆盖之后）；退出门姿态与进门机位完全一致（`poseDrift 0`、`dirDrift 0`，桌面回到 `[-28,193.06,-303.23]`，手机回到 `[20,250.03,-430.03]`），报错 0。
  - 找灯：70 / 200 / 600 px 三次真实拖动分别只找到第 1、2、3 盏（`found 1/2/3`，读数“第 N 盏 · 高度 …”）；第三次前无“往旁边看看”，三盏后出现“原来可以一直找下去。”和“往旁边看看”；第一次拖动 200–300 ms 截图显示“正在对准第 1 盏…”的寻找过程；第 1 盏点亮后截图可见窗外第 1 盏灯在高窗内、与镜筒分开（`desktop-04`、`mobile-04`）。`limit-final`：快拖/滚轮连发/方向键按住均一次一盏，停顿后下一盏；横向拖动 `az` 从 0.059 连续推到 0.175 后进入 `bump`；重播 `push>bump>see>settled`（最大 `az 0.18`）；“往旁边看看”走完整四段；“继续找灯”后拖动可再找到下一盏；减少动态 181–192 ms 落定、构图与字幕相同；报错 0。
  - 限位最终构图（`desktop-12-limit-final.png`、`desktop-13-limit-final-notext.png`、`mobile-12-limit-final.png`）：望远镜、地面红线、高窗、窗外灯串同框，底座在轨道与车轮上，桌椅与手轮不挡红线；落定后按钮“去 04 红线 → / 再看一次 / 继续找灯 / 再深入一点”齐全；去掉界面文字后仍读得出“只能沿一条线看”。
  - 03 卡片：主按钮“进去找一盏灯”，读数“第 1 盏 · 高度 14.13”，无精度切换、无间距按钮、无禁用词；折叠内有 `mpmath.zetazero`、精度实验与“没有刻度环”说明。卡片主按钮可进天文台，返回后回到 03。旧链接 `story:precision` 进入后聚焦 `ruler`，出现“擦亮镜片”；`story:legacy` 聚焦 `spacing`（已排开），出现“放回一排灯”。无 WebGL 时 `supported=false`，`story:precision` 打开面板并显示精度摘要与“打开 30 位与 60 位精度实验 / 看前 100 个零点数据表”。浏览器后退回 03 原机位、前进重进天文台；报错 0。
  - 正面 ψ(x) 阶梯剪影（`evidence/logs/front-measure.log`）：桌面与上一轮一致（1 列既有离群、6.34 px，属岛 29 列；其余 99.9% 在 1 px 内），手机 0 离群、最大 0.64 px；圆塔投影在 x≈1210，不在离群列。世界 03 视角：塔门牌/塔顶均在屏幕内（桌面 `obDoor [1173,747]`、`obTop [1152,609]`；手机 `[312,236]`、`[316,183]`），不被别的岛遮挡。
  - 反复进出（`cycles-final`）：天文台 10 次每次 `in geo292 / tex11 / can5 / ctx1`、`out shell geo0 / world geo255 / can5`，机位每次复原；教室经高窗进出 10 次每次 `in can5 / classCan2 / wtex13`、`out can4 / wgeo261 / wtex32`，全部恒定、无累积；教室窗口前后截图（`class-before.png`、`class-after-10.png`）视图正常，报错 0。
- 截图均已亲自查看：`evidence/shots/final/desktop-01-03-exterior.png`、`desktop-entry-00…16-*.png`（每 0.3 s）、`desktop-02-interior-first.png`、`desktop-03-search-seek.png`、`desktop-04-lamp1-outside-window.png`、`desktop-05-lamp2.png`、`desktop-06-lamp3.png`、`desktop-07-three-found-side.png`、`desktop-08-limit-push.png`、`desktop-09-limit-bump.png`、`desktop-10-limit-see.png`、`desktop-11-limit-settled.png`、`desktop-12/13-limit-final*.png`、`desktop-14-resumed-lamp4.png`、`desktop-exit-00…07-*.png`、`desktop-15-after-exit.png`，以及同名的 `mobile-*`、`reduced-limit-final*.png`；另有 `evidence/shots/misc/` 的无 WebGL、卡片折叠与旧链接截图。

**未做（不升级为已通过）**：真实手机、平板与触屏手感（手机结果为模拟尺寸与触控事件）；Safari 与 Firefox；普通 Apple Silicon 或低端显卡帧率（本轮未重测帧率）；人耳试听声音；Open-Science 1.4.5 真实会话内构建、原生导出与再导入；真人理解测试与独立代理看图预检（`presentation/viewer-test.md` 仍为 `not-run`，本轮只做了自己看图）；证明厅内容本身（本轮未做新场景、新展品或新资料）；用户预览确认、提交与推送。画面不验证也不证明 RH 或 7/8 声明。

## 2026-12-26 展示层轻装解耦：清理旧 `.science` 包残留与两部旧视频（本地工作树，待提交）

记录时间 2026-12-26 18:24 +0800。基线 `81380d1`。只在本地修改，未提交、未推送。仓库根目录历史研究档案（`data/`、`research/`、`benchmark/`、`upstream/`）保持原样未改动。

**改了什么**

- **抽离纯运行资产与新建清爽导读**：仅将 `classroom.glb`、`three-gltf.min.js`、`Three-LICENSE.txt`、`zeros-100.csv`、`primes.csv` 拷入 `presentation/assets/`；新增 3 篇不含打包/Fork/旧包表述的中文导读 `presentation/guides/{beginner-start,resource-roadmap,seven-eighths-guide}.md`。
- **新增运行时适配器与 slim 构建模式**：新增 `presentation/adapters/runtime-assets.mjs`；更新 `common.mjs`、`zero-precision.mjs`（支持 `slim: true`：仅保留两张 SVG 图表与真实核验过的数值，不内嵌 `run.json`/`zeros.csv`/`run-report.md`/源码/PDF）、`catalog-resources.mjs`、`scripts/build-unified-presentation.mjs` 与 `scripts/local-presentation.mjs`（默认不再注入 `legacyDir` 与两部旧视频）。
- **重写 `presentation/catalog.json` 与 `presentation/library-map.md`**：移除两部旧版内嵌视频（`film:classroom-cut`、`film:riemann-zeros-residuals`，约 34.4 MB）、旧 `legacy-rh` 127 个历史文件、英文旧讲义、21 幅静态图集、五条 Lean 声明阅读器、旧网页快照以及后台流程/打包指引（`guide:interactive-research`、`guide:starter-templates`、`kb:sources`、`kb:claims`、`kb:questions`、`deliverable:narrative:openai-7-8`）。保留外部精选读物/课程/论文及独立来源链接（含 `ref:lmfdb-zeros`、`ref:dlmf-zeros`、`ref:mpmath-zeros`、`ref:lean-joint-statement`），资料库收束为 **28 项**（`01 台阶` 3 / `02 波` 3 / `03 灯` 14 / `04 红线` 4 / `05 教室` 4，含 5 项互动实验与 23 项目录项；`lab:zero-table` 独立承载前 100 零点与素数表）。
- **清理前端交互与文案**：更新 `presentation/unified/{explorable,scene,world-notes,interior-observatory,story,app}.js` 与 `page.html`，移除东墙旧放映幕（`buildMediaScreen`）及 `pin-proof` / `pin-east-film` 热点，移除 Truth Hub 中的 21 图集子标签，无过程记录时隐藏证据/哈希折叠栏，清理 8 处面向读者的 `Open-Science` / `Fork` 文案残留；修复验证中发现的天文台「再深入一点」过滤掉 `lab:zero-table` 的问题（`app.js:6192`）。
- **更新展示层单元测试**：同步调整 `tests/{unified-presentation,navigation,interiors,story-presentation,world-places}.test.mjs` 中的条目数、旧目标断言与文案断言，并新增禁止前端回指已移除旧项的断言。

**实际检查了什么**

- `npm run presentation:build:local`：产物 `.local/build/presentation.html` 由 **46,801,827 字节（44.63 MB）** 降至 **4,662,861 字节（4.45 MB）**（缩减 **90.0%**），SHA-256 `cfc5381f96eb209ceba8df2d73531844fe82c286a073688eb552a112fbf20bab`；`legacyFiles: 0`，内嵌视频标签 `0`。
- `npm test`：**151 / 151 通过**（0 失败）。
- `npm run validate`：**passed**（`version: 0.2.0-alpha.1`、`baseline: v1.4.5`、`nativeImportTested: false`、`scienceCaseReleased: false`）。
- 本地预览 `http://127.0.0.1:4173/presentation.html`：`curl -sI` 返回 `HTTP/1.1 200 OK`、`Content-Length: 4662861`。
- 无头 Chrome Playwright 核对（桌面 `1440×900` + 手机 `390×844`）：五站与四张田野笔记、资料库 `28` 项与分组筛选、`lab:zero-table`（100 行）、`guide:beginner-start`（无旧包/Open-Science 残留）、`deliverable:experiment:openai-7-8`（无证据/哈希折叠栏）、天文台「再深入一点」（含 `lab:zero-table`、无旧视频/21 图）、教室书架与实验台（`哪些直觉会骗人？`）、无 `pin-proof`/`pin-east-film`、iPad 5 章与教室 3 区切换、手机端资料计数 `28`；控制台与页面报错均为 `0`。

**未做（不升级为已通过）**：未提交或推送 Git；Open-Science 1.4.5 原生包构建/导出/再导入验收与 `introduction.html`（本轮明确暂不考虑 `.science` 包规范）；5 人真人理解测试（`presentation/viewer-test.md` 仍为 `not-run`）、真机触控、Safari/Firefox 与人耳听音；其余室内建筑；Lean / Comparator 复核与 GitHub Release。

## 2026-12-26 故事后 5 场景体验精修（本地工作树，待提交）

记录时间 2026-12-26 19:21 +0800。只在本地修改，未提交、未推送。

**改了什么**

- **03 天文台「再深入一点」按钮可读性**（`presentation/unified/page.html`）：补齐 `.interior-btn:hover:not(:disabled)`、`.interior-btn.is-quiet:hover:not(:disabled)`、`.interior-btn[aria-pressed="true"]` 与 `.interior-back:hover:not(:disabled)` 的深色背景覆盖，消除全局 `button:hover:not(:disabled)`（`#e6ede0`）造成的白底白字。
- **05 教室 6 块黑板、实验台木牌与残留模型**（`presentation/unified/scene.js`、`app.js`）：为 `1859` / `1896` / `1932` / `machine` / `2026` / `you` 补充定制中文粉笔简图并把兜底英文 `RESEARCH NARRATIVE` 改为 `黎曼猜想`；抬高 `哪些直觉会骗人？` 木牌（`topY + 0.72` 配黄铜支杆）避免被 `?` 翻牌遮挡；补隐藏 GLTFLoader 转义后的 `Ruler_post` 与 `Monitor_stem` 残留件；清理 `board:machine` 内部改动口吻与 `board:you` / `OPENAI_78_BOARD_ZH.continue` 的旧包底栏文案；把 `pin-zone-board` 与 `pin-zone-shelf` 移出黑板正文区域。
- **故事退出与教室进出衔接**（`presentation/unified/app.js`）：第 6/7 幕「跳过」改为稳稳停在 `05 教室` 外景并打开 `#worldNote`（不再直接拉进室内）；从教室点「回到世界」（`#backToWorld`）后自动打开 `05 教室` 外景 `#worldNote`；桌面 `03 灯` 外景 `#worldNote` 打开时隐藏与其叠贴的 3D 门牌 `#interiorDoorPin`（收起笔记或手机端仍保留）。
- **操作提示、01/04 快捷控件与手机端防溢出**（`presentation/unified/page.html`、`world-notes.js`）：给 `.cl-hint` 加半透深色胶囊底并增强 `.cl-note` 阴影对比度；`01 台阶` 增加 `17（眼前石阶）` 与 `2026（远方灯塔）` 快捷示例；`04 红线` 增加 `1896 边界` / `2026 · >7/8` 年代切换；收紧手机端（`≤680px`）`.world-note` 留白并设 `max-height: 50vh`，使 `01`–`04` 四站底部按钮不再被裁切。
- **回修说明**：一度尝试把全局 `waves` 默认值从 `100` 改为 `20`，目检发现这会让 3D 世界其它站的石阶塔处于波浪分解状态，已立即改回 `waves: 100` 保持完整石塔形态。

**实际检查了什么**

- `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,673,230 字节**，SHA-256 `77c44d4c014c8935c46253f979b0d1546f41802a34f3b37`（`legacyFiles: 0`）。
- `npm test`：**151 / 151 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- Playwright 桌面 `1440×900` + 手机 `390×844` 复验并目检截图：故事跳过落到 `05 教室` 外景且 `noteOpen: true`、`#backToWorld` 返回后 `mode-critical` + `noteOpen: true`、`03 灯` 桌面有笔记时门牌隐藏/收起后显现且石塔完整、`03 天文台`「再深入一点」按钮深色半透 `rgba(28, 34, 38, 0.88)` / 浅字 `rgb(255, 248, 230)`、`05 教室` 六块中文粉笔图/木牌无遮挡/残留支柱消失、`01` 快捷 `17` 高亮眼前岛、`04` 年代切换可用、手机 `01`–`04` 四站 `overflow: false`；控制台与页面报错 `0`。

**未做**：`02 波` 首次进入仍为 `100 / 100`（因全局 `waves` 须保持 `100` 以维护其它站完整石塔）；尚未 `git commit` / `git push`；真人理解测试、真机触控、Safari/Firefox 与 1.4.5 原生包生命周期仍未执行。

## 2026-12-26 故事「跳过」统一落到正面全景（方案 A，本地工作树，待提交）

记录时间 2026-12-26 20:42 +0800。只在本地修改，未提交、未推送。

**改了什么**

- **统一跳过与播完落点**（`presentation/unified/app.js`）：删除 `teller()` `onEnd(how)` 中按幕号调 `PlaceState.placeForStory(lastStoryScene)` 跳往局部站点的 `if (how === 'skip')` 分支，让「跳过」/ `Esc` 与自然播完点「自己走走看」统一落到 **`front` 正面全景**（`settled: true, place: 'front'`、`criticalStage?.toFront()`、`note: true`、弹出全景操作提示 `showHint('front')`）；清理不再使用的 `lastStoryScene`。保留 `place-state.js` 中 `placeForStory` 纯函数及其单元测试不变。
- **修复秒点跳过未清除 `?story=` URL**（`presentation/unified/app.js`）：给 `recordPlace(replace, { force = false })` 增加可选 `force` 参数，并在 `onEnd` 两处调用中传 `recordPlace(true, { force: true })`，避免用户在 `watchHistory()` 设置 `historyReady` 前秒点跳过时保留 `?story=N`。
- **补充测试**（`tests/world-places.test.mjs`）：新增断言确认 `onEnd` 不再把 `'skip'` 分流到 `placeForStory`，而是与 `'end'` 共享 `front` / `toFront()` / `note: true` 落点。

**实际检查了什么**

- `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,673,156 字节**，SHA-256 `bbe1212441c31cd5d23596c5e95928eb66c815837965e27fb97e551bba526528`（`legacyFiles: 0`）。
- `npm test`：**152 / 152 通过**（0 失败）；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- Playwright 端到端验证（桌面 `1440×900` + 手机 `390×844`，`0` 控制台/页面报错）：
  - 首次打开序幕（第 0 幕）点「跳过」：桌面与手机端均落到 `place: "front"`、`story: -1`、`settled: true`、`note: true`、`railVisible: true`（5 站全部可见）、`#worldNote` 打开显示「自己走走看」与「从台阶开始」、`heard: "1"`；已目检截图确认全景日食/石阶/红线/云海清晰，无书桌残留或遮挡。
  - 秒点 `?story=4`「跳过」与 `?story=6` 按 `Escape`（复验于最终构建）：均立即清除 URL 为 `/presentation.html` 并落到 `place: "front"`、`story: -1`、`settled: true`、`noteOpen: true`、`railVisible: true`。
  - 从全景点击顶部 `01 台阶` → `05 教室`（`reducedMotion: 'reduce'`，前一构建 `57afd56a...`）：分别正常进入 `?place=isles` 与 `mode-classroom`（`?place=room&zone=board`），`0` 报错。

**未做**：尚未 `git commit` / `git push`；未在真实手机/平板、Safari/Firefox 或 Open-Science 1.4.5 原生包环境复测。

## 2026-12-26 鼠标拖拽统一为「抓着画面拖」正向习惯（本地工作树，待提交）

记录时间 2026-12-26 21:52 +0800。只在本地修改，未提交、未推送。用户确认拖拽统一为地图/街景式「抓着画面拖」（右拖画面右移、左拖左移、下拖下移、上拖上移），滚轮方向保持不变。

**改了什么**

- **`front` 正面全景纵向修正**（`presentation/unified/critical-line.js:1388`）：改为 `const a = -dx * k * mix(1, 1.2, z), b = -dy * k * 0.62;`（保留横向 `a = -dx * k` 使日食与主石阶向右跟随鼠标，修正纵向 `b` 符号）。
- **五个外景站点纵向修正**（`presentation/unified/world-places.js:499`）：改为 `a = -dx * k, b = (rig.id === 'sea' ? dy : -dy) * k * 0.7;`（`01`/`02`/`03`/`05` 环绕站点修正纵向 `b`，`04 红线` 船上第一人称视角保留 `dy` 正向）。
- **保持键盘 `←` / `→` 方向**（`presentation/unified/world-stage.js:111`）：维持 `world.drag(-60 * d, 0, 0.12)` 与 `a = -dx * k` 配套。
- **`05 教室` 室内自由视角横向修正**（`presentation/unified/scene.js:3643`）：改为 `targetYaw -= dx * 0.004;`，消除原本横向/纵向混用两套相反习惯以及与同文件展品 `orbit`（`targetTheta -= dx * 0.007`）的矛盾。
- **单元测试**（`tests/world-places.test.mjs`）：新增 `mouse drag uses natural grab direction across world views and the classroom` 断言锁定上述 4 处方向约定。
- **保持不变**：滚轮拉近/拉远方向、`interior-observatory.js` 天文台手势与文案、`world-cast.js` 故事转头及 `story.js` iPad 雕塑拖拽。

**实际检查了什么**

- `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,673,184 字节**，SHA-256 `4727fa1262f8468540208dd5d8b4e0ae874753f05e7a158e40c961b2c52ad56e`（`legacyFiles: 0`）。
- `npm test`：**153 / 153 通过**（0 失败）；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- Playwright 真实鼠标拖拽前后截图目检（`1280×720`，`reducedMotion: 'reduce'`，`0` 控制台/页面报错）：
  - `front` 正面全景：右拖 `+140px` 日食与主石阶向右移（`x ≈ 45% → 74%`）；上拖 `-100px` 日食与石阶向上移（`y ≈ 25% → 0%`）。
  - `01 台阶`（19 号门岛街口）：右拖 `+140px` 日食（`57% → 73%`）、`23`/`17` 远岛与前景柱廊均向右移。（注：初始仰角已接近 `orbitAbout` 防穿地下限 `-0.12`，故在初始位置再向下拖会被夹逼不动。）
  - `04 红线`（船上）：右拖 `+140px` 日食（`39% → 56%`）、`1/2` 红线标识（`49% → 68%`）与小船均向右移。
  - `05 教室` 室内自由视角：右拖 `+140px` 黑板整墙向右移并露出左侧高窗；下拖 `+80px` 黑板整墙向下移并露出上方吊灯与天花板。

**未做**：尚未 `git commit` / `git push`；未在真机触控、Safari/Firefox 或 Open-Science 1.4.5 原生包环境中复测。

## 2026-12-26 `01 台阶` 默认视角与田野笔记重构（本地工作树，待提交）

记录时间 2026-12-26 22:39 +0800。只在本地修改，未提交、未推送。

**改了什么**

- **门岛 `19` 外退默认机位**（`presentation/unified/world-places.js`）：`streetOf(j)` 的 `if (gate)` 分支改为退至门岛正前方外侧略偏左上方（`distOut: 2.35*d / portrait 2.55*d`、`leftOff: -0.82*d / -0.52*d`、`liftY: 0.42*d / 0.56*d`），`piv` 移至 `j.plazaW.clone().setY(floor + 6 * u)`，滚轮拉近仍沿 `np`/`nl` 平滑飞入柱廊街口。进入 `01 台阶` 即可一眼看见 `19` 号门岛、前序低岛、右排递升石阶（`23`/`25`/`27`…）与上方日食星河，且摆脱原先紧贴 `-0.12` 仰角下限无法往下拖的问题。
- **重构 `01 台阶` 右侧卡片主线**（`presentation/unified/world-notes.js`）：
  - 主界面聚焦 25 级素数/素数幂台阶：实时显示当前岛身份与相邻素数步距（如 `19 · 素数岛·门岛（12/25）` / `25 = 5² · 素数幂（14/25）`），主交互改为 `← 上一级` / `下一级 →` 步进及 `2 · 起点`、`19 · 门岛`、`29 · 隔 6 空档` 快捷落点，附一句极简画面图例（`石岛＝素数台阶 · 金星＝乌兰螺旋 · 扫光＝对数之钟`）。
  - 将原「输入生日或幸运数字 → 点亮守护素数/远方灯塔」收进次级折叠 `试试你的数字：找守护素数`（保留 `灯塔的位置是艺术处理` 边界说明），并用 `guardianOpen` 标志确保点击 `2026（远方灯塔）` 飞行结束后折叠不会因重建 DOM 而自动收起。
- **手机端防溢出精修**（`presentation/unified/page.html`）：在 `@media(max-width:680px)` 中适度收紧 `.world-note` 内部字体/间距与折叠行高并将 `max-height` 调至 `54vh`，使 `01 台阶` 全部按钮与底栏一屏完整呈现。
- **单元测试**（`tests/world-places.test.mjs`）：新增 `01 台阶 leads with stepping along the prime staircase and keeps the birthday guardian in a fold`。

**实际检查了什么**

- `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,677,598 字节**，SHA-256 `20b11dd41193a3b4d2677b2691041f293c785f664134a905e034b44975e53476`（`legacyFiles: 0`）。
- `npm test`：**154 / 154 通过**（0 失败）；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- Playwright 实测与截图目检（桌面 `1440×900` + 手机 `390×844`，`0` 控制台/页面报错）：
  - 桌面 `19` 号门岛落地清晰呈现门岛、前序岛、右排递升石阶与上方日食，卡片无溢出；
  - `下一级 →` 连续切至 `23`、`25 = 5² · 素数幂（14/25）`，`2 · 起点` 切至 `2 · 素数岛（1/25）`；
  - 展开 `试试你的数字：找守护素数` 点击 `2026（远方灯塔）`，飞向 `2027` 灯塔后折叠保持打开（`foldOpen: true`），正确显示 `2026 = 2 × 1013` 与 `守护素数 2027`；
  - 初始机位向下拖 `+90px` 已能正常下移画面（前一构建同机位验证）；
  - 手机端 `390×844` 卡片零溢出（`noteScrollH: 418 === noteClientH: 418`，`footVisible: true`）。

**未做**：尚未 `git commit` / `git push`；未在真机触控、Safari/Firefox 或 Open-Science 1.4.5 原生包环境中复测。

## 2026-12-26 Agent 半屏优先重构：上下硬分屏（方向 B，本地工作树，待提交）

记录时间 2026-12-26 23:37 +0800。只在本地修改，未提交、未推送。针对 Agent 半屏预览窗口（`541–1039px` 宽）重构页面布局与 3D 视口联动，完整保留 `>=1040px` 宽屏桌面浮卡体验。

**改了什么**

- **统一 `1039px` 断点、单行薄顶栏与上下硬分屏**（`presentation/unified/page.html`）：
  - `541–1039px` 半屏保持**极薄单行顶栏**（`56px`，不再在 `≤900px` 折成 `112px` 两行），`05 教室` 的 `#roomZones` 上移至 `top: 56px`；仅 `≤540px` 手机竖屏折为紧凑两行（`96px`）。
  - 新增 `body.world-split` 硬分屏机制（`--split-note-h: clamp(270px, 41vh, 355px)`，`≤540px` 为 `clamp(305px, 46vh, 395px)`）：上方 `#presentation-critical` 独立拥有 `bottom: var(--split-note-h)` 的纯净 3D 视窗，提示语与声明贴于分界线上方；下方 `#worldNote` 改为固定底栏面板，零重叠、绝不压顶栏。
  - `541–1039px` 卡片内双折叠（如 `试试你的数字：找守护素数` 与 `再深入一点`）改为两列并排、展开时自动占满整行，并把 `#focusDrawer` 与 `#catalogDrawer` 断点统一至 `1039px`。
- **分屏状态与零偏移联动**（`presentation/unified/world-notes.js`、`app.js`）：统一 `isSplit = () => innerWidth <= 1039` 同步 `body.world-split`；分屏模式下不再偏移相机（`shift(0, 0)`），关闭面板即恢复全屏 3D 并通过 `#worldNoteTab`（半屏显示 `展开解说`）一键恢复。
- **避免半屏销毁重建并即时响应视口缩放**（`presentation/unified/world-stage.js`）：将 `tall` 阈值收紧至 `window.innerWidth <= 540`，新增 `ResizeObserver` 与 `resize()` 方法，在开关分屏面板或拖动窗口分隔条时实时更新画布尺寸。
- **教室半屏/方屏视角防裁切**（`presentation/unified/scene.js`）：`fitOverview` 区分 `narrowPortrait (< 0.72)` 与 `compact (< 1.25)`，在半屏/方屏保持 `distance = 11.1` 并将 FOV 上限放宽至 `74°`，使 6 块黑板左右完整收入画面。
- **单元测试**（`tests/world-places.test.mjs`）：新增 `half-screen viewports use a top/bottom hard split with ResizeObserver and no canvas shift`。

**实际检查了什么**

- `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,683,181 字节**，SHA-256 `ad5c4059131388d4611c8b4044a4e28f2fbc8f56e2c1db82e93250b80e1842e6`（`legacyFiles: 0`）。
- `npm test`：**155 / 155 通过**（0 失败）；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- Playwright 四视口实测与截图目检（`0` 控制台/页面报错）：
  - **`720×850`（典型 Agent 半屏）**：`front` / `01 台阶` / `02 波` 顶栏均为单行 `56px`、`stage.bottom === note.top === 502`（硬分屏零遮挡）、`01 台阶` 卡片 `noteScrollH: 348 === noteClientH: 348`（`overflow: false`、双折叠并排、底栏全显）；收起面板后恢复 `850px` 全屏 3D 且 `tabVisible: true`；`05 教室` 单行顶栏 + `#roomZones` 无重叠，6 块黑板左右完整无裁切；资料库抽屉全宽清晰可读。
  - **`600×820`（较窄半屏）**：单行顶栏 `56px`，`stage.bottom === note.top === 484`，门岛、石阶、双折叠与底栏完整可见（`noteScrollH: 338` vs `noteClientH: 335`）。
  - **`390×844`（手机竖屏）**：两行紧凑顶栏 `96px`，`stage.bottom === note.top === 456`，`noteScrollH: 388` vs `noteClientH: 387`（`overflow: false`）。
  - **`1440×900`（宽屏桌面，前一构建同构）**：`worldSplit: false`，仍为右侧 `340px` 浮卡布局，零回归。

**未做**：尚未 `git commit` / `git push`；未在真机触控、Safari/Firefox 或 Open-Science 1.4.5 原生包环境中复测。两处细微外观待后续按需微调：半屏 `#brandPill` 内 `.science` 后缀与 `#catalogDrawer` `top: 106px` 被旧规则较高特异性覆盖，不影响使用与功能。


## 2026-12-27 分屏「舞台 / 操作台」重构（本地工作树，待提交）

记录时间 2026-12-27 01:34 +0800。只在本地修改，未提交、未推送。基线 `87133db`。

**改了什么**

- **状态与高度单一来源**（`presentation/unified/place-state.js`）：新增 `SPLIT_MAX = 1039`、`splitFor()`（8px 滞回，断点附近不闪烁）、`PANEL_MODES` / `resolvePanel()` / `panelHeight()` 三档高度（收起 64、操作 200–250 按内容收紧、阅读 62%），`panel` / `panelReturn` 状态与 `readPanelPref` / `writePanelPref`（存储不可用安全降级）；新增 `detune` 0–100 连续量与 `detuned` 双向同步、教室 `zone` / `board` 状态。
- **下屏不消失 + 红线把手**（`presentation/unified/world-notes.js`、`page.html`）：分屏桌面改为 `body.is-split.world-split` 下的舞台前沿木/铜桌面，分界线本身是红色把手（`role=separator`、可拖、松手吸附三档、点击收起↔操作、键盘 ↑↓/Enter/Home/End）；分屏内移动时不再关闭面板，同站切换不重建控制件；换站先换站名/到达态，阅读态固定标题与返回并恢复原高度与操作位。五站操作件：01 25 级素数尺（真实间隔、可拖/点、上一级/下一级）；02 真实素数阶梯 + `computeExplicitPsi` 曲线（左右拖动 0–100、“从零叠一遍”）；03 百盏灯按真实高度排列（拖动选灯、“进去找一盏灯”）；04 连续拉离红线（`detune` 0–100，“假设演示”常驻，年代切换进“再深入一点”）；05 教室六块黑板缩略条 + 清晰正文、实验台/书架同结构（删除第二套分区导航与遮黑板侧卡）；全景默认收起，展开为红线串五站问题；“听这一段/声音”安静图标固定右上，“下一站”固定右下 142px 同位移；暖色纸承载阅读文字，对比度 ≥4.5:1。
- **世界与教室联动**（`world-stage.js`、`critical-line.js`、`world-places.js`、`scene.js`、`app.js`）：连续 `setDetune()`、`setQuiet()` 隐藏抢眼门牌、`setIdle()` 12fps 空闲限帧、桌面拖动期间 `deskBusy` 暂停画布重建（裁切代替每帧换分辨率）、调整高度后 `startBlend(0.32)` 平滑重新取景；跨 540 世界重建串行化 + 280ms 合并 + `setWaves(immediate)` 防止状态漂移；指针提示去掉键盘字样，页面获得焦点才补键盘提示、首次操作消失；iframe 嵌入时鼠标操作不抢聊天框焦点；教室视口对齐顶栏与桌面、iPad 按钮移到桌面上方、06 站竖屏 03 机位修正（第一盏灯回到画面）。
- **测试**（`tests/world-places.test.mjs`）：更新并新增单一断点/滞回、三档高度与降级、移动不收起、一站一件操作件同源、半屏提示/限帧/裁切重建等断言。

**实际检查了什么**

- `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4757380 字节**，SHA-256 `ec1635ddee4b42448cd09356af6c916acae5082573bf415704de46a73006dcc3`。
- `npm test`：**159 / 159 通过**；`npm run validate`：**passed**（baseline v1.4.5）。
- 验收证据保存于新的 `.local/acceptance/2026-12-27-split-desk/`（六站默认图、三档高度、展开/收起/换站连续帧与拼图、视口矩阵、真实拖动、`metrics-accept1/2.json`、`README.md`）：
  - 三档高度 200/209/200/200/200 与 64/527，返回原高度；展开/收起/换站全部帧 `stage.bottom === note.top`、下屏打开；01 连点 10 次按钮位置 [624,750,78,34] 不变、停在 47；01→05 “下一站” X 恒为 562、下屏全程打开。
  - 560×900、860×1000、420×900、720×560 全部 gap=0、操作态无溢出、上屏 ≥68%（720×560 默认收起）；1440×900 宽屏仍为右侧 340px 圆角浮卡。
  - 四件操作件真实拖动：尺→25、波线→42、灯排→43、红线灯→detune 38 / det 0.38；高度不变。
  - 实测帧率（页面帧计数，无头 Chromium）：正常 60–61 → 空闲 10–11 → 回来 60–61；iframe 焦点留在左侧输入框且文本/选区不变；提示初始无键盘字样、操作后消失。
  - 回归：故事（含 `?story=4` 与跳过）、天文台（完整画面、位置统一、再深入一点）、教室六黑板/实验台/书架、iPad 拿起（真实点击进入 overlay、桌面收起）、资料库、旧链接、减少动态、断网、无 WebGL 回退故事展台均可用；控制台 0 报错（无 WebGL 路径的 THREE context 错误除外）。

**未做**：尚未 `git commit` / `git push`；真机触控、Safari/Firefox、真实 Agent 产品宿主与 5 人真人理解测试仍未执行（`presentation/viewer-test.md` 为 `not-run`）；Open-Science 1.4.5 原生包验收不在本轮范围。


## 2026-12-27 移除独立天文台并将核心体验并入 03 灯（方向 A，本地工作树，待提交）

记录时间 2026-12-27。只在本地修改，未提交、未推送。基线 `f398678`。

**改了什么**

- **移除独立天文台外景浮塔与冷蓝室内**（`presentation/unified/world-places.js`、`app.js`、`page.html`、`scripts/build-unified-presentation.mjs`）：
  - 删除 `interior-observatory.js`、`interior-shell.js`、`interiors.js` 及构建槽位 `INTERIORSHELL` / `INTERIORS` / `INTERIOROBSERVATORY`、DOM 元素 `#interiorDoorPin` / `#presentation-interior` / `#interiorDeeper` 与对应 CSS（保留 `#spatialRail.rail-lamps` 悬浮规则与 `05 教室` 所需的 `WINDOW`、`observatoryFrame`、43 号岛大厅）。
  - 移除 `OBS_SITE` / `OBS_RADIUS` / `observatoryBuilding` / `DOORS.observatory` / `doorSign` / `domeGlow` / `doorGlowW` / `doorPath` / `enterDoor` / `leaveDoor`，43 号岛标注改为 `43 · 教室`。
  - `openStoryBoard` 移除 `interiorLink` 拦截，`story:precision` 与 `story:legacy` 直接打开内置配套展板；`PlaceState.INTERIORS` 设为 `[]`，保留字段与 `insideFromSearch` 以兼容旧链接 `?place=lamps&inside=observatory` 平滑回退到 `03 灯`。
- **将核心交互并入 `03 灯` 统一体验**（`world-places.js`、`world-stage.js`、`world-notes.js`）：
  - 新增 `peekSide(dir = 1)` 横向受阻回弹动作（推动 → 挡块回弹 → 回到 1/2 线；拖动立即打断）。
  - `03 灯` 宽屏卡片与分屏工作台的主按钮改为「往旁边看看」（分屏按下后变为「再看一次」并亮出「沿线找到再多灯，也回答不了『线外有没有』——去 04 红线。」）；「再深入一点」内接入「精度环：30/60 位」与「在 3D 中排开间距珠」开关，离开 `03 灯` 自动重置 `spread`。保留 `这一盏来自预置零点表，所以没有刻度环。本项目没有对它做过同样的精度实验。` 原文。
  - 修复分屏 `body.is-split button.desk-primary-inline[aria-pressed="true"]` 被 `button:hover:not(:disabled)` 覆盖及背景/文字过渡延迟导致的深字透明底对比度问题（`page.html`）。
- **测试更新**（`tests/interiors.test.mjs`、`tests/world-places.test.mjs`、`tests/story-presentation.test.mjs`）：同步删除对独立天文台文件/槽位/门牌的断言，改为验证移除干净、旧链接安全回退及 `03 灯` 的 `peekSide` / 精度环 / 间距珠 / 科学边界文案。

**实际检查了什么**

- `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,629,475 字节**，SHA-256 `1b3224e4e16eb65975a725a4ec199401016723b5455772f3de2636a5e1c00b9a`（`legacyFiles: 0`）。
- `npm test`：**155 / 155 通过**（0 失败）；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- Playwright 实测与截图目检（`0` 控制台/页面报错）：
  - `720×850` `?place=front`：浮石圆锥天文台已从主阶梯轮廓中完全移除。
  - `720×850` `?place=lamps`：无右缘截断悬浮门牌；点击「往旁边看看」后文案切换准确，「再看一次」悬停与静置均清晰可读（`color: rgb(255, 243, 216)`、`bg: rgba(224, 180, 103, 0.24)`）。
  - `720×850` `?place=lamps` 阅读态（正常动态）：`720×267` 上屏 3D 舞台清晰渲染在羊皮纸「再深入一点」直方图与 30/60 位、3D 间距珠开关上方。
  - `1440×900` `?place=lamps`：宽屏卡片显示「往旁边看看」，无门牌、无圆塔。
  - `720×850` `?place=lamps&inside=observatory`：安全回退为 `{ place: 'lamps', inside: null }`，无 `#presentation-interior`。
  - `720×850` `?place=room`：`05 教室` 移除共享 `InteriorShell` 渲染器后仍正常渲染。

**未做**：尚未 `git commit` / `git push`；未在真机触控、Safari/Firefox 或 Open-Science 1.4.5 原生包中复测；另外注意在 Playwright `reducedMotion: 'reduce'` + SwiftShader 组合下，`03 灯` 阅读态曾出现上屏黑帧（正常动态下已验证 `720×267` 画面完整正常），未在本轮扩大改动范围。

### 补充：统一教室环绕模式鼠标拖动方向（2026-12-27）

- `presentation/unified/scene.js`：`orbit.active`（实验台、曲面证明、展品等聚焦环绕视角）原先两轴符号与教室全景和外部世界相反（`targetTheta -= dx * 0.007`、`targetPhi -= dy * 0.006`），已统一为“抓住画面跟着鼠标走”的同向手感（`targetTheta += dx * 0.007`、`targetPhi += dy * 0.006`）；第一人称视角（`targetYaw -= dx * 0.004`、`targetPitch += dy * 0.004`）与滚轮缩放（`deltaY < 0` 拉近）保持一致。
- `tests/world-places.test.mjs`：补齐教室 `orbit` 与第一人称四个拖动轴的符号断言。
- 实际检查：`npm run presentation:build:local`（`.local/build/presentation.html` **4,629,475 字节**，SHA-256 `18a57e6c2ea64dae597c3ea0f91209eeac5fce5c28bd752c2d381db17c03f520`）、`npm test` **155 / 155 通过**、`npm run validate` **passed**；Playwright 实测 `1200×800` `?place=room` 切到实验台并关闭侧卡后，右拖黑板与背景向右移、下拖窗沿与窗外灯排向下移（0 控制台/页面报错），与教室全景及外部五站一致。尚未提交/推送。

### 补充：方案 A 离线完整交互 Web Audio 升级（2026-12-27）

- **异步 `resume()` 与主限幅器**（`presentation/unified/app.js`、`presentation/unified/explorable.js`）：
  - 新增 `getAudioGraph()`（`DynamicsCompressorNode` 软限幅 + 主 `GainNode` + 首次 `pointerdown`/`keydown` 解锁）与 `withAudioCtx(fn)`，在 `AudioContext.state === 'suspended'` 时等待 `resume()` 完成后再读取 `currentTime` 调度振荡器，修复首次点击可能丢音/截断的竞态。
  - `playExhibitTone` 与 `playIpadFoley` 统一受 `store.get('sound')` 控制，并将默认响度从原先偏低的 `0.004–0.06` 提升至清晰可闻的 `0.10–0.18`（软限幅防破音）；保持 100% 离线 Web Audio，无任何外置音频文件。
  - `explorable.js` 的 `renderPrimeWaveLab` 同样在点击「▶ 听素数节拍」时主动创建并 `resume()` `AudioContext`，`playChime` 改为等待 `running` 后调度并提升音量至 `0.11 + 0.08 * kFactor`。
- **5 站全覆盖交互音效**（`presentation/unified/app.js`）：
  - `01 台阶`：步进/拖动 `isle` 按素数（五度三角波）、素数幂（八度正弦波）、合数（低音短促正弦波）区分音色与音高；`lucky` 变更触发三和弦；提高对数钟 `playPrimeBell` 音量。
  - `02 波`：拖动 `waves` 播放对应零点音高（节流 `80ms`），提高桥体接近低鸣音量（`0.02 + 0.065 * near²`）。
  - `03 灯`：拖动/切换 `zero` 播放真实 $\gamma_n$ 对应音高；「往旁边看看」机械挡块回弹音效提升至 `110/62 Hz`（`gain: 0.18`）；`digits` / `spread` 开关补齐轻提示音。
  - `04 红线`：推离红线（`detune > 0`）按偏移量播放失谐/拍频音效（`sawtooth`），放回红线（`detune === 0`）回到纯净五度（`293.66/440 Hz` 三角波）；`era` 切换补齐提示音。
  - `05 教室`：分区（`zone`）与黑板（`board`）切换补齐柔和木质/粉笔感提示音。
- **`♪` 与宽屏开关状态辨识度**（`presentation/unified/world-notes.js`、`presentation/unified/page.html`）：
  - 分屏 `body.is-split button.desk-ico.desk-snd` 提高选择器优先级，静音态显示暗化斜杠（`::after`），开启态切换为暖金渐变填充 + 深墨色音符 + 微光并隐藏斜杠；宽屏 `.wn-quiet[aria-pressed="true"]` 补齐暖金边框与浅金底色。保留 `world-notes.js` 单一声音开关工厂契约。
- **测试与构建**：
  - `tests/world-places.test.mjs` 新增离线 Web Audio 静态契约测试（`withAudioCtx`、静音门控、5 站触发、`explorable.js` 异步 `resume()`、高优先级按钮样式及无外置音频文件）。
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,634,807 字节**，SHA-256 `3c86299459b83343c89d98fe96181deb6bea221a0657359583e76161e726218c`（`legacyFiles: 0`）。
  - `npm test`：**156 / 156 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **Playwright 实测（无头 Chromium + SwiftShader + `AudioContext` 插桩，0 控制台/页面报错）**：
  - 默认 `sound: false`，点击「往旁边看看」触发 `0` 个振荡器；关闭声音后再切换教室分区仍为 `0` 个。
  - `720×850` 分屏点击 `♪` 开启后：`sound: true`，`110/220 Hz` 确认音 `peakGain: 0.15`、`stateAtStart: "running"`、`startedAfterResume: true`。目检 `desk-off.png`（暗化带斜杠）与 `desk-on.png`（暖金发光）对比清晰。
  - 五站全部实测触发且 `peakGain >= 0.12`、`startedAfterResume: true`：`01 台阶`（`23` 素数五度 `329.6/494.4 Hz`、`25=5²` 素数幂八度 `342.6/685.1 Hz`）、`02 波`（`waves=99/98` `1494.4/2988.8`、`1484.2/2968.5 Hz` + 桥体接近低鸣 `0.0412`）、`03 灯`（`peekSide` `110/62 Hz` `0.18` + `zero=2` `159.1/318.2 Hz` `0.15`）、`04 红线`（推离 `293.7/440 Hz` sawtooth `0.155`、放回 triangle `0.16`）、`05 教室`（分区 `392/523.3 Hz` `0.13`、黑板 `440/554.4 Hz` `0.12`）。
  - `1440×900` 宽屏开关与「再深入一点」目检正常；注意 SwiftShader 下 `1s` 内 `tickPrimeAudio` 的 `rAF` 扫描尚未到达第一个素数 `p=2`（其 `playChime` 异步 `resume()` 路径由代码与单测覆盖）。
- **未做**：尚未 `git commit` / `git push`；未在真实扬声器、Safari/Firefox、`suspended` 初始态真机 WebKit 手势解锁、以及 Open-Science 1.4.5 原生包中复测听感。

### 补充：修复 `reducedMotion` `03 灯` 阅读态黑帧与羊皮纸按钮对比度 + 跨浏览器/扬声器 PCM 复测（2026-12-27）

- **改了什么**：
  - `presentation/unified/critical-line.js`：修复两处导致 `reducedMotion: 'reduce'` 下 `03 灯` 阅读态上屏黑帧的根因——(1) `st.veil` 原本无视 `reducedMotion` 固定按 `-dt * 1.1` 渐隐（落地 5 帧仍为 `0.89`、切阅读态后仍为 `0.60`），改为 `reducedMotion` 下直接归零/到位；(2) `resize(w, h, { redraw = true } = {})` 在 `setSize()` 清空画布后同步补画一帧（`captureFrom` 内部传 `{ redraw: false }` 避免重复渲染）。
  - `presentation/unified/page.html`：修复截图目检发现的羊皮纸阅读面板内 `.wn-quiet[aria-pressed="true"]`（`精度环：60 位`）浅金底浅字对比度缺陷，提升 `.world-note .desk-read-body button.wn-quiet[aria-pressed="true"]` 优先级并改为深砖红底 `#7a2d1a` + 浅米字 `#fff4e0`。
  - `tests/world-places.test.mjs`：新增 `reducedMotion` `st.veil` 即时清零与 `resize` 同步重绘断言。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,635,211 字节**，SHA-256 `64ecdb2fe2f8792c1681796f15e900070a971845398af90ebab59c9ff30eab85`（`legacyFiles: 0`）。
  - `npm test`：**157 / 157 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测结果（按用户要求跳过 Open-Science 1.4.5 导入导出）**：
  - **Firefox 162.0.2（无头 + WebDriver BiDi 真实指针点击，`prefersReducedMotion: 1`，0 控制台错误）**：初始 `AudioContext` 状态实测为 `suspended`；真实点击 `♪` 后完成 `suspended → running` 解锁并先 `resume` 后调度 `110/220 Hz` 确认音；`03 灯` `peekSide`（`110/62 Hz` 三角波）与 `04 红线` 推离（`293.7/440 Hz` 锯齿波）均 `stateAtStart: "running"`、`startedAfterResume: true`；`03 灯` 阅读态 `veilBefore: 0`、`veil: 0`。
  - **有头 Chrome for Testing（Metal + 路由至 `MacBook Pro扬声器` + `AnalyserNode` PCM 采样，0 控制台/页面报错）**：
    - `reducedMotion: 'reduce'` `03 灯` 阅读态：`before.veil: 0`、`after.veil: 0`、上屏 `720×267` 平均亮度 `112.5`、`maxLum: 243`、`nonDarkPct: 99.9%`；已目检修复后截图，上屏日食与红线灯排清晰正常，羊皮纸内 `精度环：60 位` 按钮深砖红底浅字对比清晰。
    - `AnalyserNode` 真实波形幅度（无破音，peak < 1.0）：`03 灯` `peekSide` `maxRms: 0.07159` / `maxPeak: 0.18347`；`04 红线` 推离 `maxRms: 0.06099` / `maxPeak: 0.19325`；`02 波` `explorable.js`「▶ 听素数节拍」实测完整五声扫频 `261.6 → 293.7 → 329.6 → 392 → 440 → 523.3 Hz`（`maxRms: 0.03126` / `maxPeak: 0.07184`）。注：首帧 `onToggle` 的 `AnalyserNode` 因探针上下文被替换未挂到首次创建的 `sharedAudioCtx`，仅其振荡器（`110/220 Hz` `startedAfterResume: true`）被记录，未补跑。
  - **Safari.app / Playwright WebKit（`webkit-2336`）**：
    - `safaridriver -p` 返回 `500`：未开启 Safari 开发者菜单「允许远程自动化」（未擅自修改系统设置）。
    - Playwright `webkit-2336` 在当前 macOS 系统 `WebKit.framework` 下因 `dyld` 符号不匹配（`Symbol not found: _OBJC_CLASS_$__WKBrowserContext`）启动崩溃，未能在自动化中运行真机 WebKit 音频解锁。
- **未做**：按用户要求跳过 Open-Science 1.4.5 导入/导出测试；主观人耳试听、Safari 实机手势解锁与 `webkit-2336` 环境兼容仍未完成；尚未 `git commit` / `git push`。

### 补充：8 幕故事阶段离线交互式配乐（2026-12-27）

- **改了什么**：
  - `presentation/unified/app.js`：新增 `createStoryScore()`（复用 `withAudioCtx` 与共享 `DynamicsCompressorNode`，100% 离线 Web Audio，无外置音频文件），由持续低音铺底（`sine` + `triangle` + 低通滤波）、温暖短混响延迟总线（`0.31s` 延迟 + `1150 Hz` 低通反馈）、毛毡钢琴/竖琴质感双振荡动机与日出长和弦构成。覆盖全部 8 幕（D Dorian → D Major/Lydian 弧线）：序幕烛光书房、第一幕素数脚步与落石钟声（`PRIME_MARKS`）、第二幕高斯斜坡、第三幕海洋与点亮百灯、第四幕「黎曼猜想」日出全和弦（`dawn4`）与回落书房、第五幕三全音与随 `push` 实时失谐（`+95 * push` cents）、第六幕马焦雷湖挽歌与火炬传递、第七幕 2026 现代脉冲与日出重现收束（`dawn7`）。
  - **交互音效与手势联动**：`startStory()` 在有效用户手势（点击「听故事」/「听这一段」）且用户未主动静音（`!userMutedSound`）时自动开启 `sound: true`；直达 `?story=0` 无手势仍保持静音。猜素数（`guess`）与推波浪（`waves`）触发对应提示音；暂停、静音、切标签页（`visibilitychange`）、跳过或结束均平滑淡出 `bus`（`0.0001`）。
  - `presentation/unified/world-story.js` & `presentation/unified/page.html`：在 `.cs-bar` 控制栏新增 `♪` 配乐开关（`.cs-b.cs-snd`），同步 `store.get('sound')`；静音态为暗化斜杠 `::after`，开启态为暖金渐变圆钮与微光；向 `services.score` 同步 `sync` / `accent` / `stop`。保留 `world-story.js` 无禁用数学函数契约。
  - `tests/world-places.test.mjs`：新增 8 幕配乐、静音感知、故事栏 `♪` 按钮与离线零外置音频断言。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,649,342 字节**，SHA-256 `403f4f35e0f41a73cd5889f1f5632e68fed31512d388ad5801e8fe4dfeb49374`（`legacyFiles: 0`）。
  - `npm test`：**158 / 158 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测结果（0 控制台/页面报错）**：
  - **有头 Chrome for Testing（Metal + `MacBook Pro扬声器` + `AnalyserNode` PCM 采样）**：
    - 点击 `#guideToggle`（`听故事`）自动开启 `sound: true`，序幕 `73.4/110 Hz` 铺底 + `293.7/440 Hz` 动机 `maxRms: 0.06327` / `maxPeak: 0.1414`。
    - 跨幕跳转：`scene1_primes`（含落石钟声 `523.3/1046.5 Hz`）`maxRms: 0.06923` / `maxPeak: 0.18639`；`scene4_dawn`（日出和弦 `146.8/220/293.7/370 Hz`）`maxRms: 0.10982` / `maxPeak: 0.30598`；`scene5_pushed`（失谐 `370/523.3 Hz`）`maxRms: 0.08668` / `maxPeak: 0.23072`；`scene7_coda`（收束和弦）`maxRms: 0.10496` / `maxPeak: 0.27418`（全程无破音）。
    - 暂停、静音、跳过均平滑把 `bus` 淡出至 `0.0001`；手动静音后再次点击「听故事」保持 `sound: false`；直达 `?story=0` 初始 `sound: false`（0 振荡器），点击 `.cs-b.cs-snd` 后立即奏响（`maxRms: 0.05326` / `maxPeak: 0.10106`）。
  - **Firefox 162.0.2（无头 + WebDriver BiDi 真实指针点击）**：`?story=0` 初始 `sound: false`，点击 `.cs-b.cs-snd` 完成 `suspended → running` 解锁并先 `resume` 后调度 `73.4/110/293.7/587.3 Hz`，0 错误。
  - 截图目检：`720×850` 分屏开启/静音态与 `390×844` 手机端 `.cs-bar` 布局已查看确认。
- **未做**：主观人耳听感微调（乐句/音量/混响平衡）、Safari 实机手势解锁与 `git commit` / `git push` 待你确认。

### 补充：默认开启音乐 + 参考科普视频风格升级 8 幕配乐 v2（2026-12-27）

- **参考音频核对**：从本机既有黎曼猜想科普成片（`.local/deliverables/riemann-classroom-codevideo-4k-69p5s.mp4`、`riemann-classroom-4k-60s-clean.mp4`）抽取音轨并试听分析：风格为新古典科普纪录片——开场 `Dm9` 钢琴和弦与晶体竖琴上行琶音、温暖立体声弦乐长音、流动柔和的毛毡钢琴分解和弦以及明亮的大厅混响，尾声柔和落回主和弦。
- **改了什么**：
  - `presentation/unified/place-state.js` & `page.html`：`sound` 默认改为 `true`（`#soundToggle` 初始文案 `声音 · 开`、`aria-pressed="true"`）。
  - `presentation/unified/app.js`：
    - `withAudioCtx(fn, { allowAutoplay = false } = {})` 允许故事配乐在支持自动播放的环境直接出声；新增独立 `bindAudioUnlock()` 在启动即绑定 `pointerdown`/`keydown`/`touchstart`/`click` 首次手势解锁（仅在 `store.get('sound')` 为 `true` 时生效，不覆盖用户手动静音），并修复 `pendingBuild` 在 `running` 后可能未复位的隐患。
    - 重写 `createStoryScore()` 为四层离线新古典纪录片管弦配乐：**算法立体声大厅卷积混响**（`makeReverbIR`，`2.4s` 低通阻尼 IR，降级 `DelayNode`）、**温暖低音铺底**（`subOsc1/2` 低通 `165 Hz`）、**四声部立体声弦乐合奏垫**（`±5.5 cents` 失谐 + `StereoPannerNode` 展宽 + `0.11 Hz` 呼吸 LFO 滤波）、**动态毛毡钢琴琶音**（三次谐波 + 逐音低通滤波包络 + 乐句力度起伏 + 立体声分布），叠加**晶体竖琴/钢片琴琶音**（`harpCascade`：序幕开场、素数落石、百灯点亮、第四幕日出、第七幕重现与尾声）和克制的**低频脉冲**（`softPulse`）。编排完整四和弦情绪进行（`Dm9 → Bbmaj7 → Fmaj9 → Cadd9`、第四幕日出/第七幕收束 `Dmaj9`、第五幕 `F#m7b5 → Dm(maj7) → BbMaj7#11 → A7sus4` 并随 `push` 实时失谐）。
    - 试听后轻微抬高母线电平与混响比例（`master: 0.96`、`dry: 0.84`、`wet: 0.48`、`subGain: 0.105`、`bus: 1.0`），兼顾笔记本外放清晰度与无破音余量。
  - `tests/world-places.test.mjs`：更新 `sound: [ true, Boolean ]`、`#soundToggle` 默认开启、`withAudioCtx` 新签名及卷积混响/钢琴/竖琴/脉冲/和弦进行断言。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,660,103 字节**，SHA-256 `8597f0a01ce6f8348c89d2ad1472d3b14441b0f38ca7337392b777d2de2531c7`（`legacyFiles: 0`）。
  - `npm test`：**158 / 158 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与试听**：
  - **有头 Chrome（Metal + `ScriptProcessorNode` 立体声录音 16.21s，0 报错）**：直达 `?story=0` 无点击即自动 `sound: true`、`cs-b cs-snd is-on`、`bus: 0.92`，实录序幕/第四幕日出/第五幕失谐/第七幕尾声 `rms: 0.0558`、`peak: 0.2297`（无破音）；实际用 `read_file` 聆听导出的 `preview-v2.m4a`，和弦过渡顺滑、立体声混响自然、无爆音杂音、情绪走向贴近参考科普成片。注：微调母线电平后仅重跑单测与 Firefox BiDi，未重复录制第二个 `.m4a` 样本。
  - **Firefox 162.0.2（无头 + WebDriver BiDi，0 报错）**：`?story=0` 默认 `sound: true`、`sndOn: true`；首次点击非静音按钮（`›` 下一句）即完成 `suspended → running` 解锁并立即调度 `30 / 30` 个 `running` 振荡器。
- **未做**：Safari 实机手势解锁、主观人耳听感最终确认、`npm run preview` 常驻服务（按需启动）以及 `git commit` / `git push`。

### 补充：第七幕收尾溶入 43 号岛教室窗与教室轻柔环境配乐（2026-12-27）

- **改了什么**：
  - `presentation/unified/world-story.js`：第七幕 `37.0s–42.0s` 将 1859 手稿（*"es ist sehr wahrscheinlich / 很有可能"*）平滑溶解过渡到 43 号岛向阳暖光教室高窗（隐藏人物、淡出 `S.melt`、推近至 `zoom: 0.35`）；收尾浮层增加过渡句 `他没有等到答案。后来的人，在这扇窗里接着找。`、主按钮 `穿窗走进教室 →`（`finish('room')`，直接连续飞入教室）、次按钮 `退回全景看五站`（`finish('end')`）与 `再看一遍`；2D 降级绘制补齐 `T > 38.5s` 暖光拱窗；修复 `finish('room')` 中 `enterRoomAmbient()` 调用时机（移至 `store.set({ story: -1 })` 之后），消除穿窗起飞瞬间 `bus` 短暂跌落至 `0.0001` 的闪烁。
  - `presentation/unified/page.html`：收尾浮层改为居中竖排栈式布局（毛玻璃副标胶囊 + 双按钮主次层级 + 柔和重播按钮），补齐 `max-width:680px` 移动端适配样式。
  - `presentation/unified/app.js`：`fadeBus()` 支持目标电平参数；`createStoryScore()` 新增教室轻柔环境配乐（`Dmaj9 → Bm9 → Gmaj9 → Aadd9`，`bus: 0.42`，`410 Hz` 低通温暖弦乐与带呼吸留白的稀疏毛毡钢琴，无低频脉冲），暴露 `enterRoomAmbient()` / `setRoomAmbient()`；新增 `syncRoomAmbient()` 联动 `host`/`story`/`sound`/`beneath` 与 `passWindow`；`teller()` → `services.onEnd` 处理 `how === 'room'`（WebGL 连续穿窗直达教室，`!worldReady()` 降级直切 `classroom`），保持 `skip`/`end` 统一回正面全景不变。
  - `tests/world-places.test.mjs`：新增第七幕溶入 43 号岛教室窗、教室交接与轻柔环境配乐静态契约测试。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,667,304 字节**，SHA-256 `97b31b459c8da55a86c5507ff02cb7b27fc936c70e938b8c87299441e16a571f`（`legacyFiles: 0`）。
  - `npm test`：**159 / 159 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome for Testing + Metal + `AnalyserNode` PCM，0 控制台/页面报错）**：
  - 已目检 `T=38.6s` 手稿溶解态与 `42.0s` 教室窗收尾态（`720×850` 分屏、`1440×900` 桌面、独立上下文 `390×844` 竖屏）：溶解过渡自然，分屏与桌面端浮层清晰居于夜空无遮挡。
  - 点击 `穿窗走进教室 →` 连续飞入教室并落地 `01 · 1859`（「很有可能」）黑板与 `♪` 开启态；全程 `bus` 目标从 `0.0001`（故事停顿态 `t=3874`）直接平滑抬升至 `0.42`（`t=3880, tau=0.85`）并在落地教室后保持 `0.42`（`t=6868`），无跌落闪烁；实测教室环境音 PCM `maxRms: 0.03908` / `maxPeak: 0.07165`（柔和无破音）。
  - 教室内静音（`sound: false` → `bus: 0.0001`）、取消静音（`sound: true` → `bus: 0.42`）、离开教室返回全景（`critical`/`front` → `bus: 0.0001`）均正常；次按钮 `退回全景看五站` 落地 `critical` / `front` / `note: true` / `storyActive: false` / `bus: 0.0001`。
  - 附注：`390×844` 竖屏独立上下文收尾画面中按钮无重叠，但教室高窗位置略偏下、部分被底栏字幕遮挡（待按需微调竖屏收尾镜头）。另外测试中发现连续跨 `540px` 缩放（`720 → 390 → 720`）会触发 `world-stage.js` 既有 `280ms` 重建防抖，已在验证脚本中拆分为独立竖屏上下文避免竞态。
- **未做**：按用户要求跳过 Open-Science 1.4.5 导入导出测试；主观人耳实听、Safari 真机手势解锁、`390×844` 竖屏收尾镜头微调，以及 `git commit` / `git push`（未获授权，不提交）。

### 补充：教室外实时透窗看见真实 3D 教室内部（2026-12-27）

- **改了什么**：
  - `presentation/unified/page.html`：调整 `.critical-stage` 为 `z-index:auto; background:transparent;`（其 `<canvas>` 显式 `z-index:2`，提示/遮罩 `z-index:4`，故事层保持 `z-index:5/6/60`），避免 `#presentation-classroom.is-portal`（`z-index:3`）遮挡任何文字或浮层；新增 `#presentation-classroom.is-portal.is-peek` 透明度过渡，并补齐分屏模式下 `#presentation-classroom.is-portal` 与 `#presentation-critical` 同框的 `top`/`bottom`/`left`/`right` 规则。
  - `presentation/unified/world-places.js`：`portalFrame()` 透出离轴视锥偏移 `roomCam.shiftX = pr[8]; roomCam.shiftY = pr[9];`。
  - `presentation/unified/scene.js`：`portal` 新增 `syncPortalSize()` 同步分屏/桌面缩放尺寸；`portal.frame(f)` 同步应用 `f.shiftX` / `f.shiftY` 到教室 `camera.projectionMatrix` 并重算逆矩阵，修复桌面端右侧 `.world-note` 打开时左半扇窗错位露灰边的问题。
  - `presentation/unified/world-stage.js`：引入非覆盖式 `portalFrameCb` 并挂载 `services.onWorldFrame?.(w, st)`；暴露 `isDeskBusy()`；`setDeskBusy(true)`/`sleep()`/`hide()`/`dim(true)` 主动收起透窗；`leaveRoom()` 在退出教室后持续保留透窗裁切画面直达回望点。
  - `presentation/unified/app.js`：新增 `ensureClassroomWarm()`、`endWindowPeek()` 与 `updateWindowPeek()`（覆盖 `05 教室` 窗外、第七幕 `T >= 38.2s` 淡入溶现与离开教室回望，远离教室即彻底关闭零开销；缓存键含位姿、视锥偏移 `shiftX`/`shiftY`、尺寸与昼夜）；`roomSide.begin()` 与 `passWindow('out')` 无缝交接避免闪烁；`activatePresentation('critical')` 后仅在 `!windowPeekOn && !placeBusy` 时隐藏 `#presentation-classroom`；`classroom.deactivate({ resume: true })` 保留 WebGL 上下文，`releaseClassroom()` 重置 `classroomReadyForPeek = false`。
  - `tests/world-places.test.mjs`：新增实时透窗分层、分屏对齐与 `shiftX`/`shiftY` 透传静态契约测试。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,673,726 字节**，SHA-256 `753cb0f1998b8ecd576c3f6a869846e6f1c5f10d6dfcce29496f6d6a3d01f14b`（`legacyFiles: 0`）。
  - `npm test`：**160 / 160 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome for Testing + Metal，0 控制台/页面报错）**：
  - 已目检 5 张截图确认整扇高窗清晰显示真实 3D 教室内部（黑板、书架、课桌、梁木与窗格严丝合缝，无灰边错位或浮层遮挡）：
    - 桌面端 `1280×800` `05 教室` 窗外（`hidden: false`、`is-portal is-peek`、`opacity: "1"`）与穿窗进入再退回后保持透窗；
    - 分屏 `720×850` `05 教室` 窗外（`#presentation-classroom` 与 `#presentation-critical` 边框 `maxDelta: 0`）与第七幕 `T=42.0s` 收尾；
    - 独立竖屏上下文 `390×844` 第七幕 `T=42.0s` 收尾（字幕位于窗面之上，未受遮挡）。
  - 切往 `01 台阶` 后验证 `#presentation-classroom.hidden === true`、`isPortal: false`、`clipPath: ""`（零残留渲染）。
- **未做**：附注桌面端白底 `.world-note` 卡片左下角既有「声音 · 开」胶囊对比度偏低（未在本次范围修改）；`390×844` 竖屏收尾镜头位置略低；Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。

### 补充：故事「跳过」自适应切换与正面全景双入口升级（2026-12-27）

- **改了什么**：
  - `presentation/unified/world-story.js`：底栏原「跳过」按钮增加 `syncSkip()` 上下文同步——第 0–6 幕及第 7 幕前半段保持「跳过」回正面全景；第 7 幕 `T >= 37.0s`（已溶出 43 号岛教室窗）自动切换为「走进教室 →」（`.is-room-cta`），点击直接执行 `finish('room')` 穿窗进教室（`Esc` 仍统一回正面全景）。
  - `presentation/unified/world-notes.js`：
    - 宽屏（`>=1040px`）`NOTES.front()` 升级为「黎曼世界 · 五站总览」，替换原“黎曼的灯停在 01 台阶旁”，提供零前置说明、双主次出口（「从 01 台阶开始 →」+「直接进 05 教室」）及 `.wn-list` 五站直达清单；`footer()` 在 `id === 'front'` 时显示「从头听黎曼的故事」（保留单一声音开关工厂契约）。
    - 分屏（`<1040px`）`deskFront()` 标题更新为「五站全景」并同步文案；展开态增加「直接进 05 教室 →」，折叠态升级为双按钮「从台阶开始」+「进教室」（`.desk-collapsed-acts`）。
  - `presentation/unified/app.js`：`passWindow('in')` 在声音开启且非故事态时提前设置 `roomFlightMusic = true; syncRoomAmbient();`（并在 `finally` 复位），使从全景直飞或从窗外飞入教室均可平滑渐入教室轻柔环境配乐。
  - `presentation/unified/page.html`：修复宽屏白底 `.world-note button.wn-quiet[aria-pressed="true"]` 对比度（改为深松绿文字与边框 + 浅绿底）；补充 `.cs .cs-t.is-room-cta` 与折叠态 `.desk-collapsed-acts` 样式。
  - `tests/world-places.test.mjs`：新增第七幕底栏按钮自适应、五站总览双入口、白底声音按钮对比度及直飞教室配乐契约测试。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,676,017 字节**，SHA-256 `f2aca5f123d6bbb48e5911dbd961ed6ad267c9eea59b233cb3882c9e290dd09d`（`sourceCommit: 6a253bb384ab0c20afd66d914549c2635071d149`，`legacyFiles: 0`）。
  - `npm test`：**161 / 161 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome for Testing + Metal，0 控制台/页面报错）**：
  - 桌面端 `1280×800` 第 0 幕点「跳过」落地 `黎曼世界 · 五站总览`（5 站齐备、双按钮清晰、「声音 · 开」松绿字对比度 `rgb(30, 70, 58)`）；点击「直接进 05 教室」顺利飞入教室并拉起轻柔环境配乐（`bus: 0.42`）。
  - 分屏 `720×850` 第 0 幕点「跳过」折叠态双按钮（「从台阶开始」/「进教室」）无重叠无裁切；展开态显示五站时间线与「直接进 05 教室 →」。
  - 分屏 `720×850` 第七幕 `T = 39.5s` 底栏按钮已变为「走进教室 →」（`.is-room-cta`），点击直接穿窗落地教室（未退回全景）。
- **未做**：附注分屏 `720×850` 展开态五站时间线节点标题与问句之间缺少水平留白（既有样式，未改动）；Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。

## 2026-12-27 05 教室重构为“活的研究室”：研究档案、放映角、工具台、书桌与更新程序（本地工作树，待提交）

- **改了什么**：
  - **单一数据源**：新增 `presentation/research/archives.json`（schemaVersion 1；快照 2026-12-27；6 个主题、20 个来源、9 条主张、7 份档案、3 部 76/62/64 秒分镜、7 条前沿动态、19 节点/19 边/10 事件研究地图；计数声明 `counts` 由构建校验）与 `presentation/adapters/research-archives.mjs`（校验悬挂引用、重复 ID、缺失来源/日期、无效 sourceRef/锚点、枚举与计数）。
  - **Family 384 全链路**：`archive:oai-family-384`（OpenAI/math 2026-12-12 提交 `2c4c41bc28c6b9ea621a8ca587988cfff55c269c`，`lean/docs/384.md`，预印本 December 11, 2026 edition）写入命题/范围/来源/检查表（外部核对 `not-found`、本项目 `project-not-run`）/11 条逐段精读/论证结构；更新 `upd:oai-384`、`upd:alpoge-short`、三条 arXiv（2612.41354、2612.39589、2612.39031）与 `claim:mit-384-unsupported`（旧“MIT 验证 ✓”无直接证据，展示层不沿用）。
  - **研究墙**：内置快照、更新程序（`scripts/update-research.mjs`：候选 added/modified/stale、失败处理、去重、Clay 可见文本哈希、定时说明见 `presentation/research/UPDATE.md`，未启用定时）、页内 GitHub 检查/导入更新文件/AI 粘贴 → 待核对；主题关注、上次访问后新增；研究地图关系图/时间回看/并排比较（含 Family 384 vs 7/8 vs Alpöge）。
  - **放映角**：五层深度（一句话/三分钟/逐段精读/论证结构/讲解短片）、语言/难度/时长/重点、可编辑旁白与时长、AI 分镜任务单与 JSON 导入（标“AI 草稿，待核对”并对未知锚点警告）、页内播放器（播放/暂停/进度/速度/字幕/看当前出处回逐段精读）、MP4 命令、Open-Science 影片步骤与按钮（仅在宿主声明 `openFilm` 时显示）。
  - **书架 / 工具台 / 书桌**：书架五类 + 全文搜索 + 三份推荐 + 研究问题/主张边界/来源登记；工具台五件离线工具（零点计算器、ζ 函数查看器、素数与零点工作台、间距统计、数据表）支持自由输入、预设、前后对比、导出 CSV/PNG、方法与局限、放入资料夹、真实 Python 命令、Worker + 分段降级与取消；书桌资料夹/笔记/问题、版本变化提示（不静默替换）、导出 MD/JSON/数据与导入重开、清空、可编辑 AI 简报；本机存储不可用时退回会话内存。
  - **代码结构**：新增 `presentation/unified/research-{archives,tools,media,dossier,update,room}.js` 与 `research-room.css`；`app.js`/`scene.js`/`world-notes.js` 只做挂载、入口与清理；`scripts/render-storyboard.mjs`（Chrome 无头截图 + macOS `say` + ffmpeg 输出横/竖 MP4 与 SRT）；新增独立脚本 `research/starters/{zero_calculator,zero_spacing,zeta_value}.py`。
  - **清理**：旧六块黑板、旧任务台 `RESEARCH_QUESTS`、假 print 命令、真假翻牌、旧侧卡/340px 窄卡、“下一站：台阶”主按钮、过期“天文台”文案与旧 HUD 已移除或隐藏；旧链接由 `LEGACY_BOARD_TARGETS` 与 `PlaceState.ZONE_ALIASES` 重定向；测试替换与 2026 冲突清单见 `presentation/research/CLEANUP.md`；`data/` 冻结资料、历史运行、旧验收证据与 `STATUS.md` 历史未动。
  - **文档**：重写 `presentation/library-map.md`；更新 `research/SOURCES.md`（Family 384 来源、MIT 较短证明页、三条 arXiv、Clay 状态、独立脚本）与 `research/CLAIMS.md`（C-009–C-014 与“OpenAI 证明了完整黎曼猜想”边界修正）；新增 `presentation/research/CLEANUP.md`、`presentation/research/UPDATE.md`。
- **构建与单测**：
  - `node scripts/local-presentation.mjs`：`.local/build/presentation.html` 为 **4,942,481 字节**，SHA-256 `a4107346261789e912bf4955157ac493df2bf8c653a514116bb967a000db66e2`；基线 `004a153` 在临时 worktree 构建为 4,676,017 字节（+266,464 字节，+5.70%）；`legacyFiles: 0`。
  - `npm test`：**170 / 170 通过**（含新增 `tests/research-room.test.mjs`、`tests/update-research.test.mjs`）；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与证据（均在 `.local/acceptance/2026-12-27-research-room/`，未覆盖旧证据）**：
  - **浏览器验收（Playwright + Chrome，4 个脚本，共 252 项检查全部通过）**：`browser/a-core.mjs` 96/96（Family 384 进门→研究墙→档案→比较→分层解读→短片→资料夹→AI 简报；搜索；书架；书桌持久化/版本提示/导出导入/清空；页内更新导入/去重/坏文件/AI 粘贴/待核对持久化）；`b-tools.mjs` 57/57（五工具、前 100 零点≈14.1347251417–236.5242296658、第 300–500 个与 #1000≈1419.4224809459、ζ(0.3+20i)=0.268994415754−1.288423418048i、超范围转 Python、CSV/PNG 导出、资料夹、取消、Worker 不可用时分段降级）；`c-screen-links.mjs` 53/53（放映角五深度/四参数/编辑/AI 草稿/Open-Science 按钮门控；旧链接 `zone=board/实验台/放映幕/书桌`、`?board=board:2026` 等重定向；前四站 `?place=isles/waves/lamps/sea` 与 `?view=2d` 故事可载入）；`d-resilience.mjs` 46/46（1440 宽屏铺满无侧卡、720×850 分屏展开/收回、420×900 触屏、720×560 折叠展开、存储不可用、剪贴板/下载受限、离线、无 WebGL、iframe ready 消息、减少动态效果、键盘、返回保留阅读位置/搜索/参数）。
  - **数值核对**：浏览器前 100 个零点与冻结数据最大差 1.1368683772161603e-13；第 200/500/1000 个与 mpmath 一致；线外 ζ 48 抽样最坏相对误差 1.57e-13；间距 300–500 均值 1.001441、Poisson RMS 0.388070、GUE RMS 0.077015（与独立 Python 一致）。
  - **全新 Python 3.13 环境**（`.local/acceptance/2026-12-27-research-room/fresh-venv`，mpmath 1.4.1 新装；numpy/matplotlib/pillow 因 PyPI 过慢从本机 uv 缓存拷入并注明）：`zero_calculator.py`（1–100、300–500）、`zero_spacing.py`（300–500）、`zeta_value.py`（0.3+20i）实跑成功；现有 `explore_prime_waves.py` 不带 `--zeros-csv` 明确报 `FileNotFoundError` 并提示参数，带 `--zeros-csv zeros-100.csv` 成功；`explore_critical_strip_map.py` 与 `run_zero_precision.py` 实跑成功（输出在 `standalone/out-prime|out-strip|out-precision`）。
  - **MP4**：`video/family-384-landscape.mp4`（1280×720，96.03s，2,088,176 字节，16.7s 渲染）与 `video/family-384-portrait.mp4`（720×1280，96.03s，2,178,030 字节，16.6s 渲染），ffprobe 确认 h264+aac，已抽帧目检画面/中文字幕/出处行；附 `.srt` 与 JSON 摘要。
  - **更新程序真实运行**（`update/`）：7/8 来源成功；`openai-history` 在 Node 直连 `raw.githubusercontent.com` 超时（`fetch failed`；curl 走代理可访问）→ 1 条 `stale:failed:openai-history:upd:oai-384`；快照日即当天故 `added/modified` 为 0；重复运行去重且 Clay 文本哈希稳定。页内 GitHub 检查实跑“新增候选 0，重复 0”，arXiv/MIT/Clay 标明需其他入口。
  - **随机抽查**：7 份档案与 20 条来源逐条核对标题/作者/日期/版本/URL/锚点与证据状态；11 条 Family 384 逐段精读逐条核对原文位置。
- **未做 / 仍待决定**：
  - Lean/Comparator 未重跑（`not-run`）；未找到 Family 384 外部核对页（`not-found`）；未产生 Open-Science 1.4.5 原生包、未做导入/Fork/导出/影片实测（产品能力门控只验证了“未声明不显示按钮 / 声明 openFilm 才出现并调用”）。
  - 前四站/故事/旧视频的 2026 年冲突只列出未改（见 `presentation/research/CLEANUP.md` 第三节）：`story.js` 第 2491 行“两项独立的成果”、`world-story.js` 第七幕“两项”、`scene.js` 2026 两列场景、`assets/cinematic-classroom/codevideo_stage.js:1542` 的“MIT 验证 ✓ / 约 20 万行 Lean 4 / 数学界重磅突破”。
  - 定时任务未开启；`git commit` / `git push` 未执行（未获授权）。

### 补充：05 教室审计回归修复与方向 A 落地（2026-12-27）

- **改了什么**：
  - **P0（3D 镜头与北墙黑板）**：`presentation/unified/scene.js` 修复 `fitOverview()` 在章节隐藏时直接 return 的回归（回退到所有 `boards` 及保底包围盒）；`setBoardDeck()` 无章节时为 `Board_1..6` 绘制 6 块深绿建筑感研究室黑板（`researchWallBoardMaterial`，含 `exhibitAction: { kind: 'room-zone', zone }` 点击直达对应区域）。`presentation/unified/app.js` 修复 `passWindow('in')` 残留旧 `focusBoard('board:1859')` 调用（改为 `focusVista('overview')`），接入 `room-zone` 点击处理，并在 `updateSpatialPins()` 增加视口边距裁切，消除边缘半截标注。
  - **P1（方向 A：桌面默认 3D 教室 + 可展开浮动研究室）**：`presentation/unified/page.html` 新增底部悬浮栏 `#roomDock`（5 个位置快捷入口、`打开研究室`、`#roomDockSound`）；`presentation/unified/app.js` 引入 `researchRoomOpen`（普通到达默认为 `false`，点击区域/黑板/`#roomDock`/`资料 23` 或带 `zone` 深链时打开；无 WebGL 回退时强制为 `true`；`Esc` 优先关闭浮动面板回到 3D）；`presentation/unified/research-room.js` 页头增加 `♪ 开`/`♪ 关` 与桌面端 `看 3D 教室` / `← 回到世界`；`presentation/unified/research-room.css` 将 `#researchRoom` 改为带圆角与黄铜细边的浮动工作区，`#backToWorld` 与空间标注在 3D 教室态保留、仅在 `room-panel-open` 时隐藏；`presentation/unified/app.js` 修复分屏点击 `资料 23` 自动展开为 `'read'` 模式，并在 `goToPlace()` 离开教室时将分屏 `'read'` 复位为 `'operate'`（覆盖直接 `?place=room` 启动跳过 `passWindow('out')` 的路径）。
  - **P1/P2（文案与第七幕同步）**：`presentation/research/archives.json` 清理三条置顶进展（`upd:oai-384`、`upd:alpoge-short`、`upd:arxiv-41354`）的内部审计腔；`presentation/unified/research-room.js` 将置顶卡的“收录/核对/人工审阅”移入可折叠的「来源」中；`presentation/unified/world-stage.js` 移除过期提示「点下屏的黑板」；`presentation/unified/world-notes.js` 导出 `setPanelMode`、抬高 `is-room` 下 `measureOperatePx()`（`290–350px`），并在分屏窗外 `05 教室` 增加 5 个快捷区域入口；`presentation/unified/world-story.js` 更新第七幕 `SCENES[7]` 与 `DEEPER[7]` 纳入 **Family 384（2026-12-12）**（保持 `Alpöge` 仅出现 1 次及单句 ≤26 汉字）；同步更新 `tests/world-story.test.mjs` 并在 `tests/world-places.test.mjs` 新增回归测试。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,956,119 字节**，SHA-256 `911a946ea2cfde56f6340d976024acb4b753f5089457d16b716f8b2f7c24c63b`（`sourceCommit: b78d931c6ebc93db5fb24ecd52f339cb5d327702`，`legacyFiles: 0`）。
  - `npm test`：**171 / 171 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome for Testing + Metal，7 张截图，0 控制台/页面报错）**：
  - 桌面端 `1280×800`：`?place=room` 落地真实 3D 教室（6 块深绿黑板清晰、空间标注无边缘裁切、`#backToWorld` 与 `#roomDock` 可见）；点 `#roomDockOpen` 打开浮动 `#researchRoom`（`♪ 开` / `看 3D 教室` / `← 回到世界`，置顶卡日期清爽）；按 `Esc` 优先收起面板回到 3D；点 `← 回到世界` 退回窗外后透过高窗清晰可见 6 块深绿黑板。
  - 分屏 `720×850`：`?place=room` 初始 `deskH: 350px`、`h1Visible: true`、`searchVisible: true`；点 `资料 23` 自动展开至 `panel: "read"`（书架）；点 `← 回到世界` 后复位为 `panel: "operate"`，完整显示「从高窗飞进去」与 5 个快捷区域按钮。
  - 竖屏 `390×844`：`?place=room` 上方 3D 教室与下方研究室标题及搜索框均直接可见。
- **未做**：Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。


- **改了什么**：
  - **新增实体双页纸书阅读器**：创建离线模块 `presentation/unified/book-reader.js`（已注册进 `scripts/build-unified-presentation.mjs` 与 `page.html` 的 `/*BOOKREADER*/` 槽位），导出 3 层共 23 册 `SHELF_CATALOG`、`TIER_LABELS`、`CODE_SCRIPTS` 与 `createBookReader()`。宽屏对开双页（中缝折痕阴影 + 丝带书签 + 天头地脚页码 + 章节跳转胶囊），窄屏自动切单页；亮色象牙纸 / `body.room-night` 暖烛羊皮纸双模式；完整支持核心档案（扉页 / 三分钟 / 逐段精读 / 论证与核对）、离线全文导读、外部经典名著/论文、Python 复现脚本集与主张边界登记册 5 类书页。
  - **升级东墙 3 层大书架（免悬停读清标题）**：`presentation/unified/scene.js` 将东墙书架扩为 `3.44×3.38×0.40m`（Bay 2 正中），配顶部深绿铭牌 `黎曼猜想图书馆 · 23 册藏书`（两侧 2 盏暖金壁灯对称避让）、每层分类铜牌、6 册正面斜立精装封面（`512×640` 定制线描插画 + 大号衬线标题）与 17 册宽书脊（`256×720` 高清竖排中文 + 水平紧凑英文短词）。点击书本直接走 `exhibitAction: { kind: 'room-book', bookId }` 抽出并摊开实体纸书，绝不打开 iPad；北墙 03/04/05 黑板桥接按钮也改为直接翻开对应档案书。
  - **转身入口、特写浮条与 iPad 2 标签（选项 1）**：`page.html`、`research-room.css`、`app.js` 与 `world-notes.js` 新增左下角 `📖 东墙书架`（`#eastShelfBtn`）、`#shelfFocusBar` 与 `#bookReader`；支持 `Esc` 分层退出（合书回书架 → 回黑板全景）与 `←` / `→` 翻页；`openResearchView('shelf' | 'screen')` 在教室内自动分流至 3D 书架 / 后墙放映厅；`presentation/unified/research-room.js` 与桌角小 iPad 预览同步精简为 **`总览` + `实验台`** 2 个标签（点核心卡 `翻开纸书详读 ›` 直接放下 iPad 并摊开对应纸书）。
  - **四面空间 0 重叠闭环**：北墙 6 块黑板（研究脉络板书） / 后墙白墙放映厅（3D 大幕投影） / 东墙实木大书架（直印书名 + 双页纸书） / 桌角 iPad（全局搜索对比 + 5 件离线实验工具）。
  - **测试同步**：更新 `tests/research-room.test.mjs`、`tests/story-presentation.test.mjs` 与 `tests/world-places.test.mjs`（新增东墙书架与双页纸书回归测试，并将艺术处理说明检查迁至 `book-reader.js`）。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **5,013,474 字节**，SHA-256 `fefef67c0ef6fa64970512fe766247ddc7e1a30bf54ec3d9acd3f491c4b313dc`（`legacyFiles: 0`）。
  - `npm test`：**173 / 173 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome + Metal，10 张截图，0 控制台/页面报错）**：
  - 桌面 `1280×800`：左下 `← 回到世界` / `▶ 后墙放映厅` / `📖 东墙书架` 整齐无重叠，桌角小 iPad 同步为 2 标签；东墙 3 层 23 册封面与竖排书脊无需悬停清晰可读，顶部铭牌两侧壁灯完全避让；打开 `Family 003` 双页精装纸书（亮/暗双模式）无 `← 回到世界` 遮挡、丝带书签避开页眉、翻页与合书回书架均正常；2 标签 iPad 点 `翻开纸书详读 ›` 正确放下 iPad 并摊开实体书。
  - 半屏 `720×850` 与手机 `390×844`：东墙书架完整入画，单页纸书阅读器 `mobBookOverflow: 0`，底部控制栏整洁无重叠。
- **未做**：Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。

### 补充：方案 A + 实体 iPad Pro 合二为一（2026-12-27）

- **改了什么**：
  - **实体 iPad Pro 容器承载活的研究室**：`presentation/unified/page.html` 与 `presentation/unified/research-room.css` 将 `#researchRoom` 升级为 Space-Black Titanium iPad Pro 实体边框（含侧键、前置镜头、玻璃反光扫光、底部 Home bar 与虚化背景 `.rr-ipad-backdrop`），内嵌 `#researchRoomScreen` 承载“活的研究室”；新增拿起/放下 3D 动效（`rrIpadPickUp` / `rrIpadPutDown`）及 `prefers-reduced-motion` 简化淡入淡出。桌面端 `#roomDockOpen` 文案更新为「拿起 iPad · 研究室」。
  - **桌角小 iPad 回归 + 统一拿起/放下生命周期**：`research-room.css` 在 `05 教室` 中保留右下角 `#switchToEditorial` 实体小 iPad（仅在 `room-panel-open` 拿起时隐藏；分屏下等比缩小贴右停靠在控制台上方）。`presentation/unified/app.js` 新增 `animateResearchRoom()` 与 `closeResearchRoom()`，接入 `playIpadFoley('pickup' | 'putdown')`、3D 背景虚化与降频休眠；点桌角 iPad、北墙黑板、空间标注、底部按钮或顶栏 `资料 23` 均平滑拿起 iPad 并直达对应区域，点 `放下 iPad`、虚化背景或按 `Esc`（宽屏/分屏统一）平滑放下回到 3D 教室；`renderDeskIpadPreview()` 在教室态绘制迷你研究室实时缩略图（跟随昼夜）。`presentation/unified/research-room.js` 页头统一展示 `♪ 开/关`、`放下 iPad` 与 `← 回到世界`。
  - **分屏/手机去掉白底滚动长网页**：`presentation/unified/world-notes.js` 移除 `is-room` 下拉高覆盖并把 `roomHost === true` 恢复为与 01–04 站一致的深胡桃木/暖金无滚动操控台（`200px`：`05 教室`、`拿起 iPad · 打开研究室`、5 个位置快捷按钮、`▶`/`♪`、`下一站：台阶 →`），3D 教室获得约 72% 屏高视野；修复 `390×844` 竖屏下 `.desk-next` 背景对比度、区域按钮留白及 iPad 页头 5 个标签页/3 个按钮单行排布。
  - **测试同步**：更新 `tests/world-places.test.mjs` 与 `tests/story-presentation.test.mjs` 断言以匹配统一的教室 iPad 生命周期。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,970,300 字节**，SHA-256 `80c4aa797ffc52519e3be9b8331a40aa7c60fdd47ee10060f0f50c25047d0198`（`sourceCommit: b78d931c6ebc93db5fb24ecd52f339cb5d327702`，`legacyFiles: 0`）。
  - `npm test`：**171 / 171 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome for Testing + Metal，7 张截图，0 控制台/页面报错）**：
  - 桌面 `1280×800`：3D 教室 + 6 块深绿黑板 + `#roomDock` + `#backToWorld` + 右下角实体小 iPad 实时缩略图清晰无遮挡；点击桌角小 iPad 弹出带虚化背景的实体 iPad Pro 研究室；按 `Esc` 顺利放下回到 3D 教室。
  - 分屏 `720×850`：`deskH: 200px` 深色无滚动控制台 + 右上角迷你小 iPad，彻底消除白底网页割裂感；点 `资料 23` 拿起 iPad 直达「书架」（占满屏高）；点 `放下 iPad` 平滑回到 3D 教室与深色控制台。
  - 竖屏 `390×844`：深色控制台与 `下一站：台阶 →` 对比度清晰、无重叠；拿起 iPad 后 5 个位置标签页与 `♪ 开 / 放下 iPad / ← 回到世界` 均单行整齐排布。
- **未做**：Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。


- **改了什么**：
  - **新增实体双页纸书阅读器**：创建离线模块 `presentation/unified/book-reader.js`（已注册进 `scripts/build-unified-presentation.mjs` 与 `page.html` 的 `/*BOOKREADER*/` 槽位），导出 3 层共 23 册 `SHELF_CATALOG`、`TIER_LABELS`、`CODE_SCRIPTS` 与 `createBookReader()`。宽屏对开双页（中缝折痕阴影 + 丝带书签 + 天头地脚页码 + 章节跳转胶囊），窄屏自动切单页；亮色象牙纸 / `body.room-night` 暖烛羊皮纸双模式；完整支持核心档案（扉页 / 三分钟 / 逐段精读 / 论证与核对）、离线全文导读、外部经典名著/论文、Python 复现脚本集与主张边界登记册 5 类书页。
  - **升级东墙 3 层大书架（免悬停读清标题）**：`presentation/unified/scene.js` 将东墙书架扩为 `3.44×3.38×0.40m`（Bay 2 正中），配顶部深绿铭牌 `黎曼猜想图书馆 · 23 册藏书`（两侧 2 盏暖金壁灯对称避让）、每层分类铜牌、6 册正面斜立精装封面（`512×640` 定制线描插画 + 大号衬线标题）与 17 册宽书脊（`256×720` 高清竖排中文 + 水平紧凑英文短词）。点击书本直接走 `exhibitAction: { kind: 'room-book', bookId }` 抽出并摊开实体纸书，绝不打开 iPad；北墙 03/04/05 黑板桥接按钮也改为直接翻开对应档案书。
  - **转身入口、特写浮条与 iPad 2 标签（选项 1）**：`page.html`、`research-room.css`、`app.js` 与 `world-notes.js` 新增左下角 `📖 东墙书架`（`#eastShelfBtn`）、`#shelfFocusBar` 与 `#bookReader`；支持 `Esc` 分层退出（合书回书架 → 回黑板全景）与 `←` / `→` 翻页；`openResearchView('shelf' | 'screen')` 在教室内自动分流至 3D 书架 / 后墙放映厅；`presentation/unified/research-room.js` 与桌角小 iPad 预览同步精简为 **`总览` + `实验台`** 2 个标签（点核心卡 `翻开纸书详读 ›` 直接放下 iPad 并摊开对应纸书）。
  - **四面空间 0 重叠闭环**：北墙 6 块黑板（研究脉络板书） / 后墙白墙放映厅（3D 大幕投影） / 东墙实木大书架（直印书名 + 双页纸书） / 桌角 iPad（全局搜索对比 + 5 件离线实验工具）。
  - **测试同步**：更新 `tests/research-room.test.mjs`、`tests/story-presentation.test.mjs` 与 `tests/world-places.test.mjs`（新增东墙书架与双页纸书回归测试，并将艺术处理说明检查迁至 `book-reader.js`）。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **5,013,474 字节**，SHA-256 `fefef67c0ef6fa64970512fe766247ddc7e1a30bf54ec3d9acd3f491c4b313dc`（`legacyFiles: 0`）。
  - `npm test`：**173 / 173 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome + Metal，10 张截图，0 控制台/页面报错）**：
  - 桌面 `1280×800`：左下 `← 回到世界` / `▶ 后墙放映厅` / `📖 东墙书架` 整齐无重叠，桌角小 iPad 同步为 2 标签；东墙 3 层 23 册封面与竖排书脊无需悬停清晰可读，顶部铭牌两侧壁灯完全避让；打开 `Family 003` 双页精装纸书（亮/暗双模式）无 `← 回到世界` 遮挡、丝带书签避开页眉、翻页与合书回书架均正常；2 标签 iPad 点 `翻开纸书详读 ›` 正确放下 iPad 并摊开实体书。
  - 半屏 `720×850` 与手机 `390×844`：东墙书架完整入画，单页纸书阅读器 `mobBookOverflow: 0`，底部控制栏整洁无重叠。
- **未做**：Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。

### 补充：05 教室去重精简（每个功能只留 1 个入口，2026-12-27）

- **改了什么**：
  - **3D 教室去重**：`presentation/unified/page.html`、`presentation/unified/app.js` 与 `presentation/unified/research-room.css` 彻底移除桌面端底部 `#roomDock` 及相关逻辑（`syncRoomDockSound` 等），并在 `05 教室` 隐藏悬浮白色 `#spatialPins`（北墙 6 块深绿黑板已直接可点）。桌面 3D 教室仅保留：**6 块黑板**、**左下角 `← 回到世界`** 与 **右下角实体小 iPad**。
  - **半屏/手机控制台极简收薄**：`presentation/unified/world-notes.js` 将教室下屏高度压至 **114–118px**，移除重复的金色「拿起 iPad · 打开研究室」按钮、`再深入一点 ↓` 与 `下一站：台阶 →`，仅保留 5 个快捷位置胶囊（研究墙 / 书架 / 放映角 / 工具台 / 书桌）与 `▶` / `♪`；桌角迷你小 iPad 贴右停靠在控制台上方（`720×850` 与 `390×844` 均不遮挡 `← 回到世界`）。
  - **拿起 iPad 后去重**：`presentation/unified/research-room.css` 在 `body.room-panel-open` 时隐藏外层顶栏 `#siteChrome .hud-top`，iPad 机身从 `top: 0` 居中铺开；`presentation/unified/research-room.js` 移除 iPad 页头重复的 `← 回到世界`（仅留 `♪ 开/关` + `放下 iPad`），移除首页重复的 `资料截至` 行（仅在过期时提示）以及与顶栏标签重复的底部 `五个位置` 大卡片。
  - **测试同步**：更新 `tests/world-places.test.mjs` 断言匹配精简后的单一入口结构。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,964,912 字节**，SHA-256 `c6df411cd0b16cc9bd9b5f96a13da521982c62156016290e1f48024ca9d0c5e0`（`sourceCommit: b78d931c6ebc93db5fb24ecd52f339cb5d327702`，`legacyFiles: 0`）。
  - `npm test`：**171 / 171 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome for Testing + Metal，6 张截图，0 控制台/页面报错）**：
  - 桌面 `1280×800`：无 `#roomDock`、无悬浮白标；拿起 iPad 后外层顶栏隐藏，页头仅 `♪ 开 / 放下 iPad`，`资料截至` 仅 1 处，无底部重复卡片。
  - 分屏 `720×850`：下屏控制台仅 `118px`（无金按钮、无 `再深入一点`、无 `下一站`），上方 3D 教室视野开阔；点「书架」拿起 iPad 占满全高。
  - 竖屏 `390×844`：下屏控制台仅 `114px`，5 个位置胶囊与 `← 回到世界` 无重叠；拿起 iPad 后 5 个标签页与 `♪ 开 / 放下 iPad` 均整齐单行排布。
- **未做**：附注 `390×844` 下右下角迷你 iPad 底部略微贴到红线分隔条（`research-room.css` 注入顺序早于 `page.html` 内联媒体规则），不影响点击；Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。

### 补充：iPad 内部界面升级为 iPadOS 18 视觉语言（2026-12-27）

- **改了什么**：
  - **iPadOS 18 导航头、Spotlight 与 Apple Today 卡片**：`presentation/unified/research-room.js` 新增顶部极简状态条（`黎曼猜想 · 离线研究室`、`资料截至 2026-12-27`、绿色圆点 `离线就绪`），三段式导航栏（左侧无框 `‹ 返回` + `05 教室`、居中悬浮分段标签栏 `研究墙 / 书架 / 放映角 / 工具台 / 书桌`、右侧 `♪` + `放下 iPad`）；首页与子页统一改为 `⌕` Spotlight 搜索；置顶三张卡片改为 Apple Today 编辑式版面（眉题日期 + 单枚无框浅色主证据徽章，收起冗长项目符号至研究墙与档案，底部 `打开研究档案 ›` 与 `来源（N）` 水平对齐）。
  - **日/夜双模式系统令牌**：`presentation/unified/research-room.css` 全面重排为 Apple 浅色（`#F5F5F7` 背景 / `#FFFFFF` 20px 圆角卡片 / 毛玻璃顶栏 / 悬浮分段白滑块 / 极细滚条）与 OLED 深色（`body.room-night` 下 `#000000` 背景 / `#1C1C1E` 卡片 / `#34C78A` 强调色）双模式令牌；锁定 `input` / `textarea` / `details.rr-fold` / `details.rt-fold` 背景，消除全局 `page.html` 米白背景透出。
  - **桌角缩略图同步**：`presentation/unified/app.js` 更新 `renderDeskIpadPreview()` 教室态绘制逻辑，与真实 iPad 的 iPadOS 浅/深色卡片及分段导航一致。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,970,759 字节**，SHA-256 `394f6a14ecfc413e2681cd037d2340f674730eae42417dea1ed57aae604390c2`（`sourceCommit: b78d931c6ebc93db5fb24ecd52f339cb5d327702`，`legacyFiles: 0`）。
  - `npm test`：**171 / 171 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome for Testing + Metal，6 张截图，0 控制台/页面报错）**：
  - 桌面 `1280×800` 浅色首页（`rgb(245,245,247)` / `rgb(255,255,255)`、`20px` 圆角、每卡 1 枚徽章、3 个 CTA 均位于 `y: 634`）、OLED 深色首页（`rgb(0,0,0)` / `rgb(28,28,30)`，零米白透出）、`书架`、`工具台`，以及 `720×850` 分屏与 `390×844` 竖屏均视觉干净清晰。
- **未做**：Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。


- **改了什么**：
  - **新增实体双页纸书阅读器**：创建离线模块 `presentation/unified/book-reader.js`（已注册进 `scripts/build-unified-presentation.mjs` 与 `page.html` 的 `/*BOOKREADER*/` 槽位），导出 3 层共 23 册 `SHELF_CATALOG`、`TIER_LABELS`、`CODE_SCRIPTS` 与 `createBookReader()`。宽屏对开双页（中缝折痕阴影 + 丝带书签 + 天头地脚页码 + 章节跳转胶囊），窄屏自动切单页；亮色象牙纸 / `body.room-night` 暖烛羊皮纸双模式；完整支持核心档案（扉页 / 三分钟 / 逐段精读 / 论证与核对）、离线全文导读、外部经典名著/论文、Python 复现脚本集与主张边界登记册 5 类书页。
  - **升级东墙 3 层大书架（免悬停读清标题）**：`presentation/unified/scene.js` 将东墙书架扩为 `3.44×3.38×0.40m`（Bay 2 正中），配顶部深绿铭牌 `黎曼猜想图书馆 · 23 册藏书`（两侧 2 盏暖金壁灯对称避让）、每层分类铜牌、6 册正面斜立精装封面（`512×640` 定制线描插画 + 大号衬线标题）与 17 册宽书脊（`256×720` 高清竖排中文 + 水平紧凑英文短词）。点击书本直接走 `exhibitAction: { kind: 'room-book', bookId }` 抽出并摊开实体纸书，绝不打开 iPad；北墙 03/04/05 黑板桥接按钮也改为直接翻开对应档案书。
  - **转身入口、特写浮条与 iPad 2 标签（选项 1）**：`page.html`、`research-room.css`、`app.js` 与 `world-notes.js` 新增左下角 `📖 东墙书架`（`#eastShelfBtn`）、`#shelfFocusBar` 与 `#bookReader`；支持 `Esc` 分层退出（合书回书架 → 回黑板全景）与 `←` / `→` 翻页；`openResearchView('shelf' | 'screen')` 在教室内自动分流至 3D 书架 / 后墙放映厅；`presentation/unified/research-room.js` 与桌角小 iPad 预览同步精简为 **`总览` + `实验台`** 2 个标签（点核心卡 `翻开纸书详读 ›` 直接放下 iPad 并摊开对应纸书）。
  - **四面空间 0 重叠闭环**：北墙 6 块黑板（研究脉络板书） / 后墙白墙放映厅（3D 大幕投影） / 东墙实木大书架（直印书名 + 双页纸书） / 桌角 iPad（全局搜索对比 + 5 件离线实验工具）。
  - **测试同步**：更新 `tests/research-room.test.mjs`、`tests/story-presentation.test.mjs` 与 `tests/world-places.test.mjs`（新增东墙书架与双页纸书回归测试，并将艺术处理说明检查迁至 `book-reader.js`）。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **5,013,474 字节**，SHA-256 `fefef67c0ef6fa64970512fe766247ddc7e1a30bf54ec3d9acd3f491c4b313dc`（`legacyFiles: 0`）。
  - `npm test`：**173 / 173 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome + Metal，10 张截图，0 控制台/页面报错）**：
  - 桌面 `1280×800`：左下 `← 回到世界` / `▶ 后墙放映厅` / `📖 东墙书架` 整齐无重叠，桌角小 iPad 同步为 2 标签；东墙 3 层 23 册封面与竖排书脊无需悬停清晰可读，顶部铭牌两侧壁灯完全避让；打开 `Family 003` 双页精装纸书（亮/暗双模式）无 `← 回到世界` 遮挡、丝带书签避开页眉、翻页与合书回书架均正常；2 标签 iPad 点 `翻开纸书详读 ›` 正确放下 iPad 并摊开实体书。
  - 半屏 `720×850` 与手机 `390×844`：东墙书架完整入画，单页纸书阅读器 `mobBookOverflow: 0`，底部控制栏整洁无重叠。
- **未做**：Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。

### 补充：移除 05 教室内分屏/手机底部红线控制台（2026-12-27）

- **改了什么**：
  - `presentation/unified/research-room.css`：在 `body.room-active`（进入 `05 教室` 后）隐藏 `#worldNote` 及其红色顶边分隔线（`body.room-active #worldNote{display:none!important}`），将 `#presentation-classroom` 扩至全屏（`top: 0; bottom: 0`），并将 `#backToWorld` 与右下角实体小 iPad（`#switchToEditorial`）对齐到全屏教室底角（`720×850` 与 `390×844` 均使用高优先级规则覆盖 `page.html` 内联媒体规则）。前四站与 43 号岛窗外不受影响。
  - `tests/world-places.test.mjs`：补充 `body.room-active #worldNote{display:none!important}` 回归断言。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,971,165 字节**，SHA-256 `40e31693a58f7ae58cb83fb95b273476e6c958877c6977a1165556900b7af7a2`（`sourceCommit: b78d931c6ebc93db5fb24ecd52f339cb5d327702`，`legacyFiles: 0`）。
  - `npm test`：**171 / 171 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome for Testing + Metal，3 张截图，0 控制台/页面报错）**：
  - 分屏 `720×850` 教室内（`canvasRect: 720×850`，`worldNoteDisplay: "none"`）：无红线与棕底控制台，左下 `← 回到世界` 与右下实体小 iPad 清晰可见。
  - 竖屏 `390×844` 教室内（`canvasRect: 390×844`，`worldNoteDisplay: "none"`）：无红线与棕底控制台，右下 `88×60px` 实体小 iPad 完整不裁切。
  - 分屏 `720×850` 窗外（`worldNoteDisplay: "block"`，`panel: "operate"`）：`从高窗飞进去` 与 5 个快捷区域入口完好保留。
- **未做**：Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。


- **改了什么**：
  - **新增实体双页纸书阅读器**：创建离线模块 `presentation/unified/book-reader.js`（已注册进 `scripts/build-unified-presentation.mjs` 与 `page.html` 的 `/*BOOKREADER*/` 槽位），导出 3 层共 23 册 `SHELF_CATALOG`、`TIER_LABELS`、`CODE_SCRIPTS` 与 `createBookReader()`。宽屏对开双页（中缝折痕阴影 + 丝带书签 + 天头地脚页码 + 章节跳转胶囊），窄屏自动切单页；亮色象牙纸 / `body.room-night` 暖烛羊皮纸双模式；完整支持核心档案（扉页 / 三分钟 / 逐段精读 / 论证与核对）、离线全文导读、外部经典名著/论文、Python 复现脚本集与主张边界登记册 5 类书页。
  - **升级东墙 3 层大书架（免悬停读清标题）**：`presentation/unified/scene.js` 将东墙书架扩为 `3.44×3.38×0.40m`（Bay 2 正中），配顶部深绿铭牌 `黎曼猜想图书馆 · 23 册藏书`（两侧 2 盏暖金壁灯对称避让）、每层分类铜牌、6 册正面斜立精装封面（`512×640` 定制线描插画 + 大号衬线标题）与 17 册宽书脊（`256×720` 高清竖排中文 + 水平紧凑英文短词）。点击书本直接走 `exhibitAction: { kind: 'room-book', bookId }` 抽出并摊开实体纸书，绝不打开 iPad；北墙 03/04/05 黑板桥接按钮也改为直接翻开对应档案书。
  - **转身入口、特写浮条与 iPad 2 标签（选项 1）**：`page.html`、`research-room.css`、`app.js` 与 `world-notes.js` 新增左下角 `📖 东墙书架`（`#eastShelfBtn`）、`#shelfFocusBar` 与 `#bookReader`；支持 `Esc` 分层退出（合书回书架 → 回黑板全景）与 `←` / `→` 翻页；`openResearchView('shelf' | 'screen')` 在教室内自动分流至 3D 书架 / 后墙放映厅；`presentation/unified/research-room.js` 与桌角小 iPad 预览同步精简为 **`总览` + `实验台`** 2 个标签（点核心卡 `翻开纸书详读 ›` 直接放下 iPad 并摊开对应纸书）。
  - **四面空间 0 重叠闭环**：北墙 6 块黑板（研究脉络板书） / 后墙白墙放映厅（3D 大幕投影） / 东墙实木大书架（直印书名 + 双页纸书） / 桌角 iPad（全局搜索对比 + 5 件离线实验工具）。
  - **测试同步**：更新 `tests/research-room.test.mjs`、`tests/story-presentation.test.mjs` 与 `tests/world-places.test.mjs`（新增东墙书架与双页纸书回归测试，并将艺术处理说明检查迁至 `book-reader.js`）。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **5,013,474 字节**，SHA-256 `fefef67c0ef6fa64970512fe766247ddc7e1a30bf54ec3d9acd3f491c4b313dc`（`legacyFiles: 0`）。
  - `npm test`：**173 / 173 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome + Metal，10 张截图，0 控制台/页面报错）**：
  - 桌面 `1280×800`：左下 `← 回到世界` / `▶ 后墙放映厅` / `📖 东墙书架` 整齐无重叠，桌角小 iPad 同步为 2 标签；东墙 3 层 23 册封面与竖排书脊无需悬停清晰可读，顶部铭牌两侧壁灯完全避让；打开 `Family 003` 双页精装纸书（亮/暗双模式）无 `← 回到世界` 遮挡、丝带书签避开页眉、翻页与合书回书架均正常；2 标签 iPad 点 `翻开纸书详读 ›` 正确放下 iPad 并摊开实体书。
  - 半屏 `720×850` 与手机 `390×844`：东墙书架完整入画，单页纸书阅读器 `mobBookOverflow: 0`，底部控制栏整洁无重叠。
- **未做**：Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。

### 补充：立住 3D 教室与 iPad 边界（6 块真实数学/2026 板书 + 3D 拉近特写）（2026-12-27）

- **改了什么**：
  - **北墙 6 块黑板升级为真实研究板书（不再是菜单复读机）**：`presentation/unified/scene.js` 重写 `RESEARCH_WALL_BOARDS` 并新增 `drawResearchBoardDiagram()`，绘制 6 块 1440×500 高清粉笔板书及定制数学/验证图示（`01 · 1859 起点` 素数台阶 `ψ(x)`、`02 · 临界带地图` `0 | 1/2 | 7/8 | 1`、`03 · 2026.09 OpenAI Family 003` `Re(s)>7/8` 无零半平面、`04 · 2026.11 Levent Alpöge` Lean 核验链、`05 · 2026.12 OpenAI Family 384` 数域族层级图、`06 · 本项目边界` N20/N40 实算柱图）；`exhibitAction` 改为 `{ kind: 'room-board', slot: i, title, target }`；新增 `focusBoardSlot(slotIdx)`（竖屏 `aspect < 0.75` 自动采用 `fov: 66` 完整入画）与 `getResearchBoards()`。
  - **清晰交互边界 + 极简特写浮条**：`presentation/unified/page.html` 与 `presentation/unified/research-room.css` 新增 `#boardFocusBar`（仅在拉近细看某块黑板时出现，含 `‹/›` 切换、标题、`看全景`、`在 iPad 打开对应档案 ›`）；`presentation/unified/app.js` 接通 `focusClassroomBoard()`、`exitBoardFocus()`、键盘 `1–6`/`←`/`→`/`Esc`（先退回教室全景，再按一次才离开教室）。点黑板留在 3D 拉近阅读，点桌角 iPad 或特写条桥接按钮才拿起 iPad 进入深度研究。
  - **测试同步**：更新 `tests/world-places.test.mjs` 断言覆盖 6 块真实板书、`focusBoardSlot`、`#boardFocusBar` 及 `room-board` 交互边界。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,985,467 字节**，SHA-256 `64a66fab4eaa4d7d120a4c80aed330ebe30d2918bbbf6e72ae16fefcd2525a01`（`sourceCommit: b78d931c6ebc93db5fb24ecd52f339cb5d327702`，`legacyFiles: 0`）。
  - `npm test`：**171 / 171 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome for Testing + Metal，5 张截图，0 控制台/页面报错）**：
  - 桌面 `1280×800`：全景清晰展示 6 块真实研究板书与图示；按 `5` 平滑拉近第 5 块 `OpenAI Family 384`（`#researchRoom` 保持隐藏，特写条显示 `5/6 · 05 · 2026.12`）；点 `在 iPad 打开 Family 384 档案 ›` 直接拿起 iPad 并定位到 `archive:oai-family-384`；`Esc` 依次退回 3D 全景。
  - 分屏 `720×850`（按 `2` 看临界带地图）与竖屏 `390×844`（按 `4` 看 Alpöge 完整证明）均完整入画无左右裁切，特写浮条与 `← 回到世界`、右下实体小 iPad 无重叠。
- **未做**：Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。


- **改了什么**：
  - **新增实体双页纸书阅读器**：创建离线模块 `presentation/unified/book-reader.js`（已注册进 `scripts/build-unified-presentation.mjs` 与 `page.html` 的 `/*BOOKREADER*/` 槽位），导出 3 层共 23 册 `SHELF_CATALOG`、`TIER_LABELS`、`CODE_SCRIPTS` 与 `createBookReader()`。宽屏对开双页（中缝折痕阴影 + 丝带书签 + 天头地脚页码 + 章节跳转胶囊），窄屏自动切单页；亮色象牙纸 / `body.room-night` 暖烛羊皮纸双模式；完整支持核心档案（扉页 / 三分钟 / 逐段精读 / 论证与核对）、离线全文导读、外部经典名著/论文、Python 复现脚本集与主张边界登记册 5 类书页。
  - **升级东墙 3 层大书架（免悬停读清标题）**：`presentation/unified/scene.js` 将东墙书架扩为 `3.44×3.38×0.40m`（Bay 2 正中），配顶部深绿铭牌 `黎曼猜想图书馆 · 23 册藏书`（两侧 2 盏暖金壁灯对称避让）、每层分类铜牌、6 册正面斜立精装封面（`512×640` 定制线描插画 + 大号衬线标题）与 17 册宽书脊（`256×720` 高清竖排中文 + 水平紧凑英文短词）。点击书本直接走 `exhibitAction: { kind: 'room-book', bookId }` 抽出并摊开实体纸书，绝不打开 iPad；北墙 03/04/05 黑板桥接按钮也改为直接翻开对应档案书。
  - **转身入口、特写浮条与 iPad 2 标签（选项 1）**：`page.html`、`research-room.css`、`app.js` 与 `world-notes.js` 新增左下角 `📖 东墙书架`（`#eastShelfBtn`）、`#shelfFocusBar` 与 `#bookReader`；支持 `Esc` 分层退出（合书回书架 → 回黑板全景）与 `←` / `→` 翻页；`openResearchView('shelf' | 'screen')` 在教室内自动分流至 3D 书架 / 后墙放映厅；`presentation/unified/research-room.js` 与桌角小 iPad 预览同步精简为 **`总览` + `实验台`** 2 个标签（点核心卡 `翻开纸书详读 ›` 直接放下 iPad 并摊开对应纸书）。
  - **四面空间 0 重叠闭环**：北墙 6 块黑板（研究脉络板书） / 后墙白墙放映厅（3D 大幕投影） / 东墙实木大书架（直印书名 + 双页纸书） / 桌角 iPad（全局搜索对比 + 5 件离线实验工具）。
  - **测试同步**：更新 `tests/research-room.test.mjs`、`tests/story-presentation.test.mjs` 与 `tests/world-places.test.mjs`（新增东墙书架与双页纸书回归测试，并将艺术处理说明检查迁至 `book-reader.js`）。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **5,013,474 字节**，SHA-256 `fefef67c0ef6fa64970512fe766247ddc7e1a30bf54ec3d9acd3f491c4b313dc`（`legacyFiles: 0`）。
  - `npm test`：**173 / 173 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome + Metal，10 张截图，0 控制台/页面报错）**：
  - 桌面 `1280×800`：左下 `← 回到世界` / `▶ 后墙放映厅` / `📖 东墙书架` 整齐无重叠，桌角小 iPad 同步为 2 标签；东墙 3 层 23 册封面与竖排书脊无需悬停清晰可读，顶部铭牌两侧壁灯完全避让；打开 `Family 003` 双页精装纸书（亮/暗双模式）无 `← 回到世界` 遮挡、丝带书签避开页眉、翻页与合书回书架均正常；2 标签 iPad 点 `翻开纸书详读 ›` 正确放下 iPad 并摊开实体书。
  - 半屏 `720×850` 与手机 `390×844`：东墙书架完整入画，单页纸书阅读器 `mobBookOverflow: 0`，底部控制栏整洁无重叠。
- **未做**：Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。

### 补充：按「方案 A」重构 iPad 界面为 4 个读者核心标签（2026-12-27）

- **改了什么**：
  - **iPad 重构为 4 标签学习/实证平板**：`presentation/unified/research-room.js` 将顶层导航从「研究墙 / 书架 / 放映角 / 工具台 / 书桌」收拢为 **`总览` (`home`) / `实验台` (`bench`) / `短片` (`screen`) / `资料` (`shelf`)**（兼容旧路由 `'wall'` / `'desk'` 自动映射回 `'home'`），页头改为 **`黎曼猜想`**（保留 `♪` 与 `放下 iPad`，不放 `← 回到世界`）。
  - **移除维护/编导运维流**：彻底撤下 GitHub API 检查更新、导入更新 JSON、待核对队列、关注方向、分镜逐镜编辑器、ffmpeg `render-storyboard.mjs` 命令块、AI 分镜任务单/JSON 导入、`AI 草稿，待核对`、`Open-Science 研究影片` 以及独立「书桌」笔记软件（底层 `research-dossier.js` / `research-update.js` 保留供构建与单元测试）；档案详情与实验台改提供轻量 **`复制引用`**、**`复制给 AI 追问`** 与 **`复制结果给 AI`**。
  - **各标签聚焦**：
    - `总览`：Hero + Spotlight 搜索、与北墙 03/04/05 黑板 1:1 对应的三线核心卡片（Family 003 / Alpöge / Family 384）、3 张快捷离线实验卡（`亲手试一试`）、默认展示「并排对比」的 `脉络与对比`（含时间线与关系图）。
    - `实验台`：`presentation/unified/research-tools.js` 改为仅在 `ctx.dossier` 存在时显示 `放入资料夹`（平板中传 `dossier: null`），新增 `复制结果给 AI`；保留 5 件工具离线计算、导出 CSV/PNG 与 Python 命令。
    - `短片`：仅展示 3 张现成短片选片卡（Family 003 / Alpöge / Family 384）、中/英切换、纯净播放器与下方紧凑文字速览；`presentation/unified/research-media.js` 为 `timeline` 镜头补上「时间脉络」居中标题。
    - `资料`：核心三份必读（底部按钮基线对齐）、干净分类筛选与 6 个 Python 复现脚本，移除 `人工审阅：否`、`版本`、`BibTeX` 噪音，主张边界与来源登记表折叠收底。
  - **教室联动与样式修复**：同步 `presentation/unified/scene.js` 6 块黑板的 `target`（01 → 时间线、02 → `zeta-viewer`、06 → `data-table`）、`presentation/unified/app.js` 桌角小 iPad 4 标签缩略图与 `openResearchView` 参数透传、`presentation/unified/page.html` 无障碍标签、`presentation/unified/world-notes.js` 跨站链接；`presentation/unified/research-room.css` 新增新组件样式并锁定 `.research-room` 内按钮 `:hover:not(:disabled)` 优先级，修复全局 `page.html` 米白悬停泄漏与暗色模式短片画布侧边白条。
  - **测试同步**：更新 `tests/research-room.test.mjs`（新增 4 核心标签、别名兼容与已移除文案负向断言）及 `tests/story-presentation.test.mjs` 两处文案断言。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,963,784 字节**，SHA-256 `c87b9d0ecd7aa50ffceb04e23e0ae946f70d436551c0f3965a0921f2ba7a3aba`（`legacyFiles: 0`）。
  - `npm test`：**171 / 171 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome + Metal，12 张截图，0 控制台/页面报错）**：
  - 桌面 `1280×800`（亮色 + OLED 暗色）：桌角小 iPad 同步显示 4 标签；点黑板 02 桥接直达 `实验台 · ζ 函数查看器` 且无 `放入资料夹`；`总览` / `短片` / `资料` / `Family 003 档案` 均无运维与编导界面；暗色悬停 `看短片` 零米白泄漏；短片首屏完整露出时间脉络图与节点；`与 Alpöge 比较` 跳回总览对比。
  - 半屏 `720×850` 与手机 `390×844`：`tabsOverflow: 0`、`scrollOverflow: 0`，排布清晰无裁切。
- **未做**：最后一次 `.rm-canvas` 底色 `1` 行 CSS 微调后已完成构建与单测，未重跑最后一轮截图；Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。

### 补充：放映厅移至教室后方白墙并直接在 3D 大幕放映（不打开 iPad）（2026-12-27）

- **改了什么**：
  - **后墙白墙放映厅大幕**：`presentation/unified/scene.js` 将 `buildMediaScreen()` 从东墙移至后方白墙（`Classroom_RearWall_MediaScreen`，坐标 `(0, 3.22, 12.30)`，`rotation.y = Math.PI`，胡桃木外框 `5.56×3.24m` + 16:9 幕布 `5.28×2.97m` + 顶部黄铜卷轴罩与 3 盏暖金壁灯），并补回至场景初始化构建列表 `[buildPrimeGalaxyHologram, buildMediaScreen, buildReferenceShelf, buildDeskIpadProp]`（此前 `buildMediaScreen` 虽已定义但未被调用）；改用 `exhibitAction: { kind: 'room-cinema' }`（去掉 `itemId`），彻底切断走 `onOpenItem` 弹 iPad 的路径。
  - **实时 3D 幕布投影与视角适配**：新增 `drawMediaScreenFrame()`（按 `960×540` 逻辑画布缩放到 `1280×720` 纹理，播放时压低漫反射并提亮自发光保证字迹清晰）、`resetMediaScreen()` 与 `getMediaScreenInfo()`；`focusVista('media')` 按视口比例自动调整镜头距离与 FOV（桌面 `48°` / 半屏 `60°` / 竖屏 `78°`）。保留 `east-screen` 锚点兼容分支。
  - **3D 影院入口与控制条**：`presentation/unified/page.html` 与 `presentation/unified/research-room.css` 在左下 `← 回到世界` 旁新增 `#rearCinemaBtn`（`▶ 后墙放映厅`），并新增底部居中影院控制条 `#cinemaControlBar`（3 部短片切换、播放/暂停、上一镜/下一镜、进度条、中/英字幕、旁白、`回黑板全景`），锁定控制条按钮悬停样式防止 `page.html` 米白泄漏；`body.room-cinema-open` 时隐藏 `← 回到世界`、`▶ 后墙放映厅` 与桌角小 iPad。
  - **交互控制器与清理**：`presentation/unified/app.js` 新增 `openClassroomCinema()` / `exitClassroomCinema()` / `toggleCinemaPlay()` / `stepCinemaShot()` 等控制逻辑，接通 `action.kind === 'room-cinema'`（点击幕布直接切暂停/继续且绝不打开 iPad）、`Escape` / `Space` / `←` / `→` 快捷键及切黑板/拿 iPad/离教室时自动复位；同步更新 `pin-zone-screen` 坐标。
  - **测试同步**：`tests/world-places.test.mjs` 新增后墙放映厅回归测试；`tests/interiors.test.mjs` 更新场景构建列表断言包含 `buildMediaScreen`。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **4,982,102 字节**，SHA-256 `7daaec0b53b39189e83a6e011364830285d6d5365ea9ffc0100e590d249645c5`（`legacyFiles: 0`）。
  - `npm test`：**172 / 172 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome + Metal，6 张截图，0 控制台/页面报错）**：
  - 桌面 `1280×800`：左下 `← 回到世界` 与 `▶ 后墙放映厅` 间距 `21px` 无重叠；点击转身直面后墙白墙胡桃木大幕（`#researchRoom.hidden: true`），实时投影 `7/8 半平面` 时间脉络与临界带图（字迹清晰）、切至 `Alpöge 证明` + `EN` 字幕同步更新、按钮悬停零米白泄漏；直接点击 3D 幕布中央可切换 `❚❚ 暂停` → `▶ 播放` 且始终不打开 iPad；点 `回黑板全景` 正常退回北墙 6 块黑板。
  - 半屏 `720×850` 与手机 `390×844`：大幕完整入画无左右裁切，控制条 `overflow: 0`、`ipadHidden: true`。
- **未做**：Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。

### 补充：东墙大书架直印书名 + 实体双页纸书阅读器 + iPad 精简为纯 2 标签（选项 1）（2026-12-27）

- **改了什么**：
  - **新增实体双页纸书阅读器**：创建离线模块 `presentation/unified/book-reader.js`（已注册进 `scripts/build-unified-presentation.mjs` 与 `page.html` 的 `/*BOOKREADER*/` 槽位），导出 3 层共 23 册 `SHELF_CATALOG`、`TIER_LABELS`、`CODE_SCRIPTS` 与 `createBookReader()`。宽屏对开双页（中缝折痕阴影 + 丝带书签 + 天头地脚页码 + 章节跳转胶囊），窄屏自动切单页；亮色象牙纸 / `body.room-night` 暖烛羊皮纸双模式；完整支持核心档案（扉页 / 三分钟 / 逐段精读 / 论证与核对）、离线全文导读、外部经典名著/论文、Python 复现脚本集与主张边界登记册 5 类书页。
  - **升级东墙 3 层大书架（免悬停读清标题）**：`presentation/unified/scene.js` 将东墙书架扩为 `3.44×3.38×0.40m`（Bay 2 正中），配顶部深绿铭牌 `黎曼猜想图书馆 · 23 册藏书`（两侧 2 盏暖金壁灯对称避让）、每层分类铜牌、6 册正面斜立精装封面（`512×640` 定制线描插画 + 大号衬线标题）与 17 册宽书脊（`256×720` 高清竖排中文 + 水平紧凑英文短词）。点击书本直接走 `exhibitAction: { kind: 'room-book', bookId }` 抽出并摊开实体纸书，绝不打开 iPad；北墙 03/04/05 黑板桥接按钮也改为直接翻开对应档案书。
  - **转身入口、特写浮条与 iPad 2 标签（选项 1）**：`page.html`、`research-room.css`、`app.js` 与 `world-notes.js` 新增左下角 `📖 东墙书架`（`#eastShelfBtn`）、`#shelfFocusBar` 与 `#bookReader`；支持 `Esc` 分层退出（合书回书架 → 回黑板全景）与 `←` / `→` 翻页；`openResearchView('shelf' | 'screen')` 在教室内自动分流至 3D 书架 / 后墙放映厅；`presentation/unified/research-room.js` 与桌角小 iPad 预览同步精简为 **`总览` + `实验台`** 2 个标签（点核心卡 `翻开纸书详读 ›` 直接放下 iPad 并摊开对应纸书）。
  - **四面空间 0 重叠闭环**：北墙 6 块黑板（研究脉络板书） / 后墙白墙放映厅（3D 大幕投影） / 东墙实木大书架（直印书名 + 双页纸书） / 桌角 iPad（全局搜索对比 + 5 件离线实验工具）。
  - **测试同步**：更新 `tests/research-room.test.mjs`、`tests/story-presentation.test.mjs` 与 `tests/world-places.test.mjs`（新增东墙书架与双页纸书回归测试，并将艺术处理说明检查迁至 `book-reader.js`）。
- **构建与单测**：
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **5,013,474 字节**，SHA-256 `fefef67c0ef6fa64970512fe766247ddc7e1a30bf54ec3d9acd3f491c4b313dc`（`legacyFiles: 0`）。
  - `npm test`：**173 / 173 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome + Metal，10 张截图，0 控制台/页面报错）**：
  - 桌面 `1280×800`：左下 `← 回到世界` / `▶ 后墙放映厅` / `📖 东墙书架` 整齐无重叠，桌角小 iPad 同步为 2 标签；东墙 3 层 23 册封面与竖排书脊无需悬停清晰可读，顶部铭牌两侧壁灯完全避让；打开 `Family 003` 双页精装纸书（亮/暗双模式）无 `← 回到世界` 遮挡、丝带书签避开页眉、翻页与合书回书架均正常；2 标签 iPad 点 `翻开纸书详读 ›` 正确放下 iPad 并摊开实体书。
  - 半屏 `720×850` 与手机 `390×844`：东墙书架完整入画，单页纸书阅读器 `mobBookOverflow: 0`，底部控制栏整洁无重叠。
- **未做**：Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。

### 补充：修正 3D 教室鼠标拖拽左右与上下方向（2026-12-27）

- **改了什么**：
  - `presentation/unified/scene.js`：在 `pointermove` 中翻转教室两种相机的拖拽符号——自由视角改为 `targetYaw += dx * 0.004`、`targetPitch = THREE.MathUtils.clamp(targetPitch - dy * 0.004, -1.05, 1.05)`（向右拖向右看、向上拖抬头、向下拖低头，与方向键 `ArrowRight` 一致）；轨道视角改为 `orbit.targetTheta -= dx * 0.007`、`orbit.targetPhi = THREE.MathUtils.clamp(orbit.targetPhi - dy * 0.006, 0.18, 1.44)`（与标准 Three.js `OrbitControls` 一致）。未改动教室外世界场景（`critical-line.js` / `world-places.js` / `world-stage.js`）。
  - `tests/world-places.test.mjs`：同步更新 `scene` 对应的 4 条拖拽方向断言。
- **构建与单测**：
  - `node --check presentation/unified/scene.js` 通过。
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **5,013,474 字节**，SHA-256 `d4ecb54c6e3317cf0ead46426a06e12c5f35cd7941eb8443f08f0021b4ac808b`（`legacyFiles: 0`）。
  - `npm test`：**173 / 173 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome + Metal，`?place=room`，4 张截图，0 控制台/页面报错）**：
  - 初始直视北墙 6 块黑板；右拖 `dx=+220` 转向右侧东墙书架；回中后上拖 `dy=-140` 抬头望向天花板横梁；下拖 `dy=+240` 低头看向课桌与地面。
- **未做**：Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。

### 补充：清理展示层历史 Open-Science / 本项目 N20/N40 文案与入口（2026-12-28）

- **改了什么**（保留底层 `data/`、`presentation/catalog.json`、`presentation/research/archives.json` 与 `presentation/library-map.md` 不动）：
  - **教室北墙 06 号黑板**（`presentation/unified/scene.js`）：改为 **`06 · 数值验证 ≠ 证明` — `有限计算能做什么，不能做什么`**，重绘右侧示意图为 `有限数值验算 ≠ 无穷严格证明` 双框对比图，底部按钮直达 iPad `实验台 · 零点计算器`。
  - **东墙书架与双页纸书**（`presentation/unified/book-reader.js`）：撤下《本项目 N20/N40》，替换为全新双页实体书 **《未解之谜与展望》**（`book:open-questions`，保持 23 册藏书与 `资料 23` 一致）；《Python 手册》精简为 **5 套独立复现脚本**（移除 `run_zero_precision.py`）；《主张边界登记册》过滤 N20/N40 与 Open-Science 运维条目并改标签为 `验证状态`。
  - **桌角 iPad 与工具台**（`presentation/unified/research-room.js`、`presentation/unified/research-tools.js`）：`总览` 快捷实验第 3 卡改为 `看零点间距与排斥`；隐藏 `archive:project-zero-precision`、`node:project-n40`、`src:project-n40`、`src:open-science-145` 及 `deliverable:experiment:openai-7-8`（对比下拉、关系图、时间线与全局搜索均已过滤）；`实验台 → 数据表` 移除 `N20 / N40 记录` 标签，仅保留 `零点（前 100）` 与 `素数计数 π(x)`；`data-table` 默认复现命令改为 `zero_calculator.py --first 1 --last 100 --dps 15`。
  - **`03 灯` 与全局入口**（`presentation/unified/world-notes.js`、`presentation/unified/app.js`、`presentation/unified/page.html`）：`03 灯`（宽屏及分屏）`再深入一点` 移除 `精度环` 按钮、N20/N40 注脚与 `30 位 / 60 位精度实验 →` 旧链接，保留 `在 3D 中排开间距珠`、`mpmath.zetazero` 诚实说明与 `这 100 盏灯均来自预置零点表`；全局资料库列表过滤 `deliverable:experiment:openai-7-8` 并更新 `LIBRARY_TOP.lamps` 与 `lab:myth-cards` 描述；更新 `page.html` 的 Fork 提示文案为本地独立工作区。
  - **测试同步**：更新 `tests/world-places.test.mjs`（新 06 黑板标题、03 灯诚实文案与防回潮断言）和 `tests/interiors.test.mjs`（03 灯去精度环断言）。
- **构建与单测**：
  - 6 个 JS 模块 `node --check` 全部通过。
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **5,015,677 字节**，SHA-256 `5ffe98018f789897bc17ff80ab3da6945bc4cbdf9f3e5a1a5dfe5206adca3a05`（`legacyFiles: 0`）。
  - `npm test`：**173 / 173 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome + Metal，6 张截图，0 控制台/页面报错）**：
  - 北墙 06 黑板显示 **`06 · 数值验证 ≠ 证明`** 与双框对比图；东墙 23 册书架显示 **`未解之谜与展望`** 与 **`Python 手册（5 套独立复现脚本）`**，点击金色书脊正确摊开《未解之谜与展望》双页纸书（无溢出）；iPad `总览`、`并排对比`（12 项不含旧条目）、搜索 `N20` / `Open-Science`（均返回未找到）、`实验台 → 数据表`（仅 `零点（前 100）` 与 `素数计数 π(x)` 2 标签）及 `03 灯 · 再深入一点`（无精度环/旧链接）全部通过。
  - 注：DOM 检查仅在未展示的旧 `<select id="runSelect">` 及隐藏 `<script type="application/json">` 数据块中仍保留原始冻结数据（`N20`/`N40`），未影响任何可见界面。
- **未做**：Open-Science 1.4.5 导入导出按要求跳过；未改动底层 `data/` 与旧 `#focusDrawer` 内部逻辑；未执行 `git commit` / `git push`。

### 补充：iPad 瘦身为纯研究看板 + 零依赖本地 MCP Server 与 SSE 双向联动（2026-12-28）

- **改了什么**：
  - **桌角 iPad 重构为纯研究看板**（`presentation/unified/research-room.js`、`research-room.css`、`scene.js`、`app.js`）：主导航从 `总览 / 实验台` 改为 **`总览` (`home`) / `动态` (`feed`)**（移除浏览器计算器表单与搜索框，保留核心三线进展、`并排对比 / 时间线 / 关系图` 与实时 `Agent 研究动态` 卡片流）；右上角状态栏显示 **`Agent 已连接`**（绿点）或 **`独立看板`**；桌角实体小 iPad 预览同步更新为 2 标签看板；北墙 02/06 黑板按钮分别改为跳转看板 `并排对比` 与 `Agent 实验动态`。
  - **补全教室控制 API 与离线降级桥接**（`presentation/unified/book-reader.js`、`presentation/unified/app.js`）：`book-reader.js` 新增 `open(id, { page, chapter })`、`goToPage()`、`getState()` 与 `onStateChange`；`app.js` 新增 `getClassroomState()`、`focusBoard`、`focusShelf`、`openBook`、`closeBook`、`openCinema`、`exitCinema`、`openIpad`、`closeIpad`、`setBoardCards`、`getBoardCards`、`setShared` 并挂载本地 HTTP/SSE 桥接客户端（仅在 `http://127.0.0.1` 或 `localhost` 启动，先探测 `/api/classroom/board`，`file://` 零报错优雅降级）。
  - **零依赖本地 SSE 桥与 stdio MCP Server**（新增 `mcp/bridge.mjs`、`mcp/server.mjs`、`mcp/README.md`，更新 `scripts/local-presentation.mjs`、`package.json`）：
    - `npm run preview` 自动在 `/api/classroom/*` 挂载 SSE 实时桥，看板卡片持久化至 `.local/research-board.json`。
    - `npm run mcp`（`mcp/server.mjs`）提供 3 个资源（`riemann://shelf/catalog`、`riemann://archives/summary`、`riemann://classroom/state`）与 **10 个 MCP 工具**（`classroom_get_state`、`classroom_go`、`classroom_focus_board`、`classroom_open_book`、`classroom_cinema`、`classroom_ipad`、`research_search`、`research_read`、`research_run_script`、`board_manage`）；`research_run_script` 仅允许 5 套白名单 Python 脚本并通过 `execFile` 无 shell 拼接调用；未启动预览服务时自动拉起内置 `127.0.0.1` 桥接服务。
  - **测试同步与新增**：更新 `tests/research-room.test.mjs`、`tests/world-places.test.mjs`；新增 `tests/mcp.test.mjs` 覆盖桥接 SSE 指令/回执、卡片持久化、stdio MCP 握手/工具/资源、历史 N20/N40 过滤与白名单脚本校验。
- **构建与单测**：
  - 全部 7 个 JS/MJS 文件 `node --check` 通过。
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **5,029,162 字节**，SHA-256 `b4c85efa873a52dd6fcfc3a78f086ca60cf2efbff6eceba200e9dace8ee88cf7`（`legacyFiles: 0`）。
  - `npm test`：**176 / 176 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **端到端实测与目检（有头 Chrome + Metal + 真实 stdio `mcp/server.mjs`，5 张截图，0 控制台/页面报错）**：
  - `classroom_get_state` 返回 `connectedClients: 1, inRoom: true`。
  - `classroom_focus_board(4)` 镜头直飞北墙 `04 · Levent Alpöge` 黑板；桌角小 iPad 实时显示绿点 `Agent 已连接`。
  - `classroom_open_book('archive:alpoge-rh', { page: 3 })` 抽出《Alpöge 证明》直接摊开第 3–4 页（`逐段精读`）。
  - `classroom_cinema({ filmId: 'sb:family-384', shot: 3, play: false })` 转身至后墙大幕并停在第 3 镜（`0:17 / 1:16`）。
  - `board_manage('pin', ...)` + `classroom_ipad(true, 'feed')` 实时推上研究卡片并弹 toast；切回 `home` 显示 `Agent 最新研究动态` 卡片条。
- **已知小瑕疵 / 未做**：toast 弹出时短暂停在 iPad 顶部居中 `总览 / 动态` 胶囊上方（可后续下移 `top` 位置）；Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。

### 补充：补齐配套零依赖 CLI 与仓库级 Skill（2026-12-28）

- **改了什么**：
  - 新增 **`scripts/classroom-cli.mjs`**（已 `chmod +x`），直接复用 `mcp/server.mjs` 的 `createMcpHandler({ autoServe: false })`，无重复逻辑；支持离线命令（`books`、`search`、`read`、`run`）与实时教室联动命令（`state`、`go`、`board`、`book`、`cinema`、`ipad`、`pin`、`board-cards`）。
  - 更新 **`package.json`**：新增 `"classroom": "node scripts/classroom-cli.mjs"` 脚本及 `bin` 入口（`riemann-classroom`、`riemann-classroom-mcp`）；`mcp/server.mjs` 同步 `chmod +x`。
  - 新增工作区 Skill **`.agents/skills/riemann-classroom/SKILL.md`**：约定 MCP 优先 / CLI 回退的双入口路由、先读现场再联动教室的导览流、结构化上看板规范，以及严格的科学归因与数值验证边界（区分 Family 003 / Alpöge / Family 384）。
  - 更新 **`mcp/README.md`**：补充 CLI 用法、bin 入口与 Skill 说明。
  - 扩充 **`tests/mcp.test.mjs`**：新增 3 条测试，覆盖 CLI 离线命令、CLI 联动本地桥接 SSE 命令/回执与卡片管理，以及 Skill frontmatter 和核心规则校验。
- **验证**：
  - `node --check scripts/classroom-cli.mjs` 通过。
  - `npm test`：**179 / 179 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
  - 实跑 `node scripts/classroom-cli.mjs books` 与 `node scripts/classroom-cli.mjs search Alpöge`，均输出干净 JSON。
- **未做**：Open-Science 1.4.5 导入导出按要求跳过；未修改 `.local/build/presentation.html`（未涉及页面源码）；未执行 `git commit` / `git push`。

### 补充：MCP/CLI/Python/Chrome 全链路实测与 venv 自动探测（2026-12-28）

- **改了什么**：
  - `mcp/server.mjs`：新增 `resolvePythonBin(rootDir)`，按 `RIEMANN_PYTHON` → `.local/research-venv/bin/python3` → `.venv/bin/python3` → `python3` 顺序探测可执行 Python（用 `fsConstants.X_OK` 检查），并在返回 JSON 中附带 `python` 路径。
- **真实脚本实测**（命中 `.local/research-venv/bin/python3`，内置 `mpmath 1.4.1`）：
  - CLI `run zero_calculator --first 1 --last 5 --dps 15`：返回前 5 个零点（`14.1347251417346946` 至 `32.9350615877391917`）。
  - CLI `run zero_spacing --first 1 --last 100 --bins 15`：返回 `均值 1.003758`，`GUE RMS 0.092591`，`Poisson RMS 0.407081`。
  - CLI `run zeta_value --sigma 0.5 --t 14.134725 --dps 25`：返回 `|ζ| = 1.124e-7`。
  - stdio MCP `research_run_script(zeta_value, 0.5 + 21.0220396i, dps=20)`：返回 `|ζ| = 4.407702074102559809034e-8`。
  - CLI `run explore_prime_waves`：因 `.local/research-venv` 未装 `numpy`，干净返回 `ModuleNotFoundError: No module named 'numpy'` 错误 JSON，未崩溃。
- **全链路实测（有头 Chrome + Metal + 真实 CLI 子进程 + SSE 桥，4 张截图，0 控制台/页面报错）**：
  - `state`：`connectedClients: 1, inRoom: true`。
  - `go lamps --zero 10 --spread`：切至 `03 灯`、选中第 10 盏（高度 `49.77`）并排开 3D 间距珠。
  - `board 3`：返回教室并聚焦 `03 · OpenAI Family 003`。
  - `book archive:oai-family-384 --chapter 核对`：抽出《Family 384》直达第 9/9 页（`论证与核对`，保留 `未核实` 标签）。
  - `cinema --film sb:alpoge-rh --shot 2 --pause --lang en`：切至后墙大幕 `Alpöge 证明` 第 2/6 镜并切英文字幕。
  - `pin` + `ipad --open --view feed`：把实算 `zero_spacing` 指标实时钉上 iPad `动态` 看板，随后 `board-cards remove` 验证 `1 → 0` 正常移除。
- **单测与校验**：`node --check mcp/server.mjs` 通过；`npm test` **179 / 179 通过**；`npm run validate` **passed**（`baseline: v1.4.5`）。
- **环境说明 / 未做**：`.local/research-venv` 含 `mpmath 1.4.1` 但无 `numpy`/`matplotlib`（2 个绘图脚本需额外安装依赖）；Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。

### 补充：后墙放映厅升级为 1920×1080 暗幕代码电影引擎 + 动态短片热发布闭环（2026-12-28）

- **改了什么**：
  - **1080p 暗幕代码电影引擎**（`presentation/unified/research-media.js`、`presentation/unified/scene.js`）：参考 `assets/cinematic-classroom/codevideo_stage.js` 视觉语言，将后墙大幕从 `960×540` 拉伸米白底升级为 **原生 `1920×1080` 深曜石松绿暗幕**（径向聚光、细微星格、飘尘、双线黄铜画框、章节眉标 + 高反差衬线标题 + 发光 `Re(s)=1/2` 激光线与脉冲光环 + 底部出处/边界角标与渐变进度条），并将 `scene.js` 放映参数调整为 `color: 0x282828, emissiveIntensity: 0.96` 保证黑位扎实。
  - **镜头模板扩充至 10 种**：保留并全面重绘 `number-line-region`、`zeros-on-line`、`prime-staircase-waves`、`claim-scope-compare`、`proof-relations`、`timeline`，新增 **`title-card`、`formula-spotlight`、`spacing-gue`、`takeaway-card`**；暂停在镜头开头时自动定格在 `0.88` 完整构图（绝不黑屏/半透明）；切镜触发柔和 Web Audio 转场音。
  - **动态短片热发布通道（SSE + MCP + CLI + Skill）**：
    - `mcp/bridge.mjs`：新增 `/api/classroom/films`（持久化 `.local/research-films.json`）、`sanitizeFilm()` 与 SSE `event: films`，发布后默认自动向已连接教室下发 `openCinema` 从第 1 镜开播。
    - `presentation/unified/app.js`：拆出 `BUILTIN_CINEMA_FILMS` + `customCinemaFilms`，实时合并渲染放映厅底部片单标签；新增 `setCustomFilms` / `getCinemaFilms`；传递完整上下文（`playing`、`shotIndex`、`totalShots`、`filmTitle`、`evidenceStatus`）给 `drawVisual`。
    - `mcp/server.mjs`：新增 **`cinema_publish_film`** 与 **`cinema_manage_films`**（工具总数增至 **12 个**）。
    - `scripts/classroom-cli.mjs`：新增 `film publish --file F [--no-autoplay]`、`film list`、`film remove <id>`、`film clear`。
    - `.agents/skills/riemann-classroom/SKILL.md` 与 `mcp/README.md`：补充「按需即兴导演代码电影」工作流与模板说明。
  - **测试同步与新增**：更新 `tests/research-room.test.mjs`（`VISUAL_TYPES.length === 10`）；在 `tests/mcp.test.mjs` 新增动态短片发布/自动播片/列表/移除端到端单测。
- **构建与单测**：
  - 6 个 JS/MJS 文件 `node --check` 全部通过。
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **5,058,328 字节**，SHA-256 `f239cfc8dbe22a0bf8dc1c294f66b7590aabd961f547b0604787f648d60eb979`（`legacyFiles: 0`）。
  - `npm test`：**180 / 180 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome + Metal，6 张截图，0 控制台/页面报错）**：
  - 内置 `Family 384` 第 3 镜从发灰米白变为深松暗幕 + 右侧实时零点遥测面板（`18 / 20 颗零点`、`72.067158`）。
  - 基于实算 `mpmath 1.4.1` `zero_spacing` 数据即兴编写 6 镜短片 **`custom:gue-repulsion-demo`（为什么零点像重原子核一样互相排斥？）**，通过 CLI `film publish` 热推并自动转身播片，底部片单自动出现 **`零点排斥`** 标签，全部 6 镜（含 `title-card`、`formula-spotlight`、`spacing-gue`、`prime-staircase-waves`、`takeaway-card`）视觉清晰、排版饱满。
  - 已重启本地预览服务（`http://127.0.0.1:4173`）并在当前打开的教室窗口自动上线开播该短片。
- **未做**：Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。

### 补充：跨平台双层自动降级语音解说（默认开启 + 防截断 + 可插拔 TTS）（2026-12-28）

- **改了什么**：
  - **后端可插拔 TTS 服务**（新增 `mcp/tts.mjs`，接入 `mcp/bridge.mjs`）：按跨平台通用顺序自动探测——① 任意 OpenAI 兼容 `/v1/audio/speech`（环境变量 `RIEMANN_TTS_API_BASE`、`RIEMANN_TTS_API_KEY`、`RIEMANN_TTS_MODEL`、`RIEMANN_TTS_VOICE`）；② `edge-tts` CLI（Win/Mac/Linux 通用）；③ macOS `say` + `ffmpeg`（`.mp3`）或 `afconvert`（`.m4a`）；④ 无后端则返回 `{ available: false, backend: 'browser-speech' }`。新增 `/api/classroom/tts/status`、`POST /api/classroom/tts` 与严格哈希校验的 `GET /api/classroom/tts/file/<hash>.<ext>`（缓存于 `.local/cinema-audio/`，防路径穿越）。
  - **前端双层语音 + Web Audio 统一解码**（`presentation/unified/app.js`、`page.html`、`research-room.css`）：
    - `cinema.voice` **默认开启**（`旁白 · 开`）；
    - **第一层（全平台 / 离线 `file://` / 静态网页通用）**：新增 `pickBestBrowserVoice(lang)` 自动挑选最自然音色（Edge/Windows 优先 `Xiaoxiao / Yunxi Neural`，macOS 优先 `Tingting / Samantha`）；
    - **第二层（本地预览 / MCP 增强）**：通过现有 Web Audio `AudioContext` 解码播放 `/api/classroom/tts/file/...` 并预取下一镜（零 `<audio>`/`new Audio(` 标签，保持离线 Web Audio 约束）；
    - **防截断同步**：`tickCinema` 持帧等待当前镜语音朗读完毕（附安全上限超时）再切下一镜；
    - **自动播放解锁**：若 `AudioContext` 处于 `suspended`（无用户手势），立即非阻塞触发 `resume()` 并亮出 **`🔊 点击开启语音`** 提示按钮，点一次立刻有声。
  - **文档与测试**：更新 `mcp/README.md`；在 `tests/mcp.test.mjs` 新增 TTS 路径穿越防护、真实合成与缓存命中测试。
- **构建与单测**：
  - `node --check` 全部通过。
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **5,066,175 字节**，SHA-256 `d41fa2d56fe36a34c57c65a2acd7bfff0890d02f2a59d53be4d58839e493e435`（`legacyFiles: 0`）。
  - `npm test`：**181 / 181 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测与目检（有头 Chrome + Metal，0 控制台/页面报错）**：
  - 本机自动命中 `macos-say` + `ffmpeg`，`POST /api/classroom/tts` 合成真实 `audio/mpeg`（`43,820` 字节），二次请求命中缓存（`cached: true`）。
  - 无手势自动开播时，控制条正确显示 `旁白 · 开` 与 **`🔊 点击开启语音`** 按钮（修复了初版 `await ctx.resume()` 在无手势时挂起导致提示按钮不显示的问题）。
- **未做**：Open-Science 1.4.5 导入导出按要求跳过；未在真实 Windows/Edge/Linux 机器上实听 `edge-tts` 或 `Xiaoxiao Neural`；未执行 `git commit` / `git push`。

### 补充：修复放映厅语音静音（同步解锁手势 + 44.1 kHz MP3 + 实时音频诊断）（2026-12-28）

- **改了什么**：
  - **同步用户手势解锁 Web Audio**（`presentation/unified/app.js`）：
    - 新增 `unlockCinemaAudioSync({ enableSound })`，在点击 `#rearCinemaBtn`、`#cinemaPlayBtn`、`#cinemaPrevBtn`、`#cinemaNextBtn`、`#cinemaLangBtn`、影片标签、`#cinemaVoiceBtn` 与 `#cinemaUnlockVoiceBtn` 时**先于任何 `await`** 同步创建/恢复 `AudioContext` 并用 1 采样静音 buffer 预热解锁；
    - 修复 `speakCinemaShot()` 在两次 `await fetch(...)` 之后同步检查 `ctx.state !== 'running'` 导致立刻中止播报的竞态，改为先获取/唤醒 `graphEarly`，解码前最多等待 `350ms` `Promise.race([ctx.resume(), ...])`；
    - 更新 `bindAudioUnlock()`：页面任意手势把 `sharedAudioCtx` 解锁至 `running` 后，自动清除 `cinema.voiceBlocked` 并补播当前镜头语音；
    - 更新 `#cinemaUnlockVoiceBtn`：若短片已播完或暂停，点击后自动复位并开播有声；
    - `#cinemaVoiceBtn` 新增 `旁白 · 待开启` / `旁白 · 播报中` 实时状态文案；
    - `getClassroomState().cinema` 新增 `voice`、`speaking`、`voiceBlocked`、`ttsAvailable`、`voiceBackend`、`audioState`、`sound`、`lastDecodedDuration`、`lastVoicePeak`、`lastVoiceError` 诊断字段；严格保留零 `<audio>` / `new Audio(` / `.mp3` 字面量离线约束。
  - **标准 44.1 kHz MP3 编码**（`mcp/tts.mjs`）：`macos-say` 的 `ffmpeg` 参数由 `-ar 24000 -b:a 64k` 升级为 `-ar 44100 -b:a 96k`，缓存哈希纳入 `44100` 以刷新旧缓存。
  - **回归测试**（`tests/mcp.test.mjs`）：新增 `unlockCinemaAudioSync`、`ctx.resume()`、`bindAudioUnlock` 补播与 `'44100'` 断言。
- **构建与单测**：
  - `node --check presentation/unified/app.js && node --check mcp/tts.mjs` 通过。
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **5,069,709 字节**，SHA-256 `34002b85e7ba8ea9198cfc14abe8b1e512e2010572ae8d77699b7c19abb605e0`。
  - `npm test`：**181 / 181 通过**；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测证据（重启 `127.0.0.1:4173` 后）**：
  - Playwright 校验（`--use-angle=metal`）：`custom:gue-repulsion-demo` 第 1 镜 `audioState: "running"`、`voiceBlocked: false`、`speaking: true`、`lastDecodedDuration: 10.4`、`lastVoicePeak: 0.6298`、`lastVoiceError: null`；切第 2 镜 `lastDecodedDuration: 15.14`、`lastVoicePeak: 0.6186`、`0` 控制台/页面报错。
  - 实时 `agent-tab-1` 复测（截图 `final_step_30.png` + `node scripts/classroom-cli.mjs state`）：点击 `▶ 后墙放映厅` 与 `零点排斥` 后直接进入 `旁白 · 播报中`（`audioState: "running"`、`sound: true`、`speaking: true`、`voiceBlocked: false`、`lastDecodedDuration: 15.14`、`lastVoicePeak: 0.6186`、`lastVoiceError: null`），`🔊 点击开启语音` 已隐藏。
- **未做与边界**：未实测系统外放听感（若内置预览标签页 `agent-tab-1` 本身静音了 Chromium 音轨，可在 Chrome/Safari 直接打开 `http://127.0.0.1:4173/presentation.html?place=room` 播放）；Open-Science 1.4.5 导入导出按要求跳过；未执行 `git commit` / `git push`。

### 补充：本地用户片库隔离架构（方案 A：`.local/user-films/` + 放映厅片库面板 + 防误提交护栏）（2026-12-28）

- **改了什么**：
  - **独立本地片库存储与平滑迁移**（新增 `mcp/film-store.mjs`）：统一归口 `.local/user-films/`（可用 `RIEMANN_USER_FILMS_DIR` 覆盖），拆分为 `index.json`（version 2 元数据）、`films/<slug>-<hash>.json`（一部片一文件）与 `audio/`（语音缓存）。首次加载自动无损迁移旧 `.local/research-films.json`；支持置顶排序、淘汰时保护置顶片、重命名、单部导出 `*.film.json` 与清理未置顶短片。
  - **孤儿语音缓存自动回收**（`mcp/tts.mjs`、`mcp/bridge.mjs`）：`tts.mjs` 新增 `getCacheFilename()`、`getCacheStats()`、`pruneCache()`；删片 / `prune` / `clear` 自动比对内置 3 部 + 当前本地片库全部旁白哈希并回收无引用缓存文件；Bridge 新增 `pin`、`rename`、`prune` 与 `GET /api/classroom/films/export/<id>`，并在 SSE `init`、`films`、`/state`、`/films` 中返回 `filmStats`。
  - **MCP & CLI 同步扩展**（`mcp/server.mjs`、`scripts/classroom-cli.mjs`）：`cinema_manage_films` 扩展为 `list | pin | unpin | rename | remove | prune | clear`；CLI 支持 `film list|publish|import|pin|unpin|rename|export|prune [--audio-only]|remove|clear`。
  - **放映厅紧凑底栏与「片库」管理面板**（`presentation/unified/{page.html,research-room.css,app.js}`）：底栏内联片名标签收束为 `🎬 片库 · <当前片名> <总数> ▾`，点开上方悬浮 `#cinemaLibraryPanel` 分为「内置馆藏（3 部 · 只读）」与「我的生成（N 部 · 仅本地）」，支持 **置顶/取消置顶、行内改名、导出 `.film.json`、导入 `.film.json`、删除、一键清理未置顶 & 回收缓存**；保留零 `<audio>`/`new Audio(`/`.mp3` 离线约束，并修复了全局悬停样式导致「已置顶」按钮对比度过低的问题。
  - **Git 防误提交护栏与文档**（`.gitignore`、`scripts/lib/project.mjs`、`.agents/skills/riemann-classroom/SKILL.md`、`mcp/README.md`）：`.gitignore` 新增 `*.film.json`；`npm run validate` 校验 `.gitignore` 含 `.local/` 与 `*.film.json` 且 `git ls-files` 中无被跟踪用户片库或 `.local/` 文件。
- **构建与单测**：
  - `node --check` 全部通过。
  - `npm run presentation:build:local`：`.local/build/presentation.html` 为 **5,092,592 字节**，SHA-256 `9692fdc1ca693b1906fe2f718f6f221f4403be5be9bb22d8577d9f6e859ccbbc`。
  - `npm test`：**182 / 182 通过**（新增 `local user film store migrates legacy json, pins/renames/exports, prunes unpinned & orphaned audio`）；`npm run validate`：**passed**（`baseline: v1.4.5`）。
- **实测证据（重启 `127.0.0.1:4173` 后）**：
  - 原有 2 部短片（`custom:rh-latest-2026`、`custom:gue-repulsion-demo`）自动无损迁移至 `.local/user-films/films/`，`git status --short` 零污染。
  - `agent-tab-1` 实测（截图 `final_step_40.png` → 修复对比度后 `final_step_48.png`）：半屏 `778×868` 下控制条紧凑无溢出，`#cinemaLibraryPanel` 清晰分栏，置顶「最新进展」后自动排至顶部且底部统计实时更新为 `已置顶 1 部 · 语音缓存 3 个（246 KB）`，「已置顶」按钮悬停态对比度清晰，无控制台报错。
- **未做**：未清理旧 `.local/research-films.json` 与 `.local/cinema-audio/` 备份目录（留作回滚保险）；未执行 `git commit` / `git push`；未测试 Open-Science 1.4.5 导入导出。
