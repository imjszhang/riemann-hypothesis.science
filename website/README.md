# 《临界线》官网

[正式站](https://riemann-hypothesis.science/) · [中文首页](https://riemann-hypothesis.science/?lang=zh-CN) · [线上 Agent 指南](https://riemann-hypothesis.science/agent.md)

## 分享链接

主按钮只复制首页网址。页面优先采用链接中的语言选择，其次选择浏览器语言列表中首个支持的语种，无法匹配时默认英文。复制的链接跟随页面当前语言，带有 `?lang=zh-CN` 或 `?lang=en`。在「使用方法」第一步也可以直接复制另一种语言的链接，不会切换正在阅读的页面。链接保留当前站点和子路径，不带其他查询参数。

只发网址时，首页和指南都建议 Agent 简单介绍教室并询问是否在本机部署，等用户确认再下载。语言按用户明确要求、最近的用户自然语言、用户所发网址的 `lang`、英文默认值依次选择。纯网址本身不算自然语言。菜单、工具结果、工作区说明与浏览器自动翻译均不能代替用户的语言选择。每轮按同一顺序重新判断。首页内嵌的 `script#agent-entry` 提供 JSON 格式的指南相对地址、选择顺序、首问和确认示例，与[文字指南](agent.md)对应。

| 用户只发网址 | 新对话首问 | 用户确认 | 教室语言 |
| --- | --- | --- | --- |
| [无参数网址](https://riemann-hypothesis.science/) | 英文 | 好 | 中文 |
| [英文链接](https://riemann-hypothesis.science/?lang=en) | 英文 | yes | 英文 |
| [中文链接](https://riemann-hypothesis.science/?lang=zh-CN) | 中文 | yes | 英文 |

以上为没有其他明确偏好时的预期。第三方 Agent 自行决定是否采纳这些提示。若它只介绍了项目，可补一句「帮我在本机部署」或使用首页保留的完整提示词。

## 已安装用户的升级入口

[使用方法](https://riemann-hypothesis.science/?lang=zh-CN#start)提供中英文升级提示词。提示词指向当前站点同目录的 [Agent 指南](agent.md)。升级时 Agent 先核对指南中的升级工具摘要，再对照已分发文件清单。个人数据留在用户本机，详见[用户说明](../classroom/README.md)。

| 官网所选教室 | 可直接升级的已安装版本 |
| --- | --- |
| `0.3.0` | `0.2.0-alpha.1`、`0.2.0-alpha.2` 和本地发行的 `0.2.0-alpha.3` |
| `0.2.0-alpha.2` | 仅 `0.2.0-alpha.1` |
| 其他版本（含 `0.2.0-alpha.3`） | 不提供升级按钮和脚本 |

只支持程序文件与原包一致的解压安装。工具保留安装目录、个人文件和研究环境。遇到未知版本、程序改动或文件冲突时停止。保留同一浏览器配置、主机名和端口，以便继续读取浏览器中的个人数据。

- 构建时只把对应版本的[文件清单](upgrade-releases.json)写入[工具模板](upgrade.mjs)。脚本离线运行，依赖 Node.js 22.13+ 和系统 tar。输出目录中的 `upgrade.mjs` 和指南必须一起更新。
- 文件清单来自对照[发行摘要](../classroom/SHA256SUMS)核验过的原包，逐文件记录 SHA-256。新增版本先核对程序文件变化、个人数据格式和存储键，明确允许的升级方向，更新清单、脚本、说明与测试。未验收的版本不自动开放升级。
- 升级返回的 `backup` 指向安装目录旁的私有目录内的 `previous/`。保留整个私有目录（含同级 `upgrade.json`）、当次指南和工具。回退时使用原备份路径和原端口，恢复原版程序并保留升级后新增的个人数据。若进程中断，先检查同级 `.<安装目录名>.upgrade-lock/recovery.json`。核实原程序、用户文件和进程状态前保留备份、暂存目录和锁。
- 用 `node --test tests/website-{release,upgrade}.test.mjs` 验证选版、升级与回退。缺包时相应升级测试会跳过，不能当作验收通过。另在同一浏览器配置和端口下完成升级、写入新数据、回退和复读，检查升级按钮、手动复制和首次安装。两站部署后再从各自网址核对脚本和包。

## 官网使用哪一版教室

[教室版本文件](classroom.version) 只写一个完整版本号。官网从[教室发行库](../classroom/README.md)取出这一版的压缩包，按[独立校验值](../classroom/SHA256SUMS)核对 SHA-256。页脚的版本、Agent 指南里的版本与摘要、主备站相对下载地址 `./classroom.tar.gz` 都对应同一个文件。

| 操作 | 做法 | 影响 |
| --- | --- | --- |
| 修改首页、文案、视频或指南 | `npm run website:build` | 更新 `.local/website/`。已有下载包的摘要相同就原样保留，连修改时间也不变。 |
| 试用另一版教室 | `npm run website -- --classroom 0.2.0-alpha.1 --port 4175` | 只生成 `.local/website-preview/0.2.0-alpha.1/` 并在本机提供预览。指南仅引用该目录的包。 |
| 正式选版或回退 | 把 `website/classroom.version` 改为目标版本，再运行 `npm run website:build` | 经校验后更新本机的官网输出。对外部署另行执行。 |
| 切换开发中的教室或本机发行库的 `current` | 按[教室发行记录](../classroom/README.md)操作 | 官网选择保持不变。 |

[构建脚本](../scripts/website.mjs)只使用 Node.js 内置模块和仓库的通用工具。它只读取目标版本的压缩包。启用升级时还核对受支持旧版的发行摘要，无需这些旧包。官网不读取教室源码、开发版本号或 `current`，也不调用打包程序。缺包、摘要缺失或重复、版本不合法、字节不符都会在更新网站文件前报错。

### 首次在另一台机器构建

准备 Node.js 22.13+。把既有的 `classroom-<版本>.tar.gz` 放到 `.local/classroom-releases/<版本>/`。只需这个文件，官网不需要教室源码快照或构建依赖。发行库保存在本机，单独克隆源码不会带入这些包。主站的[下载链接](https://riemann-hypothesis.science/classroom.tar.gz)指向线上版本。先核对版本与摘要。以下命令从 GitHub Pages 的本地远程跟踪分支读取已发布的原件，要求该分支的包与选版一致。已有文件不会被覆盖。

```sh
(
  set -eC
  version=$(cat website/classroom.version)
  dir=".local/classroom-releases/$version"
  original=$(git rev-parse --verify origin/gh-pages:classroom.tar.gz)
  sum=$(git cat-file blob "$original" | shasum -a 256 | cut -c1-64)
  grep -Fx "$sum  $version/classroom-$version.tar.gz" classroom/SHA256SUMS
  mkdir -p "$dir"
  git cat-file blob "$original" > "$dir/classroom-$version.tar.gz"
)
npm run website:build
```

## 可选的实验依赖镜像

教室 0.3.0 的实验依赖部分只随包提供清单和绘图字体。维护者可在独立的站点副本中准备 `research-deps/`，供实验按需下载。下面的命令只生成本地文件。默认只准备数值实验所需的 mpmath，可重复指定 `--target` 增加绘图平台。

```sh
node scripts/stage-research-assets.mjs --list
node scripts/stage-research-assets.mjs --out .local/cloudflare-preview/research-deps --target linux-arm64-3.11
```

准备过程按清单核对文件长度和 SHA-256。单独准备镜像不会更新官网或 GitHub Pages 备用站。缺少对应文件时，教室会依次尝试阿里云镜像和 PyPI。离线目录和本机测试方法见[实验环境说明](../research/starters/setup.md)。

## 本机预览

- 在仓库根目录运行 `npm run website`，打开 [127.0.0.1:4174](http://127.0.0.1:4174/) 或[中文首页](http://127.0.0.1:4174/?lang=zh-CN)。可用 `-- --port 8000` 指定其他端口。按 Ctrl+C 停止。
- 修改官网文件后，运行 `npm run website:build` 并刷新。刷新候选预览时，给构建命令加相同的 `-- --classroom 版本号`。每个版本使用独立预览目录。
- 本机链接只能交给同一台电脑上的 Agent。首次仅发网址，核实 Agent 先询问，等确认后再下载。检查下载摘要、实际端口、浏览器语言、桥接状态和开场故事。旧版会记住看过故事，因此指南要求在带语言的预览地址后加 `&story=0`。重新打开该链接应从序幕开始，用户仍可跳过。
- 核对准备发布的文件时，检查页脚和 `agent.md` 的版本，再运行 `shasum -a 256 .local/website/classroom.tar.gz`，与发行库中这一版的摘要比较。切换教室前先确认目标版本可以公开。候选预览目录不用于上线。

### 首屏动画

四个场景沿用英文教室的取景。日食、波、零点灯分别取自开场第五幕 3.3 秒、第三幕 11 秒、第六幕 21 秒，教室取自 `?place=room`。用原 3D 场景逐帧渲染，日食镜头让提灯人停在台阶前，单独调整了镜头、云层、日冕和提灯光晕。官网叠加少量飘动的光点。教室内部的故事、镜头和操作保持原样。

每个场景使用一张 1440 × 936 的 WebP 首帧和一段 24 fps 的无声 H.264 循环。前三段视频为 1280 × 832。新版教室视频为 1440 × 936，展示一张研究桌、六块黑板和智能球。日食为 16 秒，其他各 12 秒。构建直接收录 `assets/` 中的成品，无需 WebGL 或视频编码工具。构建保留旧 JPG 地址供之前的页面使用。页面只请求当前选中的场景，切换语言保留进度。右下角可暂停，滚出画面或切到后台时自动暂停。系统要求减少动态效果或浏览器报告省流量时，点播放才加载视频。视频不可用时保留首帧。

## 发布与维护

2026-12-29，两站上线[教室 0.3.0](https://github.com/imjszhang/riemann-hypothesis.science/commit/1296855fdc98865170b3cd5f6831e02e1ad3f064)。Cloudflare Pages 生产部署为 `74d7956e`。首页的「使用方法」提供离线下载和 Agent 升级入口。两者共用选版对应的 `classroom.tar.gz`。

2026-12-28 两站均已发布[教室 0.2.0-alpha.2](https://github.com/imjszhang/riemann-hypothesis.science/commit/db4050f264a2156c8db50745c84a0c4ad1f2abf2)。官网沿用已验收的原包，首页、部署提示词和 Agent 指南从开场故事开始。主站和备用站均保留[上一版动态首屏](https://github.com/imjszhang/riemann-hypothesis.science/commit/8586cdc6741549b0a4a655797e7b2eedf5743d07)的全部图片和视频。

[官网](https://riemann-hypothesis.science/) 使用 Cloudflare Pages 项目 `riemann-hypothesis-science`。根域名通过代理 CNAME 指向 `riemann-hypothesis-science.pages.dev`，`www` 指向根域名。Cloudflare 将普通 HTTP 和 www 页面请求重定向至 HTTPS 主域，保留路径和查询参数。

[GitHub Pages 备用站](https://imjszhang.github.io/riemann-hypothesis.science/) 使用 [gh-pages 分支](https://github.com/imjszhang/riemann-hypothesis.science/tree/gh-pages) 根目录，保留 `.nojekyll`，不设置自定义域名或 `CNAME`，以免备用入口跳回主站。主站能打开但安装包下载超时、中断或出现服务器错误时，指南建议 Agent 从备用站重试并核对同一 SHA-256。主站完全不可用时，直接把备用站网址发给 Agent。

两站独立发布。只更新官网时保留 `classroom.version`，使用已校验的 `.local/website/`。只有明确升级或回退教室时才修改版本文件。获得发布授权后，两站使用同一份官网输出。先更新备用分支，再用 Cloudflare Pages Direct Upload 将同一组公开文件部署到 `gh-pages` 生产分支。Cloudflare 使用独立输出目录，仅含站点文件，不含 Git 元数据、配置凭据或本地记录。已登录 Wrangler 的环境可使用 `wrangler pages deploy <目录> --project-name riemann-hypothesis-science --branch gh-pages`。修改 main 或单独推送 GitHub Pages 都不会自动更新 Cloudflare。

上线后检查两个站点及各自的 `agent.md` 和 `classroom.tar.gz`。核对下载的字节、版本、语言切换、复制地址及二轮确认，注意备用站链接包含项目子路径。历次发布范围和实测结果见 [STATUS.md](../STATUS.md)。
