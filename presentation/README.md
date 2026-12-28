# 《临界线》网页与教室

## 从源码生成网页

使用 Node.js 22.13 或更高版本，在仓库根目录运行以下命令。

```sh
npm run presentation:build
```

打开 `.local/build/presentation.html`。这个文件已经包含页面代码、3D 模型、数表、导读、研究快照和内置短片的分镜。只需把 HTML 复制到其他目录即可独立阅读。同目录的 `build-record.json` 记录源码、输入与输出哈希，`content-coverage.json` 列出内容映射。交互效果与科学主张需分别验证。

要连接本机教室，运行 `npm run preview`。它会构建页面并输出本地地址。可用 `npm run preview -- --port 4174` 指定其他首选端口。CLI 和 Agent 使用非默认地址时，按 [MCP 说明](../mcp/README.md) 设置 `RIEMANN_BRIDGE_URL`。

| 功能 | 直接打开 HTML | 本机预览 |
|---|---|---|
| 故事、五站、书架、数表、内置短片 | 可用 | 可用 |
| 旁白 | 依赖浏览器与系统语音，可能需要点击解锁 | 还可使用已配置的语音服务 |
| Agent 实时操作、看板推送、个人片库管理 | 无本地连接 | 通过本机服务提供 |
| 外部论文与课程 | 联网访问 | 联网访问 |

本机看板默认写入 `.local/research-board.json`，短片与音频缓存默认保存在 `.local/user-films/`。这些文件不随网页分发。独立的 [Python 脚本](../research/starters/README.md) 在本机执行，浏览网页无需安装 Python。

## 检查交互

在 `presentation.html` 地址末尾添加下列参数。使用 `?story=0` 到 `?story=7` 可以直接查看开场的八段分镜。使用 `?view=2d` 可以打开平面视图。

| 位置 | 参数 | 可以检查的内容 |
|---|---|---|
| 全景 | `?place=front` | 在故事与自由探索之间选择 |
| 01 台阶 | `?place=isles` | 找守护素数，观察相邻素数间隔 |
| 02 波 | `?place=waves` | 调整叠加的波数，观察有限近似 |
| 03 灯 | `?place=lamps` | 选灯，观察相邻间距 |
| 04 红线 | `?place=sea` | 试着推偏第一盏灯，区分假设与已知数据 |
| 05 教室 | `?place=room` | 聚焦北墙六块黑板，翻看东墙书籍，在后墙放映短片，查看桌角 iPad |

## 内容与源码

- [目录](catalog.json)声明导读、书目、课程和外链。编辑 [guides](guides/) 内的嵌入导读后，同步更新目录里的 SHA-256。
- [场景资产](assets/)包括 `classroom.glb`、Three.js、`zeros-100.csv` 和 `primes.csv`。[运行时适配器](adapters/runtime-assets.mjs)读取这些文件。项目根目录的 `data/` 仅供历史复查。
- [研究档案](research/archives.json)保存各条主张、来源、主题关系和内置分镜。更新前核对原始来源，参见[更新流程](research/UPDATE.md)和[资料索引](library-map.md)。
- [页面模板](unified/page.html)与[入口脚本](unified/app.js)组织呈现和交互。[地点定义](unified/place-state.js)维护五站次序与地址参数。[世界故事](unified/world-story.js)、[教室场景](unified/scene.js)、[双页阅读器](unified/book-reader.js)和[放映厅](unified/research-media.js)分别处理各自的交互。
- [测试单](viewer-test.md)记录读者理解情况。浏览器检查与读者实测分别登记。

原有展示指南、打包工具和验收记录见[历史归档](../docs/archive/open-science/README.md)。
