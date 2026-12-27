# 研究墙更新：三条路径、候选与待核对

日期：2026-12-27。正式档案只有一个数据源：`presentation/research/archives.json`。任何更新路径都**不会自动改写**它；新条目先成为候选或“待核对”，核对原文后再手动并入并重新构建。

## 一、内置快照（始终可用）

- 快照日期写在 `archives.json` 的 `snapshot.asOf`（当前 `2026-12-27`）与 `snapshot.staleAfterDays`（14 天）。
- 页面是离线单文件，不假装实时；超过 `staleAfterDays` 时进门页与研究墙会提示“可能已过期，请用检查更新”。
- 研究墙的“前沿动态”只来自 `archives.updates`；待核对条目单独显示，不计入正式动态数量。
- “上次来过之后的新内容”只记录在本机 `localStorage`（`rh-research-last-visit-v1`），可用“全部标为已看”清除。

## 二、更新程序（仓库命令）

脚本：`scripts/update-research.mjs`。只生成候选（`added` / `modified` / `stale`），不修改 `archives.json`。

```bash
# 默认输出到 .local/research-updates/latest.json
node scripts/update-research.mjs --out .local/research-updates/latest.json \
  --state .local/research-updates/state.json --timeout 20000

# 只检查部分来源
node scripts/update-research.mjs --only arxiv,clay --out /tmp/updates.json
```

参数：

| 参数 | 说明 |
|---|---|
| `--out FILE` | 候选 JSON 输出路径（同时与上一次输出合并去重，重复运行不会重复列出同一候选）。 |
| `--archives FILE` | 对照的正式档案，默认 `presentation/research/archives.json`。 |
| `--only a,b` | 只检查指定来源 id（`openai-math`、`openai-history`、`lean-community`、`lean-short`、`mit-main`、`mit-short`、`clay`、`arxiv`）。 |
| `--timeout MS` | 单个来源超时（默认 20000）。 |
| `--state FILE` | 保存 Clay 页面可见文本哈希，用于判断“内容有变化”；首次运行没有哈希时不会误报。 |

来源与判断规则：

- **OpenAI/math `lean/docs` 提交**（GitHub API）：最新提交日期晚于快照日期且提交 SHA 不在已知来源版本里 → `added`（`new-proof`，作者声明）。
- **`openai-history`（history.md）**：出现晚于快照日期的条目 → `added`；不再包含 Family 384 标题 → `stale`（可能修订或撤回）。
- **Lean 社区 / lsernau/grh-lean 提交**：晚于快照日期的新提交 → `modified`（`revision`，形式化证明）；已知 `72fead10` 不重复报。
- **MIT 两个核对页**：页面“Page last updated”晚于记录日期（主页面 2026-11-27、较短证明页 2026-12-24）→ `modified`（`external-check`）；页面不再含 Riemann/RH 字样 → `stale`。
- **Clay 页面**：可见文本哈希变化 → `modified`（`data-update`，只提示核对，不推断奖项/认可）；页面不再含 “Riemann Hypothesis” → `stale`。哈希只看去掉 script/style/标签后的可见文本，避免页面 nonce 导致误报。
- **arXiv API**：按 `submittedDate` 取最近 25 条；相关性只分 `direct`（标题含 Riemann hypothesis / quasi-Riemann / Dedekind zeta）、`related`（摘要含上述或 zeta function）、`mentioned`（其余，直接丢弃以免关键词噪音）。晚于快照日期的已知/新论文 → `added`（`new-paper`，预印本）；已知 arXiv 有更新日期 → `modified`。
- **失败处理**：单个来源失败时该来源记 `ok:false` 与 `error`，其余来源继续；依赖该来源的正式动态会生成 `stale` 候选，理由写明“本次检查失败；旧内容保留，不视为没有更新”。`archives.json` 不被触碰。
- **去重**：候选以 `key` 去重；与上次 `--out` 文件合并时保留旧候选并标 `carriedFrom`；已并入正式档案的 arXiv 条目不会再次出现。

