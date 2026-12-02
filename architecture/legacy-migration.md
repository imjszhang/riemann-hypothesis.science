# 以旧 `.science` 为基线的扩展迁移

状态：**2026-12-03 已完成原生导入、Fork 扩展、导出和再导入验收。** 用户希望项目以所附旧研究包为基础继续扩展。本次保留旧研究内容与原生历史，再加入当前 OpenAI/math 扩展。此前 N20→N40 验收是独立会话链路，不能作为本迁移的通过记录。

## 固定输入与实际发现

- 原文件：`Riemann-Hypothesis-2026-—-Proof-Verification.science`。
- SHA-256：`d6001159314de303c587e10007bd0fc7ba9b7416a11808430222215c323641df`；31,486,536 字节。
- 原生格式 `open-science-session` / schema 1；requiredFeatures 为 `log-evidence`、`content-dedupe`、`ro-crate`，均在本项目固定1.4.0基准支持范围内。
- 只读容器预检通过：297项inventory、165个内容载荷，完整性/长度/哈希通过；这不是产品原生导入或数学验证。
- 会话图含1个分支、3条消息；原生记录含6个UploadVersion、4个ArtifactVersion及相关证据。无 Research Film。manifest 记录排除账号凭据、授权与provider continuation身份。
- 已提取的Notebook data参考集有127文件、18,211,651字节，重新核对提取清单全部匹配。它只是包中一部分，不能代替原生记录迁移。
- 本轮本机证据：`.local/acceptance/legacy-migration-review/container.json`、`inventory-summary.json`；此前参考检查见 `docs/reviews/classroom-reference-static.md`。

“老版本”是研究内容版本，不代表应改写其schema。上述包格式与功能标记没有显示需要自建格式转换器；实际兼容性仍须由1.4.0原生导入和续做确定。

## 迁移主线

```text
旧包原件（保持哈希）
  → Open-Science 1.4.0 原生导入：只读基线
  → 原生 Fork：扩展工作会话
       ├─ 继承旧研究、来源、图集、教室和历史记录
       └─ 新增当前 OpenAI/math 7/8 扩展及真实新运行
  → 从该 Fork 原生导出新包
  → 导入新目标：核对旧内容与新增结果均可访问
```

选择原生 Fork 是为了让产品保留并映射来源关系。只将127个文件复制到当前N40会话，能复用文件，却不能获得“从旧会话继续研究”的原生历史。不得手工合并两个包的 session/records/ID；1.4.0单Session导出不等于多包会话合并能力。

旧只读基线和当前N20/N40会话均保留。新增工作建立在旧包Fork上，不覆盖已有项目成果，也不改旧包字节。

## 内容移植矩阵

| 旧内容 | 本轮清点 | 迁移处理 |
|---|---|---|
| 会话、分支、Notebook与产物来源 | 原生记录；提取研究Notebook含10个单元格 | 经产品原生导入/Fork继承；历史输出标明发送方记录，不伪装接收端运行 |
| 研究正文与时间线 | 计划、报告、审计说明等 | 原件保留，新增迁移说明区分旧研究与新扩展，不直接替换正文结论 |
| 旧来源和Lean材料 | sources 23文件，含代码片段、工具链、日志、文献快照 | 保存日期、哈希和原归因；不把片段/日志集合当作完整可重放Lean工程 |
| 旧数值实验 | calculations 4脚本、results 13文件 | 保留100零点、Hardy括区、zeta网格、素数、Euler乘积、函数方程等原输出；适配后另目录重跑 |
| 原图集 | 21 PNG、21 SVG、index共43文件 | 全量保留；若接入新展示，增加明确来源/数据映射，不拿N20/N40替换旧结果 |
| 原教室与制作文件 | scene 26文件及入口，含BLEND/GLB/纹理/代码/阅读器 | 原版完整保留，新教室作为新增成果；当前净化GLB只用于新扩展，不能替代原教室 |
| 历史验证材料 | verification 11文件；旧audit区分local-log、external-kernel(recorded)、finite-numerical | 保留等级与历史判断；不升级为本项目已经重放证明或迁移通过 |
| 多个旧HTML版本 | 4个上传页面版本，另有Notebook data入口 | 保留全部历史，按身份选择默认入口，不凭同名覆盖 |

