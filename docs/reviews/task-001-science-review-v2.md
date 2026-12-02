# Task 001 审阅 v2：完成快照与首个展示页

审阅者：Codex 代理 `/root/integration_review`。日期：2026-12-02（Asia/Shanghai）。

本记录补充并修正 [v1 审阅](task-001-science-review.md)，保留 v1 原文及全部数值核对结果。N=20 数值实验的限定科学审阅判定仍为通过；本次新增的展示页内容与文件对应关系静态审阅通过。浏览器、原生导入和后续生命周期需各自的实际证据。

## 产品快照的时序修正

v1 先读取了外层 agent `running`、内层 Notebook `completed` 的轮询响应，随后计算文件哈希。根代理期间更新了同一路径的轮询文件。此次核对发现 v1 绑定的 SHA-256 实际已经是更晚的完成响应。因此 v1 关于外层仍在运行的叙述对应先前观察，不对应其绑定哈希；这里明确纠正，不重建或伪造没有保留下来的早期响应。

已将当前完整响应复制到新路径 `.local/acceptance/product/n20-completed.json`。该路径作为冻结证据保留，不再用于轮询。

- 冻结文件 SHA-256：`a7bfea72b736695d433de8ef1fb81eb296a78bb1bfe93a6446f97715eefdbf93`。
- 外层任务 `status: completed`；内层 Notebook `kernelDispatched: true`、`status: completed`。
- Notebook run ID：`notebook-run-1796209486648-3`。
- 原实验 run ID：`zero-precision-7101d44f-7a1b-498f-9349-1d72c4e7d243`。
- 原 `run.json` SHA-256 保持 `1260a740761b633ad6656ee60b4889171448d632a0041bce8728d043ff72d66a`。

重新读取完成响应登记的六个原生产物文件，逐字节 SHA-256 均与响应相符；其中 `run.json` 哈希与独立审阅对象完全一致。完成响应明确记录 `run-report.md` 发布为 `report.md`、图表按 basename 发布；这属于展示名称变化，不是研究数据变化。

## 新展示页检查对象

- 构建目录：`.local/presentation-builds/n20-dev/`。
- `presentation.html` SHA-256：`df19c65522912d3036bd24fab517288cc7a3c5e24e0f5a8f04ea52a1e43908ad`。
- `build-record.json` SHA-256：`1b78ab53dce4ed72da0f6956a3e84bd2f0ce976b1ed66077d43ea29c1f61294f`。
- 净化场景 `static-room.glb` SHA-256：`3541851e244a7180a072f83c5520af251439399d8e01ad423cd64219dfa56a9b`。
- 机器核对结果：`.local/acceptance/reviews/n20-presentation-static.json`。

构建记录正确标记 `mode: development`、`sourceDirty: true`，源码提交为初始化提交 `7e44e0a724542e6b4bce134fce860e00d1db1714`，并逐项绑定当前实际输入文件。该提交号不能单独代表未提交的新展示实现。

## 实际静态审阅结果

1. 解析 HTML 的 `presentation-data` JSON，嵌入 `run` 与原 `run.json` 解析结果完全一致；N=20、根精度 30/60、评价精度 80、run ID、会话 ID 和摘要数值均相符。
2. 解码两张嵌入 SVG，字节与 Notebook 原图完全一致。图表与表格没有引用旧案例数值。
3. 14 项嵌入证据文本按 UTF-8 重算哈希，与各自标示哈希一致；包含当前运行、脚本、数据、来源索引、范围文件及 source-guide。
4. 构建记录的两个输出哈希和长度均匹配；审阅时所列 presentation 源文件仍匹配构建输入哈希。
5. 检查净化 GLB 的实际 JSON：保留 390 节点、五张房间材质图像；没有 `Exhibit_*` 节点，也没有 `board1` 至 `board6` 或 `handout` 图像。原始 100 零点、旧浮雕、来源和终端展台已不在该输出模型中。
6. 阅读新 app 源码：六板内容从当前 section 生成，零点几何从当前最高根精度的行生成；滑块选择已有结果。其实际渲染位置、清晰度和交互仍需浏览器观察。
7. 审阅六个 section 与页面说明：命题来自固定 OpenAI Family 003；明确有限实验、无完备枚举、无本项目 Lean 重放；续做要求 Fork、真实计算、重建及再导入。未发现将旧 Alpöge 审计通过转写为当前研究结论的可见内容。

旧作者名称仍可出现在来源分界说明中，属于解释独立来源关系，不属于旧验证结论迁移。第三方库和保留房间材质的许可限制继续适用；静态审阅通过不解决公开再分发授权。

## 判定范围

本次没有发现阻断 N=20 开发版展示页内容审阅的问题。该页面可进入实际浏览器与 Open-Science 内预览验收。审阅不代替视觉、键盘、离线或窄窗口检查；不声明产品已原生导出、导入、Fork 或重导入成功。若重新构建造成 HTML 字节变化，应绑定新文件身份并判断需要复查的范围。
