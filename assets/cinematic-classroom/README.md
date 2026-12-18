# Cinematic Classroom & 60-Second 4K Single-Take Film Pipeline

本目录存放照片级 Blender 5.2 Cycles 研究教室升级脚本与 60 秒（`1,440` 帧、`24 fps`、`3840 × 2160` 4K）一镜到底（Single-Take / Oner）黎曼猜想科普短片的可复现构建管线。

所有重型生成产物（4K 贴图、`.blend` 主文件、1,440 帧渲染序列、48kHz 音频母带与最终 `.mp4` 成片）均输出至 `.gitignore` 覆盖的本地工作目录 `.local/cinematic-film/` 与 `.local/deliverables/`，不污染仓库跟踪树，也不修改任何冻结的 [`data/`](../../data/README.md) 原始文件。

---

## 一、脚本组成与职责分工

| 文件 | 作用 |
|---|---|
| [`spec.py`](spec.py) | 统一分辨率（`3840×2160`、`24 fps`、`1440` 帧）、只读数据源路径、24 项纹理清单、50 项 PBR 材质键名与空间锚点契约。 |
| [`generate_assets.py`](generate_assets.py) | 使用 `.local/experiment-venv/bin/python` 从冻结实测数据生成 6 块 4K 粉笔黑板、1859 哥廷根黎曼手稿跨页、铜蚀刻铭牌、4K 径切老橡木与水磨石 PBR 贴图，以及 `60.000s` `48kHz` 零点谐波配乐、旁白（支持默认本机 `say` 与 `--voice-backend js-qwen` 克隆人声 + `whisper-large-v3` ASR 校对）和双语字幕（`.ass` / `.srt`）。 |
| [`materials.py`](materials.py) | Blender 5.2 `Principled BSDF` v2 物理材质库（50 项材质：Beer-Lambert `VolumeAbsorption` 二向色翡翠光学玻璃、漫反射旁路防萤火虫石英/蓝宝石透镜、各向异性拉丝海军黄铜、枪黑铸铁、老橡木随机色温微扰等）。 |
| [`build_architecture.py`](build_architecture.py) | 构建殿堂级教室空间（`3,598` 构件：五榀钢木螺栓复合屋架、西墙五跨 Crittall 钢框玻璃窗 + 室外 17 跨阳光石拱柱廊与庭院围墙、水磨石 `58mm` 宽 `Re(s)=1/2` 黄金子午线、`2.20m` 六板橡木门、东墙光学银幕与三层 42 册藏书架、前排 1859 黎曼手稿书桌微距道具群）。 |
| [`build_mechanisms.py`](build_mechanisms.py) | 构建五套带关键帧动画的精密科研机械（`2,055` 构件：北墙双层错轨六辐黄铜滑轮配重升降黑板、左讲台百零点谐波干涉仪与梯形丝杠蓝宝石游标、中央讲台 `(261×97)` 双三次上采样 `|ζ(s)|` 光学地形仪与 `>7/8` 红琥珀滤光扇区、右讲台五面体微缩胶片转盘与钨丝阳极网 Nixie 天文钟终端、前排 N40 四十零点双列差分测微台）。 |
| [`assemble_and_render.py`](assemble_and_render.py) | 组装全场景（`5,650+` 构件、`397,068` 实体面片），配置 AgX 电影色彩管理、Deakins 风格五层照明与斜射丁达尔体积光束、`1440` 帧逆时针解缠无碰撞连续景深运镜（含 `BVHTree` 最小净空与 `<28°/s` 摇镜角速度门禁）及多进程并行 Metal GPU 渲染器。 |
| [`encode_film.py`](encode_film.py) | 校验 `1..1440` 全帧序列与 `60.000s` 音频母带，封装输出无字幕纯净版与双语电影字幕版两份 `3840×2160` H.264 High@L5.1 4K MP4 及 SHA-256 清单；支持 `--with-outro` 拼接 `5.0s` 品宣尾版生成 `65.000s`（`1,560` 帧）成片。 |
| [`render_brand_outro.py`](render_brand_outro.py) | 从只读资产 [`data/media/riemann-research-film.html`](../../data/media/riemann-research-film.html) 提取官方 `AIPOCH` / `Open-Science` 矢量标与 `84` 点阵坐标，按官方 `#F7F7F5` 纸本蓝图点阵设计规范生成 `120` 帧 `4K` 粒子聚拢品宣尾版（`Made with Open-Science` · `Science, Open to All` · `aipoch.com/open-science`，末帧稳定定格于品牌画面不收黑），并将音频延展为 `65.000s` 母带。 |
| [`codevideo_score.js`](codevideo_score.js) | 纯 JavaScript `48 kHz` 立体声零混叠新古典室内乐程序化配乐引擎（v2 零外部采样：双精度旋转无混叠毛毡钢琴、PolyBLEP 弦乐合奏、带共振峰滑音与延迟颤音的独奏大提琴、短弓 Spiccato 推动、琴码梳状滤波竖琴、纯正音乐会音准玻璃泛音、8 通道 Householder FDN 音乐厅混响、人声避让 EQ 与 4ms 前瞻限幅）。 |
| [`codevideo_stage.js`](codevideo_stage.js) | 纯代码确定性 HTML 视频舞台渲染引擎（`window.__frameAt(t)`）：驱动 `4.5s` `2026.12.12` 热点切入动效片头与金色 `Re(s) = 1/2` 幕帘拉开转场、静音 4K 教室底片（`4.5–64.5s`）、手机大字号 5 幕半透明电影级 HUD 科普动效、15 条无句尾句号单行词级同步双语字幕、`64.5–69.5s` 官方 `#F7F7F5` 3D 粒子汇聚品宣尾卡（末帧稳定定格）与采样级对齐音轨混音器（总长 `69.5s`，支持配乐 Solo 试听与 WAV 导出）。 |
| [`build_codevideo.py`](build_codevideo.py) | 从已通过 Whisper ASR 校验的 `tempo=1.000` JS 干声片段合成含 `4.5s` 片头静音顺延的无配乐纯净干声轨（`js_vo_dry_69p5s.wav` / `.m4a`），结合只读数学序列与官方品牌矢量打包输出 `.local/deliverables/riemann-classroom-codevideo.html`。 |
| [`export_codevideo_mp4.mjs`](export_codevideo_mp4.mjs) | 确定性 `4K`（`3840×2160`、`24 fps`、`69.500s`、`1,668` 帧）MP4 封装器：以 Node 24 原生 CDP 8 进程并行渲染无损 4K RGBA 动效/字幕叠加层，与原始 4K Cycles 底片及 48 kHz 24-bit 室内乐+干声混音母带做全彩 4:4:4 RGB 合成，编码 BT.709 H.264 High@L5.1 + 320 kbps AAC，并内嵌 `t = 2.80s` 封面图（`attached_pic`）与 SHA-256 清单。 |

