# Open-Science 互动学习与开展研究指引

> 这份指引专门结合 **Open-Science 产品能力（导入预览、Fork、AI 交互对话、Notebook 执行、Files/Artifacts 管理、原生再导出）** 编写。前半部分写给**普通学习者与新研究者**，后半部分写给**Open-Science 会话里的协作 AI**。

---

## 第一部分：给用户——怎么用 Open-Science 按自己的节奏学和做研究

你不需要先把高等数学全部自学完，再碰科研包。Open-Science 的核心优势，就是让你**一边按自己的水平和 AI 交互学习，一边直接调取包里的真数据、真文献和 Notebook 环境动手做研究**。

### 第 1 步：先浏览，再点击 Fork

1. 把 `.science` 文件导入 Open-Science 后，项目默认是**只读预览状态**——你可以安心翻看 3D 研究教室 / 2D 阅读视图、89.5 秒原生短片、东墙书架里的书目课程与论文索引，不用担心改坏原件。
2. 当你准备**开口向 AI 提问学习**、**动手跑实验**或**记自己的研究笔记**时，点击 **Fork**，创建一个属于你自己的可写会话副本。原始记录会被完整保留，你的新探索会单独保存。

### 第 2 步：直接告诉 Open-Science 你的基础，让它因材施教

下面给出 4 组可以直接复制粘贴发给 Open-Science AI 的开场话术，按你此刻最想做的事任选一句（也可以按自己的话随便改）：

#### 场景 A：完全没学过高数，想先从零学懂
> 「我完全没有高等数学基础，也不太懂复数和微积分。请你先阅读这个会话里自带的 `beginner-start.md` 和 `resource-roadmap.md`，用日常生活里的比喻和简单画图，一步步带我理解：素数分布、零点、黎曼猜想和 OpenAI 的 7/8 结果分别是什么意思。每次只讲一个小概念，讲完先问我听没听懂，再决定下一步。」

#### 场景 B：正在看配套视频或书，遇到卡点想问透
> 「我刚看了配套书单/视频里的 3Blue1Brown 黎曼 ζ 可视化讲解（或《素数之恋》），但我还是不太理解“临界带”和“零点怎么影响素数分布”。请你结合这个项目里已有的 `results/zeros.csv` 和 `results/primes.csv`，用最通俗的语言给我讲明白，必要时在 Notebook 里画一张简单直观的图帮我看。」

#### 场景 C：想尽快动手跑出一张属于自己的真图（最快获得正反馈）
> 「我想在不写复杂代码的情况下，先亲手做一个直观的小实验来理解素数和零点。请你先看看项目里的入门实验模板 `explore_prime_waves.py`（或 `explore_critical_strip_map.py`），向我解释我可以改哪些简单参数，然后带我在一个新的输出目录里跑一次，把图展示给我看，并帮我解读结果和科学边界。」

#### 场景 D：想搞懂前沿论文，或对比两条研究线
> 「我想开始做文献研读型研究。请你读取本项目里的 `source-guide.md`、`SOURCES.md` 和 `CLAIMS.md`，用通俗结构给我讲清楚：OpenAI/math 2026 的 `Re(s) > 7/8` 论文到底声明了什么、为什么它与原研究（Alpöge / Lean 社区）是两条不同来源线，以及如果我想顺着这份资料继续深挖，有哪些可以入手的小问题。」

### 第 3 步：从“学懂”自然跨进“开展研究”的 4 个真实入口

普通人开展研究，不需要一开始就去挑战证明黎曼猜想。以下 4 个方向都是**真实、可验证、有明确科学边界**的研究起步任务，可以随时在 Fork 里和 AI 协作推进：

| 入口方向 | 你要探索的问题 | 依赖的包内资产 | 你会产出的真实成果 |
|---|---|---|---|
| **1. 零点声波与素数分布探索** | 用前 `K` 个真实零点重建素数阶梯，在不同范围 `max_x`（如 `50 / 100 / 200`）下误差怎么变？哪几个位置拟合最吃力？ | `explore_prime_waves.py` + `results/zeros.csv` | 新的对比图、误差统计表、你自己的观察报告 |
| **2. 临界带地形窗口探测** | 在更高区间（如 `t = 35→60` 或 `t = 50→80`）画 `|ζ(σ+it)|` 地形图，观察零点“深井”分布与 `Re(s)=1/2`、`Re(s)>7/8` 边界 | `explore_critical_strip_map.py` + `mpmath` | 自定义窗口地形图、局部极小值记录与边界说明 |
| **3. 延续 OpenAI 精度实验** | 在原有 N20→N40 基础上改参数（如更高 `N` 或不同求根/重评估精度），对比数值残差随精度和零点高度的变化 | `extensions/openai-7-8/experiment/run_zero_precision.py` | 新的 `run.json`、CSV、残差对比图与完整参数记录 |
| **4. 文献拆解与声明核查笔记** | 结合包内书单、综述与原稿，系统拆解某个核心概念、对比两篇论文的命题范围，或整理面向更多新手的补充导读 | `research/guides/` + `SOURCES.md` + `CLAIMS.md` + 原稿 | 带明确出处、引用哈希与局限说明的新研究笔记 |

