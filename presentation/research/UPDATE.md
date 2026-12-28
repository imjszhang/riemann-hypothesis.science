# 如何更新研究档案

[English](UPDATE.en.md) · **简体中文**

[archives.json](archives.json) 是教室、书架和 Agent 共用的正式研究档案。内置快照的资料核对截至 2026-12-27，含 6 份档案、18 项来源、9 条主张、7 条研究动态和 3 部短片。档案修订日 `updatedAt` 与来源核对日 `snapshot.asOf` 分别记录。

桌角 iPad 的「总览」显示快照日期、研究路线、并排比较、时间线和关系图。「动态」显示 Agent 推送的研究卡片。两者都可独立于更新程序使用。卡片、个人短片和候选资料不会自动并入正式档案。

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
