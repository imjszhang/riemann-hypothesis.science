# 发布操作指南

> 本文仅用于[早期原生包归档](../docs/archive/open-science/README.md)。新版教室请看[网页使用说明](../presentation/README.md)。

本目录管理 GitHub 发行附件，不定义 `.science` 内部格式。v0.1.0 是可下载源码初始化包；首个可导入研究包完成前，不创建声称包含科研成果的正式发行。

## 与产品打包的边界

先读 [Open-Science 1.4.5 边界](../architecture/open-science-boundary.md)。本目录的 `package` 整理包外发行附件；产品的 `session export` 才生成原生 `.science`。源码、主要成果的 Artifact 发布、支持文件入包和 GitHub 发行分别处理。原生导出不会依据本仓库的 `.gitignore` 决定收录。

需要续做的输入保存到真实 Session 的 Notebook data，主要成果按 [展示交付说明](../docs/archive/open-science/presentation.md#发布到真实-session) 发布并核对 MIME 与真实 producer。支持文件不必全部发布为 Artifact；以实际 inventory、omissions 和导入/Fork 结果核对交付完整性。

## 一次完整发行

1. 完成真实 Open-Science 1.4.5 主会话。模型／Notebook 的安装和配置由本机完成。
2. 选择案例版本。用 `npm run archive:version:set -- 0.2.0-alpha.1` 设置 `science-project.json` 的版本，独立教室版本保持不变。更新实际阶段、CHANGELOG 和研究文件，提交源码。
3. 原生导出到 `.local/`。可使用桌面，或 `npm run archive:export -- --project ID --session ID --output .local/riemann.science`。
4. 运行只读预检，生成 benchmark 待执行报告；对**这些精确字节**完成实际导入、检查、Fork、续做、重新导出和二次导入。
5. 将截图、文本记录、执行日志保存到报告目录内，用相对路径引用；核对科学叙述。不要将凭证或他人私有数据放入发行附件。
6. 使用 `npm run archive:package` 准备附件；源代码必须是干净的 Git 提交。该命令复制原生 `.science`，不会改写其内部内容。
7. 用 `npm run archive:release:check` 复算所有附件、manifest 与证据。
8. 明确创建并推送已验收源码的 tag。draft 命令需要该远端 tag 已存在，并解析为相同提交。
9. `archive:release:draft` 先预演，再用同一命令加 `--execute` 创建 draft。可手动触发 GitHub 的 **Validate existing draft release** 工作流。
10. `archive:release:publish` 先预演，再显式执行。它会下载远端 draft 附件、重新校验并核对 tag，最后公开该版本。

当前工具入口见[归档索引](../docs/archive/open-science/README.md)。这些是操作者主动执行的命令，不需要另设仓库外审批服务。

## 运行环境

- Node.js 22.13+ 和 `npm ci`，依赖由 lockfile 固定。
- 原生导出：安装并运行已配置的 Open-Science **1.4.5**。CLI `--version` 与连接服务的版本都必须符合基准。
- 发行写入：本机安装 `gh`，已登录且对目标仓库有发布权限。工具不获取或存储你的 token，也不会自动登录。
- Windows：可通过 `--cli` 指定真正可执行程序或已安装包中的 `cli.mjs`，不执行 `.cmd/.bat` shell wrapper。
- 本版不在 CI 安装 Electron、模型、Notebook 或 Lean。CI 校验源码工具与已有附件；桌面和数学执行证据必须来自实际运行。

导出包装器使用同一 CLI 与进程环境依次执行 `--version`、`status --json` 和原生导出；拒绝未知、停止中或版本不符的服务。版本字符串不能证明运行二进制的源码提交：验收时仍需记录官方 1.4.5 安装来源，或固定提交的构建记录。服务可达也不等于研究 Session 已结束，实际交付状态由导出结果确认。

## 附件布局

每个研究发行目录中必须有：

- `riemann-hypothesis-vVERSION.science`：原生导出的完整字节。
- `package-inspection.json`：可重复的只读预检结果，明确 native/math 验证未由此检查器执行。
- `benchmark-report.json`：绑定原生包 SHA-256、案例源码提交、Open-Science 基准和真实证据。
- `evidence-0001.*` 等：报告引用的证据，准备时统一改为安全的扁平文件名。
- `release-notes.md`：本次变化、科学范围、环境、兼容性与实际已知问题。
- `release-manifest.json`：**外部**发行元数据。
- `SHA256SUMS`：覆盖上面每个附件及 manifest，不包含校验文件自身。

当前 schema 没有独立 presentation 附件角色；交互研究 HTML 随原生包交付。本地生成一份 HTML 不代表已被本发行工具作为附件管理，也不能用 film 角色替代。

可以附带独立 `research-film.html` / `research-film.mp4`，使用 `--film-html` / `--film-mp4`。如果原生包内含影片，或发行另附影片，benchmark 的 `film` 项必须真实通过。不存在影片时明确写 `not-applicable`。

`package` 不提供任意附件目录递归打包，以免把不相关的本地内容混入发布。大文件留在 Release Assets，源码目录不提交 `.science` / MP4。

## 校验到底保证什么

### 只读包预检

读取 gzip/tar 包络、关键 JSON、清单及内容哈希，检查 v1.4.5 的已知能力、重复和不安全路径、RO-Crate 的相关一致性；不会解包执行源代码，也不会修改包。

这是本项目的保守预检，不是复制上游完整 Schema。默认本地归档预算为 2 GiB，单个 JSON 为 64 MiB；预算并不声称是上游格式的完整限额。发行附件要求小于 2 GiB。超限时保留原包，调整案例范围或明确改进工具；不删除内部元数据以伪造兼容。

### benchmark 检查

核对报告填写完整、每个必须通过的步骤有非空证据文件、包哈希／源码提交／工作台版本匹配。不会代替你执行截图中的操作，也不能自动认证证据或数学结论的真实性。

历史通过记录继续绑定原源码和原输入包。N20 报告中的 N40 再导出/再导入证据，不能直接成为以 N40 为输入的新发行报告；后续文档提交也不能只替换旧报告的 sourceCommit。

### 原生应用验收

只有在干净的 1.4.5 配置中完成真正导入、打开文件和证据、Fork、执行新任务、再次导出与二次导入，才能把相应项写为 `pass`。主张台账中的数学证据范围另行审核。

## 失败恢复

- 原生导出返回 `unconfirmed`：保存 operation/correlation ID，先在既有服务中检查操作，不自动重复导出，也不删除可能仍在写入的文件。`.export.json` 是本地交付记录，不能用它冒充导入测试。
- 本地发行目录已存在：工具拒绝覆盖。检查旧候选，使用新的目录或有意义的新版本。
- 上传 draft 中断：先用 GitHub 页面或 `gh release view` 检查已有草稿与附件。本工具不使用 `--clobber`，不自动删草稿；不要反复创建同名发行。
- 发布时远端附件／tag 不一致：停止发布，查清变化，重新对完整候选做检查。
- 已公开版本发现错误：发布修正版并说明旧版问题，保留历史，不悄悄替换旧包。

## 上游能力与边界

1. v1.4.5 CLI 实际命令为 `open-science session export SESSION --project PROJECT --output PATH --timeout-ms MS --json`。export capability 的等待参数范围为 1–300000 ms；包装器使用 300000，不把超时当成失败后可安全重做的依据。
2. `completionStatus: completed` 且 `delivery.status: verified` 才是该调用确认交付；单独 exit 0 不足以成功。
3. 包以单个 session 为单位，含会话图与分支，没有任意多会话合包或导出分支筛选参数。
4. Research Film 生成仍是产品按钮流程；本版 CLI 没有独立的生成 Film 或选择 Film 参数。需要影片时，在应用中生成、确认导出选项，并验收实际包内容。
5. Scene Video 是后续主分支能力。本版会拒绝 `scene-video-film`，不绕过升级要求。

权威文件与固定提交见 [upstream/baseline.json](../upstream/baseline.json)。
