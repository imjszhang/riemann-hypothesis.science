# RFC：将 Presentation 内置为 Open-Science 宿主主界面与能力协议

**状态**：架构草案与基准原型（Draft / Reference Prototype）  
**基线产品版本**：起草时为 Open-Science `v1.4.0`（commit `3c7ac38a58b41dc98fcaf48a5395332d75009acd`）；2026-12-20 项目基准已切换为 `v1.4.5`，其新增的包级 `introduction.html` 附件与本提案相关，尚未据此修订本文（见 `architecture/open-science-boundary.md`）  
**上游提交状态**：未提交 PR/Issue（本地原型、单元测试与浏览器验证已完成；本文件不代表上游已采纳、合并或发布）  
**关联记录**：`architecture/unified-presentation.md`、`architecture/open-science-boundary.md`、`upstream/gaps/GAP-002-artifact-mime-preview.md`

---

## 1. 背景与实测问题

在 Open-Science `v1.4.0` 中，`.science` 包的交互式展示页面只能作为单个离线自包含 HTML Artifact（例如 `presentation.html`）在 `sandbox="allow-scripts"` iframe 内预览。本基准案例（`riemann-hypothesis.science`）为了在 v1.4.0 约束下同时提供 3D 研究教室、同源 2D 阅读视图、21 张原研究图与实算图、五条声明阅读器、全部过程文件以及离线可播的原生 Research Film，不得不把运行库、基础场景资产与包内已有文件全部重复打包进同一个 HTML 文件。

以下是基于本案例真实本地构建产物（`.local/unified-builds/spatial-core-polished-v2/presentation.html` 与 v5 原生包 `.local/packages/riemann-classroom-entry-validated.science`）的实测字节统计：

| 组成部分 | 实测字节数 | 占比 / 备注 | 在 `.science` 包中的冗余性质 |
|---|---:|---|---|
| 含内嵌短片的离线 `presentation.html` 总计 | `23,298,056` B（22.22 MB） | 完整自包含 | 全部额外叠加在原包体积之上 |
| 其中：`Three.js` + `GLTFLoader` 引擎代码 | `708,493` B（692 KB） | 3.0% | 通用渲染框架，每个包重复携带 |
| 其中：`classroom.glb` 通用教室 3D 骨架（base64） | `2,109,989` B（2.01 MB） | 9.1% | 通用主题资产，每个包重复携带 |
| 其中：21 PNG + 4 SVG 图像（base64） | `3,321,634` B（3.17 MB） | 14.3% | 与 Notebook `data/` 中原文件完全重复 |
| 其中：`proof_reading.html`（内嵌文本） | `265,624` B（259 KB） | 1.1% | 与 Notebook `data/` 中原文件完全重复 |
| 其中：文档/源码/CSV/JSON 文本记录 | `2,283,540` B（2.18 MB） | 9.8% | 与 Notebook `data/` 中原文件完全重复 |
| 其中：gzip + base64 编码的原生短片 `player.html` | `14,102,088` B（13.45 MB） | 60.5% | 原片 `24,377,185` B 已存于 `.research-films/`，此处再次复制 |
| 不含短片的离线 `presentation.html`（`spatial-core-v2`） | `9,180,527` B（8.76 MB） | 仍含 8.76 MB 冗余 | 仍重复携带引擎、教室模型与 156 项包内文件 |
| 对比：纯语义声明 `presentation/catalog.json` | **`9,071` B（8.9 KB）** | — | 仅声明项目交付物与参考资源元信息 |
| 对比：编译后纯语义清单 `{ project, catalog }` | **`62,919` B（61.4 KB）** | **下降 >99.3%** | 7 项交付物 + 14 项参考资源 + 完整过程路径与 SHA-256 指针 |

此外，单纯依靠离线 HTML Artifact 存在四项结构性限制：

1. **包体积膨胀与双重存储**：v5 原生 `.science` 包为 `79,114,677` B（75.45 MB），而仅 `presentation.html` 就带来 9–23 MB 的二次拷贝。
2. **展示页只是只读死页面**：在 `sandbox="allow-scripts"` 内，页面无法直接调用宿主能力——不能在点击“Fork 续做”时拉起原生 Fork 工作流，不能点击源码路径跳转到 Notebook 单元格或文件预览器，也不能直接调用原生 Research Film 播放器。
3. **预览可靠性易受单文件元数据影响**：如 `GAP-002` 所记录，单个 HTML Artifact 缺少显式 MIME 元数据时即可导致预览空白。
4. **主题无法随产品统一升级**：每个历史 `.science` 包冻结了导出当天的 UI 样式、无障碍支持与 3D 渲染修复；若产品演进出新的展示主题（如 3D 教室、出版阅读视图、时间线/图谱视图），旧包无法自动受益。

