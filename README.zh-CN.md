<p align="center">
  <a href="https://riemann-hypothesis.science/?lang=zh-CN"><img src="docs/images/cover-zh.jpg" width="100%" alt="临界线 · 黎曼猜想.science — 一间探索黎曼猜想的 3D 教室"></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <strong>简体中文</strong>
</p>

<p align="center">
  <a href="https://riemann-hypothesis.science/?lang=zh-CN"><strong>官网</strong></a> ·
  <a href="https://riemann-hypothesis.science/classroom.tar.gz"><strong>下载教室 v0.4.1</strong></a> ·
  <a href="https://riemann-hypothesis.science/?lang=zh-CN#start">升级旧版</a> ·
  <a href="CHANGELOG.md">更新日志</a> ·
  <a href="classroom/SHA256SUMS">校验值</a>
</p>

**4 和 9 都不是素数，为什么素数台阶到了这里还会升高？** 因为它们都是素数的幂。教室里这座台阶有个特别的计数规则。走到 2、4、8 时，台阶每次都升高同样的高度，恰好是 ln 2。再往前走，试试能不能用一道道波勾勒出这些台阶。

《临界线》从素数讲起，一路带你走到黎曼 ζ 函数的零点。**整间教室装在一个 HTML 文件里**，开场故事、23 册书和 3 部短片都能离线观看。

## 进教室

