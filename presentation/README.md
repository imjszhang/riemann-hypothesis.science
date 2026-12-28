# 《临界线》网页与教室

[English](README.en.md) · **简体中文**

## 从源码生成网页

使用 Node.js 22.13 或更高版本，在仓库根目录运行以下命令。

```sh
npm run presentation:build
```

打开 `.local/build/presentation.html`。这个文件已经包含页面代码、3D 模型、数表、导读、研究快照和内置短片的分镜。只需把 HTML 复制到其他目录即可独立阅读。同目录的 `build-record.json` 记录源码、输入与输出哈希，`content-coverage.json` 列出内容映射。交互效果与科学主张需分别验证。

要连接本机教室，运行 `npm run preview`。它会构建页面并输出本地地址。可用 `npm run preview -- --port 4174 --lang zh-CN` 指定其他首选端口并打印中文预览链接。此选项不改变双语文件或首次访问的默认语言。CLI 和 Agent 使用非默认地址时，按 [MCP 说明](../mcp/README.md) 设置 `RIEMANN_BRIDGE_URL`。

| 功能 | 直接打开 HTML | 本机预览 |
|---|---|---|
| 故事、五站、书架、数表、内置短片 | 可用 | 可用 |
| 智能球推荐与提示词复制 | 可用 | 可用 |
| 旁白 | 依赖浏览器与系统语音，可能需要点击解锁 | 还可使用已配置的语音服务 |
| Agent 实时操作、看板推送、个人片库管理 | 无本地连接 | 通过本机服务提供 |
| 外部论文与课程 | 联网访问 | 联网访问 |

本机看板默认写入 `.local/research-board.json`，短片与音频缓存默认保存在 `.local/user-films/`。这些文件不随网页分发。独立的 [Python 脚本](../research/starters/README.md) 在本机执行，浏览网页无需安装 Python。

## 使用 Agent 智能球

研究桌上方的智能球旁常驻一句提示。看黑板、逛书架、翻书、看短片或用 iPad 时，提示会跟着当前内容变化。把鼠标停在提示上，或用键盘将焦点移到提示上，就能暂停轮换。

**点智能球换一句，点气泡复制。** 比如，看到“黎曼猜想说的是什么？”时，点这句话或下方的复制按钮，就能复制问题。打开你的 AI 助手，把这句话粘贴到对话框里，点发送。想让它讲解当前书页或短片时，请使用已连接这间教室的 AI 助手。

离线也能复制，短片会继续播放。教室不会自动发送提示。若浏览器禁止复制，提示文字会自动选中，方便手动复制。

## 中英文版本

同一份 HTML 内置英文和简体中文。首次打开默认英文，浏览器的语言设置不改变默认值。地址中的有效 `lang` 参数优先，其次读浏览器中上次主动选择的 `cl-locale`。手动和 Agent 切换都会更新当前地址。访问别人分享的链接不会重写自己的长期偏好。禁用本地存储时仍可在页面内切换。

- 每次打开或刷新 `presentation.html` 都会从序章开始，只带 `lang` 参数时也一样。点「跳过」只跳过这一次。切换语言会保留当前进度。
- `?story=0&lang=en` 从英文开场开始，`?story=3&lang=zh-CN` 从中文第三幕开始。
- `?place=room&lang=en` 打开英文教室，`?place=room&lang=zh-CN` 打开中文教室。`zh` 是 `zh-CN` 的简写。
- 右上角的语言按钮覆盖开场、五站、教室、纸书和放映厅。切换时保留故事时间与暂停状态、纸书目标页、影片和镜头进度。短片控制栏还可单独切换字幕和旁白。
- 在页面内可调用 `window.PresentationApp.setLanguage('zh-CN')`，通过 `getClassroomState().language` 读取结果。Agent 联动见 [MCP 与 CLI](../mcp/README.md)。

资料库支持用两种语言匹配同一份记录。输入「零点」、`Alpoge` 或 `7／8`，切换后会保留搜索词和筛选条件。打开导读可保留展开的署名和阅读位置。切换实验语言时保留输入、结果和正在进行的计算。个人看板卡片、个人短片和外部来源保留原文。

### 维护译文

[语言目录](i18n/)按界面、故事、教室、纸书、短片等模块存放 `en` 和 `zh-CN` 同名消息。用 `uiText('books.next')` 或静态 `data-i18n` 属性引用。两版使用相同的占位符，顺序可以调整。

