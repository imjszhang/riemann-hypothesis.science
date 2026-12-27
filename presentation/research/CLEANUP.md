# 05 教室 · 活的研究室：清理清单与旧链接去向

日期：2026-12-27。基线提交：`004a153`。本清单只针对**展示层与旧展示内容**；`data/` 中的冻结资料、历史运行、验收证据和 `STATUS.md` 的历史记录均未删除或改写。

## 一、删除 / 合并 / 保留 / 改写

| 旧内容 | 处理 | 位置 | 原因（一句话） |
|---|---|---|---|
| 六块历史黑板（`LEGACY_STORY_BOARDS`、`OPENAI_78_BOARD_ZH`、`buildClassroomStoryDeck`） | 删除 | `presentation/unified/app.js` | 旧黑板把 2026 年进展写成“7/8 + Alpöge”两项；改由研究墙的研究地图时间线（`map.timeline`，10 个事件）与档案承载，避免与 Family 384 冲突。 |
| 旧任务台 `RESEARCH_QUESTS`、`renderBenchHubBody`、`openBenchHub` / `openShelfHub` 旧实现 | 删除，保留同名 shim | `presentation/unified/app.js` | 旧任务台是闯关式任务列表；改为工具台五件可计算工具与书架五类资料。shim 让旧入口落到新位置而不空白。 |
| 只会 `print` 的假命令 | 删除 | `presentation/unified/app.js`、`page.html` | 假命令不可运行；改为真实可运行的 `research/starters/*.py` 命令（可复制、可实跑）。 |
| 真假翻牌（`myth-cards`）与 `openTruthHub` 旧实现 | 删除，动作转到工具台；`openTruthHub` 改为书架 shim | `presentation/unified/app.js`、`scene.js` | 翻牌把“猜想 vs 事实”做成卡片问答，信息密度低；猜想边界移入档案的“论证结构 / 主张边界”与书架的“主张边界（9）”。 |
| 重复的实验展台、旧书单 | 合并 | `presentation/research/archives.json`、`presentation/library-map.md` | 同一内容只在档案里维护一次；书架推荐（先读这三份）+ 五类筛选 + 目录资料 22 项，不再重复列。 |
| 弹出式侧卡、340px 窄卡片、“下一站：台阶”主按钮 | 改写 | `presentation/unified/research-room.js`、`research-room.css`、`world-notes.js` | 研究室是普通网页工作区：宽屏铺满（`#researchRoom` 固定于顶栏之下、全宽），分屏占满下操作台；五个位置随时可进，不是闯关。 |
| 过期“天文台”文案与不一致的资料计数 | 改写 | `presentation/unified/app.js`、`place-state.js` | 独立天文台已在基线移除；研究室计数由档案与目录数据实时计算（研究档案 7 · 目录资料 22 · 工具 5 · 代码 6 · 分镜 3）。 |
| 旧 `#roomZones` 导航与旧教室 HUD（`#eastWallCue`、`#hudDock`、`#tourBar` 等） | 在研究室激活时隐藏 | `research-room.css`（`body.room-active`） | 研究室有自己的页头与五个位置入口，旧 HUD 不应叠在场景/工作区上。 |
| `world-notes.js` 旧 `BENCH` / `SHELF` 桌面内容 | 删除，链接改指研究室 | `presentation/unified/world-notes.js` | 旧桌面文字与新研究室重复；分屏下操作台直接挂载研究室（`.world-note.is-room`）。 |
| 旧测试断言（六块黑板、`RESEARCH_QUESTS`、翻牌、`roomZones`、truth-hub、28 项资料、旧 `ZONES`） | 改写 | `tests/interiors.test.mjs`、`tests/navigation.test.mjs`、`tests/story-presentation.test.mjs`、`tests/world-places.test.mjs` | 断言已删除内容会让测试空转或误导；改为断言新研究室、旧链接重定向与旧内容确实移除（各文件内注释说明）。 |
| 新测试 | 新增 | `tests/research-room.test.mjs`、`tests/update-research.test.mjs` | 覆盖档案校验、搜索/比较/BibTeX、工具数学与 mpmath 对照、分镜校验、资料夹、更新程序（含 mock 的增/改/失效/去重/失败）、构建集成与旧链接。 |
| 前四站场景、故事与穿窗效果 | 保留（仅按新结构接入入口） | `scene.js`、`world-places.js`、`world-story.js`、`room-window.js`、`story.js` | 用户要求前四站场景、故事和穿窗效果保留；2026 年进展的冲突只列出（见第三节），未改故事。 |
| `data/` 冻结资料、历史运行、旧验收证据、`STATUS.md` 历史 | 保留 | `data/`、`.local/acceptance/`（旧目录）、`STATUS.md` | 只清理展示内容；证据与历史不可回写。 |
| 旧视频 `assets/cinematic-classroom/*`、`data/media/*` | 保留（只记录冲突） | `assets/cinematic-classroom/`、`data/media/` | 历史素材，不删除；其中 2026 年说法与 Family 384 / MIT 核对冲突，见第三节。 |
| 旧视频脚本中的“MIT 验证 ✓” | 展示层不沿用 | `presentation/research/archives.json`（`claim:mit-384-unsupported`） | 2026-12-27 查到的 MIT 页面核对的是 Alpöge 的证明，没有直接证据显示 MIT 核对 OpenAI 扩展 RH。 |