---

## 二、数据溯源与 [`research/CLAIMS.md`](../../research/CLAIMS.md) 科学诚实边界

场景中所有几何坐标、黑板曲线、铭牌与旁白字幕均由冻结计算数据直接驱动，并严格遵守 [`AGENTS.md`](../../AGENTS.md)、[`research/CLAIMS.md`](../../research/CLAIMS.md) 与 [`research/SOURCES.md`](../../research/SOURCES.md)：

1. **只读实测数据来源（原始文件 SHA-256 保持未改动）**：
   - `data/legacy-classroom/results/primes.csv`：$x \le 60$ 的 17 级素数阶梯 $\pi(x)$、$\operatorname{Li}(x)$、$x/\ln x$ 与 $\psi(x)$（驱动 `Board_1` 与 1859 手稿插图）。
   - `data/legacy-classroom/results/zeros.csv`：前 100 个临界线非平凡零点 $\gamma_1 = 14.13472514 \dots \gamma_{100} = 236.52422967$（驱动左讲台 100 片翡翠谐振簧片位置、黑板显式公式重构及配乐泛音频率 $f_n = 8\gamma_n\text{ Hz}$）。
   - `data/legacy-classroom/results/critical_line.csv`：$t \in [8, 54]$ 共 501 点 Hardy $Z(t)$ 实值波形与 11 次过零变号（驱动 `Board_4`）。
   - `data/legacy-classroom/results/field.npz`：$\sigma \in [0, 1], t \in [10, 36]$ 的 $131 \times 49$ 复模网格（驱动中央讲台 `|ζ(s)|` 二向色翡翠水晶曲面、8 层黄铜等高肋、5 口临界线零点深井及 `Board_5`）。
   - `data/runs/n20/run.json` 与 `data/runs/n40/{run.json,zeros.csv}`：本包在 Open-Science 1.4.0 原生会话与 Fork 中实算的 $N=20 \to N=40$（$\gamma_{40} \approx 122.9468$）`30/60` 位求根、`80` 位重评估残差（`2.274e-29` 骤降 30 个数量级至 `1.798e-59`，驱动前排 N40 差分测微台与 `Board_6`）。
