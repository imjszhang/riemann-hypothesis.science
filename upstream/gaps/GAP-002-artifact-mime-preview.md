# GAP-002 — 缺少 MIME 元数据的 HTML 成果在原生预览中显示空白

**当前状态：已复现；显式 MIME 的产物新版本及原生再导入验证通过。** 已核对 v1.4.0 固定源码：`mimeType` 可选，接口说明允许按扩展名推断；本次实际保存/预览未得到预期类型。推断缺失的具体实现原因尚未定位，不能把它描述成违反上游必填规则或导入丢字段。下文保留初次诊断与后续修正的时间顺序。

## 观察

2026-12-02，将 Fork 中完成的 N40 教室原生再导出并再导入后，导入操作成功，可访问只读会话和生成成果列表；打开 `presentation-n40.html` 的“渲染”视图连续出现空白。相同 HTML 在独立 Chrome 打开时，40 个动态零点、6 块展板、80 行、交互和无 WebGL 阅读路径均通过观察。

导入后的 HTML 成果列表中，继承的 N20 `presentation.html` 有 `mimeType: text/html`；新建的 `presentation-n40.html` 没有 `mimeType` 字段。新 N40 成果在再导出前的列表中也缺少该字段，因此当前证据不支持“导入过程丢失 MIME”的解释。

真实预览响应为 HTTP 200、`Content-Type: application/octet-stream`、`Content-Length: 1793353`。iframe 使用 `sandbox="allow-scripts"`。浏览器记录下载因 sandbox 未允许而被拒绝，并出现 `net::ERR_ABORTED`。这与 HTML 被按二进制下载处理的行为一致；尚不能仅据此判断产品应在何处推断 MIME。

## 输入与环境

- 对应检查：`reimport` 的“打开并核对续做结果”。原生导入完成与 HTML 预览通过分别判断。
- 原生输入包：首次 N40 再导出包 `.local/packages/riemann-n40.science`。
- **仅本记录绑定的输入包 SHA-256**：`2df5e5ea2a0a875720481fe4f0a77b2e2fd655fa64019287f492a4981882a2bb`。
- HTML SHA-256：`d33247d2fccbb9373ba4705cbc883d51692d399d4fd50dc3cf6ed23ef6278459`，1,793,353 字节。
- 案例源码提交：`0fc99e3803e58d043c094baebc68a6063fcd30a8`，项目版本 `0.2.0-alpha.1`。
- Open-Science：官方 npm CLI 1.4.0，连接服务实际报告 `appVersion: 1.4.0`。
- 产品基线源码提交：`3c7ac38a58b41dc98fcaf48a5395332d75009acd`；这是固定版本参考，不声明已重建安装二进制。
- 环境：macOS 26.6.2 arm64；Node v24.22.1；Chrome 158.0.8127.88 的已认证本地 Open-Science Web 工作区。
- 失败观察期间没有修改输入包或页面内容。此处不是桌面 GUI 实测。

## 最小复现

1. 在 1.4.0 中原生导入上述固定哈希的 N40 包，等待导入完成。
2. 打开导入得到的只读研究会话，打开新成果 `presentation-n40.html`，选择“渲染”。
3. 观察空白页面；检查 iframe 预览响应、浏览器警告和成果列表中的 MIME 元数据。

期望：该自包含 HTML 的研究内容能够在原生预览中打开，或明确提示预览条件未满足。

实际：iframe 指向短的 loopback HTTP `/preview/.../content` 地址（75 字符），返回二进制 MIME 后预览被中止。没有页面 JavaScript 异常，因为 HTML 尚未进入正常渲染阶段。

## 证据

以下路径均相对于仓库根目录，原始证据保存在本地 `.local/`，不因本文件存在而声称已经公开发布证据：