---

## 2. 目标架构：宿主内置 Presentation，包内只保留单副本数据与轻量语义清单

核心原则：**展示框架、主题与宿主接口归 Open-Science 产品内置；研究数据、代码、成果文件与语义清单归 `.science` 包所有。**

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                     Open-Science Built-in Presentation Host             │
│  ┌──────────────────────┐  ┌─────────────────────┐  ┌────────────────┐ │
│  │ Presentation Core    │  │ Built-in Drivers    │  │ Open-Science   │ │
│  │ - Semantic Catalog   │  │ - Classroom 3D      │  │ HostBridge     │ │
│  │ - Focus Surface      │  │   (Three.js + GLB)  │  │ - readText/Bin │ │
│  │   (Companion/Theater)│  │ - Editorial 2D      │  │ - getAssetUrl  │ │
│  │ - PresentationApp API│  │ - Future Themes ... │  │ - loadMediaHtml│ │
│  └──────────┬───────────┘  └─────────────────────┘  │ - invokeAction │ │
│             │                                       └───────┬────────┘ │
└─────────────┼───────────────────────────────────────────────┼──────────┘
              │ reads manifest + single-copy files on demand  │
              ▼                                               ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                        .science Session Package                         │
│  - presentation.catalog.json (~10–60 KB, presentation-agnostic)        │
│  - Notebook data/ (single copy: docs, code, CSV, figures, proofs)      │
│  - Native .research-films/<id>/player.html (single copy, never duped)  │
│  - Optional custom 3D exhibits / domain widgets (project-specific only)│
└─────────────────────────────────────────────────────────────────────────┘
```

### 职责切分矩阵

| 能力 / 资产 | 归属位置 | 理由 |
|---|---|---|
| Three.js、GLTFLoader、通用教室 `classroom.glb`、Markdown/表格渲染器 | **Open-Science 内置** | 通用基础设施，所有 `.science` 包共享，零重复体积，可随产品升级 |
| 展示内核（资源目录、右侧伴随面板 / 居中影院双态、深链、驱动注册表） | **Open-Science 内置** | 导入 `.science` 后即作为默认主界面，同时允许切换到 Notebook / Files / Runs |
| 展示驱动（`classroom` 3D 教室、`editorial` 2D 出版视图、未来主题插件） | **Open-Science 内置 + 可扩展插件** | 教室只是 presentation 形态之一，不写死在 `.science` 数据 schema 中 |
| 语义资源清单（`deliverables[]` + `references[]` + `process` 溯源指针） | **`.science` 包内** | 纯语义 JSON（~9–63 KB），严禁包含 `zone`/`slot`/`camera`/`coords` 等展示坐标 |
| 原始研究文件、图表、代码、CSV、原生短片 `player.html` | **`.science` 包内（单副本）** | 宿主按路径与 SHA-256 校验按需读取，无需 base64 二次编码塞进 HTML |
| 案例专属自定义展品或交互组件（可选） | **`.science` 包内（声明式扩展）** | 仅极少数领域专属可视化随包携带，通过受控沙盒挂载 |

---

## 3. 双向接口契约（已在基准原型中实现并单测验证）

本原型将协议严格拆分为两个方向，已在 `presentation/unified/host-bridge.js` 与 `presentation/unified/app.js` 中落地。

### 3.1 Presentation → Open-Science：`OpenScienceHostBridge`（`version: 1`）

当页面运行在 Open-Science 宿主内时，宿主通过注入对象（原型中为 `window.__OPEN_SCIENCE_HOST__`）或内置模块提供以下最小接口；离线打开单个 HTML 时自动回退到 `StandaloneHostBridge`：

```ts
export interface HostCapabilities {
  readResource: boolean;   // 按 resourceId / storagePath 读取包内文本与二进制文件
  readMedia: boolean;      // 按需流式读取原生短片或 HTML 视频
  openFilm: boolean;       // 调起 Open-Science 原生 Research Film 播放器
  openFile: boolean;       // 在宿主文件浏览器/编辑器中定位指定包内文件
  openRun: boolean;        // 跳转到对应 Notebook 运行单元格与日志
  forkSession: boolean;    // 一键基于当前只读包创建可写 Fork 会话并带入续做上下文
  mutateCatalog: boolean;  // 可写会话中新增/整理语义目录条目（导入只读态必须为 false）
}

