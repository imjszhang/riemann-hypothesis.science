# 研究展示页：统一项目入口

`content.json` 描述研究内容、稳定内容 ID 和证据入口；`classroom/layout.json` 保存教室槽位、相机与展品布局。模板和控制器分别位于 `classroom/page.html`、`classroom/app.js`。

构建器使用真实实验目录中的 `run.json`，验证其中 `files` 的大小与 SHA-256，读取真实图表、表格与代码快照。不会补写实验输出，也不会生成 `.science`。


## 当前统一构建

统一入口支持原研究专题与 OpenAI/math 专题；后者包含实际 N20/N40 两次实验。当前实现由 `presentation/catalog.json` 定义专题，`presentation/adapters/` 核对并适配输入，`presentation/unified/` 提供共同阅读界面和一个教室场景。原研究不被转换成伪造的新运行。设计见 [统一展示设计](../architecture/unified-presentation.md)。

在本机准备完整旧包参考目录与真实实验目录，输出到新的目录：

```sh
npm run presentation:build:unified -- \
  --legacy-dir .local/presentation-reference/classroom \
  --run-dir n20=/path/to/actual/runs/n20 \
  --run-dir n40=/path/to/actual/runs/n40 \
  --out-dir .local/unified-builds/new-build
```

`--legacy-record` 可另行指定已核对的提取清单，便于直接读取真实 Session 根目录的127份原始材料。省略时读取参考目录中的 `extraction-record.json`。构建只转换和展示既有结果，不运行旧科学代码。输出目录必须新建，父目录预先准备。

发布前冻结干净的源码提交，使用新构建器 `--write-source-record NEWFILE` 生成源码清单；在 Session 中携带清单列出的源码，再用 `--source-record FILE --release` 构建。历史单实验构建器的源码清单不适用于统一构建器。新增专题及其必需原件同样须随 Session 保存并核对。

发布时沿用唯一逻辑 `presentation.html`，附带构建记录和内容覆盖记录；数值运行保留各自原始身份，HTML 的 producer 为实际构建运行。同步 Notebook 当前副本与 `PRESENTATION.md` 前先保留旧字节，避免当前副本仍是旧N40页面。实际导出和再导入证据单独记录，不改旧报告。

新增普通内容或无计算的阅读专题可使用目录配置；新格式由适配器处理，新交互由组件处理。不要求每个专题都带数值run或六块板，不把这些配置当作 Open-Science 原生格式。

## 历史单实验构建

需要 Node.js 22.13+，不增加 npm 依赖。先运行数值实验，准备经原包清单验证的本地参考目录，再执行：

```sh
node scripts/build-presentation.mjs \
  --run-dir .local/runs/n20 \
  --reference-dir .local/presentation-reference/classroom \
  --out-dir .local/presentation-builds/n20
```

输出目录必须不存在，其父目录需要存在。输出为自包含 `presentation.html`、去除旧研究内容后的 `static-room.glb` 和 `build-record.json`。既有输出不覆盖。

参考目录需要 `extraction-record.json`、`scene/classroom.glb`、`scene/three-gltf.min.js` 与 `scene/Three-LICENSE.txt`。构建器核对参考包身份和这些文件的清单哈希。完整原版材料仅保留在被忽略的本地目录，不复制进源码。

静态模型转换移除旧零点、曲面、屏幕和手册展品，清空六块板材质，并重新打包仅被剩余模型引用的几何和图像。运行时从当前 run 创建新的零点刻度、动态黑板和文本。N=20 → N=40 无需 Blender。

## 可携带源码身份

准备正式构建时，先提交代码并保持工作树干净：

```sh
node scripts/build-presentation.mjs --write-source-record .local/presentation-source.json
```

此命令从真实 Git HEAD 读取固定的构建源文件，并核对工作树字节，输出含真实提交号与各文件哈希的清单。将清单、清单列出的源码（保留相对目录）、实验输出和参考资源一起保存进真实会话。

在没有 `.git` 的会话或 Fork 中，以下按本次实际布局执行：源码和清单放在 Notebook data 的 `implementation/`，命令从 Notebook data 根目录运行：

```sh
node implementation/scripts/build-presentation.mjs \
  --run-dir runs/n40 \
  --reference-dir reference/classroom \
  --source-record implementation/presentation-source.json \
  --out-dir presentations/n40 \
  --release
```

