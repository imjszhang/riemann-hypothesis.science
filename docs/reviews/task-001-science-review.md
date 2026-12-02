# Task 001 科学说明与数值结果审阅

审阅者：Codex 代理 `/root/integration_review`。日期：2026-12-02（Asia/Shanghai）。

**判定：N=20 的有限精度实验及其限定范围的研究说明通过本次审阅。** 该判定覆盖来源归因、数值记录一致性、四个样本残差复算、图表标注和局限说明；不覆盖完整 Lean 证明、展示页视觉验收或 `.science` 生命周期。

## 检查对象与身份

- Run ID：`zero-precision-7101d44f-7a1b-498f-9349-1d72c4e7d243`。
- 真实会话：`01a2366a-a571-7831-ada1-24223952407b`；项目：`cmx60mefb0000jmauf4saaypg`。
- Notebook 数据目录中的 `runs/n20/run.json` SHA-256：`1260a740761b633ad6656ee60b4889171448d632a0041bce8728d043ff72d66a`。
- 本次运行保存的 `code/run_zero_precision.py` SHA-256：`298ceda93667f52ef8f3302bfafb612b99806f0c458709a862c1cda9dcaeda85`；与审阅时仓库 `research/experiment/run_zero_precision.py` 一致。
- 审阅时 `research/experiment/source-guide.md` SHA-256：`294544f8010d920432f8b9e801b652330e033a5395229a8deeb466b39b55b122`。
- 产品状态快照 `.local/acceptance/product/n20-status.json` SHA-256：`a7bfea72b736695d433de8ef1fb81eb296a78bb1bfe93a6446f97715eefdbf93`。
- 独立审阅的机器可读结果：`.local/acceptance/reviews/n20-science-review.json`。

产品快照记录 `kernelDispatched: true`、Notebook 执行 `status: completed`、运行 ID `notebook-run-1796209486648-3` 及同一项目/会话身份。其外层 agent 任务仍为 `running`；这份快照只支持 Notebook 内核执行已完成，不表明整个会话或后续产物登记已结束。实验自填的 `execution.context` 不是单独的产品执行证明。

## 实际进行的核对

1. 重新计算 `run.json` inventory 中 17 个文件的长度与 SHA-256，全部匹配。
2. 核对来源索引中 10 个快照的长度与 SHA-256，全部匹配；来源固定为 OpenAI/math 提交 `3344da59991ed94f9ba711217b29c1d760badfa6`。
3. 逐项比较 JSON 与 CSV 的 40 行，字段全部一致；30/60 dps 各有索引 1–20，无缺项或重复。
4. 从已保存的精确二进制表示恢复 30/60 dps 下第 1 和第 20 个根，在 80 dps 重新评价 ζ；另在原工作精度评价。四个样本的两种残差均与记录的 20 位有效数字完全一致。
5. 从全部记录重算每个精度的最大工作残差与最大再评价残差，与 summary 一致。
6. 阅读计算和绘图实现，解析两份 SVG 的实际文本，确认 N=20、两组根精度及再评价精度标注正确；位置图明确将 7/8 标成来源命题并写明临界线构造的局限。本次没有进行 SVG 视觉布局验收。

第 4–5 项是独立 shell 审阅，使用 Python 3.13.14、mpmath 1.3.0。原 Notebook 记录为 Python 3.12.14、mpmath 1.3.0、Matplotlib 3.11.1、Darwin arm64。本次没有重新执行全部求根实验，也没有把 shell 核对标成 Notebook 重跑。

| 根工作精度 | 最大工作残差 | 80 dps 再评价最大残差 |
|---|---:|---:|
| 30 dps | 1.2760743663e-29 | 1.2760742488e-29 |
| 60 dps | 1.111060987e-59 | 1.11106111112e-59 |

这些是该有限样本的残差，不是严格根误差界或无零区域证书。80 dps 再评价保存原根对象的精确二进制值，未通过截短十进制字符串重建根；代码与四个样本核对支持这一说明。

## 来源和数学陈述

实际阅读了本次运行保存的 Family 003 范围文档、Comparator 配置与 solution 入口，并对照 source-guide。其 7/8 开半平面、函数族范围、后续应用不在形式化覆盖内、`enable_nanoda: false`、允许公理及 solution 入口描述相符。`sorry` 位于 challenge 占位目标，研究说明没有把它误认为 solution 缺陷。

本次没有独立重读全部论文或核验其无限范围论证。source-guide 对论文导读范围的描述来自制作方，其摘要性命题与本次实际读取的 Family 003 文件一致。包内论文的字节身份已核对，但哈希匹配不是证明检查。

研究说明准确区分 RH 的 1/2 命题和来源所述的 7/8 命题，不把 7/8 当作证明完成百分比；保留经典解析函数极点与 Lean totalized 定义之间的限定。没有把旧 Alpöge / Lean 课堂日志作为新 OpenAI 目标的执行证据。

## 发现与残余局限

本次范围内未发现需要阻止该有限实验说明通过的问题。核心限制已明示：`zetazero` 构造临界线近似；有限输出不证明 RH 或 7/8 定理，也不提供独立完备枚举；工作精度残差含评价舍入；没有执行 Lean、Comparator 或独立内核。

后续仍须独立检查 N=40 续做、课堂所显示的数据和文字、资源及旧内容残留、实际导入和再导入。将本记录用于生命周期报告前，还须绑定真实输入包 SHA-256、案例源码提交及对应导出证据；本记录自身不声明生命周期通过。
