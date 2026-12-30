# 黎曼猜想.science 教室 MCP 服务

[English](README.en.md) · **简体中文**

教室可以独立浏览。需要 Agent 协助时，可用本地 MCP 服务或配套 CLI 联动同一个教室。服务通过标准输入输出接收 MCP 请求，通过本机 HTTP 和 SSE 与页面通信。

## 选择使用方式

| 使用方式 | 支持的操作 |
| --- | --- |
| 直接打开构建出的 `presentation.html` | 浏览五站、黑板、23 册藏书和 3 部内置短片，iPad 显示独立看板 |
| 在源码仓库运行离线命令 | 检索研究档案、读取证据来源和分镜、调用本机 Python 脚本，无需打开网页 |
| 通过 `npm run preview` 打开教室 | Agent 可联动镜头、翻书、播放短片、管理个人片库和推送研究卡片 |

在仓库根目录执行以下命令即可检查资料。MCP 服务和 CLI 使用 Node.js 内置模块。数值脚本另需 Python 环境。

```bash
npm run classroom -- --help --lang zh-CN
npm run classroom -- books --lang zh-CN
npm run classroom -- search "Alpoge 证明" --lang zh-CN
npm run classroom -- read archive:oai-family-384 --lang zh-CN
npm run classroom -- read claim:finite-not-proof --lang zh-CN
npm run classroom -- read sb:family-003 --lang zh-CN
```

书架、研究地图和 Agent 查询使用 [当前档案](../presentation/research/archives.json) 和 [资料目录](../presentation/catalog.json)。内置快照含 6 份研究档案、18 项来源、9 条主张和 3 部短片。资料核对日期见 `snapshot.asOf`。iPad 上推送的卡片与正式档案分开保存，资料维护见 [更新说明](../presentation/research/UPDATE.md)。

## 连接 Agent

在支持 stdio MCP 的客户端添加下列配置，将 `/path/to` 换成实际仓库所在目录。

```json
{
  "mcpServers": {
    "riemann-hypothesis-classroom": {
      "command": "node",
      "args": ["/path/to/riemann-hypothesis.science/mcp/server.mjs"]
    }
  }
}
```

先用 `npm run preview` 启动预览（指定中文链接可用 `npm run preview -- --lang zh-CN`），再打开终端打印的地址。默认地址为 `http://127.0.0.1:4173/presentation.html`。如果端口被占用，将实际服务地址（例如 `http://127.0.0.1:4321`）设置为 `RIEMANN_BRIDGE_URL`，或给 CLI 加上 `--bridge-url`。

- 先调用 `classroom_get_state` 或 CLI 的 `state`。确认 `connectedClients` 大于 0 且 `fresh` 为真，再用 `lastState` 描述当前画面。无连接时打开返回的 `previewUrl`。没有新鲜回执时可查 `staleReason` 和 `lastStateAt`，缓存未变不足以判断画面停滞。
- 影院已打开时，`cinema --pause` 暂停当前进度，`cinema --play` 继续播放。指定目标镜头可用 `cinema --film sb:family-384 --shot 3 --pause`。操作后回读影片编号、镜头和播放状态。
- 若本机已有 `.local/build/presentation.html` 且没有服务，MCP 可自动启动本地预览。设置 `RIEMANN_MCP_NO_AUTO_SERVE=1` 可禁用此行为。CLI 不会自动启动服务。
- 仓库内的 [riemann-classroom 技能](../.agents/skills/riemann-classroom/SKILL.md) 说明了导览、计算与标注证据的协作流程。命令行也可用已安装的 `riemann-classroom` 和 `riemann-classroom-mcp` 入口。

## 让 Agent 切换语言

用户说「切到中文」时调用 `classroom_set_language`，参数为 `{"lang":"zh-CN"}`。切回英文传 `{"lang":"en"}`。也可用以下命令。

```bash
npm run classroom -- language zh-CN
npm run classroom -- language en
npm run classroom -- language
```

开场、书页、短片和 iPad 会就地换语言。保留当前幕、暂停状态、目标页与镜头进度。首次访问默认英文。显式 `?lang=zh-CN` 可指定链接语言。浏览器允许本地存储时会保存 Agent 和读者的选择。

检查切换回执 `ok` 和 `result.language`。用 `classroom_get_state` 或不带参数的 `language` 回读 `connectedClients`、`lastState.language` 和 `lastState.supportedLanguages`。若需确认阅读位置，同时看 `lastState.book.page` 和 `chapterId`。镜头可查 `lastState.cinema.shot`、`elapsed`、`playing` 与实际旁白语言 `narrationLanguage`。一个服务会把指令发给所有已连接页面。多页时一次回执只能确认其中一页。收到 `no-connected-classroom` 时，返回的 `previewUrl` 带有请求的语言。打开后再确认连接与语言。若页面仍在运行旧版本，重新构建并刷新该页。