构建器会逐个核对携带源码清单中的文件，不依赖原机器路径。`sourceIdentityMethod` 为 `transported-source-record`，`sourceDirty` 为 null（该目录没有执行 Git 工作树判定）。该清单证明文件与记录一致，不是远端 Git 认证服务。参数 `--release` 仅要求构建源码身份满足约束，不表示研究、导入或再分发审核通过。

未提供清单时，构建器记录本地 Git HEAD 与脏状态；没有 Git 时保留 null，不编造提交号。

## 查看与验收

页面包含教室、图表与数据、证据、继续研究四个视图。零点滑块只读取已有结果。选择“Use reading view”可关闭 3D；URL 加 `?view=2d` 可在不请求 WebGL 的情况下打开文本和图表。脚本暴露只读用途的 `window.presentationDiagnostics`，供观察实际场景载入、板数和动态零点数，不将这些字段当作原生导入或科学审核结果。

构建记录默认将浏览器、原生导入和科学审核保持 false。真实验收应另存证据，不修改构建记录来冒充执行。参考场景及完整嵌入资源的再分发许可仍需逐项确认。

## 发布到真实 Session

产品机制和项目约定的完整边界见 [Open-Science 1.4.0 边界](../architecture/open-science-boundary.md)。这一步使用会话内原生 `write_artifact_file` 能力；本仓库构建脚本不会调用它，也不存在本项目自建的 Artifact 注册服务。

1. 将实际需要续做的实验代码、依赖信息、来源快照、展示源码清单和参考资源保存到当前 Session 的 Notebook data。该目录的普通文件也在产品导出收集范围内，不必为了入包把每个支持文件发布为 Artifact。核对实际 inventory/omissions，不能只看文件在本机存在。
2. 在真实 Notebook 计算并生成页面，分别记录数值运行与构建运行的真实 ID。
3. 将主要结果发布为 Artifact。对已存在文件使用 `source: {kind: "localPath", path: "相对当前Notebook data的实际路径"}`，显式填写下表 MIME；Notebook 产出的文件传入对应 `producerRunId`。导入的历史运行与本次实际运行不能混用。
4. 核对产品返回的 artifact/version ID，并通过产物列表/实际文件核对 MIME、producer、大小和 SHA-256。发布响应本身未必回显全部字段；不可把提交参数当成已经存储成功的证据。
5. 实际打开 HTML 与图表后再原生导出；导入后检查最新版本和 Notebook 历史，Fork 后再计算。若修正元数据，创建新版本、保留旧版本和失败记录，再导出到新文件并复验。

| 本案例发布名称 | 实际来源（N40示例） | 显式 MIME | 执行来源 |
|---|---|---|---|
| `run-n40.json` | `runs/n40/run.json` | `application/json` | 数值 Notebook run |
| `zeros-n40.csv` | `runs/n40/zeros.csv` | `text/csv` | 数值 Notebook run |
| `report-n40.md` | `runs/n40/run-report.md` | `text/markdown` | 数值 Notebook run |
| `zero-locations-n40.svg` | `runs/n40/figures/zero-locations.svg` | `image/svg+xml` | 数值 Notebook run |
| `residuals-n40.svg` | `runs/n40/figures/residuals.svg` | `image/svg+xml` | 数值 Notebook run |
| `presentation.html` | `presentations/n40/presentation.html` | `text/html` | 构建 Notebook run |
| `presentation-build.json` | `presentations/n40/build-record.json` | `application/json` | 构建 Notebook run |

若另行发布 `static-room.glb`，使用 `model/gltf-binary`；固定源码清单使用 `application/json`。源码清单或外部来源文件若并非 Notebook 生成，不编造 producerRunId。数值产物按运行区分；展示页始终使用 `presentation.html`，构建记录使用 `presentation-build.json`，后续研究在同一逻辑产物下发布新版本。历史页面保留为证据，不列作并行当前入口。

上游的 MIME 字段为可选，接口说明允许扩展名推断；本项目显式填写是针对实际预览问题的操作约定，不宣称上游强制要求。第一次 N40 包的主要成果缺 MIME，HTML 预览失败；在同一逻辑产物下新增正确 MIME 的版本后，字节和原 producer 均保持，原生再导出/再导入预览通过。原失败与修正见 [GAP-002](../upstream/gaps/GAP-002-artifact-mime-preview.md)。
