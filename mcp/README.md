# 黎曼猜想.science 教室 MCP Server

通过零依赖本地 stdio MCP 服务，让支持 MCP 的 AI Agent 直接：

1. **看见你在教室里看什么**（站点、聚焦黑板、翻开书本及页码、后墙放映厅镜头、iPad 看板状态）。
2. **直接操控 3D 教室**（切站点、拉近 01–06 黑板、转身抽书翻页、后墙播片跳镜、拿起/放下 iPad 看板）。
3. **直接检索与计算**（检索档案与 23 册书目、读取来源与分镜、用本机 `python3` 运行 5 套白名单数值脚本）。
4. **把研究结果实时钉上 iPad 看板**（`board_manage`，持久化保存在 `.local/research-board.json`）。

## 接入配置

在 Antigravity / Claude / Cursor / Codex 等支持 stdio MCP 的宿主中添加：

```json
{
  "mcpServers": {
    "riemann-hypothesis-classroom": {
      "command": "node",
      "args": ["/Users/jszhang/github/projects/riemann-hypothesis.science/mcp/server.mjs"]
    }
  }
}
```

- 如果本地已经运行了 `npm run preview`，MCP 会自动连接该预览服务。
- 如果尚未运行预览服务且已构建 `.local/build/presentation.html`，MCP 会自动在 `127.0.0.1` 拉起内置桥接预览服务（URL 会通过 `classroom_get_state` 返回）。
- 环境变量：
  - `RIEMANN_BRIDGE_URL`：显式指定已有预览服务地址（如 `http://127.0.0.1:4173`）。
  - `RIEMANN_MCP_NO_AUTO_SERVE=1`：禁用自动拉起预览服务。

## 工具清单（12 个）

| 工具 | 作用 |
| --- | --- |
| `classroom_get_state` | 读取 3D 教室当前状态与看板卡片 |
| `classroom_go` | 切站点（`isles`/`waves`/`lamps`/`sea`/`room`/`front`）或调节零点/昼夜/波浪 |
| `classroom_focus_board` | 拉近北墙 1–6 号黑板（0 回全景） |
| `classroom_open_book` | 东墙书架抽书翻页 / 转身看书架 / 合上书 |
| `classroom_cinema` | 后墙放映厅切短片 / 跳镜头 / 播放暂停 / 切中英字幕 |
| `cinema_publish_film` | 发布纯 HTML 1080p 代码电影短片并默认自动进后墙放映厅播放 |
| `cinema_manage_films` | 管理本地片库（`.local/user-films/`）：查看 / 置顶 / 取消置顶 / 改名 / 移除 / 清理未置顶与孤儿缓存 / 清空 |
| `classroom_ipad` | 拿起/放下 iPad 纯看板，切换 `总览` / `动态` |
| `research_search` | 检索书架、档案、来源与主张边界 |
| `research_read` | 读取完整档案、分镜脚本或来源元数据 |
| `research_run_script` | 运行本机 5 套白名单 Python 数值脚本 |
| `board_manage` | 往 iPad `动态` 看板钉入 / 移除 / 清空研究卡片 |

> 边界说明：所有数值脚本输出仅代表有限数值计算，不构成黎曼猜想或无零区域定理的证明；离线直接打开 `file://` 版 HTML 时，看板自动降级为独立模式，不影响浏览。

## 配套 CLI（零配置、直接调用）

未挂载 MCP 的终端或 Agent 会话可直接通过 CLI 复用同一套后端逻辑：

```bash
# 离线可用
npm run classroom -- books
npm run classroom -- search Alpöge
npm run classroom -- read archive:alpoge-rh
npm run classroom -- run zero_spacing --first 1 --last 100 --bins 15

# 联动运行中的预览教室（先启动 npm run preview）
npm run classroom -- state
npm run classroom -- board 4
npm run classroom -- book archive:alpoge-rh --page 3
npm run classroom -- cinema --film sb:family-384 --shot 3 --pause
npm run classroom -- pin --title "标题" --kind check --summary "摘要" --metric 范围=1-100 --evidence "有限数值实验"
npm run classroom -- board-cards list
npm run classroom -- film publish --file /tmp/my-film.json
npm run classroom -- film list
npm run classroom -- film pin custom:my-film
npm run classroom -- film rename custom:my-film --label "短标签"
npm run classroom -- film export custom:my-film
npm run classroom -- film prune
```

本地片库默认保存在 `.local/user-films/`（可用 `RIEMANN_USER_FILMS_DIR` 覆盖），包含 `index.json`、`films/<id>.json` 与 `audio/` 语音缓存；`.gitignore` 同时忽略 `.local/` 与 `*.film.json`，且 `npm run validate` 会检查仓库中不存在被跟踪的用户片库文件。

也支持通过 `package.json` 的 `bin` 入口使用 `riemann-classroom` 和 `riemann-classroom-mcp`。

## 配套 Skill

仓库级工作区 Skill 位于 [`.agents/skills/riemann-classroom/SKILL.md`](../.agents/skills/riemann-classroom/SKILL.md)，约定 MCP 优先 / CLI 回退的双入口路由、先看现场再带逛教室的协作流、上看板卡片格式以及科学诚实边界。

## 跨平台语音解说（开箱即用 · 双层自动降级）

后墙放映厅默认开启旁白解说（跟随全局声音开关），且切镜时自动等待当前镜语音读完再切下一镜：

1. **第一层（全平台 / 离线 `file://` / 静态托管通用）**：浏览器内建 `speechSynthesis`，自动按自然度挑选系统最佳音色（Edge/Windows 优先 `Xiaoxiao / Yunxi Neural`，macOS 优先 `Tingting / Samantha`）；若自动播放被静音策略拦截，控制条会亮出 `🔊 点击开启语音` 按钮。
2. **第二层（本地预览 / MCP 可选增强，缓存于 `.local/user-films/audio/`）**：`/api/classroom/tts` 自动按以下优先级探测后端，无可用后端时无感回退第一层：
   - 任意 OpenAI 兼容 `/v1/audio/speech` 接口（通过通用环境变量配置：`RIEMANN_TTS_API_BASE`、可选 `RIEMANN_TTS_API_KEY`、`RIEMANN_TTS_MODEL`、`RIEMANN_TTS_VOICE`）；
   - 本机已安装的 `edge-tts`（Win/Mac/Linux 通用）；
   - macOS 本机自带 `say` + `ffmpeg`（`.mp3`）或 `afconvert`（`.m4a`）。
