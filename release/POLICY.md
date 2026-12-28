# 历史原生包的版本与发行政策

独立教室从 `package.json` 读取版本，配套校验 `package-lock.json`。早期案例曾同步修改两者和 `science-project.json`。自 2026-12-28 起，两套版本分别管理。

## 分别管理四个版本

1. **研究案例版本**保存在 `science-project.json`，可通过 `archive:version:set` 设置。
2. **上游软件基准**：Open-Science v1.4.5 及固定源码提交。
3. **原生包 schema**：从真实包读取，当前基准为 1。
4. **本项目验收协议**：`benchmark/specification.md` v0.1.0。

Git tag 使用 `vMAJOR.MINOR.PATCH`，可以含 `-alpha.N`、`-beta.N`、`-rc.N`；本版工具不使用 SemVer build metadata。

## 版本变化的意义

- major：研究范围、交付约定或续做方式发生明显不兼容变化。
- minor：增加有证据的实验、检查、课堂或影片。
- patch：修复说明、代码、数值处理或兼容性问题，仍须重验受影响部分。
- 研究结论被纠正时，发行说明必须明确变化和受影响版本，不能因版本号是 patch 而淡化科学影响。
- alpha/beta/rc 明示研究成熟度，但也必须满足可导入和续做的最低生命周期门槛。

v0.1.0 是仓库工具初始化。它可以作为源码 ZIP／源码里程碑交付，不能标成已发布的可导入研究案例。以后研究发行必须包含真实 `.science`。

## 版本不可混用

验收报告绑定同一份 `.science` 的 SHA-256 和同一个案例源码提交。原生包、源代码或相关材料改变后，应重新判断受影响的测试并留下新记录；不可仅替换报告中的 hash/commit 来沿用不匹配的旧证据。

`lineage.previousVersion` 与 `derivedFrom` 位于外部 manifest，记录来源与版本关系，不向原生包强行写入新字段。

## 发布语义

- `draft` / `publish` 默认只做本地检查和显示计划；显式 `--execute` 执行对应写入。
- GitHub 远端 tag 必须事先存在并解析为 manifest 中的 `sourceCommit`。
- 不自动覆盖资产、不移动 tag、不删除历史发行。
- 公开发布前下载远端 draft 再校验，确认用户拿到的文件就是验收对象。
- 上游原生完整性校验、数学证据、人工或代理填写的验收报告分别表达；不能拿其中一层替代另一层。
- 不附带模型凭证、私有来源或未获许可再分发的素材；用公开来源链接与明确许可记录支持复用。

这是本项目的发行惯例，不宣称是 Open-Science 上游官方政策或外部标准组织批准的规范。
