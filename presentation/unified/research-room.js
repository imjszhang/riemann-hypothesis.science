/* 05 教室 · 活的研究室：进门页与五个位置（研究墙 / 书架 / 放映角 / 工具台 / 书桌）。
 * 所有内容从同一份档案数据（window.ResearchArchives）与目录数据生成；普通网页文字负责长文、表格、搜索和参数。 */
(() => {
  'use strict';

  const VIEWS = ['home', 'wall', 'shelf', 'screen', 'bench', 'desk'];
  const VIEW_META = {
    home: { label: '进门', q: '最近发生了什么？' },
    wall: { label: '研究墙', q: '前沿动态与研究地图' },
    shelf: { label: '书架', q: '论文、原文、证明、数据和代码' },
    screen: { label: '放映角', q: '分层解读与讲解短片' },
    bench: { label: '工具台', q: '计算、画图、比较和导出' },
    desk: { label: '书桌', q: '我的资料夹、笔记和 AI 简报' }
  };
  const DEPTHS = [
    ['oneLine', '一句话'], ['threeMinute', '三分钟'], ['closeReading', '逐段精读'], ['structure', '论证结构'], ['film', '讲解短片']
  ];
  const CODE_ENTRIES = [
    { id: 'code:zero-calculator', title: 'zero_calculator.py', summary: '按序号或高度范围计算临界线零点（独立脚本，只依赖 mpmath）。', path: 'research/starters/zero_calculator.py', cmd: 'python3 research/starters/zero_calculator.py --first 1 --last 100 --dps 15' },
    { id: 'code:zero-spacing', title: 'zero_spacing.py', summary: '计算标准化零点间距并与 Poisson / GUE 近似曲线比较（独立脚本）。', path: 'research/starters/zero_spacing.py', cmd: 'python3 research/starters/zero_spacing.py --first 1 --last 100 --bins 15' },
    { id: 'code:zeta-value', title: 'zeta_value.py', summary: '输入任意 σ+it 用 mpmath 计算 ζ 值（独立脚本）。', path: 'research/starters/zeta_value.py', cmd: 'python3 research/starters/zeta_value.py --sigma 0.5 --t 14.134725' },
    { id: 'code:prime-waves', title: 'explore_prime_waves.py', summary: '用显式公式叠加零点波重建素数阶梯；必须带 --zeros-csv。', path: 'research/starters/explore_prime_waves.py', cmd: 'python3 research/starters/explore_prime_waves.py --zeros-csv presentation/assets/zeros-100.csv --max-x 100 --ks 0,20,50 --out-dir explore-prime-waves-out' },
    { id: 'code:strip-map', title: 'explore_critical_strip_map.py', summary: '绘制临界带 |ζ(s)| 地形图。', path: 'research/starters/explore_critical_strip_map.py', cmd: 'python3 research/starters/explore_critical_strip_map.py --out-dir strip-map-out --zeros-csv presentation/assets/zeros-100.csv' },
    { id: 'code:zero-precision', title: 'run_zero_precision.py', summary: '本项目 N20/N40 的 30/60 位精度实验脚本。', path: 'research/experiment/run_zero_precision.py', cmd: 'python3 research/experiment/run_zero_precision.py --n 40 --out-dir n40-recheck --precisions 30,60 --evaluation-dps 80 --operator local' }
  ];
  const RECOMMENDED = [
    { id: 'archive:oai-family-384', first: '先读 Theorem 1.1、Corollary 1.2 与 lean/docs/384.md 的三条 Comparator 目标。' },
    { id: 'archive:alpoge-rh', first: '先读 Lean 联合声明的四项标准，再对照 MIT 主页面的 Check / Result 表。' },
    { id: 'archive:oai-family-003', first: '先读 lean/docs/003.md 的 Scope 与四条 Comparator 链接，注意 7/8 不含边界线。' }
  ];
  const CATALOG_OVERRIDE = {
    'lit:openai-quasi-rh-2026': 'proof', 'lit:alpoge-remark-2026': 'proof', 'ref:lean-joint-statement': 'proof',
    'lit:bombieri-clay-2000': 'paper', 'lit:conrey-ams-2003': 'paper', 'lit:riemann-1859-wilkins': 'paper',
    'deliverable:experiment:openai-7-8': 'data', 'ref:lmfdb-zeros': 'data', 'ref:dlmf-zeros': 'data', 'ref:mpmath-zeros': 'data'
  };
  const CATALOG_KIND_CATEGORY = { guide: 'intro', 'course-video': 'intro', book: 'intro', literature: 'paper', knowledge: 'paper', 'source-snapshot': 'paper', deliverable: 'data' };

  // module-level state survives re-mount (wide ↔ split) and station switches
  const state = {
    view: 'home', archiveId: null, catalogId: null, query: '', shelfQ: '', shelfCategory: 'all',
    screen: { archiveId: 'archive:oai-family-384', depth: 'oneLine', language: 'zh', difficulty: 'research', duration: null, focus: 'all', edited: null, draft: null, draftText: '', taskText: '', draftError: '' },
    bench: { tool: 'zero-calculator' },
    desk: { tab: 'items', briefText: '', briefDirty: false, noteText: '', noteTitle: '', confirmClear: false, importText: '' },
    wall: { mapMode: 'graph', node: null, followOnly: false, importText: '', updateMessage: '', updateDetail: null, checking: false },
    compare: { a: 'archive:oai-family-384', b: 'archive:alpoge-rh' },
    closeReadingHighlight: null,
    nav: [],
    scroll: {},
    searchResult: null
  };
  let active = null; // { container, ctx, archives, player, cleanup }
  let playerInstance = null;

  const el = (tag, cls, text, parent) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== null && text !== undefined) n.textContent = String(text); if (parent) parent.append(n); return n; };
  const btn = (text, parent, fn, cls) => { const b = el('button', cls || 'rr-btn', text, parent); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const linkBtn = (text, parent, fn, cls) => btn(text, parent, fn, cls || 'rr-link');
  const badge = (text, parent, cls) => el('span', 'rr-badge' + (cls ? ' ' + cls : ''), text, parent);
  const dateCN = d => d ? String(d).slice(0, 10) : '—';
  function fmtDateLong(d) { if (!d) return '—'; return String(d).slice(0, 10); }
  function daysSince(d) { const t = Date.parse(String(d) + 'T00:00:00Z'); return Number.isFinite(t) ? Math.floor((Date.now() - t) / 86400000) : 0; }
  function evidenceBadges(parent, list, archives) { const wrap = el('span', 'rr-badges', null, parent); for (const s of list || []) badge(archives.EVIDENCE_LABELS[s] || s, wrap, 'ev-' + s); return wrap; }
  function relevanceBadge(parent, rel, archives) { return badge(archives.RELEVANCE_LABELS[rel] || rel, parent, 'rel-' + rel); }
  function typeBadge(parent, type, archives) { return badge(archives.TYPE_LABELS[type] || type, parent, 'type-' + type); }
  function copyText(ctx, text, okMsg) {
    if (ctx.copy) return ctx.copy(text, okMsg);
    const done = () => ctx.notify && ctx.notify(okMsg || '已复制');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(ctx, text, okMsg)); return; }
    } catch {}
    fallbackCopy(ctx, text, okMsg);
  }
  function fallbackCopy(ctx, text, okMsg) {
    try {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.append(ta); ta.select(); const ok = document.execCommand && document.execCommand('copy'); ta.remove();
      if (ok) { ctx.notify && ctx.notify(okMsg || '已复制'); return; }
    } catch {}
    ctx.notify && ctx.notify('剪贴板受限：请手动选择文本复制。');
  }
  function downloadFile(ctx, name, text, mime = 'text/plain;charset=utf-8') {
    if (ctx.download) return ctx.download(name, text, mime);
    try {
      const blob = new Blob([text], { type: mime }); const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = name; a.rel = 'noopener'; document.body.append(a); a.click(); a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 1500);
      ctx.notify && ctx.notify('已导出 ' + name); return true;
    } catch { ctx.notify && ctx.notify('下载受限：请复制文本自行保存。'); return false; }
  }

  function catalogCategory(it) { if (CATALOG_OVERRIDE[it.id]) return CATALOG_OVERRIDE[it.id]; return CATALOG_KIND_CATEGORY[it.kind] || 'paper'; }
  function catalogAll(catalog) { if (!catalog) return []; return [...(catalog.references || []), ...(catalog.deliverables || [])]; }
  function catalogEntryText(it, data) {
    const res = it.content && it.content.resourceId ? data.resources && data.resources[it.content.resourceId] : null;
    return res && typeof res.text === 'string' ? res.text : '';
  }
  function citationForCatalog(it) {
    const author = (it.meta && Array.isArray(it.meta.authors) && it.meta.authors.join(', ')) || '';
    const parts = [author, it.title, it.url || ''].filter(Boolean);
    return parts.join('. ');
  }
  function bibtexForCatalog(it) {
    const fields = [['title', it.title], ['author', (it.meta && it.meta.authors) || ''], ['howpublished', it.url || '']].filter(x => x[1]);
    const key = 'ref-' + it.id.replace(/[^a-z0-9]+/gi, '-');
    return `@misc{${key},\n` + fields.map(([k, v]) => `  ${k} = {${v}}`).join(',\n') + '\n}';
  }

  // ── navigation & scroll memory ──
  function scrollKey() { return [state.view, state.archiveId || '', state.catalogId || '', state.query || '', state.bench.tool].join('|'); }
  function saveScroll() { if (active && active.container) state.scroll[scrollKey()] = active.container.scrollTop || 0; }
  function restoreScroll() { if (!active) return; const y = state.scroll[scrollKey()] || 0; requestAnimationFrame(() => { try { active.container.scrollTop = y; } catch {} }); }
  function navigate(view, opts = {}) {
    saveScroll();
    if (opts.push !== false && active) {
      state.nav.push({ view: state.view, archiveId: state.archiveId, catalogId: state.catalogId, query: state.query, benchTool: state.bench.tool });
      if (state.nav.length > 40) state.nav.shift();
    }
    state.view = view;
    if ('archiveId' in opts) state.archiveId = opts.archiveId;
    if ('catalogId' in opts) state.catalogId = opts.catalogId;
    if ('query' in opts) state.query = opts.query;
    if (opts.tool) state.bench.tool = opts.tool;
    if (opts.screenDepth) state.screen.depth = opts.screenDepth;
    if (opts.closeReadingRef !== undefined) state.closeReadingHighlight = opts.closeReadingRef;
    if (view === 'archive' && opts.depth) state.screen.depth = opts.depth;
    render();
    if (active) active.container.scrollTop = 0;
  }
  function goBack() {
    const prev = state.nav.pop();
    if (!prev) { navigate('home', { push: false }); return; }
    saveScroll();
    state.view = prev.view; state.archiveId = prev.archiveId; state.catalogId = prev.catalogId; state.query = prev.query; state.bench.tool = prev.benchTool || state.bench.tool;
    render();
    requestAnimationFrame(() => { if (active) active.container.scrollTop = state.scroll[scrollKey()] || 0; });
  }

  // ── header (iPadOS 18 frosted chrome + segmented tab bar) ──
  function renderHeader(root, ctx) {
    const archives = ctx.archives;
    const head = el('header', 'rr-head', null, root);
    const stale = daysSince(archives.snapshot.asOf) > archives.snapshot.staleAfterDays;
    const status = el('div', 'rr-ios-status', null, head);
    const statusLeft = el('span', 'rr-ios-status-l', null, status);
    el('span', 'rr-ios-app', '黎曼猜想 · 离线研究室', statusLeft);
    const snap = el('span', 'rr-snapshot', `资料截至 ${archives.snapshot.asOf}`, statusLeft);
    if (stale) snap.classList.add('is-stale');
    const statusRight = el('span', 'rr-ios-status-r', null, status);
    el('span', 'rr-ios-dot', null, statusRight);
    el('span', '', stale ? '建议更新' : '离线就绪', statusRight);

    const row1 = el('div', 'rr-head-row', null, head);
    const left = el('div', 'rr-head-left', null, row1);
    if (state.view !== 'home') btn('‹ 返回', left, goBack, 'rr-back');
    const brand = el('button', 'rr-brand', null, left); brand.type = 'button'; brand.addEventListener('click', () => navigate('home'));
    el('b', '', '05 教室', brand);

    const nav = el('nav', 'rr-tabs', null, row1); nav.setAttribute('aria-label', '五个位置');
    for (const id of VIEWS.slice(1)) {
      const b = btn(VIEW_META[id].label, nav, () => navigate(id), 'rr-tab'); b.dataset.view = id;
      b.setAttribute('aria-current', state.view === id ? 'page' : 'false');
      if (state.view === id) b.classList.add('is-current');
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
      exp.title = '分屏时把操作台展开为阅读/查表/写笔记的大面积工作区';
    }
    // 首页只保留一个 Spotlight 搜索框；其他位置用页头 Spotlight 搜索条。
    if (state.view !== 'home') {
      const searchForm = el('form', 'rr-search', null, head); searchForm.setAttribute('role', 'search');
      el('span', 'rr-search-ico', '⌕', searchForm).setAttribute('aria-hidden', 'true');
      const input = el('input', 'rr-search-input', null, searchForm); input.type = 'search'; input.value = state.query || ''; input.placeholder = '全局搜索：论文、作者、命题、动态、工具…'; input.setAttribute('aria-label', '全局搜索研究档案');
      input.addEventListener('input', () => {
        state.query = input.value;
        if (state.view !== 'search') {
          saveScroll();
          state.nav.push({ view: state.view, archiveId: state.archiveId, catalogId: state.catalogId, query: '', benchTool: state.bench.tool });
          state.view = 'search';
          render();
          const ni = active && active.container.querySelector('.rr-search-input');
          if (ni) { ni.focus(); try { ni.setSelectionRange(ni.value.length, ni.value.length); } catch {} }
          return;
        }
        renderSearchOnly();
      });
      input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); state.query = input.value; if (state.view !== 'search') { state.nav.push({ view: state.view, archiveId: state.archiveId, catalogId: state.catalogId, query: '', benchTool: state.bench.tool }); state.view = 'search'; } render(); } });
    }
  }
  let searchOnlyUpdater = null;
  function renderSearchOnly() { if (searchOnlyUpdater) searchOnlyUpdater(); }

  // ── home ──
  function renderHome(root, ctx) {
    const { archives, data, dossier, updater } = ctx;
    const wrap = el('div', 'rr-body rr-home', null, root);
    const hero = el('section', 'rr-hero', null, wrap);
    const stale = daysSince(archives.snapshot.asOf) > archives.snapshot.staleAfterDays;
    if (stale) {
      const snap = el('p', 'rr-snapshot-line is-stale', `资料截至 ${archives.snapshot.asOf}（距今天 ${daysSince(archives.snapshot.asOf)} 天，可能已过期；请用研究墙的“检查更新”）`, hero);
      void snap;
    }
    el('h1', 'rr-h1', '想继续研究黎曼猜想，从这里接着做', hero);
    el('p', 'rr-lead', '知道最近发生了什么 → 找到原文 → 读懂它 → 用工具验证或延伸 → 带走继续研究。五个位置随时可进，不是闯关。', hero);
    const since = updater ? updater.newSinceLastVisit() : [];
    if (since.length) {
      const banner = el('div', 'rr-since', null, hero); banner.setAttribute('role', 'status');
      el('b', '', `上次来过之后有新内容：${since.length} 条`, banner);
      el('span', '', '（记录只保存在本机）', banner);
      btn('全部标为已看', banner, () => { updater.markVisited(); render(); }, 'rr-btn rr-small');
    }
    // Spotlight search bar
    const bigSearch = el('form', 'rr-hero-search', null, hero); bigSearch.setAttribute('role', 'search');
    el('span', 'rr-search-ico', '⌕', bigSearch).setAttribute('aria-hidden', 'true');
    const q = el('input', 'rr-hero-search-input', null, bigSearch); q.type = 'search'; q.value = state.query || ''; q.placeholder = '搜论文、作者、命题、数字（如 Family 384、7/8、Alpöge）'; q.setAttribute('aria-label', '全局搜索');
    q.addEventListener('input', () => { state.query = q.value; renderSearchOnly(); });
    bigSearch.addEventListener('submit', e => { e.preventDefault(); state.query = q.value; navigate('search'); });
    btn('搜索', bigSearch, () => { state.query = q.value; navigate('search'); }, 'rr-btn rr-primary rr-spotlight-btn');
    const liveResults = el('div', 'rr-live-search', null, hero);
    searchOnlyUpdater = () => { liveResults.replaceChildren(); if (!state.query || state.query.trim().length < 2) return; renderSearchResults(liveResults, ctx, { compact: true }); };
    // three featured updates
    const feat = archives.updates.filter(u => u.featured).slice(0, 3);
    el('h2', 'rr-h2', '最值得看的三条新进展', wrap);
    const grid = el('div', 'rr-cards', null, wrap);
    for (const u of feat) renderUpdateCard(grid, u, ctx, { featured: true });
  }

  // ── update card (Apple Today editorial card when featured) ──
  function pickPrimaryEvidence(list) {
    const order = ['external-check', 'formal-proof', 'project-run', 'preprint', 'author-declaration'];
    for (const k of order) if ((list || []).includes(k)) return k;
    return (list && list[0]) || null;
  }
  function renderUpdateCard(parent, u, ctx, { featured = false } = {}) {
    const { archives } = ctx;
    const card = el('article', 'rr-update' + (featured ? ' is-featured' : ''), null, parent);
    const top = el('div', 'rr-update-top', null, card);
    if (featured) {
      el('span', 'rr-kicker', `${archives.TYPE_LABELS[u.type] || u.type} · ${fmtDateLong(u.date)}`, top);
      const primaryEv = pickPrimaryEvidence(u.evidenceStatus);
      if (primaryEv) badge(archives.EVIDENCE_LABELS[primaryEv] || primaryEv, top, 'ev-' + primaryEv);
    } else {
      typeBadge(top, u.type, archives); relevanceBadge(top, u.relevance, archives); evidenceBadges(top, u.evidenceStatus, archives);
      const dates = el('span', 'rr-dates', null, top);
      dates.textContent = `发布 ${fmtDateLong(u.date)} · 收录 ${fmtDateLong(u.collectedAt)} · 最后核对 ${fmtDateLong(u.lastCheckedAt)} · 解读人工审阅：${u.humanReviewed ? '是' : '否'}`;
    }
    el('h3', 'rr-update-line', u.oneLine, card);
    el('p', 'rr-update-why', u.why, card);
    if (!featured && u.changes && u.changes.length) { const ul = el('ul', 'rr-changes', null, card); for (const c of u.changes) el('li', '', c, ul); }
    if (!featured) {
      const nodes = el('div', 'rr-node-row', null, card); el('span', 'rr-muted', '影响地图节点：', nodes);
      for (const nid of u.affectsNodes || []) { const n = archives.node(nid); if (!n) continue; linkBtn(n.label, nodes, () => { state.wall.node = nid; state.wall.mapMode = 'graph'; navigate('wall'); }); }
    }
    const foot = el('div', 'rr-card-foot', null, card);
    const acts = el('div', 'rr-actions', null, foot);
    if (u.archiveId && archives.archive(u.archiveId)) btn('打开研究档案 ›', acts, () => navigate('archive', { archiveId: u.archiveId }), 'rr-btn rr-accent');
    const srcWrap = el('details', 'rr-fold', null, foot); el('summary', '', '来源（' + (u.sourceIds || []).length + '）', srcWrap);
    if (featured) el('p', 'rr-source-line rr-muted', `收录 ${fmtDateLong(u.collectedAt)} · 最后核对 ${fmtDateLong(u.lastCheckedAt)} · 解读人工审阅：${u.humanReviewed ? '是' : '否'}`, srcWrap);
    for (const sid of u.sourceIds || []) { const s = archives.source(sid); if (!s) continue; const p = el('p', 'rr-source-line', null, srcWrap); el('b', '', s.title + ' · ' + s.author + ' · ' + s.date + ' · ' + s.version + ' ', p); const a = el('a', '', '打开原始来源 ↗', p); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  }

  // ── wall ──
  function renderWall(root, ctx) {
    const { archives, updater } = ctx;
    const wrap = el('div', 'rr-body', null, root);
    const head = el('section', 'rr-section', null, wrap);
    el('h1', 'rr-h1', '研究墙', head);
    const stale = daysSince(archives.snapshot.asOf) > archives.snapshot.staleAfterDays;
    el('p', 'rr-lead', `内置快照：资料截至 ${archives.snapshot.asOf}。页面是离线文件，不会假装实时。${stale ? '快照已超过 ' + archives.snapshot.staleAfterDays + ' 天，可能过期。' : ''}`, head);
    if (updater) {
      const since = updater.newSinceLastVisit();
      const bar = el('div', 'rr-wall-bar', null, head);
      if (since.length) { el('span', 'rr-since-inline', `上次来过之后新增 ${since.length} 条`, bar); btn('全部标为已看', bar, () => { updater.markVisited(); render(); }, 'rr-btn rr-small'); }
      const follow = el('div', 'rr-follow', null, bar); el('span', 'rr-muted', '关注方向（只存本机）：', follow);
      for (const t of archives.topics) { const b = btn(t.label, follow, () => { updater.toggleFollow(t.id); render(); }, 'rr-chip'); b.setAttribute('aria-pressed', String(updater.isFollowed(t.id))); }
      const only = btn('只看关注', follow, () => { state.wall.followOnly = !state.wall.followOnly; render(); }, 'rr-chip'); only.setAttribute('aria-pressed', String(state.wall.followOnly));
    }
    // update tools
    const toolsBox = el('section', 'rr-update-tools', null, wrap);
    el('h2', 'rr-h2', '更新怎样真的发生', toolsBox);
    el('p', 'rr-muted', '三条路径：① 内置快照（始终可用）；② 更新程序（仓库命令，生成候选）；③ 页面内检查更新或导入更新文件。候选只进入下方“待核对”，核对原文后才进入正式档案。', toolsBox);
    const actRow = el('div', 'rr-actions', null, toolsBox);
    if (updater) {
      const checkBtn = btn(state.wall.checking ? '检查中…' : '检查更新（联网，仅 GitHub API）', actRow, async () => {
        if (state.wall.checking) return;
        state.wall.checking = true; state.wall.updateMessage = '正在检查 GitHub API…'; render();
        try { const res = await updater.checkGitHub(); state.wall.updateDetail = res; state.wall.updateMessage = `检查完成：新增候选 ${res.added}，重复 ${res.duplicates}${res.errors.length ? '；有失败：' + res.errors.join('；') : ''}`; }
        catch (e) { state.wall.updateMessage = '检查失败：' + (e && e.message || e); }
        state.wall.checking = false; render();
      }, 'rr-btn rr-primary'); checkBtn.disabled = state.wall.checking;
      const fileLabel = el('label', 'rr-file-btn', '导入更新文件 JSON', actRow);
      const fileInput = el('input', '', null, fileLabel); fileInput.type = 'file'; fileInput.accept = 'application/json,.json'; fileInput.style.display = 'none';
      fileInput.addEventListener('change', async () => { const f = fileInput.files && fileInput.files[0]; if (!f) return; if (f.size > 512 * 1024) { ctx.notify('更新文件过大（上限 512 KB）'); return; } const text = await f.text(); const r = updater.importUpdateFile(text, { origin: 'file' }); state.wall.updateMessage = r.ok ? `已导入候选：新增 ${r.added}，重复 ${r.duplicates}${r.errors.length ? '；' + r.errors.join('；') : ''}` : '导入失败：' + r.error; render(); });
      btn('复制“前沿检查任务”给 AI', actRow, () => copyText(ctx, updater.frontierTaskPrompt(), '已复制前沿检查任务'), 'rr-btn');
    }
    if (state.wall.updateMessage) el('p', 'rr-say', state.wall.updateMessage, toolsBox);
    if (state.wall.updateDetail) {
      const det = el('div', 'rr-source-status', null, toolsBox);
      for (const s of state.wall.updateDetail.sources) { const p = el('p', 'rr-source-line', null, det); badge(s.ok ? '成功' : (s.expected ? '需其他入口' : '失败'), p, s.ok ? 'ok' : 'fail'); el('span', '', ` ${s.label}：${s.ok ? `发现 ${s.found} 条，新增 ${s.added}，重复 ${s.duplicates}` : s.error}`, p); }
    }
    if (updater) {
      const pasteWrap = el('details', 'rr-fold', null, toolsBox); el('summary', '', '粘贴 AI 返回的结构化结果（JSON）', pasteWrap);
      const ta = el('textarea', 'rr-textarea', null, pasteWrap); ta.rows = 5; ta.placeholder = '把 AI 按“前沿检查任务”返回的 JSON 贴在这里'; ta.value = state.wall.importText || ''; ta.addEventListener('input', () => { state.wall.importText = ta.value; });
      btn('校验并加入待核对', pasteWrap, () => { const r = updater.importUpdateFile(state.wall.importText, { origin: 'ai-paste' }); state.wall.updateMessage = r.ok ? `已加入待核对：新增 ${r.added}，重复 ${r.duplicates}${r.errors.length ? '；' + r.errors.join('；') : ''}` : '校验失败：' + r.error; render(); }, 'rr-btn');
    }
    // pending
    const pending = updater ? updater.pending() : [];
    const pendBox = el('section', 'rr-section rr-pending', null, wrap);
    el('h2', 'rr-h2', `待核对（${pending.length}）`, pendBox);
    el('p', 'rr-muted', '这些候选不在正式档案里，也不计入上面的动态。核对原文后，请用更新程序或手动并入 archives.json，再重新构建。', pendBox);
    if (!pending.length) el('p', 'rr-muted', '暂无待核对条目。', pendBox);
    for (const p of pending) {
      const card = el('article', 'rr-pending-item', null, pendBox);
      const top = el('div', 'rr-update-top', null, card);
      badge('待核对', top, 'pending'); badge(archives.TYPE_LABELS[p.type] || p.type, top); badge(archives.RELEVANCE_LABELS[p.relevance] || p.relevance, top); evidenceBadges(top, p.evidenceStatus, archives);
      el('span', 'rr-dates', ` ${p.date} · 来源：${p.origin} · 加入：${p.addedAt.slice(0, 16).replace('T', ' ')}`, top);
      el('h3', 'rr-update-line', p.title, card);
      el('p', 'rr-update-why', p.oneLine + (p.why ? ' —— ' + p.why : ''), card);
      if (p.sourceUrl) { const a = el('a', '', p.sourceTitle || p.sourceUrl, card); a.href = p.sourceUrl; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      const acts = el('div', 'rr-actions', null, card);
      btn('移除', acts, () => { updater.removePending(p.id); render(); }, 'rr-btn rr-small');
    }
    if (pending.length) btn('导出待核对 JSON', pendBox, () => downloadFile(ctx, 'research-pending.json', updater.exportPending(), 'application/json'), 'rr-btn');

    // updates list
    const listBox = el('section', 'rr-section', null, wrap);
    el('h2', 'rr-h2', '前沿动态', listBox);
    let ups = archives.updates.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (updater && state.wall.followOnly) { const f = updater.followedTopics(); ups = ups.filter(u => (u.topics || []).some(t => f.includes(t))); }
    if (state.wall.followOnly && ups.length === 0) el('p', 'rr-muted', '还没有关注方向，或关注方向下暂无动态。点上面的方向标签关注。', listBox);
    for (const u of ups) renderUpdateCard(listBox, u, ctx);

    // research map
    const mapBox = el('section', 'rr-section rr-map', null, wrap);
    el('h2', 'rr-h2', '研究地图', mapBox);
    const mapTabs = el('div', 'rr-tabs', null, mapBox);
    for (const [id, label] of [['graph', '关系图'], ['timeline', '时间回看'], ['compare', '并排比较']]) { const b = btn(label, mapTabs, () => { state.wall.mapMode = id; render(); }, 'rr-tab'); b.setAttribute('aria-pressed', String(state.wall.mapMode === id)); }
    if (state.wall.mapMode === 'graph') renderMapGraph(mapBox, ctx);
    else if (state.wall.mapMode === 'timeline') renderMapTimeline(mapBox, ctx);
    else renderCompareBox(mapBox, ctx);
  }

  function renderMapGraph(parent, ctx) {
    const { archives } = ctx, map = archives.map;
    const layers = { statement: 0, result: 1, proof: 1, paper: 1, project: 1, verification: 2, direction: 3 };
    const byLayer = new Map();
    for (const n of map.nodes) { const l = layers[n.kind] ?? 1; if (!byLayer.has(l)) byLayer.set(l, []); byLayer.get(l).push(n); }
    const W = 920, H = 640, colX = [90, 330, 560, 790];
    const pos = new Map();
    for (const [l, list] of byLayer) { const n = list.length; list.forEach((node, i) => { pos.set(node.id, { x: colX[l], y: 70 + (i + 0.5) * ((H - 130) / n) }); }); }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'rr-map-svg'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', '研究地图关系图：从黎曼猜想到 7/8、Family 384、Alpöge 证明、外部核对与四个延伸方向');
    const NS = 'http://www.w3.org/2000/svg';
    const mk = (tag, attrs, par) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v)); if (par) par.append(e); return e; };
    const defs = mk('defs', {}, svg);
    const marker = mk('marker', { id: 'rr-arrow', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
    mk('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: '#5a6c64' }, marker);
    for (const e of map.edges) {
      const a = pos.get(e.from), b = pos.get(e.to); if (!a || !b) continue;
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, sx = a.x + dx / len * 44, sy = a.y + dy / len * 18, ex = b.x - dx / len * 44, ey = b.y - dy / len * 18;
      const mx = (sx + ex) / 2, my = (sy + ey) / 2 - (dx === 0 ? 0 : 10);
      mk('path', { d: `M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}`, fill: 'none', stroke: e.kind === 'verifies' ? '#1f5d8a' : (e.kind === 'compares' ? '#94691f' : 'rgba(27,51,44,.42)'), 'stroke-width': e.kind === 'verifies' || e.kind === 'advances' ? 2 : 1.3, 'stroke-dasharray': e.kind === 'compares' || e.kind === 'related' ? '5 4' : '', 'marker-end': 'url(#rr-arrow)' }, svg);
    }
    for (const n of map.nodes) {
      const p = pos.get(n.id), selected = state.wall.node === n.id;
      const g = mk('g', { class: 'rr-map-node' + (selected ? ' is-selected' : ''), tabindex: 0, role: 'button', 'aria-label': `${n.label}：${n.summary}` }, svg);
      const w = 150, h = 42;
      mk('rect', { x: p.x - w / 2, y: p.y - h / 2, width: w, height: h, rx: 9, fill: selected ? '#fff7e2' : '#fffdf6', stroke: n.kind === 'direction' ? '#94691f' : (n.kind === 'verification' ? '#1f5d8a' : '#1b332c'), 'stroke-width': selected ? 2.5 : 1.4 }, g);
      const t1 = mk('text', { x: p.x, y: p.y - 3, 'text-anchor': 'middle', 'font-size': 12.5, 'font-weight': 600, fill: '#1b332c' }, g); t1.textContent = n.label.length > 16 ? n.label.slice(0, 15) + '…' : n.label;
      const t2 = mk('text', { x: p.x, y: p.y + 12, 'text-anchor': 'middle', 'font-size': 10, fill: '#5a6c64' }, g); t2.textContent = (archives.NODE_KIND_LABELS[n.kind] || n.kind) + (n.date ? ' · ' + String(n.date).slice(0, 7) : '');
      const activate = () => { state.wall.node = n.id; render(); };
      g.addEventListener('click', activate); g.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); activate(); } });
    }
    parent.append(svg);
    const node = state.wall.node ? archives.node(state.wall.node) : null;
    if (node) {
      const info = el('div', 'rr-map-info', null, parent);
      el('h3', '', `${node.label}（${archives.NODE_KIND_LABELS[node.kind] || node.kind}${node.date ? ' · ' + node.date : ''}）`, info);
      el('p', '', node.summary, info);
      const rel = map.edges.filter(e => e.from === node.id || e.to === node.id);
      if (rel.length) { const ul = el('ul', 'rr-changes', null, info); for (const e of rel) { const other = archives.node(e.from === node.id ? e.to : e.from); const li = el('li', '', `${e.from === node.id ? '→' : '←'} ${other ? other.label : '?'}：${e.label}`, ul); } }
      const acts = el('div', 'rr-actions', null, info);
      if (node.archiveId && archives.archive(node.archiveId)) btn('打开相关档案 →', acts, () => navigate('archive', { archiveId: node.archiveId }), 'rr-btn rr-primary');
      const ups = archives.nodeUpdates(node.id);
      if (ups.length) for (const u of ups) linkBtn('相关动态：' + u.oneLine.slice(0, 36) + '…', acts, () => { state.wall.node = null; render(); });
    } else el('p', 'rr-muted', '点击节点看它的摘要、关系和相关动态。历史只作为时间线背景。', parent);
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
      if (n) { el('p', 'rr-muted', `${n.label}：${n.summary}`, body); if (n.archiveId && archives.archive(n.archiveId)) linkBtn('打开档案 →', body, () => navigate('archive', { archiveId: n.archiveId })); }
    }
  }
  function renderCompareBox(parent, ctx) {
    const { archives } = ctx;
    const row = el('div', 'rr-form', null, parent);
    const mkSel = (label, value, onChange) => { const w = el('label', 'rr-field', null, row); el('span', '', label, w); const s = el('select', 'rr-select', null, w); for (const a of archives.archives) { const o = el('option', '', a.title, s); o.value = a.id; if (a.id === value) o.selected = true; } s.addEventListener('change', () => { onChange(s.value); render(); }); return s; };
    mkSel('项目 A', state.compare.a, v => { state.compare.a = v; });
    mkSel('项目 B', state.compare.b, v => { state.compare.b = v; });
    const cmp = archives.compare(state.compare.a, state.compare.b);
    if (!cmp) { el('p', 'rr-muted', '请选择两份档案。', parent); return; }
    const table = el('div', 'rr-compare', null, parent);
    const head = el('div', 'rr-compare-row is-head', null, table);
    el('div', '', '', head); el('strong', '', cmp.a.title, head); el('strong', '', cmp.b.title, head);
    for (const r of cmp.rows) { const rr = el('div', 'rr-compare-row', null, table); el('b', '', r.label, rr); el('div', '', r.a, rr); el('div', '', r.b, rr); }
    const acts = el('div', 'rr-actions', null, parent);
    btn('打开 A 档案 →', acts, () => navigate('archive', { archiveId: cmp.a.id }), 'rr-btn');
    btn('打开 B 档案 →', acts, () => navigate('archive', { archiveId: cmp.b.id }), 'rr-btn');
  }

  // ── search results ──
  function renderSearchResults(container, ctx, { compact = false } = {}) {
    const { archives } = ctx;
    const res = archives.search(state.query, { catalog: ctx.catalog });
    const q = (state.query || '').trim();
    if (!q) { if (!compact) el('p', 'rr-muted', '输入关键词开始搜索；例如 Family 384、7/8、Alpöge、零点、Comparator。', container); return; }
    if (!res.total) { el('p', 'rr-muted', `没有找到与“${q}”相关的档案、资料或动态。试试更短的关键词。`, container); return; }
    const group = (title, items, renderItem) => {
      if (!items.length) return;
      const sec = el('section', 'rr-search-group', null, container);
      el('h3', 'rr-h3', `${title}（${items.length}）`, sec);
      for (const it of items.slice(0, compact ? 4 : 12)) renderItem(sec, it);
    };
    group('研究档案', res.archives, (sec, a) => { const b = el('button', 'rr-result-item', null, sec); b.type = 'button'; b.addEventListener('click', () => navigate('archive', { archiveId: a.id })); el('strong', '', a.title, b); el('small', '', a.oneLine, b); });
    group('资料库条目', res.catalog, (sec, it) => { const b = el('button', 'rr-result-item', null, sec); b.type = 'button'; b.addEventListener('click', () => navigate('catalog', { catalogId: it.id })); el('strong', '', it.title, b); el('small', '', it.subtitle || it.summary || it.attribution || '', b); });
    group('前沿动态', res.updates, (sec, u) => { const b = el('button', 'rr-result-item', null, sec); b.type = 'button'; b.addEventListener('click', () => { if (u.archiveId && archives.archive(u.archiveId)) navigate('archive', { archiveId: u.archiveId }); else navigate('wall'); }); el('strong', '', u.oneLine, b); el('small', '', `${u.date} · ${archives.TYPE_LABELS[u.type] || u.type}`, b); });
    group('来源', res.sources, (sec, s) => { const b = el('button', 'rr-result-item', null, sec); b.type = 'button'; b.addEventListener('click', () => { const a = archives.archives.find(x => (x.sourceIds || []).includes(s.id)); if (a) navigate('archive', { archiveId: a.id }); else navigate('shelf'); }); el('strong', '', s.title, b); el('small', '', `${s.author} · ${s.date} · ${s.version}`, b); });
    group('主张与边界', res.claims, (sec, c) => { const b = el('button', 'rr-result-item', null, sec); b.type = 'button'; b.addEventListener('click', () => { const a = archives.archives.find(x => (x.sourceIds || []).some(id => (c.sourceIds || []).includes(id))); if (a) navigate('archive', { archiveId: a.id }); else navigate('shelf'); }); el('strong', '', c.statement.slice(0, 120) + (c.statement.length > 120 ? '…' : ''), b); el('small', '', c.scope, b); });
  }
  function renderSearchView(root, ctx) {
    const wrap = el('div', 'rr-body', null, root);
    el('h1', 'rr-h1', '搜索结果', wrap);
    const holder = el('div', 'rr-search-results', null, wrap);
    const paint = () => { holder.replaceChildren(); renderSearchResults(holder, ctx, { compact: false }); };
    paint(); searchOnlyUpdater = paint;
  }

  // ── shelf ──
  function renderShelf(root, ctx) {
    const { archives, data, catalog, dossier } = ctx;
    const wrap = el('div', 'rr-body', null, root);
    el('h1', 'rr-h1', '书架', wrap);
    el('p', 'rr-lead', '按用途找资料；同一份内容只在档案里维护一次。全文搜索与筛选只作用于当前书架。', wrap);
    // recommendations
    const rec = el('section', 'rr-section', null, wrap);
    el('h2', 'rr-h2', '先读这三份', rec);
    const recGrid = el('div', 'rr-cards', null, rec);
    for (const r of RECOMMENDED) {
      const a = archives.archive(r.id); if (!a) continue;
      const card = el('article', 'rr-rec', null, recGrid);
      el('h3', '', a.title, card);
      el('p', 'rr-muted', a.oneLine, card);
      el('p', 'rr-first', '先读：' + r.first, card);
      const acts = el('div', 'rr-actions', null, card);
      btn('打开档案 →', acts, () => navigate('archive', { archiveId: a.id }), 'rr-btn rr-primary');
      btn('复制引用', acts, () => copyText(ctx, archives.citation(a.id), '已复制引用'), 'rr-btn rr-small');
      btn('BibTeX', acts, () => copyText(ctx, archives.bibtex(a.id), '已复制 BibTeX'), 'rr-btn rr-small');
    }
    // filters
    const filterBox = el('section', 'rr-section', null, wrap);
    const searchRow = el('div', 'rr-form', null, filterBox);
    const qIn = el('input', 'rr-input', null, searchRow); qIn.type = 'search'; qIn.value = state.shelfQ; qIn.placeholder = '在书架内全文搜索…'; qIn.setAttribute('aria-label', '书架全文搜索');
    qIn.addEventListener('input', () => { state.shelfQ = qIn.value; paintList(); });
    const catTabs = el('div', 'rr-tabs', null, filterBox);
    const cats = [['all', '全部'], ...Object.entries(archives.SHELF_LABELS)];
    for (const [id, label] of cats) { const b = btn(label, catTabs, () => { state.shelfCategory = id; render(); }, 'rr-tab'); b.setAttribute('aria-pressed', String(state.shelfCategory === id)); }
    const listWrap = el('div', 'rr-shelf-list', null, filterBox);
    function paintList() {
      listWrap.replaceChildren();
      const q = state.shelfQ.trim().toLowerCase();
      const cat = state.shelfCategory;
      const matchText = parts => !q || parts.filter(Boolean).map(x => String(x).toLowerCase()).join('\n').includes(q);
      const archItems = archives.archives.filter(a => (cat === 'all' || a.shelfCategory === cat) && matchText([a.title, a.oneLine, a.scope, a.statement, ...(a.topics || []).map(t => (archives.topic(t) || {}).label)]));
      const catItems = catalogAll(catalog).filter(it => (cat === 'all' || catalogCategory(it) === cat) && matchText([it.title, it.subtitle, it.summary, it.attribution, ...((it.meta && it.meta.tags) || [])]));
      const codeItems = cat === 'all' || cat === 'code' ? CODE_ENTRIES.filter(c => matchText([c.title, c.summary])) : [];
      const total = archItems.length + catItems.length + codeItems.length;
      el('p', 'rr-muted', `共 ${total} 项（档案 ${archItems.length} · 资料库 ${catItems.length} · 代码 ${codeItems.length}）`, listWrap);
      for (const a of archItems) {
        const card = el('article', 'rr-shelf-item', null, listWrap);
        const top = el('div', 'rr-update-top', null, card);
        badge(archives.SHELF_LABELS[a.shelfCategory] || a.shelfCategory, top); badge(archives.LEVEL_LABELS[a.level] || a.level, top); evidenceBadges(top, a.evidenceStatus, archives);
        el('span', 'rr-dates', `${a.date} · 版本 ${a.version} · 人工审阅：${a.humanReviewed ? '是' : '否'}`, top);
        el('h3', '', a.title, card); el('p', '', a.oneLine, card);
        const acts = el('div', 'rr-actions', null, card);
        btn('打开档案 →', acts, () => navigate('archive', { archiveId: a.id }), 'rr-btn rr-primary');
        btn('放入资料夹', acts, () => addArchiveToDossier(ctx, a), 'rr-btn rr-small');
        btn('复制引用', acts, () => copyText(ctx, archives.citation(a.id), '已复制引用'), 'rr-btn rr-small');
        btn('BibTeX', acts, () => copyText(ctx, archives.bibtex(a.id), '已复制 BibTeX'), 'rr-btn rr-small');
      }
      for (const it of catItems) {
        const card = el('article', 'rr-shelf-item', null, listWrap);
        const top = el('div', 'rr-update-top', null, card);
        badge(archives.SHELF_LABELS[catalogCategory(it)] || '资料', top); badge(it.kind, top);
        el('span', 'rr-dates', (it.meta && it.meta.level ? archives.LEVEL_LABELS[it.meta.level] || it.meta.level : '') + (it.meta && it.meta.authors ? ' · ' + it.meta.authors.join('、') : ''), top);
        el('h3', '', it.title, card); el('p', '', it.subtitle || it.summary || '', card);
        const acts = el('div', 'rr-actions', null, card);
        btn('打开 →', acts, () => navigate('catalog', { catalogId: it.id }), 'rr-btn');
        btn('复制引用', acts, () => copyText(ctx, citationForCatalog(it), '已复制引用'), 'rr-btn rr-small');
        btn('BibTeX', acts, () => copyText(ctx, bibtexForCatalog(it), '已复制 BibTeX'), 'rr-btn rr-small');
      }
      for (const c of codeItems) {
        const card = el('article', 'rr-shelf-item', null, listWrap);
        const top = el('div', 'rr-update-top', null, card); badge('代码与方法', top);
        el('h3', '', c.title, card); el('p', '', c.summary, card);
        el('pre', 'rr-code', c.cmd, card);
        const acts = el('div', 'rr-actions', null, card);
        btn('复制命令', acts, () => copyText(ctx, c.cmd, '已复制命令'), 'rr-btn rr-small');
        btn('放到工具台对应位置', acts, () => navigate('bench', { tool: c.id === 'code:zero-calculator' ? 'zero-calculator' : c.id === 'code:zero-spacing' ? 'spacing-stats' : c.id === 'code:zeta-value' ? 'zeta-viewer' : c.id === 'code:prime-waves' ? 'prime-zero-workbench' : 'data-table' }), 'rr-btn rr-small');
        btn('放入资料夹', acts, () => dossier && dossier.add({ type: 'note', title: c.title, source: c.path, summary: c.summary, params: { command: c.cmd }, evidenceStatus: ['project-run'] }), 'rr-btn rr-small');
      }
    }
    paintList();
    // restored content: questions, claims, sources + artistic choices of the first four stations
    const more = el('section', 'rr-section', null, wrap);
    el('h2', 'rr-h2', '研究问题、主张边界与来源登记', more);
    el('p', 'rr-muted', '关于前四站场景：石桥的展开倍率、岛顶石块、远方灯塔的位置与日食都是艺术处理；波形和数学内容不变。', more);
    const qFold = el('details', 'rr-fold', null, more); el('summary', '', '研究问题与续做方法', qFold);
    const qs = [
      'Family 384 的 Lean 形式化能否在独立环境重跑 Comparator/内核检查？本项目尚未执行（not-run）。',
      'Alpöge 原证明与较短证明的五个定理分别覆盖什么？较短证明的标题是 RH 与 Dirichlet L 函数的 GRH。',
      '把零点间距统计从冻结的 100 个扩到 500 或 1000 个，直方图与 GUE 近似曲线的偏差会怎么变？（工具台可直接算；不证明 RH）',
      '7/8 无零半平面与完整黎曼猜想的精确差别是什么？为什么 7/8 边界线本身不在 Family 003 结论内？'
    ];
    const ql = el('ul', 'rr-changes', null, qFold); qs.forEach(q => el('li', '', q, ql));
    const clFold = el('details', 'rr-fold', null, more); el('summary', '', `主张边界（${archives.claims.length}）`, clFold);
    for (const c of archives.claims) { const p = el('p', 'rr-claim', null, clFold); el('b', '', c.id + '：', p); el('span', '', c.statement, p); const ev = el('span', 'rr-claim-meta', null, p); ev.textContent = `（检查方：${c.checkedBy}；本项目执行：${c.projectExecution}；边界：${c.scope}）`; }
    const srFold = el('details', 'rr-fold', null, more); el('summary', '', `来源登记（${archives.sources.length}）`, srFold);
    const stbl = el('div', 'rr-table-wrap', null, srFold); const table = el('table', 'rr-table', null, stbl);
    const th = el('tr', '', null, el('thead', '', null, table)); ['ID', '来源', '作者', '日期', '版本', '证据状态'].forEach(h => el('th', '', h, th));
    const tb = el('tbody', '', null, table);
    for (const s of archives.sources) { const tr = el('tr', '', null, tb); el('td', '', s.id, tr); const td = el('td', '', null, tr); const a = el('a', '', s.title, td); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; el('td', '', s.author, tr); el('td', '', s.date, tr); el('td', '', s.version, tr); el('td', '', (s.evidenceStatus || []).map(x => archives.EVIDENCE_LABELS[x] || x).join('、'), tr); }
  }

  // ── archive detail ──
  function addArchiveToDossier(ctx, a) {
    if (!ctx.dossier) return;
    ctx.dossier.add({ type: 'archive', title: a.title, source: '研究档案 · ' + a.id, summary: a.oneLine, evidenceStatus: a.evidenceStatus, archiveId: a.id, archiveVersion: a.version });
    ctx.notify && ctx.notify('已放入资料夹：' + a.title);
  }
  function renderArchive(root, ctx) {
    const { archives } = ctx;
    const a = archives.archive(state.archiveId);
    const wrap = el('div', 'rr-body rr-archive', null, root);
    if (!a) { el('p', 'rr-muted', '找不到这份档案。', wrap); return; }
    const head = el('section', 'rr-archive-head', null, wrap);
    const top = el('div', 'rr-update-top', null, head);
    badge(archives.SHELF_LABELS[a.shelfCategory] || a.shelfCategory, top); badge(archives.LEVEL_LABELS[a.level] || a.level, top); evidenceBadges(top, a.evidenceStatus, archives);
    el('span', 'rr-dates', `日期 ${a.date} · 版本 ${a.version} · 更新 ${a.updatedAt} · 人工审阅：${a.humanReviewed ? '是' : '否'}`, top);
    el('h1', 'rr-h1', a.title, head);
    el('p', 'rr-lead', a.oneLine, head);
    const acts = el('div', 'rr-actions', null, head);
    btn('放入资料夹', acts, () => addArchiveToDossier(ctx, a), 'rr-btn rr-primary');
    btn('交给 AI 继续', acts, () => { addArchiveToDossier(ctx, a); state.desk.tab = 'brief'; state.desk.briefDirty = false; navigate('desk'); }, 'rr-btn');
    btn('复制引用', acts, () => copyText(ctx, archives.citation(a.id), '已复制引用'), 'rr-btn rr-small');
    btn('复制 BibTeX', acts, () => copyText(ctx, archives.bibtex(a.id), '已复制 BibTeX'), 'rr-btn rr-small');
    if (a.storyboardId) btn('看讲解短片', acts, () => { state.screen.archiveId = a.id; state.screen.edited = null; state.screen.draft = null; navigate('screen'); }, 'rr-btn rr-small');
    // statement & scope
    const s1 = el('section', 'rr-section', null, wrap);
    el('h2', 'rr-h2', '它说了什么，范围到哪里', s1);
    el('p', 'rr-statement', a.statement, s1);
    el('p', 'rr-scope', '范围：' + a.scope, s1);
    const topicRow = el('div', 'rr-node-row', null, s1); for (const t of a.topics || []) badge((archives.topic(t) || {}).label || t, topicRow);
    // sources
    const s2 = el('section', 'rr-section', null, wrap);
    el('h2', 'rr-h2', '原文、作者、日期和版本', s2);
    for (const sid of a.sourceIds) {
      const s = archives.source(sid); if (!s) continue;
      const card = el('article', 'rr-source-card', null, s2);
      el('strong', '', s.title, card);
      el('p', 'rr-muted', `${s.author} · ${s.date}（访问 ${s.accessedAt}）· ${s.version} · ${s.kind}`, card);
      evidenceBadges(card, s.evidenceStatus, archives);
      const linkRow = el('div', 'rr-actions', null, card);
      const link = el('a', 'rr-ext', '打开原始来源 ↗', linkRow); link.href = s.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
      el('span', 'rr-muted', ' 可用原文位置：' + (s.anchors || []).join('、'), linkRow);
    }
    // checks
    const s3 = el('section', 'rr-section', null, wrap);
    el('h2', 'rr-h2', '谁做过什么检查，本项目做过什么', s3);
    const tbl = el('div', 'rr-table-wrap', null, s3); const table = el('table', 'rr-table', null, tbl);
    const trh = el('tr', '', null, el('thead', '', null, table)); ['谁', '做了什么', '日期', '状态', '来源'].forEach(h => el('th', '', h, trh));
    const tb = el('tbody', '', null, table);
    for (const c of a.checks || []) { const tr = el('tr', '', null, tb); el('td', '', c.who, tr); el('td', '', c.what, tr); el('td', '', c.date, tr); el('td', '', archives.CHECK_LABELS[c.status] || c.status, tr); el('td', '', (c.sourceIds || []).map(id => archives.source(id)?.title || id).join('；'), tr); }
    // interpretations
    const s4 = el('section', 'rr-section', null, wrap);
    el('h2', 'rr-h2', '不同深度的解读', s4);
    el('p', 'rr-muted', '原文内容、AI 解读与人工判断分开标注；本档案的解读由 AI 依据所列来源整理，人工审阅状态见页首。', s4);
    const depthTabs = el('div', 'rr-tabs', null, s4);
    const depth = state.screen.depth || 'oneLine';
    for (const [id, label] of DEPTHS) { const b = btn(label, depthTabs, () => { state.screen.depth = id; if (playerInstance) { playerInstance.destroy(); playerInstance = null; } render(); }, 'rr-tab'); b.setAttribute('aria-pressed', String(depth === id)); }
    const itp = a.interpretations;
    const box = el('div', 'rr-interp', null, s4);
    if (depth === 'oneLine') el('p', 'rr-interp-big', itp.oneLine, box);
    else if (depth === 'threeMinute') { const ol = el('ol', 'rr-three', null, box); for (const para of itp.threeMinute) el('li', '', para, ol); }
    else if (depth === 'closeReading') {
      el('p', 'rr-muted', '每一段都给出原文位置、白话解释、术语和前置知识。点“原文位置”可打开来源链接。', box);
      for (const cr of itp.closeReading) {
        const info = archives.refInfo(cr.ref);
        const card = el('article', 'rr-cr' + (state.closeReadingHighlight === cr.ref ? ' is-target' : ''), null, box);
        const headRow = el('div', 'rr-cr-head', null, card);
        const refBtn = btn('原文位置：' + (info.source ? info.source.title : cr.ref) + (info.anchorLabel ? ' · ' + info.anchorLabel : ''), headRow, () => {
          state.closeReadingHighlight = cr.ref;
          if (info.source) { try { window.open(info.source.url, '_blank', 'noopener,noreferrer'); } catch {} }
          ctx.notify && ctx.notify('来源：' + (info.source ? info.source.title : cr.ref) + ' · ' + info.anchorLabel);
        }, 'rr-refbtn');
        refBtn.title = cr.ref;
        if (cr.notFullyRead) badge('正文未逐段核读', headRow, 'warn');
        el('p', 'rr-cr-plain', cr.plain, card);
        const meta = el('p', 'rr-cr-meta', null, card);
        el('b', '', '术语：', meta); el('span', '', (cr.terms || []).join('、') || '—', meta);
        el('b', '', ' 前置：', meta); el('span', '', cr.prereq, meta);
      }
    } else if (depth === 'structure') {
      const st = itp.structure;
      el('h3', 'rr-h3', '用到的前提', box); const ul1 = el('ul', 'rr-changes', null, box); st.premises.forEach(p => el('li', '', p, ul1));
      el('h3', 'rr-h3', '关键步骤', box); const ol = el('ol', 'rr-steps', null, box);
      for (const s of st.steps) { const li = el('li', '', null, ol); el('span', '', s.text, li); badge(s.verified ? '已核实' : '未核实（本项目）', li, s.verified ? 'ok' : 'warn'); }
      el('h3', 'rr-h3', '得到什么结论', box); el('p', '', st.conclusion, box);
      if (st.unverified && st.unverified.length) { el('h3', 'rr-h3', '明确未核实 / 不能越过', box); const ul2 = el('ul', 'rr-changes', null, box); st.unverified.forEach(u => el('li', '', u, ul2)); }
    } else if (depth === 'film') {
      if (a.storyboardId) {
        const sb = archives.storyboard(a.storyboardId);
        const holder = el('div', '', null, box);
        if (playerInstance) { playerInstance.destroy(); playerInstance = null; }
        if (window.ResearchMedia && sb) {
          playerInstance = window.ResearchMedia.createPlayer(holder, {
            storyboard: sb, archives, zeros100: ctx.zeros100, language: sb.language, math: window.ResearchTools && window.ResearchTools.math,
            onOpenSource: ref => { state.closeReadingHighlight = ref; state.screen.depth = 'closeReading'; render(); }
          });
        }
        el('p', 'rr-muted', '点击画面或“看当前出处”会回到原文位置对应的逐段精读。更多控制与 AI 分镜在放映角。', box);
        btn('去放映角编辑分镜 / 选择时长语言 →', box, () => { state.screen.archiveId = a.id; navigate('screen'); }, 'rr-btn');
      } else {
        el('p', 'rr-muted', '这份档案还没有现成短片。可以生成一份 AI 分镜任务单，把返回的 JSON 导入放映角预览（会标为“AI 草稿，待核对”）。', box);
        btn('去放映角生成任务单 →', box, () => { state.screen.archiveId = a.id; state.screen.draft = null; navigate('screen'); }, 'rr-btn rr-primary');
      }
    }
    // data & tools
    const s5 = el('section', 'rr-section', null, wrap);
    el('h2', 'rr-h2', '相关的数据、工具、代码', s5);
    const toolRow = el('div', 'rr-actions', null, s5);
    for (const tid of a.tools || []) { const meta = window.ResearchTools && window.ResearchTools.TOOL_META[tid]; btn('工具台 · ' + (meta ? meta.title : tid) + ' →', toolRow, () => navigate('bench', { tool: tid }), 'rr-btn rr-small'); }
    if (a.data && a.data.length) { const ul = el('ul', 'rr-changes', null, s5); for (const p of a.data) el('li', '', p, ul); }
    // relations
    const s6 = el('section', 'rr-section', null, wrap);
    el('h2', 'rr-h2', '前后关系：依据什么、推进了什么、被什么更新', s6);
    const rel = archives.relations(a.id);
    const relWrap = el('div', 'rr-rel', null, s6);
    for (const e of rel.edges) {
      const otherId = e.from === e.from ? (rel.out.find(x => x.edge === e) ? e.to : e.from) : e.from;
      const other = archives.node(otherId);
      const p = el('p', 'rr-rel-line', null, relWrap);
      el('span', 'rr-muted', (e.to === otherId ? '→ ' : '← '), p);
      if (other && other.archiveId && archives.archive(other.archiveId)) linkBtn(other.label, p, () => navigate('archive', { archiveId: other.archiveId })); else el('b', '', other ? other.label : otherId, p);
      el('span', '', `（${e.label}）`, p);
    }
    const relUpd = archives.updatesFor(a.id);
    if (relUpd.length) { el('h3', 'rr-h3', '相关前沿动态', s6); for (const u of relUpd) { const p = el('p', 'rr-rel-line', null, s6); linkBtn(u.oneLine.slice(0, 70) + '…', p, () => navigate('wall')); el('span', 'rr-muted', ` ${u.date}`, p); } }
    const cmpRow = el('div', 'rr-actions', null, s6);
    btn('与 7/8 比较', cmpRow, () => { state.compare.a = a.id; state.compare.b = a.id === 'archive:oai-family-003' ? 'archive:oai-family-384' : 'archive:oai-family-003'; state.wall.mapMode = 'compare'; navigate('wall'); }, 'rr-btn rr-small');
    btn('与 Alpöge 比较', cmpRow, () => { state.compare.a = a.id; state.compare.b = a.id === 'archive:alpoge-rh' ? 'archive:oai-family-384' : 'archive:alpoge-rh'; state.wall.mapMode = 'compare'; navigate('wall'); }, 'rr-btn rr-small');
  }

  // ── catalog detail ──
  function renderCatalog(root, ctx) {
    const { data } = ctx;
    const it = catalogAll(ctx.catalog).find(x => x.id === state.catalogId);
    const wrap = el('div', 'rr-body', null, root);
    if (!it) { el('p', 'rr-muted', '找不到这项资料。', wrap); return; }
    const head = el('section', 'rr-archive-head', null, wrap);
    const top = el('div', 'rr-update-top', null, head); badge(it.kind, top); if (it.meta && it.meta.level) badge(ctx.archives.LEVEL_LABELS[it.meta.level] || it.meta.level, top);
    el('h1', 'rr-h1', it.title, head);
    if (it.subtitle) el('p', 'rr-lead', it.subtitle, head);
    el('p', '', it.summary || '', head);
    el('p', 'rr-muted', '来源与归属：' + (it.attribution || '（未提供）'), head);
    const acts = el('div', 'rr-actions', null, head);
    if (it.url) { const a = el('a', 'rr-btn rr-primary', '打开外部链接 ↗', acts); a.href = it.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    btn('复制引用', acts, () => copyText(ctx, citationForCatalog(it), '已复制引用'), 'rr-btn rr-small');
    btn('复制 BibTeX', acts, () => copyText(ctx, bibtexForCatalog(it), '已复制 BibTeX'), 'rr-btn rr-small');
    btn('放入资料夹', acts, () => ctx.dossier && ctx.dossier.add({ type: 'note', title: it.title, source: it.attribution || it.url || it.id, summary: it.summary || it.subtitle || '', params: { catalogId: it.id }, evidenceStatus: ['published'] }), 'rr-btn rr-small');
    if (it.meta && it.meta.tags && it.meta.tags.length) { const tags = el('div', 'rr-node-row', null, head); it.meta.tags.forEach(t => badge(t, tags)); }
    const text = catalogEntryText(it, data);
    if (text) {
      const sec = el('section', 'rr-section', null, wrap);
      el('h2', 'rr-h2', '正文（离线内嵌）', sec);
      const pre = el('pre', 'rr-doc-text', text, sec);
    }
    const sec2 = el('section', 'rr-section', null, wrap);
    el('h2', 'rr-h2', '相关的档案与工具', sec2);
    const relArch = ctx.archives.archives.filter(a => (a.sourceIds || []).some(sid => (ctx.archives.source(sid)?.title || '').includes(it.title.slice(0, 8))));
    const row = el('div', 'rr-actions', null, sec2);
    for (const a of relArch.slice(0, 4)) btn('打开档案：' + a.title.slice(0, 24) + '…', row, () => navigate('archive', { archiveId: a.id }), 'rr-btn rr-small');
    if (!relArch.length) el('p', 'rr-muted', '书架和档案会随资料更新；可回到书架按分类查看。', sec2);
  }

  // ── screen ──
  function buildEditedStoryboard(sb, st, archives) {
    const base = st.edited && st.edited.baseId === sb.id ? st.edited : null;
    let shots = base ? base.shots.map(s => ({ ...s })) : sb.shots.map(s => ({ ...s }));
    // focus filter
    if (st.focus && st.focus !== 'all') {
      const match = shot => {
        const ref = shot.sourceRef || '';
        if (st.focus === 'statement') return /theorem|abstract|section:1$|zeros-on-line/.test(ref) || shot.visual.type === 'zeros-on-line';
        if (st.focus === 'scope') return /corollary|section:1\.2|claim-scope/.test(ref) || shot.visual.type === 'claim-scope-compare';
        if (st.focus === 'evidence' || st.focus === 'verification') return /doc:|lean:|mit|lean-blog|proof-relations/.test(ref) || shot.visual.type === 'proof-relations';
        return true;
      };
      const filtered = shots.filter(match);
      if (filtered.length >= 2) shots = filtered;
    }
    // duration scaling
    const target = Number(st.duration) || 0;
    if (target > 0) {
      const cur = shots.reduce((a, s) => a + Number(s.duration || 5), 0);
      const k = target / cur;
      shots = shots.map(s => ({ ...s, duration: Math.max(2, Math.round(Number(s.duration || 5) * k * 10) / 10) }));
    }
    return { ...sb, language: st.language, difficulty: st.difficulty, focus: st.focus === 'all' ? sb.focus : [st.focus], shots };
  }
  function renderScreen(root, ctx) {
    const { archives, dossier } = ctx;
    const wrap = el('div', 'rr-body', null, root);
    el('h1', 'rr-h1', '放映角', wrap);
    el('p', 'rr-lead', '把难懂的研究变成能看懂的内容：先选档案与深度，再调整时长、难度、语言和重点；先看并修改解读稿与分镜，再预览或生成。', wrap);
    if (playerInstance) { playerInstance.destroy(); playerInstance = null; }
    const st = state.screen;
    const pick = el('div', 'rr-form', null, wrap);
    const selWrap = el('label', 'rr-field', null, pick); el('span', '', '选择档案', selWrap);
    const sel = el('select', 'rr-select', null, selWrap);
    for (const a of archives.archives) { const o = el('option', '', a.title + (a.storyboardId ? '' : '（无现成短片）'), sel); o.value = a.id; if (a.id === st.archiveId) o.selected = true; }
    sel.addEventListener('change', () => { st.archiveId = sel.value; st.edited = null; st.draft = null; st.draftError = ''; render(); });
    const a = archives.archive(st.archiveId) || archives.archives[0];
    if (!a) return;
    // depth tabs
    const depthTabs = el('div', 'rr-tabs', null, wrap);
    for (const [id, label] of DEPTHS) { const b = btn(label, depthTabs, () => { st.depth = id; render(); }, 'rr-tab'); b.setAttribute('aria-pressed', String(st.depth === id)); }
    // depth: non-film content
    if (st.depth !== 'film') {
      const box = el('section', 'rr-interp rr-section', null, wrap);
      const itp = a.interpretations;
      if (st.depth === 'oneLine') el('p', 'rr-interp-big', itp.oneLine, box);
      else if (st.depth === 'threeMinute') { const ol = el('ol', 'rr-three', null, box); itp.threeMinute.forEach(p => el('li', '', p, ol)); }
      else if (st.depth === 'closeReading') { for (const cr of itp.closeReading) { const info = archives.refInfo(cr.ref); const card = el('article', 'rr-cr', null, box); el('strong', '', (info.source ? info.source.title : '') + (info.anchorLabel ? ' · ' + info.anchorLabel : ''), card); el('p', '', cr.plain, card); el('p', 'rr-cr-meta', '术语：' + (cr.terms || []).join('、') + ' ｜ 前置：' + cr.prereq, card); if (cr.notFullyRead) badge('正文未逐段核读', card, 'warn'); } }
      else if (st.depth === 'structure') { const s = itp.structure; el('h3', 'rr-h3', '前提', box); el('ul', 'rr-changes', box).append(...s.premises.map(p => el('li', '', p))); el('h3', 'rr-h3', '关键步骤', box); const ol = el('ol', 'rr-steps', null, box); s.steps.forEach(x => { const li = el('li', '', null, ol); el('span', '', x.text, li); badge(x.verified ? '已核实' : '未核实（本项目）', li, x.verified ? 'ok' : 'warn'); }); el('h3', 'rr-h3', '结论', box); el('p', '', s.conclusion, box); el('h3', 'rr-h3', '明确未核实', box); const ul = el('ul', 'rr-changes', null, box); s.unverified.forEach(u => el('li', '', u, ul)); }
      const acts = el('div', 'rr-actions', null, box);
      btn('去档案看完整解读与来源 →', acts, () => navigate('archive', { archiveId: a.id }), 'rr-btn');
      btn('打开讲解短片 →', acts, () => { st.depth = 'film'; render(); }, 'rr-btn rr-primary');
      return;
    }
    // film depth
    const sb = a.storyboardId ? archives.storyboard(a.storyboardId) : null;
    const controls = el('section', 'rr-section rr-screen-controls', null, wrap);
    el('h2', 'rr-h2', sb ? '讲解短片：' + sb.title : '还没有现成短片：生成 AI 分镜任务单', controls);
    const row = el('div', 'rr-form rr-screen-opts', null, controls);
    const mkSeg = (label, options, current, onPick) => { const w = el('div', 'rr-field', null, row); el('span', '', label, w); const g = el('div', 'rr-seg', null, w); for (const [v, t] of options) { const b = btn(t, g, () => { onPick(v); render(); }, 'rr-segbtn'); b.setAttribute('aria-pressed', String(String(current) === String(v))); } };
    mkSeg('语言', [['zh', '中文'], ['en', 'English']], st.language, v => { st.language = v; st.edited = null; });
    mkSeg('难度', [['beginner', '入门'], ['intermediate', '进阶'], ['research', '研究']], st.difficulty, v => { st.difficulty = v; });
    mkSeg('时长', [[0, '原长'], [60, '60 秒'], [75, '75 秒'], [90, '90 秒']], st.duration || 0, v => { st.duration = v ? Number(v) : null; st.edited = null; });
    mkSeg('重点', [['all', '全部'], ['statement', '陈述'], ['scope', '范围'], ['evidence', '证据'], ['verification', '核对']], st.focus, v => { st.focus = v; st.edited = null; });
    if (sb) {
      if (st.language === 'en' && sb.shots.some(s => !s.narrationEn)) el('p', 'rr-muted', '部分镜头没有英文旁白，播放时回退为中文；可在下方直接修改。', controls);
      const edited = buildEditedStoryboard(sb, st, archives);
      const total = edited.shots.reduce((x, s) => x + Number(s.duration || 0), 0);
      el('p', 'rr-readout', `当前分镜：${edited.shots.length} 镜，总时长约 ${Math.round(total)} 秒（${st.language === 'en' ? 'English' : '中文'} · ${archives.LEVEL_LABELS[st.difficulty]} · 重点 ${st.focus === 'all' ? '全部' : st.focus}）`, controls);
      // editor
      const edFold = el('details', 'rr-fold', null, controls); el('summary', '', '先看并修改解读稿与分镜', edFold);
      const shotEditors = [];
      for (const shot of edited.shots) {
        const box = el('div', 'rr-shot-edit', null, edFold);
        const h = el('div', 'rr-shot-edit-head', null, box); el('b', '', shot.id + ' · ' + (archives.refInfo(shot.sourceRef).anchorLabel || shot.sourceRef), h);
        const durIn = el('input', 'rr-num', null, h); durIn.type = 'number'; durIn.min = '2'; durIn.max = '120'; durIn.step = '0.5'; durIn.value = String(shot.duration); durIn.setAttribute('aria-label', shot.id + ' 时长（秒）'); el('span', 'rr-muted', ' 秒', h);
        const ta = el('textarea', 'rr-textarea', null, box); ta.rows = 2; ta.value = (st.language === 'en' && shot.narrationEn) ? shot.narrationEn : shot.narration; ta.setAttribute('aria-label', shot.id + ' 旁白');
        shotEditors.push({ shot, ta, durIn });
      }
      const editActs = el('div', 'rr-actions', null, edFold);
      btn('应用修改并预览', editActs, () => {
        const shots = shotEditors.map(({ shot, ta, durIn }) => ({ ...shot, duration: Math.max(2, Math.min(120, Number(durIn.value) || shot.duration)), ...(st.language === 'en' ? { narrationEn: ta.value } : { narration: ta.value }) }));
        st.edited = { baseId: sb.id, shots }; render();
      }, 'rr-btn rr-primary');
      btn('重置修改', editActs, () => { st.edited = null; render(); }, 'rr-btn rr-small');
      btn('下载分镜 JSON（供 MP4 命令使用）', editActs, () => downloadFile(ctx, `storyboard-${a.id.replace(/[^a-z0-9-]+/gi, '-')}.json`, JSON.stringify(edited, null, 2) + '\n', 'application/json'), 'rr-btn rr-small');
      // player
      const playerWrap = el('div', 'rr-player-wrap', null, controls);
      if (window.ResearchMedia) {
        playerInstance = window.ResearchMedia.createPlayer(playerWrap, {
          storyboard: edited, archives, zeros100: ctx.zeros100, language: st.language, math: window.ResearchTools && window.ResearchTools.math,
          onOpenSource: (ref, shot) => { state.closeReadingHighlight = ref; navigate('archive', { archiveId: a.id, depth: 'closeReading' }); }
        });
        el('p', 'rr-muted', '点击画面或“看当前出处”回到原文位置对应的逐段精读。离线可用；没有合适语音时仍可看字幕。', controls);
      }
      const acts = el('div', 'rr-actions', null, controls);
      btn('放入资料夹（短片/分镜）', acts, () => dossier && dossier.add({ type: 'film', title: '讲解短片：' + edited.title, source: '放映角 · ' + a.id, summary: `${edited.shots.length} 镜，约 ${Math.round(total)} 秒；${st.language === 'en' ? 'English' : '中文'}；${archives.LEVEL_LABELS[st.difficulty]}`, params: { archiveId: a.id, language: st.language, difficulty: st.difficulty, duration: Math.round(total), focus: st.focus }, evidenceStatus: a.evidenceStatus, archiveId: a.id, archiveVersion: a.version, data: edited }), 'rr-btn');
      const mp4Cmd = `node scripts/render-storyboard.mjs --storyboard storyboard-${a.id.replace(/[^a-z0-9-]+/gi, '-')}.json --out .local/video/family-384.mp4 --orientation landscape`;
      const cmdWrap = el('div', 'rr-cmd', null, controls); el('p', 'rr-eyebrow', '生成 MP4（本地命令，需 Node 与 ffmpeg；macOS 可用 say 合成旁白）', cmdWrap);
      el('pre', 'rr-code', mp4Cmd, cmdWrap);
      btn('复制 MP4 命令', cmdWrap, () => copyText(ctx, mp4Cmd, '已复制 MP4 命令'), 'rr-btn rr-small');
    }
    // AI task sheet (always available)
    const aiBox = el('section', 'rr-section', null, wrap);
    el('h2', 'rr-h2', 'AI 分镜任务单（返回格式约定）', aiBox);
    el('p', 'rr-muted', '对没有现成短片的新论文，复制任务单给 AI；把 AI 返回的 JSON 贴到下方导入。导入的分镜标为“AI 草稿，待核对”，不会自动进入正式档案。', aiBox);
    if (window.ResearchMedia) {
      const prompt = window.ResearchMedia.aiTaskSheet(a, archives, { language: st.language, duration: st.duration || sb?.targetDuration || 75, difficulty: st.difficulty, focus: st.focus === 'all' ? (a.storyboardId ? 'statement,scope,evidence' : 'statement,scope,evidence') : st.focus });
      const ta = el('textarea', 'rr-textarea rr-task-text', null, aiBox); ta.rows = 8; ta.value = st.taskText || prompt; ta.setAttribute('aria-label', 'AI 分镜任务单'); ta.addEventListener('input', () => { st.taskText = ta.value; });
      const rowA = el('div', 'rr-actions', null, aiBox);
      btn('复制任务单', rowA, () => copyText(ctx, ta.value, '已复制 AI 分镜任务单'), 'rr-btn rr-primary');
      const fileLabel = el('label', 'rr-file-btn', '导入分镜文件 JSON', rowA);
      const fi = el('input', '', null, fileLabel); fi.type = 'file'; fi.accept = 'application/json,.json'; fi.style.display = 'none';
      fi.addEventListener('change', async () => { const f = fi.files && fi.files[0]; if (!f) return; if (f.size > 256 * 1024) { ctx.notify('分镜文件过大（上限 256 KB）'); return; } const text = await f.text(); importDraft(text, ctx, st, a, archives, render); });
      const pasteWrap = el('div', 'rr-form', null, aiBox);
      const taPaste = el('textarea', 'rr-textarea', null, pasteWrap); taPaste.rows = 4; taPaste.placeholder = '把 AI 返回的分镜 JSON 贴在这里'; taPaste.value = st.draftText || ''; taPaste.setAttribute('aria-label', 'AI 返回的分镜 JSON'); taPaste.addEventListener('input', () => { st.draftText = taPaste.value; });
      btn('导入并预览（标为 AI 草稿，待核对）', pasteWrap, () => importDraft(taPaste.value, ctx, st, a, archives, render), 'rr-btn');
      if (st.draftError) el('p', 'rr-error', st.draftError, aiBox);
      if (st.draft) {
        const d = st.draft;
        const dBtn = el('div', 'rr-actions', null, aiBox);
        badge('AI 草稿，待核对', dBtn, 'warn');
        el('span', 'rr-muted', ` ${d.title} · ${d.shots.length} 镜 · ${Math.round(d.shots.reduce((x, s) => x + s.duration, 0))} 秒`, dBtn);
        const unknown = [...new Set(d.shots.map(s => s.sourceRef).filter(ref => { const info = archives.refInfo(ref); return !info.source || !(info.source.anchors || []).includes(info.anchor); }))];
        if (unknown.length) el('p', 'rr-warn', '以下出处不在已登记来源锚点中，需要人工核对：' + unknown.join('、'), aiBox);
        const dPlayerWrap = el('div', 'rr-player-wrap', null, aiBox);
        if (playerInstance) playerInstance.destroy();
        playerInstance = window.ResearchMedia.createPlayer(dPlayerWrap, { storyboard: d, archives, zeros100: ctx.zeros100, language: d.language, math: window.ResearchTools && window.ResearchTools.math, onOpenSource: ref => { state.closeReadingHighlight = ref; navigate('archive', { archiveId: a.id, depth: 'closeReading' }); } });
        btn('把 AI 草稿分镜放入资料夹', aiBox, () => dossier && dossier.add({ type: 'film', title: 'AI 草稿，待核对：' + d.title, source: '放映角 · AI 导入', summary: `${d.shots.length} 镜；AI 草稿，待核对`, params: { archiveId: a.id }, evidenceStatus: ['project-not-run'], archiveId: a.id, archiveVersion: a.version, data: d }), 'rr-btn');
        btn('清除 AI 草稿', aiBox, () => { st.draft = null; st.draftText = ''; render(); }, 'rr-btn rr-small');
      }
    }
    // Open-Science film
    const osBox = el('section', 'rr-section', null, wrap);
    el('h2', 'rr-h2', 'Open-Science 研究影片', osBox);
    const steps = window.ResearchMedia ? window.ResearchMedia.openScienceFilmSteps() : [];
    const ol = el('ol', 'rr-steps', null, osBox); steps.forEach(s => el('li', '', s, ol));
    if (ctx.filmSupported) btn('在宿主中打开研究影片入口', osBox, () => ctx.openFilm && ctx.openFilm(a.id), 'rr-btn rr-primary');
    else el('p', 'rr-muted', '当前宿主未声明支持研究影片能力，因此不显示可点击按钮。', osBox);
  }
  function importDraft(text, ctx, st, a, archives, rerender) {
    if (!window.ResearchMedia) return;
    try {
      const draft = window.ResearchMedia.parseStoryboardJSON(text);
      st.draft = draft; st.draftError = ''; st.draftText = text; ctx.notify && ctx.notify('已导入分镜：AI 草稿，待核对'); rerender();
    } catch (e) { st.draftError = '分镜校验失败：' + (e && e.message || e); st.draft = null; rerender(); }
  }

  // ── bench ──
  function renderBench(root, ctx) {
    const wrap = el('div', 'rr-body', null, root);
    el('h1', 'rr-h1', '工具台', wrap);
    el('p', 'rr-lead', '五件工具都能离线计算、取消、导出数据与图片、放入资料夹，并生成真实可运行的 Python 命令。浏览器重算不替代证明。', wrap);
    const tabs = el('div', 'rr-tabs', null, wrap);
    const meta = window.ResearchTools ? window.ResearchTools.TOOL_META : {};
    for (const id of ['zero-calculator', 'zeta-viewer', 'prime-zero-workbench', 'spacing-stats', 'data-table']) {
      const b = btn((meta[id] ? meta[id].title : id), tabs, () => { state.bench.tool = id; render(); }, 'rr-tab'); b.setAttribute('aria-current', String(state.bench.tool === id)); b.setAttribute('aria-pressed', String(state.bench.tool === id));
    }
    const toolMount = el('section', 'rr-tool-mount', null, wrap);
    if (window.ResearchTools) {
      const runs = (ctx.data.studies || []).flatMap(s => (s.runs || []).map((r, i) => ({ id: r.id, n: r.parameters?.n ?? r.rows?.[0]?.n ?? 0, label: (r.parameters?.n === 20 ? 'N20' : r.parameters?.n === 40 ? 'N40' : r.id), rows: r.rows || [] })));
      window.ResearchTools.render(toolMount, state.bench.tool, {
        zeros100: ctx.zeros100, primes: ctx.primes, runs, dossier: ctx.dossier, copy: ctx.copy, download: ctx.download, notify: ctx.notify, forceNoWorker: ctx.forceNoWorker,
        openTool: id => { state.bench.tool = id; render(); }
      });
    } else el('p', 'rr-muted', '工具台模块未加载。', toolMount);
  }

  // ── desk ──
  function renderDesk(root, ctx) {
    const { archives, dossier } = ctx;
    const wrap = el('div', 'rr-body', null, root);
    el('h1', 'rr-h1', '书桌', wrap);
    el('p', 'rr-lead', '收纳档案、原文摘录、解读、短片、图表、计算结果和笔记；每项自动保留来源、参数、时间和证据状态。默认只保存在本机。', wrap);
    if (!dossier) { el('p', 'rr-muted', '资料夹模块未加载。', wrap); return; }
    const status = el('p', 'rr-muted', dossier.isPersistent() ? '本机存储：可用（只保存在这台设备的浏览器里）' : '本机存储不可用：资料只在本次会话保留，仍可使用和导出。', wrap);
    const qWrap = el('div', 'rr-form', null, wrap); const qLabel = el('label', 'rr-field rr-field-wide', null, qWrap); el('span', '', '我的问题（会写进 AI 简报）', qLabel);
    const qTa = el('textarea', 'rr-textarea', null, qLabel); qTa.rows = 2; qTa.value = dossier.getQuestion(); qTa.placeholder = '例如：Family 384 的 Lean 形式化到底覆盖哪些定理？我该如何独立核对？'; qTa.addEventListener('input', () => dossier.setQuestion(qTa.value));
    const tabs = el('div', 'rr-tabs', null, wrap);
    for (const [id, label] of [['items', `资料夹（${dossier.count()}）`], ['brief', 'AI 研究简报']]) { const b = btn(label, tabs, () => { state.desk.tab = id; render(); }, 'rr-tab'); b.setAttribute('aria-pressed', String(state.desk.tab === id)); }
    if (state.desk.tab === 'items') {
      const changes = archives ? dossier.changes(archives) : [];
      const sec = el('section', 'rr-section', null, wrap);
      const addRow = el('div', 'rr-form', null, sec);
      const nTitle = el('input', 'rr-input', null, addRow); nTitle.type = 'text'; nTitle.placeholder = '笔记标题'; nTitle.value = state.desk.noteTitle; nTitle.addEventListener('input', () => { state.desk.noteTitle = nTitle.value; });
      const nBody = el('textarea', 'rr-textarea', null, addRow); nBody.rows = 2; nBody.placeholder = '写一条笔记（会自动记录时间）'; nBody.value = state.desk.noteText; nBody.addEventListener('input', () => { state.desk.noteText = nBody.value; });
      btn('添加笔记', addRow, () => { const text = (state.desk.noteText || '').trim(); if (!text) { ctx.notify && ctx.notify('先写点内容'); return; } dossier.add({ type: 'note', title: (state.desk.noteTitle || text.slice(0, 24)).slice(0, 80), source: '书桌 · 我的笔记', summary: text, evidenceStatus: ['project-run'] }); state.desk.noteText = ''; state.desk.noteTitle = ''; render(); }, 'rr-btn rr-primary');
      const list = dossier.list();
      if (!list.length) el('p', 'rr-muted', '资料夹还是空的：从档案、短片、工具结果或笔记加入。', sec);
      for (const it of list) {
        const card = el('article', 'rr-desk-item', null, sec);
        const top = el('div', 'rr-update-top', null, card); badge(it.type, top); evidenceBadges(top, it.evidenceStatus, archives); el('span', 'rr-dates', `收录 ${it.createdAt.slice(0, 16).replace('T', ' ')}${it.archiveId ? ' · 档案版本 ' + (it.archiveVersion || '未记录') : ''}`, top);
        el('h3', '', it.title, card);
        if (it.source) el('p', 'rr-muted', '来源：' + it.source, card);
        if (it.params) el('p', 'rr-muted', '参数：' + JSON.stringify(it.params), card);
        if (it.summary) el('p', '', it.summary, card);
        if (it.note) el('p', 'rr-muted', '笔记：' + it.note, card);
        const ch = changes.find(c => c.item.id === it.id);
        if (ch) {
          const warn = el('div', 'rr-version-warn', null, card);
          el('span', '', `档案有新版本：${ch.from} → ${ch.to}（旧条目保留原版本，未静默替换）`, warn);
          btn('查看新版本', warn, () => navigate('archive', { archiveId: ch.archive.id }), 'rr-btn rr-small');
          btn('标记已看新版本', warn, () => { dossier.markCurrent(it.id, archives); render(); }, 'rr-btn rr-small');
        }
        const acts = el('div', 'rr-actions', null, card);
        if (it.archiveId && archives && archives.archive(it.archiveId)) btn('重新打开档案', acts, () => navigate('archive', { archiveId: it.archiveId }), 'rr-btn rr-small');
        if (it.type === 'result' || it.type === 'chart') btn('重新打开工具', acts, () => { if (it.params) { if ('sigma' in it.params) { window.ResearchTools?.setParams('zeta-viewer', it.params); state.bench.tool = 'zeta-viewer'; } else if ('first' in it.params) { window.ResearchTools?.setParams('spacing-stats', it.params); state.bench.tool = 'spacing-stats'; } else if ('maxX' in it.params) { window.ResearchTools?.setParams('prime-zero-workbench', it.params); state.bench.tool = 'prime-zero-workbench'; } else if ('mode' in it.params) { window.ResearchTools?.setParams('zero-calculator', it.params); state.bench.tool = 'zero-calculator'; } } navigate('bench'); }, 'rr-btn rr-small');
        if (it.type === 'film' && it.data) btn('重新打开短片', acts, () => { state.screen.archiveId = it.archiveId || state.screen.archiveId; state.screen.draft = it.data.aiDraft ? it.data : null; state.screen.depth = 'film'; navigate('screen'); }, 'rr-btn rr-small');
        if (it.data) btn('导出数据文件', acts, () => downloadFile(ctx, `dossier-item-${it.id}.json`, JSON.stringify({ title: it.title, source: it.source, params: it.params, createdAt: it.createdAt, evidenceStatus: it.evidenceStatus, data: it.data }, null, 2) + '\n', 'application/json'), 'rr-btn rr-small');
        btn('移除', acts, () => { dossier.remove(it.id); render(); }, 'rr-btn rr-small');
      }
      const exp = el('div', 'rr-actions', null, sec);
      btn('导出 Markdown', exp, () => downloadFile(ctx, 'my-research-dossier.md', dossier.exportMarkdown(), 'text/markdown'), 'rr-btn');
      btn('导出 JSON', exp, () => downloadFile(ctx, 'my-research-dossier.json', dossier.exportJSON(), 'application/json'), 'rr-btn');
      btn('导出数据文件', exp, () => downloadFile(ctx, 'my-research-data.json', dossier.exportData(), 'application/json'), 'rr-btn');
      const impLabel = el('label', 'rr-file-btn', '导入资料夹 JSON', exp);
      const impInput = el('input', '', null, impLabel); impInput.type = 'file'; impInput.accept = 'application/json,.json'; impInput.style.display = 'none';
      impInput.addEventListener('change', async () => { const f = impInput.files && impInput.files[0]; if (!f) return; if (f.size > 512 * 1024) { ctx.notify('资料夹文件过大（上限 512 KB）'); return; } try { const obj = JSON.parse(await f.text()); if (!obj || !Array.isArray(obj.items)) throw new Error('缺少 items'); let n = 0; for (const it of obj.items.slice(0, 300)) { if (it && typeof it.title === 'string') { dossier.add(it); n++; } } if (typeof obj.question === 'string') dossier.setQuestion(obj.question); ctx.notify(`已导入 ${n} 项`); render(); } catch (e) { ctx.notify('导入失败：' + e.message); } });
      if (!state.desk.confirmClear) btn('清空资料夹', exp, () => { state.desk.confirmClear = true; render(); }, 'rr-btn rr-small rr-danger');
      else { btn('确认清空（不可恢复）', exp, () => { dossier.clear(); state.desk.confirmClear = false; render(); }, 'rr-btn rr-small rr-danger'); btn('取消', exp, () => { state.desk.confirmClear = false; render(); }, 'rr-btn rr-small'); }
    } else {
      const sec = el('section', 'rr-section', null, wrap);
      el('h2', 'rr-h2', '一键生成 AI 研究简报', sec);
      el('p', 'rr-muted', '简报包含：我的问题、已选资料、已有结果、待查问题和不能越过的结论边界。你可以先编辑再复制。', sec);
      const ta = el('textarea', 'rr-textarea rr-brief', null, sec); ta.rows = 16;
      if (!state.desk.briefDirty || !state.desk.briefText) { state.desk.briefText = dossier.generateBrief(archives); state.desk.briefDirty = false; }
      ta.value = state.desk.briefText; ta.setAttribute('aria-label', 'AI 研究简报（可编辑）');
      ta.addEventListener('input', () => { state.desk.briefText = ta.value; state.desk.briefDirty = true; });
      const acts = el('div', 'rr-actions', null, sec);
      btn('复制简报', acts, () => copyText(ctx, ta.value, '已复制 AI 研究简报'), 'rr-btn rr-primary');
      btn('重新生成（覆盖编辑）', acts, () => { state.desk.briefText = dossier.generateBrief(archives); state.desk.briefDirty = false; render(); }, 'rr-btn rr-small');
      btn('下载 Markdown', acts, () => downloadFile(ctx, 'ai-research-brief.md', ta.value, 'text/markdown'), 'rr-btn rr-small');
    }
  }

  // ── render dispatcher ──
  function render() {
    if (!active) return;
    const { container, ctx } = active;
    const prevTop = container.scrollTop || 0;
    if (playerInstance) { try { playerInstance.destroy(); } catch {} playerInstance = null; }
    container.replaceChildren();
    const archives = ctx.archives;
    if (!archives) { el('p', 'rr-error', '研究档案数据未加载。', container); return; }
    renderHeader(container, ctx);
    const main = el('main', 'rr-main', null, container);
    if (state.view === 'home') renderHome(main, ctx);
    else if (state.view === 'wall') renderWall(main, ctx);
    else if (state.view === 'shelf') renderShelf(main, ctx);
    else if (state.view === 'archive') renderArchive(main, ctx);
    else if (state.view === 'catalog') renderCatalog(main, ctx);
    else if (state.view === 'search') renderSearchView(main, ctx);
    else if (state.view === 'screen') renderScreen(main, ctx);
    else if (state.view === 'bench') renderBench(main, ctx);
    else if (state.view === 'desk') renderDesk(main, ctx);
    else renderHome(main, ctx);
    container.dataset.view = state.view;
    if (state.view !== 'search') searchOnlyUpdater = null;
    try { container.scrollTop = prevTop; } catch {}
  }

  function mount(container, ctx) {
    if (active && active.container === container) { active.ctx = { ...active.ctx, ...ctx }; render(); return apiFor(container); }
    if (active && active.container !== container) { saveScroll(); if (playerInstance) { playerInstance.destroy(); playerInstance = null; } }
    active = { container, ctx: { ...ctx } };
    render();
    if (container._rrScroll) { /* noop */ }
    const y = state.scroll[scrollKey()] || 0;
    requestAnimationFrame(() => { try { container.scrollTop = y; } catch {} });
    return apiFor(container);
  }
  function apiFor(container) {
    return {
      render, openArchive: id => { if (!active || active.container !== container) return; navigate('archive', { archiveId: id }); }, openView: v => { if (VIEWS.includes(v)) navigate(v); }, openTool: id => navigate('bench', { tool: id }), openSourceRef: (ref, archiveId) => { state.closeReadingHighlight = ref; state.screen.depth = 'closeReading'; if (archiveId) navigate('archive', { archiveId, depth: 'closeReading' }); else navigate('shelf'); }, getState: () => ({ view: state.view, archiveId: state.archiveId, query: state.query, bench: state.bench.tool, screen: { ...state.screen, edited: state.screen.edited ? true : null, draft: state.screen.draft ? true : null } }) };
  }

  const api = Object.freeze({ mount, navigate, state, VIEWS, VIEW_META });
  if (typeof window !== 'undefined') window.ResearchRoom = api;
  if (typeof globalThis !== 'undefined') globalThis.ResearchRoom = api;
})();
