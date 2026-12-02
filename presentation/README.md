# 研究展示页：教室首实现

`content.json` 描述研究内容、稳定内容 ID 和证据入口；`classroom/layout.json` 保存教室槽位、相机与展品布局。模板和控制器分别位于 `classroom/page.html`、`classroom/app.js`。

构建器使用真实实验目录中的 `run.json`，验证其中 `files` 的大小与 SHA-256，读取真实图表、表格与代码快照。不会补写实验输出，也不会生成 `.science`。

## 本地构建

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

在没有 `.git` 的会话或 Fork 中：

```sh
node scripts/build-presentation.mjs \
  --run-dir runs/n40 \
  --reference-dir reference/classroom \
  --source-record presentation-source.json \
  --out-dir presentations/n40 \
  --release
```

构建器会逐个核对携带源码清单中的文件，不依赖原机器路径。`sourceIdentityMethod` 为 `transported-source-record`，`sourceDirty` 为 null（该目录没有执行 Git 工作树判定）。该清单证明文件与记录一致，不是远端 Git 认证服务。参数 `--release` 仅要求构建源码身份满足约束，不表示研究、导入或再分发审核通过。

未提供清单时，构建器记录本地 Git HEAD 与脏状态；没有 Git 时保留 null，不编造提交号。

## 查看与验收

页面包含教室、图表与数据、证据、继续研究四个视图。零点滑块只读取已有结果。选择“Use reading view”可关闭 3D；URL 加 `?view=2d` 可在不请求 WebGL 的情况下打开文本和图表。脚本暴露只读用途的 `window.presentationDiagnostics`，供观察实际场景载入、板数和动态零点数，不将这些字段当作原生导入或科学审核结果。

构建记录默认将浏览器、原生导入和科学审核保持 false。真实验收应另存证据，不修改构建记录来冒充执行。参考场景及完整嵌入资源的再分发许可仍需逐项确认。
