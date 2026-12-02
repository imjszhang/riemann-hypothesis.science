# 发行检查清单

以下是操作者记录，不是已通过报告。运行数据填写到 `benchmark/run.template.json` 的副本；复核附件会被复制并绑定哈希。

- [ ] 科学范围、论文版本与本项目实际完成的工作已写清。
- [ ] 案例源码已提交；版本、CHANGELOG 与实际项目阶段一致。
- [ ] 按 `architecture/open-science-boundary.md` 区分主要 Artifact 与 Notebook 支持文件，核对必要材料实际收录及遗漏；不以 Git 跟踪状态推断入包。
- [ ] 主要产物显式 MIME，Notebook 产物关联真实 producerRunId；实际打开最新版本。
- [ ] 在固定 Open-Science 1.4.0 中从真实 session 原生导出。
- [ ] `.science` 的只读预检通过；未修改包内 manifest 或结构。
- [ ] 干净环境原生导入，检查对话、文件、Notebook 和证据。
- [ ] 若交付研究展示页，按 `architecture/presentation.md` 及相应实现要求检查导入后交互、数据溯源、构建身份与资源可用性；首个教室实现见 `architecture/interactive-classroom.md`，附真实证据。
- [ ] Fork 后完成一个指定任务，产生新结果；带展示页的版本重新生成 HTML，并在再导入后核对新参数和结果。
- [ ] 对衍生会话原生导出并再次导入。
- [ ] 包内／附带的影片已播放验收；确实无影片时记 not-applicable。
- [ ] 本案例限定范围的科学主张已核查，数值计算与形式化证明分开。
- [ ] benchmark 中操作者、环境、时间、版本、源码提交与包哈希正确。
- [ ] 真实证据已附带，报告没有 not-run/fail/blocked 的必需项。
- [ ] `release:check` 通过，所有附件可追溯，SHA256SUMS 已复算。
- [ ] 明确推送的 tag 指向已验收源码，draft 附件齐备。
- [ ] 发行说明解释已知问题及本版未完成事项。
- [ ] 最终发布命令重新下载核对远端资产后执行。

软件单元测试通过、网页收到字节、勾选本文件，都不能单独代替上述实际验收。
