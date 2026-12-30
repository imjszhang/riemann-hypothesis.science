# 如何更新研究档案

[English](UPDATE.en.md) · **简体中文**

[archives.json](archives.json) 是教室、书架和 Agent 共用的正式研究档案。内置快照的资料核对截至 2026-12-27，含 6 份档案、18 项来源、9 条主张、7 条研究动态和 3 部短片。档案修订日 `updatedAt` 与来源核对日 `snapshot.asOf` 分别记录。

桌角 iPad 的「总览」显示快照日期、研究路线、并排比较、时间线和关系图。「动态」显示 Agent 推送的研究卡片。两者都可独立于更新程序使用。卡片、个人短片和候选资料不会自动并入正式档案。

## 在教学楼跟进一条线索

在本机预览中打开二楼「前沿观测厅」。进入楼层和打开今日简报只读取本机资料。需要新数据时，勾选公开来源并主动检查。以下命令与观测厅共用本机服务，网页可以暂时关闭。

```sh
node scripts/classroom-cli.mjs frontier latest --lang zh-CN
node scripts/classroom-cli.mjs frontier check --only lean-community,arxiv --lang zh-CN
node scripts/classroom-cli.mjs frontier digest --only lean-community,arxiv --lang zh-CN
node scripts/classroom-cli.mjs papers 2612.41354 2612.44114 --lang zh-CN
```

- `latest` 读取最近报告、逐来源状态和最多 12 批历史。`check` 只查询[登记来源](watch-sources.json)，省略 `--only` 时查全部八项。对每项分别记录最近尝试与最近成功。`first` 是首个基线，`changed` 只说明观测指纹变了。部分检查会保留其余来源较早的观测，请逐项看日期。若收到 `frontier-not-saved`，本次结果未写入历史。
- `digest` 只汇总留存批次。`--since` 和 `--until` 选填，原样复制历史中对应的 `generatedAt`，区间为左开右闭。失败、缺测、未查和没有保留基线应分别说明。过期的书签或课题进度不能反推早期变化。
- 在观测柜点选一格，或用左右翻页键选定时间。高亮列跨来源保持。切换回「跟随本来源的最新检查」即可解除。固定简报还会记录最早保留批次，防止原基准被移出后悄悄改变比较。分享该链接会透露选定的批次时间，不含观测结果。导入文件的批次时间不会写进定位链接。
- 「论文」可从档案、近期检索、导入文件或手动填写编号开始。每个浏览器最多追踪 12 篇，主动查询后每篇保留最近 12 次核对。按编号查询会将显示的无版本编号发给 arXiv。它能补查已离开近期 25 条检索结果的论文。摘要中的条件提示只供定位，原文里是否假设 RH、GRH 等须逐项确认。
- 「论文对读台」接受带版本的编号。只有明确展示的编号进入位置链接与页面状态，输入框和私人列表不会随位置共享。最新题录会单列，不能把另一版的题名套给桌上的指定版本。一次未返回某个编号也不足以判定撤稿。
- 观测缓存默认位于 `.local/frontier/recent.json`。按编号查询不写入此缓存，节流文件只记时间。多个预览端口共用这份目录时，重叠检查会收到忙碌提示。arXiv 检索和按编号查询共用至少四秒的请求间隔。

下方独立更新程序使用另一份输出与状态。可以把候选 JSON 手动导入待核线索。导入记录与本机观测分开对照。阅读、标注、记入手记、提交委托和收到回卡都不会改写 `archives.json`。

## 收集候选

在仓库根目录手动运行 [更新程序](../../scripts/update-research.mjs)。程序会联网查询所选来源。日常浏览、离线检索和构建均无需这一步。

```bash
# 全部来源，按 UTC 日期保存候选
node scripts/update-research.mjs --lang zh-CN

# 仅查询两个来源，写入指定的候选文件和状态文件
node scripts/update-research.mjs --lang zh-CN --only arxiv,clay \
  --out .local/research-updates/selected.json \
  --state .local/research-updates/state.json --timeout 20000
```

- 省略 `--out` 时，程序写入 `.local/research-updates/candidates-YYYY-MM-DD.en.json`，指定 `--lang zh-CN` 后文件名以 `.zh-CN.json` 结尾。两种语言共用同目录下的 `state.json` 记录 Clay 页面可见文本哈希。语言选项控制本地生成的说明，原始标题与提交消息按来源保留。自定义 `--out` 时，如需跨次比较 Clay 页面，请同时指定 `--state`。
- `--archives` 可指定对照档案，默认使用本目录的 `archives.json`。`--out` 和 `--state` 应各用独立文件，避免覆盖正式档案。
- `--timeout` 控制单个来源的超时，默认 20000 毫秒。`--only` 接收用逗号分隔的来源 ID。
- 重复使用同一输出路径会按候选的 `key` 合并去重。保留的旧候选带 `carriedFrom`，即使本轮只检查部分来源，旧候选也可能仍在文件里。

| 来源 ID | 程序筛选的变化 |
| --- | --- |
| `openai-math`、`openai-history` | OpenAI/math 的 `lean/docs` 最新提交与历史条目，以及 Family 384 标题是否仍可找到 |
| `lean-community`、`lean-short` | Lean 社区仓库和较短证明仓库的新提交 |
| `mit-main`、`mit-short` | Alpöge 两份核对页面标注的更新日期与页面识别信息 |
| `clay` | Clay 问题页可见文本变化。首次读取建立基线，之后出现变化需查原文 |
| `arxiv` | 最近 25 条匹配查询的数论论文，按标题、摘要和已知版本筛选新文献与修订 |

## 判断候选

先查 `sources` 中每个来源的 `ok`、`error` 与检查时间，再看 `added`、`modified` 和 `stale`。请求失败、网页结构变化或标题消失，都可能使旧内容需重新核对。不能仅凭这些信号判定研究撤回，也不能从空列表推断所有来源均无更新。

2026-12-27 的一次历史检查保存在本机 `.local/acceptance/2026-12-27-research-room/update/`。当时 8 项来源中 7 项成功，`openai-history` 请求超时，记录了 1 条待复查项，新增与修订均为 0。这个结果只适用于当次检查。

## 合入与验证

1. 对照原文、版本和具体位置，区分作者声明、预印本、形式化范围、外部核对和本机执行。Family 003、Family 384 与 Alpöge 的来源分别核对。MIT 的 Alpöge 核对页不能用作 Family 384 的验证记录。
2. 在 `archives.json` 更新对应的来源、锚点、档案、主张或分镜。维护地图节点与引用关系，核对 `counts`，对修订档案更新 `version` 和 `updatedAt`。只在实际核实后推进核对日期。页面使用的数据文件应来自 `presentation/assets/`。
3. 按[双语维护说明](../README.md)复核英文对照、中文校订、导读和原始双语旁白，更新对应的[教室分镜旁白](../i18n/narration.json)和来源哈希。核对引用和科学边界后，再在仓库根目录运行以下命令，检查引用、日期、锚点、计数、独立资产和更新逻辑，再构建页面。

```bash
npm run i18n:check
node --test tests/research-room.test.mjs tests/update-research.test.mjs
npm run presentation:build:local
npm run classroom -- read archive:oai-family-384 --lang zh-CN
npm run classroom -- read archive:oai-family-384 --lang en
```

重新打开构建出的页面或刷新本地预览，核对改动涉及的书页、来源和短片。持续运行的 MCP 进程会缓存档案，修改后重启该进程再检查。测试只验证档案结构、程序和数值示例，科学结论仍须单独核查。
