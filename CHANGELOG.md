# Changelog

## 教室 0.4.1 · 2026-12-30

[Release](https://github.com/imjszhang/riemann-hypothesis.science/releases/tag/v0.4.1) · [中文导览](https://riemann-hypothesis.science/?lang=zh-CN#building) · [English tour](https://riemann-hypothesis.science/?lang=en#building) · [升级与回退](classroom/README.md) · [验收记录](docs/reviews/2026-12-30-classroom-0.4.1/README.md)

**Switch languages during a 4F seminar** and keep the current slide, revealed evidence and your own questions. Follow the building tour in two separately recorded editions with downloadable captions. Experiment checks label the original language and provide a localized explanation for recognized built-in limits.

- **四楼研讨室**　示例课的题目、读数说明、引文、下载讲义与新建 Agent 草稿使用当前语言。导入的来稿和自己的追问保留原文。
- **CLI 与 MCP**　准备依赖失败时按所选语言说明原因和处理方法。复核保留 `limits` 原文，新增 `limitsLanguage` 和 `localizedLimits`。未知或自定义说明不自动翻译。首次读取教室状态为本机语音工具探测预留时间，超时提示也跟随语言选择。
- **官网**　两版实录均为 78 秒，支持在同一进度切换中英文，MP4 内嵌对应字幕。首屏观测厅、原教室动画和页面说明同步切换。
- **升级**　三版 `0.2.0-alpha`、正式 `0.3.0` 和 `0.4.0` 均可直升。使用对应备份回退并保留个人文件。修改过程序的预览版需另行安装。

## 教室 0.4.0 · 2026-12-30

[Release](https://github.com/imjszhang/riemann-hypothesis.science/releases/tag/v0.4.0) · [楼层实景](https://riemann-hypothesis.science/?lang=zh-CN#building) · [升级](https://riemann-hypothesis.science/?lang=zh-CN#start) · [校验值](classroom/SHA256SUMS) · [回退](classroom/README.md)

**Press M in the classroom** to visit the observatory, laboratory and seminar room. Follow six guided questions, trace a change to its source or take a measurement on the ζ surface. Use the local CLI or MCP to guide a specific page and return an experiment to a shared brief. Checks of public sources run on request.

- **教学楼**　一楼报架汇集进度和回信。上二楼查八个公开来源、对照论文版本和历史观测。三楼能调节素数波、对比零点间距、在 ζ 地形取点复算。四楼可整理课题、交换笔记、投影和逐页追问。
- **Agent**　读者可以指定一个标签页接收指路笺，审阅后再把委托交给本机 Agent。实验、原图和回复能按委托复核。教室不会自行调用模型或定期联网。
- **官网**　新增双语实景楼层导览、带中英文字幕的演示和新版升级提示。单页可离线打开，完整包另含 CLI、MCP、技能和五个实验。
- **升级**　支持 `0.2.0-alpha.1`、`.2`、`.3` 和正式 `0.3.0` 原版直升。回退保留新增个人数据。标为 `0.3.0` 的教学楼预览包请另目录安装。

## 教室 0.3.0 · 2026-12-29

[Download](https://github.com/imjszhang/riemann-hypothesis.science/releases/download/v0.3.0/classroom-0.3.0.tar.gz) · [Upgrade](https://riemann-hypothesis.science/?lang=en#start) · [SHA-256](classroom/SHA256SUMS) · [发行与回退](classroom/README.md)

**Click the orb for another question. Click the bubble to copy it.** Suggestions follow the board, book page, film shot or iPad in view. The new layout keeps one desk and six blackboards in sight. The five experiments now prepare Python dependencies on demand and save a record you can verify. All three previous classroom builds can upgrade directly.

- **教室**　开场故事仍可跳过。智能球旁常驻一句问题，点球换一句，点气泡复制，再粘贴给自己的 AI 助手。短片继续播放。中英文均支持键盘、触控和手动复制。
- **实验**　CLI 和 MCP 共用按需配置的 Python 环境。五个实验保留参数、脚本摘要和输出，按运行编号校验文件。绘图附带中文字体子集。文件校验只说明记录是否一致。
- **官网**　更新教室实景、双语安装说明与离线下载。官网按版本引用校验过的教室包。单独更新网站无需重打包。
- **升级**　原版 `0.2.0-alpha.1`、`.2`、`.3` 可经 Agent 核验、备份后升级。沿用原地址和浏览器配置，回退时保留升级后新增的个人文件。

## 教室 0.2.0-alpha.3 · 2026-12-28 本机发行

The classroom now has one research desk and a floating Agent orb. Choose a prompt for the board, book, film or iPad in front of you and copy it into your agent. The guide works offline. Live controls require a local preview.

- 简化 3D 教室，撤去阶梯座位、成排桌椅和旧讲台。保留六块黑板、东墙书架、后墙放映厅、iPad 和原有开场故事。
- 点智能球可查看六类中英文提示词。阅读时带上书名和页码，放映时带上片名和镜头。打开指南会暂停正在播放的短片，关闭后续播。剪贴板不可用时提供手动复制。
- Agent 单独发出暂停或播放指令时保留当前镜头。改进窄屏操作栏、放映画面和转场，支持触屏、键盘、夜间模式和减少动态效果。
- [本机发行库](classroom/README.md)保留前两版及[校验值](classroom/SHA256SUMS)。本次未更新网站或公开升级渠道。

## 教室 0.2.0-alpha.2 · 2026-12-28 官网发布

The [classroom package](classroom/README.md) includes the bilingual page, CLI and MCP server. The previously distributed 0.2.0-alpha.1 archive remains available for rollback. The [main site](https://riemann-hypothesis.science/) and [backup site](https://imjszhang.github.io/riemann-hypothesis.science/) serve the same verified archive.

- [双站发布](https://github.com/imjszhang/riemann-hypothesis.science/commit/db4050f264a2156c8db50745c84a0c4ad1f2abf2)沿用本机验收过的发行包。首次把恢复原节奏的双语故事、教室和三部短片冻结为独立发行版。下载包自带离线网页，解压可直接阅读。
- 页面、CLI 和 MCP 共用教室版本号。包内清理缺失的命令与文档链接，保留本机控制、实验和短片导出。
- [两版校验值](classroom/SHA256SUMS)与来源快照支持本机核验、重建和回退。已分发的旧包保留原字节。

### 恢复开场故事

Both languages follow the [original story](https://github.com/imjszhang/riemann-hypothesis.science/blob/c0e337738eeab7e94677937eb29902618638b86a/presentation/unified/world-story.js#L23-L32). The captions pause twice as the camera returns to the manuscript, ending with Riemann’s words “very likely.”

- 恢复序幕、七幕和窗前结语。中英文共用原版 38 句字幕的时间点，保留猜数字、叠波和推灯。
- 明确素数幂也有台阶，有限道波只能给出近似，手稿记录的是估算值。第七幕区分 7/8 的范围、完整猜想的证明和后续预印本。
- 调整窄屏手稿特写和灯的标注。跳到推灯结果时能看到波形变化，无 WebGL 时插画中的曲线也随滑块更新。

### 开发记录 · 中英文教室 P4

The Chinese story and guides now use examples from the classroom to explain prime powers, gaps between zeros and the boundary at 7/8. The three films have new Chinese titles, diagram labels and narration. English remains the default.

- 中文故事从台阶的宽窄讲到零点的位置。用 4、8 和 12 区分素数与素数幂，用前三盏灯解释间距，说明移动模型里的灯能看到什么。
- 更新五站、黑板、研究册、看板和三篇导读。改善深色面板按钮的可读性，减少窄屏上数学式的断行。
- 逐镜改写并试听 20 段中文旁白。图表标签支持中文校订，播放器和竖屏导出优先按中文标点换行。详见[本机记录](STATUS.md)。

### 开发记录 · 中英文教室 P3

The English story now follows one question from the gaps between primes to the line of zeros. The guides work through the first two gaps between lamps. All three films pair the spoken explanation with a question or example on screen.

- 开场会解释选 12 或 15 的结果。片尾引文与教室入口分开，读完第七幕注解仍可进入教室。
- 两版的灯都显示与上一盏的高度差。英文导读和研究册用实例区分数值样本、7/8 界与完整猜想。修复窄屏资料表与目录跳转。
- 为三部短片的 20 个镜头分别编写双语标题和旁白。在 3/4 画出假设标记，区分证明范围与核验状态。导出的静帧显示完整图表。详见[本机记录](STATUS.md)。

### 开发记录 · 中英文教室 P2

The English edition now explains the 7/8 bound, prime powers and zero spacings more precisely. Both editions use the same reviewed scripts for narration and subtitles. On phones, the research map shows full labels and keeps the selected topic in view when you switch languages.

- 重写英文故事、阅读提示、研究摘要和旁白，核对数学术语与证据归属。中文同步校订，保留原始研究快照、个人内容和历史验收记录。
- 修复小屏故事注解、黑板和书名排版、关系图截字、切换语言后阅读位置偏移等问题。ζ 函数查看器标明极点，极点处导出值留空。
- 补充单复数、全角标点残留、两版字段与分镜台词的检查。见[翻译维护](presentation/README.md)和[本地验收记录](STATUS.md)。

### 开发记录 · 双语教室

The classroom now opens in English. Switch between `Riemann-Hypothesis.science` and `黎曼猜想.science` from the page or through a connected Agent. Search in either language, follow the same source IDs and choose a language for calculations, narration and film exports. See the [English guide](README.md).

- 首访默认英文。左上角使用 `Riemann-Hypothesis.science` 和 `黎曼猜想.science`。开场、五站、教室、阅读器、短片和 iPad 可就地切换语言。
- 资料库和 Agent 支持双语检索。Agent 可用 `classroom_set_language` 切换页面，离线查询和计算可单独选语言。
- 增加中英文消息、导读、译文与双语旁白校验。Python 讲解、图表、候选更新与本地 MP4 / SRT 导出支持 `--lang`。新增[史料、来源和主张登记的英文对照](research/README.en.md)。见[中文指南](README.zh-CN.md)。

### 开发记录 · 独立教室

- 默认构建和预览直接使用网页资产。静态 HTML 自带数学数表、研究档案、导读和三部短片，可以独立打开。
- 清理旧包实验、原生影片和会话操作在页面、资料库、CLI 与 MCP 中的入口。五个互动工具直接使用教室数据，两个绘图脚本默认读取同一张零点表。
- 原生包工具统一使用 `archive:` 命令。归档版本工具只写 `science-project.json`，教室版本由 `package.json` 独立管理。早期操作手册、原件位置和验收依据收录在[历史归档](docs/archive/open-science/README.md)。原生包及既有验收报告保持原样。

## 历史开发记录 · 统一研究展示与 1.4.0 交付

- **《临界线》开场世界（本地工作树，待预览确认与提交）**：裸地址默认进入由 100 个零点、ψ(x) 与显式公式实时生成的 3D 世界，正面是一颗星与一座石阶，侧面是 100 盏灯、25 座岛城与 100 道波浪长桥；支持拆解重组、推偏零点、昼夜同步、触屏手势，并可经窗户往返教室；带参数的深链跳过开场，无 WebGL2 时沿用原回退。同时修复教室展品点击回调未接入的缺陷（119 项测试通过）。
- 产品基准切换为 Open-Science v1.4.5（`82fe6d4844b3dd3b916e8c8669d7f4aab598345b`）：更新 baseline、导出/benchmark/release 版本校验和预检；1.4.5 新增的 attachment 系列与 scene-video-film 特性在预检中明确报告为“未覆盖”。1.4.0 历史验收保持原身份（100 项测试通过）。
- **3D 教室核心空间索引重构（已合入 `main`，待预览确认与 1.4.5 原生打包）**：以阳光 3D 教室为默认首屏，北墙默认挂出「全景讲义」6 块动态粉笔板并支持「全景讲义 | 旧包原版 | OpenAI 专题」切换；底部收束为单行 5 站空间栏（黑板讲义 / 实验台 / 曲面与证明 / 放映幕 / 书架与续做），全景提供玻璃空间引脚与东墙提示，悬停显示中文光标提示；右侧伴随卡统一为两层结构并与左侧 3D 展品联动，资料库按 4 组收纳全部 39 项；保留 4 幕 2D `story` 视图为「纯文字版」与无 WebGL 自动回退；接入 `story.js`/`story.css` 可复用组件与 `tests/story-presentation.test.mjs`（103 项测试通过，本地构建 45,679,091 字节，SHA-256 `7aaaff85c22a6db413dc54a89b00cec7a2bcd2a7ab7335df688e12f67c86ea53`）。
- **点开后页面现代前端重构（本地工作树，待预览确认与提交）**：新增浏览返回历史栈/面包屑、全屏图片灯箱（`←`/`→`/`Esc`）、浮动提示、一键复制 SHA-256 胶囊与暗松绿代码块；图集改用筛选胶囊+缩略图胶片条+双栏工作台；文档/指南阅读器改用居中 ~72ch 版心与粘性目录；五条 Lean 声明阅读器改为全高无双滚动条舞台；旧包零点实验改为分段切换+读数卡；黑板章节改用 `01`–`06` 编号步进器；数据表支持筛选/精度切换/复制 CSV/点击行联动 3D 游标；外链改为现代引用卡；资料库新增 4 组快捷标签（103 项测试通过，本地构建 45,725,353 字节，SHA-256 `122f718eaef142c63178806d4fe2409f75b337b80246ac9b631815727ee88909`）。
- **“极致平民化”活科学教室升级（本地工作树，待预览确认与提交）**：3D `ζ(s)` 曲面新增红色 `1/2` 临界中轴线、可开关金色 `7/8` 无零区、5 颗真实零点深谷探针与俯视/平视机位；`renderPrimeWaveLab` 新增离线 Web Audio `▶ 听素数节拍`（偏离 `1/2` 会跑调），新增 99 个真实零点间距排斥沙盒（对比泊松与 GUE 曲线）；北墙 6 板直连素数声波、历史推进尺、排斥直方图、量级比喻、3 张真假翻牌与科研发射台；补齐全部 21 幅图中文展签、5 条 Lean 声明中文速览、9 词点击解释浮窗与首屏轻引导条；「书架与续做」升级为 5 张任务卡 + 双模式 AI 指令/命令行生成器（104 项测试通过，3 套 Playwright 共 34 张截图零报错，本地构建 45,773,023 字节，SHA-256 `cf932705bad153049374792a76171a3f9c08eef1c9b98125ca5281507c5c3441`）。
- **纯小白去术语与叙事连贯重写（本地工作树，待预览确认与提交）**：第一层全量改为纯黎曼猜想语言（无“旧包 / 原研究 / N40 / 求根 / 重评估残差”及脚本文件名），精确身份、哈希与 CLI 参数保留在第二层折叠与资料库原始档案分组；新增 `READER_LABELS`、修复返回面包屑 `N40` 泄漏、Board 03 粉笔图改为零点排斥直方图、Board 02 精简模式隐藏工程对比卡，并新增静态 + 实时 DOM 去术语门禁测试（105 项测试通过，3 套 Playwright 校验及排版微瑕复核通过，本地构建 45,776,591 字节，SHA-256 `805e57c03182eb2373ff2ed6752c30094b312b2411cc24e736faebcb3782108e`）。
- **3D 教室空间美学与触感交互升级（本地工作树，待预览确认与提交）**：全景悬浮大胶囊改为 22px 呼吸微光正圆点（悬停展开）并调整微斜 3/4 桌面透视与移动端构图；前排高精度实验仪重塑为胡桃木纹双排高低轨 + 卡尺红宝石 + 实时 3D 读数仪表盘；证明终端换装 1024×640 中文动态屏并补齐第 3 块黄铜台牌；东墙升级纯中文电影感放映幕（卷轴盒/壁灯）与木纹书架（斜靠书/黄铜书立/悬停抽书）；黑板叠加粉笔擦痕噪点，3D 曲面右侧加刻 `0 / 1/2 / 7/8 / 1` 坐标尺；新增展品 360° 阻尼轨道把玩、游标平滑滑动、黑板悬停金框、聚焦柔光聚光灯，以及 **「☀ 暖阳 / ☾ 深夜」** 双氛围切换（`stage-fx.js` 保持 ≤ 35 KB；106 项测试通过，4 套 Playwright 共 43 张截图零报错，本地构建 45,811,920 字节，SHA-256 `422ecde3ed8846c4fcfd7a819c0d0664bd117035cb0a7ffe4dbea95491ecfaa9`）。
- **点开浮窗“互动科普书”重构（本地工作树，待预览确认与提交）**：全部 8 个主要浮窗改为“生活化开场 → 看图指引 + 首屏唯一主动作 → 一句收获 → 折叠进阶与词典”的渐进披露节奏；Board 01 默认从 `K=0` 起步、首屏仅 1 个滑块（无裸露 `σ`/`RMSE`），进阶反例与指标收进可展开卡片；Board 02 改用“排雷地图”并简化 4 个历史节点；Board 03 改用“雨点 vs 陌生人”比喻；双实验台分别用“验算”和“琴弦音高”讲懂；图集筛选胶囊全部中文化；证明终端直接预览 2 条人话声明；书架任务台分 3 档收束（107 项测试通过，4 套 Playwright 全绿，本地构建 45,819,865 字节，SHA-256 `16bd5e168676deb5b17bb873f9bec24bbf2744965fc9065dd97c795eef497d4b`）。
- **零迷茫首屏欢迎卡 + 5 站 3D 实景导游（本地工作树，待预览确认与提交）**：首次进入默认开启极简安静态（`body.first-visit-calm`），收起顶部切换栏、5 站底栏、热点圆点与提示气泡，只留暖阳 3D 教室与居中轻量欢迎卡（`黎曼猜想 · 3D 教室`、`Clay 千禧年大奖难题 · 跨越 167 年的数学谜题`、`3 分钟带我逛懂` / `先看 65 秒动画` / `我自己随便逛`）；点击即启动 5 站平滑运镜 3D 实景导游（`#guidedBar`：为什么重要 → 素数波浪 + 音高/音量桥接卡片 → 3D 地形与 `1/2` 红线 → 人类目前走到哪与 `7/8` 地图 → 还有哪些未知与毕业分流），随时可解锁自由探索并保留右上角 `▶ 3 分钟导游` 入口（108 项测试通过，5 套 Playwright 共 51 张截图零报错，本地构建 45,837,966 字节，SHA-256 `037e2dfe5b6064ede8c890ca2afadef844a536e81ed06deff15dfede8c4d3f82`）。
- **6 项内容缺口与因果桥接重构（本地工作树，待预览确认与提交）**：按零高数小白的连续追问重排 5 站导游因果链：① 第 1 站改停全景、新增“不会立刻破解银行密码”误解澄清且不再中途打断导游；② 第 2 站新增 3 步交互图解卡片 `appendZetaBridgeWidget`（① 欧拉素数打包 → ② 一维数轴扩二维棋盘 → ③ 海拔归 0 深坑 = 零点），直连左侧 3D 山脉；③ 第 3 站为 `renderPrimeWaveLab` 新增一键 **`⚠️ 推偏 1 个零点看看`**（`quickDetune`，无裸露 `σ`），当场体验曲线失控与走音；④ 第 4 站补齐左右对称前提、以双角色卡清晰分隔「外部前沿推进声明 · 本地未复核」（`7/8` 排雷地图 + 独立 Alpöge/Lean 来源）与「本教室亲手复现的小实验」（`√2` 类比 + 前 40 零点 30/60 位误差检验）；⑤ 第 5 站改为 4 步逻辑回放全景图、把原子核排斥收为折叠彩蛋并隐藏重复的「自由逛」按钮；修复 `.zb-tab` 悬停对比度及欢迎卡标题平衡断行（108 项测试通过，5 套 Playwright 共 51 张截图零报错，本地构建 45,853,713 字节，SHA-256 `ff2f2b1c7870d0bf1ff29827e2d5f236430b2e45b303b6443be6b9f47effee2e`）。
- **3D 黎曼科学馆第 1 轮（已改教室布局与活体 3D 装置，本地工作树，待预览确认与提交）**：在中前空桌新增 **① 3D 素数筛子与乌兰星盘岛**（100 颗发光柱，一键筛除 2/3/5/7 倍数留 25 根金色素数柱、变形 3D 阶梯或 1963 乌兰螺旋）与前右桌对称布局 **② 3D 零点音乐竖琴与水晶波浪台**（8 根真实零点黄铜琴弦 + 48 根实时水晶波柱 + 17 颗金色素数珠 + 红色跑偏颤动指示）；升级中央 3D 山脉为 **可拖动的 3D 零点探珠**（撞击 `7/8` 金色玻璃墙触发闪烁弹回）+ **`1859 / 1896 / 1958 / 2026` 3D 历史安全墙切换**（含 1958 变窄蓝楔）；5 站导游改用 **全屏 3D + 底部极简毛玻璃互动任务卡 `#guidedStageCard`**（零滚动、配合离线 Web Audio 琴弦与撞墙音效，开场接住 2026 热点好奇心，结尾配 3 题热点辟谣秒答）（108 项测试通过，5 套 Playwright 共 54 张截图零报错，本地构建 45,896,277 字节，SHA-256 `2abe898c34a13b512cee74e5eb3ced70c598b464fba270054b7c04da0e3c2eae`）。
- **3D 具象化大升级：印字数字墙 + 素数预测公路护栏（本地工作树，待预览确认与提交）**：针对“3D 方块仍抽象、看不出哪个是哪个数”的反馈，彻底具象化核心 3D 装置：① 100 根筛子柱顶面全部印上 **`1–100` 高清数字贴图**（合数沉降打红叉、素数金光亮起）；② 二排右桌新建 **「3D 素数预测公路与护栏」**（含 `10→100万` 路牌与实时中文龙门架牌，直观对比 100 万处真实误差仅 `130`、**黎曼 `1/2` 紧护栏 `±1,000`** 与 **OpenAI `7/8` 宽护栏 `±177,828`（宽出 177 倍，外部声明未复核，≠ 87.5%）** 及红色越界撞墙曲线）；③ 零点音乐竖琴前缘加装 `2, 5, 7, 11…59` 发光素数标尺并移开铭牌、将机位前移至龙门架前方彻底解除遮挡；同步修复 `7/8` 金色按钮选中对比度与手机竖屏取景自适应（108 项测试通过，5 套 Playwright 共 53 张截图零报错，本地构建 45,916,700 字节，SHA-256 `5de8bae624005e72186e128e15d072731ad1ded390c12d9c41bdc292e8b60a8b`）。
- **黎曼星象剧场升级（本地工作树，待预览确认与提交）**：基于 `ca87ec9` 干净恢复白天博物馆原建筑（移除笨重木质展台，包体减重约 24 KB），一键关灯启幕为午夜星象剧场：① 半空悬浮 **2,500 颗发光素数乌兰银河**（`乌兰星河 ↔ 共振光环` 形态切换，输入生日/幸运数字实时质因数分解并射出金色瞄准光束锁定最近「专属守护素数」）；② 中央 3D 零点山脉升起 **5 道直通穹顶的加色光柱 + 3 层同心共振波纹**（和谐翠金 vs 叛徒零点绯红警报，配离线 Web Audio 心跳声波）；③ 保留 **3D 零点探珠撞击 `7/8` 金色护盾** 与 **`1958 / 2026` 历史安全墙切换**（明确区分 OpenAI `>7/8` 与独立 Alpöge/Lean 外部未复核声明）；④ 结尾生成 **「探索者星光纪念卡」**（专属守护素数徽章 + 3 条 2026 热搜辟谣秒答 + 一键亮灯回白天自由逛）；同步修复深夜模式 4 处按钮对比度与自动切换提示气泡遮挡（108 项测试通过，初版 5 套 Playwright 共 52 张零报错，终版重跑星象剧场 9 张复核通过，本地构建 45,892,951 字节，SHA-256 `f4c77287faf398e23c0bc58314d24258abebf35b498a8f329be543b49073cd13`）。
- **“纯文字版”升级为 iPad 大图标风格「2D 版」桌面（本地工作树，待预览确认与提交）**：彻底移除旧的「纯文字版」概念与四幕长图文视图，将副模式与无 WebGL 自动回退视图重塑为 **iPadOS 风格 2D 应用桌面**（暖阳 / 深夜星象双壁纸实时同步）：① 顶部两张毛玻璃实时互动小组件（「2026 热搜 · 1 分钟看懂三件事」分段卡 + 可输入生日/幸运数字锁定守护素数的「素数银河」小组件）；② 中央两排共 **10 枚圆角高光大图标 App**（定制 SVG 图标：素数声波、65 秒短片、7/8 排雷图、真假翻牌、零点排斥、60 位验算台、百点音阶尺、经典图集、计算机证明、AI 小实验），点击直接以居中大窗弹出对应互动实验室与阅读器，严格高于顶栏与 Dock；③ 底部悬浮玻璃 Dock（3D 教室 / 星象剧场 / 全部资料 39 / 科学边界），在 `1440×900` 桌面端实现 **一屏零滚动零遮挡**（`dockGapPx: 92px`），手机端 `390×844` 自适应为 3 列图标且保留 `✦ 3D 教室` 返回入口（109 项测试通过，4 套 Playwright 共 40 张截图零报错，本地构建 45,922,887 字节，SHA-256 `4313ba6beaf4c8840066ae3bdc549a339c1481f58c9ba3d1b1704bea732c8ddf`）。
- **全站展示层“内部文字”彻底清理（本地工作树，待预览确认与提交）**：统一清理 3D 教室、5 幕星象剧场、iPad 风格 2D 桌面、资料库 39 项及各互动弹窗中残留的工程、打包与开发日志文案（移除 `v0.2.0-alpha.1`、`构建 ca87ec9（开发中）`、`本包 / 旧包 / 原包 / 随包 / 包内`、`原研究 / 原作者 / 历史快照 / 源码快照`、`本包实作 / 继承基线 / 核查归档 / 过程与溯源`、`3344da59`、`固定提交`、`上游主稿`、`求根 / 剩余值 / not-run / dps` 及 `原始档案 / 全包内容` 等），全部改为面向普通读者的自然中文并完整保留科学边界（`7/8` 线不含在内、不证明定理、未重跑证明检查器、两线独立）；新增实时 DOM 18 视图扫描脚本验证 **0 命中**（109 项测试通过，3 套 Playwright 全绿，本地构建 45,922,220 字节，SHA-256 `e72c6ed82eb6aaed9afe7fd9e548bbf93fe055b39c144c2c021430390e1692dc`）。
- **Apple / iPadOS 26 Liquid Glass「2D 版」桌面精修（本地工作树，待预览确认与提交）**：将「2D 版」桌面升级为更地道的 Apple / iPadOS 26 Liquid Glass 风格——丝绸极光浅色与钴紫星夜深色双壁纸、100% SF Pro / PingFang SC 无衬线排版、无框悬浮玻璃顶栏胶囊、Continuous 超椭圆 `#ipadSquircleClip` 大图标与立体多层 SVG 图形（静止仅保留单行标签，副标题转为悬停提示气泡）、Apple News 风格 `2026 热搜速懂` 与深空天文风格 `专属守护素数` 双实时小组件、标志性 `搜索全部 39 项资料` Spotlight 胶囊以及 `2 | 2` 分隔纯图标悬浮玻璃 Dock；精修星座徽标避让、悬停气泡高度与手机端连续 3 列网格（`3+3+3+1`）。终版构建 `45,928,376` 字节，SHA-256 `7a55305db8b9448b9bd5618614b78ea5a6ca76f559ba62f56442dc56951bf93e`（109 项测试通过，`validate` 通过，终版 `verify-ipad-2d` 10 张截图零报错、`scrollH: 900`、`dockGapPx: 168px`；精修前构建已通过 `verify-clean-copy` 18 视图 0 命中与 `verify-planetarium` 9 张截图）。
- **基于 GitHub 开源标杆调研的 iPadOS 26 / macOS Tahoe Liquid Glass 视觉重构（本地工作树，待预览确认与提交）**：调研 `0kzh/glisse`（2,605★）、`rdev/liquid-glass-react`（6,991★）、`lucasromerodb/liquid-glass-effect-macos`（835★）、`dashersw/macos-dock-in-css`、`PuruVJ/macos-web`（2,697★）与 `Renovamen/playground-macos`（3,506★），提炼 100% 离线 CSS + SVG 方案重塑「2D 版」桌面：① 浅/深双套雕塑感 Liquid-Silk 离线矢量壁纸与纯白带微投影 iPadOS 图标标签；② 40px 原生感状态栏（实时时间/日期 + 控制中心双胶囊）；③ 双层次 `regular`/`clear` 玻璃语义、135° 方向高光边框与指针跟随径向光泽（`--lg-x`/`--lg-y`）；④ 同心圆角与滑块动画分段控件（`--seg-idx`）；⑤ **三材质 Apple HIG 大图标体系**（陶瓷白：7/8 排雷图、百点音阶尺、Photos 风经典图集 / 曜石黑：素数声波、60位验算台、计算机证明 / 宝石与 Apple Intelligence 虹彩：65秒短片、真假翻牌、零点排斥、AI 小实验）；⑥ Dock `s²(3 - 2s)` 平滑放大曲线与底部圆点指示；并补上星座左侧渐变遮罩消除文字交叉。终版构建 `45,947,534` 字节，SHA-256 `9be832ac1a39d8401348299089057d975fcf1e20b7498f72a2e26f6f6092e96a`（109 项测试通过，`validate` 通过，终版 `verify-ipad-2d` 10 张截图零报错、`scrollH: 900`、`dockGapPx: 219px`；重构初版已通过 `verify-clean-copy` 18 视图 0 命中与 `verify-planetarium` 9 张截图）。
- **3D ↔ 2D「拿起 iPad / 放下 iPad」双层空间转场与微音效（本地工作树，待预览确认与提交）**：将 3D 教室与 2D 桌面切换改为真实物理透视双层转场——**3D → 2D 拿起**（`720ms`）：底层 3D 教室轻虚化退景深，真实 2D 桌面裹在带金属倒角、顶部前置镜头与扫光反光的深空黑钛金属 iPad Pro 边框壳中从底部平放姿态抬升立正，满屏瞬间融出边框；**2D → 3D 放下**（`640ms`）：实时 2D 桌面收拢出边框并向前倾倒沉降，背后 3D 教室同步由模糊恢复清晰（亦衔接星象剧场）；配套离线 Web Audio 轻音效（空气掠声 + 唤醒泛音 / 落桌轻响），更新悬停提示文案（保留按钮可见字样 `2D 版`），兼容快速连点取消、`?view=2d` 直达、无 WebGL 回退、手机竖屏与 `prefers-reduced-motion`。终版构建 `45,963,211` 字节，SHA-256 `3a7cf09520bdaf89292d9ae246d4ef357c23b51178831cacce222084b4abca2d`（109 项测试通过，`validate` 通过，3 套 Playwright 全绿：`verify-ipad-2d` 12 张含拿起/放下中帧、`verify-clean-copy` 18 视图 0 命中、`verify-planetarium` 9 张，零报错）。
- **2D 版常驻深空黑钛金属 iPad Pro 边框 + 彻底消除切换闪屏（本地工作树，待预览确认与提交）**：重构 `#presentation-story` 为常驻实体 `.ipad-device` 机身壳（倒角钛金属外框、侧边电源/音量键、顶部 13px 黑边横屏前置镜头与蓝光镜片、底部 Home 指示条及工作室环境暗角衬底）；将壁纸与 Dock 改为 `.ipad-screen` 内 `position: absolute` + `overflow: clip`（彻底消除层级重挂载与移动端滚动拖移），并以 `is-ipad-prep-pickup` 预置隐藏、双帧 WebGL 预绘、`animationend` 事件同步及“先隐藏再清类”时序根除拿起/放下起止闪屏；同步为手机端顶部状态栏补上磨砂衬底避免滚动透字。终版构建 `45,965,365` 字节，SHA-256 `49a976921efe7622364e8b2959156ba09a0bcd92e04f93db2f7f76274c12bc2f`（109 项测试通过，`validate` 通过，终版 `verify-ipad-2d` 12 张截图零报错、`persistentBezel` 通过、`scrollH: 900`、`dockGapPx: 180px`；同批架构构建已通过 `verify-clean-copy` 18 视图 0 命中与 `verify-planetarium` 9 张截图）。
- **Three.js 3D 实体 iPad Pro + WebGL2 光学液态玻璃与动态小组件升级（本地工作树，待预览确认与提交）**：① 3D 教室右前橡木桌（`X=2.68, Y=0.863, Z=4.56`）新增带 Smart Folio 支撑架、19.5° 倾角亮屏、金属倒角框、前置镜头与平放珍珠白 Apple Pencil 的实体 iPad Pro（与左前桌高精度实验仪对称），支持悬停浮起、点击拿起与 `setIpadPropState('desk'|'pickup'|'held'|'putdown')` 弧线飞动及氛围调光；② 2D 版底层接入 100% 离线 WebGL2 GLSL 300 es 流动丝绸壁纸 + 真实 Snell 折射 + RGB 色散 + 135° 高光边缘（`mountLiquidGlassWebGL`，基于布局坐标 `offsetParent` 与 `clientWidth/clientHeight` 免疫 3D 透视/缩放变换，无 WebGL2 静默回退 SVG）；③ 顶部双小组件新增随 3 标签切换的 `ipad-mini-wave` 谐波/临界带扫描/证明链画布与带金色雷达锁定的 `ipad-mini-galaxy` 星空画布，并加轻手持 3D 视差（`--ipad-rx`/`--ipad-ry`）与从图标中心弹开的 iPadOS 磨砂应用窗（`z-index: 34`）。终版构建 `46,004,774` 字节，SHA-256 `7d3a8e66e781ce61d1ef6efcc4059bef293384dda71951472ec0403b6f3c6a61`（109 项测试通过，`validate` 通过，3 套 Playwright 全绿：`verify-ipad-2d` 12 张、`scrollH: 900`、`dockGapPx: 157px`、`verify-clean-copy` 18 视图 0 命中、`verify-planetarium` 9 张，零报错）。
- **Apple 官网级「低饱和冰川银白 + 深空石墨黑」配色重构（本地工作树，待预览确认与提交）**：全面移除高饱和蓝紫/粉红与左右卡片撞色割裂：① WebGL2 着色器与离线 SVG 双壁纸重构为日间冰川银白+香槟珍珠丝绸、夜间深空石墨黑+克制钢蓝与暖金星光（双色星尘）；② 左右双小组件、Spotlight 胶囊与 Dock 统一光影材质（日间雾白玻璃配深墨字 `#141923` 与 `#0071E3` Apple 蓝，夜间中性石墨玻璃配银白字），守护素数星座画布支持日/夜自适应着色；③ 2D 模式下 `#focusDrawer.is-theater` 与 `#catalogDrawer` 覆写为净白磨砂窗，外围衬底改为浅灰影棚（日）/ 深空石墨（夜）；④ 同步更新 3D 教室桌上 iPad Pro 屏显贴图为低饱和冰川银白并轻降自发光。终版构建 `46,008,479` 字节，SHA-256 `a198d9d065563fcd08cf2c280fa7eb987af9e9d157ac9dda783e431492d57eac`（109 项测试通过，`validate` 通过，3 套 Playwright 全绿：`verify-ipad-2d` 12 张、`scrollH: 900`、`dockGapPx: 157px`、`verify-clean-copy` 18 视图 0 命中、`verify-planetarium` 9 张，零报错）。
- **iPad 2D 版升级为 Apple Today / VisionOS 活体大卡片画廊（本地工作树，待预览确认与提交）**：彻底告别“5×2 手机小图标”，保持「冰川银白 + 深空石墨黑」WebGL2 液态玻璃体系：① 新增 `createTodayHeroCanvas(kind, getNight)` 为前 4 张精选展卡（`素数声波`、`65秒短片`、`7/8 排雷图`、`真假翻牌`）渲染日/夜自适应实时动态封面（`1/2` 谐波与阶梯、影院脉动播放键、琥珀斜线扫描 `>7/8` 排雷图、悬浮分层翻牌），兼顾 `prefers-reduced-motion` 与无 WebGL2；② 其余 6 项（`零点排斥`、`60位验算台`、`百点音阶尺`、`经典图集`、`计算机证明`、`AI 小实验`）升级为 `3×2` 横式 Bento 磨砂展卡（左超椭圆徽标 + 标题 + 一句导语 + 右箭）；③ 全部 10 张卡片支持 VisionOS 式 3D 鼠标倾仰（`--card-rx`/`--card-ry`）与指针高光，移动端自适应为 `2×2` 大封面 + 单列 Bento；④ 同步更新 3D 教室桌上 iPad Pro 屏显贴图匹配新画廊版式，并微调无 WebGL 提示横幅与底部留白避免触碰 Dock 红标。终版构建 `46,025,181` 字节，SHA-256 `b733d51a8c51af316ee12989ef2390ba19134ca89221d429ce114dae9ab2a6ed`（109 项测试通过，`validate` 通过，终版 `verify-ipad-2d` 12 张全绿、`scrollH: 900`、`dockGapPx: 128px`；同批架构构建已通过 `verify-clean-copy` 18 视图 0 命中与 `verify-planetarium` 9 张，零报错）。
- **2D iPad 版切换为「Awwwards Editorial 精装画册」统一配色体系（本地工作树，待预览确认与提交）**：按用户选定方案将 2D 桌面与弹窗全面统一到与暖阳/深夜 3D 教室同源的 5 色出版体系（日间暖象牙纸白 `#F4F0E8` × 炭松墨 `#17221C` × 深松绿 `#1E463A` × 赤陶红 `#B83B28` × 拉丝黄铜 `#A67524`；夜间午夜黑板松绿 `#0B120F`/`#111C17` × 暖黄铜阅读灯柔光 × 象牙/黄铜星尘），清除彩虹/高饱和霓虹色：① WebGL2 着色器与离线 SVG 双壁纸重构为亚麻宣纸/黑板松绿光学玻璃；② 全部 4 张活体 Hero 封面、`ipad-mini-wave`、`ipad-mini-galaxy` 及 6 枚 Bento + 4 枚 Dock 双色版画 SVG 图标统一收束至上述 5 色（左上徽标改为衬线 `ζ`，标题与守护素数采用衬线排版）；③ `body.mode-story` 弹窗与资料库恢复暖象牙玻璃，与 3D 教室及 2D iPad 浑然一体；④ 同步更新 3D 教室桌上 iPad Pro 屏显贴图。终版构建 `46,021,568` 字节，SHA-256 `abf3bc24994ea88d8fcbe0ea64470de3f84b0b5dba7ae5245ec26cfd4862dafe`（109 项测试通过，`validate` 通过，3 套 Playwright 全绿：`verify-ipad-2d` 12 张、`scrollH: 900`、`dockGapPx: 127px`、`verify-clean-copy` 18 视图 0 命中、`verify-planetarium` 9 张，零报错）。
- **零文字 3D 迷你 iPad 入口 + 实时虚化 3D 教室背景 + iPad 内置 Three.js 3D 雕塑展台（本地工作树，待预览确认与提交）**：彻底告别杂乱 10 卡片桌面与「2D 版」文字按钮：① 教室右上角 `#switchToEditorial` 替换为零文字 3D 倾斜钛金属迷你 iPad Pro 按钮（悬停 `拿起桌上的 iPad`），同步新增桌前空间圆点 `pin-desk-ipad`，拿起时平板独立飞离、Smart Folio 支架与珍珠白 Apple Pencil 保留在橡木桌上；② 拿起后底层 3D 教室保持显示并以浅景深柔焦（`blur(9px)`）透出、自动降频至 ~12 fps（切换暖阳/深夜立即强刷同步），隐藏教室 HUD（含 `#spatialRail`），点击边框外虚化教室即可顺畅放下；③ iPad 框内重构为极简 3 层瑞士编辑排版 + **实时透明 Three.js 3D 雕塑画布**（复用全局离线 `THREE` + `PMREMGenerator` 工作室环境反射光，5 幕一屏一雕塑：素数声波丝带 / 临界带玻璃棱柱与 `>7/8` 楔块 / 双轨黄铜调音叉与排斥晶格 / 860 星乌兰星环金光锁定 / 精装典籍与黄铜星盘环；无 WebGL 静默回退矢量图），底部收束为单行 5 幕章节轨 + `全部资料 39`；④ 修复 `overflow: clip` 防自动滚动偏移、全局 `button:hover` 覆写与移动端隐藏放下按钮的残留规则。终版构建 `45,979,695` 字节（较上轮减重约 42 KB），SHA-256 `5235a6e621a8d53de07bc644a89b3042b62ca0ec4627cc6d746a769a8b50ea43`（109 项测试通过，`validate` 通过，3 套 Playwright 全绿：`verify-ipad-2d` 13 张、`verify-clean-copy` 22 视图 0 命中、`verify-planetarium` 9 张，零报错）。
- **光学折射 / 流光 Shader 3D 装置 ＋ 美术馆精装图录排版升级（本地工作树，待预览确认与提交）**：对标 Lusion / Igloo Inc. / 京都精装图录审美，100% 离线榨干内置 Three.js r160 能力（仅改 `story.js`、`story.css`）：① **全屏 3D 光学舞台**（`1286×822`，指针跨屏拖拽旋转、512×256 程序化工作室反射贴图、鼠标跟随高光主光源、130 颗自定义 GLSL 飘浮微尘粒子与悬空光晕）；② **5 幕光学/Shader 雕塑全面升维**：`01 素数声波`（GLSL 实时流动谐波丝带与 Fresnel 边缘辉光 + 虹彩玻璃管 `1/2` 红轴 + 陀螺共鸣球）、`02 热搜真相`（`transmission` + `iridescence` 物理折射水晶棱柱 + 不透明熔金 `>7/8` 楔块清晰折射显现 + `7/8` 黄铜虚刻度 + 双校准环）、`03 亲手实验`（瑞士天文圆环双轨游标 + 物理透镜 + 11 颗靠近泛金光排斥的虹彩晶体）、`04 守护素数`（2,200 星 GLSL 呼吸乌兰星云 + 黄金螺旋丝线 + 双浑天仪环 + 体积感金光锁定锥）、`05 典籍续做`（真正拱起曲面书页 + 3D 挤出倒角黄铜符号雕塑 + 三重星盘环）；③ **美术馆精装图录排版**：巨幅淡水印章节号（`01`–`05`）与数学标（`ζ(s)` / `Re = ½` / `Δt` / `p ∈ ℙ` / `∞`）、发丝线拉丁坐标眉标、高反差衬线大标题遮罩逐行浮现动效、以及第 03/05 幕无框罗马序号（`I/II/III`）发丝底线目录。终版构建 `45,998,907` 字节，SHA-256 `288531c076811215e31944ea90c0ab6b3fc07203e37a23856616bb473631f979`（已随 `9f67da6` 提交推送）。
- **纯小白最后一公里打磨（本地工作树，待预览确认与提交）**：按 `9f67da6` 后全链路小白体检清单一次性修复全部 9 项卡点：① **「计算机怎么验证明」默认展开 5 条中文人话卡**，将全英文原版交互阅读器与 Lean 代码收进折叠区；② **「素数声波」默认停在 `K=10` 并把 `▶ 听素数节拍` / `⚠️ 推偏 1 个零点看看` 提到图表上方首屏**，精简图例去掉裸露 `ψ(x)`；③ **移动端 `390px` 底部章节轨全部可见**（`声波 / 真相 / 实验 / 素数 / 典籍 ｜ 资料 39`，零截断零横溢）；④ **第 02 幕 3D 棱柱顶部补齐 `0 / 1/2 / >7/8 / 1` 高清悬浮角标**（随 Tab 放大高亮、间距无遮挡）；⑤ **重绘第 05 幕 3D 黄铜 `ζ` 标准斜体衬线轮廓**（带顶部左撇横钩与右下收勾）；⑥ 放大 3D 迷你 iPad 按钮并加两次轻呼吸扫光（更新桌前圆点为 `拿起桌上的 iPad`）、修正 `7/8 排雷图` 为 `占右半边 1/4（25%）` 与大白话坐标轴、提高星象剧场深夜未选卡副标题对比度、中文化眉标与 `拖拽旋转 · 滚轮翻页` 提示并顺手括注 `非平凡零点` / `Lean`。终版构建 `46,002,787` 字节，SHA-256 `342a2c515de42fa0022875825a377ffd768ad043d09c0af6f3179bd92cd56c5c`（109 项测试通过，`validate` 通过，3 套 Playwright 全绿：`verify-ipad-2d` 13 张、`verify-clean-copy` 22 视图 0 命中、`verify-planetarium` 9 张，零报错）。
- **iPad 3D 雕塑展台全宽度多端响应式适配（本地工作树，待预览确认与提交）**：仅改 `presentation/unified/{story.js,story.css}`，彻底消除窄桌面断点错位、3D 视锥裁切、手机竖屏叠字与矮屏拥挤：① **容器感知统一断点**（`syncLayoutClasses` 由 `.ipad-screen` 尺寸与宽高比同步切换 `is-stacked` / `is-compact-w` / `is-short-h` / `is-mid-rail` / `is-phone-rail`）；② **解析式安全框 3D 相机取景**（`getSafeBox` 实测顶栏/文案/底轨安全区域，`cameraZ=6.6` 与 `camera.position.y=0` 精确反算 `pivotBaseX`/`pivotBaseY`/`baseScale`，并监听 `window resize`）；③ **三档底部章节轨**（宽屏带序号全称 / 中屏 `560–879px` 去序号保留全称 / 手机 `<560px` 短标签）；④ **矮屏纵向节奏收紧 + 竖屏上下分区隔离**（`margin-top: var(--ip-stack-stage-h)` 彻底杜绝高章节文字侵入 3D 雕塑）。终版构建 `46,009,888` 字节，SHA-256 `82bb9172df00a2daa5fa6076f78ff08eb0f7e9f14b8d04e4981f0d081260e603`（109 项测试通过，`validate` 通过，3 套 Playwright 全绿 + 8 视口 × 4 幕共 32 组矩阵、5 步动态缩放与 4 视口虚化教室叠加实测零真实重叠、最小文字-底轨净空 `28px`、零报错，截图归档于 `.local/acceptance/ipad-responsive-matrix/`）。
- **iPad 3D 展台「建筑石材展台 + 体积聚光束画廊」升级（参考 `mesh3d.gallery` 的 *The Extraordinary Lab* × *Status Co.* × *Bricelab*，方案 A，本地工作树，待预览与提交）**：仅改 `presentation/unified/{story.js,story.css}`，100% 离线 Three.js r160：① **双层建筑阶梯圆台（Plinth）**：拉丝黄铜边环 + 24 枚钟表刻度 + 自定义 GLSL 章节色内嵌发光凹环 + 径向渐隐微刻展厅地坪（无硬边）；竖屏堆叠态轻仰角 `0.34 rad` 露出台面与刻度；② **自定义 GLSL 顶射体积聚光束**：Fresnel 柔和衰减、微尘 shimmer 与切幕呼吸；③ **昼夜高反差材质升级**：日间暖石灰采光展厅（`#EEEAE1 → #DCD5C7`）配高反差烟熏松绿折射玻璃与暗铜棱线，夜间深曜石暗厅（`#101518 → #050709`）配标志性暖象牙哑光石材圆台与香槟金聚光束；④ **展台阻尼轻转（`±28.8°`）+ 雕塑微距浮升切幕**、展位四角发丝线准星（`top: 96px` 避让无 WebGL 提示）与底轨 `2px` 进度条。终版构建 `46,020,534` 字节，SHA-256 `9d8782ea6110008412c6728b768666124f0e9b7b24e172cd09b734f3a395eff5`（109 项测试通过，`validate` 通过，初版 `46,020,475` 字节已通过全部 4 套 Playwright，终版已通过 `verify-ipad-2d` 13 张 + `verify-ipad-responsive` 32 组矩阵/5 步缩放/4 视口叠加全绿，归档于 `.local/acceptance/ipad-plinth-gallery/`）。
- **3D 教室控制台底部收拢与 iPad 双向空间联动（本地工作树，待预览与提交）**：仅改 `presentation/unified/{page.html,app.js}`，实现 3D 教室与 iPad 端像素级同源 HUD：① **极简顶栏**：清空顶中 `#boardDeckSwitch`、隐藏右侧 `#eastWallCue`，右上角仅保留 1 枚与 iPad 同款的 `38×38px` 圆形 `☀/☾` 主题钮，左上角换装同源圆角方标 `ζ`；② **底部一体化三段式毛玻璃胶囊底栏 + `2px` 滑动黄铜进度条**（`3D 迷你 iPad` ｜ `01–05` 站点 ｜ `✦ 导游` `全部资料 39`），黑板切换副条仅在 `01 入门黑板` 站浮于底栏上方；昼夜配色与三档响应式（宽屏/`≤1120px`/`≤680px`）均与 iPad 对齐；首屏安静欢迎态与导游态仅在角落保留迷你 iPad 入口（不挡卡片）；③ **双向联动**：`02 实验台 → iPad 03`、`03 地形证明 / 7/8 黑板 → iPad 02`、`05 书架 → iPad 05`，放下 iPad 时 3D 教室自动平滑推镜至对应展位并同步底栏与进度条。终版构建 `46,026,582` 字节，SHA-256 `6981a10a7167f429674584e17bd495b3be2abcdde46821cb0c93d5f1b591fa3c`（109 项测试通过，`validate` 通过，全部 5 套 Playwright 全绿含 `verify-classroom-dock` 8 张截图，归档于 `.local/acceptance/classroom-unified-dock/`）。
- **教室原生「黑板松绿 × 拉丝黄铜」空间控制台 + 右下角第一人称实体 iPad Pro（方案 A，已随 `9a1c065` 推送 `origin/main`）**：仅改 `presentation/unified/{scene.js,page.html,app.js}`，彻底去掉“网页白胶囊”和底栏里重复的卡通小平板图标：① **场景唯一实体 iPad**：在 `scene.js` 隐藏远处课桌上的重复平板（并移出射线点击组），将 `#switchToEditorial` 独立塑造成右下角前景斜搁的深空黑钛金属 iPad Pro（`184×128px`、顶部珍珠白 Apple Pencil、真实俯仰透视与桌影，悬停抬起浮现 `点击拿起 iPad`，点击直接拿起；手机 `390×844` 自动移至 `top: 54px; right: 10px` 零遮挡）；② **实时预览画布**：内嵌 `<canvas id="deskIpadPreviewCanvas">`（零 DOM 文本）随 3D 展位（声波/棱柱/游标/典籍）与昼夜氛围实时重绘；③ **教室同材质空间控制台**：顶栏、底左静谧工具（`✦ 星象剧场` / `资料 39`）、底中 5 站紧凑标尺（`421px` 宽）及黑板副条统一改用教室黑板深松绿磨砂（`rgba(20,42,33,.84)`）+ `1px` 拉丝黄铜边线 + 暖粉笔白字。终版构建 `46,033,866` 字节，SHA-256 `08b56c7c40566781a937347f99cef54366d447254d12150258821453b8679e76`（109 项测试通过，`validate` 通过，初版 `46,033,857` 字节通过全部 5 套 Playwright，手机端位置微调后的终版复跑 `verify-classroom-dock` 8 张全绿零重叠）。
- **统一品牌名 `黎曼猜想.science` + 首屏欢迎铭牌教室原生化（本地工作树，待预览与提交）**：仅改 `presentation/unified/{page.html,app.js,story.js}` 与 `tests/story-presentation.test.mjs`：① 页面 `<title>`、3D 教室左上标牌、iPad 顶栏字标统一为 **`黎曼猜想.science`**（不再叫 `黎曼猜想 · 3D 教室`）；② 将违和的亮白首屏营销大框 `#welcomeRibbon` 重塑为与教室黑板和桌前铭牌同材质的 **「黑板松绿 × 拉丝黄铜」博物馆欢迎铭牌**（`min(500px)` 紧凑尺寸、拉丝黄铜渐变主按钮 `✦ 3 分钟星象之旅` + `▶ 65 秒动画` + `自己逛`，精简文案为 `1859 — 2026 · 跨越 167 年的素数之谜`）。终版构建 `46,033,988` 字节，SHA-256 `0c264c27c37c3fbdbfc954c2bd49f17a7a4225b7954262e91e2af195ba6b45e2`（109 项测试通过，`validate` 通过，全部 5 套 Playwright 全绿零报错）。
- **iPad 平面版「田野笔记画廊」工艺升级（本地工作树，待预览与提交）**：借鉴 MengTo/sylva 的实现思路（不复用其代码、设计或素材，全部原创），仅改 `presentation/unified/{story.js,story.css,app.js}`：底部章节轨改为**顶部悬浮 Dock**（黄铜 `ζ` 标、细线图标、弹簧邻近放大向下生长、键盘聚焦放大、当前章节穿纸色、黄铜火花 + 3D 测绘脉冲、指针转向黄铜描边高光，无 `backdrop-filter`）；**夹层景深**（背景光池 → 右侧田野笔记卡 → 透明 3D 画布 → 左侧轻体编辑排版 → Dock）与全局分层视差、逐字标题 / 卡片裁切扫描线入场；**`--u` 设计帧等比缩放**与纵向单列；3D 展台新增**空气透视雾**、种子化实例化**音叉草甸**（指针拨开、脉冲梳理）与花粉轨迹；左侧每章两项大号统计；桌面实体 iPad 预览同步新构图。构建 `46,080,329` 字节，SHA-256 `b7bf663cb3cd2a19149e9da76a6eb2cde78b7c829b7948f35c5167fe0c1e1905`（109 项测试通过，`validate` 通过，4 套 Playwright 全绿 + 8 视口 × 5 章 41 组版式矩阵 0 问题，帧率 60.1 fps 与基线持平）。
- **全站平面内容统一为「田野笔记」设计系统（方案 A，本地工作树，待预览与提交）**：仅改 `presentation/unified/{page.html,story.js,app.js,story.css}`，消除 3D 教室右侧面板/资料库与 iPad 平面版的视觉与交互割裂：① **`#focusDrawer` 与 `#catalogDrawer` 升级为同源 `.fn-sheet`**：暖纸底（日 `#FBF9F4` / 夜 `#F2EEE4` 配黄铜环境晕光）、带黄铜圆点的左侧竖排书脊（`讲义 · 0N` / `实验 · 02` / `地形 · 03` / `放映 · 04` / `书架 · 05` / `典籍 · 05` / `典藏 · 39`）、无框圆点眉标 + 轻体大标题（`font-weight: 300`）、圆形 SVG 放大/关闭钮、随指针转向的黄铜描边高光与阶梯扫描线入场；② **iPad 内打开不跳出钛金属边框**：打开详情或资料库时锁定边框倾斜并实测 `.ipad-screen` 边界（`--ip-scr-*`），同心内嵌在屏幕内并显示 `← 回到 0N 章节` 返回条；③ **内页组件去方框统一**：分段切换/筛选器改为细线胶囊配松绿实心选中、读数改为轻体大数字与发丝横线、滑块改细轨圆钮、资料库/书架/任务卡改为发丝底线悬停微移列表（修复实验类 `kind: 'experiment'` 书脊归类与 `.dir-group-title` 左对齐）。构建 `46,106,341` 字节，SHA-256 `4bbd25b6b24ba8e9564e7a67ba1e8f76543be9c8aee36efe8c11a6fef902c104`（109 项测试通过，`validate` 通过，`verify-unified-sheets`、`verify-classroom-dock`、`verify-ipad-2d`、`verify-clean-copy`、`verify-planetarium`、`shoot-sylva` 全绿零报错，帧率 60.3 fps）。
- **3D 教室与 iPad 全链路三层统一（本地工作树，待预览与提交）**：仅改 `presentation/unified/{page.html,story.js,app.js,story.css,scene.js,stage-fx.js}`，彻底消除两套视图之间的脱节：① **统一 5 章主轴 + 顶部居中悬浮 Dock**：取消“家具名 vs 故事名”分裂，全站 1:1 对齐 **`01 声波 / 02 真相 / 03 实验 / 04 素数 / 05 典籍`**（`04 素数` 直连 3D 星象剧场）；3D 教室复用与 iPad 同位置、同图标、同纸色激活态、弹簧放大、黄铜描边高光及点击火花动效的顶部悬浮 Dock，移除旧底部 5 站栏与左下角散落工具栏；② **双向状态与展页无缝接力**：章节 `01–05`、守护素数输入值（`userLuckyResult` ↔ `storyDriver.setPrimeNumber`/`onPrimeChange`）与当前打开的田野笔记页双向接力（教室侧栏新增 `#openInIpadBtn`、右上新增 `#topIpadToggle`，拿起 iPad 自动把正在看的笔记/资料库带入钛金属边框内）；书脊编号同步统一为 `声波 · 01 / 真相 · 02 / 实验 · 03 / 典籍 · 05 / 典藏 · 39`；③ **3D 教室光色「现代数学美术馆」重调**：不重做模型，调校 `classroom.glb` 材质（石灰岩象牙墙 `#EDE8DE`、浅欧橡木/烟熏胡桃、浅磨石地、深松绿绒布椅、柔暖洗墙灯）与程序化木纹、HDR IBL 反射贴图。修复 `data-chapter` 选择器重名冲突、`body.mode-classroom:not(.mode-story)` 叠加定位及 `390px` 手机小 iPad 避让底栏。构建 `46,128,920` 字节，SHA-256 `e40a7c94bbebdf7a43bb1b65cd896e9a505e0b2f07998ccd019ff6aae807d4b4`（`stage-fx.js` 35,658 字节符合预算，109 项测试通过，`validate` 通过，全部 7 套 Playwright 验证全绿零报错，帧率 60.3–60.4 fps）。

- 冻结研究数据与历史参考素材纳入仓库 `data/`（127 份旧教室档案、38 份 N20/N40 实算文件与 89.525 秒原生短片，通过 `.gitattributes` `data/** -text` 锁定跨平台字节与 SHA-256），新增跨平台 `npm run presentation:build:local` 与 `npm run preview`，并修复 Node 22 流中止 `AbortError` 及 Windows 路径/换行 CI 兼容性（95 项测试通过）。
- 3D 教室默认首屏黑板墙设为 6 块粉笔手绘「入门导览」（零弹窗入场轻描动效，直连零基础指南、实验台、东墙书架/放映幕与 Fork 指引），东墙放映幕点击即自动循环播放（含浏览器自动播放受限时的静音循环与一键开声恢复）。
- 新增面向零高数基础读者的学习研究配套库：3 份入门与 Open-Science 互动研究指引、按“零基础 / 进阶 / 前沿”分级的书籍/公开视频课程/经典与前沿论文索引，以及 2 份新手 Python 探索脚本模板（`explore_prime_waves.py`、`explore_critical_strip_map.py`）。
- 展示层三层解耦：抽离无展示字段的语义目录编译（`catalog-resources.mjs`），新增 `HostBridge`、`window.PresentationApp` 控制 API、URL 深链与父窗口受控 `postMessage`，起草上游宿主内置提案 `upstream/contributions/presentation-host-rfc.md`（草案，未向上游提交）。
- 教室成为默认展示入口，加入与内容索引相连的空间标牌及资料阅读层；保留阅读模式，修复返回3D的状态提示。原生产物更新至v5，新包导入验收通过；旧包、历史和原影片保留。
- 补充89.525秒原生Research explanation Film；完整导出时显式包含影片，生成新包并完成只读导入、横竖屏播放及1,798项完整性核对。保留旧包和报告，唯一presentation.html内容不变。详见`research/film/README.md`。

- 将原六章、21图、证明阅读器、交互及N20/N40真实实验整合进唯一当前 `presentation.html`；专题分别归因，历史页面保留。
- 引入专题目录、输入适配器、资源来源与内容覆盖记录；实测无计算的八章节阅读专题扩展、离线与窄屏。
- 真实Notebook构建并沿用展示产物更新到v3；最终新包已原生导出、再导入，115项产品内检查和1,156项完整性检查通过。
- 保留首包来源提示失败记录，经原生重启内核和完整重建修正；未重新执行数学证明、未公开发行。

- 依据固定 v1.4.0 源码区分 Git、Session、原生包及包外发行材料，明确 Notebook 支持文件无需全部注册为 Artifact。
- 固化主要产物显式 MIME、真实 producer、版本与实际预览的项目约定；区分上游可选字段与项目要求。
- 更新 N20→N40 已完成事实、MIME 修正及包身份；历史验收继续绑定 `0fc99e3803e58d043c094baebc68a6063fcd30a8`，不声称本次文档已进入旧包。

## 0.2.0-alpha.1 — Research presentation implementation（历史开发记录）

- 引入通用研究展示内容与独立教室实现，自包含 HTML 和可携带源码身份记录。
- 从参考 GLB 清理旧研究纹理/几何，按当前运行动态生成展板与零点。
- 实现任务 001 的精度实验、固定来源导读和产物哈希；已在真实 Session Notebook 完成 N=20。
- 增加限定科学审阅、参考页面静态审阅与可重复构建说明。
- 生命周期结果保存在独立运行记录；本开发版本未创建远端 tag 或 Release。

## 0.1.0 — Repository bootstrap

- 建立项目定位、协作规范、当前状态与阶段路线。
- 确定 OpenAI/math Family 003 的 7/8 结果为首案入口，记录来源、声明边界和轻量数值任务。
- 明确 Alpöge / Lean 社区完整 RH 材料的独立归因与素材复用边界。
- 建立针对 Open-Science 1.4.0 的生命周期 benchmark 协议和未执行模板。
- 建立由真实案例触发的上游缺口与贡献记录方式。
- 实现原生导出包装器，同时核对 CLI 与运行服务的版本及真实交付状态。
- 实现只读 `.science` 容器预检、证据绑定、版本化发行附件与 SHA-256 校验。
- 实现版本同步、GitHub Draft / Publish 命令及默认本地预演。
- 配置仓库 CI、手动 Draft Release 校验和 Issue / PR 模板；附工具回归测试。

本版本是仓库初始化交付。未包含原生 `.science` 科研包、已完成的数学复核、生命周期通过记录或 Research Film；未据此执行 GitHub 公开发布。
