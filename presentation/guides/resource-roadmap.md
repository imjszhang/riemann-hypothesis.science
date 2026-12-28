# 配套书目、课程与论文选读路线

可以先看一段动画，也可以从黎曼的论文读起。下面按阅读难度分了三组，每组挑一两项就够。打开外部资料需要联网，版权归原作者和出版方所有。

## 一、没学过高等数学，从这里开始

| 类型 | 推荐资料 | 为什么值得看 |
|---|---|---|
| 视频课 | **Quanta Magazine — The Riemann Hypothesis, Explained**（约 16 分钟，英文，支持字幕） | 跟着动画从素数看到 ζ 函数和临界带，了解黎曼猜想为什么会成为千禧年难题 |
| 视频课 | **Numberphile — Riemann Hypothesis (Edward Frenkel)**（约 17 分钟，英文） | 听爱德华·弗伦克尔用日常生活中的例子解释素数和零点的关系 |
| 视频课 | **3Blue1Brown — Visualizing the Riemann zeta function and analytic continuation**（约 22 分钟，英文，含多语字幕） | 看复平面上的图形怎样变化，理解什么是解析延拓，零点又在哪里 |
| 书籍 | **Marcus du Sautoy — *The Music of the Primes*（《素数的音乐》）** | 几乎没有公式，像侦探故事一样讲述从高斯、黎曼到现代的素数探索史 |
| 书籍 | **John Derbyshire — *Prime Obsession*（《素数之恋》）** | 奇数章逐步讲解数学，偶数章穿插历史故事。想先读历史，可以从第 2 章读起。 |
| 书籍 | **Barry Mazur & William Stein — *Prime Numbers and the Riemann Hypothesis*** | 对照图上的台阶和波，看看波的频率为什么和黎曼猜想有关 |

拿不定主意的话，先看 Quanta 或 3Blue1Brown 的视频，再从上面三本书中挑一本慢慢读。

## 二、想读懂公式，先补哪些数学？

| 类型 | 推荐资料 | 适合阶段 |
|---|---|---|
| 大学公开课 | **MIT OCW 18.781 — Theory of Numbers** | 有高中数学基础就可以从初等数论和素数分布读起 |
| 综述论文 | **J. Brian Conrey (2003) — *The Riemann Hypothesis*（*Notices of the AMS*）** | 想从科普读到论文，可以先看这篇综述。它介绍了零点计算、随机矩阵和广义黎曼猜想 |
| 官方陈述 | **Enrico Bombieri (2000) — *Problems of the Millennium: The Riemann Hypothesis*** | 到克雷数学研究所的说明里核对黎曼猜想的准确表述 |
| 原始论文 | **Bernhard Riemann (1859) — *Ueber die Anzahl der Primzahlen unter einer gegebenen Grösse*** | 原文只有 8 页，可以对照 David R. Wilkins 的英译本读 |
| 伴读 | **H. M. Edwards — *Riemann's Zeta Function*** | 与黎曼原文一起读，逐步推导显式公式和函数方程，再看怎样计算零点 |

## 三、查论文、核对证明和数据

| 类型 | 推荐资料 | 可以查什么 |
|---|---|---|
| 研究生公开课 | **MIT OCW 18.785 — Number Theory I** | 学习狄利克雷 L 函数和现代解析数论的方法 |
| 研究专著 | **E. C. Titchmarsh — *The Theory of the Riemann Zeta-Function*（第 2 版）** | 经典无零区、零点密度估计与临界线理论的标准参考 |
| 预印本 | **OpenAI/math — *The Quasi-Riemann Hypothesis* (2026-09-30)** | 作者称 `Re(s) > 7/8` 的开半平面里没有零点。本项目没有在本机复核证明 |
| 核验声明 | **Alpöge (2026) — Author Remark & Lean / Mathlib 联合声明（2026-11-21）** | 核验的是 Alpöge 的证明，独立于 OpenAI/math 的 7/8 结果。本项目未运行证明检查器 |
| 公开数据表 | **LMFDB 零点参考表** 与 **NIST DLMF §25.10** | 到 LMFDB 查零点的坐标，到 DLMF 查定义和公式 |
| 计算文档 | **mpmath — Zeta zeros** | 看看 `mpmath.zetazero` 怎样沿临界线 `Re(s) = 1/2` 找零点 |

读完以后，试着回答四个问题。作者提出了什么结论？谁核验了哪份证明？我们在本机算过什么？还有哪些地方没核实？
