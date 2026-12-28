# 研究展示页：统一项目入口

> **历史文档** · 来源为 `fc9882b` 时的 `presentation/README.md`。下文保留当时的说明和命令，链接已按归档位置调整。涉及的路径、版本和验收范围请与[原始记录](../../../STATUS.md)对照。新版用法见[项目首页](../../../README.md)。

当前实现按三层解耦组织：`catalog.json` 与 `adapters/catalog-resources.mjs` 编译与展示形态无关的语义目录（交付物与分级参考资源），`adapters/legacy.mjs` 与 `adapters/zero-precision.mjs` 核对输入文件哈希，`unified/host-bridge.js` 提供离线/宿主双模式资源桥，`unified/story.js` 与 `unified/story.css` 提供可复用的临界带图/精度阶梯/Fork 命令组件及 4 幕 2D `story` 视图，`unified/page.html`、`unified/app.js` 与 `unified/scene.js` 提供展示内核与默认 3D 教室空间索引（北墙默认 6 块「全景讲义」动态粉笔板并可切「旧包原版 | OpenAI 专题」、底部 5 站空间栏、全景空间引脚、两层伴随卡与东墙放映幕/书架）。`content.json` 继续提供 OpenAI/math 专题章节。旧 `classroom/` 和 `scripts/build-presentation.mjs` 保留用于历史单实验构建。

当前统一页整合原研究与 OpenAI/math 两个专题，N20/N40 是后者的两次实际实验。构建器读取并核对已有结果，不补写实验输出、不重算旧研究、不生成 `.science`。设计和内容覆盖范围见 [统一展示设计](../../../architecture/unified-presentation.md)。已完成原生构建、打包及再导入验收，最终包身份和实际检查见 `STATUS.md` 与独立报告。

## 当前统一构建

需要 Node.js 22.13+。仓库已在 [`../data/`](data.md) 随附冻结的旧教室 127 份档案、N20/N40 实算运行、无片头教室短片与原生研究短片，克隆后可直接一键构建或启动本地预览（输出至 `.local/build/`）：

```sh
npm run presentation:build:local          # 含离线自动循环短片的完整构建
npm run presentation:build:local -- --no-film  # 不嵌入两支影片的轻量构建
npm run preview                           # 构建并在 127.0.0.1 启动静态预览服务
```

如需显式指定自定义输入目录（或注入其他 `--media-file <resourceId>=<htmlPath>`），直接调用底层统一构建器并输出到尚不存在的新目录：

```sh
npm run presentation:build:unified -- \
  --legacy-dir data/legacy-classroom \
  --run-dir n20=data/runs/n20 \
  --run-dir n40=data/runs/n40 \
  --media-file film:classroom-cut=data/media/classroom-cut.html \
  --media-file film:riemann-zeros-residuals=data/media/riemann-research-film.html \
  --out-dir .local/unified-builds/new-build
```

输出目录必须不存在，父目录预先准备。输出为自包含 `presentation.html`、`build-record.json` 和 `content-coverage.json`；统一构建不再生成旧单实验构建器的 `static-room.glb`。

`--legacy-record` 可另行指定提取清单，便于直接读取真实 Session 根目录的127份原始材料。省略时读取参考目录中的 `extraction-record.json`。全部127文件的长度和哈希均须匹配原清单；原始正文和图集、证明阅读器、来源及交互数据按各自身份进入统一页。

`catalog.json` 中的 `storage` 记录可携带的 Notebook 相对路径。当前约定：旧材料在 Notebook 根目录，源码位于 `presentation/implementation/`，数值输入位于 `extensions/openai-7-8/runs/n20/` 和 `runs/n40/`。资源保留逻辑来源路径与实际 `storagePath`，同字节资源的不同归因保存在 `origins` 中。哈希去重不合并原作者和复制操作的身份。

### 世界《临界线》与五个地点

首次打开裸地址会播放故事《跟着黎曼，走进他写下的那一页纸》，`?story=0` 到 `?story=7` 直达某一幕；看过或跳过之后，裸地址停在正面。教室是世界里的一个房间，不是必经之路。

| 地点 | 地址 | 内容 |
|---|---|---|
| 正面主视角 | 裸地址 | 一颗星、一座石阶、一场日食 |
| 01 声波 · 百桥 | `?place=waves` | 0 到 100 道波逐道叠加 |
| 02 真相 · 临界海 | `?place=sea` | 推偏第一零点；1859、1896、1958、2026 的无零区边界 |
| 03 实验 · 灯列 | `?place=lamps&zero=30` | 选灯、30 位与 60 位对比、相邻间距 |
| 04 素数 · 岛城 | `?place=isles&isle=43` | 守护素数、远方灯塔、乌兰星河 |
| 05 典籍 · 教室 | `?place=room` | 讲义、文献、证明资料与续做 |