export type HostActionType = 'openFilm' | 'openFile' | 'openRun' | 'forkSession' | 'mutateCatalog';

export interface HostActionResult {
  ok: boolean;
  supported: boolean;
  action: HostActionType;
  message?: string;
  reason?: string;
  result?: unknown;
}

export interface OpenScienceHostBridge {
  readonly version: 1;
  readonly id: string; // 例如 'open-science-desktop' | 'open-science-web' | 'standalone-offline'
  readonly capabilities: HostCapabilities;

  getData?(): unknown;
  getResourceMeta?(resourceId: string): ResourceMeta | null;

  // 单副本按需读取（宿主返回 null 时可优雅回退到内嵌副本）
  readTextSync?(resourceId: string): string | null;
  readText(resourceId: string): Promise<string | null>;
  readBinarySync?(resourceId: string): Uint8Array | null;
  readBinary?(resourceId: string): Promise<Uint8Array | ArrayBuffer | null>;
  getAssetUrlSync?(resourceId: string): string;
  getAssetUrl(resourceId: string): Promise<string>;

  // 原生影片 / HTML 视频流式读取
  hasInlineMedia?(item: SemanticItem): boolean;
  loadMediaHtml(item: SemanticItem): Promise<string | null>;

  // 受能力门控的宿主原生动作
  invokeAction(type: HostActionType, payload?: Record<string, unknown>): Promise<HostActionResult>;
}
```

**渐进增强与能力门控原则**：
- UI 仅在 `host.capabilities.<action> === true` 时渲染对应宿主按钮（例如「在 Open-Science 中一键 Fork 续做」「跳转到 Notebook 运行单元格」「在 Open-Science 中打开原文件」「在 Open-Science 原生播放器打开」）。
- 当调用未声明支持的能力时，`resolveHostBridge` 统一拦截并返回 `{ ok: false, supported: false }`，保证离线只读场景零死链、零异常。

### 3.2 Open-Science / Agent → Presentation：`PresentationApp` 与 `postMessage`

供 Open-Science 宿主壳层（侧栏切换、命令面板、研究 Agent 导览、深链分享）以及无头验证脚本调用的统一控制面：

```ts
export interface PresentationApp {
  readonly version: 1;
  readonly hostId: string;
  readonly capabilities: Readonly<HostCapabilities>;

  getState(): PresentationState;
  listItems(filter?: { category?: 'deliverable' | 'reference'; kind?: string; scope?: string; query?: string }): ItemSummary[];

  openItem(itemId: string, opts?: {
    tab?: 'content' | 'process';
    mode?: 'companion' | 'theater';
    chapterId?: string;
    focusScene?: boolean;
  }): boolean;
  closePanel(opts?: { easeCameraHome?: boolean }): boolean;
  openDirectory(opts?: { filter?: 'all' | 'deliverable' | 'reference'; query?: string }): boolean;

  setPresentation(id: 'classroom' | 'editorial' | string, opts?: Record<string, unknown>): Promise<PresentationState | null>;
  focusVista(name: 'overview' | 'labs' | 'media' | 'shelf'): boolean;
  setBoardDeck(studyId: string, page?: number): boolean;
  selectRun(studyId: string, runId: string, opts?: { tab?: 'content' | 'process' }): boolean;
  getDeepLink(overrides?: Record<string, string | number | boolean | null>): string;
  invokeHostAction(type: HostActionType, payload?: Record<string, unknown>): Promise<HostActionResult>;

  on(event: 'statechange' | 'itemopen' | 'itemclose' | 'presentationchange' | 'runchange', fn: (detail: unknown) => void): () => void;
  off(event: string, fn: (detail: unknown) => void): void;
}
```

**受控 `postMessage` 协议**（适用于桌面端或 Web 端将 Presentation 放入独立 iframe 时）：
- 命名空间：`namespace: 'open-science-presentation'`，`version: 1`。
- 允许动作白名单：`ping`、`getState`、`listItems`、`openItem`、`closePanel`、`openDirectory`、`setPresentation`、`focusVista`、`setBoardDeck`、`selectRun`、`getDeepLink`。
- **关键安全约束**：
  1. 仅接受来自 `window.parent`、`window.opener` 或 `window` 的指令，**严格拒绝来自子沙盒 iframe**（如 `#mediaFrame` 影片或 `#proofFrame` 证明阅读器）的任何控制消息，防止研究包内的任意 HTML 通过消息提权。
  2. `invokeHostAction` 不纳入外部 `postMessage` 白名单，必须由用户显式交互或受信任宿主上下文触发。

