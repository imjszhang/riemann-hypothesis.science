# 黎曼猜想.science 教室 MCP 服务

教室可以独立浏览。需要 Agent 协助时，可用本地 MCP 服务或配套 CLI 联动同一个教室。服务通过标准输入输出接收 MCP 请求，通过本机 HTTP 和 SSE 与页面通信。

## 选择使用方式

| 使用方式 | 支持的操作 |
| --- | --- |
| 直接打开构建出的 `presentation.html` | 浏览五站、黑板、23 册藏书和 3 部内置短片，iPad 显示独立看板 |
| 在源码仓库运行离线命令 | 检索研究档案、读取证据来源和分镜、调用本机 Python 脚本，无需打开网页 |
| 通过 `npm run preview` 打开教室 | Agent 可联动镜头、翻书、播放短片、管理个人片库和推送研究卡片 |

在仓库根目录执行以下命令即可检查资料。MCP 服务和 CLI 使用 Node.js 内置模块。数值脚本另需 Python 环境。

```bash
npm run classroom -- books
npm run classroom -- search Alpöge
npm run classroom -- read archive:oai-family-384
npm run classroom -- read sb:family-003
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

先用 `npm run preview` 启动预览，再打开终端打印的地址。默认地址为 `http://127.0.0.1:4173/presentation.html`。如果端口被占用，将实际服务地址（例如 `http://127.0.0.1:4321`）设置为 `RIEMANN_BRIDGE_URL`，或给 CLI 加上 `--bridge-url`。

- 先调用 `classroom_get_state`，检查 `connectedClients` 和页面状态。没有已连接的页面时，打开返回的 `previewUrl`。
- 若本机已有 `.local/build/presentation.html` 且没有服务，MCP 可自动启动本地预览。设置 `RIEMANN_MCP_NO_AUTO_SERVE=1` 可禁用此行为。CLI 不会自动启动服务。
- 仓库内的 [riemann-classroom 技能](../.agents/skills/riemann-classroom/SKILL.md) 说明了导览、计算与标注证据的协作流程。命令行也可用已安装的 `riemann-classroom` 和 `riemann-classroom-mcp` 入口。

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
| `classroom_go` | 前往 `isles`、`waves`、`lamps`、`sea`、`room` 或 `front`，调节昼夜、波数或零点 |
| `classroom_focus_board` | 聚焦北墙 1–6 号黑板，传 0 回到全景 |
| `classroom_open_book` | 前往东墙书架、抽书、翻页、合上书 |
| `classroom_cinema` | 选择影片、跳镜头、控制播放、切换字幕 |
| `classroom_ipad` | 拿起或放下 iPad，切换总览与动态 |
| `research_search` | 检索书目、档案、来源与主张边界 |
| `research_read` | 按 ID 读取完整档案、分镜或来源元数据 |
| `research_run_script` | 调用下列 5 个 Python 脚本之一 |
| `board_manage` | 发布、查询或删除研究卡片，默认保存在 `.local/research-board.json` |
| `cinema_publish_film` | 将分镜加入本机片库，默认自动播放 |
| `cinema_manage_films` | 管理本地片库和语音缓存 |

## 本机计算

`RIEMANN_PYTHON` 可以指定 Python 可执行文件。缺省时按顺序尝试 `.local/research-venv/bin/python3`、`.venv/bin/python3` 和系统的 `python3`。前三个脚本需要 `mpmath`。绘图需要 `numpy` 和 `matplotlib`，临界带地形图还需要 `mpmath`。

```bash
npm run classroom -- run zero_calculator --first 1 --last 5 --dps 15
npm run classroom -- run zero_spacing --first 1 --last 100 --bins 15
npm run classroom -- run zeta_value --sigma 0.5 --t 14.134725
npm run classroom -- run explore_prime_waves --max-x 100 --ks 0,20,50
npm run classroom -- run explore_critical_strip_map
```

两套绘图脚本默认读取 [前 100 个零点](../presentation/assets/zeros-100.csv)。MCP 和 CLI 返回计算摘要，命令结束后会清除临时绘图文件。要保留图片或使用自己的零点表，请直接运行 [Python 脚本](../research/starters/README.md)，给 `--out-dir` 指定新目录，按需传入 `--zeros-csv`。

有限计算不能证明黎曼猜想或无零定理。`mpmath.zetazero` 在临界线上求零点，无法据此排除线外零点。

## 片库与旁白

```bash
npm run classroom -- film list
npm run classroom -- film import --file /path/to/my-film.film.json --no-autoplay
npm run classroom -- film pin custom:my-film
npm run classroom -- film rename custom:my-film --label "短标签"
npm run classroom -- film export custom:my-film
```

用 `film list` 返回的实际 ID 替换示例 ID。默认片库在 `.local/user-films/`，其中 `index.json` 保存索引，`films/` 保存分镜，`audio/` 保存语音缓存。可用 `RIEMANN_USER_FILMS_DIR` 更改片库路径。`film export` 默认写到 `.local/user-films/exports/`，也可用 `--out` 指定文件。导出的是 `.film.json` 分镜文件。`film prune` 会删除未置顶短片及无引用缓存，`film prune --audio-only` 仅清理无引用缓存。

后墙放映厅默认开启旁白，并跟随全局声音开关。浏览器要求用户手势时，请点击「开启语音」。本地桥接服务依次探测以下后端。

1. 通过 `RIEMANN_TTS_API_BASE` 设置的兼容语音接口。可选项有 `RIEMANN_TTS_API_KEY`、`RIEMANN_TTS_MODEL` 与 `RIEMANN_TTS_VOICE`。
2. 已安装的 `edge-tts`。
3. macOS 的 `say` 搭配 `ffmpeg` 或 `afconvert`。

远程语音接口与 `edge-tts` 会向相应服务发送旁白文本。未连接本地服务或后端不可用时，页面尝试浏览器 `speechSynthesis`，可用音色和离线能力由浏览器及系统决定。
