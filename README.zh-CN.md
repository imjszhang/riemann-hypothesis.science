# 黎曼猜想.science · 临界线

[English](README.md) · **简体中文**

4 和 9 都不是素数，为什么素数阶梯在这两处也会升高？试着把黎曼 ζ 函数零点对应的波一道道叠起来，看台阶逐渐浮现。再去「灯」里比较 100 个零点的间距，到教室翻开档案，核对每个结论的出处。

**《临界线》可以作为单个 HTML 文件独立打开。** 浏览内置内容无需安装桌面研究软件、配置 AI 服务或准备历史数据。要让 Agent 带你翻书、切换镜头或把计算结果放到教室的 iPad 上，再启动本地预览。

## 开始体验

已安装官方 `0.2.0-alpha.1` 的用户可在官网[使用方法](https://riemann-hypothesis.science/?lang=zh-CN#start)点**复制升级提示词**，发给能操作本机的 Agent。沿用原浏览器配置和预览地址，才能看到浏览器里保存的资料。

[教室本地发行记录](classroom/README.md)里有离线页面和下载包的位置、校验值及回退方法。

首次打开默认显示英文。点右上角的「中文」或「EN」即可切换，故事、翻到的书页和短片进度都会保留。浏览器允许本地存储时会记住手动或 Agent 的选择。分享时可指定[英文开场](http://127.0.0.1:4173/presentation.html?story=0&lang=en)或[中文开场](http://127.0.0.1:4173/presentation.html?story=0&lang=zh-CN)，这些链接使用下方预览服务的默认端口。

已有 `presentation.html` 的读者可以直接用浏览器打开。使用源码时，准备 Node.js 22.13 或更高版本，在仓库根目录运行以下命令。

```sh
npm run preview -- --lang zh-CN
```

上面的命令会打印中文预览链接。去掉 `-- --lang zh-CN` 就按浏览器保存的选择打开，首次访问为英文。两者生成同一份双语网页。

预览和构建只需 Node.js。要运行仓库的全部测试和归档工具，先用 `npm ci` 安装开发依赖。

打开终端打印的地址，默认是 [本机预览](http://127.0.0.1:4173/presentation.html)。如果端口被占用，按终端实际地址访问。按 Ctrl+C 可停止服务。

| 想做什么 | 怎样进入 |
|---|---|
| 从开场故事看起 | 每次打开首页都会从序章开始。点「跳过」就能自己探索，想重看时点顶栏的「看故事」。 |
| 选一盏灯，比较相邻间距 | 加 `?place=lamps` |
| 直接去教室读书、看黑板或放映短片 | 加 `?place=room` |
| 使用平面阅读视图 | 加 `?view=2d` |
| 只生成独立网页 | 运行 `npm run presentation:build:local`，打开 `.local/build/presentation.html` |

## 自己探索，或和 Agent 一起

从源码目录运行 `npm run classroom -- books` 可以列出书架上的 23 册书。也可以从另一个终端向已经打开的本机预览发送指令。

```sh
npm run classroom -- books --lang zh-CN
npm run classroom -- search "零点" --lang zh-CN
npm run classroom -- state
npm run classroom -- language zh-CN
npm run classroom -- board 3
npm run classroom -- book archive:oai-family-003 --page 1
```

也可以直接对已连接的 Agent 说「切到中文，留在这一页」或「切回英文」。整站切换用 `classroom_set_language`，命令行用 `npm run classroom -- language en` 或 `npm run classroom -- language zh-CN`。只想换短片字幕和旁白时，使用放映栏内的语言按钮。

资料库支持中英文混合检索。例如在英文版搜索「零点」，返回对应的英文资料。离线查询和计算有各自的 `--lang` 选项，不会切换已打开的页面。

静态网页自带场景、导读、数表和三部讲解短片。外部论文和视频需要联网。本机预览还提供实时看板、个人片库和可选语音服务。个人短片和缓存单独保存在本机，复制网页不会一同带走。详见 [教室与构建说明](presentation/README.md)、[MCP 与 CLI](mcp/README.md) 及 [Python 实验](research/starters/README.md)。

## 研究范围

OpenAI/math Family 003 的无零命题适用于开半平面 `Re(s) > 7/8`，不含边界。教室另行介绍 Alpöge 的黎曼猜想证明、对这份证明的外部核验，以及 OpenAI/math Family 384 涉及所有数域的扩展命题。每项工作的作者、来源和验证状态须分别核对。页面里的 100 盏灯来自预先计算的零点表。有限样本不能证明黎曼猜想或无零定理。

- [研究导览](research/README.md) · [资料索引](presentation/library-map.md) · [主张与核验范围](research/CLAIMS.md)
- [项目目标](PROJECT.md) · [路线图](ROADMAP.md) · [运行记录](STATUS.md) · [官网选版与部署](website/README.md) · [历史归档](docs/archive/open-science/README.md)

项目由个人独立维护。原创代码与文档使用 [Apache-2.0](LICENSE)。第三方文献、模型、数据和代码保留各自许可及署名，见 [NOTICE](NOTICE) 和 [Three.js 许可](presentation/assets/Three-LICENSE.txt)。
