# 官网 V1

[正式站](https://riemann-hypothesis.science/) · [中文首页](https://riemann-hypothesis.science/?lang=zh-CN) · [线上 Agent 指南](https://riemann-hypothesis.science/agent.md)

## 分享链接

主按钮只复制首页网址。页面优先采用链接中的语言选择，其次选择浏览器语言列表中首个支持的语种，无法匹配时默认英文。复制的链接跟随页面当前语言，带有 `?lang=zh-CN` 或 `?lang=en`。

只发网址时，首页和指南都建议 Agent 简单介绍教室并询问是否在本机部署，等用户确认再下载。对话中用户使用的语言优先，其次参考链接。新会话只发无参数网址或无法判断语言时，默认用英文介绍和询问。用户回复「好」后用中文启动教室，回复 “yes” 后用英文，用户另有明确要求时按其要求。不同 Agent 可能有各自的语言偏好和操作限制。若它只介绍了项目，可补一句「帮我在本机部署」或使用首页保留的完整提示词。

## 已安装用户的升级入口

[使用方法](https://riemann-hypothesis.science/?lang=zh-CN#start)提供中英文升级提示词。提示词指向当前站点同目录的 [Agent 指南](agent.md)。升级时 Agent 先核对指南中的升级工具摘要，再对照已分发文件清单。个人数据留在用户本机，详见[用户说明](../classroom/README.md)。

- 目前的兼容范围是官方解压版 `0.2.0-alpha.1 → 0.2.0-alpha.2`。仅在选中支持的目标时，站点将[清单](upgrade-releases.json)写入[工具模板](upgrade.mjs)，生成可直接交给 Agent 的独立脚本。脚本离线运行，依赖 Node.js 22.13+ 和系统 tar。输出目录中的 `upgrade.mjs` 和指南必须一起更新。
- 两份文件清单来自对照[发行摘要](../classroom/SHA256SUMS)核验过的原包，逐文件记录 SHA-256。以后新增版本先核对程序文件变化、个人数据格式和存储键，明确允许的升级方向，更新清单、脚本、说明与测试。未验收的版本不自动开放升级。
- 备份位于安装目录旁的私有临时目录中，升级工具回传路径。若进程中断，先检查同级 `.<安装目录名>.upgrade-lock/recovery.json` 中的切换记录。未核实原程序、用户文件以及进程状态之前，保留备份、暂存目录和锁。
- 用 `node --test tests/website-upgrade.test.mjs` 验证两份原始发行包。缺包时该项会跳过，不能当作验收通过。另在同一浏览器配置和端口下完成升级、写入新数据、回退和复读，检查升级按钮、手动复制和首次安装。两站部署后再从各自网址核对脚本和包。

## 官网使用哪一版教室

[教室版本文件](classroom.version) 只写一个完整版本号。官网从[教室发行库](../classroom/README.md)取出这一版的压缩包，按[独立校验值](../classroom/SHA256SUMS)核对 SHA-256。页脚的版本、Agent 指南里的版本与摘要、主备站相对下载地址 `./classroom.tar.gz` 都对应同一个文件。

| 操作 | 做法 | 影响 |
| --- | --- | --- |
| 修改首页、文案、视频或指南 | `npm run website:build` | 更新 `.local/website/`。已有下载包的摘要相同就原样保留，连修改时间也不变。 |
| 试用另一版教室 | `npm run website -- --classroom 0.2.0-alpha.1 --port 4175` | 只生成 `.local/website-preview/0.2.0-alpha.1/` 并在本机提供预览。指南仅引用该目录的包。 |
| 正式选版或回退 | 把 `website/classroom.version` 改为目标版本，再运行 `npm run website:build` | 经校验后更新本机的官网输出。对外部署另行执行。 |
| 切换开发中的教室或本机发行库的 `current` | 按[教室发行记录](../classroom/README.md)操作 | 官网选择保持不变。 |

[构建脚本](../scripts/website.mjs)只使用 Node.js 内置模块和仓库的通用工具。它不读取教室源码、开发版本号、`current` 或未指定的版本，不调用打包程序。缺包、摘要缺失或重复、版本不合法、字节不符都会在更新网站文件前报错。

### 首次在另一台机器构建

准备 Node.js 22.13+。把既有的 `classroom-<版本>.tar.gz` 放到 `.local/classroom-releases/<版本>/`。只需这个文件，官网不需要教室源码快照或构建依赖。发行库保存在本机，单独克隆源码不会带入这些包。当前版本可从[主站下载](https://riemann-hypothesis.science/classroom.tar.gz)，也可在有对应 Git 对象时按下方命令取回已发布的原件。下面的命令从仓库根目录执行，已有文件不会被覆盖。

```sh
(
  set -eC
  dir=.local/classroom-releases/0.2.0-alpha.2
  original=db4050f264a2156c8db50745c84a0c4ad1f2abf2:classroom.tar.gz
  git cat-file -e "$original"
  mkdir -p "$dir"
  git show "$original" > "$dir/classroom-0.2.0-alpha.2.tar.gz"
)
npm run website:build
```

## 本机预览

- 在仓库根目录运行 `npm run website`，打开 [127.0.0.1:4174](http://127.0.0.1:4174/) 或[中文首页](http://127.0.0.1:4174/?lang=zh-CN)。可用 `-- --port 8000` 指定其他端口。按 Ctrl+C 停止。
- 修改官网文件后，运行 `npm run website:build` 并刷新。刷新候选预览时，给构建命令加相同的 `-- --classroom 版本号`。每个版本使用独立预览目录。
- 本机链接只能交给同一台电脑上的 Agent。首次仅发网址，核实 Agent 先询问，等确认后再下载。检查下载摘要、实际端口、浏览器语言、桥接状态和开场故事。旧版会记住看过故事，因此指南要求在带语言的预览地址后加 `&story=0`。重新打开该链接应从序幕开始，用户仍可跳过。
- 核对准备发布的文件时，检查页脚和 `agent.md` 的版本，再运行 `shasum -a 256 .local/website/classroom.tar.gz`，与发行库中这一版的摘要比较。切换教室前先确认目标版本可以公开。候选预览目录不用于上线。

### 首屏动画

四个场景沿用英文教室的取景。日食、波、零点灯分别取自开场第五幕 3.3 秒、第三幕 11 秒、第六幕 21 秒，教室取自 `?place=room`。用原 3D 场景逐帧渲染，日食镜头让提灯人停在台阶前，单独调整了镜头、云层、日冕和提灯光晕。官网叠加少量飘动的光点。教室内部的故事、镜头和操作保持原样。

每个场景使用一张 1440 × 936 的 WebP 首帧和一段 1280 × 832、24 fps 的无声 H.264 循环。日食为 16 秒，其他各 12 秒。构建直接收录 `assets/` 中的成品，无需 WebGL 或视频编码工具。构建保留旧 JPG 地址供之前的页面使用。页面只请求当前选中的场景，切换语言保留进度。右下角可暂停，滚出画面或切到后台时自动暂停。系统要求减少动态效果或浏览器报告省流量时，点播放才加载视频。视频不可用时保留首帧。

## 已发布版本

2026-12-28 两站均已发布[教室 0.2.0-alpha.2](https://github.com/imjszhang/riemann-hypothesis.science/commit/db4050f264a2156c8db50745c84a0c4ad1f2abf2)。官网沿用已验收的原包，首页、部署提示词和 Agent 指南从开场故事开始。主站和备用站均保留[上一版动态首屏](https://github.com/imjszhang/riemann-hypothesis.science/commit/8586cdc6741549b0a4a655797e7b2eedf5743d07)的全部图片和视频。

[官网](https://riemann-hypothesis.science/) 使用 Cloudflare Pages 项目 `riemann-hypothesis-science`。根域名通过代理 CNAME 指向 `riemann-hypothesis-science.pages.dev`，`www` 指向根域名。Cloudflare 将普通 HTTP 和 www 页面请求重定向至 HTTPS 主域，保留路径和查询参数。

[GitHub Pages 备用站](https://imjszhang.github.io/riemann-hypothesis.science/) 使用 [gh-pages 分支](https://github.com/imjszhang/riemann-hypothesis.science/tree/gh-pages) 根目录，保留 `.nojekyll`，不设置自定义域名或 `CNAME`，以免备用入口跳回主站。主站能打开但安装包下载超时、中断或出现服务器错误时，指南建议 Agent 从备用站重试并核对同一 SHA-256。主站完全不可用时，直接把备用站网址发给 Agent。

两站独立发布。只更新官网时保留 `classroom.version`，使用已校验的 `.local/website/`。只有明确升级或回退教室时才修改版本文件。获得发布授权后，两站使用同一份官网输出。先更新备用分支，再用 Cloudflare Pages Direct Upload 将同一组公开文件部署到 `gh-pages` 生产分支。Cloudflare 使用独立输出目录，仅含站点文件，不含 Git 元数据、配置凭据或本地记录。已登录 Wrangler 的环境可使用 `wrangler pages deploy <目录> --project-name riemann-hypothesis-science --branch gh-pages`。修改 main 或单独推送 GitHub Pages 都不会自动更新 Cloudflare。

上线后检查两个站点及各自的 `agent.md` 和 `classroom.tar.gz`。核对下载的字节、版本、语言切换、复制地址及二轮确认，注意备用站链接包含项目子路径。历次发布范围和实测结果见 [STATUS.md](../STATUS.md)。