只换短片的字幕和旁白时，使用 `classroom_cinema` 的 `lang` 参数或 `npm run classroom -- cinema --lang en`。个人短片可用 `language` 声明 `narration` 的语言（`en` 或 `zh`，旧片默认 `zh`），再按需提供 `narrationEn` 或 `narrationZh`。缺少译文时保留原文并使用原语种朗读。

### 离线查询与语言

- `books`、`search`、`read` 和 `run` 默认英文。命令行使用 `--lang zh-CN` 选择中文。MCP 的 `research_search`、`research_read` 和 `research_run_script` 依次采用 `arguments.lang`、本次请求的 `params._meta.locale`、英文。带读时传入 `lastState.language`，与页面保持一致。离线查询和 `_meta.locale` 都不会切换页面。
- 在 `tools/list` 和 `resources/list` 请求的 `params` 中加 `{"_meta":{"locale":"zh-CN"}}`，获取中文说明。读取资源时也可指定 `riemann://shelf/catalog?lang=zh-CN` 或 `riemann://archives/summary?lang=zh-CN`，地址参数优先。
- 检索可混用中英文。`Alpoge` 可以匹配 `Alpöge`，`7／8` 可以匹配 `7/8`。查到 ID 后用 `read` 核对具体出处。工具名、数据键、证据状态码和文献原始标识保持不变。

## 联动教室

```bash
npm run classroom -- state
npm run classroom -- go room
npm run classroom -- board 4
npm run classroom -- book archive:alpoge-rh --page 3
npm run classroom -- cinema --film sb:family-384 --shot 3 --pause
npm run classroom -- ipad --open --view feed
npm run classroom -- board-cards list
```

| MCP 工具 | 功能 |
| --- | --- |
| `classroom_get_state` | 查看站点、镜头、书页、短片与看板状态 |
| `classroom_signal` | 向一个 `viewer` 发送可见回声，检查命令是否到达该页 |
| `classroom_suggest` | 在指定页的楼层导览留一张指路笺。提供 `viewer`、`target`、`caption` 和可选的 `focus` |
| `classroom_building` | 用 `target` 和可选 `focus` 直达楼层、论文版本、仪器读数或来源 |
| `classroom_guide` | `op=list` 离线列出六条导读，`op=open` 指定 `id` 和 `step` 进入其中一站 |
| `classroom_set_language` | 切换整站为 `en` 或 `zh-CN`，也接受 `zh` |
| `classroom_go` | 前往 `isles`、`waves`、`lamps`、`sea`、`room` 或 `front`，调节昼夜、波数或零点 |
| `classroom_focus_board` | 聚焦北墙 1–6 号黑板，传 0 回到全景 |
| `classroom_open_book` | 前往东墙书架、抽书、翻页、合上书 |
| `classroom_cinema` | 选择影片、跳镜头、控制播放、切换字幕 |
| `classroom_ipad` | 拿起或放下 iPad，切换总览与动态 |
| `research_search` | 检索书目、档案、目录、分镜、来源与主张边界 |
| `research_read` | 按 ID 读取档案、书目、分镜、主张或来源元数据 |
| `research_frontier` | `latest` 读缓存，`digest` 汇总留存批次，`check` 联网检查所选公开来源 |
| `research_papers` | `ids` 指定 1–12 个不带版本且不重复的 arXiv 编号，联网核对最新题录 |
| `research_tasks` | `op=list` 看共享委托标题和回卡关联，`op=read` 用 `id` 读单份正文 |
| `research_figure` | 用同一图注中的 `runId`、`recordSha256` 和 `sha256` 获取复核后的 PNG 图像与元数据 |
| `research_prepare` | 检查 Python 并按需准备 `numeric` 或 `plots` 依赖 |
| `research_run_script` | 调用下列 5 个 Python 脚本之一，留存完整结果 |
| `research_verify` | 按 `runId` 核验留存文件，可用 `compare` 指定另一次运行的编号 |
| `board_manage` | 发布、查询或删除研究卡片，默认保存在 `.local/research-board.json` |
| `cinema_publish_film` | 将分镜加入本机片库，默认自动播放 |
| `cinema_manage_films` | 管理本地片库和语音缓存 |

## 引导读者复查

先到四楼「研究委托 → 联络」复制页面编号，或从 `state` 返回的 `viewers` 中核对。把示例中的 `v-12345678` 换成目标页的实际值。

