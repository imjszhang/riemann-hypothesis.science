# Changelog

## Unreleased — 统一研究展示与1.4.0交付

- 产品基准切换为 Open-Science v1.4.5（`82fe6d4844b3dd3b916e8c8669d7f4aab598345b`）：更新 baseline、导出/benchmark/release 版本校验和预检；1.4.5 新增的 attachment 系列与 scene-video-film 特性在预检中明确报告为“未覆盖”。1.4.0 历史验收保持原身份（100 项测试通过）。
- **3D 教室核心空间索引重构（已合入 `main`，待预览确认与 1.4.5 原生打包）**：以阳光 3D 教室为默认首屏，北墙默认挂出「全景讲义」6 块动态粉笔板并支持「全景讲义 | 旧包原版 | OpenAI 专题」切换；底部收束为单行 5 站空间栏（黑板讲义 / 实验台 / 曲面与证明 / 放映幕 / 书架与续做），全景提供玻璃空间引脚与东墙提示，悬停显示中文光标提示；右侧伴随卡统一为两层结构并与左侧 3D 展品联动，资料库按 4 组收纳全部 39 项；保留 4 幕 2D `story` 视图为「纯文字版」与无 WebGL 自动回退；接入 `story.js`/`story.css` 可复用组件与 `tests/story-presentation.test.mjs`（103 项测试通过，本地构建 45,679,091 字节，SHA-256 `7aaaff85c22a6db413dc54a89b00cec7a2bcd2a7ab7335df688e12f67c86ea53`）。

- 冻结研究数据与历史参考素材纳入仓库 `data/`（127 份旧教室档案、38 份 N20/N40 实算文件与 89.525 秒原生短片，通过 `.gitattributes` `data/** -text` 锁定跨平台字节与 SHA-256），新增跨平台 `npm run presentation:build:local` 与 `npm run preview`，并修复 Node 22 流中止 `AbortError` 及 Windows 路径/换行 CI 兼容性（95 项测试通过）。
- 3D 教室默认首屏黑板墙设为 6 块粉笔手绘「入门导览」（零弹窗入场轻描动效，直连零基础指南、实验台、东墙书架/放映幕与 Fork 指引），东墙放映幕点击即自动循环播放（含浏览器自动播放受限时的静音循环与一键开声恢复）。
- 新增面向零高数基础读者的学习研究配套库：3 份入门与 Open-Science 互动研究指引、按“零基础 / 进阶 / 前沿”分级的书籍/公开视频课程/经典与前沿论文索引，以及 2 份新手 Python 探索脚本模板（`explore_prime_waves.py`、`explore_critical_strip_map.py`）。
- 展示层三层解耦：抽离无展示字段的语义目录编译（`catalog-resources.mjs`），新增 `HostBridge`、`window.PresentationApp` 控制 API、URL 深链与父窗口受控 `postMessage`，起草上游宿主内置提案 `upstream/contributions/presentation-host-rfc.md`（草案，未向上游提交）。
- 教室成为默认展示入口，加入与内容索引相连的空间标牌及资料阅读层；保留阅读模式，修复返回3D的状态提示。原生产物更新至v5，新包导入验收通过；旧包、历史和原影片保留。
- 补充89.525秒原生Research explanation Film；完整导出时显式包含影片，生成新包并完成只读导入、横竖屏播放及1,798项完整性核对。保留旧包和报告，唯一presentation.html内容不变。详见`research/film/README.md`。

- 将原六章、21图、证明阅读器、交互及N20/N40真实实验整合进唯一当前 `presentation.html`；专题分别归因，历史页面保留。
- 引入专题目录、输入适配器、资源来源与内容覆盖记录；实测无计算的八章节阅读专题扩展、离线与窄屏。
- 真实Notebook构建并沿用展示产物更新到v3；最终新包已原生导出、再导入，115项产品内检查和1,156项完整性检查通过。
- 保留首包来源提示失败记录，经原生重启内核和完整重建修正；未重新执行数学证明、未公开发行。

- 依据固定 v1.4.0 源码区分 Git、Session、原生包及包外发行材料，明确 Notebook 支持文件无需全部注册为 Artifact。
- 固化主要产物显式 MIME、真实 producer、版本与实际预览的项目约定；区分上游可选字段与项目要求。
- 更新 N20→N40 已完成事实、MIME 修正及包身份；历史验收继续绑定 `0fc99e3803e58d043c094baebc68a6063fcd30a8`，不声称本次文档已进入旧包。

## 0.2.0-alpha.1 — Research presentation implementation（开发中）

- 引入通用研究展示内容与独立教室实现，自包含 HTML 和可携带源码身份记录。
- 从参考 GLB 清理旧研究纹理/几何，按当前运行动态生成展板与零点。
- 实现任务 001 的精度实验、固定来源导读和产物哈希；已在真实 Session Notebook 完成 N=20。
- 增加限定科学审阅、参考页面静态审阅与可重复构建说明。
- 生命周期结果保存在独立运行记录；本开发版本未创建远端 tag 或 Release。

## 0.1.0 — Repository bootstrap

- 建立项目定位、协作规范、当前状态与阶段路线。
- 确定 OpenAI/math Family 003 的 7/8 结果为首案入口，记录来源、声明边界和轻量数值任务。
- 明确 Alpöge / Lean 社区完整 RH 材料的独立归因与素材复用边界。
- 建立针对 Open-Science 1.4.0 的生命周期 benchmark 协议和未执行模板。
- 建立由真实案例触发的上游缺口与贡献记录方式。
- 实现原生导出包装器，同时核对 CLI 与运行服务的版本及真实交付状态。
- 实现只读 `.science` 容器预检、证据绑定、版本化发行附件与 SHA-256 校验。
- 实现版本同步、GitHub Draft / Publish 命令及默认本地预演。
- 配置仓库 CI、手动 Draft Release 校验和 Issue / PR 模板；附工具回归测试。

本版本是仓库初始化交付。未包含原生 `.science` 科研包、已完成的数学复核、生命周期通过记录或 Research Film；未据此执行 GitHub 公开发布。