2. **严格归因与认识论边界**：
   - **C-001 / C-002 / C-006**：严格分列继承的 **2026-11-23 原课堂档案基线**（Alpöge `2026-11-20` 说明稿、Lean FRO / Mathlib Initiative `2026-11-21` 联合声明、MIT 外部验证日志 SHA-256 匹配）与本包新增主线 **OpenAI/math Family 003**（固定提交 `3344da59991ed94f9ba711217b29c1d760badfa6`，`2026-09-30` 定理 1.1 开半平面 $\operatorname{Re}(s) > 7/8$ 无零点）。黑板、地形仪和旁白均明确指出 $1 \to 7/8$ 仅占右半宽 $[1/2, 1]$ 的 $1/4$，**绝非“证明了 87.5% 的黎曼猜想”**。
   - **C-004 / C-005**：教室黑板与铭牌明确声明 `mpmath.zetazero` 按定义在 $\operatorname{Re}(s)=1/2$ 线上构造近似，有限个零点的残差收敛只检验数值精度，**不能证明无穷范围的黎曼猜想或 `7/8` 无零定理**；同时醒目标注 **`LOCAL LEAN / COMPARATOR REPLAY: NOT-RUN`**（本机未重跑两套形式化证明内核）。
   - **60 秒科普旁白与字幕口径（方案 A）**：当前音频旁白与双语字幕已面向零基础读者升级为“素数与黎曼猜想定义 → 167 年千禧悬案 → 2026 年进展时间线（涵盖学界首个 AI 辅助完整证明、OpenAI 9 月 `7/8` 无零区以及 `2026-12-12` OpenAI `Family 384` 扩展黎曼猜想预印本、约 20 万行 Lean 4 代码及 MIT 独立多内核机械验证）→ 数学与 AI 时代意义”，并保留“代码定义与纸面定理等价性仍待数学界同行审定”的边界；已渲染的 4K 场景黑板继续沿用冻结的 `2026-11-25` `Family 003 (7/8)` 与 `N40` 档案快照（未重渲三维画面）。
3. **资产许可与生成说明**：
   - 本目录下的构建脚本为本项目原创代码（随仓库许可证管理）；生成的 `.local/cinematic-film/` 纹理、1859 手稿排印重绘（基于公有领域 1859 年柏林科学院论文原文摘录）与合成音频均为程序化本地生成，不嵌入第三方受版权保护的商业贴图或录音。
   - 成片当前作为本地可复现研究科普交付物输出至 `.local/deliverables/`，**不回填历史 `.science` 原生包验收记录，也不冒充 Open-Science 产品内置原生导出产物**。

---

## 三、子 Agent 三轮视觉迭代评审记录（`visual-critic`）

| 维度 | Round 1 基线 | Round 2 升级 | Round 3 终审锁定 | 关键突破 |
|---|---:|---:|---:|---|
| 机械结构 | `7.1` | `8.9` | **`9.6 / 10`** | 消除全部铭牌支架微穿插；点亮北墙顶部 12 组 `Z=5.10m` 六辐黄铜滑轮；开放蓝宝石放大镜视窗；重塑右台钨丝阳极网 Nixie 管与四角压码水平仪。 |
| 环境细节 | `6.0` | `8.8` | **`9.5 / 10`** | 修复木纹傅里叶各向异性方向反转并加入早晚材年轮浓淡起伏与髓线虎斑；西窗外扩展 17 跨阳光石拱廊与远景石灰岩庭院墙，彻底封死地平线空洞。 |
| 尺度感 | `6.4` | `9.3` | **`9.7 / 10`** | 前排 1859 手稿微距道具群（避开书脊切线的绿罩台灯、游标卡尺、金尖乌木钢笔、折合眼镜、红茶杯）与东墙 `2.20m` 橡木门、三层 42 册藏书架及四级阶梯座椅完整入画。 |
| 光影与体积雾 | `5.8` | `8.6` | **`9.6 / 10`** | 解除室外拱廊遮阳，引入仅对体积散射可见的同向斜阳增强灯与 `Anisotropy=0.26`，在不造成桌面过曝的前提下塑造 5 道斜射丁达尔金色光束；全折射玻璃开启漫反射透明旁路清零萤火虫噪点。 |
| 摄影机运动与构图 | `5.5` | `9.1` | **`9.7 / 10`** | `1440` 帧 `np.unwrap(yaws)` 逆时针连续无折返轨迹，峰值摇镜角速度 `26.1°/s`、`BVHTree` 最小实体净空 `0.426 m`，最终对称收束于 `X=0.000` 的 `58mm` 宽 `σ=1/2` 黄金子午线。 |