英语里随数量变化的文案可写成 `{"count":0,"one":"{0} zero","other":"{0} zeros"}`。`count` 指定数量所在参数的位置，从 0 开始。`Intl.PluralRules` 所需的各个分支都要保留相同的占位符。中文可用一条字符串。验收时查看 0、1、2 对应的实际句子。

1. **资料记录**　[书架](shelf.json)、[研究快照](research/archives.json)和[资料目录](catalog.json)提供原始 ID、数字、来源 URL 和证据状态。[英文对照](i18n/en/content.json)按记录 ID 和字段路径维护。[中文校订](i18n/zh-CN/content.json)只列出需要调整的字段。源文改变后同时核对两版。`sourceSha256` 是按 [visitText](i18n/locale.cjs) 遍历顺序组成原始字段对象，经 `JSON.stringify` 序列化后对 UTF-8 字节计算的 SHA-256。
2. **内置短片**　研究快照保留原始双语旁白。英文对照里的 `tracksSha256` 绑定原始分镜，按镜头顺序将各镜头的 `[id, narration, narrationEn]` 组成数组，经 `JSON.stringify` 序列化后对 UTF-8 字节计算 SHA-256。教室用的[校订旁白](i18n/narration.json)按影片和镜头 ID 维护。`en`、`zh-CN` 放朗读台词，`title.en`、`title.zh-CN` 放画面标题。播放器、语音合成、MP4 和 SRT 导出共用这份讲稿。Family 003 另有两个镜头使用 `cue`。`hypothetical-zero` 用问号表示实部为 3/4 的假想位置，`formal-scope` 标出 Lean 证明未包含的后续应用。[Node 入口](i18n/content.mjs)与浏览器读同一套对照。个人影片和卡片保留作者原文。
3. **导读**　三篇[英文导读](i18n/en/guides/)的二级标题与中文原文逐一对应，切换语言后才能保留页码。把原文和译文的文件哈希写入[对照清单](i18n/en/guides.json)。

运行 `npm run i18n:check` 检查消息引用、单复数、占位符、漏译、原文指纹、默认文案、两版站名与分镜旁白。构建时也执行这些检查。数学限定条件需单独核对。在手机窄屏和横屏上实看长字幕、公式、关系图标签和故事注解。

图表里的字也要和旁白一起校对。[分镜中的图表标签](i18n/locale.cjs)按 `shots.<镜头 ID>.visual.params` 下的 `label` 字段纳入原文指纹，即使原文只有英文也要核对。例如，原图的 `Corollary 1.2` 在中文画面中写作“推论 1.2”。保留机构和定理的正式名称，旁白可以用更容易听懂的说法。图上写 MIT，中文语音读“麻省理工学院”。

## 本机导出短片和字幕

[渲染脚本](../scripts/render-storyboard.mjs)使用本机 Chrome、FFmpeg 和 FFprobe。以下命令从同一份分镜生成独立的英文横屏版和中文竖屏版。请为每次导出指定不同的输出路径。

```sh
node scripts/render-storyboard.mjs --archive archive:oai-family-003 --lang en --out .local/video/003.en.mp4
node scripts/render-storyboard.mjs --archive archive:oai-family-003 --lang zh-CN --orientation portrait --out .local/video/003.zh-CN.mp4
```

- 也可用 `--storyboard FILE` 读取[个人片库](../mcp/README.md)导出的分镜文件。`--language` 与 `--lang` 等效，默认英文。每个镜头独立选择可用旁白，字幕同步写入同名 `.srt`。
- 使用 `--chrome PATH` 指定浏览器。macOS 上可用 `say` 配音，`--voice NAME` 选音色，`--no-voice` 生成静音版。检查输出的 `voiceUsed`、`silentShots` 和各镜头的 `narrationLanguage`，确认实际使用的旁白。

按正常速度看片，确认旁白提到的对象在画面上能找到，并且讲完后有时间看图。把 `audioDuration` 与原分镜时长逐一比较，导出器会为过长的录音延长镜头。静帧应显示绘制完整的图表。本机 macOS 语音服务与导出器共用[朗读速度设置](i18n/locale.cjs)，换音色或浏览器后时长可能变化。

检查中文换行时，先在英文界面单独切到中文音轨，再查看竖屏导出样帧。字幕应尽量在标点后换行。请留意“临界带”等术语有没有被拆开，公式末尾的括号有没有单独占一行。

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
