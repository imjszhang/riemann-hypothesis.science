# 配套书目、课程与论文选读路线

> 这里按 **零基础入门 → 数学进阶 → 前沿文献** 三个梯度整理了公开书籍、视频课程与经典论文。外部链接均需联网访问，版权归各自作者与出版方所有。

---

## 一、零基础入门（无需高数，先建立画面）

| 类型 | 推荐资料 | 为什么值得看 |
|---|---|---|
| 视频课 | **Quanta Magazine — The Riemann Hypothesis, Explained**（约 16 分钟，英文，支持字幕） | 动画清晰，用最短时间串起素数、ζ 函数、临界带与千禧年难题背景 |
| 视频课 | **Numberphile — Riemann Hypothesis (Edward Frenkel)**（约 17 分钟，英文） | 数学家访谈对谈，用生活比喻讲清为什么数学界如此在意素数与零点 |
| 视频课 | **3Blue1Brown — Visualizing the Riemann zeta function and analytic continuation**（约 22 分钟，英文，含多语字幕） | 经典几何可视化课，直观解释“解析延拓”与零点落在哪 |
| 书籍 | **Marcus du Sautoy — *The Music of the Primes*（《素数的音乐》）** | 几乎没有公式，像侦探故事一样讲述从高斯、黎曼到现代的素数探索史 |
| 书籍 | **John Derbyshire — *Prime Obsession*（《素数之恋》）** | 奇数章讲历史故事，偶数章用平缓节奏搭起数学台阶，非常经典 |
| 书籍 | **Barry Mazur & William Stein — *Prime Numbers and the Riemann Hypothesis*** | 图文并茂的桥梁书，用素数阶梯和波频直觉直接连接黎曼猜想核心 |

**推荐顺序**：先看 Quanta 或 3Blue1Brown 建立直觉，再从《素数的音乐》《素数之恋》或 Mazur & Stein 里挑一本慢慢读。

---

## 二、数学进阶（微积分 / 复变函数 / 解析数论）

| 类型 | 推荐资料 | 适合阶段 |
|---|---|---|
| 大学公开课 | **MIT OCW 18.781 — Theory of Numbers** | 高中以上基础，系统补齐初等数论与素数分布入门 |
| 综述论文 | **J. Brian Conrey (2003) — *The Riemann Hypothesis*（*Notices of the AMS*）** | 公认最适合从科普迈向论文的综述，覆盖零点计算、随机矩阵与广义 RH |
| 官方陈述 | **Enrico Bombieri (2000) — *Problems of the Millennium: The Riemann Hypothesis*** | Clay 数学研究所官方陈述，核对标准黎曼猜想的严谨表述 |
| 历史原论文 | **Bernhard Riemann (1859) — *Ueber die Anzahl der Primzahlen unter einer gegebenen Grösse*** | 8 页奠基原论文（附 David R. Wilkins 公开英译本） |
| 桥梁专著 | **H. M. Edwards — *Riemann's Zeta Function*** | 逐行精读黎曼 1859 年原论文，展开显式公式、函数方程与数值计算 |

---

## 三、研究前沿与公开参考数据

| 类型 | 推荐资料 | 边界说明 |
|---|---|---|
| 研究生公开课 | **MIT OCW 18.785 — Number Theory I** | 系统衔接 Dirichlet L-函数与现代解析数论工具 |
| 研究专著 | **E. C. Titchmarsh — *The Theory of the Riemann Zeta-Function*（第 2 版）** | 经典无零区、零点密度估计与临界线理论的标准参考 |
| 前沿主稿 | **OpenAI/math — *The Quasi-Riemann Hypothesis* (2026-09-30)** | 外部上游预印本，声明 `Re(s) > 7/8` 开半平面无零点；本站未重跑其形式化证明 |
| 独立外部声明 | **Alpöge (2026) — Author Remark & Lean / Mathlib 联合声明（2026-11-21）** | 与 OpenAI/math `7/8` 彼此独立；本站未运行形式化证明检查器 |
| 公开数据表 | **LMFDB 零点参考表** 与 **NIST DLMF §25.10** | 公开查询 ζ 函数零点坐标与数学函数参考资料 |
| 计算文档 | **mpmath — Zeta zeros** | 说明 `mpmath.zetazero` 沿临界线 `Re(s) = 1/2` 构造近似零点的前提 |

> 阅读任何前沿材料时，建议始终区分四件事：**原始论文声明**、**外部核验声明**、**本机数值实验** 与 **尚未复核的部分**。