特别注意页面身份：上传的 `Proof Classroom v3.html`（5,520,940字节，SHA `0adf170788d6ff032e2a7a99323165d64be86df7539b0fc8acf1633763ca481b`）与提取到Notebook data的 `Proof Classroom.html` 内容一致；上传记录中另一个名为 `Proof Classroom.html` 的文件为5,559,211字节，哈希不同。匹配时使用版本与哈希，不只使用文件名。

## 当前项目怎样接入

保留原Notebook data根目录结构，避免破坏旧脚本和相对资源路径。新材料建议放到独立命名空间，例如下列**项目目录约定**，不作为原生包schema：

```text
Notebook data/
  [原有 calculations/ results/ figures/ scene/ sources/ verification/ 等保持]
  extensions/openai-7-8/
    experiment/          # 当前实验代码与来源导读
    source-inputs/       # 当前固定来源，与旧sources分开
    implementation/      # 当前展示源码及可携带源码清单
    reference/classroom/ # 当前构建器所需参考输入
    vendor/              # 实际需要携带的依赖与许可
    runs/<新运行>/        # 在该Fork真实执行的新输出
    presentations/<新构建>/
    migration-notes.md   # 原件、新增、适配与证据关系
```

当前N20/N40已验收结果可以作为带原包/会话/运行身份的参考材料加入，但不能把旧run.json中的sessionId改成新Fork，或把另一会话的producerRunId直接套成新本地执行。推荐带入固定代码和输入，在旧包Fork中执行新的有限精度实验并重新生成页面，让新成果拥有真实的本地Notebook来源。

原版入口 `Proof Classroom v3.html` 与新扩展入口使用不同显示名称；在会话说明中列出两者及研究范围。首先使用产品Files/Artifact入口，不假定HTML相对链接可以跨产品受管理产物导航。统一首页如有需要另做、另验收，不让它成为保留原版的前提。

## 需要适配和单独验证的地方

1. **MIME与旧产物呈现。** 6个旧UploadVersion已有contentType；4个ArtifactVersion的contentType为空，其中包括 `proof_reading.html`。需要实际打开检查，不能因字段缺失直接判定所有预览失败。必要时在Fork中发布显式MIME的新版本，保持原件/历史版本，核对产品映射的真实producer关系；不直接修改包内记录。
2. **脚本覆盖风险。** 旧计算、抓取与构建脚本使用固定的results/figures/sources及HTML输出路径。先读代码，再复制到独立工作副本或适配输出目录，禁止在基线原件上直接重跑。`audit_formal.py` 的默认根路径需要按实际放置位置核对，不能沿用失效的原机器绝对路径。
3. **环境不是自动恢复。** 旧summary自报的Python/mpmath等版本与本次N20/N40的实际环境不同。保留旧环境说明，记录接收端实际版本；数值重跑制定精度/误差比较规则，不要求不同环境图像或浮点结果逐字节一致。
4. **证据范围。** 旧audit中的外部kernel记录、本地日志检查及有限数值检查保留各自语义；新科学审阅覆盖所呈现主张的来源与局限，未运行Lean就保持not-run。本轮未重新查证旧包中的当前数学状态，只将其作为历史来源声明。
5. **来源与许可。** Alpöge/Lean旧研究线与OpenAI/math 7/8新增线分别呈现。原件本地完整保留不等于已获公开分发许可；公开包包含旧页面/资产时仍须逐项确认。

## 分步执行与验收

| 步骤 | 执行操作 | 完成证据 | 最终状态 |
|---|---|---|---|
| 1 原生基线导入 | 将固定旧包导入独立目标，打开v3教室、图集、阅读器、Notebook、来源文件 | 输入哈希、导入目标、实际UI与文件核对；记录独立阅读器MIME失败 | pass，阅读器随后修正 |
| 2 原生Fork与隔离 | 保留只读基线，创建可写Fork；继承文件身份清单，建立扩展目录 | 原/新session关系、127原文件前后哈希、实际可写性 | pass |
| 3 扩展接入与实算 | 带入固定代码/来源，在Fork真实运行新的N20/N40，生成独立页面并发布 | 新run/build/artifact身份；原生重启后自包含构建修正来源警告 | pass |
| 4 原生往返 | 从扩展Fork导出新包，导入新目标，打开旧新入口并核对文件/来源 | 最终包SHA、原生回执、独立完整性核对、真实UI和限定科学审阅 | pass |