旧参数 `view`、`presentation`、`act`、`item`、`board`、`chapter`、`vista`、`section`、`directory` 继续打开原来的内容。没有硬件 WebGL2 时不注册世界，沿用原回退。

键盘：1 到 5 前往地点，Enter 进入当前注视的地点，Esc 逐级返回并最终回到正面；空格、X、T、R 作用于眼前的东西。触屏：双击、长按、双指轻点、三指轻点依次对应这四项。手机上侧页是底部抽屉。

源码分工：

- `place-state.js`：唯一的地点与共享状态（零点、叠加数量、推偏、昼夜、守护素数等），以及 `?place=` 的读写。新功能请用它判断位置，不要再写 `activePresentation === 'classroom'`。
- `critical-line.js`：世界的几何、光照、画质分级与测量接口。
- `world-places.js`：五个地点的构图、飞行、航线避障、穿窗轨道与地点内的景物。
- `world-stage.js`：把世界接到页面，处理输入、穿窗、休眠与唤醒。
- `world-story.js`：序幕加七幕的剧本、字幕、节拍与人物调度，以及没有 WebGL2 时的八张分镜。史实登记在 `research/HISTORY.md`。
- `world-cast.js`：黎曼、高斯、提灯人、书桌、湖边等程序化布景，以及故事用到的长堤与波的调度接口。
- `world-notes.js`：田野笔记侧页与“这是什么”词条。
- `room-window.js`：教室窗外的景色。

`page.html` 里的启动海报与 `makeLayout()` 共用一组镜头常数，修改一处须同步另一处，`tests/critical-line.test.mjs` 会检查。测量接口为 `CriticalLine.stage.world.measure()` 与 `checkBlocks()`。

## 冻结源码并在真实 Session 构建

提交实现并保持工作树干净后，使用统一构建器生成源码清单：

```sh
node scripts/build-unified-presentation.mjs \
  --write-source-record .local/unified-source-record.json
```

将清单列出的全部源码按原相对目录保存到 Notebook data 的 `presentation/implementation/`，将清单保存为该目录的 `presentation-source.json`。历史单实验构建器的清单不适用于统一构建器。清单包含目录配置引用的阅读专题文本输入，不只包含 JavaScript。

下面从实际 Notebook data 根目录运行，输出目录名每次使用新的构建标识：

```sh
node presentation/implementation/scripts/build-unified-presentation.mjs \
  --legacy-dir . \
  --legacy-record extensions/openai-7-8/reference/classroom/extraction-record.json \
  --run-dir n20=extensions/openai-7-8/runs/n20 \
  --run-dir n40=extensions/openai-7-8/runs/n40 \
  --storage-root . \
  --source-record presentation/implementation/presentation-source.json \
  --out-dir presentation/builds/new-build \
  --release
```

`--storage-root` 逐项核对资源的所有实际存储路径和携带源码的字节；不能只凭本机预览成功推断材料已进入 Session。实际发布构建应使用该检查。若调整存储布局，先更新目录配置并重新冻结源码。

携带清单模式记录 `sourceIdentityMethod: transported-source-record`，没有执行 Git 工作树判定，因此 `sourceDirty` 为 null。清单证明文件与记录一致，不是远端 Git 认证服务。`--release` 只约束构建源码身份，不表示研究、原生导入或再分发审核通过。

## 新增研究内容

普通说明或无计算阅读专题使用 `catalog.json` 的 `kind: reading` 配置，提供章节、来源与原文资源，不要求伪造实验记录，也不受六块板的章节数量限制。首期支持的阅读原文是源码树内、以 SHA-256 固定的文本、JSON或SVG；这些路径会进入可携带源码清单。外部大资料、二进制及新的科学数据格式应由明确的输入适配器接入，不能仅列一个路径就宣称已支持。

新增普通章节或沿用现有组件的专题不需改主导航；新的交互才增加组件。已有原档案和精度实验分别由自己的适配器核对。上述目录和内容ID均为本项目构建约定，不是 Open-Science 原生 schema。

## 查看与验收

统一页默认打开阳光 3D 教室，并以 5 站空间栏串联「黑板讲义」「实验台」「曲面与证明」「放映幕」「书架与续做」。全景顶部可切换「全景讲义 | 旧包原版 | OpenAI 专题」三套北墙黑板；右侧伴随卡统一为两层结构（首层面向读者并联动左侧 3D 展品，二层折叠原始数据表、图表、哈希与源码）；「资料库」按 4 组收纳全部 39 项内容。

