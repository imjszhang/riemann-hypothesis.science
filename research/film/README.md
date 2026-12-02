# 原生研究讲解影片

已在 Open-Science 1.4.0 完成 Research explanation 原生生成、含影片导出、只读导入和实际播放检查。当前交付为 `.local/packages/riemann-unified-with-film.science`（67,512,582字节），SHA-256：

`d0e6cde80d7a95bbfaf097f4b6c8966019f325cc513f61f5b6dcc4f79548f11a`

原包 `.local/packages/riemann-unified-presentation-validated.science` 及此前包、失败/取消记录和报告均保留。包与验收证据被Git忽略，不随源码克隆提供，也未公开发布。

## 影片与来源

*Riemann zeros: What smaller residuals show*，89.525秒，英文旁白，七章：研究问题、RH与7/8区域、旧归档审计、数值方法、残差结果、采样限制、结尾。产品原生ID为`8ad5af46-8d41-4dbb-b6e2-482363156efd`。

[brief.md](brief.md)是实际会话导读的保存副本；真实导读运行`457d0e84-4e0a-4c3f-898d-92648988d514`。影片冻结既有会话`db9de7c7-77f2-4f99-a195-00a7e72319b2`、分支`34c19568-efdc-4b09-8237-fbd652f5f3cc`的revision284。来源声明、旧日志核对与真实N20/N40数值分开；不是数学或Lean复核。

影片由产品单独管理，随原生包的researchFilms记录携带player.html和sources.zip（含video.json、冻结session.json、动画、旁白、字幕、引擎与许可）。当前presentation.html仍唯一，保持v3原字节；影片没有作为另一份研究展示入口发布，也没有改写包结构。

## 正确导出与打开

1. 在真实源会话的Session actions → View research film中检查原生结果。
2. Export → Export Session package选择**Full export**，并显式勾选**Include research films**。本机CLI默认导出候选没有带Film，不能由文件生成成功推断已含影片。
3. 保存到新的.science路径；实际检查records.researchFilms、research-film必需特性、播放器与源码载荷。
4. 导入新目标，在只读会话点击**View research film → Play research film**。当前验收项目为`Riemann — Research film validated 2026-12-03`。

## 本次验收

本机`.local/acceptance/research-film/report.json`记录新包身份、真实导入对象、截图、内容审阅与证据哈希。1,798项核对通过：355个旧数据文件、47个管理版本及28条旧运行记录保留；新增4条只读材料读取记录，总32条；影片源码ZIP的48个清单文件校验一致。导入播放器与原生输出字节相同。

实际观察开始/暂停、时间推进、章节跳转、逐词字幕、横屏和竖屏图表/数值，并播放到89.53秒末尾。PCM音轨48kHz双声道、时长匹配且非静音；未作人工扬声器听感评分。旧报告未更改，新包也没有被冒充成又完成了一轮Fork/续做生命周期。

## 本版局限

原生模型将建议的4–6分钟导读压缩为约90秒，适合作为研究导览，不覆盖原教室每张图、每条定理和Fork操作。完整内容仍在presentation.html及研究记录。画面使用原生动画和会话背景，没有嵌入可操作3D教室。

产品旁白评分5/9；自动画面修复后的日志仍有2项issues，具体定位未随最终结果提供；本轮另行检查实际关键画面，不宣称内部质量检查零问题。MP4和Operation Replay Film未生成，数学、Lean、Comparator未重跑。