## 二、旧链接去向

| 旧链接 / 入口 | 新去向 | 实现 |
|---|---|---|
| `?place=room&zone=board`、`zone=黑板` | 研究墙 `wall` | `PlaceState.ZONE_ALIASES` + `zoneFromSearch` |
| `?place=room&zone=实验台` | 工具台 `bench` | 同上 |
| `?place=room&zone=放映幕` | 放映角 `screen` | 同上 |
| `?place=room&zone=书桌` | 书桌 `desk` | 同上 |
| `?place=room&zone=shelf` / `bench` / `screen` / `desk` / `wall` | 对应五个位置 | `zoneFromSearch` |
| `?board=board:2026` | `archive:oai-family-384` 档案 | `LEGACY_BOARD_TARGETS` → `openStoryBoard` |
| `?board=story:seven-eighths` | `archive:oai-family-003` 档案 | 同上 |
| `?board=story:strip` | 工具台 · 素数与零点工作台 | 同上 |
| `?board=story:precision` | 工具台 · 零点计算器 | 同上 |
| `?board=story:legacy` | 工具台 · 间距统计 | 同上 |
| `?board=board:1859` / `1896` / `1932` | 研究墙（时间线） | 同上 |
| `?board=board:machine`、`story:zero-table` | 工具台 · 数据表 | 同上 |
| `?board=board:you`、`story:limits`、`story:continue` | 书架 | 同上 |
| `#roomZones` 旧导航 | 不再渲染；五个位置由研究室页头与进门页提供 | `page.html` 删除旧节点，`research-room.css` 兼容隐藏 |
| `openTruthHub` / `openStoryBoard` / `openBenchHub` / `openShelfHub` | 兼容 shim → 研究室对应位置 | `app.js` |

## 三、2026 年进展冲突清单（只列出与建议，未改故事与旧视频）