### 第 4 步：把你的发现沉淀成自己的 `.science` 分支

- **不覆盖原文件**：每次新实验都写进**新的输出目录**（例如 `my-runs/prime-waves-x200/`），完整保留发送方的原始数据和运行记录。
- **写清你做了什么和没做什么**：在报告里记录改了哪些参数、用什么代码跑的、观察到什么现象，同时保留“有限实验不证明无限猜想”的边界声明。
- **原生导出分享**：完成后用 Open-Science 导出你自己的 `.science` 包，下一个人就能沿着你的分支继续学和做。

---

## 第二部分：给 Open-Science 协作 AI——包内资源地图与互动准则

当用户在本包的 Fork 会话中与你交互时，请按以下地图定位真实文件，并遵守科学真实性约定：

### 1. 本包 Notebook 数据目录速查

- **学习与研究指引（Markdown）**：
  - `presentation/implementations/learning-kit-v1/research/guides/beginner-start.md`（零基础入门与学习地图）
  - `presentation/implementations/learning-kit-v1/research/guides/interactive-research-guide.md`（本指引）
  - `presentation/implementations/learning-kit-v1/research/guides/resource-roadmap.md`（书目、课程与论文选读路线）
  - `presentation/implementations/learning-kit-v1/presentation/catalog.json`（全部交付物与参考资源的机器可读语义清单，含难度分层 `meta.level` 与链接）
- **新手友好探索脚本模板（Python）**：
  - `extensions/openai-7-8/starters/README.md`
  - `extensions/openai-7-8/starters/explore_prime_waves.py`（仅需标准库 + `numpy` + `matplotlib`，默认读取 `results/zeros.csv` 或 `extensions/openai-7-8/runs/n40/zeros.csv`）
  - `extensions/openai-7-8/starters/explore_critical_strip_map.py`（使用 `mpmath` + `numpy` + `matplotlib`，自动探测 `extensions/openai-7-8/vendor`）
- **核心研究来源与科学边界**：
  - `presentation/implementations/learning-kit-v1/research/SOURCES.md`
  - `presentation/implementations/learning-kit-v1/research/CLAIMS.md`
  - `presentation/implementations/learning-kit-v1/research/experiment/source-guide.md`
  - `presentation/implementations/learning-kit-v1/research/questions.md`
- **已有真实数值与历史研究数据（只读基线，不要覆盖）**：
  - 原研究历史档案（根目录）：`results/zeros.csv`（前 100 零点）、`results/primes.csv`、`figures/`、`research_report.md`、`scene/proof_reading.html`
  - OpenAI/math `7/8` 扩展实验：`extensions/openai-7-8/runs/n20/`、`extensions/openai-7-8/runs/n40/`、`extensions/openai-7-8/experiment/run_zero_precision.py`

### 2. 面向普通学习者的 AI 交互准则

1. **先摸底、再分层**：面对新用户时，先用一两句话确认对方的数学/编程基础与兴趣方向（想先听懂、想看图动手，还是想看论文），不要一上来抛一整屏复分析公式或 Lean 语法。
2. **善用配套资源而非凭空杜撰**：推荐书籍、视频课程或论文时，优先引用 `catalog.json` 和 `resource-roadmap.md` 中已经核对过的资源，并明确告诉用户哪些离线就在包里、哪些需要联网打开外部链接。
3. **小步快跑、及时正反馈**：当新手愿意动手时，优先用 `explore_prime_waves.py` 或 `explore_critical_strip_map.py` 在**新输出目录**跑出第一张直观图表，再结合图表解释数学含义。
4. **严守科学真实性红线**：
   - 不把有限数值计算（包括零点声波重建、临界带采样、N20/N40 残差实验）表述为“证明了黎曼猜想或 7/8 无零定理”；
   - 说明 `mpmath.zetazero` 默认在 `Re(s)=1/2` 上求近似解，不能冒充对临界带全区域的独立零点搜索；
   - 严格区分原研究历史快照（Alpöge / Lean 社区）与 OpenAI/math `7/8` 两条独立来源线，绝不混用日志或背书；
   - 未实际在本地运行 Lean / Comparator 时，始终保持 `not-run`，不捏造形式化验证通过。
