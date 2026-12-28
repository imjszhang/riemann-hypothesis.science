# Research environment · 研究环境

The classroom tour only needs Node. Local experiments use Python 3.10+ with venv and pip. The first run prepares dependencies on demand. To prepare ahead of time, run these commands from the classroom folder.

教室导览只依赖 Node。数值实验需要 Python 3.10 或更高版本、venv 和 pip，首次运行会按需准备依赖。也可以在教室目录预先运行下列命令。

```sh
node scripts/classroom-cli.mjs prepare numeric
node scripts/classroom-cli.mjs prepare plots --lang zh-CN
```

The numeric profile needs only mpmath. Plots add NumPy, Matplotlib and their dependencies. Set RIEMANN_PYTHON to a compatible Python executable. Existing working environments are reused without installing into them. New environments and verified wheels stay under .local.

前三个数值实验只需要 mpmath。绘图时再补 NumPy、Matplotlib 和相关依赖。RIEMANN_PYTHON 可指定 Python 可执行文件。已有可用环境直接复用，缺包时在 .local 下新建隔离环境并保存已核验的依赖。

## Wheel cache · 依赖缓存

After checking the local cache, setup tries the classroom site, the Aliyun PyPI mirror, then PyPI. The lock file mcp/research-assets.json pins SHA-256 and byte size. RIEMANN_RESEARCH_ASSETS selects a single offline folder or HTTPS base URL. HTTP works on loopback for local testing. Plot wheels cover standard CPython 3.10–3.14 on Linux with glibc or macOS (x64 and arm64), and Windows x64. Existing compatible environments can run on other platforms.

优先检查本地缓存，然后尝试教室官网、阿里云 PyPI 镜像和官方 PyPI。锁文件 mcp/research-assets.json 提供大小和 SHA-256。设置 RIEMANN_RESEARCH_ASSETS 后只使用指定目录或 HTTPS 地址，本机回环地址可用 HTTP 测试。绘图依赖按系统、架构和 Python 版本匹配。其他平台可用已备好依赖的 RIEMANN_PYTHON。

Website maintainers can stage a static directory from the source repository. This command does not publish it. Repeat --target to include additional environments. Use --list to see target names.

网站维护者在源码仓库运行下列命令即可生成静态目录。按需重复 --target，或用 --list 查看各平台。发布需另行操作。

```sh
node scripts/stage-research-assets.mjs --out .local/site/research-deps --target linux-arm64-3.11
```

## Fonts · 字体

Plot CJK is an OFL subset of Noto Sans SC Regular 2.004 for the two bundled experiments. It provides Chinese glyphs in the plotting process only. See [OFL.txt](fonts/OFL.txt).

中文图表字体 Plot CJK 取自 Noto Sans SC Regular 2.004，仅保留两项绘图实验用到的汉字与中文标点，由脚本直接加载，无需安装到系统。