实际运行记录（2026-12-27，见 `.local/acceptance/2026-12-27-research-room/update/`）：

- 7/8 来源成功（openai-math、lean-community、lean-short、mit-main、mit-short、clay、arxiv）。
- `openai-history` 失败：Node 的 `fetch` 直连 `raw.githubusercontent.com` 超时（`fetch failed`；本机 `curl` 走代理可访问）→ 生成 1 条 `stale:failed:openai-history:upd:oai-384`。
- `added: 0`、`modified: 0`：快照日期就是当天，尚无晚于快照的条目。
- 重复运行：仍为 1 条 stale（`carriedFrom` 标出），没有重复条目；Clay 可见文本哈希稳定，不再误报“内容有变化”。

### 定时运行（只给说明，未开启）

本次**没有**创建任何定时任务、cron 或 launchd 配置。需要时可由用户手动添加，例如：

```cron
# 每天 08:15 检查一次；候选写到 .local/research-updates/latest.json
15 8 * * * cd /path/to/riemann-hypothesis.science && /usr/bin/env node scripts/update-research.mjs --out .local/research-updates/latest.json --state .local/research-updates/state.json >> .local/research-updates/cron.log 2>&1
```

或 macOS `launchd` 的 `StartCalendarInterval` 调用同一命令。注意：定时任务只写候选文件；把候选并入 `archives.json` 仍需人工核对原文并重新构建（`node scripts/local-presentation.mjs`）。

## 三、页面内更新（研究墙）

1. **检查更新（联网，仅 GitHub API）**：在浏览器内请求 `api.github.com` 的两个仓库提交列表（OpenAI/math `lean/docs` 与 lsernau/grh-lean）。浏览器跨域限制下 arXiv API、MIT / Clay 页面不在页面内直接抓取，会明确标为“需其他入口”。GitHub 返回失败时也会显示失败原因，不写正式档案。
2. **导入更新文件 JSON**：可导入更新程序输出的文件（含 `added` / `modified` / `stale` 数组），或 `{ "updates": [...] }`，或直接数组；单个文件上限 512 KB、最多 200 条。分镜文件（含 `shots`）会被拒绝并提示去放映角导入。坏 JSON、超大文件、重复条目都会给出明确信息。
3. **粘贴 AI 返回的结构化结果**：先复制“前沿检查任务”给 AI（任务里写明快照日期、来源、证据状态要求、禁止把 Alpöge 核对页套到 Family 384 等）；把 AI 返回的 JSON 贴入“粘贴 AI 返回的结构化结果（JSON）”并点“校验并加入待核对”。来源标记为 `ai-paste`。

三条路径的结果都进入研究墙的 **待核对** 区域：

- 待核对条目保存在本机 `localStorage`（`rh-research-pending-v1`），可单条移除、导出 `research-pending.json`。
- 待核对条目不进入正式动态、不改变地图与计数。
- 核对原文后，由维护者把确认的条目写入 `archives.json`（含来源、锚点、日期、证据状态、版本），再运行 `node scripts/local-presentation.mjs` 重新构建；构建时会校验悬挂引用、重复 ID、缺失来源/日期、无效 sourceRef 与计数不一致。

## 四、页内字段约定（导入 / AI 返回）

```json
{
  "updates": [
    {
      "title": "短标题（≤160 字）",
      "oneLine": "有什么变化、为什么值得看（必填）",
      "why": "依据与边界",
      "type": "new-paper | new-proof | external-check | data-update | revision | retraction",
      "relevance": "direct | related | mentioned",
      "date": "YYYY-MM-DD",
      "evidenceStatus": ["author-declaration | preprint | formal-proof | external-check | published | project-run | project-not-run"],
      "sourceTitle": "来源名称",
      "sourceUrl": "https://…",
      "archiveId": null,
      "key": "可选去重键"
    }
  ]
}
```

缺失 `oneLine` 的条目会被拒绝；非法 `type` / `relevance` / `evidenceStatus` 会回退为默认值并在界面显示，需人工核对。
