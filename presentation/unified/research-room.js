/* 05 教室 · 黎曼猜想.science 桌角 iPad（纯研究看板：总览 / 动态）。
 * 深度检索、计算与脚本执行交给旁边的 Agent（经由本地 MCP 双向联动）；
 * 教室负责 3D 黑板、后墙放映厅与东墙实体书架，iPad 专心呈现总览脉络与 Agent 实时推上来的研究动态。 */
(() => {
  'use strict';
  const { t: uiText, mathText } = window.ClassroomI18n;

  const VIEWS = ['home', 'feed'];
  const VIEW_META = window.ClassroomI18n.table(() => ({
    home: { label: uiText('dashboard.overview'), q: uiText('dashboard.overviewHint') },
    feed: { label: uiText('dashboard.feed'), q: uiText('dashboard.feedHint') }
  }));
  const CORE_ARCHIVE_ORDER = ['archive:oai-family-003', 'archive:alpoge-rh', 'archive:oai-family-384'];
  const CORE_KICKERS = window.ClassroomI18n.table(() => ({
    'archive:oai-family-003': uiText('dashboard.family3'),
    'archive:alpoge-rh': uiText('dashboard.alpoge'),
    'archive:oai-family-384': uiText('dashboard.family384')
  }));
  const CORE_SCOPES = window.ClassroomI18n.table(() => ({
    'archive:oai-family-003': uiText('dashboard.partial'),
    'archive:alpoge-rh': uiText('dashboard.external'),
    'archive:oai-family-384': uiText('dashboard.pending')
  }));
  const CARD_KIND_LABELS = window.ClassroomI18n.table(() => ({
    experiment: uiText('dashboard.local'),
    check: uiText('dashboard.verification'),
    note: uiText('dashboard.note'),
    paper: uiText('dashboard.paper'),
    comparison: uiText('dashboard.comparison')
  }));

  const state = {
    view: 'home', archiveId: null, catalogId: null,
    overview: { mapMode: 'compare', node: null },
    compare: { a: 'archive:oai-family-003', b: 'archive:alpoge-rh' },
    nav: [],
    scroll: {}
  };
  let active = null;
  let mapColumn = 1; // Start at the results on screens that only fit one column.
  let headerObserver, mapObserver;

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
    ctx.notify && ctx.notify(okMsg || uiText('dashboard.copied'));
  }
  function orderedCoreArchives(archives) {
    const out = [];
    for (const id of CORE_ARCHIVE_ORDER) {
      const a = archives.archive(id);
      if (a) out.push(a);
    }
    return out.length ? out : archives.archives.slice(0, 3);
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
        try { target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' }); } catch { target.scrollIntoView(); }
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
    el('span', 'rr-ios-app', uiText('dashboard.brand'), statusLeft);
    el('span', 'rr-snapshot', uiText('dashboard.asOf', archives.snapshot.asOf), statusLeft);
    const statusRight = el('span', 'rr-ios-status-r', null, status);
    el('span', 'rr-ios-dot' + (connected ? ' is-connected' : ''), null, statusRight);
    el('span', '', connected ? uiText('dashboard.connected') : uiText('dashboard.standalone'), statusRight);

    // The sticky header can wrap differently after a language or size change.
    const inset = () => { root.style.scrollPaddingTop = `${head.offsetHeight + 8}px`; };
    headerObserver = new ResizeObserver(inset);
    headerObserver.observe(head);
    const row1 = el('div', 'rr-head-row', null, head);
    const left = el('div', 'rr-head-left', null, row1);
    if (state.view === 'archive' || state.view === 'catalog') btn(uiText('dashboard.back'), left, goBack, 'rr-back');
    const brand = el('button', 'rr-brand', null, left); brand.type = 'button'; brand.addEventListener('click', () => navigate('home'));
    el('b', '', uiText('common.title'), brand);

    const nav = el('nav', 'rr-tabs', null, row1); nav.setAttribute('aria-label', uiText('dashboard.navigation'));
    for (const id of VIEWS) {
      const label = id === 'feed' && cards.length ? `${VIEW_META[id].label} (${cards.length})` : VIEW_META[id].label;
      const b = btn(label, nav, () => navigate(id), 'rr-tab'); b.dataset.view = id;
      const isCur = state.view === id;
      b.setAttribute('aria-current', isCur ? 'page' : 'false');
      if (isCur) b.classList.add('is-current');
    }

    const tools = el('div', 'rr-head-tools', null, row1);
    ctx.attachAgentGuide?.(head);
    if (ctx.soundOn !== undefined && ctx.toggleSound) {
      const on = Boolean(ctx.soundOn());
      const snd = btn('♪', tools, () => { ctx.toggleSound(); render(); }, 'rr-btn rr-small rr-snd');
      snd.setAttribute('aria-pressed', String(on));
      snd.title = on ? uiText('dashboard.mute') : uiText('dashboard.unmute');
      snd.setAttribute('aria-label', on ? uiText('dashboard.on') : uiText('dashboard.off'));
    }
    if (ctx.onCloseRoom) {
      const putDown = btn(uiText('dashboard.putDown'), tools, () => ctx.onCloseRoom(), 'rr-btn rr-small rr-primary rr-putdown');
      putDown.title = uiText('dashboard.return');
      putDown.setAttribute('aria-label', uiText('dashboard.close'));
    }
    if (ctx.isSplit && ctx.setPanelMode) {
      const exp = btn(ctx.isExpanded && ctx.isExpanded() ? uiText('dashboard.collapse') : uiText('dashboard.expand'), tools, () => { const next = ctx.isExpanded && ctx.isExpanded() ? 'operate' : 'read'; ctx.setPanelMode(next); }, 'rr-btn rr-expand');
      exp.title = uiText('dashboard.expandHint');
    }
  }

  // ── 1. 总览 (home) ──
  function renderHome(root, ctx) {
    const { archives } = ctx;
    const cards = getCards(ctx);
    const wrap = el('div', 'rr-body rr-home', null, root);

    const hero = el('section', 'rr-hero', null, wrap);
    el('h1', 'rr-h1', uiText('dashboard.heading'), hero);
    el('p', 'rr-lead', uiText('dashboard.welcome'), hero);
    if (ctx.onOpenBuilding) {
      const guide = btn('', hero, ctx.onOpenBuilding, 'rr-floor-guide');
      el('b', '', uiText('building.mapTablet') + ' ↗', guide);
      el('span', '', uiText('building.mapTabletIntro'), guide);
    }

    if (cards.length) {
      const strip = el('section', 'rr-agent-strip', null, wrap);
      const sHead = el('div', 'rr-agent-strip-head', null, strip);
      el('h2', 'rr-h2', uiText('dashboard.recent'), sHead);
      linkBtn(uiText('dashboard.all', cards.length), sHead, () => navigate('feed'));
      const grid = el('div', 'rr-agent-strip-grid', null, strip);
      for (const card of cards.slice(0, 2)) renderFeedCard(grid, ctx, card, { compact: true });
    }

    // Core 3 advances (1:1 with North Wall boards 03 / 04 / 05)
    el('h2', 'rr-h2', uiText('dashboard.highlights'), wrap);
    const grid = el('div', 'rr-cards', null, wrap);
    for (const a of orderedCoreArchives(archives)) {
      const card = el('article', 'rr-update is-featured', null, grid);
      const top = el('div', 'rr-update-top', null, card);
      el('span', 'rr-kicker', CORE_KICKERS[a.id] || fmtDate(a.date), top);
      const primaryEv = pickPrimaryEvidence(a.evidenceStatus);
      if (primaryEv) badge(archives.EVIDENCE_LABELS[primaryEv] || primaryEv, top, 'ev-' + primaryEv);
      el('h3', 'rr-update-line', mathText(a.title), card);
      el('p', 'rr-update-why', mathText(a.oneLine), card);
      el('p', 'rr-core-scope', mathText(CORE_SCOPES[a.id] || a.scope), card);
      const foot = el('div', 'rr-card-foot', null, card);
      const acts = el('div', 'rr-actions', null, foot);
      btn(uiText('dashboard.book'), acts, () => openBookOrFallback(ctx, a.id, 'archive', { archiveId: a.id }), 'rr-btn rr-accent');
      if (a.storyboardId && archives.storyboard(a.storyboardId)) {
        btn(uiText('dashboard.watch'), acts, () => openCinemaOrFallback(ctx, a.id), 'rr-btn rr-small');
      }
    }

    // Overview map: Compare / Timeline / Graph
    const mapBox = el('section', 'rr-section rr-map', null, wrap);
    mapBox.id = 'rrOverviewMap';
    const mapHead = el('div', 'rr-overview-head', null, mapBox);
    const mapTitleWrap = el('div', '', null, mapHead);
    el('h2', 'rr-h2', uiText('dashboard.compareTitle'), mapTitleWrap);
    el('p', 'rr-muted', mathText(uiText('dashboard.compareHint')), mapTitleWrap);
    const mapTabs = el('div', 'rr-seg', null, mapHead);
    mapTabs.setAttribute('role', 'tablist');
    mapTabs.setAttribute('aria-label', uiText('dashboard.views'));
    for (const [id, label] of [['compare', uiText('dashboard.compare')], ['timeline', uiText('dashboard.timeline')], ['graph', uiText('dashboard.graph')]]) {
      const b = btn(label, mapTabs, () => {
        state.overview.mapMode = id;
        render();
        active?.container.querySelector('.rr-map [aria-selected="true"]')?.focus({ preventScroll: true });
        ctx.onStateChange?.();
      }, 'rr-segbtn');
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
    badge(CARD_KIND_LABELS[card.kind] || card.kind || uiText('dashboard.updates'), left, 'is-kind');
    if (card.evidenceStatus) badge(card.evidenceStatus, left, 'is-ev');
    const timeStr = fmtTime(card.createdAt);
    if (timeStr) el('span', 'rr-feed-time', timeStr, top);
    el('h3', 'rr-feed-title', card.title || uiText('dashboard.untitled'), art);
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
      if (Array.isArray(card.route) && card.route.length && ctx.onOpenCardRoute) {
        btn(uiText('building.routeFollow', card.route.length), art, () => {
          if (!ctx.onOpenCardRoute(card)) ctx.notify?.(uiText('building.routeUnavailable'));
        }, 'rr-btn rr-small');
      }
      const foot = el('div', 'rr-feed-foot', null, art);
      el('span', 'rr-feed-src', card.source ? uiText('dashboard.source', card.source) : uiText('dashboard.limits'), foot);
      if (isConnected(ctx) && ctx.onRemoveBoardCard && card.id) {
        btn(uiText('dashboard.remove'), foot, () => ctx.onRemoveBoardCard(card.id), 'rr-btn rr-small');
      }
    }
  }

  function renderFeed(root, ctx) {
    const connected = isConnected(ctx);
    const cards = getCards(ctx);
    const wrap = el('div', 'rr-body rr-feed', null, root);
    const head = el('div', 'rr-feed-head', null, wrap);
    const titleBox = el('div', '', null, head);
    el('h1', 'rr-h1', uiText('dashboard.agent'), titleBox);
    el('p', 'rr-lead', uiText('dashboard.feedIntro'), titleBox);
    const conn = el('span', 'rr-conn-pill' + (connected ? ' is-connected' : ''), null, head);
    el('span', 'rr-ios-dot' + (connected ? ' is-connected' : ''), null, conn);
    el('span', '', connected ? uiText('dashboard.syncing') : uiText('dashboard.offline'), conn);

    if (!cards.length) {
      const empty = el('section', 'rr-feed-empty', null, wrap);
      el('h2', 'rr-h2', uiText('dashboard.empty'), empty);
      el('p', 'rr-muted', connected
        ? uiText('dashboard.ask')
        : uiText('dashboard.help'), empty);
      return;
    }

    const list = el('div', 'rr-feed-list', null, wrap);
    for (const card of cards) renderFeedCard(list, ctx, card, { compact: false });
  }

  function renderMapGraph(parent, ctx) {
    const { archives } = ctx, map = archives.map;
    const layers = { statement: 0, result: 1, proof: 1, paper: 1, project: 1, verification: 2, direction: 3 };
    const byLayer = new Map();
    for (const n of map.nodes) { const l = layers[n.kind] ?? 1; if (!byLayer.has(l)) byLayer.set(l, []); byLayer.get(l).push(n); }
    const W = 960, H = 560, colX = [116, 358, 602, 844];
    const pos = new Map();
    for (const [l, list] of byLayer) { const n = list.length; list.forEach((node, i) => { pos.set(node.id, { x: colX[l], y: 16 + (i + 0.5) * ((H - 32) / n) }); }); }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('class', 'rr-map-svg');
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', uiText('dashboard.map'));
    const controls = el('div', 'rr-map-controls', null, parent);
    el('p', 'rr-muted', uiText('dashboard.mapHint'), controls);
    const jumps = el('div', 'rr-map-jump', null, controls);
    const viewport = el('div', 'rr-map-viewport', null, parent);
    viewport.append(svg);
    const NS = 'http://www.w3.org/2000/svg';
    const mk = (tag, attrs, par) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v)); if (par) par.append(e); return e; };
    const defs = mk('defs', {}, svg);
    const marker = mk('marker', { id: 'rr-arrow', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
    mk('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: '#5a6c64' }, marker);
    for (const e of map.edges) {
      const a = pos.get(e.from), b = pos.get(e.to); if (!a || !b) continue;
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const sx = a.x + dx / len * 44, sy = a.y + dy / len * 18, ex = b.x - dx / len * 44, ey = b.y - dy / len * 18;
      const mx = (sx + ex) / 2, my = (sy + ey) / 2 - (dx === 0 ? 0 : 10);
      mk('path', { d: `M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}`, fill: 'none', stroke: e.kind === 'verifies' ? '#1f5d8a' : (e.kind === 'compares' ? '#94691f' : 'rgba(27,51,44,.42)'), 'stroke-width': e.kind === 'verifies' || e.kind === 'advances' ? 2 : 1.3, 'stroke-dasharray': e.kind === 'compares' || e.kind === 'related' ? '5 4' : '', 'marker-end': 'url(#rr-arrow)' }, svg);
    }
    for (const n of map.nodes) {
      const p = pos.get(n.id), selected = state.overview.node === n.id;
      const g = mk('g', { class: 'rr-map-node' + (selected ? ' is-selected' : ''), tabindex: 0, role: 'button', 'aria-label': uiText('common.entry', n.label, n.summary) }, svg);
      g.setAttribute('aria-pressed', String(selected));
      const w = 206, h = 50;
      mk('rect', { x: p.x - w / 2, y: p.y - h / 2, width: w, height: h, rx: 9, fill: selected ? '#fff7e2' : '#fffdf6', stroke: n.kind === 'direction' ? '#94691f' : (n.kind === 'verification' ? '#1f5d8a' : '#1b332c'), 'stroke-width': selected ? 2.5 : 1.4 }, g);
      const t1 = mk('text', { x: p.x, y: p.y - 3, 'text-anchor': 'middle', 'font-size': 12.5, 'font-weight': 600, fill: '#1b332c' }, g);
      t1.textContent = n.label;
      // Measure rendered glyphs. Character counts penalize English titles and
      // can still let a short, wide label overflow its node.
      const length = t1.getComputedTextLength();
      if (length > w - 14) {
        t1.setAttribute('textLength', String(w - 14));
        t1.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      }
      const t2 = mk('text', { x: p.x, y: p.y + 15, 'text-anchor': 'middle', 'font-size': 11.5, fill: '#5a6c64' }, g);
      t2.textContent = (archives.NODE_KIND_LABELS[n.kind] || n.kind) + (n.date ? ' · ' + String(n.date).slice(0, 7) : '');
      const activate = () => {
        state.overview.node = n.id;
        mapColumn = colX.indexOf(p.x);
        render();
        const container = active?.container;
        container?.querySelector('.rr-map-node.is-selected')?.focus({ preventScroll: true });
        container?.querySelector('.rr-map-info')?.scrollIntoView({ block: 'nearest' });
      };
      g.addEventListener('click', activate);
      g.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); activate(); } });
    }
    const offset = i => Math.max(0, Math.min(viewport.scrollWidth - viewport.clientWidth,
      colX[i] * svg.clientWidth / W - viewport.clientWidth / 2));
    const headings = [uiText('dashboard.mapRH'), uiText('dashboard.mapResults'), uiText('dashboard.mapChecks'), uiText('dashboard.mapTopics')];
    const buttons = headings.map((heading, i) =>
      btn(heading, jumps, () => {
        mapColumn = i;
        viewport.scrollLeft = offset(i);
        markColumn();
      }, 'rr-chip'));
    const markColumn = () => {
      if (controls.hidden) return;
      const distance = i => Math.abs(viewport.scrollLeft - offset(i));
      mapColumn = colX.reduce((best, _, i) => distance(i) < distance(best) ? i : best, mapColumn);
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === mapColumn)));
    };
    viewport.addEventListener('scroll', markColumn, { passive: true });
    const alignMap = () => {
      controls.hidden = viewport.scrollWidth <= viewport.clientWidth + 1;
      viewport.scrollLeft = offset(mapColumn);
      markColumn();
    };
    alignMap();
    mapObserver = new ResizeObserver(alignMap);
    mapObserver.observe(viewport);
    const node = state.overview.node ? archives.node(state.overview.node) : null;
    if (node) {
      const info = el('div', 'rr-map-info', null, parent);
      el('h3', 'rr-h3', uiText('common.detail', node.label, (archives.NODE_KIND_LABELS[node.kind] || node.kind) + (node.date ? ' · ' + node.date : '')), info);
      el('p', '', mathText(node.summary), info);
      if (node.archiveId && archives.archive(node.archiveId)) {
        const acts = el('div', 'rr-actions', null, info);
        btn(uiText('dashboard.openRelated'), acts, () => openBookOrFallback(ctx, node.archiveId, 'archive', { archiveId: node.archiveId }), 'rr-btn rr-primary rr-small');
      }
    } else {
      el('p', 'rr-muted', uiText('dashboard.select'), parent);
    }
  }

  function renderMapTimeline(parent, ctx) {
    const { archives } = ctx;
    const list = el('ol', 'rr-timeline', null, parent);
    const events = archives.map.timeline.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    for (const t of events) {
      const li = el('li', 'rr-timeline-item', null, list);
      el('span', 'rr-timeline-date', t.date, li);
      const body = el('div', '', null, li);
      el('strong', '', t.label, body);
      const n = archives.node(t.nodeId);
      if (n) {
        el('p', 'rr-muted', mathText(uiText('common.entry', n.label, n.summary)), body);
        if (n.archiveId && archives.archive(n.archiveId)) linkBtn(uiText('dashboard.openBook'), body, () => openBookOrFallback(ctx, n.archiveId, 'archive', { archiveId: n.archiveId }));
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
      for (const a of archives.archives) {
        const book = window.ClassroomI18n.books.find(book => book.id === a.id);
        const o = el('option', '', book?.shortTitle || a.title, s);
        o.title = a.title;
        o.value = a.id;
        if (a.id === value) o.selected = true;
      }
      s.addEventListener('change', () => { onChange(s.value); render(); });
      return s;
    };
    mkSel(uiText('dashboard.first'), state.compare.a, v => { state.compare.a = v; });
    mkSel(uiText('dashboard.second'), state.compare.b, v => { state.compare.b = v; });
    const cmp = archives.compare(state.compare.a, state.compare.b);
    if (!cmp) { el('p', 'rr-muted', uiText('dashboard.selectTwo'), parent); return; }
    const table = el('div', 'rr-compare', null, parent);
    const head = el('div', 'rr-compare-row is-head', null, table);
    el('div', '', '', head); el('strong', '', cmp.a.title, head); el('strong', '', cmp.b.title, head);
    for (const r of cmp.rows) {
      const rr = el('div', 'rr-compare-row', null, table);
      el('b', '', r.label, rr); el('div', '', mathText(r.a), rr); el('div', '', mathText(r.b), rr);
    }
    const acts = el('div', 'rr-actions', null, parent);
    btn(uiText('dashboard.bookA'), acts, () => openBookOrFallback(ctx, cmp.a.id, 'archive', { archiveId: cmp.a.id }), 'rr-btn rr-small');
    btn(uiText('dashboard.bookB'), acts, () => openBookOrFallback(ctx, cmp.b.id, 'archive', { archiveId: cmp.b.id }), 'rr-btn rr-small');
  }

  // ── 轻量降级详情（仅在无外层 3D 书架宿主时使用） ──
  function renderArchiveFallback(root, ctx) {
    const a = ctx.archives.archive(state.archiveId);
    const wrap = el('div', 'rr-body', null, root);
    if (!a) { el('p', 'rr-muted', uiText('dashboard.missing'), wrap); return; }
    el('h1', 'rr-h1', a.title, wrap);
    el('p', 'rr-lead', a.oneLine, wrap);
    el('p', 'rr-statement', mathText(a.statement), wrap);
    el('p', 'rr-scope', uiText('dashboard.scope') + mathText(a.scope), wrap);
    const acts = el('div', 'rr-actions', null, wrap);
    btn(uiText('dashboard.citation'), acts, () => copyText(ctx, ctx.archives.citation(a.id), uiText('dashboard.citationDone')), 'rr-btn rr-small');
  }
  function renderCatalogFallback(root, ctx) {
    const all = [...(ctx.catalog?.references || []), ...(ctx.catalog?.deliverables || [])];
    const it = all.find(x => x.id === state.catalogId);
    const wrap = el('div', 'rr-body', null, root);
    if (!it) { el('p', 'rr-muted', uiText('dashboard.unavailable'), wrap); return; }
    el('h1', 'rr-h1', it.title, wrap);
    el('p', 'rr-lead', it.subtitle || it.summary || '', wrap);
    if (it.url) { const a = el('a', 'rr-btn rr-primary', uiText('dashboard.externalLink'), el('div', 'rr-actions', null, wrap)); a.href = it.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  }

  // Translations reflow every card above the one being read. Restore the same
  // block relative to the sticky header, even if the new block needs more space.
  function rememberReadingPosition(root) {
    if (!root.scrollTop || !root.clientHeight) return;
    const selector = '.rr-update, .rr-feed-card, .rr-overview-head, .rr-compare-row, .rr-timeline-item, .rr-map-viewport, .rr-map-info';
    const blocks = [...root.querySelectorAll(selector)];
    const bottom = root.getBoundingClientRect().bottom;
    const headerEdge = () => root.querySelector('.rr-head').getBoundingClientRect().bottom;
    const top = headerEdge();
    const visible = node => {
      const r = node.getBoundingClientRect();
      return r.bottom > top + 8 && r.top < bottom - 8;
    };
    const info = root.querySelector('.rr-map-info');
    const block = info && visible(info) ? info : blocks.find(visible);
    if (!block) return;
    const index = blocks.indexOf(block);
    const offset = block.getBoundingClientRect().top - top;
    return () => {
      const next = root.querySelectorAll(selector)[index];
      if (!next) return;
      const rect = next.getBoundingClientRect(), edge = headerEdge();
      const room = Math.max(0, bottom - edge - rect.height);
      root.scrollTop += rect.top - edge - Math.min(offset, room);
    };
  }

  // ── render dispatcher ──
  function render() {
    if (!active) return;
    const { container, ctx } = active;
    const prevTop = container.scrollTop || 0;
    const lang = window.ClassroomI18n.locale;
    const restore = container.lang && container.lang !== lang && container.dataset.view === state.view
      ? rememberReadingPosition(container) : null;
    container.lang = lang;
    headerObserver?.disconnect();
    mapObserver?.disconnect();
    container.replaceChildren();
    if (!ctx.archives) { el('p', 'rr-error', uiText('dashboard.loadError'), container); return; }
    renderHeader(container, ctx);
    const main = el('main', 'rr-main', null, container);
    if (state.view === 'home') renderHome(main, ctx);
    else if (state.view === 'feed') renderFeed(main, ctx);
    else if (state.view === 'archive') renderArchiveFallback(main, ctx);
    else if (state.view === 'catalog') renderCatalogFallback(main, ctx);
    else renderHome(main, ctx);
    container.dataset.view = state.view;
    if (restore) restore();
    else container.scrollTop = prevTop;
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