- `.local/acceptance/lifecycle/n40-container.json`：输入包身份与只读结构预检。
- `.local/acceptance/lifecycle/reimport-n40.json`：原生导入完成、目标只读 session。
- `.local/acceptance/product/n40-artifacts.json`：再导出前的成果元数据。
- `.local/acceptance/lifecycle/imported-n20-artifacts.json`：N20 的 `text/html` 元数据。
- `.local/acceptance/lifecycle/reimported-n40-artifacts.json`：N40 再导入后的元数据。
- `.local/acceptance/lifecycle/reimport-n40-ui-attempt3-failure.json`：iframe、下载限制警告及请求失败。
- `.local/acceptance/lifecycle/reimport-n40-preview-headers-failure.json`：HTTP 200 与 `application/octet-stream` 响应。
- `.local/acceptance/lifecycle/reimport-n40-preview-headers-before-diagnostics.png`：原生预览现场截图。
- `.local/acceptance/lifecycle/n40-preview-diagnosis.json`：初步只读诊断，早于响应头确认。
- `.local/acceptance/n40-final/browser.json`、`binding-review.json`、`desktop.png`、`narrow.png`：同一 HTML 的独立浏览器检查与内容身份核对。

## 初次定位与处理（历史阶段）

- 当前分类：待确定调用约定的案例元数据问题；尚未归因为产品缺陷。
- 已排除：iframe 本身的超长 data URL。实际使用短 HTTP URL。
- 已有支持：缺失 MIME 与 `application/octet-stream` 预览响应相对应；N20 的已声明 HTML 可正常预览。
- 不采用关闭 sandbox 或允许任意下载作为修正。
- 最小处理：通过产品原生工具，以显式 `text/html` 元数据注册新的成果版本或新成果，保持原 HTML 字节与原失败记录；同理检查同批 SVG、JSON 成果的类型。实际调用须遵循接口 schema。
- 尚未完成：核对注册接口要求；完成元数据修正后的原生再导出、再导入及实际页面核对。

## 修正验证（待补）

元数据修正已请求，尚未在本记录中记为成功。后续需新增证据并明确新包与原始 `2df5e5ea…` 输入的关系，不覆盖或改写本次失败：

- 修正后的成果 ID、明确 MIME 与 HTML 哈希；
- 新原生包路径及 SHA-256，说明数值计算和 HTML 是否保持原字节；
- 新只读导入 session、预览响应头、页面实际 N40 / 80 行 / 40 刻度核对；
- 最终结果及剩余限制。

外部 issue / PR：未提交。

## 修正后实际验收（2026-12-02）

在原可写 Fork 内，通过原生发布为7个N40产物创建第2版本并显式填写MIME；第1版本保留，所有文件SHA-256不变，数值和构建producerRun仍分别是原真实Notebook run10/run11。未重新计算、未重建HTML、未手工修改原生包。原Fork实际预览恢复，见 `.local/acceptance/lifecycle/fork-n40-mime-ui.json`。

新原生包：`.local/packages/riemann-n40-mime-fixed.science`，SHA-256 `418d42bf16073e2ce1caaec685650936c80054e5408c27d057c43ba7e96a8bf5`。新导入session `import-944b29e1-dc6e-4cda-8ef3-ef2378b5ba04`，项目 `Riemann Presentation — N40 validated 2026-12-02`。实际在只读产品记录中打开最新 `presentation-n40.html`：N40、80行、40动态刻度、6块展板及四个视图正常；Notebook历史代码与输出可见。证据 `reimport-fixed-n40-ui.json`、`reimport-fixed-n40-ui-classroom.png`、`reimport-fixed-n40-ui-notebook.png`（均在 `.local/acceptance/lifecycle/`）。

独立修正复核 `n40-mime-reimport-review.json` 共80项通过，确认版本历史、MIME、producer映射和44个研究文件字节保持；完整生命周期报告和门禁结果见 `report.json` 与 `benchmark-check.txt`。原N40包及预览失败均保留。此修正验证了本案例显式注册MIME可恢复预览，未修改产品默认MIME推断行为，也未向上游提交问题。

## 固定接口核对（2026-12-02）

已阅读 [v1.4.0 `write_artifact_file` schema 与说明](https://github.com/aipoch/open-science/blob/3c7ac38a58b41dc98fcaf48a5395332d75009acd/src/main/artifacts/mcp-server.ts#L92-L164)：`mimeType` 为可选，说明允许省略后按扩展名推断；Notebook 产生的文件应传入实际 `producerRunId`，已有文件可用 `source.kind=localPath` 发布。实际失败与该推断说明的差异值得后续定位，但本次未修改产品，也未建立隔离的推断回归。项目据此要求显式 MIME 并实际预览，规则见 `architecture/open-science-boundary.md`。
