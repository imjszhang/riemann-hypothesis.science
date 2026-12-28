# Research Workstream

> **历史文档** · 来源为 `fc9882b` 时的 `research/README.md`。下文保留当时的说明和命令，链接已按归档位置调整。涉及的路径、版本和验收范围请与[原始记录](../../../STATUS.md)对照。新版用法见[项目首页](../../../README.md)。

本目录组织项目的两条独立来源线说明、OpenAI/math Family 003 有限零点精度实验、原生讲解短片导读、面向零基础读者的分层学习指引以及新手探索脚本模板。

## 目录结构

| 路径 | 内容与当前状态 |
|---|---|
| [SOURCES.md](../../../research/SOURCES.md) | 固定来源注册表：OpenAI/math 固定提交、Open-Science v1.4.5 基准与 Alpöge / Lean 社区独立来源分界 |
| [CLAIMS.md](../../../research/CLAIMS.md) | 主张与核验边界台账：严格区分原作者主张、外部验证记录、本项目本机实算与未执行项 |
| [tasks/001-openai-zero-check.md](../../../research/tasks/001-openai-zero-check.md) | 首个轻量研究任务定义（来源导读 + 有限零点精度对比） |
| [experiment/](../../../research/experiment/README.md) | `run_zero_precision.py` 实验实现、固定依赖与 [7/8 导读](../../../research/experiment/source-guide.md)；真实 N20/N40 输出已冻结归档于 [../data/runs/](data.md) |
| [film/](../../../research/film/README.md) | 89.525 秒原生 Research explanation 短片的会话导读原稿（`brief.md`）与验收说明；播放器快照归档于 `../data/media/` |
| [guides/](../../../research/guides/beginner-start.md) | 零高数门槛《零基础入门与学习地图》、《Open-Science 互动学习与开展研究指引》及《配套书目、课程与论文选读路线》 |
| [starters/](starters.md) | 两份新手友好的 Python 探索脚本模板（`explore_prime_waves.py` 零点声波重建素数阶梯、`explore_critical_strip_map.py` 临界带地形图与 7/8 边界） |
| [questions.md](../../../research/questions.md) | 后续 Fork 续做与进阶形式化复核的开放问题清单 |

## 科学真实性与归因准则

- **两条来源线严禁混用**：原包历史档案（Alpöge / Lean 社区完整 RH 声明）与 OpenAI/math Family 003 的 `Re(s) > 7/8` 无零半平面结果分别归因，不互借证明日志或背书。
- **有限实验不等于数学证明**：N20 / N40 / 100 零点计算与新手可视化脚本用于理解对象与检验数值精度，不证明无穷范围的 RH 或 7/8 无零定理；`mpmath.zetazero` 按构造在临界线 `Re(s) = 1/2` 上求近似根，不构成对全临界带零点的独立搜索。
- **未执行项保持 `not-run`**：本项目本地 Lean 内核与 Comparator 证明复核当前仍为 `not-run`，不将文档阅读、哈希核对或外部日志表述为本机已复核证明。
- **原生包边界**：仓库 `data/` 供克隆后离线复现构建与本地浏览；可导入 Open-Science 1.4.5 的原生 `.science` 包仍须从真实单个 Session 原生导出，详见 [STATUS.md](../../../STATUS.md)。
