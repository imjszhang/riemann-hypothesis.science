/* 东墙实木大书架 · 藏书目录与实体双页纸书阅读器（完全离线、不打开 iPad）。
 * 提供 3 层共 23 册藏书元数据（供 scene.js 绘制高清书脊与封面），以及翻页双页纸书阅读界面。 */
(() => {
  'use strict';

  const TIER_LABELS = Object.freeze([
    '一 · 核心档案与 2026 进展',
    '二 · 入门导读与经典书目',
    '三 · 综述论文与复现代码'
  ]);

  const SHELF_CATALOG = Object.freeze([
    // Tier 0: 核心档案与 2026 进展 (7 books: 3 face-out covers + 4 wide spines)
    { id: 'archive:oai-family-003', tier: 0, display: 'cover', shortTitle: 'Family 003', coverTitle: 'Family 003', coverSub: '7/8 无零半平面', authorHint: 'OpenAI/math · 2026.09', color: '#8b3e28', accent: '#f0ca82', motif: 'half-plane' },
    { id: 'archive:alpoge-rh', tier: 0, display: 'cover', shortTitle: 'Alpöge 证明', coverTitle: 'Alpöge 证明', coverSub: '完整 RH · Lean', authorHint: 'Levent Alpöge · 2026.11', color: '#1d4e3f', accent: '#f0ca82', motif: 'critical-line' },
    { id: 'archive:oai-family-384', tier: 0, display: 'cover', shortTitle: 'Family 384', coverTitle: 'Family 384', coverSub: '扩展黎曼猜想', authorHint: 'OpenAI/math · 2026.12', color: '#284666', accent: '#f0ca82', motif: 'number-fields' },
    { id: 'lit:riemann-1859-wilkins', tier: 0, display: 'spine', shortTitle: '1859 黎曼原稿', color: '#6d3326', accent: '#f0ca82' },
    { id: 'ref:lean-joint-statement', tier: 0, display: 'spine', shortTitle: 'Lean 联合声明', color: '#245646', accent: '#f0ca82' },
    { id: 'book:open-questions', tier: 0, display: 'spine', shortTitle: '未解之谜与展望', color: '#875b22', accent: '#f5ddaa' },
    { id: 'book:claims-registry', tier: 0, display: 'spine', shortTitle: '主张边界登记册', color: '#4b3b57', accent: '#e7d2aa' },

    // Tier 1: 入门导读与经典书目 (8 books: 2 face-out covers + 6 wide spines)
    { id: 'guide:beginner-start', tier: 1, display: 'cover', shortTitle: '零基础入门', coverTitle: '零基础入门', coverSub: '三分钟看懂全站', authorHint: '本站离线导读', color: '#a56227', accent: '#fae4b4', motif: 'staircase' },
    { id: 'kb:source-guide', tier: 1, display: 'cover', shortTitle: '7/8 与 1/2', coverTitle: '7/8 与 1/2', coverSub: '边界与零点导读', authorHint: '本站离线导读', color: '#265344', accent: '#f0ca82', motif: 'critical-line' },
    { id: 'guide:resource-roadmap', tier: 1, display: 'spine', shortTitle: '选读路线图', color: '#8e5122', accent: '#f5ddaa' },
    { id: 'book:du-sautoy-music-of-the-primes', tier: 1, display: 'spine', shortTitle: '素数的音乐', color: '#2c4969', accent: '#e7d2aa' },
    { id: 'book:derbyshire-prime-obsession', tier: 1, display: 'spine', shortTitle: '素数之恋', color: '#473c61', accent: '#e7d2aa' },
    { id: 'book:mazur-stein-primes-rh', tier: 1, display: 'spine', shortTitle: '素数与 RH', color: '#28546b', accent: '#e7d2aa' },
    { id: 'book:edwards-riemanns-zeta', tier: 1, display: 'spine', shortTitle: '黎曼 ζ 函数', color: '#5b4636', accent: '#f0d8a8' },
    { id: 'book:titchmarsh-zeta', tier: 1, display: 'spine', shortTitle: 'ζ 函数理论', color: '#3d4f63', accent: '#e7d2aa' },

    // Tier 2: 综述论文与复现代码 (8 books: 1 face-out cover + 7 wide spines)
    { id: 'book:python-starters', tier: 2, display: 'cover', shortTitle: 'Python 手册', coverTitle: 'Python 手册', coverSub: '5 套独立复现脚本', authorHint: '可在本机与实验台复现', color: '#1d463a', accent: '#9ae3c4', motif: 'code' },
    { id: 'lit:bombieri-clay-2000', tier: 2, display: 'spine', shortTitle: 'Bombieri 综述', color: '#7a3726', accent: '#f0ca82' },
    { id: 'lit:conrey-ams-2003', tier: 2, display: 'spine', shortTitle: 'Conrey 综述', color: '#6a3b2a', accent: '#f0ca82' },
    { id: 'archive:arxiv-2612-41354', tier: 2, display: 'spine', shortTitle: 'Sono · QRH', color: '#514366', accent: '#e7d2aa' },
    { id: 'archive:arxiv-2612-39589', tier: 2, display: 'spine', shortTitle: 'Conrey 极值', color: '#385168', accent: '#e7d2aa' },
    { id: 'archive:arxiv-2612-39031', tier: 2, display: 'spine', shortTitle: 'Eto 张量几何', color: '#5a4a35', accent: '#f0d8a8' },
    { id: 'ref:lmfdb-zeros', tier: 2, display: 'spine', shortTitle: 'LMFDB 零点表', color: '#2c584c', accent: '#e7d2aa' },
    { id: 'ref:dlmf-zeros', tier: 2, display: 'spine', shortTitle: 'DLMF/mpmath', color: '#3e5563', accent: '#e7d2aa' }
  ]);

  const CODE_SCRIPTS = Object.freeze([
    { title: 'zero_calculator.py', tool: 'zero-calculator', path: 'research/starters/zero_calculator.py', summary: '按序号或高度范围计算临界线零点（独立脚本，只依赖 mpmath）。', cmd: 'python3 research/starters/zero_calculator.py --first 1 --last 100 --dps 15' },
    { title: 'zero_spacing.py', tool: 'spacing-stats', path: 'research/starters/zero_spacing.py', summary: '计算标准化零点间距并与 Poisson / GUE 近似曲线比较。', cmd: 'python3 research/starters/zero_spacing.py --first 1 --last 100 --bins 15' },
    { title: 'zeta_value.py', tool: 'zeta-viewer', path: 'research/starters/zeta_value.py', summary: '输入任意 σ+it 用 mpmath 计算 ζ 值。', cmd: 'python3 research/starters/zeta_value.py --sigma 0.5 --t 14.134725' },
    { title: 'explore_prime_waves.py', tool: 'prime-zero-workbench', path: 'research/starters/explore_prime_waves.py', summary: '用显式公式叠加零点波重建素数阶梯；需带 --zeros-csv。', cmd: 'python3 research/starters/explore_prime_waves.py --zeros-csv presentation/assets/zeros-100.csv --max-x 100 --ks 0,20,50 --out-dir explore-prime-waves-out' },
    { title: 'explore_critical_strip_map.py', tool: 'zeta-viewer', path: 'research/starters/explore_critical_strip_map.py', summary: '绘制临界带 |ζ(s)| 地形图。', cmd: 'python3 research/starters/explore_critical_strip_map.py --out-dir strip-map-out --zeros-csv presentation/assets/zeros-100.csv' }
  ]);

  const READER_GUIDE_NOTES = Object.freeze({
    'book:du-sautoy-music-of-the-primes': '以故事和人物视角讲述素数与黎曼猜想的历史脉络，适合零基础建立画面感。',
    'book:derbyshire-prime-obsession': '奇数章讲历史、偶数章讲数学，是兼顾可读性与公式推导的经典入门读物。',
    'book:mazur-stein-primes-rh': '作者免费公开的现代导读，聚焦“素数计数误差”与黎曼猜想的直观联系。',
    'book:edwards-riemanns-zeta': '沿着黎曼 1859 年原稿逐节推导 ζ 函数与显式公式，适合进阶精读。',
    'book:titchmarsh-zeta': '解析数论领域长期使用的权威参考专著，供研究者按定理查证。',
    'lit:riemann-1859-wilkins': '1859 年 11 月柏林科学院原稿的 David R. Wilkins 英文译本与排版版本，是整个故事的起点。',
    'lit:bombieri-clay-2000': '克雷数学研究所千禧年难题官方综述，清晰界定黎曼猜想的标准表述与经典意义。',
    'lit:conrey-ams-2003': '发表于 Notices of the AMS 的经典长文综述，梳理了百年来最重要的数值与理论线索。',
    'ref:lean-joint-statement': 'Lean FRO 与 Mathlib Initiative 于 2026-11-21 发布的联合核验声明（针对 Alpöge 路线，独立于 OpenAI）。',
    'ref:lmfdb-zeros': 'L-functions and Modular Forms Database 公开零点参考表，可用于对照核对零点高度。',
    'ref:dlmf-zeros': 'NIST 数字数学函数手册（DLMF）及 mpmath 官方文档入口，便于编写复现脚本时核查函数定义。'
  });

  const el = (tag, cls, text, parent) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== null && text !== undefined) n.textContent = String(text);
    if (parent) parent.append(n);
    return n;
  };
  const btn = (text, parent, fn, cls) => {
    const b = el('button', cls || 'br-btn', text, parent);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  };
  const fmtDate = d => d ? String(d).slice(0, 10) : '—';
  function pickPrimaryEvidence(list) {
    const order = ['external-check', 'formal-proof', 'project-run', 'preprint', 'author-declaration'];
    for (const k of order) if ((list || []).includes(k)) return k;
    return (list && list[0]) || null;
  }
  function catalogAll(catalog) {
    if (!catalog) return [];
    return [...(catalog.references || []), ...(catalog.deliverables || [])];
  }
  function findCatalogItem(catalog, id) {
    return catalogAll(catalog).find(x => x.id === id) || null;
  }
  function buildAiPromptForArchive(a, archives) {
    const ev = (a.evidenceStatus || []).map(k => archives.EVIDENCE_LABELS[k] || k).join('、') || '未标注';
    const sources = (a.sourceIds || []).map(sid => archives.source(sid)).filter(Boolean)
      .map(s => `- ${s.title}（${s.author}，${s.date}）：${s.url}`).join('\n');
    return [
      `我正在教室书架阅读「${a.title}」，请帮我深入理解并回答后续追问。`,
      '',
      `【核心命题】${a.statement}`,
      `【范围与边界】${a.scope}`,
      `【证据状态】${ev}（请严格区分作者声明、预印本、外部核对与有限数值实验，不要混为一谈。）`,
      sources ? `【原始来源】\n${sources}` : '',
      '',
      '我的问题是：'
    ].filter(Boolean).join('\n');
  }
  function paginateText(rawText, charsPerPage = 520) {
    const cleaned = String(rawText || '').replace(/\r\n/g, '\n').trim();
    if (!cleaned) return [];
    const blocks = cleaned.split(/\n{2,}/).map(b => b.trim()).filter(Boolean);
    const pages = [];
    let cur = [], len = 0;
    for (const b of blocks) {
      if (cur.length && len + b.length > charsPerPage) {
        pages.push(cur);
        cur = [];
        len = 0;
      }
      cur.push(b);
      len += b.length;
    }
    if (cur.length) pages.push(cur);
    return pages;
  }
  function renderTextBlocks(parent, blocks) {
    for (const raw of blocks) {
      if (/^```/.test(raw)) {
        el('pre', 'br-code', raw.replace(/^```[^\n]*\n?/, '').replace(/```$/, '').trim(), parent);
      } else if (/^#{1,4}\s+/.test(raw)) {
        el('h4', 'br-subhead', raw.replace(/^#{1,4}\s+/, ''), parent);
      } else if (/^[-*•]\s+/.test(raw) || /^\d+\.\s+/.test(raw)) {
        const ul = el('ul', 'br-list', null, parent);
        raw.split('\n').forEach(line => {
          const t = line.replace(/^([-*•]|\d+\.)\s+/, '').trim();
          if (t) el('li', '', t, ul);
        });
      } else {
        el('p', 'br-para', raw, parent);
      }
    }
  }
  function findEntry(id) {
    return SHELF_CATALOG.find(e => e.id === id) || SHELF_CATALOG[0];
  }

  function createBookReader(container, ctx) {
    let currentId = null;
    let pageIdx = 0;
    let pages = [];
    let chapterStops = [];
    let openFlag = false;
    const isNarrow = () => (typeof window !== 'undefined' ? window.innerWidth < 860 : false);

    function copy(text, okMsg) {
      if (ctx.copy) return ctx.copy(text, okMsg);
      try { navigator.clipboard?.writeText?.(text); } catch {}
      ctx.notify && ctx.notify(okMsg || '已复制');
    }

    function buildPages(entry) {
      const { archives, data, catalog } = ctx;
      const out = [];
      const stops = [];

      // 1. Archive hardcover book
      if (entry.id.startsWith('archive:') && archives && archives.archive(entry.id)) {
        const a = archives.archive(entry.id);
        const primaryEv = pickPrimaryEvidence(a.evidenceStatus);
        stops.push({ label: '扉页', page: 0 });
        out.push({
          kicker: TIER_LABELS[entry.tier] || '核心档案',
          title: entry.shortTitle,
          isFront: true,
          render(body) {
            const top = el('div', 'br-badges', null, body);
            el('span', 'br-badge', fmtDate(a.date), top);
            if (primaryEv) el('span', 'br-badge is-ev', archives.EVIDENCE_LABELS[primaryEv] || primaryEv, top);
            el('h2', 'br-title', a.title, body);
            el('blockquote', 'br-epigraph', a.statement, body);
            const scopeBox = el('div', 'br-callout', null, body);
            el('b', '', '范围与边界：', scopeBox);
            el('span', '', a.scope, scopeBox);
            const acts = el('div', 'br-actions', null, body);
            if (a.storyboardId && ctx.onOpenCinema) {
              btn('去后墙大幕看短片', acts, () => ctx.onOpenCinema(a.id), 'br-btn is-primary');
            }
            if (a.tools && a.tools.length && ctx.onOpenLab) {
              btn('去 iPad 实验台验证 ›', acts, () => ctx.onOpenLab(a.tools[0]), 'br-btn is-accent');
            }
            btn('复制引用', acts, () => copy(archives.citation(a.id), '已复制引用'), 'br-btn');
            btn('复制给 AI 追问', acts, () => copy(buildAiPromptForArchive(a, archives), '已复制给 AI 追问'), 'br-btn');
            const srcWrap = el('div', 'br-src-list', null, body);
            for (const sid of a.sourceIds || []) {
              const s = archives.source(sid); if (!s) continue;
              const row = el('a', 'br-src-link', `${s.title} · ${s.author} ↗`, srcWrap);
              row.href = s.url; row.target = '_blank'; row.rel = 'noopener noreferrer';
            }
          }
        });

        const itp = a.interpretations || {};
        if (Array.isArray(itp.threeMinute) && itp.threeMinute.length) {
          stops.push({ label: '三分钟', page: out.length });
          out.push({
            kicker: '三分钟通读',
            title: entry.shortTitle,
            render(body) {
              el('h3', 'br-h3', '三分钟看懂核心要点', body);
              el('p', 'br-lead-quote', itp.oneLine || a.oneLine, body);
              const ol = el('ol', 'br-ol', null, body);
              itp.threeMinute.forEach(p => el('li', '', p, ol));
            }
          });
        }

        if (Array.isArray(itp.closeReading) && itp.closeReading.length) {
          stops.push({ label: '逐段精读', page: out.length });
          const chunk = 2;
          for (let i = 0; i < itp.closeReading.length; i += chunk) {
            const slice = itp.closeReading.slice(i, i + chunk);
            out.push({
              kicker: '逐段精读 · ' + (i + 1) + '–' + Math.min(itp.closeReading.length, i + chunk),
              title: entry.shortTitle,
              render(body) {
                el('h3', 'br-h3', i === 0 ? '逐段精读（附原始出处）' : '逐段精读（续）', body);
                for (const cr of slice) {
                  const info = archives.refInfo(cr.ref);
                  const card = el('article', 'br-note-card', null, body);
                  const srcLabel = (info.source ? info.source.title : '来源') + (info.anchorLabel ? ' · ' + info.anchorLabel : '');
                  if (info.source) {
                    const link = el('a', 'br-ref-link', srcLabel + ' ↗', card);
                    link.href = info.source.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
                  } else {
                    el('div', 'br-ref-link', srcLabel, card);
                  }
                  if (cr.notFullyRead) el('span', 'br-badge is-warn', '仅摘要核读', card);
                  el('p', 'br-para', cr.plain, card);
                  const meta = el('p', 'br-meta', null, card);
                  el('span', '', '术语：' + ((cr.terms || []).join('、') || '—') + ' ｜ 前置：' + cr.prereq, meta);
                }
              }
            });
          }
        }

        if (itp.structure) {
          stops.push({ label: '论证与核对', page: out.length });
          out.push({
            kicker: '论证结构与核对记录',
            title: entry.shortTitle,
            render(body) {
              const st = itp.structure;
              el('h3', 'br-h3', '论证结构', body);
              el('p', 'br-label', '前提', body);
              const ul1 = el('ul', 'br-list', null, body);
              (st.premises || []).forEach(p => el('li', '', p, ul1));
              el('p', 'br-label', '关键步骤', body);
              const ol = el('ol', 'br-ol', null, body);
              (st.steps || []).forEach(s => {
                const li = el('li', '', s.text + ' ', ol);
                el('span', 'br-badge ' + (s.verified ? 'is-ok' : 'is-warn'), s.verified ? '已核实' : '未核实', li);
              });
              el('p', 'br-label', '结论', body);
              el('p', 'br-para', st.conclusion || '', body);
              if (Array.isArray(a.checks) && a.checks.length) {
                el('p', 'br-label', '核对记录', body);
                const ulc = el('ul', 'br-list', null, body);
                a.checks.forEach(c => el('li', '', `${c.who}（${fmtDate(c.date)}）：${c.what} [${archives.CHECK_LABELS[c.status] || c.status}]`, ulc));
              }
            }
          });
        }
        return { pages: out, stops };
      }

      // 2. Python starter scripts handbook
      if (entry.id === 'book:python-starters') {
        stops.push({ label: '目录', page: 0 });
        out.push({
          kicker: '复现代码手册',
          title: 'Python 实验脚本集',
          isFront: true,
          render(body) {
            el('div', 'br-badges', null, body).append(el('span', 'br-badge is-ok', '5 套独立脚本'), el('span', 'br-badge', '离线可复现'));
            el('h2', 'br-title', 'Python 复现实验脚本集', body);
            el('p', 'br-para', '本书收录全部 5 套独立 Python 实验脚本（零点求根、间距统计、ζ 值计算、素数波重建与临界带地形图）。', body);
            const ol = el('ol', 'br-ol', null, body);
            CODE_SCRIPTS.forEach(s => el('li', '', `${s.title} — ${s.summary}`, ol));
            const acts = el('div', 'br-actions', null, body);
            if (ctx.onOpenLab) btn('查看 Agent 研究看板 ›', acts, () => ctx.onOpenLab('feed'), 'br-btn is-primary');
          }
        });
        for (let i = 0; i < CODE_SCRIPTS.length; i += 2) {
          const slice = CODE_SCRIPTS.slice(i, i + 2);
          stops.push({ label: `${i + 1}–${i + slice.length}`, page: out.length });
          out.push({
            kicker: `脚本 · ${i + 1}–${i + slice.length}`,
            title: 'Python 实验脚本集',
            render(body) {
              for (const s of slice) {
                const card = el('article', 'br-note-card', null, body);
                el('h4', 'br-subhead', s.title, card);
                el('p', 'br-meta', s.path, card);
                el('p', 'br-para', s.summary, card);
                el('pre', 'br-code', s.cmd, card);
                const acts = el('div', 'br-actions', null, card);
                btn('复制命令', acts, () => copy(s.cmd, '已复制命令：' + s.title), 'br-btn is-accent');
                if (ctx.onOpenLab) btn('查看研究看板 ›', acts, () => ctx.onOpenLab('feed'), 'br-btn');
              }
            }
          });
        }
        return { pages: out, stops };
      }

      // 2b. Open questions & 2026+ outlook book
      if (entry.id === 'book:open-questions') {
        stops.push({ label: '开放问题', page: 0 });
        out.push({
          kicker: '2026 之后 · 前沿展望',
          title: '未解之谜与展望',
          isFront: true,
          render(body) {
            el('div', 'br-badges', null, body).append(el('span', 'br-badge', '2026 之后'), el('span', 'br-badge is-ok', '前沿展望'));
            el('h2', 'br-title', '未解之谜与展望', body);
            const topics = [
              ['① 扩展与广义黎曼猜想（GRH / ERH）的独立核验', 'OpenAI Family 384（2026-12-12）声明并形式化了所有数域 Dedekind ζ 函数的扩展黎曼猜想，但截至目前尚无独立外部核对记录。形式化证明的编译、内核重放与多方复核仍是接下来的关键。'],
              ['② 自守 L 函数与朗兰兹纲领前沿', '经典 ζ 函数只是 L 函数大家族中最简单的一员。更高阶自守 L 函数的无零区域、准黎曼猜想（QRH）判据以及与几何、表示论之间的深层联系仍在持续推进。'],
              ['③ 零点精细统计与随机矩阵联系', '零点标准化间距呈现类似 GUE 随机矩阵能级的排斥现象，而临界线上 |ζ(1/2 + it)| 的极大值分布、对数相关结构及高阶矩猜想依然是数值探索与理论研究的活跃交汇点。']
            ];
            for (const [heading, text] of topics) {
              const card = el('article', 'br-note-card', null, body);
              el('h4', 'br-subhead', heading, card);
              el('p', 'br-para', text, card);
            }
          }
        });
        stops.push({ label: '验算与证明', page: 1 });
        out.push({
          kicker: '方法与边界',
          title: '未解之谜与展望',
          render(body) {
            el('h3', 'br-h3', '为什么算再多零点也不等于证明？', body);
            el('p', 'br-para', '数值计算能帮我们建立直觉、发现规律并排查反例，例如观察素数阶梯怎样被零点波一层层勾勒出来，或检验零点间距是否呈现排斥趋势。', body);
            el('div', 'br-callout', '然而，临界线上的非平凡零点有无穷多个。任何沿 Re(s) = 1/2 搜寻的有限高度验算，都无法从逻辑上排除在更高处或临界线外存在零点的可能。', body);
            el('p', 'br-para', '想亲手体验这种直觉与边界，可以在教室桌角的 iPad 实验台直接调节零点范围和波浪个数，感受局部规律与严格证明之间的距离。', body);
            const acts = el('div', 'br-actions', null, body);
            if (ctx.onOpenLab) {
              btn('查看 Agent 研究看板 ›', acts, () => ctx.onOpenLab('feed'), 'br-btn is-primary');
            }
          }
        });
        return { pages: out, stops };
      }

      // 3. Claims & Sources registry book
      if (entry.id === 'book:claims-registry' && archives) {
        const claimsList = (archives.claims || []).filter(c => !/N20|N40|Open-Science/.test(`${c.id} ${c.statement} ${c.scope} ${c.notes || ''}`));
        stops.push({ label: '主张边界', page: 0 });
        out.push({
          kicker: '边界与声明登记',
          title: '主张边界登记册',
          isFront: true,
          render(body) {
            el('h2', 'br-title', '主张边界登记册', body);
            el('div', 'br-callout', '说明：前四站场景中石桥的展开倍率、岛顶石块、远方灯塔位置与日食属于艺术处理；波形与数学公式不变。有限数值实验不构成证明。', body);
            claimsList.slice(0, 4).forEach(c => {
              const card = el('article', 'br-note-card', null, body);
              el('b', 'br-ref-link', c.id, card);
              el('p', 'br-para', c.statement, card);
              el('p', 'br-meta', `核对：${c.checkedBy} ｜ 验证状态：${c.projectExecution} ｜ 边界：${c.scope}`, card);
            });
          }
        });
        if (claimsList.length > 4) {
          out.push({
            kicker: '主张边界（续）',
            title: '主张边界登记册',
            render(body) {
              el('h3', 'br-h3', '其余主张边界', body);
              claimsList.slice(4).forEach(c => {
                const card = el('article', 'br-note-card', null, body);
                el('b', 'br-ref-link', c.id, card);
                el('p', 'br-para', c.statement, card);
                el('p', 'br-meta', `核对：${c.checkedBy} ｜ 验证状态：${c.projectExecution}`, card);
              });
            }
          });
        }
        stops.push({ label: '来源登记', page: out.length });
        const srcs = (archives.sources || []).filter(s => s.id !== 'src:project-n40' && s.id !== 'src:open-science-145');
        for (let i = 0; i < srcs.length; i += 6) {
          const slice = srcs.slice(i, i + 6);
          out.push({
            kicker: `全部来源 · ${i + 1}–${i + slice.length}`,
            title: '主张边界登记册',
            render(body) {
              el('h3', 'br-h3', i === 0 ? `原始来源登记（共 ${srcs.length} 项）` : '原始来源登记（续）', body);
              slice.forEach(s => {
                const card = el('article', 'br-note-card', null, body);
                const a = el('a', 'br-ref-link', s.title + ' ↗', card);
                a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
                el('p', 'br-meta', `${s.author} · ${fmtDate(s.date)} · ${(s.evidenceStatus || []).map(x => archives.EVIDENCE_LABELS[x] || x).join('、')}`, card);
              });
            }
          });
        }
        return { pages: out, stops };
      }

      // 4. Offline full-text guide / knowledge doc OR external classic book/paper/ref
      const item = findCatalogItem(catalog, entry.id);
      const resId = item?.content?.resourceId;
      const docText = resId && data?.resources?.[resId]?.text ? data.resources[resId].text : '';
      const url = item?.url || item?.content?.url || '';
      const authors = (item?.meta && Array.isArray(item.meta.authors) && item.meta.authors.join('、')) || entry.authorHint || '';
      const citation = [authors, item?.title || entry.shortTitle, url].filter(Boolean).join('. ');

      stops.push({ label: '扉页', page: 0 });
      out.push({
        kicker: TIER_LABELS[entry.tier] || '书架藏书',
        title: entry.shortTitle,
        isFront: true,
        render(body) {
          const badges = el('div', 'br-badges', null, body);
          if (item?.kind) el('span', 'br-badge', item.kind === 'guide' ? '入门导读' : item.kind === 'knowledge' ? '专题导读' : item.kind === 'book' ? '推荐书目' : '文献与手册', badges);
          if (item?.meta?.level && archives?.LEVEL_LABELS?.[item.meta.level]) el('span', 'br-badge is-ev', archives.LEVEL_LABELS[item.meta.level], badges);
          if (docText) el('span', 'br-badge is-ok', '离线全文', badges);
          el('h2', 'br-title', item?.title || entry.shortTitle, body);
          if (item?.subtitle) el('p', 'br-lead-quote', item.subtitle, body);
          if (authors) el('p', 'br-meta', '作者 / 归属：' + authors, body);
          if (item?.summary) el('p', 'br-para', item.summary, body);
          const acts = el('div', 'br-actions', null, body);
          if (url) {
            const a = el('a', 'br-btn is-primary', '打开原始页面 ↗', acts);
            a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
          }
          if (entry.id === 'ref:dlmf-zeros') {
            const mp = findCatalogItem(catalog, 'ref:mpmath-zeros');
            const mpUrl = mp?.url || mp?.content?.url;
            if (mpUrl) {
              const a2 = el('a', 'br-btn is-accent', 'mpmath 文档 ↗', acts);
              a2.href = mpUrl; a2.target = '_blank'; a2.rel = 'noopener noreferrer';
            }
          }
          btn('复制引用', acts, () => copy(citation, '已复制引用'), 'br-btn');
          if (item?.meta?.prerequisite) {
            const box = el('div', 'br-callout', null, body);
            el('b', '', '适合基础：', box);
            el('span', '', item.meta.prerequisite, box);
          }
        }
      });

      if (docText) {
        const chunks = paginateText(docText, 500);
        stops.push({ label: '正文', page: out.length });
        chunks.forEach((blocks, idx) => {
          out.push({
            kicker: `正文 · ${idx + 1} / ${chunks.length}`,
            title: entry.shortTitle,
            render(body) { renderTextBlocks(body, blocks); }
          });
        });
      } else {
        stops.push({ label: '荐读说明', page: out.length });
        out.push({
          kicker: '荐读与配套',
          title: entry.shortTitle,
          render(body) {
            el('h3', 'br-h3', '为什么放在这层书架', body);
            el('p', 'br-para', READER_GUIDE_NOTES[entry.id] || item?.summary || '这是一份公开外部文献或参考手册，点击左页按钮可打开原始出版页或 PDF。', body);
            if (item?.meta?.howToUse) {
              const box = el('div', 'br-callout', null, body);
              el('b', '', '怎么配合本站使用：', box);
              el('span', '', item.meta.howToUse, box);
            }
            const sameTier = SHELF_CATALOG.filter(e => e.tier === entry.tier && e.id !== entry.id).slice(0, 4);
            if (sameTier.length) {
              el('p', 'br-label', '同架推荐', body);
              const row = el('div', 'br-actions', null, body);
              sameTier.forEach(s => btn(s.shortTitle + ' ›', row, () => open(s.id), 'br-btn'));
            }
          }
        });
      }
      return { pages: out, stops };
    }

    function render() {
      if (!openFlag) return;
      const entry = findEntry(currentId);
      const narrow = isNarrow();
      const total = pages.length;
      if (narrow) pageIdx = Math.max(0, Math.min(total - 1, pageIdx));
      else pageIdx = Math.max(0, Math.min(Math.floor((total - 1) / 2) * 2, Math.floor(pageIdx / 2) * 2));

      container.replaceChildren();
      const shell = el('div', 'br-shell', null, container);

      // Top quick chapter bookmark tabs
      if (chapterStops.length > 1) {
        const tabs = el('div', 'br-chapter-tabs', null, shell);
        chapterStops.forEach(stop => {
          const active = narrow ? (pageIdx === stop.page) : (stop.page === pageIdx || stop.page === pageIdx + 1);
          const b = btn(stop.label, tabs, () => { pageIdx = narrow ? stop.page : Math.floor(stop.page / 2) * 2; render(); }, 'br-tab-pill');
          b.setAttribute('aria-pressed', String(active));
        });
      }

      // Hardcover double-page spread
      const cover = el('div', 'br-cover', null, shell);
      cover.style.setProperty('--br-cover-bg', entry.color || '#1d4e3f');
      cover.style.setProperty('--br-cover-accent', entry.accent || '#f0ca82');
      el('span', 'br-ribbon', null, cover).setAttribute('aria-hidden', 'true');
      const spread = el('div', 'br-spread' + (narrow ? ' is-single' : ''), null, cover);

      const renderPage = (idx, side) => {
        const page = el('article', 'br-page is-' + side, null, spread);
        const pgData = pages[idx];
        if (!pgData) {
          page.classList.add('is-blank');
          el('div', 'br-blank-mark', '✦', page);
          return;
        }
        const head = el('header', 'br-page-head', null, page);
        el('span', '', pgData.title, head);
        el('span', '', pgData.kicker, head);
        const body = el('div', 'br-page-body', null, page);
        pgData.render(body);
        const foot = el('footer', 'br-page-foot', null, page);
        el('span', '', `— ${idx + 1} / ${total} —`, foot);
      };

      if (narrow) {
        renderPage(pageIdx, 'single');
      } else {
        renderPage(pageIdx, 'left');
        el('div', 'br-gutter', null, spread).setAttribute('aria-hidden', 'true');
        renderPage(pageIdx + 1, 'right');
      }

      // Bottom bookmark navigation bar
      const footer = el('div', 'br-footer', null, shell);
      const canPrev = pageIdx > 0;
      const canNext = narrow ? (pageIdx < total - 1) : (pageIdx + 2 < total);
      const prevBtn = btn('‹ 上一页', footer, prevPage, 'br-foot-btn');
      prevBtn.disabled = !canPrev;
      const rangeLabel = narrow ? `第 ${pageIdx + 1} / ${total} 页` : `第 ${pageIdx + 1}${pageIdx + 1 < total ? '–' + (pageIdx + 2) : ''} / ${total} 页`;
      el('span', 'br-foot-count', rangeLabel, footer);
      const nextBtn = btn('下一页 ›', footer, nextPage, 'br-foot-btn');
      nextBtn.disabled = !canNext;
      el('span', 'br-foot-sep', null, footer).setAttribute('aria-hidden', 'true');
      btn('换上一本', footer, () => stepBook(-1), 'br-foot-btn');
      btn('换下一本', footer, () => stepBook(1), 'br-foot-btn');
      btn('合上书 · 回到书架', footer, close, 'br-foot-btn is-primary');
    }

    function open(bookId, opts = {}) {
      const entry = findEntry(bookId);
      currentId = entry.id;
      const built = buildPages(entry);
      pages = built.pages;
      chapterStops = built.stops;
      pageIdx = 0;
      if (opts && typeof opts.chapter === 'string' && opts.chapter.trim()) {
        const q = opts.chapter.trim().toLowerCase();
        const hit = chapterStops.find(s => String(s.label || '').toLowerCase().includes(q));
        if (hit) pageIdx = Math.max(0, Math.min(pages.length - 1, hit.page));
      } else if (opts && Number.isInteger(opts.page) && opts.page >= 1) {
        pageIdx = Math.max(0, Math.min(pages.length - 1, opts.page - 1));
      }
      openFlag = true;
      render();
      ctx.onStateChange && ctx.onStateChange();
      return currentId;
    }
    function goToPage(page1Indexed) {
      if (!openFlag) return false;
      const p = Number(page1Indexed);
      if (!Number.isFinite(p)) return false;
      pageIdx = Math.max(0, Math.min(pages.length - 1, Math.round(p) - 1));
      render();
      ctx.onStateChange && ctx.onStateChange();
      return true;
    }
    function getState() {
      if (!openFlag || !currentId) return { open: false, bookId: null, title: null, page: 0, totalPages: 0, chapters: [] };
      const entry = findEntry(currentId);
      return {
        open: true,
        bookId: currentId,
        title: entry.shortTitle || entry.coverTitle || currentId,
        page: pageIdx + 1,
        totalPages: pages.length,
        chapters: chapterStops.map(s => ({ label: s.label, page: s.page + 1 }))
      };
    }
    function close() {
      openFlag = false;
      currentId = null;
      container.replaceChildren();
      ctx.onClose && ctx.onClose();
      ctx.onStateChange && ctx.onStateChange();
    }
    function nextPage() {
      if (!openFlag) return;
      const step = isNarrow() ? 1 : 2;
      if (pageIdx + step < pages.length) { pageIdx += step; render(); ctx.onStateChange && ctx.onStateChange(); }
    }
    function prevPage() {
      if (!openFlag) return;
      const step = isNarrow() ? 1 : 2;
      if (pageIdx > 0) { pageIdx = Math.max(0, pageIdx - step); render(); ctx.onStateChange && ctx.onStateChange(); }
    }
    function stepBook(delta) {
      const curIdx = SHELF_CATALOG.findIndex(e => e.id === currentId);
      const nextIdx = ((curIdx + delta) % SHELF_CATALOG.length + SHELF_CATALOG.length) % SHELF_CATALOG.length;
      const nextEntry = SHELF_CATALOG[nextIdx];
      open(nextEntry.id);
      ctx.onBookChange && ctx.onBookChange(nextEntry.id);
    }

    return { open, close, nextPage, prevPage, goToPage, getState, stepBook, render, isOpen: () => openFlag, getCurrentBookId: () => currentId };
  }

  const api = Object.freeze({ TIER_LABELS, SHELF_CATALOG, CODE_SCRIPTS, createBookReader });
  if (typeof window !== 'undefined') window.BookReader = api;
  if (typeof globalThis !== 'undefined') globalThis.BookReader = api;
})();
