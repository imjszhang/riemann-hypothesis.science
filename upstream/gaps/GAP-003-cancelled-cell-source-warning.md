# GAP-003：执行前取消的单元格影响后续产物来源提示

状态：在 Open-Science 1.4.0 实际复现；本地通过重启内核并完整重建处理。尚未向上游提交，是否调整产品判定由上游评估。

## 输入与观察

- 首份统一包：`riemann-unified-presentation.science`，SHA-256 `a411c105cfba413eb9eaacb5168f2cd97530e459c667a0c87ce866d2db37d7f0`。
- 固定案例源码：`bcacc61304934c40c58b51a06c65a724997e845f`。
- 可写会话：`db9de7c7-77f2-4f99-a195-00a7e72319b2`。
- 单元格24、25在代码审阅阶段取消，取消前的原生 Run 状态显示 `kernelDispatched: false`；包内保留 `interrupted` 记录。
- 随后的自包含构建26实际执行成功，生成 `presentation.html` v2，且127份原件及数值输入哈希未变。
- 原生导出、再导入后，页面及数据检查通过，但 v2 来源面板显示“辅助代码不完整”，理由包括失败或中断单元格可能改变内核状态。实际 UI 验收114/115通过，未将此提示忽略后标成整轮通过。

## 最小操作序列

1. 在可写 Session 中提交需代码审阅的 Python 单元格，在分发前取消。
2. 同一内核中执行包含全部导入和定义的完整构建单元格，成功后以实际 producer 发布 HTML。
3. 原生导出并导入新只读项目。
4. 打开该最新 Artifact 的来源面板，核对代码、producer和完整性提示。

本记录来自上述真实案例，没有另造空白项目重复实验，不推断所有取消方式均有相同表现。它反映产品提示的范围；不据此认定数据或数学结论错误，也不将独立哈希核对当成完整文件追踪。

## 本地处理与证据

使用原生 `notebook_restart` 保留文件和历史，在新内核执行完整构建，输出到新的构建目录，并发布同一逻辑产物的新版本。首包、v2、取消记录及检查失败均保留；最终新包已重新导入并完成115/115项UI检查，v3来源面板无该提示，页面哈希与v2保持一致。最终包 SHA-256 为 `e86f9cc3d43c76d3d05ca8248bc38af71416e5101f29cbead297609d78273eae`，证据见 `final-package/native-ui/report.json`。

本机证据位于 `.local/acceptance/unified-presentation/`（被Git忽略）：

- `review-9d2eb28e-3d78-4c3a-83a2-c23b8072ced8.json`、`review-3f5924e5-a50e-49b2-98da-a5cb9b3264ee.json`及对应取消收据。
- `native-ui-v3/report.json`、`native-ui-v3/latest-producer-ui.png`、`native-ui-v3/native-provenance.json`。
- `exported-notebook-snapshot.json`、`integrity.json`和`retry-history.json`。

原始材料和历史报告不因兼容处理而回填新的源码或包身份。