**URL 深链规范**（方便宿主路由、分享链接及 Agent 定位）：
- `?view=2d` 或 `?presentation=editorial`：零 WebGL 启动，直接进入同源 2D 出版阅读视图。
- `?vista=overview|labs|media|shelf`：进入教室时直接聚焦指定空间视角。
- `?board=<studyId>&boardPage=<n>`：切换北墙推拉黑板专题页。
- `?run=<runId>`：预选实验演进版本（如 `n20` / `n40`）。
- `?item=<itemId>&tab=content|process&mode=companion|theater&chapter=<chapterId>`：直达任意交付物成果、其「过程与溯源」或参考书架文档。

---

## 4. 安全与科学真实性不变量

若上游采纳内置 Presentation Host，建议保留以下四条硬约束（与本基准案例的生命周期门禁一致）：

1. **沙盒隔离不变**：任何来自 `.science` 包的用户 HTML（如 `player.html`、`proof_reading.html` 或自定义 HTML 视频）仍须渲染在受限 `sandbox="allow-scripts"` iframe 中，且不得访问宿主 `HostBridge` 权限。
2. **哈希与来源归因强制校验**：宿主按 `storagePath` 读取包内资源时，对清单声明了 `sha256` 的条目执行一致性校验；跨研究条目（如本案例中 OpenAI/math Family 003 的 7/8 结果与 Alpöge / Lean 完整 RH 归档）保持独立 `scope` 与 `attribution`，不得合并背书。
3. **成果前台化与过程按需钻取**：导入 `.science` 包后的默认主界面优先展示面向读者的交付物与参考资源；代码、原始 CSV/JSON、日志、运行对比与全包覆盖表绑定在各自交付物的「过程与溯源」层级内，避免把调试信息直接堆在首页。
4. **离线与无 WebGL 降级必达**：宿主内置至少一个零 WebGL 依赖的同源阅读驱动（如 `editorial`），并在 WebGL 不可用、无障碍偏好或显式参数时自动降级，同时清晰标识需联网的外部参考链接。

---

## 5. 与 Open-Science `v1.4.0` 的平滑兼容与迁移路径

本方案不要求破坏现有 `open-science-session` v1 包格式，可分三阶段平滑演进：

1. **阶段 A（当前 v1.4.0 兼容态 — 本原型已完成）**：
   - 继续通过原生 `.science` 导出独立 `presentation.html`（内置 `StandaloneHostBridge` 回退）；无需上游改动即可完整预览与验证语义清单、双态交互和 `PresentationApp` 控制面。
2. **阶段 B（宿主内置 Presentation Core + 向后兼容）**：
   - Open-Science 导入 `.science` 包时按以下优先级决定默认主界面：
     1. 若包内声明了轻量 `presentation.catalog.json`（或 RO-Crate/manifest 中的 presentation 入口声明），直接由 Open-Science 内置 Presentation Host 挂载并注入真实 `OpenScienceHostBridge`；
     2. 否则，若包内存在 `v1.4.0` 时代的自包含 `presentation.html` Artifact，沿用原有沙盒预览（可选通过 `postMessage` 提供外框导航）；
     3. 否则，由宿主根据包内 Artifacts、Research Film、Literature 与 Notebook 自动合成默认语义目录，让**每一个** `.science` 包天然拥有主展示界面。
3. **阶段 C（瘦身导出与生态主题）**：
   - Open-Science 导出新 `.science` 包时默认只写入单副本数据与轻量语义清单（节省 9–23 MB 重复体积），同时保留「导出离线独立 HTML 分享包」的按需选项，兼顾轻量包交换与脱离客户端的纯浏览器分享。

---

## 6. 当前原型验证状态与未完成项

### 已在本地验证
- 语义层解耦校验与不可泄露展示字段门禁：`presentation/adapters/catalog-resources.mjs`（单元测试通过）。
- `HostBridge` 离线回退与 Mock `OpenScienceHostBridge`（验证未内嵌资源的异步读取、二进制 GLB 委派、原生影片流式加载以及 `openRun: false` 能力拦截）：`presentation/unified/host-bridge.js` 与 `tests/unified-presentation.test.mjs`。
- 公开控制面 `window.PresentationApp`、URL 深链与受控 `postMessage` 协议：`presentation/unified/app.js`。

### 尚未执行（明确边界）
- 尚未在 `aipoch/open-science` 仓库编写宿主侧 TypeScript/Electron 集成实现，也未提交上游 Issue / PR。
- 尚未基于本轮代码变更重新执行 Open-Science `v1.4.0` 原生打包、导出与再导入验收（历史 v5 验收记录独立保留，不回填）。