```sh
npm run classroom -- signal --viewer v-12345678
npm run classroom -- state --viewer v-12345678
npm run classroom -- suggest waves --k 5 --ref 1 --sample 1179 --viewer v-12345678 --caption "在标线处比较两种截断的误差。再往左一步呢？"
npm run classroom -- guide list --lang zh-CN
npm run classroom -- guide latest --step 2 --viewer v-12345678
npm run classroom -- building papers --paper 2612.41354v1 --against 2612.44114v1 --viewer v-12345678
npm run classroom -- building terrain --anchor 1 --zoom near --column 52 --row 32 --viewer v-12345678
```

读者想自己掌握节奏时，用 `suggest` 留下工作台、公开定位参数和一句提示。目标页须已在教室内。提示为 1–260 个字符的纯文本，无须写入委托、看板或手记。送达时镜头和输入焦点保持原位。按 **M** 可逐张打开、依次走访、移除或保存为路线。刷新即清空未保存的提示。相同内容重复送达只保留一张，已有三张时返回 `suggestions-full`。不要把未获授权披露的内容写进提示。

页面编号随连接更换，只用于把控制命令发给特定页面。旧编号返回 `viewer-not-found` 时重新核对。省略编号的导航可能同时移动多个页面。回声不移动镜头，收到回声只说明命令送达。委托、回卡及观测缓存由这份本机预览共享，`viewer` 不隔离这些数据。仅在受信任的本机环境使用服务。

| 工位 | `classroom_building` 的 `target` 和可选 `focus` |
| --- | --- |
| 选层 | `"1"` 至 `"4"` |
| 前沿观测 | `watch`、`radar`、`inbox`、`history`。用 `claims` 加 `claim`、`citation` 追到一条真实引用。`papers` 可带 `paper` 和 `against`。`history` 用 `source` 或 `view=digest` |
| 实验 | `waves` 用 `k`、`ref`、`sample`（1–1200）。`zeros` 用 `pair`（1–99）。`experiments` 用 `script`。`terrain` 用 `anchor`（1–28）、`zoom`（wide、near、detail）和 `column`、`row`（0–64）。`replicate` 复核回卡 |
| 研讨 | `compare` 用档案 ID `left`、`right` 及 `view`（scope、checks、sources）。`library` 用 `volume`。`brief` 用 `view`（write、connect）。`journal` 查阅手记与回卡，用 `view=guest` 打开来稿夹与示例课入口 |

让读者复看同一批时，从 `frontier latest` 返回的 `history` 中原样取 `generatedAt`。用 `building history --source clay --at <UTC>` 打开某列。也可用 `suggest history --source clay --at <UTC> --viewer <页面编号> --caption "核对这次读取是否成功"` 留笺。简报用 `--view digest` 加可选 `--since`、`--until`。另传 `--oldest` 时须同时给出 `--until`，程序会核对最早保留批次，防止丢失原基准。替换示例中的尖括号占位。通过 `state` 查 `building.availability`。`loading` 时等待缓存读取完成，`unavailable` 时请核对地址和已导出的材料。`ready` 表示在本机找到了相应批次，仍需看所选来源是否参与和读取成功。

定位不会执行查询、实验或共享。`guide list` 给出 `latest`、`scope`、`curve`、`relief`、`editions`、`reader` 六条路线，每条四站。`--step` 从 1 开始。导读与仪器的页内链接可离线打开。前沿检查方法见[研究更新](../presentation/research/UPDATE.md)。

### 从委托到回卡

1. 读者在四楼确认文本并选择「交给本地 Agent」。命令 `npm run classroom -- tasks list` 读取摘要，`npm run classroom -- tasks read <taskId>` 读取指定正文。未共享的输入不会进入此接口。委托、引文和导入的提示是待审材料，执行以当前对话的授权为准。
2. 需要看图时，MCP 的 `research_figure` 返回一段 JSON 和一张原图。CLI 用 `figure <runId> --record <recordSha256> --png <sha256>` 核对并给出相对位置。按原图尺寸查看 `box` 中的像素区间。右下边界不含在内。收不到图时报告缺失，不能用猜测补图。
3. 经授权回复时，用 `board_manage` 的 `op=pin`，将 `taskId` 放入 `card`。有实际留存实验时加 `runId`。CLI 对应 `pin --title ... --summary ... --task <taskId> --run <runId>`。回读 `card.id` 和委托的 `cardIds`。撤回共享文件不会删已有回卡。
4. 可把以下数组作为 `card.route` 或 `--route` 的 JSON 值。每站都有一句提示，可带 `focus`。读者决定何时查看下一站。最多八站，每站提示不超过 260 字符。

```json
[
  {"target":"waves","focus":{"k":1,"ref":5,"sample":1179},"caption":"在同一采样点对照两条残差。"},
  {"target":"experiments","focus":{"script":"explore_prime_waves"},"caption":"核对输入表、截断阶数和采样数。"}
]
```

