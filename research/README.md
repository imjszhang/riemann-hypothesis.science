# 研究导览

[English](README.en.md) · **简体中文**

要看一项数学主张的依据，先找对应档案，再对照来源和检查记录。想从可重复的例子入手，可以直接计算前五个零点。

| 想做什么 | 入口 |
|---|---|
| 看懂页面里的台阶、波和灯 | [零基础导读](../presentation/guides/beginner-start.md) · [7/8 与 1/2](../presentation/guides/seven-eighths-guide.md) |
| 核对故事和数学命题 | [史料记录](HISTORY.md) · [来源登记](SOURCES.md) · [主张和核验边界](CLAIMS.md) |
| 追溯教室收录的具体材料 | [资料索引](../presentation/library-map.md) · [研究档案](../presentation/research/archives.json) · [更新程序](../presentation/research/UPDATE.md) |
| 自己计算、比较间距或画图 | [五个 Python 脚本](starters/README.md) · [教室零点表](../presentation/assets/zeros-100.csv) |

三份登记表另有英文对照，分别为 [Story notes](HISTORY.en.md)、[Source register](SOURCES.en.md) 和 [Claims and evidence](CLAIMS.en.md)。译文保留原记录的日期和核验范围。

在仓库根目录运行 `npm run classroom -- search "零点" --lang zh-CN` 检索快照，用 `npm run classroom -- read claim:finite-not-proof --lang zh-CN` 核对一条主张的边界。切换为 `--lang en` 即可按同一 ID 阅读英文。

OpenAI/math Family 003、Alpöge 与 Lean 社区的相关资料、OpenAI/math Family 384 各有独立的命题、来源和核对记录。外部验证不能记作本机执行，本项目对 Lean 与 Comparator 的独立复核仍为 `not-run`。

早期实验、旧版导读、影片与研究任务保留在原目录，便于核对历史引用。详情见[历史研究导览](../docs/archive/open-science/research.md)。
