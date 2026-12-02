# Changelog

## Unreleased — 1.4.0 边界与交付说明

- 依据固定 v1.4.0 源码区分 Git、Session、原生包及包外发行材料，明确 Notebook 支持文件无需全部注册为 Artifact。
- 固化主要产物显式 MIME、真实 producer、版本与实际预览的项目约定；区分上游可选字段与项目要求。
- 更新 N20→N40 已完成事实、MIME 修正及包身份；历史验收继续绑定 `0fc99e3803e58d043c094baebc68a6063fcd30a8`，不声称本次文档已进入旧包。

## 0.2.0-alpha.1 — Research presentation implementation（开发中）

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
