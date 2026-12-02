# Project Status

## 当前源码阶段

**v0.2.0-alpha.1 — research。** 这是实现与实验的源码快照。科研交付的验收结果绑定具体包与本提交，保存在独立运行记录中；页面构建或源码提交不等于完整生命周期通过。

| 工作项 | 状态与证据 |
|---|---|
| 项目范围与来源 | OpenAI/math 固定提交；见 `research/SOURCES.md` 与 `research/experiment/source-guide.md` |
| 通用研究展示层 | 已实现首个教室；见 `presentation/README.md` 与 `architecture/` |
| 原版课堂参考 | 127 个提取文件身份核对；独立浏览器实际导航、滑块和窄屏检查通过；见 `docs/reviews/classroom-reference-static.md` 与 `.local/acceptance/reference/` |
| 真实数值执行 | 主会话 N=20，30/60 位求根、80 位重评估；Notebook run `notebook-run-1796209486648-3` |
| 限定科学审阅 | 见 `docs/reviews/task-001-science-review-v2.md`；不包含 Lean 内核重放 |
| 教室 N=20 构建 | 已有真实数据页面；独立浏览器渲染、40行表格、精度选择、禁用WebGL回退检查通过 |
| 原生包与生命周期 | 逐运行判定：本机记录 `.local/acceptance/lifecycle/report.json`；所有必需项有证据通过后才算完成 |
| Lean / Comparator | not-run |
| Research Film | 未制作，当前实现为交互 HTML；是否随包有影片仍由实际包检查 |
| 公开发布 | GitHub 初始化源码已发布；本开发版本与本地科研包未公开发布，参考资产许可尚未全部确认 |

## 执行状态与源码身份

最终运行记录单独绑定包 SHA-256、此源码提交、Open-Science 1.4.0、环境及执行者。记录和截图在 `.local/acceptance/`，原生包在 `.local/packages/`；它们不提交到源码 Git，避免为了纳入执行结果而改变该运行绑定的源码身份。

N=40 必须在真实 Fork 中执行，新页面和包须另存，不覆盖 N=20。运行中遇到失败或重试保留原证据。完整结果查看对应报告，不把静态审阅、开发预览或外部来源记录升级为本项目生命周期通过。