---

## 四、一键复现指令

```bash
# 1. 生成全部 24 张 4K/2K 纹理、60.000s 48kHz 立体声母带与双语字幕
#    默认使用本机 say；若需采用 JS 声音克隆标准（js-zh-20261030-v2 / qwen3-tts）并经 whisper-large-v3 ASR 校验：
.local/experiment-venv/bin/python assets/cinematic-classroom/generate_assets.py \
  --audio-only --voice-backend js-qwen \
  --js-env-file <path-to-.env> \
  --js-ref-audio <path-to-js-reference.wav>
#    说明：自动流程仅完成 ASR 语义覆盖、时间戳锚点与响度（LUFS）校验；完整人工通听审定需另行记录。

# 2. 执行 1,440 帧摄影机运动学与三维网格碰撞净空门禁校验（无需渲染）
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
  --python assets/cinematic-classroom/assemble_and_render.py -- --verify-only

# 3. 双进程 Metal GPU 并行渲染全片 1,440 帧 4K (3840x2160) 序列
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
  --python assets/cinematic-classroom/assemble_and_render.py -- \
  --output-dir .local/cinematic-film/frames --frame-start 1 --frame-end 1440 \
  --num-workers 2 --worker-id 0 --samples 18 --fast-production --skip-existing &
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
  --python assets/cinematic-classroom/assemble_and_render.py -- \
  --output-dir .local/cinematic-film/frames --frame-start 1 --frame-end 1440 \
  --num-workers 2 --worker-id 1 --samples 18 --fast-production --skip-existing &
wait

# 4. 封装双语字幕版与纯净版 4K 24fps MP4 成片并生成 SHA-256 清单（60s 主片）
.local/experiment-venv/bin/python assets/cinematic-classroom/encode_film.py

# 5. 可选：生成 5 秒官方亮色纸本风 AIPOCH · Open-Science 动效品宣尾版（末帧定格）并封装 65s（1,560 帧）成片
.local/experiment-venv/bin/python assets/cinematic-classroom/render_brand_outro.py
.local/experiment-venv/bin/python assets/cinematic-classroom/encode_film.py --with-outro

# 6. 可选：构建含 4.5s 2026.12.12 热点片头 + 室内乐程序化配乐 + 手机大字号 5 幕 HUD 动效的 69.5s HTML 代码视频舞台
.local/experiment-venv/bin/python assets/cinematic-classroom/build_codevideo.py
#    输出：.local/deliverables/riemann-classroom-codevideo.html（支持直接打开交互播放、配乐 Solo/WAV 导出，以及 ?render=1&t=<sec> 确定性静帧与 4K 录屏）

# 7. 可选：将 69.5s HTML 代码视频确定性导出为 4K 24fps MP4 成片（内嵌 t=2.80s 封面图）
node assets/cinematic-classroom/export_codevideo_mp4.mjs --workers 8 --crf 18 --preset medium
#    输出：.local/deliverables/riemann-classroom-codevideo-4k-69p5s.mp4 及 .manifest.json

# 8. 可选：片头 B 版「零点点火」动感预告片（首帧即海报封面 + 四连事实冲击 + 临界线撕裂转场 + 程序化冲击音效）
.local/experiment-venv/bin/python assets/cinematic-classroom/build_codevideo.py --intro-variant B
node assets/cinematic-classroom/export_codevideo_mp4.mjs \
  --html .local/deliverables/riemann-classroom-codevideo-introB.html \
  --out .local/deliverables/riemann-classroom-codevideo-introB-4k-69p5s.mp4 \
  --cover-from-frame0 .local/deliverables/riemann-classroom-introB-cover-4k.png
```
