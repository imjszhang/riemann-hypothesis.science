# GAP-001 — Three.js 的 Request credentials 选项触发敏感导出审阅

**状态：实际观察到，尚未修复；未向上游提交。** 当前为源码冻结后的新增观察，不属于已冻结构建输入。

## 观察与复现

在 Open-Science 1.4.0 的真实主会话中，从已生成的研究展示 HTML 原生导出。产品创建了候选包但暂停交付，返回 `package_sensitive_content`。展开产品“敏感内容证据”，两处均定位到 Three.js FileLoader 的浏览器 Request 选项：

```js
credentials:this.withCredentials?"include":"same-origin"
```

一处在原生产物 HTML，另一处在为了 Fork 重建而携带的 `reference/classroom/scene/three-gltf.min.js`。这是浏览器请求模式选择表达式；该命中不是密钥字面量。产品把它分类为 `assignment`、label 为 `credentials`，要求用户对具体候选包批准。这里记录命中范围，不宣称全部研究内容已通过独立隐私审计。

## 身份与环境

- 检查项：export；报告 `.local/acceptance/lifecycle/report.json`。
- 原生输入包：本步骤从真实会话导出，尚无输入包；未交付的候选包 SHA-256 为 `ba48216ccc595c459f39ffc5a548cc69df8618f3d9e382493cfd8a8c8c5955b1`，6,418,222 字节、425 文件，包含会话历史。
- 案例冻结提交：`0fc99e3803e58d043c094baebc68a6063fcd30a8`。
- Open-Science 服务自报 1.4.0；官方 npm CLI 1.4.0。源码参考基准为 `3c7ac38a58b41dc98fcaf48a5395332d75009acd`，未重新编译已安装应用。
- macOS arm64；实际主会话 `01a2366a-a571-7831-ada1-24223952407b`。
- 导出 operation：`3510d85d-bd26-44e8-a59f-f84afc7c1d08`。
- 实际候选及库文件未为绕过检查而修改。

最小已执行步骤：在会话内生成含该库的自包含 HTML，保留生成输入，调用原生 `session export`，打开产品敏感内容证据。尚未创建一个仅包含此表达式的独立最小会话，故此记录是实际案例复现，不宣称已经完成最小化回归测试。

## 证据与处理

- `.local/acceptance/lifecycle/export.json`：初次命令仅重定向 stdout，此文件为空，不作为证据；真实候选过期状态见 `export-resume-state.json`，重试候选见 `export-pending-retry.json`。
- `.local/acceptance/lifecycle/sensitive-export-dialog.txt` 和 `.png`：实际产品展开后的上下文。
- `.local/acceptance/lifecycle/environment.json`：实际环境与版本边界。
- 正式页面 HTML SHA-256：`b16056f92473d372cf9541970252be9c1141ea1073dfc683af1363bd582b1236`。

分类：产品敏感内容识别中的代码表达式误报。建议在保守识别凭据的同时，准确识别 Request 的已知模式选项；需要独立回归测试，不能宽泛忽略所有 credentials 字段。当前按产品规定请求用户审阅，不代批、不删除库代码规避识别。修复及修复后验证均未执行。

## 2026-12-02 授权后续验收

用户明确允许保留上述代码并在本地完成导出、导入、Fork N=40、再导出和再导入。原候选过期后重建 N20 包，内容命中范围相同；实际交付 SHA-256 `09755cda63e8dd5cc5a08fa5de372ffd4bcd0b676c221d6bebaad29215239eff`，见 `export-completed.json`。N40 再导出多一份新页面内相同表达式，共三处，valueHash 均为 `e1ddde9f3548bb3b1cf29791a1b6b742c364785e6f004585823182bb4c35759f`。沿用用户对该代码及本地再导出的明确授权，未改写库；实际交付 SHA-256 `2df5e5ea2a0a875720481fe4f0a77b2e2fd655fa64019287f492a4981882a2bb`。证据：`reexport-sensitive-dialog.txt`、`reexport-authorization.md`、`reexport-completed.json`。问题仍未修复，授权放行不等于识别规则修复。全部路径相对于 `.local/acceptance/lifecycle/`。

后续MIME元数据修正产生的新包仍仅命中上述相同代码的三份副本，已沿用同一内容范围的用户许可本地交付；最终包SHA-256 `418d42bf16073e2ce1caaec685650936c80054e5408c27d057c43ba7e96a8bf5`，见 `reexport-fixed-sensitive-dialog.txt`、`reexport-fixed-authorization.md` 与 `reexport-fixed-completed.json`。
