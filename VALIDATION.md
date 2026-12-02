# v0.1.0 本地验收记录

日期：2026-12-02。对象：本次交付的仓库源码与发布工具。

**结果：75 项工具测试全部通过，仓库配置检查通过。** 这是工程初始化验收；本项目的真实科研 Session、原生导出、桌面生命周期 benchmark、Lean 重放和 Research Film 均尚未执行。

## 环境与执行结果

本次实际环境为 Linux x64、Node.js v24.22.3。依赖由 `package-lock.json` 固定：`tar 8.0.5`、`ajv 8.20.0`、开发依赖 `yaml 2.9.1`。

| 检查 | 实际结果 |
|---|---|
| `npm test` | 75 passed；0 failed；0 skipped |
| `npm run validate` | passed；版本、固定基准、必需文件及依赖锁一致 |
| `npm run status` | v0.1.0 / bootstrap / Open-Science v1.4.0 |
| 10 个命令的 `--help` | 均正常退出 |
| 原生导出 dry run | 显示 version / status / export 实参，不调用应用、不写入文件 |
| 19 个 JavaScript 模块 | `node --check` 语法检查通过 |
| 6 个 JSON 文件 | 均可解析 |
| 5 个 GitHub YAML 与 `CITATION.cff` | 均可解析 |
| Markdown 本地文件链接 | 检查时全部存在 |

### 自动化测试范围

| 测试文件 | 数量 | 关键覆盖 |
|---|---:|---|
| `tests/export.test.mjs` | 8 | v1.4.0 原生参数、明确交付状态、实际服务版本不符时停止、CLI 参数处理、版本与 tag |
| `tests/science-package.test.mjs` | 41 | gzip/tar、关键 JSON、inventory、内容去重、RO-Crate、哈希／长度、影片检测、损坏／路径／大小边界 |
| `tests/release.test.mjs` | 18 | 准备与复查完整发行、附件和证据篡改、错误包／提交、film 证据、无网络的默认 dry run |
| `tests/workflow.test.mjs` | 8 | draft 下载流程、tag 解析、附件变化和工作流读写边界 |

测试中的最小归档、模拟 CLI 和合成报告只在系统临时目录生成并清理。它们用于检验工具行为，不是科研结果，也没有作为 `.science` 案例收入本仓库。

## 使用真实包进行只读回归检查

额外从 AIPOCH 官方在线 Use Cases 目录下载了现有 `riemann-classroom` 案例，实际执行本项目的容器预检。

- [官方案例目录与 SHA-256](https://statics.aipoch.com/open-science/usecases/manifest.json)
- [原始案例包](https://statics.aipoch.com/open-science/usecases/riemann-classroom/Riemann-Hypothesis-2026-%E2%80%94-Proof-Verification.science)
- [对应课堂说明](https://statics.aipoch.com/open-science/usecases/riemann-classroom/The%20Riemann%20Classroom.md)

| 项目 | 观测结果 |
|---|---|
| 文件大小 | 31,486,536 bytes |
| SHA-256 | `d6001159314de303c587e10007bd0fc7ba9b7416a11808430222215c323641df` |
| Inventory 项数 | 297 |
| 物理 payload 数 | 165 |
| requiredFeatures | `log-evidence`、`content-dedupe`、`ro-crate` |
| 预检结果 | 容器结构、文件哈希／长度、去重与 RO-Crate 相关对账通过 |

该样本来自官方在线案例目录，不是 v1.4.0 的 GitHub Release 附件；通过只读预检不能确认它在 v1.4.0 中原生导入的结果。未执行包内科研代码，未进行桌面导入或数学验证。它保留原始来源，不作为本项目的新研究成果，也未放入本次源码 ZIP。

## 尚未执行的检查

- 未连接真实 Open-Science 服务执行本项目的原生导出。
- 未完成真实导入、Fork、续做、再次导出与二次导入。
- 未运行本项目的数值实验、Lean、Comparator 或证明内核重放。
- 未制作或播放本项目 Research Film。
- 未创建远端仓库、推送代码／tag、创建或发布 GitHub Release。
- 未实际运行 GitHub Actions；Windows、macOS、Node 22 是已配置的 CI 目标，尚不是本次实测环境。

因此 `benchmark/run.template.json` 仍保持 `not-run`，`science-project.json` 仍处于 `bootstrap`。第一次真实运行从 [任务 001](research/tasks/001-openai-zero-check.md) 开始。

## 下载后复查

在解压后的项目目录执行：

```sh
npm ci
npm test
npm run validate
npm run status
```

外部 ZIP 的 SHA-256 单独随交付提供；它只用于核对源码压缩包的字节身份，不是科研输入包哈希。

## macOS 初始化发布前复查

2026-12-02，在 Darwin arm64、Node.js v24.22.1 上执行 `npm ci`、`npm test`、`npm run validate` 与 `npm run status`：75 项测试通过，配置检查通过，状态为 v0.1.0 / bootstrap。此次未重复下载官方样本，未执行科研实验或桌面生命周期验收。