本方案的兼容性同时包含：容器可导入、原生历史可追溯、旧内容可访问、新扩展可运行、再导出后两类内容均保留。单项预检不覆盖这些目标。

若使用现有九项benchmark，先冻结迁移实现的源码提交，以旧包SHA为输入另建记录；不能覆盖现有N20输入报告。`export`项需要旧包原生导出依据，当前档案检查只证明其原生结构和内部声明；若不能取得实际导出证据，不能把我们未执行的旧导出标pass。可先记录旧包导入/迁移验收，再从新Fork实际导出建立新的完整生命周期测试，并在报告中明确两轮输入与关系。新增迁移清点不是新的 `.science` 标准，也不代替原生验收。

## 执行记录入口

真实操作证据保存在 `.local/acceptance/legacy-migration/`，最终 `report.json` 单独记录各步身份、结果与限制，不改旧N20链路的报告。开始导入项目为 `Riemann Legacy — Extension 2026-12-02`。迁移输入与构建源码固定到提交 `fb96da440a76b8641d9120f61ed389d0e7e95323`；本页后续收尾更新不回填构建记录。

最终本地原生包为 `.local/packages/riemann-legacy-extended-v2.science`（38,495,189字节），SHA-256 `8d10aff1a99545ddbc2610b422fc6596610e6a342c66ace1c00123361161bd16`。最终只读验收项目为 `Riemann Legacy — Extended v2 validated 2026-12-03`。详细身份见 `STATUS.md` 和本机报告；无公开 Release。

## 实际修正与保留的边界

- **预览类型**：原独立阅读器的 Artifact v1 缺 MIME，实际预览失败。原生 Notebook 将内容逐字节复制到新目录，再以显式 `text/html` 发布新版本；最新版为 v3，原件和 v1/v2 保留。原教室 v3 上传入口始终保留。
- **执行来源**：首次构建缺少父目录，之后的成功单元格复用了失败单元格中的函数，产品因此提示辅助代码不完整。原生 `notebook_restart {}` 保留历史和文件，新的自包含 run21 在新内核中重建页面及复制文件，发布真实新版本。两次生成的 HTML 字节一致；最终导入后 N20/N40 v2、阅读器 v3、说明 v2 的来源警告均消除。失败历史和首份迁移包保留。这是对实际执行方式的修正，不据此认定产品缺陷。
- **检查范围**：最新来源代码与日志实际可查看，但没有请求产品生成或运行独立重建脚本。原生文件读取/写入证据仍标为 partial；独立哈希检查不能替代完整读写追踪。旧证明材料继续标为历史来源，本轮没有 Lean 复核，也未重跑旧数值脚本。
- **发布范围**：旧资料、新计算、源代码、原生版本及22条Notebook历史均在原生往返后保留；没有影片。报告与发行材料留在包外。该本地迁移完成不等于已获第三方资产公开分发许可。

## 后续单一入口修正

上述迁移包是保留的历史交付。后续入口修正当轮交付为 `riemann-single-presentation.science`，只指定一个当前入口 `presentation.html`（已验收N40状态），原教室与N20/N40旧页面保留为历史证据。包内 `PRESENTATION.md` 说明入口；后续更新沿用同一逻辑展示产物的版本。实际原生导出、再导入、入口呈现与前包文件保留检查见 `.local/acceptance/single-presentation/report.json`。这项修正不修改此前迁移验收身份。

进一步的完整内容整合已完成，当前交付为 `riemann-unified-presentation-validated.science`。原教室与N20/N40在同一当前页面中可切换查看，见[统一展示设计](unified-presentation.md)与 `STATUS.md`；不将本迁移记录改写成新包验收。