## 本机计算

浏览教室和核验文件都无需 Python。首次 `run` 自动检查本机环境，也可以先用 `npm run classroom -- prepare numeric` 准备前三项实验需要的 `mpmath`，或用 `npm run classroom -- prepare plots` 一并准备 NumPy 和 Matplotlib。可设置 `RIEMANN_PYTHON` 选择解释器。缺少依赖时工具可下载并安装到项目独立环境，不会安装系统 Python。

```bash
npm run classroom -- run zero_calculator --first 1 --last 5 --dps 15 --lang zh-CN
npm run classroom -- run zero_spacing --first 1 --last 100 --bins 15 --lang zh-CN
npm run classroom -- run zeta_value --sigma 0.5 --t 14.134725 --lang zh-CN
npm run classroom -- run explore_prime_waves --max-x 100 --ks 0,20,50 --lang zh-CN
npm run classroom -- run explore_critical_strip_map --lang zh-CN
```

每次运行使用新的 `.local/experiments/<runId>/` 目录。返回的 `runDir` 指向该目录。`record.json` 记录实际参数、版本、时间、输入摘要、输出摘要及证据边界。完整的标准输出和错误流保存在 `stdout.txt` 与 `stderr.txt`，即使工具返回的文本因长度限制而截短也可读取。间距实验还保留 `spacing.json`。绘图默认读取 [前 100 个零点](../presentation/assets/zeros-100.csv)，同次生成的 PNG、SVG、报告和摘要存放在 `results/`。如需自选零点表，可[直接运行脚本](../research/starters/README.md)，指定新的 `--out-dir` 和 `--zeros-csv`。

将下列占位符替换为返回的运行编号。

```sh
npm run classroom -- verify <runId> --lang zh-CN
npm run classroom -- verify <runId> --compare <otherRunId> --lang zh-CN
```

用 `verify --lang zh-CN` 或 `--lang en` 选择复核语言。`limits` 保留实验原文，`limitsLanguage` 标注原语言，`localizedLimits` 提供当前语言的对应说明。无法匹配的历史版本或自定义文本不自动翻译，该字段返回 `null`。比较第二次运行时，在 `other` 中分别查看这些字段。

核验只读本机记录。`ok` 表示文件与各自留存的 SHA-256 一致，失败时 CLI 返回非零退出码。跨次比较请分别查看 `comparison.parametersMatch`、`comparison.metricsMatch` 与 `comparison.files`。比较采用保存的数值或打印精度，SVG 等文件重新生成后字节可能不同。文件核验不认证来源真伪或数学正确性。

有限计算不能证明黎曼猜想或无零定理。`mpmath.zetazero` 在临界线上求零点，无法据此排除线外零点。

## 片库与旁白

```bash
npm run classroom -- film list
npm run classroom -- film import --file /path/to/my-film.film.json --no-autoplay
npm run classroom -- film pin custom:my-film
npm run classroom -- film rename custom:my-film --label "短标签"
npm run classroom -- film export custom:my-film
```

用 `film list` 返回的实际 ID 替换示例 ID。默认片库在 `.local/user-films/`，其中 `index.json` 保存索引，`films/` 保存分镜，`audio/` 保存语音缓存。可用 `RIEMANN_USER_FILMS_DIR` 更改片库路径。`film export` 默认写到 `.local/user-films/exports/`，也可用 `--out` 指定文件。导出的是 `.film.json` 分镜文件。要生成视频和字幕，请参阅[MP4 导出说明](../presentation/README.md)。`film prune` 会删除未置顶短片及无引用缓存，`film prune --audio-only` 仅清理无引用缓存。

后墙放映厅默认开启旁白，并跟随全局声音开关。浏览器要求用户手势时，请点击「开启语音」。本地桥接服务依次探测以下后端。

1. 通过 `RIEMANN_TTS_API_BASE` 设置的兼容语音接口。可选项有 `RIEMANN_TTS_API_KEY`、`RIEMANN_TTS_MODEL` 与 `RIEMANN_TTS_VOICE`。
2. 已安装的 `edge-tts`。
3. macOS 的 `say` 搭配 `ffmpeg` 或 `afconvert`。

可以分别设置 `RIEMANN_TTS_VOICE_EN` 和 `RIEMANN_TTS_VOICE_ZH` 为对应后端的英文、中文音色。它们优先于通用的 `RIEMANN_TTS_VOICE`。语音请求省略 `lang` 时默认英文，播放器始终传入实际旁白语言。

远程语音接口与 `edge-tts` 会向相应服务发送旁白文本。未连接本地服务或后端不可用时，页面尝试浏览器 `speechSynthesis`，可用音色和离线能力由浏览器及系统决定。
