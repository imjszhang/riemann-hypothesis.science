# 《临界线》教室发行记录

**2026-12-30 · 教室发行 `0.4.1`**　[更新说明](../CHANGELOG.md) · [独立校验值](SHA256SUMS) · [验收记录](../STATUS.md)

**Classroom v0.4.1** adds live language switching to the 4F sample seminar in the [four-floor research building](../presentation/README.en.md#explore-the-research-building). Press **M** to explore sources, try an experiment or review a reading list with an [Agent](../mcp/README.en.md). Unmodified installations of `0.2.0-alpha.1`, `.2`, `.3`, `0.3.0` and `0.4.0` can upgrade directly. See [GitHub Release](https://github.com/imjszhang/riemann-hypothesis.science/releases/tag/v0.4.1) for the full archive and the standalone HTML.

For a first install, download [the classroom](https://riemann-hypothesis.science/classroom.tar.gz) or use the [backup site](https://imjszhang.github.io/riemann-hypothesis.science/classroom.tar.gz). Check the archive against the [release checksums](SHA256SUMS), unpack it and open `presentation.html` offline. The bilingual README explains how to start the local preview.

Already using the classroom? Follow the [Agent guide](https://riemann-hypothesis.science/agent.md) to upgrade or restore the previous program from your backup while keeping your work. The `use` command below only selects a version in a maintainer’s local release library. It leaves installed copies and the public sites unchanged.

| 教室版本 | 文件 | 来源与用途 |
| --- | --- | --- |
| `0.4.1` | `classroom-0.4.1.tar.gz` · 4,995,652 字节 | [双语研讨与实验复核](../docs/reviews/2026-12-30-classroom-0.4.1/README.md)支持放映中切换语言，保留追问与原始记录。教室源码快照为 `41de4688f6010fbc5840af9bab62a12d4407460f`。 |
| `0.4.0` | `classroom-0.4.0.tar.gz` · 4,992,865 字节 | [研究教学楼](../presentation/README.md#从一楼走进教学楼)提供六条导读、来源观测、可复算实验和研讨委托。教室源码快照为 `15daee9d982b4b0b7cc25ae69288f7d20b5141a8`。 |
| `0.3.0` | `classroom-0.3.0.tar.gz` · 4,454,158 字节 | [智能球](../presentation/README.md#使用-agent-智能球)旁常驻一句提示，点球换句，点气泡复制。按需准备实验环境，记录输入和输出。教室源码快照为 `4a24f97c7ca6cee036cf98367aa90bc591d9403e`。 |
| `0.2.0-alpha.3` | `classroom-0.2.0-alpha.3.tar.gz` · 4,378,145 字节 | 仅本机发行。研究桌上方首次加入智能球，点球打开提示词面板。发行源码快照为 `26802601c477aee48efa1433e19d380d8111cb5d`。 |
| `0.2.0-alpha.2` | `classroom-0.2.0-alpha.2.tar.gz` · 4,342,172 字节 | 已在[主站](https://riemann-hypothesis.science/)和[备用站](https://imjszhang.github.io/riemann-hypothesis.science/)发布。包含可直接打开的双语 `presentation.html`、源码、CLI、MCP、实验脚本和双语说明。开场从 1859 年的德国讲起。 |
| `0.2.0-alpha.1` | `classroom-0.2.0-alpha.1.tar.gz` · 2,213,313 字节 | 最早分发的原包，源自本地 Git 对象 `a997a5b0ebb3012cf59bff43606857340cf12b44:classroom.tar.gz`。只改下载文件名，内容逐字节保留。旁边的 HTML 由旧包在本机重建，开场先讲台阶。 |

## 已安装的教室怎么升级

打开官网[安装与升级](https://riemann-hypothesis.science/?lang=zh-CN#start)，点**复制升级提示词**，发给能操作这台电脑的 Agent。[备用入口](https://imjszhang.github.io/riemann-hypothesis.science/?lang=zh-CN#start)提供同一套工具。保存正在编辑的内容。若 Agent 找到多份安装，请指出平时使用的目录和网址。

支持原始解压版 `0.2.0-alpha.1`、`0.2.0-alpha.2`、本机发行的 `0.2.0-alpha.3`、正式 `0.3.0` 和 `0.4.0` 直接升级到 `0.4.1`。已是新版时只检查。直接打开单个 HTML、源码仓库、自定义程序或遇到文件冲突时需要单独核对。不要用空教室覆盖原目录。

**用过标为 0.3.0 的教学楼预览包？** 程序内容与正式版不同，升级检查会停止。先导出要保留的研读材料，备份整个预览目录和外置数据。将正式包解压到另一个空目录，关闭旧服务后沿用原浏览器和预览地址。两份目录的本地数据彼此独立，核对个人文件后再迁移。

- 看板、短片、语音缓存、实验记录、导出文件、更新候选以及个人新增文件在本机核对后保留。外置片库和自定义环境要保留原位置与配置，单独备份。
- 语言、面板偏好、研究资料夹、研究问题、关注主题、上次访问记录和待核候选由浏览器保存。沿用原浏览器配置、协议、主机名和端口。若看到空白，先核对网址。不要清理浏览器数据，目录备份不含浏览器存储。
- Agent 会告知原安装的备份路径。留出再存一份原安装的空间，在确认数据之前保留备份。如需回退，请告诉 Agent 使用该备份恢复旧程序，同时保留现有数据。退回旧版后，旧界面可能无法显示新观测、委托和关联回卡。保留文件，再升级到 `0.4.1` 后复查。参见[升级指南](https://riemann-hypothesis.science/agent.md)。

## 维护者如何切换本地发行库版本

发行库在项目根目录下的 `.local/classroom-releases/`。每个版本独占一个目录。想直接阅读，打开 `current/presentation.html`。需要 Agent 时，把所选版本的压缩包解到新目录，在那里运行 `npm run preview`，再打开终端给出的地址。

在仓库根目录运行下列命令。星号表示当前选中的版本。

```sh
npm run classroom:release -- list
npm run classroom:release -- verify
npm run classroom:release -- use 0.2.0-alpha.1
npm run classroom:release -- use 0.2.0-alpha.2
npm run classroom:release -- use 0.2.0-alpha.3
npm run classroom:release -- use 0.3.0
npm run classroom:release -- use 0.4.0
npm run classroom:release -- use 0.4.1
```

`use` 先校验目标，再一次性替换本机的 `current` 软链接。切换后重新打开入口。已解压的副本、正在运行的预览、个人片库和网站保持原状。要回退已安装的教室，请按上节说明让 Agent 从备份恢复程序。

## 核对文件

`verify` 检查包、页面、构建记录、覆盖记录、源码快照和清单的 SHA-256，并比对版本号与构建来源。也可以只用系统工具。第一条指令用仓库另存的校验值核对发行库的六个版本，第二条核对选中版本的所有文件。

```sh
(cd .local/classroom-releases && shasum -a 256 -c ../../classroom/SHA256SUMS)
(cd .local/classroom-releases/current && shasum -a 256 -c SHA256SUMS)
```

只下载一个包时，在解压前用 `shasum -a 256 文件名` 对照[独立校验值](SHA256SUMS)中的同名条目。校验值能检测字节变化，不提供发布者签名。发行库位于 Git 忽略的目录，迁移或清理工作区前请保留完整版本目录和校验值。

## 复现和下一版

每版的 `source.bundle` 保存打包所用的独立 Git 快照。清单中的 `sourceCommit` 属于该快照，和项目主分支分开。在有 Git 和 Node.js 的环境中，可从仓库根目录重建并比较页面。基线使用 Node.js 24.24.0。

```sh
release="$PWD/.local/classroom-releases/0.4.1"
work=$(mktemp -d)
git clone -c core.autocrlf=false "$release/source.bundle" "$work/source"
(cd "$work/source" && node scripts/build-unified-presentation.mjs --release --out-dir "$work/output")
cmp "$work/output/presentation.html" "$release/presentation.html"
```

1. 教室版本以根目录 `package.json` 为准，锁文件同步。下一次预览版可用 `npm version prerelease --preid=alpha --no-git-tag-version` 递增。先运行 `npm ci`、`npm run validate` 和 `npm test`。
2. 运行 `npm run classroom:release -- build`。工具按文件清单提取当前教室，以隔离快照生成页面和下载包。同号目录拒绝覆盖，新版本不会自动启用。需要复原某次发行时，优先恢复备份目录。再次打包会产生新的快照时间和标识。
3. 用 `verify 版本号` 校验新目录。分别从压缩包试读中英文、检查 Agent，再单独记录新版本的摘要和变更说明，最后用 `use 版本号` 切换。所有命令都可用 `--dir 路径` 指定独立试验目录。
4. `import-legacy` 只用于从已有 Git 对象取回最早的原包，先比对固定摘要，再生成配套文件。它不会找网站下载文件。原生科研包有独立的[历史归档](../docs/archive/open-science/README.md)，不参与教室编号。
