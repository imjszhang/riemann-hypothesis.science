# Upstream Contributions

本目录记录由真实案例运行提炼的 Open-Science 上游改进提案与架构草案。实际产品操作触发的问题复现先记录在 [`../gaps/`](../gaps/)，再按范围整理为可提交的 Issue、RFC 或 PR。

## 当前已记录缺口与草案

| 条目 | 类型 | 当前状态 |
|---|---|---|
| [GAP-001](../gaps/GAP-001-three-request-credentials.md) | 产品导出审阅观察 | Three.js `Request credentials` 选项触发 `package_sensitive_content` 审阅；已在 v1.4.0 真实会话复现记录，未向上游提交 |
| [GAP-002](../gaps/GAP-002-artifact-mime-preview.md) | 产物预览缺口 | 未显式传 `mimeType` 的 HTML 产物在沙盒预览返回 `application/octet-stream` 导致空白；本地通过显式 `text/html` 新版本验证恢复，未向上游提交 |
| [GAP-003](../gaps/GAP-003-cancelled-cell-source-warning.md) | 内核取消后来源提示 | 执行前取消的单元格导致同内核后续自包含构建产物显示“辅助代码不完整”；本地通过重启内核重建消除，未向上游提交 |
| [presentation-host-rfc.md](presentation-host-rfc.md) | 架构提案（RFC） | 将 Presentation 内置为 Open-Science 宿主主界面与 `HostBridge` 能力协议（附本案例 22.22 MB → 61.4 KB 实测冗余分析与本地参考原型）；当前为仓库内草案，未向上游提交 PR/Issue |

## 从缺口到贡献的工作流

1. 先完成真实操作并保留证据；在 `../gaps/` 填写产品版本、输入包 SHA-256、最小复现步骤和观察结果。
2. 区分研究内容错误、环境问题、使用文档不足与产品实现缺陷，核对锁定的 v1.4.5 源码（`82fe6d4844b3dd3b916e8c8669d7f4aab598345b`；1.4.0 期间的观察对照 `3c7ac38a58b41dc98fcaf48a5395332d75009acd`）。
3. 对确认为产品问题或通用能力演进的项保持最小修改范围，不自创私有 `.science` schema，也不绕开产品原生导出。
4. 对外提交 Issue / PR 按用户实际授权执行，并将上游链接与修复前后复查记录分开登记（已提交、已合并、已发布与本案例已复查是不同状态）。
