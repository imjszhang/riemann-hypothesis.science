# 故事用到的史实

登记日期：2026-12-25。范围：统一演示《临界线》的序幕加七幕（`presentation/unified/world-story.js`）。

## 记录原则

- 画面或字幕用到的每条史实都登记来源和处理方式。没有查到可靠来源的，不进画面。
- “画面”指字幕和影像；“资料层”指故事里的“再深入一点”和页面上的折叠说明。
- 本表只说明史实依据，不是数学验证。数学声明仍以 [CLAIMS.md](CLAIMS.md) 和 [SOURCES.md](SOURCES.md) 为准。
- 人物只用剪影，不编造他说过的话。画面里唯一一句原话是论文中的德文。

## 来源

| 编号 | 来源 | 性质 |
|---|---|---|
| H-MT | [MacTutor 黎曼传](https://mathshistory.st-andrews.ac.uk/Biographies/Riemann/)（引用 Dedekind） | 二手传记，引用同时代人 |
| H-DE | [1859 年论文转写本](https://www.claymath.org/wp-content/uploads/2023/04/Wilkins-transcription.pdf)（Wilkins，Clay 收藏） | 一手文本的转写 |
| H-EN | [1859 年论文英译本](https://www.claymath.org/wp-content/uploads/2023/04/Wilkins-translation.pdf)（Wilkins，Clay 收藏） | 译文 |
| H-MS | [Clay：黎曼 1859 年手稿](https://www.claymath.org/collections/riemanns-1859-manuscript/) | 手稿与说明 |
| H-DB | Derbyshire《Prime Obsession》第 4 章，引高斯 1849-12-24 致 Encke 信 | 二手，引一手信件 |
| H-TS | [Tschinkel，About the cover（Bull. AMS）](https://doi.org/10.1090/s0273-0979-05-01096-7) | 高斯数素数的手稿与同一封信 |
| H-SI | [Siegel 1932 年文章的英译](https://arxiv.org/abs/1810.05198) | 首次整理黎曼遗稿 |
| H-HIK | [Hiary、Ireland、Kyi 2024](https://arxiv.org/abs/2408.00187) | 重读手稿中的零点计算 |
| H-PT | [Platt、Trudgian 2021](https://doi.org/10.1112/blms.12460)（[预印本](https://arxiv.org/abs/2004.09765)） | 高度 3·10¹² 以内的机器验证 |
| H-OAI | [OpenAI 公告](https://openai.com/index/sharing-ai-progress-in-mathematics/)与 SOURCES 中的 OAI-PAPER | 外部声明 |
| H-LEAN | [Lean FRO 与 Mathlib Initiative 联合声明](https://leanprover-community.github.io/blog/posts/riemann-hypothesis/)，2026-11-21 | 外部声明 |

## 逐条登记

| 幕 | 画面用到的史实 | 来源 | 处理方式 |
|---|---|---|---|
| 序幕 | 1859 年，德国，33 岁 | H-MT：1826-09-17 生；H-DE：1859 年 11 月《月报》 | 论文发表和宣读时已满 33 岁。当选时（夏季）为 32 岁，所以字幕把 33 岁和“写下猜测”放在一起，不和“当选”放在一起 |
| 序幕 | “此后 160 多年，没有人能证明它” | H-EN、H-LEAN | 截至 2026 年 11 月 20 日之前。第七幕随即交代后来的声明 |
| 序幕 | 书房、烛火、伏案的背影 | 无 | 想象，资料层已写明。纸上的台阶按真实数值绘制 |
| 第一幕 | 素数与“其他整数都由它们相乘得到” | 算术基本定理 | “其他整数”指大于 1 的整数 |
| 第二幕 | 高斯是他的老师，十五六岁开始一段一段地数素数 | H-MT；H-DB、H-TS | 高斯自述始于 1792 或 1793 年，按每一千个数计数。他生于 1777-04-30，当时约 15 至 16 岁。光柱画的是最初十个一千里的素数个数：168、135、127、120、119、114、117、107、110、112 |
| 第二幕 | 1859 年当选柏林科学院通讯院士，要交一份报告 | H-MT；H-DE 首句 | 论文首句即为当选致谢。论文 1859-10-19 寄给 Encke，11-03 由 Kummer 宣读 |
| 第三幕 | 把所有素数放进一个公式 | H-EN | 指 ζ(s) 的欧拉乘积与解析延拓。波叠成台阶是显式公式的直观画法，黎曼原文用的台阶与本页的 ψ(x) 不完全相同，资料层已写明 |
| 第四幕 | 手稿里留着亲手算出的前几盏 | H-SI、H-HIK | 能确认他近似过至少三个。画面只点亮三盏 |
| 第四幕 | “约 14.14”，今天的值 14.1347 | H-SI 记 14.1386；H-HIK 重读为 14.1401 | 差异放资料层。不说他先算出零点才提出猜想，手稿年代不足以证明先后 |
| 第四幕 | “es ist sehr wahrscheinlich”，很有可能 | H-DE | 原句：“es ist sehr wahrscheinlich, dass alle Wurzeln reell sind.” 他用的变量 t 使“根为实数”等价于今天的“实部为 1/2” |
| 第四幕 | 希望有严格的证明，试了几次没有成功，先放下了 | H-DE、H-EN | 意译 “Hiervon wäre allerdings ein strenger Beweis zu wünschen; ich habe indess die Aufsuchung desselben nach einigen flüchtigen vergeblichen Versuchen vorläufig bei Seite gelassen” |
| 第六幕 | 1866 年病逝，39 岁；去世前一天还在树下工作 | H-MT 引 Dedekind | 1866-07-20 卒于马焦雷湖畔的 Selasca。无花果树出自 Dedekind。树下的姿势、纸被风吹起、另一只手拿起灯，都是艺术处理 |
| 第六幕 | 1896 年，两位数学家证明了高斯看出的坡度 | H-MS、H-MT | 阿达马与德拉瓦莱·普桑，各自独立证明素数定理 |
| 第六幕 | 1932 年，有人在旧稿里发现他从未发表的算法 | H-SI | 西格尔。即今天的 Riemann–Siegel 公式 |
| 第六幕 | 机器算出更多的灯，每一盏都在线上 | H-PT | 指已验证的范围：最低的 12,363,153,437,138 个。有限验证不是证明。灯列点亮的节奏是艺术处理，不对应谁算了哪一盏 |
| 第七幕 | 2026 年 9 月，OpenAI 的论文写道：7/8 这条线的右边，没有灯 | H-OAI | 论文署期 2026-09-30，仓库首个公开提交与官方公告都是 2026-10-06，所以不写“9 月公布”。不含 7/8 这条线本身 |
| 第七幕 | 11 月 20 日，Levent Alpöge 公布完整猜想的 Lean 证明 | H-LEAN；SOURCES 中 MIT-RH | 外部声明，与 OpenAI 的成果独立 |
| 第七幕 | 第二天，Lean FRO 与 Mathlib Initiative 联合声明陈述和证明均已核验无误 | H-LEAN：“We hereby certify that both the statement and the proof of the Riemann Hypothesis are correct.” | 写明机构与日期。本项目没有自行重跑，也不提奖项 |

## 只放资料层

- **管家烧掉手稿**：只查到二手说法（du Sautoy《The Music of the Primes》等）。写成“据说”，并说明没有证据表明其中有证明。

## 没有采用

- 黎曼的任何对话或内心独白：没有来源。
- “他先算出零点，才提出猜想”：手稿年代不足以证明。
- 奖项已获认可：没有相应的机构声明。

## 教室六块黑板

登记日期：2026-12-25。范围：教室「黑板」区从 1859 到 2026 的六块时间线黑板（`presentation/unified/app.js` 的 `buildClassroomStoryDeck`）。这里没有新增独立史实，只把上面已经登记过的条目按时间线重排；边界保持原样。

| 黑板 | 用到的史实 | 来源 | 处理方式 |
|---|---|---|---|
| 01 · 1859 他留下一句“很有可能” | 1859 年论文写下“所有根都是实数”（今天说实部 1/2），希望有严格证明，试了几次没有成功，先放下 | H-DE、H-EN | 和第四幕同源；原话只在资料层与故事字幕出现，板书用中文转述 |
| 02 · 1896 坡度被证明了 | 1896 年阿达马与德拉瓦莱·普桑各自独立证明素数定理 | H-MS、H-MT | 和第六幕同源；写明“坡度被证明，不等于每一盏灯都在线上” |
| 03 · 1932 旧稿里的算法 | 1932 年西格尔从黎曼未发表的手稿里读出计算零点的方法 | H-SI | 和第六幕同源；写明方法不是证明 |
| 04 · 机器点亮更多的灯 | 有限范围内机器验证每一盏灯都在线上；有限计算不是证明 | H-PT | 沿用有限验证范围与“沿 1/2 线找零点”的边界；30/60 位实验、间距与真假翻牌归到这里 |
| 05 · 2026 两项独立的成果 | 左 OpenAI/math 的 Re(s) > 7/8 结果（论文署期 2026-09-30，2026-10-06 公开，不含 7/8 线）；右 Alpöge 于 2026-11-20 公布完整猜想的 Lean 证明，2026-11-21 Lean FRO 与 Mathlib Initiative 联合声明陈述和证明均已核验无误 | H-OAI、H-LEAN | 分开归因；两侧都写明“本项目没有自行重跑”；不写奖项，不写“87.5%” |
| 06 · 你也可以接过这盏灯 | 无新增史实；一个可动手的小问题与 Open-Science 续做步骤 | 无 | 操作指引，不是数学或历史声明 |
