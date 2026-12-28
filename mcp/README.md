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
| `classroom_set_language` | 切换整站为 `en` 或 `zh-CN`，也接受 `zh` |
| `classroom_go` | 前往 `isles`、`waves`、`lamps`、`sea`、`room` 或 `front`，调节昼夜、波数或零点 |
| `classroom_focus_board` | 聚焦北墙 1–6 号黑板，传 0 回到全景 |
| `classroom_open_book` | 前往东墙书架、抽书、翻页、合上书 |
| `classroom_cinema` | 选择影片、跳镜头、控制播放、切换字幕 |
| `classroom_ipad` | 拿起或放下 iPad，切换总览与动态 |
| `research_search` | 检索书目、档案、目录、分镜、来源与主张边界 |
| `research_read` | 按 ID 读取档案、书目、分镜、主张或来源元数据 |
| `research_prepare` | 检查 Python 并按需准备 `numeric` 或 `plots` 依赖 |
| `research_run_script` | 调用下列 5 个 Python 脚本之一，留存完整结果 |
| `research_verify` | 按 `runId` 核验留存文件，可用 `compare` 指定另一次运行的编号 |
| `board_manage` | 发布、查询或删除研究卡片，默认保存在 `.local/research-board.json` |
| `cinema_publish_film` | 将分镜加入本机片库，默认自动播放 |
| `cinema_manage_films` | 管理本地片库和语音缓存 |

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