| 位置 | 现有说法 | 冲突 / 风险 | 建议（待用户决定） |
|---|---|---|---|
| `presentation/unified/story.js:2491` | 黑板入口 `['V','board:2026','2026 · 两项独立的成果','OpenAI 的 7/8 与 Alpöge / Lean']` | 2026-12-12 又有 OpenAI Family 384（声称所有数域 Dedekind ζ 的 ERH，含经典 RH），现在是三件独立进展；且该入口已重定向到 Family 384 档案，标题却写“两项”。 | 改为“2026 · 三项独立进展”，副题列 7/8、Alpöge/Lean、Family 384（并注明 Family 384 未获外部核对）。 |
| `presentation/unified/story.js:446-449` | 翻牌/导览 `openai` 条目只讲“OpenAI >7/8 论文（2026 年）”，未提 Family 384 | 与 12 月进展不一致；读者会以为 OpenAI 2026 年只有 7/8。 | 拆成两条（Family 003 7/8 与 Family 384 ERH），分别写范围与证据状态（作者声明/预印本/Lean，未重跑）。 |
| `presentation/unified/story.js:453-456` | `lean` 条目说 Alpöge“尝试用 Lean 推进完整证明” | 2026-11-21 Lean FRO/Mathlib 已声明核验，MIT 页已记录核对；“尝试”低估且与故事第七幕不一致。 | 改为已公布并由 Lean FRO/Mathlib 声明核验、MIT 页面记录外部核对；本项目未重跑。 |
| `presentation/unified/world-story.js:31,42,52` | 第七幕旁白/深读/帷幕说“这是两项独立的成果”“两项成果互相独立”；只讲 9 月 7/8 与 11-20 Alpöge | 漏掉 12-12 Family 384；同时 Alpöge 较短证明 11-25 公布，旁白只说 11-20 完整证明。 | 在第七幕或尾声补一句 Family 384（明确是作者声明、本项目未重跑），并把“两项”改为“三项”或“不止两项”；是否改故事由用户决定。 |
| `presentation/unified/scene.js:1088-1111` | 2026 场景是“两列独立成果”：OpenAI · 2026-09 >7/8 与 Alpöge / Lean | 缺 Family 384 一列/标注；场景文字“Two independent 2026 columns”。 | 可在 2026 场景加第三列或在旁注指向研究墙；涉及 3D 场景改动，需用户确认。 |
| `presentation/unified/world-notes.js:6` | 帷幕说明只写 7/8 声明（`CLAIM`） | 本身仍正确（不含 7/8 线、未复核）；链接文字已指向“7/8 与 Family 384 在教室研究墙”。 | 可保留 7/8 说明，或补一句“12 月 Family 384 见研究墙”。 |
| `assets/cinematic-classroom/codevideo_stage.js:1542` | 旧视频片头卡：“2026.12.12 · 数学界重磅突破 · OpenAI 扩展黎曼猜想证明 · 约 20 万行 Lean 4 · MIT 验证 ✓” | ① “MIT 验证 ✓”无直接证据（MIT 页面核对的是 Alpöge）；② “约 20 万行 Lean 4”本次来源未核实；③ “数学界重磅突破”把作者声明写成已获公认。 | 若重出旧视频：删除“MIT 验证 ✓”、核对行数或删去、改为“作者声明 + 预印本 + 形式化材料（本项目未重跑）”。 |
| `data/media/riemann-research-film.html` | 零点精度影片，图中含 7/8 线标注 | 未见与 Family 384 冲突的表述（影片主题是 N20/N40 精度）。 | 无需改动；如复用请保留“有限实验不证明 RH/7/8”的免责声明。 |

## 四、测试替换说明

- `tests/interiors.test.mjs`：旧“六块黑板 / 天文台 / 旧 ZONES”断言改为“旧链接 `zone=board` 映射到 wall、`inside=observatory` 不再存在、五个位置与五个别名”等。
- `tests/navigation.test.mjs`：旧 `?board=` 展示旧黑板改为断言 `LEGACY_BOARD_TARGETS` 重定向与旧内容移除。
- `tests/story-presentation.test.mjs`：旧 myth-cards / truth-hub / 任务台断言改为断言旧实现已移除、新研究室挂载点存在。
- `tests/world-places.test.mjs`：旧资料数量（28 项）改为目录实际数量，并断言研究室入口与深链接。
- 新增 `tests/research-room.test.mjs`（档案校验、搜索/比较/关系/BibTeX、工具数学与 mpmath/冻结数据对照、分镜校验、资料夹、更新程序、构建集成）与 `tests/update-research.test.mjs`（arXiv 解析与 mock 更新流程）。
