# 黎曼猜想.science · 临界线

在「台阶」里找到一个素数，在「波」里看台阶怎样从波中浮现，再去「灯」里观察 100 个零点的间距。最后到教室翻开研究档案，看一段讲解，核对每个结论来自哪里。

**《临界线》可以作为单个 HTML 文件独立打开。** 浏览内置内容无需安装桌面研究软件、配置 AI 服务或准备历史数据。要让 Agent 带你翻书、切换镜头或把计算结果放到教室的 iPad 上，再启动本地预览。

## 开始体验

已有 `presentation.html` 的读者可以直接用浏览器打开。使用源码时，准备 Node.js 22.13 或更高版本，在仓库根目录运行以下命令。

```sh
npm run preview
```

预览和构建只需 Node.js。要运行仓库的全部测试和归档工具，先用 `npm ci` 安装开发依赖。

打开终端打印的地址，默认是 [本机预览](http://127.0.0.1:4173/presentation.html)。如果端口被占用，按终端实际地址访问。按 Ctrl+C 可停止服务。

| 想做什么 | 怎样进入 |
|---|---|
| 从开场故事看起 | 在页面地址末尾加 `?story=0` |
| 选一盏灯，比较相邻间距 | 加 `?place=lamps` |
| 直接去教室读书、看黑板或放映短片 | 加 `?place=room` |
| 使用平面阅读视图 | 加 `?view=2d` |
| 只生成独立网页 | 运行 `npm run presentation:build:local`，打开 `.local/build/presentation.html` |

## 自己探索，或和 Agent 一起

从源码目录运行 `npm run classroom -- books` 可以列出书架上的 23 册书。也可以从另一个终端向已经打开的本机预览发送指令。

```sh
npm run classroom -- state
npm run classroom -- board 3
npm run classroom -- book archive:oai-family-003 --page 1
```

静态网页自带场景、导读、数表和三部讲解短片。外部论文和视频需要联网。本机预览还提供实时看板、个人片库和可选语音服务。个人短片和缓存单独保存在本机，复制网页不会一同带走。详见 [教室与构建说明](presentation/README.md)、[MCP 与 CLI](mcp/README.md) 及 [Python 实验](research/starters/README.md)。

## 研究范围

教室分别介绍 OpenAI/math Family 003 的 7/8 无零命题、Alpöge 的黎曼猜想工作与相关外部核对记录，以及 OpenAI/math Family 384 的扩展命题。每项工作的作者、来源和验证状态须分别核对。页面里的 100 盏灯来自预先计算的零点表。有限样本不能证明黎曼猜想或无零定理。

- [研究导览](research/README.md) · [资料索引](presentation/library-map.md) · [主张与核验范围](research/CLAIMS.md)
- [项目目标](PROJECT.md) · [路线图](ROADMAP.md) · [运行记录](STATUS.md) · [历史归档](docs/archive/open-science/README.md)

项目由个人独立维护。原创代码与文档使用 [Apache-2.0](LICENSE)。第三方文献、模型、数据和代码保留各自许可及署名，见 [NOTICE](NOTICE) 和 [Three.js 许可](presentation/assets/Three-LICENSE.txt)。
