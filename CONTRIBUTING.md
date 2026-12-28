# Contributing

[English](CONTRIBUTING.en.md) · **简体中文**

欢迎贡献独立网页、教室工具、可核对的研究修正与复现实验。先读 [PROJECT.md](PROJECT.md) 与 [STATUS.md](STATUS.md)，在一个具体问题上开始。

## 研究与内容

引用原始来源并固定版本；将新解释、计算和对原作者结论的转述区分开。修改数学陈述时同步检查 `research/CLAIMS.md`、任务说明和影片文案。保留失败结果与人工修正，避免用漂亮图像替代可检验的计算。

引入别人的代码、图表或场景前记录作者、来源和许可。现成 Alpöge 课堂与 OpenAI 7/8 案例须分别归因。不要提交模型密钥、个人信息或无权分发的文件。

## 独立教室

面向读者的文字同时维护英文和简体中文，索引、公式和来源标识共用。按[译文维护说明](presentation/README.md)核对原文及导读哈希。运行 `npm run validate` 与 `npm test`。涉及页面时，用 `npm run presentation:build` 构建，单独打开 HTML 核对受影响的路径。涉及 Agent 或语音服务时另用 `npm run preview` 检查。

## 历史案例专项复查

以下步骤仅适用于[早期原生包归档](docs/archive/open-science/README.md)。

复制 `benchmark/run.template.json` 填写一次真实运行，按 `benchmark/specification.md` 保存证据。记录绑定输入包 SHA-256、案例源码提交和产品版本；未执行项保持 `not-run`，受环境阻碍记 `blocked` 并写具体原因。

首次贡献不要求跑完整 Lean 库。数值实验、来源核查、产品操作和形式化验证各自明确范围即可，不能互相替代。

### 历史案例的上游修复

用 `upstream/gaps/GAP-TEMPLATE.md` 记录真实问题，先检查是否为案例输入或环境问题。PR 说明应包含问题、最小改动、行为变化和实际检查结果，具体流程见 `upstream/contributions/README.md`。

## 提交质量

保持一次改动有清楚目的；不覆盖原始证据。更新受影响的状态和说明。测试以解决实际风险为限，不为文档改动增加模拟科研结论的测试。对外发布与消息遵循用户授权及仓库维护者的实际工作流程。
