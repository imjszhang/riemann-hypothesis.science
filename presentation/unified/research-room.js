/* 05 教室 · 黎曼猜想.science 桌角 iPad（选项 1：极简 2 标签 —— 总览 / 实验台）。
 * 放映厅已移至后墙大幕，藏书与翻书阅读已移至东墙实木书架；iPad 专心负责全局对比检索与离线计算实验。 */
(() => {
  'use strict';

  const VIEWS = ['home', 'bench'];
  const VIEW_META = {
    home: { label: '总览', q: '全局搜索、核心对比与脉络' },
    bench: { label: '实验台', q: '动手算零点、查 ζ 值、叠素数波与看间距' }
  };
  const HIDDEN_ARCHIVE_IDS = new Set(['archive:project-zero-precision']);
  const HIDDEN_NODE_IDS = new Set(['node:project-n40']);
  const HIDDEN_SOURCE_IDS = new Set(['src:project-n40', 'src:open-science-145']);
  const HIDDEN_CATALOG_IDS = new Set(['deliverable:experiment:openai-7-8']);
  const isLegacyClaim = c => /N20|N40|Open-Science/.test(`${c?.id || ''} ${c?.statement || ''} ${c?.scope || ''}`);
  const CORE_ARCHIVE_ORDER = ['archive:oai-family-003', 'archive:alpoge-rh', 'archive:oai-family-384'];
  const CORE_KICKERS = {
    'archive:oai-family-003': '2026-09-30 · 准黎曼猜想',
    'archive:alpoge-rh': '2026-11-20 · 完整 RH 证明',
    'archive:oai-family-384': '2026-12-12 · 扩展 RH 预印本'
  };
  const CORE_SCOPES = {
    'archive:oai-family-003': '声明 Re(s) > 7/8 无零点，不含 7/8 这条线本身。',
    'archive:alpoge-rh': 'Lean FRO / Mathlib 联合声明核验；独立于 OpenAI 路线。',
    'archive:oai-family-384': '作者预印本与形式化声明，尚无独立外部核对记录。'
  };
  const QUICK_LABS = [
    { tool: 'zero-calculator', icon: 'ρ', title: '算临界线零点', desc: '输入序号或高度，离线验证前 1000 个零点' },
    { tool: 'prime-zero-workbench', icon: 'ψ', title: '叠零点波看素数台阶', desc: '调零点个数 K，观察显式公式怎样逼近 ψ(x)' },
    { tool: 'spacing-stats', icon: '∿', title: '看零点间距与排斥', desc: '对比零点间距直方图与 GUE 排斥曲线' }
  ];

  const state = {
    view: 'home', archiveId: null, catalogId: null, query: '',
    overview: { mapMode: 'compare', node: null },
    bench: { tool: 'zero-calculator' },
    compare: { a: 'archive:oai-family-003', b: 'archive:alpoge-rh' },
    nav: [],
    scroll: {}
  };
  let active = null;
  let searchOnlyUpdater = null;

  const el = (tag, cls, text, parent) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== null && text !== undefined) n.textContent = String(text); if (parent) parent.append(n); return n; };
  const btn = (text, parent, fn, cls) => { const b = el('button', cls || 'rr-btn', text, parent); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const linkBtn = (text, parent, fn, cls) => btn(text, parent, fn, cls || 'rr-link');
  const badge = (text, parent, cls) => el('span', 'rr-badge' + (cls ? ' ' + cls : ''), text, parent);
  const fmtDate = d => d ? String(d).slice(0, 10) : '—';
  function pickPrimaryEvidence(list) {
    const order = ['external-check', 'formal-proof', 'project-run', 'preprint', 'author-declaration'];
    for (const k of order) if ((list || []).includes(k)) return k;
    return (list && list[0]) || null;
  }
  function copyText(ctx, text, okMsg) {
    if (ctx.copy) return ctx.copy(text, okMsg);
    try { navigator.clipboard?.writeText?.(text); } catch {}
    ctx.notify && ctx.notify(okMsg || '已复制');
  }
  function orderedCoreArchives(archives) {
    const out = [];
    for (const id of CORE_ARCHIVE_ORDER) {
      const a = archives.archive(id);
      if (a) out.push(a);
    }
    return out.length ? out : archives.archives.slice(0, 3);
  }
  function openBookOrFallback(ctx, bookId, fallbackView, opts) {
    if (ctx.onOpenBook && bookId) { ctx.onOpenBook(bookId); return; }
    navigate(fallbackView, opts);
  }
  function openCinemaOrFallback(ctx, archiveId) {
    if (ctx.onOpenCinema) { ctx.onOpenCinema(archiveId); return; }
    openBookOrFallback(ctx, archiveId, 'archive', { archiveId });
  }
  function scrollKey() { return [state.view, state.archiveId || '', state.catalogId || '', state.query || '', state.bench.tool].join('|'); }
  function saveScroll() { if (active && active.container) state.scroll[scrollKey()] = active.container.scrollTop || 0; }
  function scrollToOverviewMap() {
    requestAnimationFrame(() => {
      const target = active && active.container && active.container.querySelector('#rrOverviewMap');
      if (target && typeof target.scrollIntoView === 'function') {
        try { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch { target.scrollIntoView(); }
      }
    });
  }
  function navigate(view, opts = {}) {
    saveScroll();
    // 兼容旧路由别名：wall / desk → home；shelf / screen 委派给 3D 书架 / 后墙放映厅（无外层宿主则落回 home）。
    if (view === 'shelf') {
      if (active?.ctx?.onOpenShelf) { active.ctx.onOpenShelf(); return; }
      view = 'home';
    } else if (view === 'screen') {
      if (active?.ctx?.onOpenCinema) { active.ctx.onOpenCinema(opts.archiveId); return; }
      view = 'home';
    } else if (view === 'wall') {
      opts = { ...opts, section: opts.section || 'graph', scrollMap: true };
      view = 'home';
    } else if (view === 'desk') {
      view = 'home';
    }
    if (opts.push !== false && active) {
      state.nav.push({ view: state.view, archiveId: state.archiveId, catalogId: state.catalogId, query: state.query, benchTool: state.bench.tool });
      if (state.nav.length > 40) state.nav.shift();
    }
    state.view = view;
    if (opts.section && ['compare', 'timeline', 'graph'].includes(opts.section)) state.overview.mapMode = opts.section;
    if ('archiveId' in opts) state.archiveId = opts.archiveId;
    if ('catalogId' in opts) state.catalogId = opts.catalogId;
    if ('query' in opts) state.query = opts.query;
    if (opts.tool) state.bench.tool = opts.tool;
    render();
    if (active) {
      if (opts.scrollMap && view === 'home') scrollToOverviewMap();
      else active.container.scrollTop = 0;
    }
  }
  function goBack() {
    const prev = state.nav.pop();
    if (!prev) { navigate('home', { push: false }); return; }
    saveScroll();
    state.view = prev.view; state.archiveId = prev.archiveId; state.catalogId = prev.catalogId; state.query = prev.query; state.bench.tool = prev.benchTool || state.bench.tool;
    render();
    requestAnimationFrame(() => { if (active) active.container.scrollTop = state.scroll[scrollKey()] || 0; });
  }

  // ── header (iPadOS 18 frosted chrome + 2-tab segmented bar) ──
  function renderHeader(root, ctx) {
    const archives = ctx.archives;
    const head = el('header', 'rr-head', null, root);
    const status = el('div', 'rr-ios-status', null, head);
    const statusLeft = el('span', 'rr-ios-status-l', null, status);
    el('span', 'rr-ios-app', '黎曼猜想.science', statusLeft);
    el('span', 'rr-snapshot', `资料截至 ${archives.snapshot.asOf}`, statusLeft);
    const statusRight = el('span', 'rr-ios-status-r', null, status);
    el('span', 'rr-ios-dot', null, statusRight);
    el('span', '', '离线就绪', statusRight);

    const row1 = el('div', 'rr-head-row', null, head);
    const left = el('div', 'rr-head-left', null, row1);
    if (state.view === 'search' || state.view === 'archive' || state.view === 'catalog') btn('‹ 返回', left, goBack, 'rr-back');
    const brand = el('button', 'rr-brand', null, left); brand.type = 'button'; brand.addEventListener('click', () => navigate('home'));
    el('b', '', '黎曼猜想', brand);

    const nav = el('nav', 'rr-tabs', null, row1); nav.setAttribute('aria-label', '平板主导航');
    for (const id of VIEWS) {
      const b = btn(VIEW_META[id].label, nav, () => navigate(id), 'rr-tab'); b.dataset.view = id;
      const isCur = state.view === id;
      b.setAttribute('aria-current', isCur ? 'page' : 'false');
      if (isCur) b.classList.add('is-current');
    }

    const tools = el('div', 'rr-head-tools', null, row1);
    if (ctx.soundOn !== undefined && ctx.toggleSound) {
      const on = Boolean(ctx.soundOn());
      const snd = btn('♪', tools, () => { ctx.toggleSound(); render(); }, 'rr-btn rr-small rr-snd');
      snd.setAttribute('aria-pressed', String(on));
      snd.title = on ? '声音 · 开（点击静音）' : '声音 · 关（点击开启声音）';
      snd.setAttribute('aria-label', on ? '声音 · 开' : '声音 · 关');
    }
    if (ctx.onCloseRoom) {
      const putDown = btn('放下 iPad', tools, () => ctx.onCloseRoom(), 'rr-btn rr-small rr-primary rr-putdown');
      putDown.title = '放下 iPad · 看 3D 教室';
      putDown.setAttribute('aria-label', '放下 iPad，看 3D 教室');
    }
    if (ctx.isSplit && ctx.setPanelMode) {
      const exp = btn(ctx.isExpanded && ctx.isExpanded() ? '收回舞台' : '展开工作区', tools, () => { const next = ctx.isExpanded && ctx.isExpanded() ? 'operate' : 'read'; ctx.setPanelMode(next); }, 'rr-btn rr-expand');
      exp.title = '分屏时把操作台展开为大面积工作区';
    }
  }
  function renderSearchOnly() { if (searchOnlyUpdater) searchOnlyUpdater(); }

  // ── 1. 总览 (home) ──
  function renderHome(root, ctx) {
    const { archives } = ctx;
    const wrap = el('div', 'rr-body rr-home', null, root);

    const hero = el('section', 'rr-hero', null, wrap);
    el('h1', 'rr-h1', '从 1859 到 2026：对比脉络与动手验证', hero);
    el('p', 'rr-lead', '看短片请转身去后墙放映厅，读原书与论文请去东墙书架；这台平板专心负责全局检索、对比和离线实验。', hero);

    const bigSearch = el('form', 'rr-hero-search', null, hero); bigSearch.setAttribute('role', 'search');
    el('span', 'rr-search-ico', '⌕', bigSearch).setAttribute('aria-hidden', 'true');
    const q = el('input', 'rr-hero-search-input', null, bigSearch);
    q.type = 'search'; q.value = state.query || '';
    q.placeholder = '搜命题、论文、作者、数字（如 7/8、Alpöge、Family 384）';
    q.setAttribute('aria-label', '全局搜索');
    q.addEventListener('input', () => { state.query = q.value; renderSearchOnly(); });
    bigSearch.addEventListener('submit', e => { e.preventDefault(); state.query = q.value; navigate('search'); });
    btn('搜索', bigSearch, () => { state.query = q.value; navigate('search'); }, 'rr-btn rr-primary rr-spotlight-btn');

    const liveResults = el('div', 'rr-live-search', null, hero);
    searchOnlyUpdater = () => {
      liveResults.replaceChildren();
      if (!state.query || state.query.trim().length < 2) return;
      renderSearchResults(liveResults, ctx, { compact: true });
    };

    // Core 3 advances (1:1 with North Wall boards 03 / 04 / 05)
    el('h2', 'rr-h2', '核心三线进展', wrap);
    const grid = el('div', 'rr-cards', null, wrap);
    for (const a of orderedCoreArchives(archives)) {
      const card = el('article', 'rr-update is-featured', null, grid);
      const top = el('div', 'rr-update-top', null, card);
      el('span', 'rr-kicker', CORE_KICKERS[a.id] || fmtDate(a.date), top);
      const primaryEv = pickPrimaryEvidence(a.evidenceStatus);
      if (primaryEv) badge(archives.EVIDENCE_LABELS[primaryEv] || primaryEv, top, 'ev-' + primaryEv);
      el('h3', 'rr-update-line', a.title, card);
      el('p', 'rr-update-why', a.oneLine, card);
      el('p', 'rr-core-scope', CORE_SCOPES[a.id] || a.scope, card);
      const foot = el('div', 'rr-card-foot', null, card);
      const acts = el('div', 'rr-actions', null, foot);
      btn('翻开纸书详读 ›', acts, () => openBookOrFallback(ctx, a.id, 'archive', { archiveId: a.id }), 'rr-btn rr-accent');
      if (a.storyboardId && archives.storyboard(a.storyboardId)) {
        btn('去后墙看短片', acts, () => openCinemaOrFallback(ctx, a.id), 'rr-btn rr-small');
      }
    }

    // Quick offline lab strip
    el('h2', 'rr-h2', '亲手试一试', wrap);
    const strip = el('div', 'rr-quick-strip', null, wrap);
    for (const item of QUICK_LABS) {
      const card = el('button', 'rr-quick-card', null, strip);
      card.type = 'button';
      card.addEventListener('click', () => navigate('bench', { tool: item.tool }));
      el('span', 'rr-quick-ico', item.icon, card).setAttribute('aria-hidden', 'true');
      const txt = el('span', 'rr-quick-text', null, card);
      el('strong', '', item.title, txt);
      el('small', '', item.desc, txt);
      el('span', 'rr-quick-arrow', '›', card).setAttribute('aria-hidden', 'true');
    }

    // Overview map: Compare / Timeline / Graph
    const mapBox = el('section', 'rr-section rr-map', null, wrap);
    mapBox.id = 'rrOverviewMap';
    const mapHead = el('div', 'rr-overview-head', null, mapBox);
    const mapTitleWrap = el('div', '', null, mapHead);
    el('h2', 'rr-h2', '脉络与对比', mapTitleWrap);
    el('p', 'rr-muted', '理清 1859 猜想、7/8 无零半平面、Alpöge 证明与 Family 384 各自说了什么、边界在哪里。', mapTitleWrap);
    const mapTabs = el('div', 'rr-seg', null, mapHead);
    mapTabs.setAttribute('role', 'tablist');
    mapTabs.setAttribute('aria-label', '脉络视图切换');
    for (const [id, label] of [['compare', '并排对比'], ['timeline', '时间线'], ['graph', '关系图']]) {
      const b = btn(label, mapTabs, () => { state.overview.mapMode = id; render(); }, 'rr-segbtn');
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-pressed', String(state.overview.mapMode === id));
      b.setAttribute('aria-selected', String(state.overview.mapMode === id));
    }
    if (state.overview.mapMode === 'compare') renderCompareBox(mapBox, ctx);
    else if (state.overview.mapMode === 'timeline') renderMapTimeline(mapBox, ctx);
    else renderMapGraph(mapBox, ctx);
  }

  function renderMapGraph(parent, ctx) {
    const { archives } = ctx, map = archives.map;
    const layers = { statement: 0, result: 1, proof: 1, paper: 1, project: 1, verification: 2, direction: 3 };
    const byLayer = new Map();
    const visibleNodes = map.nodes.filter(n => !HIDDEN_NODE_IDS.has(n.id));
    const visibleEdges = map.edges.filter(e => !HIDDEN_NODE_IDS.has(e.from) && !HIDDEN_NODE_IDS.has(e.to));
    for (const n of visibleNodes) { const l = layers[n.kind] ?? 1; if (!byLayer.has(l)) byLayer.set(l, []); byLayer.get(l).push(n); }
    const W = 920, H = 640, colX = [90, 330, 560, 790];
    const pos = new Map();
    for (const [l, list] of byLayer) { const n = list.length; list.forEach((node, i) => { pos.set(node.id, { x: colX[l], y: 70 + (i + 0.5) * ((H - 130) / n) }); }); }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('class', 'rr-map-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '研究脉络关系图：从黎曼猜想到 7/8、Family 384、Alpöge 证明与外部核对');
    const NS = 'http://www.w3.org/2000/svg';
    const mk = (tag, attrs, par) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v)); if (par) par.append(e); return e; };
    const defs = mk('defs', {}, svg);
    const marker = mk('marker', { id: 'rr-arrow', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
    mk('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: '#5a6c64' }, marker);
    for (const e of visibleEdges) {
      const a = pos.get(e.from), b = pos.get(e.to); if (!a || !b) continue;
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const sx = a.x + dx / len * 44, sy = a.y + dy / len * 18, ex = b.x - dx / len * 44, ey = b.y - dy / len * 18;
      const mx = (sx + ex) / 2, my = (sy + ey) / 2 - (dx === 0 ? 0 : 10);
      mk('path', { d: `M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}`, fill: 'none', stroke: e.kind === 'verifies' ? '#1f5d8a' : (e.kind === 'compares' ? '#94691f' : 'rgba(27,51,44,.42)'), 'stroke-width': e.kind === 'verifies' || e.kind === 'advances' ? 2 : 1.3, 'stroke-dasharray': e.kind === 'compares' || e.kind === 'related' ? '5 4' : '', 'marker-end': 'url(#rr-arrow)' }, svg);
    }
    for (const n of visibleNodes) {
      const p = pos.get(n.id), selected = state.overview.node === n.id;
      const g = mk('g', { class: 'rr-map-node' + (selected ? ' is-selected' : ''), tabindex: 0, role: 'button', 'aria-label': `${n.label}：${n.summary}` }, svg);
      const w = 150, h = 42;
      mk('rect', { x: p.x - w / 2, y: p.y - h / 2, width: w, height: h, rx: 9, fill: selected ? '#fff7e2' : '#fffdf6', stroke: n.kind === 'direction' ? '#94691f' : (n.kind === 'verification' ? '#1f5d8a' : '#1b332c'), 'stroke-width': selected ? 2.5 : 1.4 }, g);
      const t1 = mk('text', { x: p.x, y: p.y - 3, 'text-anchor': 'middle', 'font-size': 12.5, 'font-weight': 600, fill: '#1b332c' }, g);
      t1.textContent = n.label.length > 16 ? n.label.slice(0, 15) + '…' : n.label;
      const t2 = mk('text', { x: p.x, y: p.y + 12, 'text-anchor': 'middle', 'font-size': 10, fill: '#5a6c64' }, g);
      t2.textContent = (archives.NODE_KIND_LABELS[n.kind] || n.kind) + (n.date ? ' · ' + String(n.date).slice(0, 7) : '');
      const activate = () => { state.overview.node = n.id; render(); scrollToOverviewMap(); };
      g.addEventListener('click', activate);
      g.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); activate(); } });
    }
    parent.append(svg);
    const node = state.overview.node ? archives.node(state.overview.node) : null;
    if (node) {
      const info = el('div', 'rr-map-info', null, parent);
      el('h3', 'rr-h3', `${node.label}（${archives.NODE_KIND_LABELS[node.kind] || node.kind}${node.date ? ' · ' + node.date : ''}）`, info);
      el('p', '', node.summary, info);
      if (node.archiveId && archives.archive(node.archiveId)) {
        const acts = el('div', 'rr-actions', null, info);
        btn('翻开对应纸书 ›', acts, () => openBookOrFallback(ctx, node.archiveId, 'archive', { archiveId: node.archiveId }), 'rr-btn rr-primary rr-small');
      }
    } else {
      el('p', 'rr-muted', '点击任意节点查看摘要、关系和对应纸书。', parent);
    }
  }

  function renderMapTimeline(parent, ctx) {
    const { archives } = ctx;
    const list = el('ol', 'rr-timeline', null, parent);
    const events = archives.map.timeline.filter(t => !HIDDEN_NODE_IDS.has(t.nodeId)).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    for (const t of events) {
      const li = el('li', 'rr-timeline-item', null, list);
      el('span', 'rr-timeline-date', t.date, li);
      const body = el('div', '', null, li);
      el('strong', '', t.label, body);
      const n = archives.node(t.nodeId);
      if (n) {
        el('p', 'rr-muted', `${n.label}：${n.summary}`, body);
        if (n.archiveId && archives.archive(n.archiveId)) linkBtn('翻开纸书 ›', body, () => openBookOrFallback(ctx, n.archiveId, 'archive', { archiveId: n.archiveId }));
      }
    }
  }

  function renderCompareBox(parent, ctx) {
    const { archives } = ctx;
    const row = el('div', 'rr-form', null, parent);
    const mkSel = (label, value, onChange) => {
      const w = el('label', 'rr-field', null, row);
      el('span', '', label, w);
      const s = el('select', 'rr-select', null, w);
      for (const a of archives.archives.filter(x => !HIDDEN_ARCHIVE_IDS.has(x.id))) {
        const o = el('option', '', a.title, s);
        o.value = a.id;
        if (a.id === value) o.selected = true;
      }
      s.addEventListener('change', () => { onChange(s.value); render(); });
      return s;
    };
    mkSel('对象 A', state.compare.a, v => { state.compare.a = v; });
    mkSel('对象 B', state.compare.b, v => { state.compare.b = v; });
    const cmp = archives.compare(state.compare.a, state.compare.b);
    if (!cmp) { el('p', 'rr-muted', '请选择两份档案进行并排对比。', parent); return; }
    const table = el('div', 'rr-compare', null, parent);
    const head = el('div', 'rr-compare-row is-head', null, table);
    el('div', '', '', head); el('strong', '', cmp.a.title, head); el('strong', '', cmp.b.title, head);
    for (const r of cmp.rows) {
      const rr = el('div', 'rr-compare-row', null, table);
      el('b', '', r.label, rr); el('div', '', r.a, rr); el('div', '', r.b, rr);
    }
    const acts = el('div', 'rr-actions', null, parent);
    btn('翻开 A 纸书 ›', acts, () => openBookOrFallback(ctx, cmp.a.id, 'archive', { archiveId: cmp.a.id }), 'rr-btn rr-small');
    btn('翻开 B 纸书 ›', acts, () => openBookOrFallback(ctx, cmp.b.id, 'archive', { archiveId: cmp.b.id }), 'rr-btn rr-small');
  }

  // ── 2. 实验台 (bench) ──
  function renderBench(root, ctx) {
    const wrap = el('div', 'rr-body', null, root);
    el('h1', 'rr-h1', '实验台', wrap);
    el('p', 'rr-lead', '离线亲手算一算：改参数算零点、查 ζ(σ+it)、叠零点波看素数台阶，或检验零点间距分布。所有结果可导出并附 Python 复现命令；有限数值实验不构成证明。', wrap);
    const tabs = el('div', 'rr-tabs rr-tool-tabs', null, wrap);
    const meta = window.ResearchTools ? window.ResearchTools.TOOL_META : {};
    for (const id of ['zero-calculator', 'zeta-viewer', 'prime-zero-workbench', 'spacing-stats', 'data-table']) {
      const b = btn((meta[id] ? meta[id].title : id), tabs, () => { state.bench.tool = id; render(); }, 'rr-tab');
      b.setAttribute('aria-current', state.bench.tool === id ? 'page' : 'false');
      b.setAttribute('aria-pressed', String(state.bench.tool === id));
      if (state.bench.tool === id) b.classList.add('is-current');
    }
    const toolMount = el('section', 'rr-tool-mount rr-section', null, wrap);
    if (window.ResearchTools) {
      window.ResearchTools.render(toolMount, state.bench.tool, {
        zeros100: ctx.zeros100, primes: ctx.primes, runs: [],
        dossier: null,
        copy: ctx.copy, download: ctx.download, notify: ctx.notify, forceNoWorker: ctx.forceNoWorker,
        openTool: id => { state.bench.tool = id; render(); }
      });
    } else {
      el('p', 'rr-muted', '实验台模块未加载。', toolMount);
    }
  }

  // ── 轻量降级详情（仅在无外层 3D 书架宿主时使用） ──
  function renderArchiveFallback(root, ctx) {
    const a = ctx.archives.archive(state.archiveId);
    const wrap = el('div', 'rr-body', null, root);
    if (!a) { el('p', 'rr-muted', '找不到这份档案。', wrap); return; }
    el('h1', 'rr-h1', a.title, wrap);
    el('p', 'rr-lead', a.oneLine, wrap);
    el('p', 'rr-statement', a.statement, wrap);
    el('p', 'rr-scope', '范围：' + a.scope, wrap);
    const acts = el('div', 'rr-actions', null, wrap);
    btn('复制引用', acts, () => copyText(ctx, ctx.archives.citation(a.id), '已复制引用'), 'rr-btn rr-small');
  }
  function renderCatalogFallback(root, ctx) {
    const all = [...(ctx.catalog?.references || []), ...(ctx.catalog?.deliverables || [])];
    const it = all.find(x => x.id === state.catalogId);
    const wrap = el('div', 'rr-body', null, root);
    if (!it) { el('p', 'rr-muted', '找不到这项资料。', wrap); return; }
    el('h1', 'rr-h1', it.title, wrap);
    el('p', 'rr-lead', it.subtitle || it.summary || '', wrap);
    if (it.url) { const a = el('a', 'rr-btn rr-primary', '打开外部链接 ↗', el('div', 'rr-actions', null, wrap)); a.href = it.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  }

  // ── 全局搜索 (search) ──
  function renderSearchResults(container, ctx, { compact = false } = {}) {
    const { archives } = ctx;
    const res = archives.search(state.query, { catalog: ctx.catalog });
    const filtered = {
      archives: res.archives.filter(a => !HIDDEN_ARCHIVE_IDS.has(a.id)),
      catalog: res.catalog.filter(it => !HIDDEN_CATALOG_IDS.has(it.id)),
      sources: res.sources.filter(s => !HIDDEN_SOURCE_IDS.has(s.id)),
      claims: res.claims.filter(c => !isLegacyClaim(c))
    };
    const total = filtered.archives.length + filtered.catalog.length + filtered.sources.length + filtered.claims.length;
    const q = (state.query || '').trim();
    if (!q) { if (!compact) el('p', 'rr-muted', '输入关键词开始搜索；例如 7/8、Alpöge、Family 384、零点、素数。', container); return; }
    if (!total) { el('p', 'rr-muted', `没有找到与“${q}”相关的档案或书目。试试更短的关键词。`, container); return; }
    const group = (title, items, renderItem) => {
      if (!items.length) return;
      const sec = el('section', 'rr-search-group', null, container);
      el('h3', 'rr-h3', `${title}（${items.length}）`, sec);
      for (const it of items.slice(0, compact ? 4 : 12)) renderItem(sec, it);
    };
    group('核心档案（书架上层）', filtered.archives, (sec, a) => {
      const b = el('button', 'rr-result-item', null, sec); b.type = 'button';
      b.addEventListener('click', () => openBookOrFallback(ctx, a.id, 'archive', { archiveId: a.id }));
      el('strong', '', a.title, b); el('small', '', a.oneLine, b);
    });
    group('文献与书目（东墙书架）', filtered.catalog, (sec, it) => {
      const b = el('button', 'rr-result-item', null, sec); b.type = 'button';
      b.addEventListener('click', () => openBookOrFallback(ctx, it.id, 'catalog', { catalogId: it.id }));
      el('strong', '', it.title, b); el('small', '', it.subtitle || it.summary || it.attribution || '', b);
    });
    group('来源', filtered.sources, (sec, s) => {
      const b = el('button', 'rr-result-item', null, sec); b.type = 'button';
      b.addEventListener('click', () => {
        const a = archives.archives.find(x => !HIDDEN_ARCHIVE_IDS.has(x.id) && (x.sourceIds || []).includes(s.id));
        if (a) openBookOrFallback(ctx, a.id, 'archive', { archiveId: a.id });
        else if (ctx.onOpenShelf) ctx.onOpenShelf();
      });
      el('strong', '', s.title, b); el('small', '', `${s.author} · ${fmtDate(s.date)}`, b);
    });
    group('主张与边界', filtered.claims, (sec, c) => {
      const b = el('button', 'rr-result-item', null, sec); b.type = 'button';
      b.addEventListener('click', () => openBookOrFallback(ctx, 'book:claims-registry', 'home'));
      el('strong', '', c.statement.slice(0, 110) + (c.statement.length > 110 ? '…' : ''), b);
      el('small', '', c.scope, b);
    });
  }
  function renderSearchView(root, ctx) {
    const wrap = el('div', 'rr-body', null, root);
    el('h1', 'rr-h1', '搜索结果', wrap);
    const holder = el('div', 'rr-search-results', null, wrap);
    const paint = () => { holder.replaceChildren(); renderSearchResults(holder, ctx, { compact: false }); };
    paint(); searchOnlyUpdater = paint;
  }

  // ── render dispatcher ──
  function render() {
    if (!active) return;
    const { container, ctx } = active;
    const prevTop = container.scrollTop || 0;
    container.replaceChildren();
    if (!ctx.archives) { el('p', 'rr-error', '研究档案数据未加载。', container); return; }
    renderHeader(container, ctx);
    const main = el('main', 'rr-main', null, container);
    if (state.view === 'home') renderHome(main, ctx);
    else if (state.view === 'bench') renderBench(main, ctx);
    else if (state.view === 'search') renderSearchView(main, ctx);
    else if (state.view === 'archive') renderArchiveFallback(main, ctx);
    else if (state.view === 'catalog') renderCatalogFallback(main, ctx);
    else renderHome(main, ctx);
    container.dataset.view = state.view;
    if (state.view !== 'search' && state.view !== 'home') searchOnlyUpdater = null;
    try { container.scrollTop = prevTop; } catch {}
  }

  function mount(container, ctx) {
    if (active && active.container === container) { active.ctx = { ...active.ctx, ...ctx }; render(); return apiFor(container); }
    if (active && active.container !== container) saveScroll();
    active = { container, ctx: { ...ctx } };
    render();
    const y = state.scroll[scrollKey()] || 0;
    requestAnimationFrame(() => { try { container.scrollTop = y; } catch {} });
    return apiFor(container);
  }
  function apiFor(container) {
    return {
      render,
      openArchive: id => { if (!active || active.container !== container) return; openBookOrFallback(active.ctx, id, 'archive', { archiveId: id }); },
      openView: (v, o = {}) => navigate(v, o),
      openTool: id => navigate('bench', { tool: id }),
      openSourceRef: (ref, archiveId) => { if (archiveId) openBookOrFallback(active.ctx, archiveId, 'archive', { archiveId }); },
      getState: () => ({ view: state.view, archiveId: state.archiveId, query: state.query, bench: state.bench.tool, overview: { ...state.overview } })
    };
  }

  const api = Object.freeze({ mount, navigate, state, VIEWS, VIEW_META });
  if (typeof window !== 'undefined') window.ResearchRoom = api;
  if (typeof globalThis !== 'undefined') globalThis.ResearchRoom = api;
})();