- **自己逛**　[下载教室](https://riemann-hypothesis.science/classroom.tar.gz)，解压后用浏览器打开 `presentation.html`，无需安装软件。[备用下载](https://imjszhang.github.io/riemann-hypothesis.science/classroom.tar.gz)
- **让 AI 助手带路**　把下面的网址发给 Codex 或其他能在你电脑上运行命令的 Agent。它询问是否安装时，回复「好」用中文开始，回复「yes」用英文开始。如果它只介绍了项目，补一句「帮我在本机部署」即可。

```text
https://riemann-hypothesis.science/?lang=zh-CN
```

每次打开都会从开场故事讲起，想自己逛就点**跳过**。首次直接打开默认英文，点右上角的 **中文** 或 **EN** 可以随时切换，阅读和播放进度都会保留。

> **已经装过教室？** 在官网点[复制升级提示词](https://riemann-hypothesis.science/?lang=zh-CN#start)，粘贴给 Agent。官方解压版 `0.2.0-alpha.1`、`.2`、`.3`、`0.3.0` 和 `0.4.0` 都能直接升级。继续使用原来的浏览器配置和预览地址，就能读到之前保存在浏览器里的内容。[备份与回退](classroom/README.md)

## 可以怎么玩

| 看波怎样叠出台阶 | 在黑板前提问 |
| :--- | :--- |
| [![用滑杆调节波的数量，观察波形和素数台阶](docs/images/waves-zh.jpg)](docs/images/waves-zh.jpg) | [![六块黑板前只留一张研究桌，桌上方悬着智能球](docs/images/classroom-zh.jpg)](docs/images/classroom-zh.jpg) |
| 拖动滑杆，一道道加上波。再去看看 100 盏灯，每盏灯代表一个零点。哪两盏灯离得最近？ | **点智能球换个问题，点气泡复制。** 打开你的 AI 助手，把问题粘贴到对话框里发送。 |
| **翻书找出处** | **停下来细看一个镜头** |
| [![翻开介绍 7/8 无零区域的书](docs/images/book-zh.jpg)](docs/images/book-zh.jpg) | [![短片从有理数讲起，气泡提示跟随当前镜头](docs/images/film-zh.jpg)](docs/images/film-zh.jpg) |
| 翻开一本书，顺着引文找到原始论文。每翻一页，智能球都会根据这一页的内容推荐问题。 | 随时切换字幕和旁白。想问问眼前这张图是什么意思，直接复制问题，短片会接着放。 |

复制问题不会自动发送。让 Agent 连接本机预览后，它还能讲解当前书页、切换场景，或把你的问题拍成短片。研究卡片、个人短片和语音缓存保存在本机。访问外部资料需要联网。

## 走进四层研究教学楼

进入教室，按 **M** 或点左侧的建筑模型。可以从六个问题中选一个跟着走，也可以直接上楼。[观看 78 秒中文导览](https://riemann-hypothesis.science/?lang=zh-CN#building)，或[下载单页离线版](https://github.com/imjszhang/riemann-hypothesis.science/releases/download/v0.4.1/presentation.html)。让 Agent 带路、检查公开来源时，请先启动完整教室包的本机预览。

- **一楼接着读**　报架上的今日简报汇集书签、课题、观测和回信。
- **二楼找变化**　[前沿追踪导读](http://127.0.0.1:4173/presentation.html?place=room&trail=latest&lang=zh-CN)带你检查来源、比较批次，再把最值得查的一条交给 Agent。公开来源只在主动检查时访问。
- **三楼做实验**　[在 ζ 地形上选一点](http://127.0.0.1:4173/presentation.html?place=room&trail=relief.2&lang=zh-CN)，看幅角和模长如何变化，保存参数再复算。有限样本不能判定 RH。
- **四楼一起复查**　[联络本机 Agent](http://127.0.0.1:4173/presentation.html?place=room&floor=4&station=brief&panel=connect&lang=zh-CN)，请它留一张指路笺。也可以整理手记，放映一份研读材料，再带着逐页追问写委托。

楼内链接需要本机预览已在默认端口 `4173` 运行。[试放示例课](http://127.0.0.1:4173/presentation.html?place=room&floor=4&station=journal&panel=guest&lang=zh-CN)无需先准备材料。[查看四层实景及复测记录](docs/reviews/2026-12-30-research-building/README.md)，或阅读[教学楼操作指南](presentation/README.md#从一楼走进教学楼)和 [Agent 用法](mcp/README.md#引导读者复查)。

四楼示例课放到一半也能切换中英文，页码和追问会保留。讲义和新建 Agent 草稿里的示例引文随语言切换，导入的来稿和自己写的追问保留原文。

## 从源码运行

使用 Node.js 22.13 或更高版本。启动预览无需安装 npm 依赖。

```sh
git clone https://github.com/imjszhang/riemann-hypothesis.science.git
cd riemann-hypothesis.science
npm run preview -- --lang zh-CN
```

打开终端打印的地址。如果使用默认端口，也可以直达[零点灯](http://127.0.0.1:4173/presentation.html?place=lamps&lang=zh-CN)、[教室](http://127.0.0.1:4173/presentation.html?place=room&lang=zh-CN)或[平面阅读模式](http://127.0.0.1:4173/presentation.html?view=2d&lang=zh-CN)。按 Ctrl+C 停止预览。

<details>
<summary><strong>另开一个终端操作教室</strong></summary>

查书可以离线完成。最后三条命令需要保持预览页打开。也可以直接对[已连接的 Agent](mcp/README.md) 说「切到中文，留在这一页」或「打开讲 7/8 无零区域的那本书」。

```sh
npm run classroom -- books --lang zh-CN
npm run classroom -- search "零点" --lang zh-CN
npm run classroom -- language zh-CN
npm run classroom -- board 3
npm run classroom -- book archive:oai-family-003 --page 1
```

</details>

<details>
<summary><strong>自己算一算前五个零点的高度</strong></summary>

[五个数值实验](research/starters/README.md)需要 Python 3.10 或更高版本、venv 和 pip。[环境准备工具](research/starters/setup.md)会复用已有的兼容环境，缺少依赖时会下载并安装到独立环境。

```sh
npm run classroom -- run zero_calculator --first 1 --last 5 --dps 15 --lang zh-CN
```

记下返回的运行编号，填入 `npm run classroom -- verify <runId>`，就能核对 `.local/experiments/` 里留存的文件与记录的哈希值是否一致。

</details>

<details>
<summary><strong>构建、测试和参与开发</strong></summary>

```sh
npm ci
npm run validate
npm test
npm run presentation:build
```

生成的独立网页位于 `.local/build/presentation.html`。[官网](website/README.md)引用已校验的[教室发行包](classroom/README.md)。单独更新官网时，无需重新打包教室。

[参与贡献](CONTRIBUTING.md) · [项目目标](PROJECT.md) · [路线图](ROADMAP.md) · [运行记录](STATUS.md) · [历史归档](docs/archive/open-science/README.md)

</details>

## 怎样看待这些证据

100 盏灯来自预先计算的零点表。计算器用 `mpmath.zetazero` 在临界线上寻找零点。有限样本无法排除临界线以外还有零点，也不能证明无零定理。

OpenAI/math Family 003 的无零命题适用于开半平面 `Re(s) > 7/8`，不含边界。[主张与核验记录](research/CLAIMS.md)分别列出这项工作、Alpöge 关于完整黎曼猜想的工作及其外部核验，以及 Family 384 涉及数域的扩展命题。每一项都可以单独追溯来源和核验范围。

[教室使用说明](presentation/README.md) · [Agent 与命令行](mcp/README.md) · [研究导览](research/README.md) · [资料索引](presentation/library-map.md)

---

项目由个人独立维护。原创代码和文档采用 [Apache-2.0](LICENSE) 许可。第三方署名与许可见 [NOTICE](NOTICE)、[Three.js](presentation/assets/Three-LICENSE.txt) 和 [Plot CJK 字体](research/starters/fonts/OFL.txt)。
