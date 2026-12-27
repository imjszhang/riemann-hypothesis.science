/* 05 教室 · 黎曼猜想.science 桌角 iPad（纯研究看板：总览 / 动态）。
 * 深度检索、计算与脚本执行交给旁边的 Agent（经由本地 MCP 双向联动）；
 * 教室负责 3D 黑板、后墙放映厅与东墙实体书架，iPad 专心呈现总览脉络与 Agent 实时推上来的研究动态。 */
(() => {
  'use strict';

  const VIEWS = ['home', 'feed'];
  const VIEW_META = {
    home: { label: '总览', q: '核心进展、脉络对比与空间导航' },
    feed: { label: '动态', q: 'Agent 实时研究结果、实验结论与核对卡片' }
  };
  const HIDDEN_ARCHIVE_IDS = new Set(['archive:project-zero-precision']);
  const HIDDEN_NODE_IDS = new Set(['node:project-n40']);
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
  const CARD_KIND_LABELS = {
    experiment: '本机实验',
    check: '核对进展',
    note: '研究笔记',
    paper: '文献速读',
    comparison: '路线对比'
  };
  const EXAMPLE_PROMPTS = [
    '翻开东墙《Alpöge 证明》第 3 页，帮我讲解核对记录和边界',
    '把后墙放映厅切到 Family 384 第 3 镜，告诉我这镜的证据来源',
    '用本机脚本算第 1000–1200 个零点间距，看看与 GUE 的吻合度，并把结果挂上看板'
  ];

  const state = {
    view: 'home', archiveId: null, catalogId: null,
    overview: { mapMode: 'compare', node: null },
    compare: { a: 'archive:oai-family-003', b: 'archive:alpoge-rh' },
    nav: [],
    scroll: {}
  };
  let active = null;

  const el = (tag, cls, text, parent) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== null && text !== undefined) n.textContent = String(text); if (parent) parent.append(n); return n; };
  const btn = (text, parent, fn, cls) => { const b = el('button', cls || 'rr-btn', text, parent); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const linkBtn = (text, parent, fn, cls) => btn(text, parent, fn, cls || 'rr-link');
  const badge = (text, parent, cls) => el('span', 'rr-badge' + (cls ? ' ' + cls : ''), text, parent);
  const fmtDate = d => d ? String(d).slice(0, 10) : '—';
  function fmtTime(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16);
      const hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0');
      return `${d.getMonth() + 1}-${d.getDate()} ${hh}:${mm}`;
    } catch { return ''; }
  }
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
    return out.length ? out : archives.archives.filter(x => !HIDDEN_ARCHIVE_IDS.has(x.id)).slice(0, 3);
  }
  function getCards(ctx) {
    const raw = ctx.getBoardCards ? ctx.getBoardCards() : [];
    return Array.isArray(raw) ? raw : [];
  }
  function isConnected(ctx) {
    return Boolean(ctx.bridgeConnected && ctx.bridgeConnected());
  }
  function openBookOrFallback(ctx, bookId, fallbackView, opts) {
    if (ctx.onOpenBook && bookId) { ctx.onOpenBook(bookId); return; }
    navigate(fallbackView, opts);
  }
  function openCinemaOrFallback(ctx, archiveId) {
    if (ctx.onOpenCinema) { ctx.onOpenCinema(archiveId); return; }
    openBookOrFallback(ctx, archiveId, 'archive', { archiveId });
  }
  function scrollKey() { return [state.view, state.archiveId || '', state.catalogId || '', state.overview.mapMode].join('|'); }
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
    // 兼容旧路由别名：shelf / screen 委派给 3D 书架 / 后墙放映厅；bench → feed；wall / desk → home。
    if (view === 'shelf') {
      if (active?.ctx?.onOpenShelf) { active.ctx.onOpenShelf(); return; }
      view = 'home';
    } else if (view === 'screen') {
      if (active?.ctx?.onOpenCinema) { active.ctx.onOpenCinema(opts.archiveId); return; }
      view = 'home';
    } else if (view === 'bench') {
      view = 'feed';
    } else if (view === 'wall') {
      opts = { ...opts, section: opts.section || 'graph', scrollMap: true };
      view = 'home';
    } else if (view === 'desk') {
      view = 'home';
    }
    if (opts.push !== false && active) {
      state.nav.push({ view: state.view, archiveId: state.archiveId, catalogId: state.catalogId });
      if (state.nav.length > 40) state.nav.shift();
    }
    state.view = VIEWS.includes(view) || view === 'archive' || view === 'catalog' ? view : 'home';
    if (opts.section && ['compare', 'timeline', 'graph'].includes(opts.section)) state.overview.mapMode = opts.section;
    if ('archiveId' in opts) state.archiveId = opts.archiveId;
    if ('catalogId' in opts) state.catalogId = opts.catalogId;
    render();
    active?.ctx?.onStateChange?.();
    if (active) {
      if (opts.scrollMap && state.view === 'home') scrollToOverviewMap();
      else active.container.scrollTop = 0;
    }
  }
  function goBack() {
    const prev = state.nav.pop();
    if (!prev) { navigate('home', { push: false }); return; }
    saveScroll();
    state.view = prev.view; state.archiveId = prev.archiveId; state.catalogId = prev.catalogId;
    render();
    active?.ctx?.onStateChange?.();
    requestAnimationFrame(() => { if (active) active.container.scrollTop = state.scroll[scrollKey()] || 0; });
  }

  // ── header (iPadOS 18 frosted chrome + 2-tab pure dashboard segmented bar) ──
  function renderHeader(root, ctx) {
    const archives = ctx.archives;
    const connected = isConnected(ctx);
    const cards = getCards(ctx);
    const head = el('header', 'rr-head', null, root);
    const status = el('div', 'rr-ios-status', null, head);
    const statusLeft = el('span', 'rr-ios-status-l', null, status);
    el('span', 'rr-ios-app', '黎曼猜想.science', statusLeft);
    el('span', 'rr-snapshot', `资料截至 ${archives.snapshot.asOf}`, statusLeft);
    const statusRight = el('span', 'rr-ios-status-r', null, status);
    el('span', 'rr-ios-dot' + (connected ? ' is-connected' : ''), null, statusRight);
    el('span', '', connected ? 'Agent 已连接' : '独立看板', statusRight);

    const row1 = el('div', 'rr-head-row', null, head);
    const left = el('div', 'rr-head-left', null, row1);
    if (state.view === 'archive' || state.view === 'catalog') btn('‹ 返回', left, goBack, 'rr-back');
    const brand = el('button', 'rr-brand', null, left); brand.type = 'button'; brand.addEventListener('click', () => navigate('home'));
    el('b', '', '黎曼猜想', brand);

    const nav = el('nav', 'rr-tabs', null, row1); nav.setAttribute('aria-label', '看板导航');
    for (const id of VIEWS) {
      const label = id === 'feed' && cards.length ? `${VIEW_META[id].label} (${cards.length})` : VIEW_META[id].label;
      const b = btn(label, nav, () => navigate(id), 'rr-tab'); b.dataset.view = id;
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
      exp.title = '分屏时把操作台展开为大面积看板';
    }
  }

  // ── 1. 总览 (home) ──
  function renderHome(root, ctx) {
    const { archives } = ctx;
    const cards = getCards(ctx);
    const wrap = el('div', 'rr-body rr-home', null, root);

    const hero = el('section', 'rr-hero', null, wrap);
    el('h1', 'rr-h1', '从 1859 到 2026：黎曼猜想研究看板', hero);
    el('p', 'rr-lead', '看黑板、播短片、翻书请回到 3D 教室；深度检索、本机计算与最新进展追踪交给旁边的 Agent（经由 MCP 实时联动并同步到这里）。', hero);

    if (cards.length) {
      const strip = el('section', 'rr-agent-strip', null, wrap);
      const sHead = el('div', 'rr-agent-strip-head', null, strip);
      el('h2', 'rr-h2', 'Agent 最新研究动态', sHead);
      linkBtn(`查看全部动态 (${cards.length}) ›`, sHead, () => navigate('feed'));
      const grid = el('div', 'rr-agent-strip-grid', null, strip);
      for (const card of cards.slice(0, 2)) renderFeedCard(grid, ctx, card, { compact: true });
    }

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
      const b = btn(label, mapTabs, () => { state.overview.mapMode = id; render(); ctx.onStateChange?.(); }, 'rr-segbtn');
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-pressed', String(state.overview.mapMode === id));
      b.setAttribute('aria-selected', String(state.overview.mapMode === id));
    }
    if (state.overview.mapMode === 'compare') renderCompareBox(mapBox, ctx);
    else if (state.overview.mapMode === 'timeline') renderMapTimeline(mapBox, ctx);
    else renderMapGraph(mapBox, ctx);
  }

  // ── 2. 动态 (feed) ──
  function renderFeedCard(parent, ctx, card, { compact = false } = {}) {
    const art = el('article', 'rr-feed-card' + (compact ? ' is-compact' : ''), null, parent);
    const top = el('div', 'rr-feed-top', null, art);
    const left = el('div', 'rr-feed-badges', null, top);
    badge(CARD_KIND_LABELS[card.kind] || card.kind || '研究动态', left, 'is-kind');
    if (card.evidenceStatus) badge(card.evidenceStatus, left, 'is-ev');
    const timeStr = fmtTime(card.createdAt);
    if (timeStr) el('span', 'rr-feed-time', timeStr, top);
    el('h3', 'rr-feed-title', card.title || '未命名研究卡片', art);
    if (card.summary) el('p', 'rr-feed-summary', card.summary, art);
    if (Array.isArray(card.metrics) && card.metrics.length) {
      const mGrid = el('div', 'rr-feed-metrics', null, art);
      for (const m of card.metrics.slice(0, compact ? 3 : 8)) {
        const cell = el('div', 'rr-metric', null, mGrid);
        el('span', 'rr-metric-k', m.label || m.key || '', cell);
        el('strong', 'rr-metric-v', String(m.value ?? '—'), cell);
      }
    }
    if (!compact && card.details) {
      el('pre', 'rr-feed-details', String(card.details), art);
    }
    if (!compact) {
      const foot = el('div', 'rr-feed-foot', null, art);
      el('span', 'rr-feed-src', card.source ? `来源：${card.source}` : '由 Agent 经 MCP 推送 · 有限计算不构成证明', foot);
      if (isConnected(ctx) && ctx.onRemoveBoardCard && card.id) {
        btn('移出看板', foot, () => ctx.onRemoveBoardCard(card.id), 'rr-btn rr-small');
      }
    }
  }

  function renderFeed(root, ctx) {
    const connected = isConnected(ctx);
    const cards = getCards(ctx);
    const wrap = el('div', 'rr-body rr-feed', null, root);
    const head = el('div', 'rr-feed-head', null, wrap);
    const titleBox = el('div', '', null, head);
    el('h1', 'rr-h1', 'Agent 研究动态', titleBox);
    el('p', 'rr-lead', '这里实时接收 Agent 通过 MCP 推送的本机计算结果、最新论文核对摘要与对比卡片。', titleBox);
    const conn = el('span', 'rr-conn-pill' + (connected ? ' is-connected' : ''), null, head);
    el('span', 'rr-ios-dot' + (connected ? ' is-connected' : ''), null, conn);
    el('span', '', connected ? 'Agent 已连接 · 实时同步' : '离线独立模式 · 接入 MCP 后实时同步', conn);

    if (!cards.length) {
      const empty = el('section', 'rr-feed-empty', null, wrap);
      el('h2', 'rr-h2', '看板还没有钉入卡片', empty);
      el('p', 'rr-muted', connected
        ? '你现在可以直接在旁边的 Agent 对话里发指令，结果会自动出现在这里。'
        : '通过 npm run preview 打开教室，或在 Agent 里接入 mcp/server.mjs，即可直接操控 3D 教室并把研究结果推送到这里。', empty);
      const list = el('div', 'rr-feed-prompts', null, empty);
      for (const prompt of EXAMPLE_PROMPTS) {
        const row = el('div', 'rr-prompt-item', null, list);
        el('span', 'rr-prompt-q', `“${prompt}”`, row);
        btn('复制', row, () => copyText(ctx, prompt, '已复制示例指令'), 'rr-btn rr-small');
      }
      return;
    }

    const list = el('div', 'rr-feed-list', null, wrap);
    for (const card of cards) renderFeedCard(list, ctx, card, { compact: false });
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
    else if (state.view === 'feed') renderFeed(main, ctx);
    else if (state.view === 'archive') renderArchiveFallback(main, ctx);
    else if (state.view === 'catalog') renderCatalogFallback(main, ctx);
    else renderHome(main, ctx);
    container.dataset.view = state.view;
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
      getState: () => ({ view: state.view, archiveId: state.archiveId, overview: { ...state.overview } })
    };
  }

  const api = Object.freeze({ mount, navigate, state, VIEWS, VIEW_META });
  if (typeof window !== 'undefined') window.ResearchRoom = api;
  if (typeof globalThis !== 'undefined') globalThis.ResearchRoom = api;
})();
