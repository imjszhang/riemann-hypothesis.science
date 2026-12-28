# 早期 Open-Science 研究案例归档

这里保留早期项目的背景、操作手册和验收依据。要使用新版独立教室，请从[项目首页](../../../README.md)开始。

## 怎样查历史

| 想查什么 | 从哪里读 |
|---|---|
| 旧案例的目标、交付和阶段 | [原项目说明](PROJECT.md) · [原路线图](ROADMAP.md) · [原仓库首页](repository.md) |
| 展示构建、Notebook 与 Artifact 的旧流程 | [原展示指南](presentation.md) · [原资料清单](library-map.md) · [当时的档案快照](archives.json) |
| 来源、数据、脚本和原生短片 | [原研究导览](research.md) · [原数据说明](data.md) · [原脚本说明](starters.md) · [冻结数据](../../../data/README.md) |
| 迁移和实际验收 | [旧包迁移记录](../../../architecture/legacy-migration.md) · [产品边界](../../../architecture/open-science-boundary.md) · [各轮状态](../../../STATUS.md) |
| 验收工具和发行政策 | [基准](../../../upstream/baseline.json) · [运行规范](../../../benchmark/specification.md) · [发行手册](../../../release/README.md) · [产品缺口](../../../upstream/gaps/) |

本目录的旧说明取自 `fc9882b`，保留原有示例和当时的完成情况。各份手册更新日期不同，部分描述早于该提交。复查历史操作时使用对应的案例提交、包哈希和产品版本。旧文档里的命令仅适用于当时的代码与环境。

## 原件与证据

- 原生包和运行证据分别留在原机器的 `.local/packages/` 与 `.local/acceptance/`。这两处不随 Git 克隆。仓库里的 `data/` 保留冻结快照，早期构建脚本和验收工具可通过下列归档命令访问。需要复现某一轮界面或统一构建器时，使用该轮源码提交。
- Open-Science 1.4.0 的 N20 → N40 记录包含实际续做和再导入。1.4.5 的 `riemann-screen145.science` 曾完成原生导出和只读导入，未据此认定 1.4.5 完整续做通过。
- 原生文件的字节和报告里的源码身份保持不变。独立网页的修改、测试及发布分别记录，不回填旧报告。

## 归档工具

在完整仓库中运行 `npm ci` 安装开发依赖。验收记录、检查脚本、模板及旧构建材料保留原路径。历史文档里的 npm 命令记录的是当时的用法，当前命令统一加上 `archive:` 前缀。

| 用途 | 当前入口 |
|---|---|
| 核查旧仓库元数据、预检原生包 | `npm run archive:validate`，指定原生文件时追加 `-- --file <路径>` |
| 设置案例版本 | `archive:version:set` 仅修改 `science-project.json`，保留独立教室版本 |
| 早期 N20/N40 展示 | `archive:presentation:build` |
| 原生导出、生命周期记录、附件准备 | `archive:export`、`archive:benchmark`、`archive:package` |
| 发行复查与历史发行工具 | `archive:release:check`、`archive:release:list`、`archive:release:draft`、`archive:release:publish` |

这些命令与独立教室的构建无关。原生导出仍要求真实产品会话。复查时保留每轮输入和报告，用新的输出目录保存额外检查。