「纯文字版」、`?view=2d`、`?act=1..4` 或无 WebGL 环境会自动进入同源 4 幕 `story` 视图，不需要 WebGL。原六章、21 图、证明阅读器和已有交互，以及 N20/N40 的 40/80 行数据均纳入内容和浏览验收。支持附件的路径/哈希可查看，不承诺 BLEND、NPZ、PDF 等都能在页面中原地编辑或预览；原件仍须随 Session 保存。外部链接标明需要网络。

`content-coverage.json` 是逐项内容映射，不是自动化验收通过报告；其条目数也不是独立测试数。构建记录默认将浏览器、原生导入和科学审核保持 false。页面的 `window.presentationDiagnostics` 用于观察实际状态，实际内容、交互及再导入仍须另留证据。不要修改构建记录或旧报告来补写通过。

## 发布到真实 Session

完整边界见 [Open-Science 1.4.0 边界](../../../architecture/open-science-boundary.md)。使用会话内原生 `write_artifact_file`；本仓库没有自建的 Artifact 注册服务，主要成果以外的 Notebook 支持文件也可由产品收录。

1. 在真实 Notebook 中完成统一构建，保留构建目录、输入和真实运行ID。数值结果继续使用原数值运行身份；本轮整合不要求重新计算 N20/N40。
2. 更新当前根目录副本前，将旧 `presentation.html`、`presentation-build.json` 和 `PRESENTATION.md` 的原字节保存到新的 `presentation/history/` 目录，记录关系。新构建目录保留不覆盖。
3. 将新页面和构建记录同步到当前根目录副本，更新 `PRESENTATION.md`，确保根目录与最新 Artifact 的页面哈希一致。
4. 使用实际本地路径发布，显式填写 MIME 和真实 `producerRunId`；同一个 `presentation.html` 逻辑产物创建新版本。核对实际 artifact/version、类型、大小、哈希与执行来源，不能只看请求参数。
5. 实际打开原研究、新研究、阅读器和 N20/N40 历史，再由产品原生导出。新目标导入后检查这些内容及历史，给该新包建立独立验收报告。

以下路径均以实际 Notebook data 为根；`<build-id>` 替换为本次新建目录，激活记录由真实更新步骤生成，不由构建器伪造：

| 发布名称 | 实际来源 | 显式 MIME | 执行来源 |
|---|---|---|---|
| `presentation.html` | 当前根目录 `presentation.html`，与 `presentation/builds/<build-id>/presentation.html` 相同 | `text/html` | 本次真实构建/同步 Notebook run |
| `presentation-build.json` | 当前根目录 `presentation-build.json`，来自同一新构建目录的 `build-record.json` | `application/json` | 本次真实构建/同步 Notebook run |
| `presentation-coverage.json` | `presentation/builds/<build-id>/content-coverage.json` | `application/json` | 本次真实构建 Notebook run |
| `presentation-activation.json` | `presentation/builds/<build-id>/activation-record.json` | `application/json` | 实际备份及当前副本更新的 Notebook run |
| `PRESENTATION.md` | 当前根目录 `PRESENTATION.md` | `text/markdown` | 实际生成说明的 Notebook run |

已有数值产物和历史页面保留各自版本与原执行来源；不为入口整合重新发布成伪造的新科学运行。来源原件若不是本次 Notebook 生成，不编造 producer。上游 MIME 字段为可选，本项目显式填写是针对实际预览问题的交付约定，不宣称上游强制要求。

## 历史单实验构建

以下仅用于理解和复现此前 N20/N40 独立页面，不用于当前统一交付：

```sh
node scripts/build-presentation.mjs \
  --run-dir .local/runs/n20 \
  --reference-dir .local/presentation-reference/classroom \
  --out-dir .local/presentation-builds/n20
```

旧构建器使用 `content.json`、`classroom/layout.json`、`classroom/page.html` 和 `classroom/app.js`，输出单次实验的 `presentation.html`、净化后的 `static-room.glb` 与 `build-record.json`。它移除原研究展品、清空原板材质，再显示当前实验，故不能承担完整原教室内容整合。

旧源码清单由 `node scripts/build-presentation.mjs --write-source-record NEWFILE` 生成，只适用于对应旧构建器的固定输入集合；旧页面有教室、图表与数据、证据、继续研究四个视图。旧预览失败和 MIME 修正见 [GAP-002](../../../upstream/gaps/GAP-002-artifact-mime-preview.md)，原包及验收报告保持原身份。
