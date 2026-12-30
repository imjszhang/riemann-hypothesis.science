/* Presentation Core Runtime (Layer 2) + Built-in Editorial Presentation Driver (Layer 3).
 * Consumes presentation-agnostic semantic data.catalog (deliverables + references) via HostBridge
 * and renders through pluggable Presentation Drivers (Classroom 3D / Editorial 2D / future themes). */
(() => {
  'use strict';
  const i18n = window.ClassroomI18n;
  const { t: uiText } = i18n;
  const embeddedData = JSON.parse(document.getElementById('presentation-data').textContent);
  i18n.bindCatalog(embeddedData);
  const $ = id => document.getElementById(id);

  function findMediaScript(mediaId) {
    if (!mediaId) return null;
    for (const el of document.querySelectorAll('script[type="application/x-media-gzip"]')) {
      if (el.dataset.mediaId === mediaId) return el;
    }
    return null;
  }

  async function decodeGzipBase64(b64) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error(uiText('app.noGzip'));
    }
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const ds = new DecompressionStream('gzip');
    const stream = new Response(bytes).body.pipeThrough(ds);
    return new Response(stream).text();
  }

  const bridgeFactory = window.PresentationHostBridge;
  const host = bridgeFactory.createStandaloneHostBridge({
    data: embeddedData,
    findMediaScript,
    decodeGzipBase64
  });

  const data = host.getData() || embeddedData;
  const explorable = window.RiemannExplorable || null;

  const catalog = data.catalog || { deliverables: [], references: [] };
  const allItems = [...catalog.deliverables, ...catalog.references];
  const itemById = new Map(allItems.map(item => [item.id, item]));
  const studyById = new Map((data.studies || []).map(s => [s.id, s]));

  const diagnostics = {
    hostId: host.id,
    hostVersion: host.version,
    capabilities: { ...host.capabilities },
    activePresentation: null,
    activeSection: 'workspace',
    availablePresentations: ['classroom', 'editorial'],
    deliverableCount: catalog.deliverables.length,
    referenceCount: catalog.references.length,
    activeItemId: null,
    drawerMode: null,
    drawerTab: 'content',
    studyId: null,

    n: null,
    rows: 0,
    figures: 0,
    chapterId: null,
    readingMode: false,
    tourActive: false,
    tourStep: 0,
    scene: null,
    errors: []
  };
  window.presentationDiagnostics = diagnostics;

  const add = (tag, text, parent, className) => {
    const el = document.createElement(tag);
    if (text !== null && text !== undefined) el.textContent = String(text);
    if (className) el.className = className;
    parent?.append(el);
    return el;
  };
  const button = (label, parent, fn, className) => {
    const b = add('button', label, parent, className);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  };

  const resourceMeta = id => host.getResourceMeta(id) || data.resources?.[id] || null;
  const resPath = id => resourceMeta(id)?.storagePath ?? resourceMeta(id)?.path ?? id;
  function applyImageResource(img, resourceId) {
    const syncUrl = host.getAssetUrlSync(resourceId);
    if (syncUrl) { img.src = syncUrl; return; }
    const pass = renderPassToken;
    host.getAssetUrl(resourceId).then(url => {
      if (pass === renderPassToken && url && img.isConnected) img.src = url;
    }).catch(() => {});
  }
  function applyTextResource(resourceId, targetEl, onText, onEmpty) {
    const syncText = host.readTextSync(resourceId);
    if (syncText !== null && syncText !== undefined) { onText(syncText); return; }
    if (!host.capabilities.readResource) { onEmpty?.(); return; }
    const pass = renderPassToken;
    host.readText(resourceId).then(text => {
      if (pass !== renderPassToken || !targetEl.isConnected) return;
      if (text !== null && text !== undefined) onText(text);
      else onEmpty?.();
    }).catch(() => { if (pass === renderPassToken && targetEl.isConnected) onEmpty?.(); });
  }

  const shortTime = iso => {
    if (!iso) return uiText('app.noTime');
    const m = String(iso).match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
    return m ? `${m[1]} ${m[2]} UTC` : String(iso);
  };
  const kindLabels = uiText => ({
    'study-narrative': uiText('app.story'),
    experiment: uiText('app.experiment'),
    gallery: uiText('app.model'),
    document: uiText('app.document'),
    'proof-reader': uiText('app.proof'),

    'html-video': uiText('app.htmlVideo'),
    'course-video': uiText('app.course'),
    guide: uiText('app.guide'),
    book: uiText('app.book'),
    literature: uiText('app.paper'),
    knowledge: uiText('app.knowledge'),
    'source-snapshot': uiText('app.snapshot')
  });
  const KIND_LABELS = i18n.table(() => kindLabels(uiText));
  const KIND_ALIASES = i18n.locales.map(lang => kindLabels(key => i18n.forLocale(lang, key)));
  const LEVEL_LABELS = window.ClassroomI18n.table(() => ({
    beginner: uiText('app.beginner'),
    intermediate: uiText('app.intermediate'),
    research: uiText('app.advanced')
  }));
  const addLevelBadge = (item, parent) => {
    const lv = item?.meta?.level;
    if (!lv || !LEVEL_LABELS[lv]) return;
    add('span', LEVEL_LABELS[lv], parent, `badge is-level-${lv}`);
  };
  const renderLearningMetadata = (item, parent) => {
    const meta = item?.meta || {};
    if (meta.prerequisite || meta.howToUse) {
      const box = add('div', null, parent, 'guide-callout');
      if (meta.prerequisite) {
        const p1 = add('div', null, box);
        add('strong', uiText('app.background'), p1);
        p1.append(document.createTextNode(meta.prerequisite));
      }
      if (meta.howToUse) {
        const p2 = add('div', null, box);
        if (meta.prerequisite) p2.style.marginTop = '4px';
        add('strong', uiText('app.use'), p2);
        p2.append(document.createTextNode(meta.howToUse));
      }
    }
  };
  const shortDeckName = s => s.title;
  const PRIMARY_SECTIONS = ['workspace', 'topic', 'continue'];
  const VALID_SECTIONS = new Set(PRIMARY_SECTIONS);
  const VALID_DIR_FILTERS = new Set(['all', 'workspace', 'topic', 'continue', 'provenance']);
  const SECTION_LABELS = window.ClassroomI18n.table(() => ({
    workspace: uiText('app.lab'),
    topic: uiText('app.context'),
    continue: uiText('app.explore'),
    provenance: uiText('app.sources')
  }));
  const BOARD_ALIASES = {
    intro: 'topic-overview',
    story: 'classroom-story',
    workspace: 'classroom-story',
    topic: 'topic-overview',
    continue: 'continue-overview'
  };
  const itemSection = item => {
    const explicit = item?.meta?.section;
    if (explicit && ['workspace', 'topic', 'continue', 'provenance'].includes(explicit)) return explicit;
    if (item?.category === 'deliverable') return 'workspace';
    if (item?.kind === 'source-snapshot') return 'provenance';
    return 'topic';
  };
  const groupWorkspaceItems = items => items.length ? [{ key: 'reading', title: uiText('app.topic'), items }] : [];

  const groupTopicItems = items => {
    const buckets = [
      { key: 'topic-guides', title: uiText('app.topicGuide'), note: uiText('app.offlineOverview'), items: [] },
      { key: 'topic-lit', title: uiText('app.primary'), note: uiText('app.credits'), items: [] },
      { key: 'topic-courses-books', title: uiText('app.booksCourses'), note: uiText('app.externalBooks'), items: [] },
      { key: 'topic-other', title: uiText('app.other'), note: '', items: [] }
    ];
    for (const item of items) {
      if (item.kind === 'guide') buckets[0].items.push(item);
      else if (item.kind === 'literature') buckets[1].items.push(item);
      else if (item.kind === 'book' || item.kind === 'course-video') buckets[2].items.push(item);
      else buckets[3].items.push(item);
    }
    return buckets.filter(b => b.items.length);
  };
  const groupProvenanceItems = items => {
    const buckets = [
      { key: 'prov-docs', title: uiText('app.scope'), note: uiText('app.scopeGuide'), items: [] },
      { key: 'prov-snapshots', title: uiText('app.referenceLinks'), note: uiText('app.externalDocs'), items: [] }
    ];
    for (const item of items) {
      if (item.kind === 'knowledge' || item.kind === 'guide') buckets[0].items.push(item);
      else buckets[1].items.push(item);
    }
    return buckets.filter(b => b.items.length);
  };

  const pickFirstItemId = (...ids) => ids.find(id => id && itemById.has(id)) || allItems[0]?.id || null;
  function buildSectionDecks() {
    if (!itemById.has('guide:beginner-start')) return new Map();

    const map = new Map();
    const blankBoard = id => ({ id, layout: 'blank', clickable: false });
    map.set('workspace-overview', {
      id: 'workspace-overview',
      kind: 'section-deck',
      section: 'workspace',
      title: uiText('app.overview'),
      chapters: [
        blankBoard('ws:blank-l'),
        {
          id: 'ws:hero',
          layout: 'hero',
          clickable: false,
          eyebrow: uiText('common.title'),
          title: uiText('app.gallery'),
          subtitle: uiText('app.tourSummary')
        },
        blankBoard('ws:blank-r'),
        {
          id: 'ws:openai',
          layout: 'choice',
          slotLabel: '01',
          tag: uiText('app.lab'),
          category: 'workspace',
          title: uiText('app.spacing'),
          subtitle: uiText('app.spacingQuestion'),
          actionLabel: uiText('app.compare'),
          hoverHint: uiText('app.distribution'),
          targetAction: 'labs',
          targetItemId: 'lab:zero-repulsion'

        },
        {
          id: 'ws:zeros',
          layout: 'choice',
          slotLabel: '02',
          tag: uiText('app.data'),
          category: 'workspace',
          title: uiText('app.first100'),
          subtitle: uiText('app.table'),
          actionLabel: uiText('app.view'),
          hoverHint: uiText('app.browse'),
          targetAction: 'board',
          targetItemId: 'lab:zero-table'
        },
        {
          id: 'ws:guide',
          layout: 'choice',
          slotLabel: '03',
          tag: uiText('app.startGuide'),
          category: 'workspace',
          title: uiText('app.map'),
          subtitle: uiText('app.mapSummary'),
          actionLabel: uiText('app.startReading'),
          hoverHint: uiText('app.mapHint'),
          targetAction: 'board',
          targetItemId: pickFirstItemId('guide:beginner-start')
        }
      ]
    });

    map.set('topic-overview', {
      id: 'topic-overview',
      kind: 'section-deck',
      section: 'topic',
      title: uiText('app.topicBackground'),
      chapters: [
        blankBoard('topic:blank-l'),
        {
          id: 'topic:hero',
          layout: 'hero',
          clickable: false,
          eyebrow: uiText('app.topicLabel'),
          title: uiText('app.question'),
          subtitle: uiText('app.independent')
        },
        blankBoard('topic:blank-r'),
        {
          id: 'topic:primes',
          layout: 'choice',
          slotLabel: '01',
          tag: uiText('app.interact'),
          category: 'topic',
          title: uiText('app.waveLab'),
          subtitle: uiText('app.waveSummary'),
          actionLabel: uiText('app.try'),
          hoverHint: uiText('app.waveHint'),
          targetAction: 'board',
          introWidget: 'prime-wave',
          targetItemId: pickFirstItemId('guide:beginner-start')
        },
        {
          id: 'topic:strip',
          layout: 'choice',
          slotLabel: '02',
          tag: uiText('app.scale'),
          category: 'topic',
          title: uiText('app.scaleTitle'),
          subtitle: uiText('app.timelineSummary'),
          actionLabel: uiText('app.showScale'),
          hoverHint: uiText('app.scaleHint'),
          targetAction: 'board',
          introWidget: 'timeline',
          targetItemId: pickFirstItemId('guide:beginner-start', 'kb:source-guide')
        },
        {
          id: 'topic:library',
          layout: 'choice',
          slotLabel: '03',
          tag: uiText('app.reading'),
          category: 'topic',
          title: uiText('app.readingTitle'),
          subtitle: uiText('app.readingSummary', allItems.filter(x => itemSection(x) === 'topic').length),
          actionLabel: uiText('app.list'),
          hoverHint: uiText('app.levels'),
          targetAction: 'directory',
          dirFilter: 'topic',
          dirLevel: 'all'
        }
      ]
    });

    map.set('continue-overview', {
      id: 'continue-overview',
      kind: 'section-deck',
      section: 'continue',
      title: uiText('app.handsOn'),
      chapters: [
        blankBoard('cont:blank-l'),
        {
          id: 'cont:hero',
          layout: 'hero',
          clickable: false,
          eyebrow: uiText('app.continueLabel'),
          title: uiText('app.continue'),
          subtitle: uiText('app.nextIdeas')
        },
        blankBoard('cont:blank-r'),
        {
          id: 'cont:flow',
          layout: 'choice',
          slotLabel: '01',
          tag: uiText('app.startGuide'),
          category: 'continue',
          title: uiText('app.map'),
          subtitle: uiText('app.tour'),
          actionLabel: uiText('app.startReading'),
          hoverHint: uiText('app.tourTime'),
          targetAction: 'board',
          targetItemId: pickFirstItemId('guide:beginner-start')
        },
        {
          id: 'cont:templates',
          layout: 'choice',
          slotLabel: '02',
          tag: uiText('app.books'),
          category: 'continue',
          title: uiText('app.readingPath'),
          subtitle: uiText('app.readingPathSummary'),
          actionLabel: uiText('app.showPath'),
          hoverHint: uiText('app.readingPathHint'),
          targetAction: 'board',
          targetItemId: pickFirstItemId('guide:resource-roadmap')
        },
        {
          id: 'cont:questions',
          layout: 'choice',
          slotLabel: '03',
          tag: uiText('app.distinctions'),
          category: 'continue',
          title: uiText('app.boundaryGuide'),
          subtitle: uiText('app.boundarySummary'),
          actionLabel: uiText('app.showGuide'),
          hoverHint: uiText('app.boundaryHint'),
          targetAction: 'board',
          targetItemId: pickFirstItemId('kb:source-guide')
        }
      ]
    });
    return map;
  }
  let sectionDecks = buildSectionDecks();
  const storyApi = window.RiemannStory || null;
  /* 旧六块历史黑板已移除：历史只作为研究地图里的时间线；这里保留一个空的 section deck 兼容内部索引。 */
  function buildClassroomStoryDeck() {

    return { id: 'classroom-story', kind: 'section-deck', section: 'workspace', get title() { return uiText('app.researchMap'); }, chapters: [] };
  }
  const classroomStoryDeck = buildClassroomStoryDeck();
  sectionDecks.set('classroom-story', classroomStoryDeck);

  const resolveBoardId = id => BOARD_ALIASES[id] || id;
  const findBoardDeck = id => {
    const resolved = resolveBoardId(id);
    return sectionDecks.get(resolved) || studyById.get(resolved) || null;
  };
  const getWorkspaceSubDecks = () => {
    const list = [];
    const wsOverview = sectionDecks.get('workspace-overview');
    if (wsOverview) list.push(wsOverview);
    list.push(...data.studies);
    return list;
  };
  const getDefaultBoardDeckId = () => classroomStoryDeck.id;
  const sectionForBoardDeck = deck => (deck?.kind === 'section-deck' ? deck.section : 'workspace');

  // Application State
  const zeroIndices = new Map();

  // ── 唯一的地点状态。Where the viewer stands and what the world, the room and the iPad all show is read from here only. ──
  const PlaceState = window.PlaceState;
  const store = PlaceState.createPlaceState();
  const visitedPlaces = new Set(['front']);
  const { inRoom, inWorld, onIpad, onPaper, onSite, inInterior, inObservatory } = store;

  /* ── 05 教室 · 活的研究室：单一档案数据、资料夹、更新与本机存储 ── */
  /* 科学边界句子保留在资源层，前四站与研究室的解读都引用同一口径。 */
  const RESEARCH_BOUNDARY_NOTES = window.ClassroomI18n.table(() => ({ claim78: uiText('app.partialNote'), mock: uiText('app.simulation') }));
  const researchArchives = window.ResearchArchives?.fromDocument(document) || null;
  const researchStorage = (() => { try { return window.localStorage; } catch { return null; } })();
  const researchDossier = window.ResearchDossier?.createDossier({ storage: researchStorage, notify: msg => { try { showToast(msg); } catch {} } }) || null;
  const researchUpdater = window.ResearchUpdate?.createUpdater({ archives: researchArchives, storage: researchStorage, notify: msg => { try { showToast(msg); } catch {} } }) || null;
  let researchRoomController = null;
  let researchRoomOpen = false;
  let focusedBoardSlot = null;
  let shelfFocused = false;
  let bookReaderCtrl = null;
  let bookReaderOpen = false;
  let bookOrigin = null;
  let agentBoardCards = [], agentBoardWarning = false;
  let agentBridgeConnected = false;
  let pageViewer = '', lastSignal = '';
  const agentGuide = window.ClassroomAgentGuide.create({
    getState: getClassroomState,
    pulse: () => classroomDriver?.pulseAgentOrb()
  });
  let studyLinkTimer;
  const building = window.ResearchBuilding.create({
    inRoom, driver: () => classroomDriver, changed: scheduleBridgeStatePush,
    updateStudyAddress() {
      // Coalesce scrubbing and typing. Never add history entries or write
      // settings into the old story, first-floor or external addresses.
      clearTimeout(studyLinkTimer);
      studyLinkTimer = setTimeout(() => {
        if (!inRoom() || !building.upstairs || !historyReady) return;
        const p = new URLSearchParams(location.search);
        if (p.get('place') === 'room' && (p.has('station') || p.has('trail'))) recordPlace(true);
      }, 250);
    },
    syncGuide: syncRearCinemaBtn, refreshGuide: agentGuide.refresh, question: agentGuide.question,
    archives: researchArchives, storage: researchStorage, dossier: researchDossier, updater: researchUpdater,
    context: () => researchRoomCtx(), store,
    bridgeConnected: () => agentBridgeConnected, boardCards: () => agentBoardCards.slice(), boardWarning: () => agentBoardWarning,
    viewer: () => pageViewer, signalAt: () => lastSignal,
    openBook: openClassroomBook, openFeed: () => openResearchView('feed'),
    openBoard: focusClassroomBoard,
    openDesk(id) {
      if (id === 'shelf') return focusClassroomShelf();
      return openResearchView(id);
    },
    prepare() {
      if (researchRoomOpen) closeResearchRoom({ immediate: true });
      closeClassroomBook({ keepShelf: false });
      exitClassroomShelf({ resetCamera: false });
      exitClassroomCinema({ resetCamera: false });
      exitBoardFocus({ resetCamera: false });
      closeDrawers(false);
      store.set({ zone: 'home' });
      if (guidedActive || primeGalaxyActive) unlockExploreMode();
    },
    arrive(floor, { record, replace }) {
      activeStation = activeVista = 'overview';
      userNavigatedAway = false;
      syncRearCinemaBtn();
      if (record) recordPlace(replace);
      scheduleBridgeStatePush();
    }
  });
  let bridgeStateTimer = null;
  let bridgeLastPush = 0;
  function scheduleBridgeStatePush() {
    if (!agentBridgeConnected || location.protocol !== 'http:') return;
    // Keep the trailing sample without starving updates during long animations.
    if (bridgeStateTimer) return;
    bridgeStateTimer = setTimeout(() => {
      bridgeStateTimer = null;
      if (!agentBridgeConnected) return;
      bridgeLastPush = performance.now();
      try {
        fetch('/api/classroom/state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(getClassroomState())
        }).catch(() => {});
      } catch {}
    }, 150);
  }
  async function removeAgentBoardCard(id) {
    if (!id) return false;
    try {
      const r = await fetch('/api/classroom/board', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'remove', id })
      });
      if (!r.ok) return false;
      const body = await r.json();
      if (Array.isArray(body?.cards)) {
        agentBoardCards = body.cards;
        building.boardChanged();
        researchRoomController?.render?.();
        renderDeskIpadPreview();
        scheduleBridgeStatePush();
      }
      return true;
    } catch { return false; }
  }
  // Each chalkboard has a matching upstairs instrument. Keep the original
  // timeline, iPad and book controls alongside it.
  const boardStudies = [
    { title: () => uiText('building.boardWave'), target: 'waves' },
    { title: () => uiText('building.boardStrip'), target: 'terrain' },
    ...['claim:oai-003-scope', 'claim:alpoge-rh', 'claim:oai-384-scope'].map(claim => ({
      title: () => uiText('building.boardSource'), target: 'claims', focus: { claim }
    })),
    { title: () => uiText('building.boardLimits'), target: 'claims', focus: { claim: 'claim:finite-not-proof' } }
  ];
  function syncBoardFocusBar() {
    const bar = $('boardFocusBar');
    if (!bar) return;
    if (!inRoom() || researchRoomOpen || focusedBoardSlot === null) {
      bar.hidden = true;
      document.body.classList.remove('room-board-focus');
      syncRearCinemaBtn();
      return;
    }
    const list = classroomDriver?.getResearchBoards?.() || [];
    const board = list[focusedBoardSlot];
    if (!board) {
      bar.hidden = true;
      document.body.classList.remove('room-board-focus');
      syncRearCinemaBtn();
      return;
    }
    $('boardFocusLabel').textContent = `${focusedBoardSlot + 1}/${list.length} · ${board.no}`;
    $('boardOpenIpadBtn').textContent = board.target?.cta || uiText('app.ipadMore');
    const upstairs = boardStudies[focusedBoardSlot];
    $('boardUpBtn').hidden = !upstairs;
    $('boardUpBtn').textContent = upstairs?.title() || '';
    bar.hidden = false;
    document.body.classList.add('room-board-focus');
    syncRearCinemaBtn();
  }
  function focusClassroomBoard(slotIdx) {
    building.exit(true);
    exitClassroomCinema({ resetCamera: false });
    exitClassroomShelf({ resetCamera: false });
    closeClassroomBook({ keepShelf: false });
    const list = classroomDriver?.getResearchBoards?.() || [];
    const count = list.length || 6;
    const idx = ((Number(slotIdx) % count) + count) % count;
    focusedBoardSlot = idx;
    classroomDriver?.focusBoardSlot?.(idx);
    syncBoardFocusBar();
    scheduleBridgeStatePush();
    return true;
  }
  function exitBoardFocus({ resetCamera = true } = {}) {
    focusedBoardSlot = null;
    syncBoardFocusBar();
    if (resetCamera && inRoom()) classroomDriver?.focusVista?.('overview');
    scheduleBridgeStatePush();
  }
  $('boardPrevBtn')?.addEventListener('click', () => { if (focusedBoardSlot !== null) focusClassroomBoard(focusedBoardSlot - 1); });
  $('boardNextBtn')?.addEventListener('click', () => { if (focusedBoardSlot !== null) focusClassroomBoard(focusedBoardSlot + 1); });
  $('boardOverviewBtn')?.addEventListener('click', () => exitBoardFocus({ resetCamera: true }));
  $('boardUpBtn')?.addEventListener('click', () => {
    const study = boardStudies[focusedBoardSlot];
    if (study) building.go(study, { fromBoard: focusedBoardSlot });
  });
  $('boardOpenIpadBtn')?.addEventListener('click', () => {
    const list = classroomDriver?.getResearchBoards?.() || [];
    const board = focusedBoardSlot !== null ? list[focusedBoardSlot] : null;
    const target = board?.target || { view: 'home' };
    exitBoardFocus({ resetCamera: false });
    if (target.bookId) { openClassroomBook(target.bookId); return; }
    const opts = {};
    if (target.archiveId) opts.archiveId = target.archiveId;
    if (target.tool) opts.tool = target.tool;
    if (target.section) opts.section = target.section;
    openResearchView(target.view || 'home', opts);
  });

  // ── 东墙实木大书架 & 实体双页纸书阅读器（完全在 3D 书架空间完成，绝不打开 iPad） ──
  function syncShelfBar() {
    const bar = $('shelfFocusBar');
    const active = inRoom() && shelfFocused && !bookReaderOpen && !researchRoomOpen && !cinema.active;
    if (bar) bar.hidden = !active;
    document.body.classList.toggle('room-shelf-open', inRoom() && shelfFocused);
    document.body.classList.toggle('room-book-open', inRoom() && bookReaderOpen);
    syncRearCinemaBtn();
  }
  function ensureBookReader() {
    const mount = $('bookReaderMount');
    if (!mount || !window.BookReader) return null;
    if (!bookReaderCtrl) {
      bookReaderCtrl = window.BookReader.createBookReader(mount, {
        archives: researchArchives, data, catalog, renderMarkdown,
        notify: msg => { try { showToast(msg); } catch {} },
        copy: copyText,
        closeLabel: () => bookOrigin?.label(),
        onClose: () => {
          const origin = bookOrigin;
          bookOrigin = null;
          bookReaderOpen = false;
          if (origin) shelfFocused = false;
          const ov = $('bookReader');
          if (ov) ov.hidden = true;
          classroomDriver?.setOpenBookId?.(null);
          classroomDriver?.setBackgroundIdle?.(false);
          syncShelfBar();
          if (origin && inRoom()) origin.restore();
          scheduleBridgeStatePush();
        },
        onBookChange: id => { classroomDriver?.setOpenBookId?.(id); agentGuide.refresh(); scheduleBridgeStatePush(); },
        onStateChange: () => {
          if (bookOrigin && bookReaderCtrl?.isOpen()) bookOrigin.bookmark(bookReaderCtrl.getState());
          agentGuide.refresh();
          scheduleBridgeStatePush();
        },
        onOpenCinema: archiveId => {
          closeClassroomBook({ keepShelf: false });
          exitClassroomShelf({ resetCamera: false });
          const idx = CINEMA_FILMS.findIndex(f => f.archiveId === archiveId);
          openClassroomCinema({ filmIdx: idx >= 0 ? idx : 0, autoplay: true });
        },
        onOpenLab: view => {
          closeClassroomBook({ keepShelf: false });
          exitClassroomShelf({ resetCamera: false });
          openResearchView(view === 'feed' ? 'feed' : 'home');
        }
      });
    }
    return bookReaderCtrl;
  }
  function focusClassroomShelf() {
    building.exit(true);
    if (!inRoom()) return false;
    if (!classroomDriver) return openClassroomBook('lit:riemann-1859-wilkins');
    exitBoardFocus({ resetCamera: false });
    exitClassroomCinema({ resetCamera: false });
    if (researchRoomOpen) closeResearchRoom({ immediate: true });
    if (bookReaderOpen) closeClassroomBook({ keepShelf: true });
    shelfFocused = true;
    activeVista = 'shelf';
    classroomDriver?.focusVista?.('shelf');
    syncShelfBar();
    scheduleBridgeStatePush();
    return true;
  }
  function exitClassroomShelf({ resetCamera = true } = {}) {
    if (!shelfFocused && !bookReaderOpen) return;
    shelfFocused = false;
    syncShelfBar();
    if (resetCamera && inRoom()) {
      activeVista = 'overview';
      classroomDriver?.focusVista?.('overview');
    }
    scheduleBridgeStatePush();
  }
  function openClassroomBook(bookId, opts = {}, origin = null) {
    // Reading from an upstairs table is a temporary trip. The table stays
    // the address of this visit, with search, selection and scroll intact.
    building.exit(!origin);
    if (!inRoom()) return false;
    exitBoardFocus({ resetCamera: false });
    exitClassroomCinema({ resetCamera: false });
    if (researchRoomOpen) closeResearchRoom({ immediate: true });
    shelfFocused = Boolean(classroomDriver);
    activeVista = 'shelf';
    classroomDriver?.focusVista?.('shelf');
    const reader = ensureBookReader();
    if (!reader) return false;
    bookOrigin = origin;
    const openedId = reader.open(bookId, opts);
    bookReaderOpen = true;
    const ov = $('bookReader');
    if (ov) ov.hidden = false;
    classroomDriver?.setOpenBookId?.(openedId);
    classroomDriver?.setBackgroundIdle?.(true);
    syncShelfBar();
    scheduleBridgeStatePush();
    return true;
  }
  function closeClassroomBook({ keepShelf = true } = {}) {
    if (!bookReaderOpen && !bookReaderCtrl?.isOpen?.()) return;
    if (!keepShelf) bookOrigin = null;
    if (bookReaderCtrl?.isOpen?.()) bookReaderCtrl.close();
    bookReaderOpen = false;
    const ov = $('bookReader');
    if (ov) ov.hidden = true;
    classroomDriver?.setOpenBookId?.(null);
    classroomDriver?.setBackgroundIdle?.(false);
    if (!keepShelf) shelfFocused = false;
    syncShelfBar();
  }
  $('eastShelfBtn')?.addEventListener('click', () => focusClassroomShelf());
  $('shelfOverviewBtn')?.addEventListener('click', () => exitClassroomShelf({ resetCamera: true }));
  document.querySelector('#bookReader .br-backdrop')?.addEventListener('click', () => closeClassroomBook({ keepShelf: true }));
  window.addEventListener('resize', () => { if (bookReaderOpen && bookReaderCtrl) bookReaderCtrl.render(); }, { passive: true });

  // ── 3D 后墙放映厅控制器：直接在后墙白墙大幕放映，支持内置与 Agent 动态发布的代码电影 ──
  const BUILTIN_CINEMA_FILMS = window.ClassroomI18n.table(() => [
    { id: 'sb:family-003', archiveId: 'archive:oai-family-003', shortLabel: uiText('app.halfPlane') },
    { id: 'sb:alpoge-rh', archiveId: 'archive:alpoge-rh', shortLabel: uiText('app.alpoge') },
    { id: 'sb:family-384', archiveId: 'archive:oai-family-384', shortLabel: 'Family 384' }
  ]);
  let customCinemaFilms = [];
  let cinemaFilmStats = { filmCount: 0, pinnedCount: 0, audioFiles: 0, audioBytes: 0 };
  let cinemaLibraryOpen = false;
  let renamingFilmId = null;
  const allCinemaFilms = () => [...BUILTIN_CINEMA_FILMS, ...customCinemaFilms];
  const CINEMA_FILMS = BUILTIN_CINEMA_FILMS;
  const cinema = {
    active: false, playing: false, filmIdx: 0, index: 0, elapsed: 0,
    lang: i18n.audioLanguage, voice: true, ended: false, raf: 0, lastTs: 0,
    speaking: false, speechGen: 0, speechStartTs: 0, speechHoldTimer: 0,
    ttsAvailable: false, voiceBlocked: false, ttsSource: null,
    voiceBackend: 'none', lastDecodedDuration: 0, lastVoicePeak: 0, lastVoiceError: null
  };
  const cinemaFmtTime = t => { const s = Math.max(0, Math.floor(t || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  function cinemaFilmMeta() {
    const list = allCinemaFilms();
    return list[cinema.filmIdx] || list[0];
  }
  function cinemaStoryboard() {
    const f = cinemaFilmMeta();
    if (!f) return null;
    if (f.shots && Array.isArray(f.shots)) return f;
    return researchArchives?.storyboard?.(f.id) || null;
  }
  function cinemaNarration(shot) {
    return i18n.narrationFor(shot, cinema.lang, cinemaStoryboard()?.language || 'zh');
  }
  function cinemaDurations(sb) {
    return (sb?.shots || []).map(s => Math.max(0.5, Number(s.duration) || 5));
  }
  function cinemaShotAt(durs, t) {
    let acc = 0;
    for (let i = 0; i < durs.length; i++) {
      if (t < acc + durs[i] || i === durs.length - 1) return { i, local: Math.max(0, Math.min(durs[i], t - acc)), start: acc };
      acc += durs[i];
    }
    return { i: 0, local: 0, start: 0 };
  }
  function syncRearCinemaBtn() {
    const show = inRoom() && !researchRoomOpen && !cinema.active && !shelfFocused && !bookReaderOpen && focusedBoardSlot === null;
    const btn = $('rearCinemaBtn');
    if (btn) btn.hidden = !show;
    const sBtn = $('eastShelfBtn');
    if (sBtn) sBtn.hidden = !show;
    building.sync(show);
    agentGuide.setView(building.guideVisible ? 'building' :
      !inRoom() || building.upstairs ? '' : researchRoomOpen ? 'ipad' : bookReaderOpen ? 'book'
      : cinema.active ? 'film' : shelfFocused ? 'shelf' : focusedBoardSlot !== null ? 'board' : 'room');
  }
  function pickBestBrowserVoice(lang) {
    try {
      if (typeof speechSynthesis === 'undefined') return null;
      const voices = speechSynthesis.getVoices() || [];
      if (!voices.length) return null;
      const isEn = lang === 'en';
      const scored = voices
        .filter(v => isEn ? /^en[-_]/i.test(v.lang) : /^zh[-_]/i.test(v.lang))
        .map(v => {
          const n = `${v.name || ''} ${v.voiceURI || ''}`;
          let score = 0;
          if (/natural|neural|online/i.test(n)) score += 60;
          if (/enhanced|premium|studio/i.test(n)) score += 45;
          if (isEn) {
            if (/aria|jenny|guy|samantha|ava|daniel/i.test(n)) score += 30;
            if (/google us english/i.test(n)) score += 25;
            if (/en[-_]us/i.test(v.lang)) score += 10;
          } else {
            if (/xiaoxiao|yunxi|yunjian|xiaoyi/i.test(n)) score += 40;
            if (/tingting|meijia|sinji/i.test(n)) score += 28;
            if (/google 普通话/i.test(n)) score += 22;
            if (/zh[-_]cn/i.test(v.lang)) score += 12;
          }
          if (v.localService) score += 4;
          return { v, score };
        })
        .sort((a, b) => b.score - a.score);
      return scored[0]?.v || null;
    } catch { return null; }
  }
  function syncUnlockVoiceBtn() {
    const b = $('cinemaUnlockVoiceBtn');
    if (b) b.hidden = !(cinema.active && cinema.voice && cinema.voiceBlocked);
  }
  function stopCinemaSpeech() {
    cinema.speechGen++;
    cinema.speaking = false;
    if (cinema.speechHoldTimer) { clearTimeout(cinema.speechHoldTimer); cinema.speechHoldTimer = 0; }
    if (cinema.ttsSource) {
      try { cinema.ttsSource.onended = null; cinema.ttsSource.stop(0); cinema.ttsSource.disconnect(); } catch {}
      cinema.ttsSource = null;
    }
    try { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); } catch {}
  }
  function speakViaBrowserSpeech(text, lang, gen) {
    try {
      if (typeof speechSynthesis === 'undefined' || !window.SpeechSynthesisUtterance) {
        if (gen === cinema.speechGen) cinema.speaking = false;
        return;
      }
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang === 'en' ? 'en-US' : 'zh-CN';
      u.rate = 1.02;
      const best = pickBestBrowserVoice(lang);
      if (best) u.voice = best;
      cinema.speaking = true;
      cinema.speechStartTs = performance.now();
      const done = () => {
        if (gen !== cinema.speechGen) return;
        cinema.speaking = false;
        if (cinema.speechHoldTimer) { clearTimeout(cinema.speechHoldTimer); cinema.speechHoldTimer = 0; }
      };
      u.onend = done;
      u.onerror = ev => {
        if (ev?.error === 'not-allowed' && gen === cinema.speechGen) {
          cinema.voiceBlocked = true;
          syncUnlockVoiceBtn();
        }
        done();
      };
      const capMs = Math.max(18000, text.length * 360);
      cinema.speechHoldTimer = setTimeout(done, capMs);
      speechSynthesis.speak(u);
    } catch {
      if (gen === cinema.speechGen) cinema.speaking = false;
    }
  }
  function prefetchCinemaShotTts(shot) {
    if (!shot || !agentBridgeConnected || !cinema.ttsAvailable) return;
    const { text, lang } = cinemaNarration(shot);
    if (!text) return;
    try {
      fetch('/api/classroom/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang })
      }).catch(() => {});
    } catch {}
  }
  function unlockCinemaAudioSync({ enableSound = false } = {}) {
    if (enableSound && !store.get('sound')) store.set({ sound: true });
    if (typeof getAudioGraph !== 'function') return null;
    try {
      const g = getAudioGraph();
      if (!g?.ctx) return null;
      if (g.ctx.state === 'suspended') {
        try { g.ctx.resume().catch(() => {}); } catch {}
      }
      // Prime WebKit/Chrome unlock synchronously inside the user gesture stack.
      try {
        const b = g.ctx.createBuffer(1, 1, 22050);
        const s = g.ctx.createBufferSource();
        s.buffer = b;
        s.connect(g.ctx.destination);
        s.start(0);
      } catch {}
      return g;
    } catch {
      return null;
    }
  }
  async function speakCinemaShot(shot, nextShot = null) {
    stopCinemaSpeech();
    if (!cinema.voice || !shot || store.get('sound') === false) return;
    const gen = cinema.speechGen;
    const { text, lang } = cinemaNarration(shot);
    if (!text) return;

    cinema.lastVoiceError = null;
    const graphEarly = typeof getAudioGraph === 'function' ? getAudioGraph() : null;
    if (graphEarly?.ctx?.state === 'suspended') {
      try { graphEarly.ctx.resume().catch(() => {}); } catch {}
    }

    if (nextShot) prefetchCinemaShotTts(nextShot);

    if (agentBridgeConnected && cinema.ttsAvailable && typeof getAudioGraph === 'function') {
      cinema.speaking = true;
      cinema.speechStartTs = performance.now();
      try {
        const resp = await fetch('/api/classroom/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, lang })
        });
        if (gen !== cinema.speechGen) return;
        const dataTts = resp.ok ? await resp.json() : null;
        if (dataTts?.ok && dataTts.available && dataTts.url) {
          const audioResp = await fetch(dataTts.url);
          if (!audioResp.ok || gen !== cinema.speechGen) {
            if (gen === cinema.speechGen) speakViaBrowserSpeech(text, lang, gen);
            return;
          }
          const rawBuf = await audioResp.arrayBuffer();
          if (gen !== cinema.speechGen) return;
          const graph = graphEarly || getAudioGraph();
          if (!graph) { speakViaBrowserSpeech(text, lang, gen); return; }
          const { ctx, out } = graph;
          const done = () => {
            if (gen !== cinema.speechGen) return;
            cinema.speaking = false;
            cinema.ttsSource = null;
            if (cinema.speechHoldTimer) { clearTimeout(cinema.speechHoldTimer); cinema.speechHoldTimer = 0; }
          };
          if (ctx.state === 'suspended') {
            await Promise.race([
              ctx.resume().catch(() => {}),
              new Promise(r => setTimeout(r, 350))
            ]);
            if (gen !== cinema.speechGen) return;
          }
          if (ctx.state !== 'running') {
            cinema.voiceBlocked = true;
            syncUnlockVoiceBtn();
            paintCinemaFrame();
            done();
            scheduleBridgeStatePush();
            return;
          }
          const decoded = await ctx.decodeAudioData(rawBuf.slice(0));
          if (gen !== cinema.speechGen) return;
          const ch0 = decoded.getChannelData(0);
          let peak = 0;
          for (let i = 0; i < ch0.length; i += 64) {
            const v = Math.abs(ch0[i]);
            if (v > peak) peak = v;
          }
          cinema.lastDecodedDuration = Number(decoded.duration.toFixed(2));
          cinema.lastVoicePeak = Number(peak.toFixed(4));
          cinema.voiceBackend = dataTts.backend || 'local-tts';
          const src = ctx.createBufferSource();
          const gain = ctx.createGain();
          gain.gain.value = 1.1;
          src.buffer = decoded;
          src.connect(gain);
          gain.connect(out);
          cinema.ttsSource = src;
          cinema.voiceBlocked = false;
          syncUnlockVoiceBtn();
          paintCinemaFrame();
          scheduleBridgeStatePush();
          src.onended = () => {
            done();
            paintCinemaFrame();
            scheduleBridgeStatePush();
          };
          cinema.speechHoldTimer = setTimeout(done, Math.max(12000, Math.ceil(decoded.duration * 1000) + 4000));
          src.start(0);
          return;
        }
      } catch (err) {
        cinema.lastVoiceError = String(err?.message || err || 'tts-error');
      }
      if (gen !== cinema.speechGen) return;
    }

    speakViaBrowserSpeech(text, lang, gen);
  }
  function fmtBytesShort(bytes) {
    const n = Number(bytes) || 0;
    if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
    if (n >= 1024) return `${Math.round(n / 1024)} KB`;
    return `${n} B`;
  }
  function exportFilmSlug(film) {
    const raw = String(film?.id || film?.shortLabel || film?.title || 'film').toLowerCase().replace(/^custom:/, '').replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return `${raw || 'film'}.film.json`;
  }
  function downloadFilmJson(film) {
    try {
      const blob = new Blob([JSON.stringify(film, null, 2) + '\n'], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = exportFilmSlug(film);
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      try { showToast(uiText('app.exported', a.download)); } catch {}
    } catch {
      try { showToast(uiText('app.exportError')); } catch {}
    }
  }
  function setCinemaLibraryOpen(open) {
    cinemaLibraryOpen = Boolean(open);
    $('cinemaControlBar')?.classList.toggle('is-library', cinemaLibraryOpen);
    if (!cinemaLibraryOpen) renamingFilmId = null;
    const panel = $('cinemaLibraryPanel');
    const btn = $('cinemaLibraryBtn');
    if (panel) panel.hidden = !cinemaLibraryOpen;
    if (btn) btn.setAttribute('aria-expanded', String(cinemaLibraryOpen));
    if (cinemaLibraryOpen) renderCinemaLibrary();
  }
  function applyFilmsResponse(data, { fallbackId = null } = {}) {
    if (Array.isArray(data?.films)) customCinemaFilms = data.films;
    if (data?.stats) cinemaFilmStats = data.stats;
    const list = allCinemaFilms();
    if (fallbackId) {
      const hit = list.findIndex(f => f.id === fallbackId);
      cinema.filmIdx = hit >= 0 ? hit : 0;
    } else if (cinema.filmIdx >= list.length) {
      cinema.filmIdx = 0;
      cinema.index = 0;
      cinema.elapsed = 0;
      cinema.ended = false;
      stopCinemaSpeech();
    }
    renderCinemaLibrary();
    if (cinema.active) paintCinemaFrame();
    scheduleBridgeStatePush();
  }
  async function mutateLocalFilms(payload, { onOffline } = {}) {
    if (agentBridgeConnected) {
      const resp = await fetch('/api/classroom/films', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept-Language': i18n.locale },
        body: JSON.stringify(payload)
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) throw new Error(data?.error || uiText('app.failed'));
      return data;
    }
    if (typeof onOffline === 'function') return onOffline();
    return null;
  }
  function renderCinemaLibrary() {
    const list = allCinemaFilms();
    const cur = list[cinema.filmIdx] || list[0];
    const lblEl = $('cinemaCurrentLabel');
    if (lblEl) lblEl.textContent = cur?.shortLabel || cur?.title || uiText('app.halfPlane');
    const badgeEl = $('cinemaCountBadge');
    if (badgeEl) badgeEl.textContent = String(list.length);
    const customHeading = $('cinemaCustomHeading');
    if (customHeading) customHeading.textContent = uiText('app.myFilms', customCinemaFilms.length);
    const statsEl = $('cinemaLibraryStats');
    if (statsEl) {
      const pinned = cinemaFilmStats?.pinnedCount ?? customCinemaFilms.filter(f => f.pinned).length;
      statsEl.textContent = uiText('app.pinStats', pinned, cinemaFilmStats?.audioFiles || 0, fmtBytesShort(cinemaFilmStats?.audioBytes || 0));
    }

    const builtinHolder = $('cinemaBuiltinList');
    if (builtinHolder) {
      builtinHolder.replaceChildren();
      BUILTIN_CINEMA_FILMS.forEach((f, idx) => {
        const row = document.createElement('div');
        row.className = 'cm-lib-item' + (idx === cinema.filmIdx ? ' is-active' : '');
        row.setAttribute('role', 'listitem');
        const mainBtn = document.createElement('button');
        mainBtn.type = 'button';
        mainBtn.className = 'cm-lib-item-main';
        const titleLine = document.createElement('span');
        titleLine.className = 'cm-lib-item-title';
        titleLine.textContent = f.shortLabel || f.id;
        const meta = document.createElement('span');
        meta.className = 'cm-lib-item-meta';
        meta.textContent = uiText('app.builtIn');
        mainBtn.append(titleLine, meta);
        mainBtn.addEventListener('click', () => {
          unlockCinemaAudioSync();
          switchCinemaFilm(idx);
          setCinemaLibraryOpen(false);
        });
        row.append(mainBtn);
        builtinHolder.append(row);
      });
    }

    const customHolder = $('cinemaCustomList');
    if (customHolder) {
      // Keep an unfinished personal label across a language change or a library update.
      const editor = customHolder.querySelector('.cm-lib-rename-input');
      const draft = editor && editor.dataset.filmId === renamingFilmId ? {
        text: editor.value, start: editor.selectionStart, end: editor.selectionEnd, focused: editor === document.activeElement
      } : null;
      customHolder.replaceChildren();
      if (!customCinemaFilms.length) {
        const empty = document.createElement('div');
        empty.className = 'cm-lib-empty';
        empty.textContent = uiText('app.noFilms');
        customHolder.append(empty);
        return;
      }
      customCinemaFilms.forEach((f, cIdx) => {
        const fullIdx = BUILTIN_CINEMA_FILMS.length + cIdx;
        const isCurrent = fullIdx === cinema.filmIdx;
        const row = document.createElement('div');
        row.className = 'cm-lib-item' + (isCurrent ? ' is-active' : '');
        row.setAttribute('role', 'listitem');

        if (renamingFilmId === f.id) {
          const wrap = document.createElement('div');
          wrap.className = 'cm-lib-rename-row';
          const input = document.createElement('input');
          input.type = 'text';
          input.className = 'cm-lib-rename-input';
          input.maxLength = 18;
          input.dataset.filmId = f.id;
          input.value = draft ? draft.text : f.shortLabel || f.title || '';
          input.setAttribute('aria-label', uiText('app.nameHint'));
          const saveBtn = document.createElement('button');
          saveBtn.type = 'button';
          saveBtn.className = 'cm-lib-mini-btn is-pinned';
          saveBtn.textContent = uiText('app.save');
          const cancelBtn = document.createElement('button');
          cancelBtn.type = 'button';
          cancelBtn.className = 'cm-lib-mini-btn';
          cancelBtn.textContent = uiText('app.cancel');
          const commitRename = async () => {
            const nextLabel = input.value.trim();
            if (!nextLabel) return;
            try {
              const res = await mutateLocalFilms(
                { op: 'rename', id: f.id, shortLabel: nextLabel },
                {
                  onOffline: () => {
                    f.shortLabel = nextLabel;
                    return { ok: true, films: customCinemaFilms };
                  }
                }
              );
              renamingFilmId = null;
              applyFilmsResponse(res, { fallbackId: cur?.id });
              try { showToast(uiText('app.renamed', nextLabel)); } catch {}
            } catch (err) {
              try { showToast(String(err?.message || uiText('app.renameError'))); } catch {}
            }
          };
          saveBtn.addEventListener('click', commitRename);
          cancelBtn.addEventListener('click', () => { renamingFilmId = null; renderCinemaLibrary(); });
          input.addEventListener('keydown', ev => {
            if (ev.key === 'Enter') { ev.preventDefault(); commitRename(); }
            if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); renamingFilmId = null; renderCinemaLibrary(); }
          });
          wrap.append(input, saveBtn, cancelBtn);
          row.append(wrap);
          customHolder.append(row);
          if (draft) input.setSelectionRange(draft.start, draft.end);
          if (!draft || draft.focused) setTimeout(() => input.focus({ preventScroll: Boolean(draft) }), 0);
          return;
        }

        const mainBtn = document.createElement('button');
        mainBtn.type = 'button';
        mainBtn.className = 'cm-lib-item-main';
        const titleLine = document.createElement('span');
        titleLine.className = 'cm-lib-item-title';
        const nameSpan = document.createElement('span');
        nameSpan.textContent = (f.pinned ? '📌 ' : '') + (f.title || f.shortLabel || f.id);
        titleLine.append(nameSpan);
        if (f.shortLabel) {
          const tag = document.createElement('span');
          tag.className = 'cm-lib-item-tag';
          tag.textContent = f.shortLabel;
          titleLine.append(tag);
        }
        const meta = document.createElement('span');
        meta.className = 'cm-lib-item-meta';
        const shotCount = Array.isArray(f.shots) ? f.shots.length : 0;
        const durSec = Math.round((f.shots || []).reduce((a, s) => a + (Number(s.duration) || 0), 0));
        meta.textContent = uiText('app.duration', shotCount, durSec) + (f.evidenceStatus ? ` · ${window.ResearchMedia.evidenceLabel(f.evidenceStatus)}` : '');
        mainBtn.append(titleLine, meta);
        mainBtn.addEventListener('click', () => {
          unlockCinemaAudioSync();
          switchCinemaFilm(fullIdx);
          setCinemaLibraryOpen(false);
        });

        const actions = document.createElement('div');
        actions.className = 'cm-lib-actions';
        const pinBtn = document.createElement('button');
        pinBtn.type = 'button';
        pinBtn.className = 'cm-lib-mini-btn' + (f.pinned ? ' is-pinned' : '');
        pinBtn.textContent = f.pinned ? uiText('app.pinned') : uiText('app.pin');
        pinBtn.addEventListener('click', async () => {
          try {
            const res = await mutateLocalFilms(
              { op: 'pin', id: f.id, pinned: !f.pinned },
              {
                onOffline: () => {
                  f.pinned = !f.pinned;
                  return { ok: true, films: customCinemaFilms };
                }
              }
            );
            applyFilmsResponse(res, { fallbackId: cur?.id });
          } catch (err) {
            try { showToast(String(err?.message || uiText('app.pinError'))); } catch {}
          }
        });

        const renBtn = document.createElement('button');
        renBtn.type = 'button';
        renBtn.className = 'cm-lib-mini-btn';
        renBtn.textContent = uiText('app.rename');
        renBtn.addEventListener('click', () => { renamingFilmId = f.id; renderCinemaLibrary(); });

        const expBtn = document.createElement('button');
        expBtn.type = 'button';
        expBtn.className = 'cm-lib-mini-btn';
        expBtn.textContent = uiText('app.export');
        expBtn.addEventListener('click', () => downloadFilmJson(f));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'cm-lib-mini-btn is-danger';
        delBtn.textContent = uiText('app.delete');
        delBtn.addEventListener('click', async () => {
          try {
            const wasPlayingId = cur?.id;
            const res = await mutateLocalFilms(
              { op: 'remove', id: f.id },
              {
                onOffline: () => {
                  customCinemaFilms = customCinemaFilms.filter(x => x.id !== f.id);
                  return { ok: true, removed: 1, films: customCinemaFilms };
                }
              }
            );
            applyFilmsResponse(res, { fallbackId: wasPlayingId === f.id ? BUILTIN_CINEMA_FILMS[0].id : wasPlayingId });
            const freed = res?.audioPruned?.freedBytes ? uiText('app.spaceFreed', fmtBytesShort(res.audioPruned.freedBytes)) : '';
            try { showToast(uiText('app.deleted', freed)); } catch {}
          } catch (err) {
            try { showToast(String(err?.message || uiText('app.deleteError'))); } catch {}
          }
        });

        actions.append(pinBtn, renBtn, expBtn, delBtn);
        row.append(mainBtn, actions);
        customHolder.append(row);
      });
    }
  }
  const renderCinemaFilmTabs = renderCinemaLibrary;
  function paintCinemaFrame() {
    const sb = cinemaStoryboard();
    if (!sb || !sb.shots?.length) return;
    const fMeta = cinemaFilmMeta();
    const durs = cinemaDurations(sb);
    const total = durs.reduce((a, b) => a + b, 0);
    cinema.elapsed = Math.max(0, Math.min(total, cinema.elapsed));
    const at = cinemaShotAt(durs, cinema.elapsed);
    cinema.index = at.i;
    agentGuide.syncShot(fMeta.id, at.i + 1);
    const shot = sb.shots[at.i];
    const prog = Math.max(0, Math.min(1, at.local / durs[at.i]));
    classroomDriver?.drawMediaScreenFrame?.((ctx, W, H) => {
      window.ResearchMedia?.drawVisual?.(ctx, W, H, shot, prog, {
        zeros100: classroomZeros(),
        math: window.ResearchTools?.math,
        playing: cinema.playing,
        shotIndex: at.i,
        totalShots: sb.shots.length,
        filmTitle: sb.title || fMeta?.shortLabel || '',
        evidenceStatus: shot.evidenceStatus || sb.evidenceStatus || ''
      });
    });
    const subEl = $('cinemaSubtitle');
    const narration = cinemaNarration(shot);
    if (subEl) {
      subEl.textContent = narration.text;
      subEl.lang = narration.lang === 'en' ? 'en' : 'zh-CN';
    }
    const srcEl = $('cinemaSourceLine');
    if (srcEl) {
      const ref = researchArchives?.refInfo?.(shot.sourceRef);
      srcEl.hidden = !ref?.source && !shot.sourceRef;
      srcEl.textContent = srcEl.hidden ? '' : ref?.source ? uiText('app.credit', ref.source.title, ref.anchorLabel ? ' · ' + ref.anchorLabel : '') : uiText('app.creditOnly', shot.sourceRef || '');
    }
    const seekEl = $('cinemaSeek');
    if (seekEl) seekEl.value = String(Math.round((cinema.elapsed / Math.max(0.1, total)) * 1000));
    const timeEl = $('cinemaTime');
    if (timeEl) timeEl.textContent = `${cinemaFmtTime(cinema.elapsed)} / ${cinemaFmtTime(total)}`;
    const playEl = $('cinemaPlayBtn');
    if (playEl) playEl.textContent = cinema.playing ? uiText('app.pause') : (cinema.ended ? uiText('app.replay') : uiText('app.play'));
    const langEl = $('cinemaLangBtn');
    if (langEl) {
      langEl.textContent = narration.lang === 'en' ? 'EN' : uiText('app.chinese');
      langEl.disabled = !shot.narrationEn && !shot.narrationZh;
    }
    const voiceEl = $('cinemaVoiceBtn');
    if (voiceEl) {
      voiceEl.setAttribute('aria-pressed', String(cinema.voice));
      voiceEl.textContent = !cinema.voice ? uiText('app.narration') : (cinema.voiceBlocked ? uiText('app.voiceReady') : (cinema.speaking ? uiText('app.voicePlaying') : uiText('app.voiceOn')));
    }
    syncUnlockVoiceBtn();
  }
  function tickCinema(ts) {
    if (!cinema.active || !cinema.playing) return;
    if (ts - bridgeLastPush >= 500) scheduleBridgeStatePush();
    const sb = cinemaStoryboard();
    if (!sb || !sb.shots?.length) { cinema.playing = false; return; }
    const durs = cinemaDurations(sb);
    const total = durs.reduce((a, b) => a + b, 0);
    // rAF timestamps can precede performance.now() at the instant of a seek.
    // Do not cross backwards into the previous shot on the first frame.
    const dt = Math.max(0, Math.min(0.1, (ts - cinema.lastTs) / 1000 || 0));
    cinema.lastTs = Math.max(ts, cinema.lastTs);
    const prevIdx = cinema.index;
    const curAt = cinemaShotAt(durs, cinema.elapsed);
    const shotEnd = curAt.start + durs[curAt.i];
    const speechAged = performance.now() - cinema.speechStartTs;
    // A fetch can time out before speech starts. Once it starts, the selected
    // track has its own watchdog, which can exceed 18 seconds for a slower voice.
    const shouldHoldForVoice = cinema.voice && cinema.speaking && (cinema.speechHoldTimer !== 0 || speechAged < 18000);
    let nextElapsed = cinema.elapsed + dt;
    if (shouldHoldForVoice && nextElapsed >= shotEnd - 0.03) {
      nextElapsed = Math.max(cinema.elapsed, shotEnd - 0.03);
    }
    cinema.elapsed = nextElapsed;
    if (cinema.elapsed >= total) {
      if (shouldHoldForVoice) {
        cinema.elapsed = Math.max(0, total - 0.03);
        paintCinemaFrame();
        cinema.raf = requestAnimationFrame(tickCinema);
        return;
      }
      cinema.elapsed = total;
      cinema.playing = false;
      cinema.ended = true;
      stopCinemaSpeech();
      paintCinemaFrame();
      scheduleBridgeStatePush();
      return;
    }
    paintCinemaFrame();
    if (cinema.index !== prevIdx) {
      scheduleBridgeStatePush();
      if (store.get('sound')) playExhibitTone({ freqs: [329.63, 493.88], duration: 0.28, wave: 'sine', gain: 0.08 });
      if (cinema.voice) speakCinemaShot(sb.shots[cinema.index], sb.shots[cinema.index + 1] || null);
    }
    cinema.raf = requestAnimationFrame(tickCinema);
  }
  function openClassroomCinema({ filmIdx = cinema.filmIdx, filmId = null, shot = null, autoplay = true, lang = null } = {}) {
    building.exit(true);
    if (!inRoom()) return false;
    exitBoardFocus({ resetCamera: false });
    closeClassroomBook({ keepShelf: false });
    exitClassroomShelf({ resetCamera: false });
    if (researchRoomOpen) closeResearchRoom({ immediate: true });
    const list = allCinemaFilms();
    let resolvedIdx = Number(filmIdx);
    if (filmId) {
      const hit = list.findIndex(f => f.id === filmId || f.archiveId === filmId || f.shortLabel === filmId || f.title === filmId);
      if (hit >= 0) resolvedIdx = hit;
    }
    const nextIdx = ((resolvedIdx % list.length) + list.length) % list.length;
    if (lang === 'zh' || lang === 'en') cinema.lang = lang;
    else if (!cinema.active) cinema.lang = i18n.audioLanguage;
    cinema.active = true;
    cinema.filmIdx = nextIdx;
    cinema.index = 0;
    cinema.elapsed = 0;
    if (Number.isInteger(shot) && shot >= 1) {
      const sbSeek = cinemaStoryboard();
      const durs = cinemaDurations(sbSeek);
      if (durs.length) {
        const targetShot = Math.max(0, Math.min(durs.length - 1, shot - 1));
        cinema.index = targetShot;
        cinema.elapsed = durs.slice(0, targetShot).reduce((a, b) => a + b, 0);
      }
    }
    cinema.ended = false;
    cinema.playing = Boolean(autoplay);
    document.body.classList.add('room-cinema-open');
    const bar = $('cinemaControlBar');
    if (bar) bar.hidden = false;
    renderCinemaFilmTabs();
    syncRearCinemaBtn();
    activeVista = 'media';
    classroomDriver?.focusVista?.('media');
    paintCinemaFrame();
    cancelAnimationFrame(cinema.raf);
    if (cinema.playing) {
      cinema.lastTs = performance.now();
      const sb = cinemaStoryboard();
      if (cinema.voice && sb?.shots?.[cinema.index]) speakCinemaShot(sb.shots[cinema.index], sb.shots[cinema.index + 1] || null);
      cinema.raf = requestAnimationFrame(tickCinema);
    }
    scheduleBridgeStatePush();
    return true;
  }
  function exitClassroomCinema({ resetCamera = true } = {}) {
    if (!cinema.active && $('cinemaControlBar')?.hidden) return;
    setCinemaLibraryOpen(false);
    cinema.active = false;
    cinema.playing = false;
    cancelAnimationFrame(cinema.raf);
    stopCinemaSpeech();
    document.body.classList.remove('room-cinema-open');
    const bar = $('cinemaControlBar');
    if (bar) bar.hidden = true;
    classroomDriver?.resetMediaScreen?.();
    if (resetCamera && inRoom()) {
      activeVista = 'overview';
      classroomDriver?.focusVista?.('overview');
    }
    syncRearCinemaBtn();
    scheduleBridgeStatePush();
  }
  function toggleCinemaPlay() {
    if (!cinema.active) return openClassroomCinema({ autoplay: true });
    if (cinema.playing) {
      cinema.playing = false;
      cancelAnimationFrame(cinema.raf);
      stopCinemaSpeech();
      paintCinemaFrame();
    } else {
      if (cinema.ended) { cinema.elapsed = 0; cinema.index = 0; cinema.ended = false; }
      cinema.playing = true;
      cinema.lastTs = performance.now();
      paintCinemaFrame();
      const sb = cinemaStoryboard();
      if (cinema.voice && sb?.shots?.[cinema.index]) speakCinemaShot(sb.shots[cinema.index], sb.shots[cinema.index + 1] || null);
      cancelAnimationFrame(cinema.raf);
      cinema.raf = requestAnimationFrame(tickCinema);
    }
    scheduleBridgeStatePush();
  }
  function stepCinemaShot(delta) {
    const sb = cinemaStoryboard();
    if (!sb || !sb.shots?.length) return;
    const durs = cinemaDurations(sb);
    const nextIdx = Math.max(0, Math.min(sb.shots.length - 1, cinema.index + delta));
    cinema.elapsed = durs.slice(0, nextIdx).reduce((a, b) => a + b, 0);
    cinema.index = nextIdx;
    cinema.ended = false;
    paintCinemaFrame();
    scheduleBridgeStatePush();
    if (cinema.voice && cinema.playing) speakCinemaShot(sb.shots[nextIdx], sb.shots[nextIdx + 1] || null);
  }
  function seekCinemaFraction(frac) {
    const sb = cinemaStoryboard();
    if (!sb || !sb.shots?.length) return;
    const total = cinemaDurations(sb).reduce((a, b) => a + b, 0);
    cinema.elapsed = Math.max(0, Math.min(total, Number(frac) * total));
    cinema.ended = false;
    paintCinemaFrame();
    scheduleBridgeStatePush();
  }
  function switchCinemaFilm(idx) {
    const nextIdx = ((Number(idx) % allCinemaFilms().length) + allCinemaFilms().length) % allCinemaFilms().length;
    cinema.filmIdx = nextIdx;
    cinema.index = 0;
    cinema.elapsed = 0;
    cinema.ended = false;
    stopCinemaSpeech();
    renderCinemaFilmTabs();
    paintCinemaFrame();
    scheduleBridgeStatePush();
    if (cinema.playing) {
      cinema.lastTs = performance.now();
      const sb = cinemaStoryboard();
      if (cinema.voice && sb?.shots?.[0]) speakCinemaShot(sb.shots[0], sb.shots[1] || null);
      cancelAnimationFrame(cinema.raf);
      cinema.raf = requestAnimationFrame(tickCinema);
    }
  }
  $('rearCinemaBtn')?.addEventListener('click', () => { unlockCinemaAudioSync(); openClassroomCinema({ autoplay: true }); });
  $('cinemaPlayBtn')?.addEventListener('click', () => { unlockCinemaAudioSync(); toggleCinemaPlay(); });
  $('cinemaPrevBtn')?.addEventListener('click', () => { unlockCinemaAudioSync(); stepCinemaShot(-1); });
  $('cinemaNextBtn')?.addEventListener('click', () => { unlockCinemaAudioSync(); stepCinemaShot(1); });
  $('cinemaSeek')?.addEventListener('input', e => seekCinemaFraction(Number(e.target.value) / 1000));
  function setCinemaLanguage(lang) {
    cinema.lang = lang;
    if (!cinema.active) return;
    stopCinemaSpeech();
    paintCinemaFrame();
    const shots = cinemaStoryboard()?.shots;
    if (cinema.playing && cinema.voice && shots) speakCinemaShot(shots[cinema.index], shots[cinema.index + 1]);
    scheduleBridgeStatePush();
  }
  $('cinemaLangBtn')?.addEventListener('click', () => {
    unlockCinemaAudioSync();
    setCinemaLanguage(cinema.lang === 'zh' ? 'en' : 'zh');
  });
  $('cinemaVoiceBtn')?.addEventListener('click', () => {
    const turningOn = !cinema.voice;
    if (turningOn) unlockCinemaAudioSync({ enableSound: true });
    cinema.voice = !cinema.voice;
    cinema.voiceBlocked = false;
    if (!cinema.voice) stopCinemaSpeech();
    else {
      const sb = cinemaStoryboard();
      if (cinema.playing && sb?.shots?.[cinema.index]) speakCinemaShot(sb.shots[cinema.index], sb.shots[cinema.index + 1] || null);
    }
    paintCinemaFrame();
    scheduleBridgeStatePush();
  });
  $('cinemaUnlockVoiceBtn')?.addEventListener('click', () => {
    unlockCinemaAudioSync({ enableSound: true });
    cinema.voice = true;
    cinema.voiceBlocked = false;
    if (cinema.ended) { cinema.elapsed = 0; cinema.index = 0; cinema.ended = false; }
    if (!cinema.playing) {
      cinema.playing = true;
      cinema.lastTs = performance.now();
      cancelAnimationFrame(cinema.raf);
      cinema.raf = requestAnimationFrame(tickCinema);
    }
    paintCinemaFrame();
    const sb = cinemaStoryboard();
    if (sb?.shots?.[cinema.index]) speakCinemaShot(sb.shots[cinema.index], sb.shots[cinema.index + 1] || null);
    syncUnlockVoiceBtn();
    scheduleBridgeStatePush();
  });
  $('cinemaExitBtn')?.addEventListener('click', () => exitClassroomCinema({ resetCamera: true }));
  $('cinemaLibraryBtn')?.addEventListener('click', () => {
    unlockCinemaAudioSync();
    setCinemaLibraryOpen(!cinemaLibraryOpen);
  });
  $('cinemaLibraryCloseBtn')?.addEventListener('click', () => setCinemaLibraryOpen(false));
  $('cinemaImportBtn')?.addEventListener('click', () => { $('cinemaImportFile')?.click(); });
  $('cinemaImportFile')?.addEventListener('change', async ev => {
    const file = ev.target?.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      let parsed;
      if (window.ResearchMedia?.parseStoryboardJSON) {
        parsed = window.ResearchMedia.parseStoryboardJSON(text);
        const raw = JSON.parse(text);
        if (raw.shortLabel) parsed.shortLabel = String(raw.shortLabel).trim().slice(0, 18);
        if (raw.question) parsed.question = String(raw.question).trim().slice(0, 240);
        if (raw.evidenceStatus) parsed.evidenceStatus = String(raw.evidenceStatus).trim().slice(0, 60);
        if (raw.pinned !== undefined) parsed.pinned = Boolean(raw.pinned);
      } else {
        parsed = JSON.parse(text);
      }
      unlockCinemaAudioSync();
      const res = await mutateLocalFilms(
        { op: 'publish', film: parsed, autoplay: true },
        {
          onOffline: () => {
            customCinemaFilms = [parsed, ...customCinemaFilms.filter(x => x.id !== parsed.id)];
            return { ok: true, film: parsed, films: customCinemaFilms };
          }
        }
      );
      applyFilmsResponse(res, { fallbackId: parsed.id });
      setCinemaLibraryOpen(false);
      openClassroomCinema({ filmId: parsed.id, shot: 1, autoplay: true });
      try { showToast(uiText('app.imported', parsed.title || parsed.shortLabel)); } catch {}
    } catch (err) {
      try { showToast(uiText('app.importError', String(err?.message || err))); } catch {}
    } finally {
      ev.target.value = '';
    }
  });
  $('cinemaPruneBtn')?.addEventListener('click', async () => {
    try {
      const curId = allCinemaFilms()[cinema.filmIdx]?.id;
      const res = await mutateLocalFilms(
        { op: 'prune', removeUnpinned: true },
        {
          onOffline: () => {
            const before = customCinemaFilms.length;
            customCinemaFilms = customCinemaFilms.filter(f => f.pinned);
            return { ok: true, removed: before - customCinemaFilms.length, films: customCinemaFilms };
          }
        }
      );
      applyFilmsResponse(res, { fallbackId: curId });
      const freed = res?.audioPruned?.freedBytes ? uiText('app.audioFreed', fmtBytesShort(res.audioPruned.freedBytes)) : '';
      try { showToast(uiText('app.pruned', res?.removed || 0, freed)); } catch {}
    } catch (err) {
      try { showToast(String(err?.message || uiText('app.pruneError'))); } catch {}
    }
  });
  document.addEventListener('pointerdown', ev => {
    if (!cinemaLibraryOpen) return;
    const panel = $('cinemaLibraryPanel');
    const btn = $('cinemaLibraryBtn');
    if (panel?.contains(ev.target) || btn?.contains(ev.target) || $('languageToggle').contains(ev.target)) return;
    setCinemaLibraryOpen(false);
  }, true);
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && cinemaLibraryOpen) {
      ev.stopPropagation();
      setCinemaLibraryOpen(false);
    }
  });
  let rrAnimToken = 0;
  let rrAnimCleanup = null;
  const rrScreenEl = () => $('researchRoomScreen') || $('researchRoom');
  function clearRrAnimClasses() {
    if (rrAnimCleanup) { rrAnimCleanup(); rrAnimCleanup = null; }
    const rr = $('researchRoom');
    if (rr) rr.classList.remove('is-rr-prep-pickup', 'is-rr-picking-up', 'is-rr-putting-down');
  }
  function waitRrAnimDone(el, animName, fallbackMs) {
    return new Promise(resolve => {
      let done = false, timer = null;
      const finish = () => {
        if (done) return;
        done = true;
        if (timer) { clearTimeout(timer); timer = null; }
        el?.removeEventListener?.('animationend', onEnd);
        if (rrAnimCleanup === finish) rrAnimCleanup = null;
        resolve();
      };
      const onEnd = e => { if (e.target === el && (!animName || e.animationName === animName)) finish(); };
      if (rrAnimCleanup) rrAnimCleanup();
      rrAnimCleanup = finish;
      el?.addEventListener?.('animationend', onEnd);
      timer = setTimeout(finish, fallbackMs);
    });
  }
  function syncRoomTopVar() {
    document.documentElement.style.setProperty('--room-top', '0px');
  }
  function ensureResearchRoomMounted() {
    const hostEl = rrScreenEl();
    if (!hostEl) return;
    if (!researchRoomController) researchRoomController = window.ResearchRoom?.mount(hostEl, researchRoomCtx());
    else researchRoomController.render();
  }
  async function animateResearchRoom(open) {
    if (open) building.exit(true);
    const rr = $('researchRoom');
    if (!rr) return;
    const reduce = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    const token = ++rrAnimToken;
    if (open) {
      exitBoardFocus({ resetCamera: false });
      exitClassroomCinema({ resetCamera: false });
      closeClassroomBook({ keepShelf: false });
      exitClassroomShelf({ resetCamera: false });
      researchRoomOpen = true;
      syncRearCinemaBtn();
      syncRoomTopVar();
      ensureResearchRoomMounted();
      if (!rr.hidden && !rr.classList.contains('is-rr-putting-down')) {
        document.body.classList.add('room-panel-open');
        researchRoomController?.render?.();
        return;
      }
      clearRrAnimClasses();
      rr.classList.add('is-rr-prep-pickup');
      rr.hidden = false;
      document.body.classList.add('room-panel-open');
      await new Promise(resolve => requestAnimationFrame(resolve));
      if (token !== rrAnimToken) return;
      const deviceEl = rr.querySelector('.rr-ipad-device') || rr;
      rr.classList.remove('is-rr-prep-pickup');
      void deviceEl.offsetWidth;
      rr.classList.add('is-rr-picking-up');
      playIpadFoley('pickup');
      await waitRrAnimDone(deviceEl, reduce ? 'rrSimpleIn' : 'rrIpadPickUp', reduce ? 220 : 660);
      if (token !== rrAnimToken) return;
      clearRrAnimClasses();
      classroomDriver?.setBackgroundIdle?.(true);
    } else {
      await closeResearchRoom();
    }
  }
  async function closeResearchRoom({ immediate = false } = {}) {
    const rr = $('researchRoom');
    const token = ++rrAnimToken;
    researchRoomOpen = false;
    classroomDriver?.setBackgroundIdle?.(false);
    const finishClosed = () => {
      clearRrAnimClasses();
      if (rr) rr.hidden = true;
      document.body.classList.remove('room-panel-open');
      const activeRoom = inRoom();
      if (activeRoom) {
        syncRearCinemaBtn();
        requestAnimationFrame(() => updateSpatialPins());
        renderDeskIpadPreview();
      }
      scheduleBridgeStatePush();
    };
    if (immediate || !rr || rr.hidden) {
      finishClosed();
      return;
    }
    const reduce = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    const deviceEl = rr.querySelector('.rr-ipad-device') || rr;
    clearRrAnimClasses();
    document.body.classList.remove('room-panel-open');
    rr.classList.add('is-rr-putting-down');
    playIpadFoley('putdown');
    await waitRrAnimDone(deviceEl, reduce ? 'rrSimpleOut' : 'rrIpadPutDown', reduce ? 220 : 540);
    if (token !== rrAnimToken) return;
    finishClosed();
  }
  function toggleSiteSound() {
    store.set({ sound: !store.get('sound') });
    if (store.get('sound')) playExhibitTone({ freqs: [392, 587.33], duration: 0.34, gain: 0.16 });
    syncMoreMenu();
  }
  function researchRoomCtx(extra = {}) {
    return {
      archives: researchArchives, data, catalog,
      zeros100: classroomZeros(), primes: mathPrimes(),
      dossier: researchDossier, updater: researchUpdater,
      soundOn: () => Boolean(store.get('sound')),
      toggleSound: toggleSiteSound,
      bridgeConnected: () => agentBridgeConnected,
      attachAgentGuide: agentGuide.attach,
      getBoardCards: () => agentBoardCards,
      onRemoveBoardCard: id => removeAgentBoardCard(id),
      onStateChange: () => scheduleBridgeStatePush(),
      onCloseRoom: () => closeResearchRoom(),
      onOpenCardRoute: card => {
        if (!inRoom()) return false;
        return building.openCardRoute(card);
      },
      onOpenBuilding: () => {
        if (!inRoom()) return;
        closeResearchRoom({ immediate: true });
        building.showMap();
      },
      onOpenShelf: () => { closeResearchRoom({ immediate: true }); focusClassroomShelf(); },
      onOpenBook: bookId => { closeResearchRoom({ immediate: true }); openClassroomBook(bookId); },
      onOpenCinema: archiveId => {
        closeResearchRoom({ immediate: true });
        const idx = CINEMA_FILMS.findIndex(f => f.archiveId === archiveId);
        openClassroomCinema({ filmIdx: idx >= 0 ? idx : 0, autoplay: true });
      },
      notify: msg => { try { showToast(msg); } catch {} },
      copy: copyText,
      download: (name, text, mime) => {
        try { const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; a.rel = 'noopener'; document.body.append(a); a.click(); a.remove(); setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 1500); showToast(uiText('app.downloadDone') + name); return true; } catch { showToast(uiText('app.downloadManual')); return false; }
      },

      ...extra
    };
  }
  function openResearchView(view, opts = {}) {
    if (opts.tool) return openMathTool(opts.tool);
    if (inRoom()) {
      if (opts.bookId) { openClassroomBook(opts.bookId); return true; }
      if (view === 'shelf' && !opts.archiveId && !opts.catalogId) { focusClassroomShelf(); return true; }
      if (view === 'screen') {
        const idx = CINEMA_FILMS.findIndex(f => f.archiveId === opts.archiveId);
        openClassroomCinema({ filmIdx: idx >= 0 ? idx : 0, autoplay: true });
        return true;
      }
      if (opts.archiveId) { openClassroomBook(opts.archiveId); return true; }
      if (opts.catalogId) { openClassroomBook(opts.catalogId); return true; }
    }
    if (!window.ResearchRoom) return false;
    const go = () => {
      if (opts.archiveId) window.ResearchRoom.navigate('archive', { ...opts, archiveId: opts.archiveId });
      else if (opts.catalogId) window.ResearchRoom.navigate('catalog', { ...opts, catalogId: opts.catalogId });

      else window.ResearchRoom.navigate(view, opts);
      animateResearchRoom(true);
    };
    if (!inRoom()) {
      goToPlace('room', { inside: true, keepNote: true }).then(() => { go(); }).catch(() => {});
      return true;
    }
    go();
    return true;
  }
  function syncResearchRoom() {
    const rr = $('researchRoom');
    const activeRoom = inRoom();
    const panelOpen = activeRoom && researchRoomOpen;
    if (!activeRoom && cinema.active) exitClassroomCinema({ resetCamera: false });
    if (!activeRoom && (shelfFocused || bookReaderOpen)) { closeClassroomBook({ keepShelf: false }); exitClassroomShelf({ resetCamera: false }); }
    document.body.classList.toggle('room-active', activeRoom);
    document.body.classList.toggle('room-panel-open', panelOpen);
    syncShelfBar();
    if (activeRoom && !panelOpen) renderDeskIpadPreview();
    if (!rr) return;
    if (!panelOpen) {
      if (!rr.classList.contains('is-rr-putting-down')) rr.hidden = true;
      return;
    }
    syncRoomTopVar();
    rr.hidden = false;
    ensureResearchRoomMounted();
  }
  document.querySelector('#researchRoom .rr-ipad-backdrop')?.addEventListener('click', () => closeResearchRoom());
  const worldReady = () => registry.has('critical');
  const mathPrimes = () => data.mathData.primes;
  const zeroTableKey = 'zero-table';

  let storyDriver = null;
  let storyAct = 1;
  let activeStation = 'overview';
  let activeCompanionMode = null; // null | 'story-board' | 'shelf-hub' | 'item'
  let activeStoryChapterId = null;
  let userNavigatedAway = false;
  let roomLoadingDone = false;
  let criticalStage = null;
  let worldNotes = null, placeBusy = false, placeNext = null, beneathZone = null;
  let activeSection = 'workspace';
  let workspaceDeckId = getDefaultBoardDeckId();
  let classroomDriver = null, classroomPromise = null;
  let boardStudyId = getDefaultBoardDeckId();
  let boardPage = 0;
  let activeVista = 'overview';
  let introRevealPlayed = false;
  let hasExplicitBootFocus = false;
  let activeItemId = null;
  let activeIntroWidget = null;

  let tourActive = false;
  let tourStep = 0;
  let tourTransitioning = false;
  let editorialWidgetsMounted = false;
  let edHasLabWidget = false;
  let edHasTimelineWidget = false;
  let edHasHonestyWidget = false;
  let drawerTab = 'content';
  let theaterMode = false;
  let catalogOpen = false;
  let focusOpen = false;
  let activeChapterId = null;

  let selectedProcessRecordId = null, selectedDocId = null;
  let dirFilter = 'all', dirLevel = 'all', dirQuery = '', dirGroupFilter = 'all', dirTypeFilter = 'all', edRefLevel = 'all', refShelfFilter = 'all';

  let viewHistory = [];
  let lightboxEntries = [], lightboxIndex = 0;
  let toastTimer = null;

  let welcomeDismissed = false, exploreUnlocked = false, guidedActive = false, guidedStop = 0, surface78Visible = true, surfaceHighlightZero = null;
  let guidedTransitioning = false;
  let truthSubTab = 'truth', truthActiveCard = 'openai';
  let primeGalaxyActive = false, preGalaxyAtmosphere = 'day', galaxyMoodManualOverride = false, preTourAtmosphere = 'day';
  let activeQuestId = 'twin-primes', questTier = 'explore', questBg = 'beginner', questOutMode = 'ai', questParamChoice = null;

  const appendGlossaryFold = (parent, terms, label = uiText('app.glossary')) => {
    const fold = add('details', null, parent, 'cc-evidence-fold');
    fold.style.marginTop = '8px';
    add('summary', label, fold);
    const inner = add('div', null, fold, 'cc-ev-inner');
    appendGlossaryBar(inner, terms);
    return { fold, inner };
  };

  /* 先说人话，再给名字：不懂数学也能读。同一样东西沿用故事里的叫法。 */
  const GLOSSARY_TERMS = i18n.table(() => ({
    [uiText('app.stairTerm')]: uiText('app.stairDef'),
    [uiText('app.zetaTerm')]: uiText('app.zetaDef'),
    [uiText('app.zeroTerm')]: uiText('app.zeroDef'),
    [uiText('app.stripTerm')]: uiText('app.stripDef'),
    [uiText('app.realTerm')]: uiText('app.realDef'),
    [uiText('app.continuationTerm')]: uiText('app.continuationDef'),
    [uiText('app.residualTerm')]: uiText('app.residualDef'),
    'Lean': uiText('app.leanDef'),
  }));

  function closeGlossary() {
    const pop = $('glossaryPopover');
    if (pop) pop.hidden = true;
  }
  $('glossaryClose')?.addEventListener('click', closeGlossary);
  document.addEventListener('click', e => {
    const pop = $('glossaryPopover');
    if (!pop || pop.hidden) return;
    if (!pop.contains(e.target) && !e.target.closest?.('.glossary-term')) closeGlossary();
  });

  function openGlossary(term, anchorEl) {
    const def = GLOSSARY_TERMS[term];
    const pop = $('glossaryPopover');
    if (!def || !pop) return;
    $('glossaryTitle').textContent = term;
    $('glossaryBody').textContent = def;
    pop.hidden = false;
    const rect = anchorEl?.getBoundingClientRect?.();
    if (rect) {
      const top = Math.min(window.innerHeight - 150, Math.max(12, rect.bottom + 8));
      const left = Math.min(window.innerWidth - 316, Math.max(12, rect.left));
      pop.style.top = `${top}px`;
      pop.style.left = `${left}px`;
    }
  }

  function appendGlossaryBar(parent, terms) {
    const valid = (terms || []).filter(t => GLOSSARY_TERMS[t]);
    if (!valid.length) return null;
    const bar = add('div', null, parent, 'glossary-bar');
    add('span', uiText('app.termHint'), bar, 'gb-lbl');
    for (const t of valid) {
      const b = button(t, bar, e => { e.stopPropagation(); openGlossary(t, b); }, 'glossary-term');
    }
    return bar;
  }

  let renderPassToken = 0;
  const eventListeners = new Map();
  function onEvent(event, fn) {
    if (typeof fn !== 'function') return () => {};
    let set = eventListeners.get(event);
    if (!set) { set = new Set(); eventListeners.set(event, set); }
    set.add(fn);
    return () => set.delete(fn);
  }
  function offEvent(event, fn) {
    eventListeners.get(event)?.delete(fn);
  }
  function emitEvent(event, detail) {
    const set = eventListeners.get(event);
    if (set) {
      for (const fn of [...set]) {
        try { fn(detail); } catch (err) { diagnostics.errors.push(String(err?.message ?? err)); }
      }
    }
    if (window.parent && window.parent !== window && event === 'statechange') {
      try {
        window.parent.postMessage({ namespace: 'riemann-classroom', version: 1, event, state: detail }, '*');
      } catch {
        // Ignore cross-origin postMessage restrictions
      }
    }
  }

  function renderProjectIdentity() {
    $('edProjectTitle').textContent = data.project.name;

    $('edProjectSummary').textContent = data.project.summary || '';
    $('edProjectIdentity').textContent = `${data.project.id} · ${data.project.version}`;
    const sectionCounts = {
      workspace: allItems.filter(x => itemSection(x) === 'workspace').length,
      topic: allItems.filter(x => itemSection(x) === 'topic').length,
      continue: allItems.filter(x => itemSection(x) === 'continue').length,
      provenance: allItems.filter(x => itemSection(x) === 'provenance').length
    };
    if ($('catalogCount')) $('catalogCount').textContent = uiText('app.count', allItems.length);
    const dirFilterLabels = {
      all: uiText('app.all', allItems.length),
      workspace: uiText('app.notes', sectionCounts.workspace),
      topic: uiText('app.topics', sectionCounts.topic),
      continue: uiText('app.explorations', sectionCounts.continue),
      provenance: uiText('app.references', sectionCounts.provenance)
    };
    document.querySelectorAll('[data-dir-filter]').forEach(b => {
      const lbl = dirFilterLabels[b.dataset.dirFilter];
      if (lbl) b.textContent = lbl;
    });
  }
  renderProjectIdentity();

  // ── Modern UI Helpers: Toast, Copy, Hash Pill, Back-Stack & Lightbox ──
  function showToast(msg) {
    const el = $('uiToast');
    if (!el) return;
    el.textContent = String(msg || '');
    el.hidden = false;
    requestAnimationFrame(() => { if (!el.hidden) el.classList.add('is-visible'); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove('is-visible');
      setTimeout(() => { if (!el.classList.contains('is-visible')) el.hidden = true; }, 220);
    }, 2000);
  }

  async function copyText(text, label = uiText('app.copied')) {
    const value = String(text ?? '');
    if (!value) return false;
    const ok = await window.ClassroomAgentGuide.writeClipboard(value);
    showToast(ok ? label : uiText('app.copyManual'));
    return ok;
  }

  function appendHashPill(parent, label, fullValue, copyMsg = uiText('app.hashCopied')) {
    if (!fullValue) return null;
    const str = String(fullValue);
    const shortVal = str.length > 22 ? `${str.slice(0, 10)}…${str.slice(-6)}` : str;
    const btn = button('', parent, () => { void copyText(str, copyMsg); }, 'hash-pill');
    btn.title = uiText('app.copyHash', label, str);
    add('span', label, btn, 'hp-lbl');
    add('span', shortVal, btn, 'hp-val');
    add('span', uiText('app.copy'), btn, 'hp-act');
    return btn;
  }

  function appendCodeFrame(parent, text, { lang = 'code', wrap = false, copyLabel = uiText('app.codeCopied') } = {}) {
    const frame = add('div', null, parent, wrap ? 'code-frame is-wrap' : 'code-frame');
    const head = add('div', null, frame, 'code-frame-head');
    add('span', lang || 'code', head);
    const pre = add('pre', String(text ?? ''), frame);
    button(uiText('app.copy'), head, () => { void copyText(pre.textContent, copyLabel); }, 'code-copy');
    return { frame, pre };
  }

  // Store navigation state only. A breadcrumb can outlive the language it was opened in.
  function captureCurrentSnapshot() {
    if (catalogOpen) return { kind: 'catalog' };
    if (!focusOpen) return null;
    if (activeCompanionMode === 'truth-hub') return { kind: 'truth-hub', subTab: truthSubTab };
    if (activeCompanionMode === 'shelf-hub') return { kind: 'shelf-hub' };
    if (activeCompanionMode === 'bench-hub') return { kind: 'bench-hub' };
    if (activeCompanionMode === 'story-board' && activeStoryChapterId) return { kind: 'story-board', chapterId: activeStoryChapterId };
    if (activeItemId) return { kind: 'item', itemId: activeItemId, tab: drawerTab, mode: theaterMode ? 'theater' : 'companion', chapterId: activeChapterId };
    return null;
  }

  function snapshotLabel(snap) {
    switch (snap.kind) {
      case 'catalog': return uiText('app.library');
      case 'truth-hub': return uiText('app.distinguish');
      case 'shelf-hub': return uiText('app.shelfStart');
      case 'bench-hub': return uiText('app.bench');
      case 'story-board': return classroomStoryDeck.chapters.find(c => c.id === snap.chapterId)?.title || uiText('app.beginnerBoard');
      default: return readerLabel(itemById.get(snap.itemId)).title || uiText('app.prevPage');
    }
  }

  function pushHistorySnapshot(snap) {
    if (!snap) return;
    const top = viewHistory[viewHistory.length - 1];
    if (top && top.kind === snap.kind && top.itemId === snap.itemId && top.chapterId === snap.chapterId) return;
    viewHistory.push(snap);
    if (viewHistory.length > 12) viewHistory.shift();
  }

  const IPAD_CHAPTER_LABELS = window.ClassroomI18n.table(() => [uiText('app.stop01'), uiText('app.stop02'), uiText('app.stop03'), uiText('app.stop04'), uiText('app.stop05')]);
  const FN_ICON_EXPAND = '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.5 3.5h4v4M16.5 3.5l-5 5M7.5 16.5h-4v-4M3.5 16.5l5-5"/></svg>';
  const FN_ICON_COLLAPSE = '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.5 7.5h-4v-4M12.5 7.5l4-4M3.5 12.5h4v4M7.5 12.5l-4 4"/></svg>';

  function syncHistoryChrome() {
    const row = $('drawerCrumbRow');
    const btn = $('drawerBackBtn');
    const trail = $('drawerCrumbTrail');
    if (row && btn && trail) {
      if (focusOpen && viewHistory.length) {
        const label = snapshotLabel(viewHistory[viewHistory.length - 1]);
        btn.textContent = uiText('app.back', label.length > 16 ? label.slice(0, 15) + '…' : label);
        trail.textContent = viewHistory.length > 1 ? viewHistory.slice(-3).map(snapshotLabel).join(' / ') : '';
        row.hidden = false;
      } else if (focusOpen && onIpad()) {
        const chIdx = Math.max(0, Math.min(4, (storyDriver?.getAct?.() || storyAct || 1) - 1));
        btn.textContent = uiText('app.return', IPAD_CHAPTER_LABELS[chIdx]);
        trail.textContent = uiText('common.title');
        row.hidden = false;
      } else {
        row.hidden = true;
      }
    }
    const catRow = $('catalogCrumbRow');
    const catBtn = $('catalogBackBtn');
    const catTrail = $('catalogCrumbTrail');
    if (catRow && catBtn && catTrail) {
      if (catalogOpen && onIpad()) {
        const chIdx = Math.max(0, Math.min(4, (storyDriver?.getAct?.() || storyAct || 1) - 1));
        catBtn.textContent = uiText('app.return', IPAD_CHAPTER_LABELS[chIdx]);
        catTrail.textContent = uiText('common.title');
        catRow.hidden = false;
      } else {
        catRow.hidden = true;
      }
    }
  }

  function popHistory() {
    const prev = viewHistory.pop();
    if (!prev) { closeDrawers(false); return; }
    if (prev.kind === 'catalog') openCatalogDrawer({ fromBack: true });
    else if (prev.kind === 'truth-hub') openTruthHub({ subTab: prev.subTab, fromBack: true });
    else if (prev.kind === 'shelf-hub') openShelfHub({ fromBack: true });
    else if (prev.kind === 'bench-hub') openBenchHub({ fromBack: true });
    else if (prev.kind === 'story-board') openStoryBoard(prev.chapterId, { fromBack: true });
    else if (prev.kind === 'item') openItem(prev.itemId, { tab: prev.tab, mode: prev.mode, chapterId: prev.chapterId, focusScene: false, fromBack: true });
  }
  $('drawerBackBtn')?.addEventListener('click', popHistory);
  $('catalogBackBtn')?.addEventListener('click', () => closeDrawers(false));

  function renderLightbox() {
    const box = $('imageLightbox');
    if (!box || !lightboxEntries.length) return;
    const i = Math.max(0, Math.min(lightboxEntries.length - 1, lightboxIndex));
    lightboxIndex = i;
    const entry = lightboxEntries[i];
    $('lightboxTitle').textContent = entry.title || uiText('app.image');
    $('lightboxCounter').textContent = lightboxEntries.length > 1 ? `${i + 1} / ${lightboxEntries.length}` : (entry.metaLine || '');
    const img = $('lightboxImg');
    img.alt = entry.title || '';
    img.removeAttribute('src');
    if (entry.resourceId) applyImageResource(img, entry.resourceId);
    $('lightboxCaption').textContent = [entry.note, entry.metaLine].filter(Boolean).join(' · ');
    $('lightboxPrev').disabled = i === 0;
    $('lightboxNext').disabled = i === lightboxEntries.length - 1;
    $('lightboxPrev').hidden = lightboxEntries.length <= 1;
    $('lightboxNext').hidden = lightboxEntries.length <= 1;
  }

  function openLightbox(entries, startIndex = 0) {
    if (!entries?.length) return;
    lightboxEntries = entries;
    lightboxIndex = Math.max(0, Math.min(entries.length - 1, startIndex));
    renderLightbox();
    const box = $('imageLightbox');
    box.hidden = false;
    requestAnimationFrame(() => box.classList.add('is-open'));
  }

  function closeLightbox() {
    const box = $('imageLightbox');
    if (!box || box.hidden) return;
    box.classList.remove('is-open');
    setTimeout(() => { if (!box.classList.contains('is-open')) box.hidden = true; }, 190);
  }
  $('lightboxBg')?.addEventListener('click', closeLightbox);
  $('lightboxClose')?.addEventListener('click', closeLightbox);
  $('lightboxPrev')?.addEventListener('click', () => { if (lightboxIndex > 0) { lightboxIndex--; renderLightbox(); } });
  $('lightboxNext')?.addEventListener('click', () => { if (lightboxIndex < lightboxEntries.length - 1) { lightboxIndex++; renderLightbox(); } });

  // Markdown renderer (heading anchors + copyable dark-pine code frames + TOC export)
  function inlineText(parent, text) {
    const token = /(\*\*[^\n]+?\*\*(?!\*)|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\)|(?<!\*)\*[^*\n]+\*(?!\*))/g;
    let last = 0;
    for (const m of String(text).matchAll(token)) {
      parent.append(text.slice(last, m.index));
      const v = m[0];
      if (v.startsWith('**')) inlineText(add('strong', null, parent), v.slice(2, -2));
      else if (v.startsWith('`')) add('code', v.slice(1, -1), parent);
      else if (v.startsWith('*')) add('em', v.slice(1, -1), parent);
      else {
        const link = v.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
        const a = add('a', link[1], parent);
        a.href = link[2]; a.target = '_blank'; a.rel = 'noopener noreferrer';
      }
      last = m.index + v.length;
    }
    parent.append(text.slice(last));
  }
  function renderMarkdown(text, parent, headingPrefix = 'doc-h-') {
    parent.replaceChildren();
    let codeBuf = null, codeLang = '', list = null, para = [];
    const headings = [];
    const lines = String(text || '').split(/\r?\n/);
    const prose = (tag, val, target = parent) => { const e = add(tag, null, target); inlineText(e, val); return e; };
    const flush = () => { if (para.length) { prose('p', para.join('\n')); para = []; } list = null; };
    const cells = line => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(x => x.trim());
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const fence = line.match(/^```(\S*)/);
      if (fence) {
        flush();
        if (codeBuf !== null) {
          appendCodeFrame(parent, codeBuf.replace(/\n$/, ''), { lang: codeLang || 'code' });
          codeBuf = null; codeLang = '';
        } else {
          codeBuf = ''; codeLang = fence[1] || 'code';
        }
        continue;
      }
      if (codeBuf !== null) { codeBuf += line + '\n'; continue; }
      if (line.includes('|') && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1] || '')) {
        flush();
        const wrap = add('div', null, parent, 'table-wrap'), table = add('table', null, wrap), head = add('thead', null, table), tr = add('tr', null, head);
        cells(line).forEach(c => prose('th', c, tr));
        const body = add('tbody', null, table);
        i++;
        while (i + 1 < lines.length && lines[i + 1].includes('|') && lines[i + 1].trim()) {
          i++; const row = add('tr', null, body); cells(lines[i]).forEach(c => prose('td', c, row));
        }
        continue;
      }
      const h = line.match(/^(#{1,6})\s+(.+)$/);
      if (h) {
        flush();
        const lvl = Math.min(4, h[1].length);
        const hEl = prose('h' + lvl, h[2]);
        const id = headingPrefix + headings.length;
        hEl.id = id;
        headings.push({ level: lvl, text: hEl.textContent.trim(), id });
        continue;
      }
      if (/^\s*---+\s*$/.test(line)) { flush(); add('hr', null, parent); continue; }
      const bq = line.match(/^>\s?(.*)$/);
      if (bq) { flush(); prose('blockquote', bq[1]); continue; }
      const li = line.match(/^\s*(?:[-*+]|\d+\.)\s+(.+)$/);
      if (li) {
        if (para.length) { prose('p', para.join('\n')); para = []; }
        if (!list) list = add(/^\s*\d/.test(line) ? 'ol' : 'ul', null, parent);
        prose('li', li[1], list); continue;
      }
      if (!line.trim()) { flush(); continue; }
      para.push(line);
    }
    if (codeBuf !== null) appendCodeFrame(parent, codeBuf.replace(/\n$/, ''), { lang: codeLang || 'code' });
    flush();
    return { headings };
  }

  function miniChart(parent, id, label) {
    const canvas = add('canvas', null, parent, 'mini-chart');
    canvas.id = id; canvas.width = 640; canvas.height = 184;
    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', label);
    return (points, index) => {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, 640, 184);
      if (!points.length) return;
      const xs = points.map(p => Number(p[0])), ys = points.map(p => Number(p[1]));
      const lo = Math.min(...ys), hi = Math.max(...ys);
      const left = 18, top = 16, w = 604, h = 148;
      const x = i => left + w * (xs[i] - xs[0]) / (xs.at(-1) - xs[0] || 1);
      const y = i => top + h * (1 - (ys[i] - lo) / (hi - lo || 1));
      ctx.strokeStyle = 'rgba(22,54,45,0.1)'; ctx.lineWidth = 1;
      for (let g = 0; g <= 3; g++) {
        const gy = top + (h * g) / 3;
        ctx.beginPath(); ctx.moveTo(left, gy); ctx.lineTo(left + w, gy); ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(x(0), top + h);
      points.forEach((_, i) => ctx.lineTo(x(i), y(i)));
      ctx.lineTo(x(points.length - 1), top + h); ctx.closePath();
      ctx.fillStyle = 'rgba(43,109,89,0.13)'; ctx.fill();
      ctx.beginPath();
      points.forEach((_, i) => i ? ctx.lineTo(x(i), y(i)) : ctx.moveTo(x(i), y(i)));
      ctx.strokeStyle = '#1f5e4b'; ctx.lineWidth = 3; ctx.stroke();
      const sel = Math.max(0, Math.min(points.length - 1, index));
      const sx = x(sel), sy = y(sel);
      ctx.beginPath(); ctx.arc(sx, sy, 10, 0, Math.PI * 2); ctx.fillStyle = 'rgba(168,80,48,0.22)'; ctx.fill();
      ctx.beginPath(); ctx.arc(sx, sy, 5.5, 0, Math.PI * 2); ctx.fillStyle = '#a85030'; ctx.fill();
      ctx.strokeStyle = '#fcfaf3'; ctx.lineWidth = 2; ctx.stroke();
      canvas.dataset.selectedIndex = String(sel);
    };
  }

  function rangeControl(id, label, max, value, parent, onChange, min = 0) {
    const l = add('label', label, parent); l.htmlFor = id;
    const input = add('input', null, parent);
    input.id = id; input.type = 'range'; input.min = min; input.max = max; input.value = value;
    input.addEventListener('input', () => onChange(Number(input.value)));
    return input;
  }

  function renderSubTabs(parent, items, activeKey, onSelect) {
    const bar = add('div', null, parent, 'sub-tabs');
    bar.setAttribute('role', 'tablist');
    for (const [key, label] of items) {
      const b = button(label, bar, () => onSelect(key));
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(key === activeKey));
    }
    return bar;
  }

  function resolveFocusSpineLabel() {
    if (activeCompanionMode === 'truth-hub') return uiText('app.stopLine');
    if (activeCompanionMode === 'bench-hub') return uiText('app.bench');
    if (activeCompanionMode === 'story-board') {
      if (activeStoryChapterId === 'story:seven-eighths' || activeStoryChapterId === 'story:limits' || activeStoryChapterId === 'board:2026') return uiText('app.stopLine');
      if (activeStoryChapterId === 'story:legacy' || activeStoryChapterId === 'story:precision' || activeStoryChapterId === 'board:machine') return uiText('app.bench');
      if (activeStoryChapterId === 'story:continue' || activeStoryChapterId === 'board:you') return uiText('app.shelf');
      return uiText('app.board');
    }
    if (activeCompanionMode === 'media') return uiText('app.shelf');
    if (activeCompanionMode === 'shelf-hub') return uiText('app.shelf');
    const item = activeItemId ? itemById.get(activeItemId) : null;
    if (item?.kind === 'study-narrative' || item?.kind === 'html-video') return uiText('app.room');
    if (item?.kind === 'proof-reader') return activeStation === 'shelf' ? uiText('app.shelf') : uiText('app.stopLine');
    if (item?.kind === 'gallery') return uiText('app.bench');
    if (item?.kind === 'experiment') return uiText('app.bench');
    return uiText('app.room');
  }

  function triggerSheetEnter(el) {
    if (!el) return;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.classList.remove('is-fn-enter');
    void el.offsetWidth;
    el.classList.add('is-fn-enter');
  }

  function syncIpadSheetBounds() {
    if (!onIpad()) return;
    const dev = document.querySelector('#presentation-story .ipad-device');
    if (dev && (focusOpen || catalogOpen)) {
      dev.style.setProperty('--ipad-rx', '0deg');
      dev.style.setProperty('--ipad-ry', '0deg');
    }
    const scr = document.querySelector('#presentation-story .ipad-screen');
    if (!scr) return;
    const r = scr.getBoundingClientRect();
    if (r.width < 20 || r.height < 20) return;
    const stacked = r.width < 680 || Boolean(document.querySelector('#presentation-story.is-stacked'));
    const pad = stacked ? 0 : 12;
    const outerR = stacked ? (r.width < 560 ? 18 : 21) : 25;
    const innerR = stacked ? outerR : 20;
    const st = document.documentElement.style;
    st.setProperty('--ip-scr-l', `${r.left.toFixed(1)}px`);
    st.setProperty('--ip-scr-t', `${r.top.toFixed(1)}px`);
    st.setProperty('--ip-scr-w', `${r.width.toFixed(1)}px`);
    st.setProperty('--ip-scr-h', `${r.height.toFixed(1)}px`);
    st.setProperty('--ip-scr-pad', `${pad}px`);
    st.setProperty('--ip-scr-r', `${innerR}px`);
    st.setProperty('--ip-scr-r-outer', `${outerR}px`);
  }

  window.addEventListener('resize', () => {
    if (onIpad() && (focusOpen || catalogOpen)) {
      requestAnimationFrame(syncIpadSheetBounds);
    }
  });

  window.addEventListener('pointermove', e => {
    if (!focusOpen && !catalogOpen) return;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const sheet = focusOpen ? $('focusDrawer') : $('catalogDrawer');
    if (!sheet) return;
    const r = sheet.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const ang = Math.atan2(e.clientX - cx, -(e.clientY - cy)) * 180 / Math.PI;
    const ex = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
    const ey = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
    const o = 0.14 + Math.max(0, 1 - Math.hypot(ex, ey) / 260) * 0.86;
    sheet.style.setProperty('--spec-a', `${(ang - 40).toFixed(1)}deg`);
    sheet.style.setProperty('--spec-o', o.toFixed(3));
  }, { passive: true });

  // ── Surface Mode Controller: Live Companion Side Panel vs Centered Theater Stage ──
  // One accessible switch follows the active surface, including native modal dialogs.
  function syncLanguageButton() {
    const button = $('languageToggle');
    if ($('mathToolDialog').open) return;
    const actions = !focusOpen && !catalogOpen && !$('presentation-story').hidden
      ? document.querySelector('#presentation-story .ipad-top-actions') : null;
    if (actions) {
      if (button.parentElement !== actions) actions.append(button);
    } else if (button.parentElement !== document.body) $('classroom-locales').before(button);
  }

  function syncSurfaceLayout() {
    syncLanguageButton();
    const cat = $('catalogDrawer');
    const foc = $('focusDrawer');
    const bg = $('drawerBackdrop');

    if (onIpad() && (focusOpen || catalogOpen)) {
      syncIpadSheetBounds();
    }

    cat.classList.toggle('is-open', catalogOpen);
    cat.setAttribute('aria-hidden', String(!catalogOpen));

    foc.classList.toggle('is-theater', theaterMode);
    foc.classList.toggle('is-open', focusOpen);
    foc.setAttribute('aria-hidden', String(!focusOpen));

    const showBackdrop = (focusOpen && theaterMode) || (catalogOpen && onIpad());
    bg.classList.toggle('is-visible', showBackdrop);

    const isMobileSheet = window.innerWidth <= 680;
    const hasCompanion = (catalogOpen || (focusOpen && !theaterMode)) && onSite();
    document.body.classList.toggle('has-companion', hasCompanion && !isMobileSheet);
    document.body.classList.toggle('has-sheet', hasCompanion && isMobileSheet);
    document.body.classList.toggle('has-theater', Boolean(focusOpen && theaterMode));

    // Measure actual companion drawer width so the focused 3D exhibit centers cleanly in the left viewport.
    if (inRoom()) {
      if (hasCompanion && !isMobileSheet) {
        const panelEl = catalogOpen ? cat : foc;
        const measured = Math.round(panelEl.getBoundingClientRect().width || 432);
        classroomDriver?.setPanelOffset(measured + 18);
      } else {
        classroomDriver?.setPanelOffset(0);
      }
    } else if (inWorld()) syncWorldShift();

    const tgl = $('toggleDrawerMode');
    tgl.hidden = !onSite() || activeCompanionMode === 'story-board' || activeCompanionMode === 'shelf-hub' || activeCompanionMode === 'bench-hub';
    tgl.innerHTML = theaterMode ? FN_ICON_COLLAPSE : FN_ICON_EXPAND;
    const tglLabel = theaterMode ? (inWorld() ? uiText('app.collapseWorld') : uiText('app.collapseRoom')) : uiText('app.fullscreen');
    tgl.title = tglLabel;
    tgl.setAttribute('aria-label', tglLabel);
    const openIpadBtn = $('openInIpadBtn');
    if (openIpadBtn) openIpadBtn.hidden = !onSite() || !focusOpen;
    syncHistoryChrome();
    diagnostics.drawerMode = focusOpen ? (theaterMode ? 'theater' : 'companion') : (catalogOpen ? 'directory' : null);
    syncSpatialPinsVisibility();
  }

  function openCatalogDrawer(opts = {}) {
    if (inRoom()) return openResearchView('shelf');
    if (!tourTransitioning) exitTour({ silent: true });
    if (primeGalaxyActive) exitPrimeGalaxyStation({ restoreAtmosphere: true });
    renderPassToken++;
    if (opts.fromBack !== true) {
      viewHistory = [];
      dirQuery = typeof opts.query === 'string' ? opts.query : '';
      const currentHome = (inWorld() || store.get('inside')) ? (store.get('place') === 'front' ? 'all' : store.get('place')) : inRoom() ? 'room' : 'all';
      dirGroupFilter = typeof opts.group === 'string' ? opts.group : currentHome;
      dirTypeFilter = 'all';
    }
    $('dirSearch').value = dirQuery;
    if (opts.filter) {
      const mappedFilter = opts.filter === 'deliverable' ? 'workspace' : opts.filter === 'reference' ? 'all' : opts.filter;
      if (VALID_DIR_FILTERS.has(mappedFilter)) {
        dirFilter = mappedFilter;
        document.querySelectorAll('[data-dir-filter]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.dirFilter === dirFilter)));
      }
    }
    if (opts.level && ['all', 'beginner', 'intermediate', 'research'].includes(opts.level)) {
      dirLevel = opts.level;
      document.querySelectorAll('[data-dir-level]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.dirLevel === dirLevel)));
    }
    if (opts.fromBack === true && typeof opts.query === 'string') {
      dirQuery = opts.query;
      $('dirSearch').value = dirQuery;
    }
    if ($('dirSearchClear')) $('dirSearchClear').hidden = !dirQuery;
    focusOpen = false;
    theaterMode = false;
    activeItemId = null;
    activeCompanionMode = null;
    activeStoryChapterId = null;
    activeIntroWidget = null;

    diagnostics.activeItemId = null;
    catalogOpen = true;
    const catSpine = $('catalogSpineLbl');
    if (catSpine) catSpine.textContent = uiText('app.libraryCount', libraryTotal());
    renderCatalogDirectory();
    syncSurfaceLayout();
    syncSectionChrome();
    triggerSheetEnter($('catalogDrawer'));
    emitEvent('statechange', getPublicState());
  }

  function closeDrawers(easeCameraHome = false, opts = {}) {
    renderPassToken++;
    if (!opts.keepPrimeGalaxy && primeGalaxyActive) exitPrimeGalaxyStation({ restoreAtmosphere: true });
    const wasFocus = focusOpen;
    const prevItemId = activeItemId;
    catalogOpen = false;
    focusOpen = false;
    theaterMode = false;
    activeItemId = null;
    activeCompanionMode = null;
    activeStoryChapterId = null;
    activeIntroWidget = null;

    viewHistory = [];
    diagnostics.activeItemId = null;
    // Immediately stop any active sandboxed film/video audio instead of waiting for fade-out cleanup.
    const activeMediaFrame = $('mediaFrame');
    if (activeMediaFrame) {
      activeMediaFrame.srcdoc = '';
      activeMediaFrame.remove();
    }
    syncSurfaceLayout();
    syncSectionChrome();
    setTimeout(() => { if (!focusOpen) $('drawerBody').replaceChildren(); }, 220);
    if (easeCameraHome && wasFocus && inRoom()) {
      classroomDriver?.home();
    }
    if (wasFocus) emitEvent('itemclose', { itemId: prevItemId });
    emitEvent('statechange', getPublicState());
  }

  function unlockExploreMode() {
    exploreUnlocked = true;
    welcomeDismissed = true;
    guidedActive = false;
    primeGalaxyActive = false;
    galaxyMoodManualOverride = false;
    classroomDriver?.setPrimeGalaxyState?.({ visible: false });
    classroomDriver?.setSurfaceTheaterMode?.(false);
    classroomDriver?.triggerSurfaceHeartbeat?.({ active: false });
    classroomDriver?.setSurfaceProbe?.(0.5, false);
    const restoreTo = preTourAtmosphere || 'day';
    if (mood() !== restoreTo) setAtmosphere(restoreTo, { silent: true });
    preTourAtmosphere = 'day';
    syncSectionChrome();
    emitEvent('statechange', getPublicState());
    return true;
  }
  // ── Minimal 3D-Core Spatial Chrome ──
  /* Which of the room's three zones the viewer is standing in. The room's own secondary navigation reads this. */
  function currentRoomZone() {
    if (!inRoom()) return null;
    const v = window.ResearchRoom?.state?.view;
    if (v && ['wall', 'shelf', 'screen', 'bench', 'desk'].includes(v)) return v;
    const z = store.get('zone');
    return z && z !== 'home' ? z : null;
  }
  function syncSectionChrome() {
    diagnostics.activeSection = activeSection;
    document.querySelectorAll('[data-ed-section]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.edSection === activeSection)));
    document.querySelectorAll('[data-station]').forEach(b => {
      const pressed = worldReady() && onSite() ? PlaceState.byStation(b.dataset.station)?.id === store.get('place') : (guidedActive || primeGalaxyActive) ? b.dataset.station === 'planetarium' : b.dataset.station === activeStation;
      b.setAttribute('aria-pressed', String(pressed));
    });
    const zone = currentRoomZone();
    const zoneNav = $('roomZones');
    if (zoneNav) {
      zoneNav.hidden = true;
      zoneNav.querySelectorAll('[data-zone]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.zone === zone)));
    }
    const backWorld = $('backToWorld');
    if (backWorld) backWorld.hidden = !inRoom();
    const showCalm = inRoom() && !worldReady()
      && !exploreUnlocked && !guidedActive && !primeGalaxyActive && !userNavigatedAway
      && !focusOpen && !catalogOpen && activeVista === 'overview' && boardStudyId === 'classroom-story';
    const showGuided = inRoom() && guidedActive;
    const showGalaxyStation = inRoom() && primeGalaxyActive && !guidedActive;
    document.body.classList.toggle('first-visit-calm', showCalm);
    document.body.classList.toggle('guided-active', showGuided);
    document.body.classList.toggle('galaxy-station-active', showGalaxyStation);
    const wr = $('welcomeRibbon');
    if (wr) wr.hidden = !showCalm;
    const gb = $('guidedBar');
    if (gb) gb.hidden = true;
    const gsc = $('guidedStageCard');
    if (gsc) gsc.hidden = !showGalaxyStation;
    const expBtn = $('exploreModeBtn');
    if (expBtn) {
      expBtn.hidden = !inRoom();
      expBtn.title = uiText('app.listen');
    }
    updateSpatialPins();
    renderDeskIpadPreview();
    syncPlaceChrome();
    syncResearchRoom();
  }

  function renderDeskIpadPreview() {
    const cv = $('deskIpadPreviewCanvas');
    if (!cv || !cv.getContext) return;
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const night = mood() === 'night';
    if (inRoom()) {
      // Live miniature iPadOS 18 Research Room screen inside the physical desk-corner iPad
      const bg = night ? '#000000' : '#F5F5F7';
      const card = night ? '#1C1C1E' : '#FFFFFF';
      const track = night ? 'rgba(118,118,128,0.28)' : 'rgba(118,118,128,0.11)';
      const thumb = night ? '#3A3A3C' : '#FFFFFF';
      const ink = night ? '#F5F5F7' : '#1D1D1F';
      const muted = night ? '#98989D' : '#6E6E73';
      const accent = night ? '#34C78A' : '#0F5C49';
      const accentSoft = night ? 'rgba(52,199,138,0.18)' : 'rgba(15,92,73,0.11)';
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      // Subtle top frosted bar
      ctx.fillStyle = night ? 'rgba(28,28,30,0.88)' : 'rgba(245,245,247,0.88)';
      ctx.fillRect(0, 0, W, 38);
      ctx.fillStyle = night ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(0, 38, W, 1);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = ink;
      ctx.font = 'bold 12px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(uiText('common.title'), 14, 19, (W - 112) / 2 - 19);
      // Centered floating segmented pill bar (2 tabs matching pure dashboard iPad: 总览 / 动态)
      const segW = 112, segX = (W - segW) / 2, segLabels = [uiText('app.overviewTab'), uiText('app.feed')], cellW = (segW - 5) / segLabels.length;
      ctx.fillStyle = track;
      ctx.beginPath(); ctx.roundRect(segX, 9, segW, 20, 10); ctx.fill();
      ctx.fillStyle = thumb;
      ctx.beginPath(); ctx.roundRect(segX + 2.5, 11.5, cellW, 15, 7.5); ctx.fill();
      ctx.font = '500 8.5px -apple-system, "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      segLabels.forEach((lbl, i) => {
        ctx.fillStyle = i === 0 ? ink : muted;
        ctx.fillText(lbl, segX + 2.5 + cellW * (i + 0.5), 19);
      });
      // Right put-down pill
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.roundRect(W - 50, 10, 36, 18, 9); ctx.fill();
      ctx.fillStyle = card;
      ctx.font = '600 8px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(uiText('app.putDown'), W - 32, 19);
      // Dashboard status strip
      ctx.textAlign = 'left';
      ctx.fillStyle = card;
      ctx.beginPath(); ctx.roundRect(14, 52, W - 28, 26, 10); ctx.fill();
      ctx.fillStyle = agentBridgeConnected ? '#30D158' : muted;
      ctx.beginPath(); ctx.arc(28, 65, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ink;
      ctx.font = '500 9.5px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(agentBridgeConnected ? uiText('app.connected', agentBoardCards.length) : uiText('app.dashboard'), 38, 65);
      // Three core cards matching North Wall boards 03 / 04 / 05
      const cardData = [
        ['Family 003', uiText('app.partial'), '09-30'],
        [uiText('app.alpoge'), uiText('app.checked'), '11-20'],
        ['Family 384', uiText('app.extended'), '12-12']
      ];
      const cw = (W - 44) / 3;
      cardData.forEach(([t, s, d], i) => {
        const cx = 14 + i * (cw + 8), cy = 92, ch = 122;
        ctx.fillStyle = card;
        ctx.beginPath(); ctx.roundRect(cx, cy, cw, ch, 13); ctx.fill();
        ctx.strokeStyle = night ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.06)';
        ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = muted;
        ctx.font = '600 8.5px -apple-system, sans-serif';
        ctx.fillText(d, cx + 10, cy + 20);
        ctx.fillStyle = ink;
        ctx.font = '700 11.5px -apple-system, "PingFang SC", sans-serif';
        ctx.fillText(t, cx + 10, cy + 44);
        ctx.fillStyle = muted;
        ctx.font = '400 9px -apple-system, "PingFang SC", sans-serif';
        ctx.fillText(s, cx + 10, cy + 66);
        ctx.fillStyle = accentSoft;
        ctx.beginPath(); ctx.roundRect(cx + 10, cy + 88, 56, 20, 10); ctx.fill();
        ctx.fillStyle = accent;
        ctx.font = '600 8.5px -apple-system, "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(uiText('app.openArchive'), cx + 38, cy + 98);
        ctx.textAlign = 'left';
      });
      return;
    }
    const act = actForClassroomState();

    // Near-flat lit air + one floor light pool (matches the handheld field-note layout)
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    if (night) {
      bg.addColorStop(0, '#161C20');
      bg.addColorStop(1, '#0A0D0F');
    } else {
      bg.addColorStop(0, '#F0ECE3');
      bg.addColorStop(1, '#D9D2C4');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const px = W * 0.535, py = H * 0.79;
    ctx.save();
    ctx.translate(px, py); ctx.scale(1, 0.42);
    const pg = ctx.createRadialGradient(0, 0, 4, 0, 0, W * 0.36);
    pg.addColorStop(0, night ? 'rgba(236,198,118,0.26)' : 'rgba(255,252,244,0.95)');
    pg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.arc(0, 0, W * 0.36, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    const ink = night ? '#F0EBDC' : '#151F1A';
    const sub = night ? 'rgba(239,234,217,0.24)' : 'rgba(20,30,25,0.16)';
    ctx.textBaseline = 'middle';

    // Wordmark (left) + floating top dock (center) with the active chapter wearing card paper
    ctx.textAlign = 'left';
    ctx.fillStyle = ink;
    ctx.font = '600 8px "PingFang SC", system-ui, sans-serif';
    ctx.fillText(uiText('common.title'), 14, 15, W * .3 - 19);
    const dockW = W * 0.4, dockX = (W - dockW) / 2, dockY = 6, dockH = 17;
    ctx.fillStyle = night ? '#0C1215' : '#1A3029';
    ctx.beginPath(); ctx.roundRect(dockX, dockY, dockW, dockH, 6); ctx.fill();
    const markG = ctx.createLinearGradient(dockX + 2, dockY + 2, dockX + 15, dockY + 15);
    markG.addColorStop(0, '#F0D28C'); markG.addColorStop(1, '#9C7329');
    ctx.fillStyle = markG;
    ctx.beginPath(); ctx.roundRect(dockX + 2.5, dockY + 2.5, 12, 12, 4); ctx.fill();
    const segX0 = dockX + 19, segW = (dockW - 40) / 5;
    for (let i = 0; i < 5; i++) {
      const on = i === act - 1;
      ctx.fillStyle = on ? (night ? '#F2EEE4' : '#FBF9F4') : 'rgba(239,233,218,0.32)';
      if (on) { ctx.beginPath(); ctx.roundRect(segX0 + i * segW, dockY + 2.5, segW - 2, 12, 4); ctx.fill(); }
      else ctx.fillRect(segX0 + i * segW + segW * 0.28, dockY + 7.5, segW * 0.4, 2);
    }
    ctx.fillStyle = '#DDBB72';
    ctx.fillRect(dockX + dockW - 15, dockY + 7.5, 9, 2);
    ctx.strokeStyle = night ? 'rgba(239,234,217,0.4)' : 'rgba(20,30,25,0.32)';
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(W - 30, 14.5, 6, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = night ? '#EFEAD9' : '#1E463A';
    ctx.beginPath(); ctx.arc(W - 15, 14.5, 6, 0, Math.PI * 2); ctx.fill();

    // Editorial (left): numbered eyebrow, light two-line headline, lede bars, primary pill
    const heads = { 1: [uiText('app.tile1a'), uiText('app.tile1b')], 2: [uiText('app.tile2a'), uiText('app.tile2b')], 3: [uiText('app.tile3a'), uiText('app.tile3b')], 4: [uiText('app.tile4a'), uiText('app.tile4b')], 5: [uiText('app.tile5a'), uiText('app.tile5b')] };
    ctx.fillStyle = night ? '#E2BC6C' : '#94691F';
    ctx.font = '400 7px "Helvetica Neue", system-ui, sans-serif';
    ctx.fillText(`0${act}`, 14, 42);
    ctx.fillStyle = sub; ctx.fillRect(28, 41.5, 10, 0.8);
    ctx.fillStyle = ink;
    ctx.font = '300 17px "PingFang SC", "Hiragino Sans GB", system-ui, sans-serif';
    (heads[act] || heads[1]).forEach((line, li) => ctx.fillText(line, 13, 62 + li * 21));
    ctx.fillStyle = sub;
    ctx.fillRect(14, 102, 86, 2.4);
    ctx.fillRect(14, 109, 74, 2.4);
    ctx.fillRect(14, 116, 52, 2.4);
    ctx.fillStyle = night ? '#EFEAD9' : '#1E463A';
    ctx.beginPath(); ctx.roundRect(14, 128, 50, 14, 7); ctx.fill();
    // Stats foot (bottom-left)
    ctx.fillStyle = sub; ctx.fillRect(14, H - 40, 98, 0.8);
    ctx.fillStyle = ink;
    ctx.font = '200 15px "Helvetica Neue", system-ui, sans-serif';
    const zeroCount = String(data.mathData.zeros.length);
    const statVals = { 1: ['½', zeroCount], 2: ['7/8', '25%'], 3: ['3', zeroCount], 4: ['2026', '2027'], 5: [String(allItems.length), String(INTERACTIVE_LAB_ENTRIES.length)] };
    (statVals[act] || statVals[1]).forEach((v, vi) => ctx.fillText(v, 14 + vi * 52, H - 27));
    ctx.fillStyle = sub;
    ctx.fillRect(14, H - 15, 30, 2); ctx.fillRect(66, H - 15, 30, 2);

    // Field-note card (right, behind the sculpture): spine, label dot, title, body, knob
    const cx0 = W * 0.705, cy0 = 30, cw = W * 0.265, chh = H * 0.62;
    ctx.save();
    ctx.shadowColor = night ? 'rgba(0,0,0,0.55)' : 'rgba(38,32,22,0.22)';
    ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
    ctx.fillStyle = night ? '#F2EEE4' : '#FBF9F4';
    ctx.beginPath(); ctx.roundRect(cx0, cy0, cw, chh, 7); ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(20,30,25,0.1)'; ctx.fillRect(cx0 + 12, cy0 + 6, 0.8, chh - 12);
    ctx.fillStyle = '#94691F';
    ctx.beginPath(); ctx.arc(cx0 + 6.2, cy0 + 9, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#B23A27';
    ctx.beginPath(); ctx.arc(cx0 + 20, cy0 + 12, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(148,105,31,0.7)'; ctx.fillRect(cx0 + 24, cy0 + 11.2, 22, 1.8);
    ctx.fillStyle = '#17221C'; ctx.fillRect(cx0 + 18, cy0 + 22, cw - 32, 4); ctx.fillRect(cx0 + 18, cy0 + 30, cw - 48, 4);
    ctx.fillStyle = 'rgba(20,30,25,0.18)';
    for (let r = 0; r < 4; r++) ctx.fillRect(cx0 + 18, cy0 + 44 + r * 7, cw - 30 - (r % 2) * 14, 2);
    ctx.fillStyle = '#1E463A';
    ctx.beginPath(); ctx.arc(cx0 + cw - 11, cy0 + chh - 11, 6, 0, Math.PI * 2); ctx.fill();

    // Stepped museum plinth (center) under a softer, slightly smaller sculpture
    ctx.save();
    ctx.translate(px, py); ctx.scale(0.74, 0.74); ctx.translate(-px, -py);
    ctx.fillStyle = night ? '#1B2228' : '#C9C0B1';
    ctx.beginPath(); ctx.ellipse(px, py + 9, 66, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = night ? '#ECE5D8' : '#EAE4DA';
    ctx.beginPath(); ctx.ellipse(px, py, 56, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#C99B3E'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = night ? 'rgba(232,198,122,0.6)' : 'rgba(30,70,58,0.55)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const rx = Math.cos(a) * 48, ry = Math.sin(a) * 10;
      ctx.beginPath(); ctx.moveTo(px + rx, py + ry); ctx.lineTo(px + rx + Math.sin(i) * 1.5, py + ry - 5 - (i % 3) * 2); ctx.stroke();
    }
    ctx.strokeStyle = act === 2 ? '#C9482E' : (night ? 'rgba(94,199,162,0.5)' : 'rgba(30,70,58,0.34)');
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(px, py, 34, 7, 0, 0, Math.PI * 2); ctx.stroke();

    // Miniature 3D sculpture matching the linked chapter
    if (act === 1) {
      ctx.strokeStyle = '#C9482E'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(px - 62, py - 50); ctx.lineTo(px + 62, py - 50); ctx.stroke();
      ctx.strokeStyle = night ? '#4FB694' : '#1E463A'; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(px - 58, py - 50);
      ctx.bezierCurveTo(px - 32, py - 92, px - 6, py - 10, px + 18, py - 54);
      ctx.bezierCurveTo(px + 34, py - 84, px + 46, py - 24, px + 58, py - 50);
      ctx.stroke();
      [-34, 0, 32].forEach(dx => {
        ctx.fillStyle = '#DFB154';
        ctx.beginPath(); ctx.arc(px + dx, py - 50, 5.5, 0, Math.PI * 2); ctx.fill();
      });
    } else if (act === 2) {
      ctx.fillStyle = night ? 'rgba(110,184,160,0.42)' : 'rgba(176,204,190,0.68)';
      ctx.strokeStyle = night ? '#EFEAD9' : '#26362E'; ctx.lineWidth = 1.4;
      ctx.fillRect(px - 44, py - 108, 88, 82);
      ctx.strokeRect(px - 44, py - 108, 88, 82);
      ctx.fillStyle = '#C9482E'; ctx.fillRect(px - 2, py - 108, 4, 82);
      ctx.fillStyle = '#E0AA40'; ctx.fillRect(px + 28, py - 108, 16, 82);
      ctx.strokeStyle = '#C99B3E'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(px, py - 66, 62, 14, -0.22, 0, Math.PI * 2); ctx.stroke();
    } else if (act === 3) {
      ctx.strokeStyle = '#DFB154'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(px - 54, py - 76); ctx.lineTo(px + 54, py - 76); ctx.stroke();
      ctx.strokeStyle = night ? '#4FB694' : '#1E463A'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(px - 54, py - 38); ctx.lineTo(px + 54, py - 38); ctx.stroke();
      ctx.fillStyle = night ? 'rgba(110,184,160,0.34)' : 'rgba(180,206,194,0.58)';
      ctx.strokeStyle = '#C9482E'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(px - 10, py - 57, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      [20, 36].forEach(dx => {
        ctx.fillStyle = '#DFB154';
        ctx.beginPath(); ctx.moveTo(px + dx, py - 64); ctx.lineTo(px + dx + 6, py - 57); ctx.lineTo(px + dx, py - 50); ctx.lineTo(px + dx - 6, py - 57); ctx.closePath(); ctx.fill();
      });
    } else {
      ctx.fillStyle = night ? '#31755F' : '#1E463A';
      ctx.beginPath(); ctx.moveTo(px - 46, py - 42); ctx.lineTo(px - 2, py - 30); ctx.lineTo(px - 2, py - 12); ctx.lineTo(px - 46, py - 24); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(px + 46, py - 42); ctx.lineTo(px + 2, py - 30); ctx.lineTo(px + 2, py - 12); ctx.lineTo(px + 46, py - 24); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#DFB154'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px, py - 74, 24, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#DFB154';
      ctx.font = 'italic 700 32px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('ζ', px, py - 72);
    }
    ctx.restore();

  }
  function renderBoardControls() {
    syncSectionChrome();
    const s = findBoardDeck(boardStudyId);
    const pages = Math.max(1, Math.ceil((s?.chapters?.length || 0) / 6));
    boardPage = Math.min(boardPage, pages - 1);
    if ($('boardPageGroup')) $('boardPageGroup').hidden = pages <= 1;
    if ($('prevBoardPage')) $('prevBoardPage').disabled = boardPage === 0;
    if ($('nextBoardPage')) $('nextBoardPage').disabled = boardPage === pages - 1;
    if ($('boardPageText')) $('boardPageText').textContent = `${boardPage + 1}/${pages}`;
  }
  function switchBoardDeck(studyId, page = 0, opts = {}) {
    const resolvedId = resolveBoardId(studyId);
    const s = findBoardDeck(resolvedId);
    if (!s) return false;
    if (!tourTransitioning) exitTour({ silent: true });
    if (!guidedTransitioning && !opts.silent && opts.unlock !== false && (s.id !== 'classroom-story' || page > 0 || exploreUnlocked)) {
      exploreUnlocked = true;
      guidedActive = false;
      if (primeGalaxyActive) exitPrimeGalaxyStation({ restoreAtmosphere: true });
    }
    boardStudyId = s.id;
    boardPage = Math.max(0, Number(page) || 0);
    activeSection = sectionForBoardDeck(s);
    if (activeSection === 'workspace') workspaceDeckId = s.id;
    renderBoardControls();
    const slice = s.chapters.slice(boardPage * 6, boardPage * 6 + 6);
    const isSynthetic = s.kind === 'section-deck';
    classroomDriver?.setBoardDeck(s, null, slice);

    if (!isSynthetic && focusOpen && itemById.get(activeItemId)?.kind === 'study-narrative') {
      const nar = catalog.deliverables.find(d => d.kind === 'study-narrative' && d.content?.studyId === s.id);
      if (nar) openItem(nar.id, { tab: 'content', chapterId: slice[0]?.id, focusScene: false });
    }
    if (!opts.silent) emitEvent('statechange', getPublicState());
    return true;
  }
  function setSection(sec, opts = {}) {
    if (!VALID_SECTIONS.has(sec)) return false;
    if (!tourTransitioning) exitTour({ silent: true });
    activeSection = sec;
    const targetDeckId = sec === 'workspace'
      ? (findBoardDeck(workspaceDeckId) ? workspaceDeckId : getDefaultBoardDeckId())
      : (sectionDecks.has(`${sec}-overview`) ? `${sec}-overview` : getDefaultBoardDeckId());
    if (opts.closeDrawer) closeDrawers(false);
    if (findBoardDeck(targetDeckId)) {
      switchBoardDeck(targetDeckId, 0, { silent: true });
    } else {
      renderBoardControls();
    }
    if (inRoom() && opts.easeHome !== false) {
      activeVista = 'overview';
      setActiveVistaButton('overview');
      classroomDriver?.home();
    } else if (onPaper()) {
      renderEditorialPresentation();
      if (!opts.preserveScroll) window.scrollTo({ top: 0, behavior: 'auto' });
    }
    if (!opts.silent) emitEvent('statechange', getPublicState());
    return true;
  }
  document.querySelectorAll('[data-section]').forEach(b => b.addEventListener('click', () => {
    const sec = b.dataset.section;
    if (sec === 'workspace' && sectionDecks.has('workspace-overview')) workspaceDeckId = 'workspace-overview';
    setSection(sec, { closeDrawer: true, easeHome: true });
  }));
  function openSectionBoardAction(ch) {
    if (!ch) return false;
    if (!tourTransitioning) exitTour({ silent: true });
    if (ch.targetAction === 'directory') {
      if (inRoom()) classroomDriver?.focusBoard(ch.id);
      openCatalogDrawer({ filter: ch.dirFilter || 'all', level: ch.dirLevel || 'all', query: '' });
      return true;
    }
    if (ch.targetAction === 'deck' && ch.targetDeckId) {
      switchBoardDeck(ch.targetDeckId, 0);
      const targetDeck = findBoardDeck(ch.targetDeckId);
      const first = targetDeck?.chapters?.[0];
      if (inRoom() && first) classroomDriver?.focusBoard(first.id);
      if (ch.targetItemId && itemById.has(ch.targetItemId)) {
        return openItem(ch.targetItemId, { tab: 'content', mode: 'companion', chapterId: first?.id, focusScene: false });
      }
      return true;
    }
    if (ch.targetAction === 'media-theater') {
      if (inRoom()) {
        activeVista = 'media';
        setActiveVistaButton('media');
        classroomDriver?.focusVista('media');
      }
      if (ch.targetItemId && itemById.has(ch.targetItemId)) {
        return openItem(ch.targetItemId, { tab: 'content', mode: 'theater', focusScene: false });
      }
      return true;
    }
    if (inRoom()) {
      if (ch.targetAction === 'labs') {
        activeVista = 'labs';
        setActiveVistaButton('labs');
        classroomDriver?.focusVista('labs');
      } else if (ch.targetAction === 'east') {
        activeVista = '';
        setActiveVistaButton('');
        classroomDriver?.focusEastWall?.();
      } else {
        activeVista = '';
        setActiveVistaButton('');
        classroomDriver?.focusBoard(ch.id);
      }
    }
    if (ch.targetItemId) {
      return openItem(ch.targetItemId, {
        tab: 'content',
        mode: 'companion',
        focusScene: false,
        introWidget: ch.introWidget || null,

      });
    }
    return false;
  }

  // ── Non-Blocking 4-Step Layered Classroom Tour (教室总览 → 主题背景 → 动手探索) ──
  const TOUR_STEPS = window.ClassroomI18n.table(() => [
    {
      badge: uiText('app.guideStep1'),
      title: uiText('app.guideTitle1'),
      hint: uiText('app.guideHint1'),
      itemId: () => pickFirstItemId('kb:source-guide', 'guide:beginner-start'),
      introWidget: 'workspace-overview',

      focus() {
        if (sectionDecks.has('workspace-overview') && boardStudyId !== 'workspace-overview') switchBoardDeck('workspace-overview', 0, { silent: true });
        activeVista = 'labs';
        setActiveVistaButton('labs');
        classroomDriver?.focusVista('labs');
      }
    },
    {
      badge: uiText('app.guideStep2'),
      title: uiText('app.guideTitle2'),
      hint: uiText('app.guideHint2'),
      itemId: () => pickFirstItemId('guide:beginner-start'),
      introWidget: 'prime-wave',

      focus() {
        if (sectionDecks.has('topic-overview') && boardStudyId !== 'topic-overview') switchBoardDeck('topic-overview', 0, { silent: true });
        activeVista = '';
        setActiveVistaButton('');
        classroomDriver?.focusBoard('topic:primes');
      }
    },
    {
      badge: uiText('app.guideStep3'),
      title: uiText('app.guideTitle3'),
      hint: uiText('app.guideHint3'),
      itemId: () => pickFirstItemId('guide:beginner-start', 'kb:source-guide'),
      introWidget: 'timeline',

      focus() {
        if (sectionDecks.has('topic-overview') && boardStudyId !== 'topic-overview') switchBoardDeck('topic-overview', 0, { silent: true });
        activeVista = '';
        setActiveVistaButton('');
        if (classroomDriver?.focusSurfaceAndBoard) classroomDriver.focusSurfaceAndBoard();
        else classroomDriver?.focusBoard('topic:strip');
      }
    },
    {
      badge: uiText('app.guideStep4'),
      title: uiText('app.guideTitle4'),
      hint: uiText('app.guideHint4'),
      itemId: () => pickFirstItemId('guide:resource-roadmap', 'guide:beginner-start'),
      introWidget: 'next-steps',

      focus() {
        if (sectionDecks.has('continue-overview') && boardStudyId !== 'continue-overview') switchBoardDeck('continue-overview', 0, { silent: true });
        activeVista = '';
        setActiveVistaButton('');
        classroomDriver?.focusEastWall?.();
      }
    }
  ]);
  function syncTourBar() {
    const dock = $('hudDock');
    const bar = $('tourBar');
    if (dock) dock.hidden = tourActive;
    if (bar) bar.hidden = !tourActive;
    syncSectionChrome();
    document.body.classList.toggle('has-tour', tourActive && inRoom());
    diagnostics.tourActive = tourActive;
    diagnostics.tourStep = tourStep;
    if (!tourActive || !bar) return;
    const step = TOUR_STEPS[tourStep] || TOUR_STEPS[0];
    $('tourStepBadge').textContent = step.badge;
    $('tourStepTitle').textContent = step.title;
    $('tourStepHint').textContent = step.hint;
    $('tourPrevBtn').disabled = tourStep === 0;
    $('tourNextBtn').textContent = tourStep === TOUR_STEPS.length - 1 ? uiText('app.done') : uiText('app.next');
  }
  function goToTourStep(idx) {
    if (!sectionDecks.size || !explorable || !inRoom()) return false;
    const clamped = Math.max(0, Math.min(TOUR_STEPS.length - 1, Number(idx) || 0));
    const step = TOUR_STEPS[clamped];
    if (!step) return false;
    tourActive = true;
    tourStep = clamped;
    tourTransitioning = true;
    try {
      syncTourBar();
      step.focus();
      syncTourBar();
      const targetId = step.itemId();
      if (targetId && itemById.has(targetId)) {
        openItem(targetId, {
          tab: 'content',
          mode: 'companion',
          focusScene: false,
          introWidget: step.introWidget,

        });
      }
    } finally {
      tourTransitioning = false;
    }
    emitEvent('statechange', getPublicState());
    return true;
  }
  function startTour(step = 0) {
    return goToTourStep(step);
  }
  function exitTour({ closeDrawer = false, easeHome = false, returnToWorkspace = false, silent = false } = {}) {
    if (!tourActive) return false;
    tourActive = false;
    tourStep = 0;
    if (returnToWorkspace && sectionDecks.has('workspace-overview')) {
      activeSection = 'workspace';
      workspaceDeckId = 'workspace-overview';
      switchBoardDeck('workspace-overview', 0, { silent: true });
    }
    syncTourBar();
    if (closeDrawer) closeDrawers(easeHome);
    else if (easeHome && inRoom()) classroomDriver?.home();
    if (!silent) emitEvent('statechange', getPublicState());
    return true;
  }
  if ($('startTourBtn')) {
    const canTour = Boolean(sectionDecks.size && explorable);
    $('startTourBtn').hidden = !canTour;
    if ($('tourDockSep')) $('tourDockSep').hidden = !canTour;
    $('startTourBtn').addEventListener('click', () => startTour(0));
  }
  $('tourPrevBtn')?.addEventListener('click', () => goToTourStep(tourStep - 1));
  $('tourNextBtn')?.addEventListener('click', () => {
    if (tourStep >= TOUR_STEPS.length - 1) exitTour({ closeDrawer: true, easeHome: true, returnToWorkspace: true });
    else goToTourStep(tourStep + 1);
  });
  $('tourExitBtn')?.addEventListener('click', () => exitTour({ closeDrawer: false, easeHome: false }));

  $('prevBoardPage').addEventListener('click', () => switchBoardDeck(boardStudyId, Math.max(0, boardPage - 1)));
  $('nextBoardPage').addEventListener('click', () => switchBoardDeck(boardStudyId, boardPage + 1));

  function setVistaPopoverOpen(open) {
    const pop = $('vistaPopover');
    const btn = $('vistaMenuBtn');
    if (!pop || !btn) return;
    pop.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
  }
  function setActiveVistaButton(name) {
    activeVista = name ?? 'overview';
    document.querySelectorAll('[data-vista]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vista === activeVista)));
    syncSectionChrome();
  }
  $('vistaMenuBtn')?.addEventListener('click', e => {
    e.stopPropagation();
    setVistaPopoverOpen($('vistaPopover')?.hidden !== false);
  });
  document.addEventListener('click', e => {
    if (!$('vistaPopover')?.hidden && !$('vistaWrap')?.contains(e.target) && !$('languageToggle').contains(e.target)) setVistaPopoverOpen(false);
  });
  document.querySelectorAll('[data-vista]').forEach(b => b.addEventListener('click', () => {
    setVistaPopoverOpen(false);
    exitTour({ silent: true });
    closeDrawers(false);
    classroomDriver?.focusVista(b.dataset.vista);
  }));
  $('cameraReset')?.addEventListener('click', () => { exitTour({ silent: true }); goToStation('overview'); });

  // ── 五站：名字、顺序和问题只从 PlaceState 读取；教室内部只有黑板、实验台、书架三个区 ──
  const STATION_ORDER = PlaceState.STATIONS.map(p => p.station);
  const stationLabel = key => { const p = PlaceState.byStation(key); return p ? `${p.no} ${p.label}` : ''; };
  const mood = () => (store.get('night') ? 'night' : 'day');
  const SPATIAL_PINS = [
    { id: 'pin-zone-wall', zone: 'wall', kind: 'ours', get label() { return uiText('app.wall'); }, pos: [0, 1.38, 1.47], action: () => goToClassroomZone('wall') },
    { id: 'pin-zone-shelf', zone: 'shelf', kind: 'ours', get label() { return uiText('app.shelf'); }, pos: [6.8, 2.25, 4.9], action: () => focusClassroomShelf() },
    { id: 'pin-zone-screen', zone: 'screen', kind: 'ours', get label() { return uiText('app.cinema'); }, pos: [0, 3.22, 12.30], action: () => openClassroomCinema({ autoplay: true }) },
    { id: 'pin-zone-bench', zone: 'bench', kind: 'ours', get label() { return uiText('app.workbench'); }, pos: [-2.55, 1.72, 4.55], action: () => goToClassroomZone('bench') },
    { id: 'pin-zone-desk', zone: 'desk', kind: 'ours', get label() { return uiText('app.desk'); }, pos: [2.68, 1.15, 4.56], action: () => goToClassroomZone('desk') }
  ];

  let spatialPinNodes = new Map();
  const spatialPinById = new Map(SPATIAL_PINS.map(p => [p.id, p]));
  function initSpatialPins() {
    const wrap = $('spatialPins');
    if (!wrap || spatialPinNodes.size) return;
    for (const pin of SPATIAL_PINS) {
      const isZone = String(pin.id).startsWith('pin-zone-');
      const b = button('', wrap, pin.action, isZone ? 'spatial-pin is-zone' : 'spatial-pin');
      b.id = pin.id;
      b.dataset.kind = pin.kind;
      if (pin.zone) b.dataset.zone = pin.zone;
      b.setAttribute('aria-label', pin.label);
      add('span', '', b, 'pin-dot');
      add('span', pin.label, b, 'pin-lbl');
      spatialPinNodes.set(pin.id, b);
    }
    updateSpatialPins();
  }
  function setAtmosphere(mode, { silent = false } = {}) {
    const next = mode === 'night' ? 'night' : 'day';
    store.set({ night: next === 'night' });
    document.body.classList.toggle('room-night', next === 'night');
    const btn = $('moodToggle');
    if (btn) {
      btn.setAttribute('aria-checked', String(next === 'night'));
      btn.textContent = next === 'night' ? uiText('app.night') : uiText('app.day');
    }
    classroomDriver?.setAtmosphere?.(next);
    storyDriver?.setAtmosphere?.(next);
    renderDeskIpadPreview();
    if (!silent && !inWorld()) showToast(next === 'night' ? uiText('app.nightSet') : uiText('app.daySet'));
    emitEvent('statechange', getPublicState());
    return next;
  }
  $('moodToggle')?.addEventListener('click', () => {
    if (primeGalaxyActive) galaxyMoodManualOverride = true;
    setAtmosphere(mood() === 'night' ? 'day' : 'night');
  });
  function syncMoreMenu() {
    const btn = $('moreMenuBtn'), menu = $('moreMenu');
    if (btn && menu) btn.setAttribute('aria-expanded', String(!menu.hidden));
    const snd = $('soundToggle');
    if (snd) {
      snd.textContent = store.get('sound') ? uiText('app.soundOn') : uiText('app.soundOff');
      snd.setAttribute('aria-checked', String(store.get('sound')));
    }
  }
  function setMoreMenuOpen(open) {
    const menu = $('moreMenu'); if (!menu) return;
    menu.hidden = !open; syncMoreMenu();
  }
  $('moreMenuBtn')?.addEventListener('click', e => { e.stopPropagation(); setMoreMenuOpen($('moreMenu')?.hidden !== false); });
  document.addEventListener('click', e => { if (!$('moreMenu')?.hidden && !$('moreMenu')?.contains(e.target) && e.target !== $('moreMenuBtn') && !$('languageToggle').contains(e.target)) setMoreMenuOpen(false); });
  let userMutedSound = false, storyScore = null;
  $('soundToggle')?.addEventListener('click', toggleSiteSound);
  store.subscribe((st, c) => {
    if ('sound' in c) {
      userMutedSound = !st.sound;
      syncMoreMenu();
      if (researchRoomOpen && inRoom()) researchRoomController?.render?.();
      storyScore?.onSoundChange?.(st.sound);
    }
  });
  $('readingToggle')?.addEventListener('click', () => { setMoreMenuOpen(false); closeDrawers(false); pickupIpad({ handoffCurrentSheet: false }); });
  function appendPitchVolumeBridge(parent) {
    const box = add('div', null, parent, 'bridge-card');
    add('div', uiText('app.coordinates'), box, 'bridge-card-title');
    const grid = add('div', null, box, 'bridge-grid');
    const p = add('div', null, grid, 'bridge-item');
    add('strong', uiText('app.height'), p);
    add('span', uiText('app.frequency'), p);
    const v = add('div', null, grid, 'bridge-item is-vol');
    add('strong', uiText('app.horizontal'), v);
    add('span', uiText('app.amplitude'), v);
    return box;
  }

  function appendZetaBridgeWidget(parent, { onStepChange = null } = {}) {
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const makeSvg = (attrs, host) => {
      const node = document.createElementNS(SVG_NS, 'svg');
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
      if (host) host.append(node);
      return node;
    };
    const svgEl = (tag, attrs, host) => {
      const node = document.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
      if (host) host.append(node);
      return node;
    };
    const STEPS = [
      { id: 'pack', label: uiText('app.pack') },
      { id: 'plane', label: uiText('app.plane') },
      { id: 'pits', label: uiText('app.pits') }
    ];
    let step = 0;
    const card = add('div', null, parent, 'zeta-bridge-card');
    card.dataset.zetaBridge = 'true';
    const tabs = add('div', null, card, 'zb-tabs');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', uiText('app.mountains'));
    const stage = add('div', null, card, 'zb-stage');
    const tabBtns = STEPS.map((st, idx) => {
      const b = button(st.label, tabs, () => { step = idx; render(); onStepChange?.(step); }, 'zb-tab');
      b.dataset.zbStep = String(idx);
      return b;
    });

    function render() {
      card.dataset.zbCurrent = String(step);
      tabBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === step)));
      stage.replaceChildren();
      if (step === 0) {
        const f = add('div', null, stage, 'zb-formula');
        add('code', '1 + 1/2ˢ + 1/3ˢ + 1/4ˢ + 1/5ˢ + …', f);
        add('div', uiText('app.euler'), f, 'zb-eq-tag');
        add('code', uiText('app.product'), f);
        const chips = add('div', null, f, 'zb-split');
        for (const t of ['6 = 2 × 3', '12 = 2 × 2 × 3', '15 = 3 × 5']) add('span', t, chips, 'zb-chip');
        add('p', uiText('app.zeta'), stage, 'zb-copy');
      } else if (step === 1) {
        const svg = makeSvg({ viewBox: '0 0 380 120', class: 'zb-svg', role: 'img', 'aria-label': uiText('app.terrain') }, stage);
        svgEl('line', { x1: 18, y1: 60, x2: 102, y2: 60, stroke: '#1F3A2E', 'stroke-width': 2.5 }, svg);
        [28, 50, 72, 92].forEach((x, i) => {
          svgEl('circle', { cx: x, cy: 60, r: 4, fill: '#2A7353' }, svg);
          const tx = svgEl('text', { x, y: 78, 'text-anchor': 'middle', fill: '#3A4B44', 'font-size': 10 }, svg);
          tx.textContent = String(i + 1);
        });
        const t1 = svgEl('text', { x: 60, y: 36, 'text-anchor': 'middle', fill: '#1F3A2E', 'font-size': 10.5, 'font-weight': 700 }, svg);
        t1.textContent = uiText('app.axis');
        const ar1 = svgEl('text', { x: 118, y: 64, 'text-anchor': 'middle', fill: '#BA8E3A', 'font-size': 15, 'font-weight': 700 }, svg);
        ar1.textContent = '→';
        svgEl('rect', { x: 136, y: 20, width: 92, height: 78, rx: 6, fill: '#F0F6F2', stroke: '#2A7353', 'stroke-width': 1.5 }, svg);
        for (let gx = 159; gx < 228; gx += 23) svgEl('line', { x1: gx, y1: 20, x2: gx, y2: 98, stroke: 'rgba(31,58,46,.14)' }, svg);
        for (let gy = 40; gy < 98; gy += 20) svgEl('line', { x1: 136, y1: gy, x2: 228, y2: gy, stroke: 'rgba(31,58,46,.14)' }, svg);
        svgEl('line', { x1: 182, y1: 20, x2: 182, y2: 98, stroke: '#C2452D', 'stroke-width': 2, 'stroke-dasharray': '4 3' }, svg);
        svgEl('circle', { cx: 182, cy: 50, r: 5, fill: '#C2452D' }, svg);
        const t2 = svgEl('text', { x: 182, y: 112, 'text-anchor': 'middle', fill: '#1F3A2E', 'font-size': 10, 'font-weight': 700 }, svg);
        t2.textContent = uiText('app.grid');
        const ar2 = svgEl('text', { x: 245, y: 64, 'text-anchor': 'middle', fill: '#BA8E3A', 'font-size': 15, 'font-weight': 700 }, svg);
        ar2.textContent = '→';
        svgEl('path', { d: 'M262 88 Q284 26 306 58 Q322 84 334 38 Q348 16 364 88 Z', fill: 'rgba(42,115,83,.22)', stroke: '#1F3A2E', 'stroke-width': 2 }, svg);
        svgEl('line', { x1: 258, y1: 88, x2: 368, y2: 88, stroke: 'rgba(31,58,46,.35)', 'stroke-width': 1.2 }, svg);
        const t3 = svgEl('text', { x: 314, y: 112, 'text-anchor': 'middle', fill: '#1F3A2E', 'font-size': 10, 'font-weight': 700 }, svg);
        t3.textContent = uiText('app.magnitude');
        add('p', uiText('app.zetaMap'), stage, 'zb-copy');
      } else {
        const svg = makeSvg({ viewBox: '0 0 380 116', class: 'zb-svg', role: 'img', 'aria-label': uiText('app.pitHint') }, stage);
        svgEl('rect', { x: 16, y: 80, width: 348, height: 14, rx: 4, fill: '#EAE5D8' }, svg);
        svgEl('line', { x1: 16, y1: 80, x2: 364, y2: 80, stroke: '#1F3A2E', 'stroke-width': 1.2, 'stroke-dasharray': '4 3' }, svg);
        svgEl('path', { d: 'M26 70 Q72 16 118 52 Q156 76 190 80 Q224 76 262 34 Q306 10 352 66', fill: 'none', stroke: '#2A7353', 'stroke-width': 3 }, svg);
        svgEl('line', { x1: 190, y1: 12, x2: 190, y2: 96, stroke: '#C2452D', 'stroke-width': 2, 'stroke-dasharray': '4 3' }, svg);
        svgEl('circle', { cx: 190, cy: 80, r: 6.5, fill: '#C2452D', stroke: '#fff', 'stroke-width': 2 }, svg);
        const lb1 = svgEl('text', { x: 190, y: 109, 'text-anchor': 'middle', fill: '#9E2E19', 'font-size': 10.5, 'font-weight': 700 }, svg);
        lb1.textContent = uiText('app.pit');
        const lb2 = svgEl('text', { x: 56, y: 20, 'text-anchor': 'middle', fill: '#4E5F57', 'font-size': 10 }, svg);
        lb2.textContent = uiText('app.peak');
        const lb3 = svgEl('text', { x: 332, y: 91, 'text-anchor': 'middle', fill: '#4E5F57', 'font-size': 9.5 }, svg);
        lb3.textContent = uiText('app.seaLevel');
        add('p', uiText('app.probe'), stage, 'zb-copy');
      }
      if (step < STEPS.length - 1) {
        const nr = add('div', null, stage, 'zb-next-row');
        button(step === 0 ? uiText('app.nextGrid') : uiText('app.nextPits'), nr, () => {
          step++;
          render();
          onStepChange?.(step);
        });
      }
    }
    render();
    return card;
  }

  // Lightweight offline Web Audio synthesizer (strictly user-triggered, async-resume safe)
  let sharedAudioCtx = null, sharedAudioOut = null, audioUnlockBound = false;
  function bindAudioUnlock() {
    if (audioUnlockBound) return;
    audioUnlockBound = true;
    const evs = ['pointerdown', 'keydown', 'touchstart', 'click'];
    const detach = () => evs.forEach(ev => document.removeEventListener(ev, unlock, true));
    const onRunning = () => {
      detach();
      storyScore?.onSoundChange?.(true);
      if (cinema.active && cinema.voice && cinema.voiceBlocked) {
        cinema.voiceBlocked = false;
        syncUnlockVoiceBtn();
        paintCinemaFrame();
        const sb = cinemaStoryboard();
        if (cinema.playing && sb?.shots?.[cinema.index]) speakCinemaShot(sb.shots[cinema.index], sb.shots[cinema.index + 1] || null);
        scheduleBridgeStatePush();
      }
    };
    const unlock = () => {
      if (!store.get('sound')) return;
      try {
        const g = getAudioGraph();
        if (!g) return;
        if (g.ctx.state === 'running') { onRunning(); return; }
        if (g.ctx.state === 'suspended') {
          g.ctx.resume().then(() => {
            if (g.ctx.state === 'running') onRunning();
          }).catch(() => {});
        }
      } catch {}
    };
    evs.forEach(ev => document.addEventListener(ev, unlock, { capture: true, passive: true }));
  }
  function getAudioGraph() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AC();
      const master = sharedAudioCtx.createGain();
      master.gain.value = 0.96;
      master.connect(sharedAudioCtx.destination);
      if (typeof sharedAudioCtx.createDynamicsCompressor === 'function') {
        const comp = sharedAudioCtx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 4;
        comp.attack.value = 0.004;
        comp.release.value = 0.14;
        comp.connect(master);
        sharedAudioOut = comp;
      } else {
        sharedAudioOut = master;
      }
      bindAudioUnlock();
    }
    return { ctx: sharedAudioCtx, out: sharedAudioOut || sharedAudioCtx.destination };
  }
  function withAudioCtx(fn, { allowAutoplay = false } = {}) {
    try {
      if (!allowAutoplay && navigator.userActivation?.hasBeenActive === false) return; // browsers refuse sound before the first real gesture
      const graph = getAudioGraph();
      if (!graph) return;
      const { ctx, out } = graph;
      if (ctx.state === 'running') { fn(ctx, out); return; }
      if (ctx.state === 'suspended') {
        ctx.resume().then(() => { if (ctx.state === 'running') fn(ctx, out); }).catch(() => {});
      }
    } catch {}
  }
  function playExhibitTone({ freqs = [392], detune = 0, duration = 0.34, wave = 'triangle', gain = 0.15, force = false } = {}) {
    if (!force && !store.get('sound')) return;
    withAudioCtx((ctx, out) => {
      try {
        const now = ctx.currentTime;
        freqs.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          const t0 = now + i * 0.045;
          osc.type = wave;
          osc.frequency.setValueAtTime(freq, t0);
          if (detune) osc.detune.setValueAtTime((i % 2 === 0 ? 1 : -1) * detune, t0);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
          osc.connect(g);
          g.connect(out);
          osc.start(t0);
          osc.stop(t0 + duration + 0.025);
        });
      } catch {}
    });
  }

  // Subtle offline Web Audio foley for picking up / putting down the iPad (user-triggered & respects sound toggle)
  function playIpadFoley(kind) {
    if (!store.get('sound')) return;
    withAudioCtx((ctx, out) => {
      try {
        const now = ctx.currentTime;

        // Soft filtered air-whoosh
        const dur = 0.14;
        const sampleCount = Math.floor(ctx.sampleRate * dur);
        const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
        const dataArr = buffer.getChannelData(0);
        for (let i = 0; i < sampleCount; i++) dataArr[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(1.4, now);
        const ng = ctx.createGain();
        if (kind === 'pickup') {
          filter.frequency.setValueAtTime(320, now);
          filter.frequency.exponentialRampToValueAtTime(920, now + dur);
          ng.gain.setValueAtTime(0.0001, now);
          ng.gain.exponentialRampToValueAtTime(0.075, now + 0.03);
          ng.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        } else {
          filter.frequency.setValueAtTime(760, now);
          filter.frequency.exponentialRampToValueAtTime(240, now + dur);
          ng.gain.setValueAtTime(0.0001, now);
          ng.gain.exponentialRampToValueAtTime(0.065, now + 0.025);
          ng.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        }
        noise.connect(filter);
        filter.connect(ng);
        ng.connect(out);
        noise.start(now);
        noise.stop(now + dur + 0.02);

        if (kind === 'pickup') {
          // Gentle screen-wake glass harmonic
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(587.33, now + 0.05);
          osc.frequency.exponentialRampToValueAtTime(880, now + 0.19);
          g.gain.setValueAtTime(0.0001, now + 0.05);
          g.gain.exponentialRampToValueAtTime(0.055, now + 0.08);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
          osc.connect(g);
          g.connect(out);
          osc.start(now + 0.05);
          osc.stop(now + 0.23);
        } else {
          // Warm soft wooden-desk settle thud as the iPad lands
          const thudAt = now + 0.28;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(148, thudAt);
          osc.frequency.exponentialRampToValueAtTime(62, thudAt + 0.09);
          g.gain.setValueAtTime(0.0001, thudAt);
          g.gain.exponentialRampToValueAtTime(0.095, thudAt + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, thudAt + 0.11);
          osc.connect(g);
          g.connect(out);
          osc.start(thudAt);
          osc.stop(thudAt + 0.13);
        }
      } catch {}
    });
  }

  // Offline neo-classical science-documentary soundtrack across all 8 story scenes
  // Inspired by the reference Riemann Hypothesis films: warm stereo strings + deep sub-bass
  // + dynamic felt-piano arpeggios + crystalline harp cascades + algorithmic stereo hall reverb.
  function createStoryScore() {
    const PRIME_MARKS = [[3.6, 2], [5.0, 3], [7.3, 5], [9.6, 7], [13.1, 11], [19.4, 13]];
    const CHORDS = {
      Dm9:       { b: 73.42,  pad: [146.83, 220.00, 261.63, 329.63], arp: [293.66, 349.23, 440.00, 523.25, 659.25, 523.25, 440.00, 349.23], harp: [293.66, 440.00, 523.25, 659.25, 698.46, 880.00] },
      Bbmaj7:    { b: 58.27,  pad: [116.54, 174.61, 220.00, 293.66], arp: [233.08, 293.66, 349.23, 440.00, 587.33, 440.00, 349.23, 293.66], harp: [233.08, 349.23, 440.00, 587.33, 698.46] },
      Fmaj9:     { b: 87.31,  pad: [174.61, 220.00, 261.63, 329.63], arp: [261.63, 329.63, 349.23, 440.00, 523.25, 440.00, 349.23, 329.63], harp: [261.63, 349.23, 440.00, 523.25, 659.25] },
      Cadd9:     { b: 65.41,  pad: [130.81, 196.00, 293.66, 329.63], arp: [261.63, 293.66, 329.63, 392.00, 587.33, 392.00, 329.63, 293.66], harp: [261.63, 329.63, 392.00, 523.25, 587.33] },
      C6:        { b: 65.41,  pad: [130.81, 196.00, 220.00, 329.63], arp: [261.63, 329.63, 392.00, 440.00, 523.25, 440.00, 392.00, 329.63], harp: [261.63, 329.63, 440.00, 523.25] },
      A7sus4:    { b: 55.00,  pad: [110.00, 196.00, 220.00, 293.66], arp: [220.00, 293.66, 329.63, 392.00, 440.00, 392.00, 329.63, 293.66], harp: [220.00, 293.66, 392.00, 523.25] },
      Asus4:     { b: 55.00,  pad: [110.00, 164.81, 220.00, 293.66], arp: [220.00, 293.66, 329.63, 440.00, 587.33, 440.00, 329.63, 293.66], harp: [220.00, 329.63, 440.00, 587.33] },
      Gm9:       { b: 98.00,  pad: [146.83, 196.00, 233.08, 349.23], arp: [196.00, 293.66, 349.23, 440.00, 466.16, 440.00, 349.23, 293.66], harp: [196.00, 293.66, 440.00, 466.16, 587.33] },
      C9:        { b: 65.41,  pad: [130.81, 233.08, 293.66, 329.63], arp: [261.63, 293.66, 329.63, 466.16, 587.33, 466.16, 329.63, 293.66], harp: [261.63, 329.63, 466.16, 587.33] },
      Bm9:       { b: 61.74,  pad: [123.47, 185.00, 220.00, 277.18], arp: [246.94, 293.66, 369.99, 440.00, 554.37, 440.00, 369.99, 293.66], harp: [246.94, 369.99, 440.00, 554.37, 587.33] },
      Gmaj9:     { b: 98.00,  pad: [146.83, 196.00, 246.94, 369.99], arp: [196.00, 246.94, 293.66, 369.99, 440.00, 369.99, 293.66, 246.94], harp: [196.00, 293.66, 369.99, 493.88, 587.33] },
      Gmaj7:     { b: 98.00,  pad: [146.83, 196.00, 246.94, 369.99], arp: [196.00, 293.66, 369.99, 493.88, 369.99, 293.66], harp: [196.00, 293.66, 369.99, 493.88] },
      Em9:       { b: 82.41,  pad: [164.81, 196.00, 246.94, 293.66], arp: [246.94, 293.66, 329.63, 392.00, 493.88, 392.00, 329.63, 293.66], harp: [164.81, 246.94, 369.99, 493.88] },
      Dmaj9:     { b: 73.42,  pad: [146.83, 220.00, 277.18, 369.99], arp: [293.66, 369.99, 440.00, 554.37, 659.25, 554.37, 440.00, 369.99], harp: [293.66, 369.99, 440.00, 554.37, 659.25, 739.99, 880.00] },
      Aadd9:     { b: 55.00,  pad: [110.00, 164.81, 246.94, 277.18], arp: [220.00, 277.18, 329.63, 493.88, 554.37, 493.88, 329.63, 277.18], harp: [220.00, 329.63, 493.88, 554.37, 659.25] },
      DFsharp:   { b: 92.50,  pad: [146.83, 220.00, 293.66, 369.99], arp: [293.66, 369.99, 440.00, 587.33, 440.00, 369.99], harp: [293.66, 369.99, 440.00, 587.33] },
      Fsm7b5:    { b: 92.50,  pad: [185.00, 220.00, 261.63, 329.63], arp: [185.00, 261.63, 329.63, 440.00, 523.25, 440.00, 329.63, 261.63], harp: [185.00, 261.63, 329.63, 440.00] },
      DmMaj7:    { b: 73.42,  pad: [146.83, 220.00, 277.18, 349.23], arp: [293.66, 349.23, 440.00, 554.37, 587.33, 554.37, 440.00, 349.23], harp: [293.66, 349.23, 554.37, 698.46] },
      BbMaj7s11: { b: 58.27,  pad: [116.54, 174.61, 220.00, 329.63], arp: [233.08, 293.66, 329.63, 440.00, 587.33, 440.00, 329.63, 293.66], harp: [233.08, 329.63, 440.00, 587.33] },
      Am9:       { b: 55.00,  pad: [110.00, 196.00, 246.94, 261.63], arp: [220.00, 261.63, 329.63, 392.00, 493.88, 392.00, 329.63, 261.63], harp: [220.00, 329.63, 392.00, 493.88, 523.25] },
      Cmaj9:     { b: 65.41,  pad: [130.81, 196.00, 246.94, 293.66], arp: [261.63, 293.66, 329.63, 392.00, 493.88, 392.00, 329.63, 293.66], harp: [261.63, 329.63, 493.88, 587.33, 659.25] },
      G6:        { b: 98.00,  pad: [146.83, 196.00, 246.94, 329.63], arp: [196.00, 246.94, 293.66, 329.63, 392.00, 329.63, 293.66, 246.94], harp: [196.00, 246.94, 329.63, 493.88] }
    };

    const cueAt = (sc, t, q) => {
      if (sc === 0) return { key: '0',  prog: ['Dm9', 'Bbmaj7', 'Fmaj9', 'Cadd9'], barDur: 4.2, step: 0.42, padG: 0.036, cut: 620, pianoG: 0.068, pCut: 1650, pulse: false };
      if (sc === 1) return { key: '1',  prog: ['Dm9', 'C6', 'Bbmaj7', 'A7sus4'],   barDur: 3.6, step: 0.36, padG: 0.035, cut: 690, pianoG: 0.070, pCut: 1780, pulse: false };
      if (sc === 2) return { key: '2',  prog: ['Gm9', 'Dm9', 'Bbmaj7', 'A7sus4'],  barDur: 4.0, step: 0.40, padG: 0.040, cut: 640, pianoG: 0.068, pCut: 1600, pulse: false };
      if (sc === 3) {
        const lit = t > 5.2;
        return { key: lit ? '3b' : '3a', prog: ['Dm9', 'Bbmaj7', 'Gm9', 'C9'], barDur: 3.4, step: lit ? 0.30 : 0.36, padG: lit ? 0.046 : 0.038, cut: lit ? 920 : 650, pianoG: lit ? 0.074 : 0.066, pCut: lit ? 2050 : 1650, pulse: lit };
      }
      if (sc === 4) {
        if (t < 12.9) return { key: '4a', prog: ['Bm9', 'Gmaj9', 'Em9', 'A7sus4'], barDur: 3.5, step: 0.35, padG: 0.042, cut: 700, pianoG: 0.070, pCut: 1720, pulse: false };
        if (t < 20.2) return { key: '4b', prog: ['Dmaj9', 'Aadd9', 'Bm9', 'Gmaj9'], barDur: 3.4, step: 0.29, padG: 0.056, cut: 1180, pianoG: 0.078, pCut: 2350, pulse: true };
        return { key: '4c', prog: ['Dm9', 'Bbmaj7'], barDur: 4.8, step: 0.46, padG: 0.032, cut: 540, pianoG: 0.058, pCut: 1380, pulse: false };
      }
      if (sc === 5) {
        const push = Math.min(1, Math.max(0, Number(q?.push || 0)));
        if (q?.done) return { key: '5b', prog: ['Dmaj9', 'Gmaj9'], barDur: 3.8, step: 0.38, padG: 0.046, cut: 900, detune: 0, pianoG: 0.072, pCut: 1950, pulse: false };
        return { key: '5a', prog: ['Fsm7b5', 'DmMaj7', 'BbMaj7s11', 'A7sus4'], barDur: 3.0, step: 0.31 - 0.04 * push, padG: 0.042 + 0.016 * push, cut: 700 + 520 * push, detune: Math.round(85 * push), pianoG: 0.068 + 0.012 * push, pCut: 1650 + 550 * push, pulse: push > 0.2 };
      }
      if (sc === 6) {
        if (t < 13.0) return { key: '6a', prog: ['Bm9', 'Gmaj7', 'DFsharp', 'Asus4'], barDur: 4.4, step: 0.44, padG: 0.036, cut: 560, pianoG: 0.060, pCut: 1420, pulse: false };
        const warm = t >= 23.4;
        return { key: warm ? '6c' : '6b', prog: ['Gm9', 'Bbmaj7', 'C9', 'Dm9'], barDur: 3.2, step: warm ? 0.29 : 0.33, padG: warm ? 0.048 : 0.040, cut: warm ? 920 : 740, pianoG: 0.072, pCut: warm ? 2050 : 1780, pulse: true };
      }
      if (t < 24.6) return { key: '7a', prog: ['Am9', 'Fmaj9', 'Cmaj9', 'G6'], barDur: 3.4, step: 0.31, padG: 0.044, cut: 860, pianoG: 0.072, pCut: 1980, pulse: true };
      if (t < 35.6) return { key: '7b', prog: ['Dmaj9', 'Gmaj9', 'Bm9', 'Aadd9'], barDur: 3.4, step: 0.32, padG: 0.052, cut: 1080, pianoG: 0.076, pCut: 2220, pulse: true };
      return { key: '7c', prog: ['Dmaj9'], barDur: 5.0, step: 0.50, padG: 0.042, cut: 760, pianoG: 0.064, pCut: 1680, pulse: false };
    };

    function makeReverbIR(ctx, dur = 2.4, decay = 2.9) {
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      // Deterministic PRNG for clean offline hall tail
      let seed = 185907;
      const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed / 0xffffffff) * 2 - 1; };
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const u = i / len;
          const env = Math.pow(1 - u, decay) * Math.min(1, i / (ctx.sampleRate * 0.018));
          const x = rnd() * env;
          lp = lp * 0.72 + x * 0.28;
          d[i] = lp * 0.9;
        }
      }
      return buf;
    }

    let graph = null, lastScene = -1, lastKey = '', lastChord = '', lastTime = -1;
    let nextNoteAt = 0, noteIdx = 0, fired = new Set(), lastWaveAt = 0, lastSnap = null, pendingBuild = false;

    function ensureGraph(ctx, out) {
      if (graph && graph.ctx === ctx) return graph;
      const bus = ctx.createGain();
      bus.gain.setValueAtTime(0.0001, ctx.currentTime);
      bus.connect(out);

      const dry = ctx.createGain(); dry.gain.value = 0.84; dry.connect(bus);
      const wet = ctx.createGain(); wet.gain.value = 0.48; wet.connect(bus);
      let reverbIn = null;
      if (typeof ctx.createConvolver === 'function') {
        const conv = ctx.createConvolver();
        conv.buffer = makeReverbIR(ctx, 2.4, 2.9);
        const rLp = ctx.createBiquadFilter(); rLp.type = 'lowpass'; rLp.frequency.value = 2600;
        conv.connect(rLp); rLp.connect(wet);
        reverbIn = conv;
      } else {
        const dly = ctx.createDelay(0.5); dly.delayTime.value = 0.31;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1200;
        const fb = ctx.createGain(); fb.gain.value = 0.28;
        dly.connect(lp); lp.connect(fb); fb.connect(dly); lp.connect(wet);
        reverbIn = dly;
      }

      // Layer 1: Warm Sub-Bass
      const subFilter = ctx.createBiquadFilter(); subFilter.type = 'lowpass'; subFilter.frequency.value = 165;
      const subGain = ctx.createGain(); subGain.gain.value = 0.105;
      const subOsc1 = ctx.createOscillator(); subOsc1.type = 'sine'; subOsc1.frequency.value = 73.42;
      const subOsc2 = ctx.createOscillator(); subOsc2.type = 'triangle'; subOsc2.frequency.value = 146.83;
      const subG2 = ctx.createGain(); subG2.gain.value = 0.28;
      subOsc1.connect(subFilter); subOsc2.connect(subG2); subG2.connect(subFilter);
      subFilter.connect(subGain); subGain.connect(dry);
      subOsc1.start(); subOsc2.start();

      // Layer 2: Stereo-Spread Detuned String Ensemble Pad (4 voices × stereo pair + LFO breathing filter)
      const padFilter = ctx.createBiquadFilter(); padFilter.type = 'lowpass'; padFilter.frequency.value = 640; padFilter.Q.value = 0.75;
      const padLfo = ctx.createOscillator(); padLfo.type = 'sine'; padLfo.frequency.value = 0.11;
      const padLfoGain = ctx.createGain(); padLfoGain.gain.value = 75;
      padLfo.connect(padLfoGain); padLfoGain.connect(padFilter.frequency);
      padLfo.start();
      const padGain = ctx.createGain(); padGain.gain.value = 0.036;
      padFilter.connect(padGain); padGain.connect(dry); padGain.connect(reverbIn);

      const pans = [-0.52, -0.18, 0.20, 0.54];
      const padVoices = CHORDS.Dm9.pad.map((f, i) => {
        const g = ctx.createGain(); g.gain.value = i === 0 ? 0.34 : 0.25;
        let dest = padFilter;
        if (typeof ctx.createStereoPanner === 'function') {
          const p = ctx.createStereoPanner(); p.pan.value = pans[i]; p.connect(padFilter); dest = p;
        }
        g.connect(dest);
        const oA = ctx.createOscillator(); oA.type = 'sawtooth'; oA.frequency.value = f; oA.detune.value = -5.5;
        const oB = ctx.createOscillator(); oB.type = 'triangle'; oB.frequency.value = f; oB.detune.value = 5.5;
        oA.connect(g); oB.connect(g);
        oA.start(); oB.start();
        return { oA, oB, baseDet: [-5.5, 5.5] };
      });

      graph = { ctx, bus, dry, reverbIn, subOsc1, subOsc2, subGain, padFilter, padGain, padVoices, on: false };
      return graph;
    }

    function fadeBus(on, tau = 0.34, level = 1.0) {
      if (!graph) return;
      try {
        const now = graph.ctx.currentTime;
        graph.on = Boolean(on);
        graph.bus.gain.cancelScheduledValues(now);
        graph.bus.gain.setTargetAtTime(on ? level : 0.0001, now, tau);
      } catch {}
    }

    // Layer 3: Dynamic Felt-Piano Note (multi-harmonic + per-note filter envelope + stereo pan)
    function playPianoNote(freq, vel = 0.068, dur = 1.9, cutoff = 1650, pan = 0, detuneCents = 0) {
      if (!graph) return;
      try {
        const { ctx, dry, reverbIn } = graph, now = ctx.currentTime;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
        lp.frequency.setValueAtTime(cutoff, now);
        lp.frequency.exponentialRampToValueAtTime(480, now + Math.max(0.25, dur * 0.72));
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vel), now + 0.014);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vel * 0.38), now + 0.24);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        const o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.setValueAtTime(freq, now);
        const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.setValueAtTime(freq * 2, now);
        const o3 = ctx.createOscillator(); o3.type = 'sine'; o3.frequency.setValueAtTime(freq * 3, now);
        const g2 = ctx.createGain(); g2.gain.value = 0.28;
        const g3 = ctx.createGain(); g3.gain.value = 0.08;
        if (detuneCents) {
          o1.detune.setValueAtTime(detuneCents, now);
          o2.detune.setValueAtTime(-detuneCents * 0.5, now);
          o3.detune.setValueAtTime(detuneCents * 0.4, now);
        }
        o1.connect(lp); o2.connect(g2); g2.connect(lp); o3.connect(g3); g3.connect(lp);
        lp.connect(g);
        if (typeof ctx.createStereoPanner === 'function') {
          const p = ctx.createStereoPanner(); p.pan.value = Math.max(-0.65, Math.min(0.65, pan));
          g.connect(p); p.connect(dry); p.connect(reverbIn);
        } else {
          g.connect(dry); g.connect(reverbIn);
        }
        o1.start(now); o2.start(now); o3.start(now);
        o1.stop(now + dur + 0.06); o2.stop(now + dur + 0.06); o3.stop(now + dur + 0.06);
      } catch {}
    }

    // Layer 4a: Crystalline Harp / Celesta Cascade
    function harpCascade(freqs, stepMs = 88, gain = 0.048, startPan = -0.35) {
      if (!graph) return;
      try {
        const { ctx, dry, reverbIn } = graph, base = ctx.currentTime;
        freqs.forEach((f, i) => {
          const t0 = base + (i * stepMs) / 1000;
          const dur = 2.0;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * (1 - i * 0.06)), t0 + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
          const o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.setValueAtTime(f, t0);
          const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.setValueAtTime(f * 2, t0);
          const g2 = ctx.createGain(); g2.gain.value = 0.26;
          o1.connect(g); o2.connect(g2); g2.connect(g);
          if (typeof ctx.createStereoPanner === 'function') {
            const p = ctx.createStereoPanner();
            p.pan.value = Math.max(-0.6, Math.min(0.6, startPan + (i / Math.max(1, freqs.length - 1)) * 0.7));
            g.connect(p); p.connect(dry); p.connect(reverbIn);
          } else {
            g.connect(dry); g.connect(reverbIn);
          }
          o1.start(t0); o2.start(t0);
          o1.stop(t0 + dur + 0.05); o2.stop(t0 + dur + 0.05);
        });
      } catch {}
    }

    // Layer 4b: Subtle Documentary Low Heartbeat Pulse
    function softPulse(freq = 65, gain = 0.065) {
      if (!graph) return;
      try {
        const { ctx, dry } = graph, now = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(freq * 1.4, now);
        o.frequency.exponentialRampToValueAtTime(freq * 0.85, now + 0.16);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(gain, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
        o.connect(g); g.connect(dry);
        o.start(now); o.stop(now + 0.30);
      } catch {}
    }

    function applyState(snap) {
      if (!graph) return;
      const sc = snap.scene, t = Number(snap.time || 0), cue = cueAt(sc, t, snap.q);
      const barIdx = Math.floor(t / cue.barDur) % cue.prog.length;
      const chordName = cue.prog[barIdx], ch = CHORDS[chordName] || CHORDS.Dm9;
      const now = graph.ctx.currentTime;

      graph.subOsc1.frequency.setTargetAtTime(ch.b, now, 0.35);
      graph.subOsc2.frequency.setTargetAtTime(ch.b * 2, now, 0.35);
      graph.padFilter.frequency.setTargetAtTime(cue.cut, now, 0.42);
      graph.padGain.gain.setTargetAtTime(cue.padG, now, 0.36);
      graph.padVoices.forEach((v, i) => {
        const f = ch.pad[i] || ch.pad[0];
        v.oA.frequency.setTargetAtTime(f, now, 0.38);
        v.oB.frequency.setTargetAtTime(f, now, 0.38);
        const det = (cue.detune && i >= 2) ? cue.detune * (i === 2 ? 1 : -0.75) : 0;
        v.oA.detune.setTargetAtTime(v.baseDet[0] + det, now, 0.22);
        v.oB.detune.setTargetAtTime(v.baseDet[1] - det * 0.6, now, 0.22);
      });

      const jump = sc !== lastScene || lastTime < 0 || t < lastTime - 0.5;
      if (jump) {
        fired.clear();
        if (sc !== lastScene || cue.key !== lastKey) { noteIdx = 0; nextNoteAt = 0; }
        lastScene = sc;
        lastChord = '';
      } else if (cue.key !== lastKey) {
        noteIdx = 0;
        nextNoteAt = Math.min(nextNoteAt, performance.now() + 180);
      }
      lastKey = cue.key;

      // Subtle chord-change bloom & bass pulse
      if (chordName !== lastChord) {
        lastChord = chordName;
        if (sc === 0 && !fired.has('open0')) {
          fired.add('open0');
          harpCascade(ch.harp, 92, 0.052, -0.35);
        } else if (sc === 4 && cue.key === '4b' && !fired.has('dawn4')) {
          fired.add('dawn4');
          harpCascade(CHORDS.Dmaj9.harp, 82, 0.058, -0.45);
        } else if (sc === 7 && cue.key === '7b' && !fired.has('dawn7')) {
          fired.add('dawn7');
          harpCascade(CHORDS.Dmaj9.harp, 86, 0.056, -0.42);
        } else if (sc === 7 && cue.key === '7c' && !fired.has('coda7')) {
          fired.add('coda7');
          harpCascade(CHORDS.Dmaj9.harp, 118, 0.052, -0.30);
        } else if (sc === 3 && cue.key === '3b' && !fired.has('lit3')) {
          fired.add('lit3');
          harpCascade(ch.harp, 86, 0.048, -0.30);
        } else {
          playPianoNote(ch.b * 2, cue.pianoG * 0.92, 2.6, cue.pCut * 0.85, -0.22);
        }
      }

      // Forward-crossing prime plate bells in Scene 1
      if (!jump && sc === 1 && t >= lastTime) {
        for (const [mark, p] of PRIME_MARKS) {
          const id = `p:${p}`;
          if (!fired.has(id) && lastTime < mark && t >= mark) {
            fired.add(id);
            const f = 523.25 * Math.pow(p / 2, 0.42);
            harpCascade([Math.min(1180, f), Math.min(1760, f * 1.5)], 52, 0.044, 0.18);
          }
        }
      }
      lastTime = t;

      // Flowing felt-piano arpeggiator with natural phrasing dynamics
      const wall = performance.now();
      if (wall >= nextNoteAt) {
        const pat = ch.arp;
        const idx = noteIdx % pat.length;
        const f = pat[idx];
        const phraseVel = idx === 0 ? 1.0 : (idx === 4 ? 0.88 : (idx % 2 === 1 ? 0.64 : 0.76));
        const pan = -0.38 + (idx / Math.max(1, pat.length - 1)) * 0.76;
        const det = cue.detune ? Math.round((idx % 2 === 0 ? 1 : -1) * cue.detune * 0.42) : 0;
        playPianoNote(f, cue.pianoG * phraseVel, Math.min(2.5, cue.step * 4.4), cue.pCut * (0.85 + 0.25 * phraseVel), pan, det);
        if (cue.pulse && (idx === 0 || idx === 4)) softPulse(ch.b, idx === 0 ? 0.072 : 0.042);
        noteIdx += 1;
        nextNoteAt = wall + cue.step * 1000;
      }
    }

    let ambientMode = false, ambientTimer = 0, ambientStart = 0, ambientBar = -1, ambientStep = 0, ambientNextAt = 0;
    const ROOM_PROG = ['Dmaj9', 'Bm9', 'Gmaj9', 'Aadd9'];

    function clearAmbientTimer() {
      if (ambientTimer) { clearInterval(ambientTimer); ambientTimer = 0; }
    }

    function tickRoomAmbient() {
      if (!ambientMode || !store.get('sound') || document.hidden || storyTeller?.active) { clearAmbientTimer(); return; }
      if (!graph || sharedAudioCtx?.state !== 'running') return;
      const elapsed = (performance.now() - ambientStart) / 1000;
      const barIdx = Math.floor(elapsed / 6.4) % ROOM_PROG.length;
      const ch = CHORDS[ROOM_PROG[barIdx]] || CHORDS.Dmaj9;
      const now = graph.ctx.currentTime;
      if (barIdx !== ambientBar) {
        ambientBar = barIdx;
        graph.subOsc1.frequency.setTargetAtTime(ch.b, now, 0.75);
        graph.subOsc2.frequency.setTargetAtTime(ch.b * 2, now, 0.75);
        graph.padFilter.frequency.setTargetAtTime(410, now, 0.85);
        graph.padGain.gain.setTargetAtTime(0.030, now, 0.75);
        graph.padVoices.forEach((v, i) => {
          const f = ch.pad[i] || ch.pad[0];
          v.oA.frequency.setTargetAtTime(f, now, 0.75);
          v.oB.frequency.setTargetAtTime(f, now, 0.75);
          v.oA.detune.setTargetAtTime(v.baseDet[0], now, 0.4);
          v.oB.detune.setTargetAtTime(v.baseDet[1], now, 0.4);
        });
      }
      const wall = performance.now();
      if (wall >= ambientNextAt) {
        const idx = ambientStep % 8;
        ambientStep += 1;
        if (idx !== 3 && idx !== 7) {
          const f = ch.arp[idx % ch.arp.length];
          const vel = idx === 0 ? 0.048 : 0.036;
          const pan = -0.28 + (idx / 7) * 0.56;
          playPianoNote(f, vel, 2.8, 1080, pan, 0);
        }
        ambientNextAt = wall + 1150;
      }
    }

    function startRoomAmbient({ softFade = false } = {}) {
      if (!store.get('sound') || document.hidden) return;
      ambientMode = true;
      if (!ambientTimer) {
        ambientStart = performance.now();
        ambientBar = -1;
        ambientStep = 0;
        ambientNextAt = performance.now() + 900;
        ambientTimer = setInterval(tickRoomAmbient, 250);
      }
      const apply = (ctx, out) => {
        ensureGraph(ctx, out);
        if (!ambientMode || !store.get('sound') || document.hidden) return;
        fadeBus(true, softFade ? 0.85 : 0.55, 0.42);
        tickRoomAmbient();
      };
      if (sharedAudioCtx?.state === 'running') { pendingBuild = false; apply(sharedAudioCtx, sharedAudioOut || sharedAudioCtx.destination); return; }
      if (pendingBuild) return;
      pendingBuild = true;
      withAudioCtx((ctx, out) => { pendingBuild = false; apply(ctx, out); }, { allowAutoplay: true });
    }

    function enterRoomAmbient() {
      startRoomAmbient({ softFade: true });
    }

    function setRoomAmbient(on) {
      if (on) { startRoomAmbient({ softFade: false }); return; }
      if (!ambientMode) return;
      ambientMode = false;
      clearAmbientTimer();
      if (!storyTeller?.active) fadeBus(false, 0.45);
    }

    function sync(snap) {
      lastSnap = snap;
      const want = Boolean(store.get('sound') && snap && snap.scene >= 0 && !snap.paused && !snap.ended && !document.hidden);
      if (!want) { if (!ambientMode) fadeBus(false, 0.28); return; }
      if (ambientMode) { ambientMode = false; clearAmbientTimer(); }
      if (sharedAudioCtx?.state === 'running') {
        pendingBuild = false;
        ensureGraph(sharedAudioCtx, sharedAudioOut || sharedAudioCtx.destination);
        if (!graph.on) fadeBus(true, 0.38, 1.0);
        else graph.bus.gain.setTargetAtTime(1.0, graph.ctx.currentTime, 0.35);
        applyState(snap);
        return;
      }
      if (pendingBuild) return;
      pendingBuild = true;
      withAudioCtx((ctx, out) => {
        pendingBuild = false;
        ensureGraph(ctx, out);
        if (lastSnap && store.get('sound') && !lastSnap.paused && !lastSnap.ended && !document.hidden) {
          fadeBus(true, 0.38);
          applyState(lastSnap);
        }
      }, { allowAutoplay: true });
    }

    function accent(kind, payload = {}) {
      if (kind === 'scene') {
        ambientMode = false;
        clearAmbientTimer();
        fired.clear();
        lastScene = -1;
        lastKey = '';
        lastChord = '';
        lastTime = -1;
        noteIdx = 0;
        nextNoteAt = 0;
        return;
      }
      if (!store.get('sound')) return;
      if (kind === 'guess') {
        if (payload.correct) harpCascade([523.25, 659.25, 783.99, 1046.5], 68, 0.056, -0.2);
        else playExhibitTone({ freqs: [293.66, 261.63], duration: 0.30, wave: 'sine', gain: 0.12 });
        return;
      }
      if (kind === 'waves') {
        const now = performance.now();
        if (now - lastWaveAt < 95) return;
        lastWaveAt = now;
        const w = Math.max(1, Math.min(100, Math.round(payload.waves || 1)));
        playZeroTone(w, 0.085);
      }
    }

    function stop() {
      ambientMode = false;
      clearAmbientTimer();
      lastSnap = null;
      lastScene = -1;
      lastKey = '';
      lastChord = '';
      lastTime = -1;
      fired.clear();
      fadeBus(false, 0.36);
    }

    function onSoundChange(on) {
      if (!on) { clearAmbientTimer(); fadeBus(false, 0.20); return; }
      if (sharedAudioCtx?.state === 'running') pendingBuild = false;
      if (storyTeller?.active && !storyTeller.paused && !storyTeller.ended) {
        sync({ scene: storyTeller.scene, time: storyTeller.time, paused: false, ended: false, q: storyTeller.q });
      } else {
        syncRoomAmbient();
      }
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { clearAmbientTimer(); fadeBus(false, 0.20); }
      else if (storyTeller?.active && !storyTeller.paused && !storyTeller.ended && store.get('sound')) {
        sync({ scene: storyTeller.scene, time: storyTeller.time, paused: false, ended: false, q: storyTeller.q });
      } else if (store.get('sound')) {
        syncRoomAmbient();
      }
    });

    bindAudioUnlock();
    return { sync, accent, stop, enterRoomAmbient, setRoomAmbient, onSoundChange };
  }
  storyScore = createStoryScore();

  // Pure deterministic Birthday / Lucky-Number Prime Analyzer
  function isPrimeInt(n) {
    if (n < 2) return false;
    if (n % 2 === 0) return n === 2;
    if (n % 3 === 0) return n === 3;
    for (let d = 5; d * d <= n; d += 6) {
      if (n % d === 0 || n % (d + 2) === 0) return false;
    }
    return true;
  }
  function factorizeInt(n) {
    const out = [];
    let rem = n;
    for (const small of [2, 3]) {
      while (rem % small === 0) { out.push(small); rem /= small; }
    }
    for (let d = 5; d * d <= rem; d += 6) {
      while (rem % d === 0) { out.push(d); rem /= d; }
      while (rem % (d + 2) === 0) { out.push(d + 2); rem /= (d + 2); }
      if (out.length > 24) break;
    }
    if (rem > 1) out.push(rem);
    return out;
  }
  function analyzeUserNumber(raw) {
    const digits = String(raw ?? '2026').replace(/\D+/g, '').slice(0, 12);
    let n = Number(digits);
    if (!Number.isFinite(n) || n < 2) n = 2026;
    n = Math.min(999999999999, Math.floor(n));
    const prime = isPrimeInt(n);
    const factors = prime ? [n] : factorizeInt(n);
    let nearestPrime = n, delta = 0;
    if (!prime) {
      for (let step = 1; step <= 2000; step++) {
        if (n - step >= 2 && isPrimeInt(n - step)) { nearestPrime = n - step; delta = step; break; }
        if (isPrimeInt(n + step)) { nearestPrime = n + step; delta = step; break; }
      }
    }
    return { n, isPrime: prime, factors, factorExpr: factors.join(' × '), nearestPrime, delta };
  }
  let userLuckyResult = analyzeUserNumber(store.get('lucky')); // derived from the store, never set directly
  const setLucky = raw => { store.set({ lucky: analyzeUserNumber(raw).n }); return userLuckyResult; };
  store.subscribe((st, changed) => {
    if ('lucky' in changed) {
      userLuckyResult = analyzeUserNumber(st.lucky);
      classroomDriver?.setPrimeGalaxyState?.({ lockNumber: st.lucky });
      storyDriver?.setPrimeNumber?.(st.lucky);
    }
    if ('zero' in changed) { zeroIndices.set(zeroTableKey, st.zero); if (inRoom()) classroomDriver?.selectZero?.(zeroTableKey, st.zero, false); }
    if ('detuned' in changed && !guidedActive) classroomDriver?.triggerSurfaceHeartbeat?.({ active: st.detuned, detuned: st.detuned });
    if ('era' in changed) classroomDriver?.setSurfaceHistoryYear?.(st.era);
    if ('host' in changed || 'story' in changed || 'sound' in changed || 'beneath' in changed) syncRoomAmbient();
    if (('place' in changed || 'story' in changed) && inWorld() && (st.place === 'room' || st.story === 7)) ensureClassroomWarm();
    if ('host' in changed && !inWorld()) endWindowPeek();
    if ('settled' in changed || 'place' in changed || 'host' in changed || 'story' in changed || 'travelling' in changed || 'inside' in changed) syncPlaceChrome();
  });
  const pickZero = (studyId, n) => { if (studyId === zeroTableKey) store.set({ zero: n }); else zeroIndices.set(studyId, n); };
  /* The same wave lab sits on the blackboard, in the drawers and in the field note; all of them hold one shared pair of values. */
  const sharedWaveLab = (extra = {}) => ({
    initialK: store.get('waves'), initialSigma: store.get('detuned') ? 0.78 : 0.5,
    onStateChange: v => store.set({ waves: v.k, detuned: v.sigma > 0.505 }),
    bindState: (apply, alive) => { const off = store.subscribe((st, c) => { if (!alive()) return off(); if ('waves' in c || 'detuned' in c) apply({ k: st.waves, detuned: st.detuned }); }); },
    ...extra
  });

  function openExhibitCompanion(action) {
    if (action?.kind === 'building') return building.interact(action);
    unlockExploreMode();
    if (action?.kind === 'open-ipad') {
      closeDrawers(false);
      pickupIpad();
      return true;
    }
    if (action?.kind === 'critical-line') {
      goToPlace('room', { inside: false });
      return true;
    }
    if (action?.kind === 'myth-cards') { openResearchView('bench'); return true; }
    if (action?.kind === 'room-cinema') {
      if (cinema.active) toggleCinemaPlay();
      else openClassroomCinema({ autoplay: true });
      return true;
    }
    if (action?.kind === 'room-shelf') { focusClassroomShelf(); return true; }
    if (action?.kind === 'room-book' && action.bookId) { openClassroomBook(action.bookId); return true; }
    if (action?.kind === 'room-board' && Number.isInteger(action.slot)) { focusClassroomBoard(action.slot); return true; }
    if (action?.kind === 'room-zone' && action.zone) { goToClassroomZone(action.zone); return true; }
    return false;
  }

  function renderPrimeGalaxyCard() {
    const card = $('guidedStageCard');
    if (!card) return;
    card.replaceChildren();
    const head = add('div', null, card, 'gsc-head');
    const tg = add('div', null, head, 'gsc-title-grp');
    add('span', uiText('app.galaxy'), tg, 'gsc-badge');
    add('h3', uiText('app.stars'), tg, 'gsc-title');
    const hActs = add('div', null, head, 'gsc-head-acts');
    button(uiText('app.listen'), hActs, () => startStory(0), 'gsc-deep-link is-tour-cta');
    button(uiText('app.waves'), hActs, () => {
      exitPrimeGalaxyStation({ restoreAtmosphere: true });
      openStoryBoard('story:strip');
    }, 'gsc-deep-link');
    add('p', uiText('app.searchStar'), card, 'gsc-prompt');
    const inRow = add('div', null, card, 'gsc-input-row');
    const inp = document.createElement('input');
    inp.type = 'text'; inp.inputMode = 'numeric'; inp.value = String(userLuckyResult.n);
    inp.placeholder = uiText('app.example');
    inp.className = 'gsc-num-input'; inp.dataset.galaxyInput = 'true';
    inp.setAttribute('aria-label', uiText('app.favorite'));
    inRow.append(inp);
    const fb = add('p', '', card, 'gsc-feedback is-gold');
    const updateLucky = (raw, play = true) => {
      setLucky(raw);
      inp.value = String(userLuckyResult.n);
      const curMode = classroomDriver?.diagnostics?.primeGalaxyMode || 'spiral';
      classroomDriver?.setPrimeGalaxyState?.({ visible: true, mode: curMode, lockNumber: userLuckyResult.n });
      if (userLuckyResult.isPrime) {
        fb.className = 'gsc-feedback is-gold';
        fb.textContent = uiText('app.isPrime', userLuckyResult.n);
      } else {
        fb.className = 'gsc-feedback is-gold';
        fb.textContent = uiText('app.nearest', userLuckyResult.n, userLuckyResult.factorExpr, userLuckyResult.nearestPrime, userLuckyResult.delta);
      }
      if (play) playExhibitTone({ freqs: [523.2, 659.2, 784], duration: 0.34, gain: 0.14 });
    };
    button(uiText('app.lock'), inRow, () => updateLucky(inp.value, true), 'is-gold-btn').dataset.galaxyLockBtn = 'true';
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') updateLucky(inp.value, true); });
    const ctrl = add('div', null, card, 'gsc-controls');
    for (const preset of ['2026', '520', '19990101']) {
      button(preset, ctrl, () => updateLucky(preset, true)).dataset.galaxyPreset = preset;
    }
    const curMode = classroomDriver?.diagnostics?.primeGalaxyMode || 'spiral';
    const mBtns = [];
    [[uiText('app.ulam'), 'spiral'], [uiText('app.resonance'), 'wave']].forEach(([lbl, md]) => {
      const mb = button(lbl, ctrl, () => {
        mBtns.forEach(x => x.setAttribute('aria-pressed', String(x === mb)));
        classroomDriver?.setPrimeGalaxyState?.({ visible: true, mode: md, lockNumber: userLuckyResult.n });
        playExhibitTone({ freqs: md === 'wave' ? [440, 554.4, 659.2] : [392, 493.9], duration: 0.28, gain: 0.13 });
      });
      mb.dataset.galaxyModeBtn = md;
      mb.setAttribute('aria-pressed', String(md === curMode));
      mBtns.push(mb);
    });
    updateLucky(userLuckyResult.n, false);
  }

  function openPrimeGalaxyStation() {
    const enteringFresh = !primeGalaxyActive;
    if (enteringFresh) {
      preGalaxyAtmosphere = guidedActive ? preTourAtmosphere : mood();
      galaxyMoodManualOverride = false;
    }
    guidedActive = false;
    primeGalaxyActive = true;
    exploreUnlocked = true;
    welcomeDismissed = true;
    activeStation = 'planetarium';
    userNavigatedAway = true;
    if (focusOpen || catalogOpen) closeDrawers(false, { keepPrimeGalaxy: true });
    if (mood() !== 'night' && !galaxyMoodManualOverride) setAtmosphere('night', { silent: true });
    classroomDriver?.setSurfaceTheaterMode?.(false);
    classroomDriver?.triggerSurfaceHeartbeat?.({ active: false });
    classroomDriver?.setSurfaceProbe?.(0.5, false);
    const curMode = classroomDriver?.diagnostics?.primeGalaxyMode || 'spiral';
    classroomDriver?.setPrimeGalaxyState?.({ visible: true, mode: curMode, lockNumber: userLuckyResult.n });
    classroomDriver?.focusPrimeGalaxy?.();
    renderPrimeGalaxyCard();
    syncSurfaceLayout();
    syncSectionChrome();
    emitEvent('statechange', getPublicState());
    return true;
  }

  function exitPrimeGalaxyStation({ restoreAtmosphere = true } = {}) {
    if (!primeGalaxyActive) return false;
    primeGalaxyActive = false;
    classroomDriver?.setPrimeGalaxyState?.({ visible: false });
    if (restoreAtmosphere && !galaxyMoodManualOverride && mood() !== preGalaxyAtmosphere) {
      setAtmosphere(preGalaxyAtmosphere, { silent: true });
    }
    galaxyMoodManualOverride = false;
    syncSectionChrome();
    return true;
  }

  /* The old five-act walkthrough is gone: the eight-scene story is the only guided path.
   * Kept as a method name so older hosts and links keep working; it opens the story at the matching scene. */
  function startGuidedWalkthrough(index = 0) { return startStory(Math.min(7, Math.max(0, Number(index) || 0))); }
  $('exploreModeBtn')?.addEventListener('click', () => {
    if (canTell() || !inRoom()) { startStory(0); return; }
    if (!exploreUnlocked && !focusOpen && !catalogOpen) unlockExploreMode();
    else startStory(0);
  });

  /* 全景只露出三个区名和桌上的 iPad；走进某个区，才显示那个区的标签。 */
  const pinVisibleAt = (pin, vista) => {
    if (!pin) return false;
    if (String(pin.id).startsWith('pin-zone-')) return vista === 'overview' || !vista;
    if (pin.zone === 'bench') return vista === 'labs' || vista === 'surface-proof';
    if (pin.zone === 'shelf') return vista === 'shelf';
    if (pin.zone === 'screen') return vista === 'media';
    return false;
  };
  function syncSpatialPinsVisibility() {
    const wrap = $('spatialPins');
    const cue = $('eastWallCue');
    if (cue) cue.hidden = true;
    if (!wrap) return;
    const show = inRoom() && !focusOpen && !catalogOpen && !primeGalaxyActive && !(inRoom() && document.body.classList.contains('has-ipad-overlay'));
    wrap.classList.toggle('is-hidden', !show);
    for (const [id, node] of spatialPinNodes) {
      const on = show && pinVisibleAt(spatialPinById.get(id), activeVista);
      node.hidden = !on;
      if (!on) { node.style.opacity = '0'; node.style.pointerEvents = 'none'; }
    }
  }
  function updateSpatialPins() {
    syncSpatialPinsVisibility();
    if (!classroomDriver || !spatialPinNodes.size) return;
    const wrap = $('spatialPins');
    if (!wrap || wrap.classList.contains('is-hidden')) return;
    const projected = classroomDriver.projectWorldPoints(SPATIAL_PINS);
    for (const p of projected) {
      const el = spatialPinNodes.get(p.id);
      if (!el) continue;
      const meta = spatialPinById.get(p.id);
      const allowed = pinVisibleAt(meta, activeVista);
      const vw = window.innerWidth || 1440, vh = window.innerHeight || 900;
      const inBounds = p.x >= 44 && p.x <= vw - 44 && p.y >= 16 && p.y <= vh - 16;
      if (!p.visible || !allowed || !inBounds) { el.style.opacity = '0'; el.style.pointerEvents = 'none'; el.classList.remove('is-right-edge'); continue; }
      el.style.opacity = '1';
      el.style.pointerEvents = 'auto';
      el.style.left = `${Math.round(p.x)}px`;
      el.style.top = `${Math.round(p.y)}px`;
      el.classList.toggle('is-right-edge', p.x > (window.innerWidth || 1440) - 150);
    }
  }
  function updateCursorTooltip(info) {
    const tt = $('cursorTooltip');
    if (!tt) return;
    if (!info || focusOpen && theaterMode) { tt.hidden = true; return; }
    tt.hidden = false;
    const kind = info.category === 'ours' || info.category === 'workspace' || info.category === 'deliverable'
      ? 'ours'
      : info.category === 'author' ? 'author' : 'ext';
    tt.dataset.kind = kind;
    $('ttLabel').textContent = info.label || '';
    $('ttHint').textContent = info.hint ? `· ${info.hint}` : '';
    const pad = 14;
    const tw = tt.offsetWidth || 200;
    const th = tt.offsetHeight || 32;
    const x = Math.min(window.innerWidth - tw - 12, Math.max(12, (info.clientX || 0) + pad));
    const y = Math.min(window.innerHeight - th - 12, Math.max(12, (info.clientY || 0) + pad));
    tt.style.left = `${x}px`;
    tt.style.top = `${y}px`;
  }
  function goToStation(name) {
    building.exit(true);
    if (!STATION_ORDER.includes(name) && name !== 'media') return false;
    if (inWorld()) {
      goToPlace(PlaceState.byStation(name)?.id || 'front');
      return true;
    }
    if (name === 'planetarium') {
      openPrimeGalaxyStation();
      return true;
    }
    if (primeGalaxyActive) exitPrimeGalaxyStation({ restoreAtmosphere: true });
    if (guidedActive && !guidedTransitioning) {
      unlockExploreMode();
    } else if (!guidedTransitioning) {
      exploreUnlocked = true;
      guidedActive = false;
    }
    activeStation = name === 'media' ? 'overview' : name;
    userNavigatedAway = name !== 'overview';
    if (name === 'overview') {
      closeDrawers(false);
      classroomDriver?.focusVista('overview');
      syncSectionChrome();
      return true;
    }
    const is2D = onIpad();
    const openMode = is2D ? 'theater' : 'companion';
    if (name === 'labs') {
      return openItem('lab:zero-table');

    } else if (name === 'surface-proof') {
      openTruthHub({ subTab: 'truth', mode: openMode });
    } else if (name === 'media') {
      if (!is2D) classroomDriver?.focusVista('shelf');
      openShelfHub({ mode: openMode });
    } else if (name === 'shelf') {
      if (!is2D) classroomDriver?.focusVista('shelf');
      openShelfHub({ mode: openMode });
    }
    syncSectionChrome();
    return true;
  }
  /* The five lamps are built from PlaceState.PLACES. One name, one order, one question for the whole site. */
  function renderStationNav() {
    const rail = $('spatialRail');
    if (!rail) return;
    rail.replaceChildren();
    const line = document.createElement('span'); line.className = 'rail-line'; line.setAttribute('aria-hidden', 'true'); rail.append(line);
    for (const p of PlaceState.STATIONS) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'rail-station rail-lamp'; b.dataset.place = p.id; b.dataset.station = p.station;
      b.title = `${p.no} ${p.label} · ${p.question}`;
      b.setAttribute('aria-label', uiText('common.entry', `${p.no} ${p.label}`, p.question));
      b.setAttribute('aria-pressed', 'false');
      const num = document.createElement('span'); num.className = 'rail-num'; num.textContent = p.no;
      const dot = document.createElement('i'); dot.className = 'lamp-dot'; dot.setAttribute('aria-hidden', 'true');
      const lbl = document.createElement('span'); lbl.className = 'rail-lbl'; lbl.textContent = p.label;
      const q = document.createElement('span'); q.className = 'rail-q'; q.textContent = p.question;
      b.append(num, dot, lbl, q);
      b.addEventListener('click', () => {
        if (worldReady()) { goToPlace(p.id, { inside: p.id === 'room' }); return; }
        goToStation(p.station);
      });
      rail.append(b);
    }
  }
  renderStationNav();
  store.subscribe((st, c) => { if ('place' in c) { if (st.place) visitedPlaces.add(st.place); syncLampStates(); } });
  $('eastWallCue')?.addEventListener('click', () => goToStation('media'));

  // Unified Classroom Top Dock: spring magnification, specular brass rim & spark bursts
  (function initClassroomDockFx() {
    const rail = $('spatialRail');
    const sparksWrap = $('classroomSparks');
    if (!rail) return;
    const items = [...rail.querySelectorAll('button')];
    const dState = items.map(() => ({ m: 0, v: 0, rest: 0 }));
    const ptr = { cx: -9999, cy: -9999, inside: false };
    let focusIdx = -1;
    let raf = null, last = 0, specVal = 0;
    const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

    function measure() {
      if (dState.some(s => s.m > 0.01)) return;
      const r = rail.getBoundingClientRect();
      if (r.width < 10) return;
      const center = r.left + r.width / 2;
      items.forEach((el, i) => {
        const ir = el.getBoundingClientRect();
        dState[i].rest = ir.left + ir.width / 2 - center;
      });
    }
    function spark(ev) {
      if (!sparksWrap || reduced()) return;
      const tr = ev?.currentTarget?.getBoundingClientRect?.();
      const x = (ev && ev.clientX > 0 && ev.clientY > 0) ? ev.clientX : (tr ? tr.left + tr.width / 2 : window.innerWidth / 2);
      const y = (ev && ev.clientX > 0 && ev.clientY > 0) ? ev.clientY : (tr ? tr.top + tr.height / 2 : 40);
      const batch = [];
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2 + Math.random() * 0.45;
        const d = 16 + Math.random() * 26;
        const sp = document.createElement('i');
        sp.className = 'ipad-spark';
        sp.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--dx:${(Math.cos(a) * d).toFixed(1)}px;--dy:${(Math.sin(a) * d).toFixed(1)}px;--s:${(0.55 + Math.random() * 0.75).toFixed(2)}`;
        batch.push(sp);
      }
      sparksWrap.append(...batch);
      setTimeout(() => batch.forEach(n => n.remove()), 800);
    }
    function tick(now) {
      raf = null;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      if (!inRoom() || document.body.classList.contains('has-ipad-overlay')) return;
      const r = rail.getBoundingClientRect();
      const magOn = !reduced() && !coarse() && window.innerWidth >= 900;
      const center = r.left + r.width / 2;
      const near = magOn && ptr.inside && ptr.cy > r.top - 24 && ptr.cy < r.top + 112 && ptr.cx > r.left - 80 && ptr.cx < r.right + 80;
      let busy = false;
      items.forEach((el, i) => {
        const st = dState[i];
        let target = 0;
        if (near) {
          const d = (ptr.cx - center) - st.rest;
          target = Math.exp(-(d * d) / (2 * 68 * 68));
        }
        if (magOn && focusIdx === i) target = Math.max(target, 0.82);
        st.v += (300 * (target - st.m) - 26 * st.v) * dt;
        st.m += st.v * dt;
        if (Math.abs(target - st.m) < 0.002 && Math.abs(st.v) < 0.004) { st.m = target; st.v = 0; } else busy = true;
        el.style.setProperty('--m', Math.max(0, st.m).toFixed(3));
        el.toggleAttribute('data-near', st.m > 0.38);
      });
      if (r.width > 10 && !reduced()) {
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const ang = Math.atan2(ptr.cx - cx, -(ptr.cy - cy)) * 180 / Math.PI;
        const ex = Math.max(r.left - ptr.cx, 0, ptr.cx - r.right);
        const ey = Math.max(r.top - ptr.cy, 0, ptr.cy - r.bottom);
        const goal = ptr.inside ? Math.max(0, 1 - Math.hypot(ex, ey) / 220) : 0;
        specVal += (goal - specVal) * Math.min(1, dt * 7);
        if (Math.abs(goal - specVal) > 0.004) busy = true;
        rail.style.setProperty('--spec-a', `${(ang - 40).toFixed(1)}deg`);
        rail.style.setProperty('--spec-o', (0.14 + specVal * 0.86).toFixed(3));
      }
      if (busy) raf = requestAnimationFrame(tick);
    }
    const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    window.addEventListener('pointermove', e => {
      if (!inRoom() || document.body.classList.contains('has-ipad-overlay')) return;
      ptr.cx = e.clientX; ptr.cy = e.clientY; ptr.inside = true;
      if (dState[0].rest === 0 && dState[items.length - 1].rest === 0) measure();
      kick();
    }, { passive: true });
    document.addEventListener('pointerleave', () => { ptr.inside = false; kick(); });
    window.addEventListener('resize', () => { dState.forEach(s => { s.rest = 0; }); measure(); }, { passive: true });
    rail.addEventListener('focusin', e => {
      const btn = e.target.closest?.('button');
      let vis = false; try { vis = Boolean(btn?.matches(':focus-visible')); } catch {}
      focusIdx = vis ? items.indexOf(btn) : -1;
      kick();
    });
    rail.addEventListener('focusout', () => { focusIdx = -1; kick(); });
    items.forEach(el => el.addEventListener('click', spark));
    requestAnimationFrame(measure);
  })();
  /* The classroom's only secondary navigation: 黑板 / 实验台 / 书架, one-to-one with the real places. */
  /* The classroom's split-view desk calls this: move the camera without opening any side card. */
  function setRoomZone(zone) {
    building.exit(true);
    const raw = PlaceState.ZONE_ALIASES[zone] || zone;
    const z = PlaceState.zone(raw);
    if (!z || !inRoom()) return false;
    if (tourTransitioning) exitTour({ silent: true });
    closeDrawers(false);
    exitTour({ silent: true });
    exploreUnlocked = true; welcomeDismissed = true; userNavigatedAway = true;
    if (primeGalaxyActive) exitPrimeGalaxyStation({ restoreAtmosphere: true });
    if (raw === 'wall') { activeStation = 'overview'; activeVista = 'overview'; setActiveVistaButton('overview'); classroomDriver?.focusVista('overview'); }
    else if (raw === 'bench') { activeStation = 'labs'; activeVista = 'labs'; setActiveVistaButton('labs'); classroomDriver?.focusVista('labs'); }
    else if (raw === 'shelf') { activeStation = 'shelf'; activeVista = 'shelf'; setActiveVistaButton('shelf'); classroomDriver?.focusVista('shelf'); }
    else if (raw === 'screen') { activeStation = 'overview'; activeVista = 'media'; setActiveVistaButton('media'); classroomDriver?.focusVista('media'); }
    else { activeStation = 'overview'; activeVista = 'overview'; setActiveVistaButton('overview'); classroomDriver?.focusVista('overview'); }
    if (window.ResearchRoom) window.ResearchRoom.navigate(raw === 'home' ? 'home' : raw);
    syncSectionChrome(); emitEvent('statechange', getPublicState());
    return true;
  }
  function goToClassroomZone(zone) {
    const raw = PlaceState.ZONE_ALIASES[zone] || zone;
    const z = PlaceState.zone(raw);
    if (!z) return false;
    if (tourTransitioning) exitTour({ silent: true });
    closeDrawers(false);
    exploreUnlocked = true; welcomeDismissed = true; userNavigatedAway = true;
    if (store.get('zone') !== raw) store.set({ zone: raw });
    const ok = setRoomZone(raw);
    animateResearchRoom(true);
    recordPlace(true);
    emitEvent('statechange', getPublicState());
    return ok;
  }
  store.subscribe((st, c) => {
    if (!inRoom()) return;
    if ('zone' in c && st.zone && st.zone !== 'home') { if (window.ResearchRoom && window.ResearchRoom.state.view !== st.zone) window.ResearchRoom.navigate(st.zone); }
    if ('place' in c || 'host' in c || 'inside' in c) syncResearchRoom();
  });
  $('backToWorld')?.addEventListener('click', () => { closeClassroomBook({ keepShelf: false }); exitClassroomShelf({ resetCamera: false }); exitClassroomCinema({ resetCamera: false }); closeResearchRoom({ immediate: true }); closeDrawers(false); goToPlace('room', { inside: false }); });
  window.addEventListener('resize', () => { if (inRoom()) requestAnimationFrame(() => syncResearchRoom()); }, { passive: true });

  // ── Library: one searchable list in four plain groups ──
  // Layer-2 beginner-friendly display labels (never modifies catalog-resources.mjs or data/)
  const READER_LABELS = i18n.searchableTable(uiText => ({

    'guide:beginner-start': { title: uiText('app.beginnerGuide'), subtitle: uiText('app.firstGuideSummary') },
    'guide:resource-roadmap': { title: uiText('app.roadmap'), subtitle: uiText('app.roadmapSummary') },
    'kb:source-guide': { title: uiText('app.criticalGuide'), subtitle: uiText('app.criticalGuideSummary') },
    'lit:openai-quasi-rh-2026': { title: 'The Quasi-Riemann Hypothesis (2026-09-30)', subtitle: uiText('app.openaiSummary') },
    'lit:alpoge-remark-2026': { title: 'Alpöge (2026) — Author Remark on Riemann Hypothesis', subtitle: uiText('app.alpogeSummary') },
    'ref:lmfdb-zeros': { title: uiText('app.lmfdb'), subtitle: uiText('app.lmfdbSummary') },
    'ref:dlmf-zeros': { title: uiText('app.dlmf'), subtitle: uiText('app.dlmfSummary') },
    'ref:mpmath-zeros': { title: uiText('app.mpmath'), subtitle: uiText('app.mpmathSummary') },
    'ref:lean-joint-statement': { title: uiText('app.joint'), subtitle: uiText('app.jointSummary') }
  }));
  const readerLabel = item => {
    if (!item) return { title: '', subtitle: '' };
    if (READER_LABELS[item.id]) return READER_LABELS[item.id];
    if (item.kind === 'source-snapshot') return { title: item.title || '', subtitle: uiText('app.public') };
    return { title: item.title || '', subtitle: item.subtitle || '' };
  };

  function provenanceOf(item) {
    if (!item) return null;
    if (item.kind === 'source-snapshot') return { kind: 'ext', label: uiText('app.externalClaim') };
    if (item.category === 'deliverable') {
      if (item.kind === 'proof-reader') return { kind: 'author', label: uiText('app.externalClaim') };

      if (item.kind === 'html-video') return { kind: 'ours', label: uiText('app.shortFilm') };
      if (item.kind === 'experiment') return { kind: 'ours', label: uiText('app.observations') };
      return { kind: 'ours', label: uiText('app.topicReading') };
    }
    if (item.kind === 'guide' || item.kind === 'knowledge') return { kind: 'ours', label: uiText('app.studyGuide') };
    return { kind: 'ext', label: uiText('app.externalPaper') };
  }
  /* 资料库：第一层按观众的问题（五站）分组，类型只作筛选。每项只有一个家，引用不重复计数。 */
  function libraryTotal() { return allItems.length + INTERACTIVE_LAB_ENTRIES.length; }
  const LIBRARY_HOMES = PlaceState.STATIONS;
  const LIBRARY_HOME_OF = {
    'guide:beginner-start': 'isles', 'book:mazur-stein-primes-rh': 'isles', 'course:quanta-rh-explained': 'isles',
    'lab:prime-wave': 'waves', 'lab:zero-table': 'waves', 'course:3b1b-zeta-analytic': 'waves',
    'lab:zero-repulsion': 'lamps',
    'lit:riemann-1859-wilkins': 'lamps', 'lit:bombieri-clay-2000': 'lamps', 'lit:conrey-ams-2003': 'lamps',
    'book:du-sautoy-music-of-the-primes': 'lamps', 'book:derbyshire-prime-obsession': 'lamps', 'book:edwards-riemanns-zeta': 'lamps',
    'book:titchmarsh-zeta': 'lamps', 'course:numberphile-rh-frenkel': 'lamps', 'course:mit-18-781-number-theory': 'lamps',
    'course:mit-18-785-number-theory-1': 'lamps', 'ref:lmfdb-zeros': 'lamps', 'ref:dlmf-zeros': 'lamps',
    'lab:strip-78': 'sea', 'kb:source-guide': 'sea', 'lit:openai-quasi-rh-2026': 'sea', 'ref:mpmath-zeros': 'sea',
    'lab:myth-cards': 'room', 'guide:resource-roadmap': 'room', 'lit:alpoge-remark-2026': 'room', 'ref:lean-joint-statement': 'room'
  };
  function libraryHomeOf(entry) {
    if (LIBRARY_HOME_OF[entry.id]) return LIBRARY_HOME_OF[entry.id];
    if (entry.category === 'deliverable') return 'lamps';
    if (entry.kind === 'book' || entry.kind === 'course-video' || entry.kind === 'literature') return 'lamps';
    return 'room';
  }
  const LIBRARY_TYPES = window.ClassroomI18n.table(() => [
    { key: 'all', label: uiText('app.everything') }, { key: 'hands', label: uiText('app.interactive') },
    { key: 'read', label: uiText('app.texts') }, { key: 'source', label: uiText('app.sources') }
  ]);
  function libraryTypeOf(entry) {
    if (String(entry.id).startsWith('lab:')) return 'hands';
    if (entry.kind === 'experiment') return 'hands';
    if (String(entry.id).startsWith('ref:')) return 'source';
    return 'read';
  }
  const LIBRARY_TOP = {
    isles: ['guide:beginner-start', 'book:mazur-stein-primes-rh', 'course:quanta-rh-explained'],
    waves: ['lab:prime-wave', 'lab:zero-table', 'course:3b1b-zeta-analytic'],
    lamps: ['lab:zero-repulsion', 'lit:riemann-1859-wilkins', 'book:derbyshire-prime-obsession'],
    sea: ['lab:strip-78', 'kb:source-guide', 'lit:openai-quasi-rh-2026'],
    room: ['lab:myth-cards', 'guide:resource-roadmap', 'lit:alpoge-remark-2026']
  };
  function libraryFlags(entry) {
    const flags = [];
    if (entry.lab) { if (entry.lab.flags) flags.push(...entry.lab.flags); return flags; }
    const item = entry.item || {}, access = item.content?.access || item.access;
    const english = item.kind === 'literature' || item.kind === 'book' || item.kind === 'course-video';
    if (english) flags.push(uiText('app.english'));
    if (access === 'external-link') flags.push(uiText('app.online'));
    if (item.meta?.level === 'research' || item.meta?.level === 'advanced' ||
      ['lit:alpoge-remark-2026', 'ref:lean-joint-statement', 'lit:openai-quasi-rh-2026'].includes(item.id)) flags.push(uiText('app.advancedLabel'));
    return flags;
  }
  const INTERACTIVE_LAB_ENTRIES = i18n.searchableTable(uiText => [
    {
      id: 'lab:prime-wave',
      chapterId: 'story:strip',
      title: uiText('app.waveLabTitle'),
      subtitle: uiText('app.waveLabSummary'),
      provLabel: uiText('app.interactiveLab'),
      provKind: 'ours',
      flags: [],
      keywords: uiText('app.waveKeywords')
    },
    {
      id: 'lab:zero-table',
      chapterId: 'story:zero-table',
      title: uiText('app.zeroTable'),
      subtitle: uiText('app.zeroTableSummary'),
      provLabel: uiText('app.dataView'),
      provKind: 'ours',
      flags: [],
      keywords: uiText('app.zeroKeywords')
    },
    {
      id: 'lab:strip-78',
      chapterId: 'story:seven-eighths',
      title: uiText('app.timeline'),
      subtitle: uiText('app.timelineHint'),
      provLabel: uiText('app.diagram'),
      provKind: 'ext',
      flags: [uiText('app.advancedLabel')],
      keywords: uiText('app.timelineKeywords')
    },
    {
      id: 'lab:zero-repulsion',
      chapterId: 'story:legacy',
      title: uiText('app.histogram'),
      subtitle: uiText('app.histogramHint'),
      provLabel: uiText('app.interactiveLab'),
      provKind: 'author',
      flags: [],
      keywords: uiText('app.histogramKeywords')
    },
    {
      id: 'lab:myth-cards',
      chapterId: 'story:limits',
      title: uiText('app.quiz'),
      subtitle: uiText('app.quizSummary'),
      provLabel: uiText('app.selfTest'),
      provKind: 'ours',
      flags: [uiText('app.advancedLabel')],
      keywords: uiText('app.quizKeywords')
    }
  ]);
  function renderLibraryCounts() {
    $('catalogSpineLbl').textContent = uiText('app.libraryCount', libraryTotal());
    $('edFooterContext').textContent = uiText('app.stats', INTERACTIVE_LAB_ENTRIES.length, allItems.length);
  }
  renderLibraryCounts();
  function libraryMatches(query, item, lab = null) {
    const id = item.id;
    const home = libraryHomeOf(item);
    const station = i18n.locales.map(lang => i18n.forLocale(lang, 'world.' + home));
    return i18n.matchesSearch(query, id, item.title, item.subtitle, item.summary, item.meta?.tags, item.meta?.authors,
      KIND_ALIASES.map(labels => labels[item.kind]), item.kind, station, i18n.aliasesFor(item), i18n.aliasesFor(READER_LABELS[id]),
      i18n.aliasesFor(lab));
  }
  function libraryEntries() {
    const labs = INTERACTIVE_LAB_ENTRIES.map(lab => ({
      id: lab.id, kind: 'lab', title: lab.title, subtitle: lab.subtitle, lab,
      prov: { kind: lab.provKind, label: lab.provLabel }
    }));
    const items = allItems.map(item => {
      const disp = readerLabel(item);
      return { id: item.id, kind: item.kind, category: item.category, title: disp.title, subtitle: disp.subtitle || item.summary || '', item, prov: provenanceOf(item) };
    });
    return [...labs, ...items];
  }
  function renderDirQuickTabs() {
    const bar = $('dirQuickTabs');
    if (!bar) return;
    bar.replaceChildren();
    const entries = libraryEntries();
    const homes = [
      { key: 'all', label: uiText('app.allCount', libraryTotal()) },
      ...LIBRARY_HOMES.map(p => ({ key: p.id, label: `${p.no} ${p.label} ${entries.filter(e => libraryHomeOf(e) === p.id).length}`, title: p.question }))
    ];
    const addBar = (list, current, pick, cls) => {
      const g = add('div', null, bar, cls);
      for (const t of list) {
        const b = button(t.label, g, () => pick(t.key));
        b.setAttribute('aria-pressed', String(current === t.key));
        if (t.title) b.title = t.title;
      }
    };
    addBar(homes, dirGroupFilter, k => { dirGroupFilter = k; renderCatalogDirectory(); }, 'dir-tab-group dir-home-group');
    addBar(LIBRARY_TYPES, dirTypeFilter, k => { dirTypeFilter = k; renderCatalogDirectory(); }, 'dir-tab-group dir-type-group');
  }
  function renderLibraryEntry(e, list) {
    const b = button('', list, () => {
      if (e.lab) { openStoryBoard(e.lab.chapterId, { mode: onIpad() ? 'theater' : 'companion' }); return; }
      const item = e.item;
      if (inRoom()) {
        userNavigatedAway = true;
        if (item.kind === 'study-narrative') switchBoardDeck(item.content.studyId, 0);
        classroomDriver?.focusItem(item);
        openItem(item.id, { focusScene: false });
      } else if (inWorld() || store.get('inside')) {
        openItem(item.id, { focusScene: false });
      } else {
        openItem(item.id, { mode: 'theater', focusScene: false });
      }
    }, 'dir-item');
    b.dataset.itemId = e.id;
    b.setAttribute('aria-current', String(Boolean(e.item && e.item.id === activeItemId)));
    const top = add('div', null, b, 'dir-item-top');
    add('strong', e.title, top);
    const badgeWrap = add('span', null, top, 'dir-badges');
    if (e.prov) { const p = add('span', e.prov.label, badgeWrap, 'drawer-prov'); p.dataset.kind = e.prov.kind; }
    for (const f of libraryFlags(e)) add('span', f, badgeWrap, f === uiText('app.online') ? 'badge is-network' : 'badge');
    if (e.subtitle) add('small', e.subtitle, b);
  }
  function renderCatalogDirectory(keepPosition = false) {
    const body = $('dirBody');
    const expanded = new Set();
    const scrollTop = keepPosition ? body.scrollTop : 0;
    if (keepPosition) {
      for (const el of body.querySelectorAll('.dir-more[open]')) expanded.add(el.closest('.dir-group').dataset.home);
    }
    renderDirQuickTabs();
    body.replaceChildren();
    const q = dirQuery.trim().toLowerCase();
    if ($('dirSearchClear')) $('dirSearchClear').hidden = !dirQuery;
    const all = libraryEntries();
    const visible = all.filter(e => {
      if (dirGroupFilter !== 'all' && libraryHomeOf(e) !== dirGroupFilter) return false;
      if (dirTypeFilter !== 'all' && libraryTypeOf(e) !== dirTypeFilter) return false;
      if (!q) return true;
      return libraryMatches(q, e.item || e, e.lab);
    });
    const home = dirGroupFilter === 'all' ? null : PlaceState.byId(dirGroupFilter);
    if (!q && dirGroupFilter === 'all' && dirTypeFilter === 'all') {
      $('dirSummary').textContent = uiText('app.questions', LIBRARY_HOMES.length, libraryTotal(), INTERACTIVE_LAB_ENTRIES.length);
    } else {
      $('dirSummary').textContent = uiText('app.found', home ? `${home.no} ${home.label} · ${home.question} · ` : '', visible.length, libraryTotal());
    }
    if (!visible.length) { add('p', uiText('app.noResults'), body, 'muted'); return; }
    const groups = dirGroupFilter === 'all' ? LIBRARY_HOMES : [PlaceState.byId(dirGroupFilter)];
    for (const p of groups) {
      const group = visible.filter(e => libraryHomeOf(e) === p.id);
      if (!group.length) continue;
      const wrap = add('div', null, body, 'dir-group');
      wrap.dataset.home = p.id;
      const head = add('div', null, wrap, 'dir-group-title');
      add('span', `${p.no} · ${p.question}`, head);
      add('span', uiText('app.count', group.length), head);
      const tops = (LIBRARY_TOP[p.id] || []).slice(0, 3);
      const first = tops.map(id => group.find(e => e.id === id)).filter(Boolean);
      const rest = group.filter(e => !first.includes(e));
      if (first.length) {
        add('div', uiText('app.featured'), wrap, 'dir-subhead');
        const list = add('div', null, wrap, 'dir-list');
        for (const e of first) renderLibraryEntry(e, list);
      }
      if (rest.length) {
        const det = add('details', null, wrap, 'dir-more');
        det.open = expanded.has(p.id);
        add('summary', uiText('app.remaining', rest.length), det);
        const list = add('div', null, det, 'dir-list');
        for (const e of rest) renderLibraryEntry(e, list);
      }
    }
    body.scrollTop = scrollTop;
  }
  const guideItems = catalog.references.filter(x => x.kind === 'guide');
  const primaryGuide = itemById.get('guide:beginner-start') || guideItems[0] || null;
  if ($('startGuideBtn')) {
    if (!sectionDecks.has('topic-overview') && !primaryGuide) $('startGuideBtn').hidden = true;
    else $('startGuideBtn').addEventListener('click', () => {
      if (sectionDecks.has('topic-overview')) {
        setSection(activeSection === 'topic' ? 'workspace' : 'topic', { closeDrawer: true, easeHome: true });
        return;
      }
      exitTour({ silent: true });
      if (inRoom()) classroomDriver?.focusItem(primaryGuide);
      openItem(primaryGuide.id, { theater: false, introWidget: null });
    });
  }
  $('brandPill').addEventListener('click', () => {
    closeDrawers(false);
    if (worldReady()) { goToPlace('front'); return; }
    if (inRoom()) goToStation('overview');
    else activatePresentation('classroom');
  });
  $('closeCatalog').addEventListener('click', () => closeDrawers(false));
  $('closeFocus').addEventListener('click', () => closeDrawers(false));
  $('drawerBackdrop').addEventListener('click', () => closeDrawers(false));
  $('dirSearch').addEventListener('input', e => { dirQuery = e.target.value; renderCatalogDirectory(); });
  $('dirSearchClear')?.addEventListener('click', () => {
    dirQuery = '';
    $('dirSearch').value = '';
    $('dirSearch').focus();
    renderCatalogDirectory();
  });
  document.querySelectorAll('[data-dir-filter]').forEach(b => b.addEventListener('click', () => {
    dirFilter = b.dataset.dirFilter;
    document.querySelectorAll('[data-dir-filter]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.dirFilter === dirFilter)));
    renderCatalogDirectory();
  }));
  document.querySelectorAll('[data-dir-level]').forEach(b => b.addEventListener('click', () => {
    dirLevel = b.dataset.dirLevel;
    document.querySelectorAll('[data-dir-level]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.dirLevel === dirLevel)));
    renderCatalogDirectory();
  }));
  $('toggleDrawerMode').addEventListener('click', () => {
    theaterMode = !theaterMode;
    syncSurfaceLayout();
    const cur = itemById.get(activeItemId);
    if (cur || activeCompanionMode === 'truth-hub') renderFocusBody();
  });

  // ── Unified 2-Layer Focus Surface (Right Companion Card OR Centered Theater Stage) ──
  function renderItemHeader(item) {
    const prov = provenanceOf(item);
    const { title, subtitle = '' } = readerLabel(item);
    const badges = $('drawerBadges');
    badges.replaceChildren();
    if (prov?.kind && prov.label) {
      const p = add('span', prov.label, badges, 'drawer-prov');
      p.dataset.kind = prov.kind;
    }
    if (item.content?.access === 'external-link') add('span', uiText('app.onlineShort'), badges, 'badge is-network');
    $('drawerTitle').textContent = title;
    $('drawerSubtitle').textContent = subtitle;
    $('drawerSubtitle').hidden = !subtitle;
    $('drawerTierBar').hidden = true;
    const sp = $('focusSpineLbl');
    if (sp) sp.textContent = resolveFocusSpineLabel();
  }
  function appendEvidenceFold(parent, { label = uiText('app.sourcesHint'), open = false, build }) {
    const fold = add('details', null, parent, 'cc-evidence-fold');
    if (open) fold.open = true;
    add('summary', label, fold);
    const inner = add('div', null, fold, 'cc-ev-inner');
    let built = false;
    const ensure = () => { if (!built) { built = true; build(inner); } };
    if (open) ensure();
    fold.addEventListener('toggle', () => { if (fold.open) ensure(); });
    return fold;
  }

  function appendStepNav(parent, { prevLabel, onPrev, counter, nextLabel, onNext }) {
    const nav = add('div', null, parent, 'cc-step-nav');
    const prevBtn = button(prevLabel || uiText('app.previousStop'), nav, () => onPrev?.());
    prevBtn.disabled = !onPrev;
    add('span', counter || '', nav);
    const nextBtn = button(nextLabel || uiText('app.nextStop'), nav, () => onNext?.());
    nextBtn.disabled = !onNext;
    return nav;
  }
  function appendStationNav(parent, stationKey) {
    const idx = STATION_ORDER.indexOf(stationKey);
    if (idx < 0) return;
    const prevKey = idx > 0 ? STATION_ORDER[idx - 1] : null;
    const nextKey = idx < STATION_ORDER.length - 1 ? STATION_ORDER[idx + 1] : null;
    appendStepNav(parent, {
      prevLabel: prevKey ? `← ${stationLabel(prevKey)}` : uiText('app.firstStop'),
      onPrev: prevKey ? () => goToStation(prevKey) : null,
      counter: `${idx + 1} / ${STATION_ORDER.length}`,
      nextLabel: nextKey ? `${stationLabel(nextKey)} →` : uiText('app.boardOverview'),
      onNext: () => goToStation(nextKey || 'overview')
    });
  }

  function openTruthHub(opts = {}) { return openResearchView('shelf'); }

  const LEGACY_BOARD_TARGETS = {
    'board:1859': { view: 'wall' }, 'board:1896': { view: 'wall' }, 'board:1932': { view: 'wall' },
    'board:machine': { view: 'bench', tool: 'data-table' }, 'board:2026': { archiveId: 'archive:oai-family-384' }, 'board:you': { view: 'shelf' },
    'story:strip': { view: 'bench', tool: 'prime-zero-workbench' }, 'story:zero-table': { view: 'bench', tool: 'data-table' },
    'story:seven-eighths': { archiveId: 'archive:oai-family-003' }, 'story:legacy': { view: 'bench', tool: 'spacing-stats' },
    'story:precision': { view: 'bench', tool: 'zero-calculator' }, 'story:limits': { view: 'shelf' }, 'story:continue': { view: 'shelf' }
  };
  // Keep existing bookmarks usable with the independent classroom tools.
  function openStoryBoard(chapterId, opts = {}) {
    if (chapterId === 'story:seven-eighths') return openMathTool('strip-78');
    if (chapterId === 'story:limits') return openMathTool('myth-cards');
    const target = LEGACY_BOARD_TARGETS[chapterId];
    if (!target) return false;
    if (target.archiveId) return openResearchView('archive', { archiveId: target.archiveId });
    return openResearchView(target.view, target.tool ? { tool: target.tool } : {});
  }

  // The numerical tools use the classroom's own tables, also when opened from a static HTML file.
  function openMathTool(id) {
    const dialog = $('mathToolDialog');
    const panel = $('mathToolPanel');
    if (id === 'strip-78' || id === 'myth-cards') {
      panel.replaceChildren();
      if (id === 'strip-78') explorable.renderZeroFreeTimeline(panel, {data});
      else explorable.renderMisconceptionsAndLedger(panel, {onOpenItem: itemId => { dialog.close(); openItem(itemId); }});
    } else if (!window.ResearchTools?.render(panel, id, researchRoomCtx({ openTool: openMathTool }))) return false;
    panel.dataset.tool = id;
    dialog.scrollTop = 0;
    if (!dialog.open) {
      // Native modal dialogs make controls outside the top layer inert.
      $('mathToolActions').prepend($('languageToggle'));
      dialog.showModal();
    }
    return true;
  }
  function refreshMathTool() {
    const dialog = $('mathToolDialog'), panel = $('mathToolPanel');
    if (!dialog.open || !panel.dataset.tool) return;
    const id = panel.dataset.tool, scroll = dialog.scrollTop;
    const active = panel.contains(document.activeElement) && document.activeElement.id;
    const controls = [...panel.querySelectorAll('input')].map(el => el.value);
    const folds = [...panel.querySelectorAll('details')].map(el => el.open);
    const milestone = panel.querySelector('[data-milestone][aria-pressed="true"]')?.dataset.milestone;
    const revealed = [...panel.querySelectorAll('[data-quiz-id][aria-expanded="true"]')].map(el => el.dataset.quizId);
    const tableScroll = panel.querySelector('.rt-table-wrap')?.scrollTop;
    const progress = panel.querySelector('.rt-busy');
    // Render the cached result. Never click Run or start another numerical worker on a language change.
    openMathTool(id);
    panel.querySelectorAll('input').forEach((el, i) => { if (controls[i] != null) el.value = controls[i]; });
    panel.querySelectorAll('details').forEach((el, i) => { el.open = Boolean(folds[i]); });
    if (milestone) [...panel.querySelectorAll('[data-milestone]')].find(el => el.dataset.milestone === milestone)?.click();
    panel.querySelectorAll('[data-quiz-id]').forEach(el => { if (revealed.includes(el.dataset.quizId)) el.click(); });
    if (progress) {
      progress.querySelector('span').textContent = id === 'spacing-stats' ? uiText('tools.scanning') : uiText('tools.calculating');
      progress.querySelector('button').textContent = uiText('tools.cancel');
      panel.querySelector('.rt-out').append(progress);
      panel.querySelector('.rt-primary').disabled = true;
    }
    const table = panel.querySelector('.rt-table-wrap');
    if (table && tableScroll) table.scrollTop = tableScroll;
    if (active) document.getElementById(active)?.focus({ preventScroll: true });
    dialog.scrollTop = scroll;
  }
  $('mathToolClose').addEventListener('click', () => $('mathToolDialog').close());
  $('mathToolDialog').addEventListener('close', () => {
    if ($('mathToolDialog').open) return;
    syncLanguageButton();
    $('mathToolPanel').replaceChildren();
    delete $('mathToolPanel').dataset.tool;
  });
  // Changing a data tab replaces the focused button. Handle Escape even if focus moved to the body.
  window.addEventListener('keydown', e => {
    const dialog = $('mathToolDialog');
    if (!dialog.open || e.key !== 'Escape') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    dialog.close();
  }, true);
  $('mathToolDialog').addEventListener('keydown', e => e.stopPropagation());

  function openBenchHub(opts = {}) { return openResearchView('bench'); }
  function openShelfHub(opts = {}) { return openResearchView('shelf'); }

  function setDrawerTab(tab) {
    drawerTab = tab === 'process' ? 'process' : 'content';
    diagnostics.drawerTab = drawerTab;
    document.querySelectorAll('[data-drawer-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.drawerTab === drawerTab)));
    renderFocusBody();
    if (drawerTab === 'process') {
      const fold = $('drawerBody')?.querySelector('.cc-evidence-fold');
      if (fold) { fold.open = true; fold.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    }
    emitEvent('statechange', getPublicState());
  }
  document.querySelectorAll('[data-drawer-tab]').forEach(b => b.addEventListener('click', () => setDrawerTab(b.dataset.drawerTab)));

  function defaultTheaterForItem(item, tab) {
    if (onPaper() || onIpad()) return true;
    if (tab === 'process') return false;
    if (['guide', 'knowledge', 'document', 'proof-reader', 'source-snapshot'].includes(item?.kind)) return true;
    return false;
  }

  function openItem(itemId, opts = {}) {
    if (inRoom() && itemById.has(itemId) && !opts.allowDrawer) return openResearchView('catalog', { catalogId: itemId });
    const lab = INTERACTIVE_LAB_ENTRIES.find(l => l.id === itemId);
    if (lab) return openStoryBoard(lab.chapterId, opts);
    const item = itemById.get(itemId);
    if (!item) return false;
    if (!tourTransitioning) exitTour({ silent: true });
    if (primeGalaxyActive) exitPrimeGalaxyStation({ restoreAtmosphere: true });
    if (!guidedTransitioning) { exploreUnlocked = true; guidedActive = false; }
    if (opts.fromBack !== true && (catalogOpen || (focusOpen && (activeItemId !== item.id || activeCompanionMode !== 'item')))) {
      pushHistorySnapshot(captureCurrentSnapshot());
    }

    activeItemId = item.id;
    activeCompanionMode = 'item';
    activeStoryChapterId = null;

    activeIntroWidget = opts.introWidget ?? null;

    diagnostics.activeItemId = item.id;
    const hasProcess = Boolean(item.category === 'deliverable' && ((item.process?.records?.length || 0) + (item.process?.evidenceIds?.length || 0) > 0));
    drawerTab = hasProcess && opts.tab === 'process' ? 'process' : 'content';
    diagnostics.drawerTab = drawerTab;

    if (item.category === 'reference' && refShelfFilter !== 'all' && item.kind !== refShelfFilter) {
      refShelfFilter = 'all';
    }
    if (opts.chapterId) activeChapterId = opts.chapterId;
    else if (item.kind === 'study-narrative') {
      const s = studyById.get(item.content.studyId);
      if (s && !s.chapters.some(c => c.id === activeChapterId)) activeChapterId = s.chapters[0]?.id ?? null;
    }

    const requestedTheater = typeof opts.mode === 'string'
      ? (opts.mode === 'theater' ? true : opts.mode === 'companion' ? false : undefined)
      : opts.theater;
    theaterMode = onIpad() ? true : (requestedTheater ?? defaultTheaterForItem(item, drawerTab));
    catalogOpen = false;
    focusOpen = true;
    userNavigatedAway = true;

    if (inRoom() && opts.focusScene === true) {
      if (item.kind === 'study-narrative') {
        const s = studyById.get(item.content.studyId);
        const chIdx = Math.max(0, (s?.chapters || []).findIndex(c => c.id === activeChapterId));
        const targetPage = Math.floor(chIdx / 6);
        if (boardStudyId !== item.content.studyId || boardPage !== targetPage) {
          boardStudyId = item.content.studyId;
          boardPage = targetPage;
          renderBoardControls();
          const rawSlice = s.chapters.slice(boardPage * 6, boardPage * 6 + 6);
          classroomDriver?.setBoardDeck(s, null, rawSlice);

        }
        if (activeChapterId) classroomDriver?.focusBoard(activeChapterId);
        else classroomDriver?.focusItem(item);
      } else {
        classroomDriver?.focusItem(item);
      }
    }

    renderItemHeader(item);
    triggerSheetEnter($('focusDrawer'));
    syncSurfaceLayout();
    syncSectionChrome();
    setDrawerTab(drawerTab);
    emitEvent('itemopen', { itemId: item.id, tab: drawerTab, mode: theaterMode ? 'theater' : 'companion' });
    return true;
  }

  // ── Deliverable Outcome Viewers (Clean, Focused Sub-Tabs — Zero Endless Walls!) ──
  function renderStudyNarrativeContent(item, parent) {
    const study = studyById.get(item.content.studyId);
    if (!study) return;

    const chapters = study.chapters || [];
    let idx = chapters.findIndex(c => c.id === activeChapterId);
    if (idx < 0) idx = 0;
    const chapter = chapters[idx];
    if (!chapter) return;
    activeChapterId = chapter.id;
    diagnostics.chapterId = chapter.id;

    const jumpToChapter = nextIdx => {
      const target = chapters[nextIdx];
      if (!target) return;
      activeChapterId = target.id;
      diagnostics.chapterId = target.id;
      if (inRoom()) {
        const page = Math.floor(nextIdx / 6);
        if (boardStudyId !== study.id || boardPage !== page) switchBoardDeck(study.id, page);
        classroomDriver?.focusBoard(target.id);
      }
      renderFocusBody();
    };

    // Compact numbered chapter stepper
    const stepper = add('div', null, parent, 'stepper-pills');
    stepper.setAttribute('role', 'group');
    stepper.setAttribute('aria-label', uiText('app.selectBoard'));
    chapters.forEach((c, i) => {
      const cTitle = c.title;
      const b = button('', stepper, () => jumpToChapter(i));
      b.setAttribute('aria-pressed', String(i === idx));
      b.title = cTitle;
      add('span', String(i + 1).padStart(2, '0'), b, 'st-idx');
      if (theaterMode) add('span', cTitle, b);
    });

    add('div', chapter.eyebrow || study.title, parent, 'eyebrow');
    add('h2', chapter.title, parent);
    if (chapter.subtitle) add('p', chapter.subtitle, parent, 'muted');
    add('p', chapter.body, parent);

    const actions = add('div', null, parent, 'actions');

    if (inRoom()) {
      button(uiText('app.replayBoard'), actions, () => classroomDriver?.replayBoard(chapter.id));
    }

    const foot = add('div', null, parent, 'compact-foot-nav');
    const bPrev = button(idx > 0 ? uiText('app.prevBoard', String(idx).padStart(2, '0')) : uiText('app.firstBoard'), foot, () => jumpToChapter(idx - 1));
    bPrev.disabled = idx === 0;
    const bNext = button(idx < chapters.length - 1 ? uiText('app.nextBoard', String(idx + 2).padStart(2, '0')) : uiText('app.lastBoard'), foot, () => jumpToChapter(idx + 1));
    bNext.disabled = idx === chapters.length - 1;
  }

  function renderDocWorkbench(text, resourceId, parent, extraMetaRows = []) {
    const r = resourceId ? resourceMeta(resourceId) : null;
    const wb = add('div', null, parent, 'doc-workbench');
    const prose = add('article', null, wb, 'doc-prose');
    const { headings } = renderMarkdown(text, prose);
    const tocItems = headings.filter(h => h.level <= 3);

    if (theaterMode && tocItems.length >= 2) {
      wb.classList.add('has-toc');
      const toc = add('nav', null, wb, 'doc-toc');
      toc.setAttribute('aria-label', uiText('app.docContents'));
      add('div', uiText('app.pageContents'), toc, 'doc-toc-title');
      for (const h of tocItems) {
        const a = add('a', h.text, toc, h.level === 3 ? 'is-sub' : '');
        a.href = `#${h.id}`;
        a.addEventListener('click', e => {
          e.preventDefault();
          prose.querySelector(`#${CSS.escape(h.id)}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
      wb.prepend(toc);
    } else if (!theaterMode && tocItems.length >= 3) {
      const fold = add('details', null, parent, 'doc-toc-fold');
      add('summary', uiText('app.jumpContents', tocItems.length), fold);
      const list = add('div', null, fold);
      list.style.cssText = 'display:flex;flex-direction:column;gap:3px;margin-top:8px';
      for (const h of tocItems) {
        const a = add('a', h.text, list);
        a.href = `#${h.id}`;
        a.style.cssText = 'font-size:12.5px;color:#2A7353;text-decoration:none;padding:2px 4px';
        a.addEventListener('click', e => {
          e.preventDefault();
          fold.open = false;
          prose.querySelector(`#${CSS.escape(h.id)}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
      parent.insertBefore(fold, wb);
    }

    const foot = add('div', null, prose, 'doc-footer-meta');
    for (const [k, v] of extraMetaRows) appendHashPill(foot, k, v, uiText('app.copiedItem', k));
    if (r?.storagePath || r?.path) appendHashPill(foot, uiText('app.filePath'), r.storagePath || r.path, uiText('app.copiedFilePath'));
    if (r?.sha256) appendHashPill(foot, 'SHA-256', r.sha256);

    return wb;
  }

  function renderStudyDocuments(item, parent) {
    const docs = item.content.documents || [];

    if (docs.length) {
      const strip = add('div', null, parent, 'pill-strip');
      strip.setAttribute('role', 'tablist');
      strip.setAttribute('aria-label', uiText('app.selectDoc'));
      const activeDoc = docs.find(d => (d.id || d.resourceId) === selectedDocId) || docs[0];
      selectedDocId = activeDoc.id || activeDoc.resourceId;
      for (const d of docs) {
        const key = d.id || d.resourceId;
        const b = button(d.title, strip, () => { selectedDocId = key; renderFocusBody(); });
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', String(key === selectedDocId));
      }
      const box = add('div', null, parent);
      add('p', uiText('app.openingDoc'), box, 'muted');
      applyTextResource(
        activeDoc.resourceId,
        box,
        text => { box.replaceChildren(); renderDocWorkbench(text, activeDoc.resourceId, box); },
        () => { box.replaceChildren(); add('p', uiText('app.missingDoc'), box, 'muted'); }
      );
    }
  }

  function renderMediaContent(item, parent) {
    if (item.content.access === 'embedded-html' && item.content.resourceId) {
      const frame = add('iframe', null, parent, 'video-frame');
      frame.id = 'mediaFrame';
      frame.title = item.title;
      frame.setAttribute('allow', 'autoplay');
      frame.setAttribute('sandbox', 'allow-scripts');
      applyTextResource(item.content.resourceId, frame, html => { frame.srcdoc = html; });
      add('p', item.attribution, parent, 'muted');
    } else if (item.content.access === 'external-link') {
      if (item.meta?.authors?.length || item.meta?.duration || item.meta?.language || item.meta?.venue || item.meta?.tags?.length) {
        const tags = add('div', null, parent, 'meta-tags');
        if (item.meta.authors?.length) add('span', uiText('app.presenter', item.meta.authors.join(', ')), tags, 'meta-tag');
        if (item.meta.duration) add('span', uiText('app.length', item.meta.duration), tags, 'meta-tag');
        if (item.meta.language) add('span', item.meta.language, tags, 'meta-tag');
        if (item.meta.venue) add('span', item.meta.venue, tags, 'meta-tag');
        for (const t of item.meta.tags || []) add('span', `# ${t}`, tags, 'meta-tag');
      }
      renderLearningMetadata(item, parent);
      add('p', item.summary, parent);
      const actions = add('div', null, parent, 'actions');
      const a = add('a', uiText('app.openCourse'), actions);
      a.href = item.content.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.style.cssText = 'display:inline-block;padding:8px 14px;border-radius:8px;background:var(--dark);color:#fff;text-decoration:none';
      add('p', item.content.url, parent, 'hash');
      add('div', item.attribution, parent, 'notice');
    } else {
      add('p', item.summary, parent);

    }
  }

  const INTRO_WIDGET_LEADS = window.ClassroomI18n.table(() => ({
    'prime-wave': {
      title: uiText('app.tryFirst'),
      text: uiText('app.tryFirstHint')
    },
    timeline: {
      title: uiText('app.historyFirst'),
      text: uiText('app.historyFirstHint')
    },
    honesty: {
      title: uiText('app.quizFirst'),
      text: uiText('app.quizFirstHint')
    },
    'next-steps': {
      title: uiText('app.tourEnd'),
      text: uiText('app.tourEndHint')
    }
  }));

  function renderIntroWidgetBundle(kind, parent) {
    if (!kind || !explorable) return false;
    const mount = document.createElement('div');

    const jumpItem = (id, opts = {}) => {
      if (id.startsWith('lab:')) return openItem(id, opts);
      const target = itemById.get(id);
      if (!target) return;
      exitTour({ silent: true });
      if (inRoom() && opts.mode !== 'theater') classroomDriver?.focusItem(target);
      openItem(id, { tab: 'content', focusScene: false, introWidget: null, ...opts });
    };

    let rendered = false;
    if (kind === 'workspace-overview') {
      const card = add('section', null, mount, 'expl-card is-compact');
      card.dataset.explWidget = 'workspace-overview';
      add('div', uiText('app.classroomTitle'), card, 'eyebrow');
      add('h3', uiText('app.modules'), card, 'expl-title');
      add('p', uiText('app.modulesHint'), card, 'expl-lead');
      const lines = add('div', null, card, 'ws-overview-lines');
      const addLine = (tag, tagCls, title, desc, fn) => {
        const b = button('', lines, fn, 'ws-line-card');
        add('span', tag, b, `ws-line-tag${tagCls ? ' ' + tagCls : ''}`);
        add('strong', title, b);
        add('small', desc, b);
      };
      addLine(uiText('app.moduleData'), 'is-new', uiText('app.first100'), uiText('app.moduleDataHint'), () => openItem('lab:zero-table'));
      addLine(uiText('app.moduleGuide'), '', uiText('app.moduleGuideTitle'), uiText('app.moduleGuideHint'), () => jumpItem('kb:source-guide'));
      addLine(uiText('app.moduleLibrary'), 'is-media', uiText('app.moduleLibraryTitle'), uiText('app.moduleLibraryHint'), () => jumpItem('guide:resource-roadmap'));

      const ledgerMount = add('div', null, mount);
      ledgerMount.style.marginTop = '10px';
      explorable.renderMisconceptionsAndLedger(ledgerMount, {
        showCards: false,
        showLedger: true,
        compact: true,

        onOpenItem: id => jumpItem(id, { mode: 'companion' })
      });
      if (!tourActive) {
        const nav = add('div', null, card, 'expl-pills');
        nav.style.marginTop = '8px';
        button(uiText('app.newHere'), nav, () => setSection('topic', { closeDrawer: true, easeHome: true }), 'primary');
        button(uiText('app.goExplore'), nav, () => setSection('continue', { closeDrawer: true, easeHome: true }));
      }
      rendered = true;
    } else if (kind === 'cross-doors') {
      const card = add('section', null, mount, 'expl-card is-compact');
      card.dataset.explWidget = 'cross-doors';
      add('div', uiText('app.switch'), card, 'eyebrow');
      add('h3', uiText('app.selectTopic'), card, 'expl-title');
      add('p', uiText('app.sections'), card, 'expl-lead');
      const list = add('div', null, card, 'expl-next-list');
      const bTopic = button('', list, () => setSection('topic', { closeDrawer: true, easeHome: true }), 'expl-next-btn is-primary');
      add('strong', uiText('app.introQuestion'), bTopic);
      add('small', uiText('app.introHint'), bTopic);
      const bCont = button('', list, () => setSection('continue', { closeDrawer: true, easeHome: true }), 'expl-next-btn');
      add('strong', uiText('app.handsOn'), bCont);
      add('small', uiText('app.compareHint'), bCont);
      rendered = true;
    } else if (kind === 'prime-wave') {
      rendered = explorable.renderPrimeWaveLab(mount, {
        data,
        compact: true,
        initialMaxX: 60,
        ...sharedWaveLab()
      });
    } else if (kind === 'timeline') {
      rendered = explorable.renderZeroFreeTimeline(mount, {
        data,
        compact: true,

        onOpenItem: id => jumpItem(id, { mode: 'companion' })
      });
    } else if (kind === 'honesty') {
      rendered = explorable.renderMisconceptionsAndLedger(mount, {
        compact: true,

        onOpenItem: id => jumpItem(id, { mode: 'companion' })
      });
    } else if (kind === 'next-steps') {
      rendered = explorable.renderNextStepsCard(mount, {

        onOpenItem: (id, opts) => jumpItem(id, opts || { mode: 'companion' }),

      });
    }
    if (!rendered) return false;

    const lead = INTRO_WIDGET_LEADS[kind];
    if (lead && kind !== 'prime-wave' && kind !== 'workspace-overview' && kind !== 'cross-doors') {
      const box = add('div', null, parent, 'intro-lead-box');
      add('strong', lead.title, box);
      box.append(document.createTextNode(lead.text));
    }
    if (kind === 'prime-wave') parent.classList.add('is-intro-compact');
    parent.append(mount);

    if (!tourActive && sectionDecks.size) {
      const findDeckCh = (deckId, chId) => sectionDecks.get(deckId)?.chapters?.find(c => c.id === chId);
      const nav = add('div', null, parent, 'intro-step-nav');
      if (kind === 'prime-wave') {
        button(uiText('app.guided'), nav, () => startTour(0));
        const nextCh = findDeckCh('topic-overview', 'topic:strip');
        if (nextCh) button(uiText('app.nextBoundary'), nav, () => openSectionBoardAction(nextCh), 'primary');
      } else if (kind === 'timeline') {
        const prevCh = findDeckCh('topic-overview', 'topic:primes');
        if (prevCh) button(uiText('app.prevWaves'), nav, () => openSectionBoardAction(prevCh));
        button(uiText('app.backOverview'), nav, () => setSection('workspace', { closeDrawer: true, easeHome: true }), 'primary');
      } else if (kind === 'honesty') {
        button(uiText('app.viewZeros'), nav, () => openItem('lab:zero-table'), 'primary');
        button(uiText('app.viewBackground'), nav, () => setSection('topic', { closeDrawer: true, easeHome: true }));
      }
    }
    return true;
  }

  // Compact Bookshelf Reference Viewer (replaces wrapped buttons with sleek category filter + dropdown!)
  function renderReferenceContent(item, parent) {
    if (activeIntroWidget && renderIntroWidgetBundle(activeIntroWidget, parent)) {
      const fold = add('details', null, parent, 'full-doc-fold');
      add('summary', uiText('app.fullText', item.title), fold);
      renderReferenceDocumentBody(item, fold, false);
      return;
    }
    renderReferenceDocumentBody(item, parent, true);
  }

  function renderReferenceDocumentBody(item, parent, showShelfNav) {
    if (showShelfNav && inRoom() && !viewHistory.length) {
      const bar = add('div', null, parent, 'cc-actions');
      bar.style.marginTop = '0';
      button(uiText('app.backShelf'), bar, () => {
        classroomDriver?.focusVista('shelf');
        openShelfHub();
      });
    }

    const renderMetaBadges = target => {
      if (item.meta?.authors?.length || item.meta?.year || item.meta?.venue || item.meta?.isbn || item.meta?.tags?.length) {
        const tags = add('div', null, target, 'meta-tags');
        if (item.meta.authors?.length) add('span', uiText('app.author', item.meta.authors.join(', ')), tags, 'meta-tag');
        if (item.meta.year) add('span', uiText('app.year', item.meta.year), tags, 'meta-tag');
        if (item.meta.venue) add('span', item.meta.venue, tags, 'meta-tag');
        if (item.meta.isbn) add('span', `ISBN ${item.meta.isbn}`, tags, 'meta-tag');
        for (const t of item.meta.tags || []) add('span', `# ${t}`, tags, 'meta-tag');
      }
      renderLearningMetadata(item, target);
    };

    if (item.content.access === 'external-link') {
      const card = add('div', null, parent, 'ref-card');
      renderMetaBadges(card);
      if (item.summary) add('p', item.summary, card, 'ref-summary');
      const cta = add('div', null, card, 'ref-card-cta');
      const linkText = item.kind === 'book' ? uiText('app.publisher') : uiText('app.original');
      const a = add('a', linkText, cta, 'ref-primary-link');
      a.href = item.content.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      button(uiText('app.copyLink'), cta, () => { void copyText(item.content.url, uiText('app.linkCopied')); }, 'dt-copy-btn');
      try { add('span', new URL(item.content.url).hostname.replace(/^www\./, ''), cta, 'ref-host-pill'); } catch {}
      add('div', uiText('app.externalHint', item.attribution), card, 'notice');
    } else if (item.content.access === 'embedded-markdown' && item.content.resourceId) {
      const r = resourceMeta(item.content.resourceId);
      const metaFold = add('details', null, parent, 'doc-toc-fold');
      add('summary', uiText('app.creditsHint'), metaFold);
      renderMetaBadges(metaFold);
      add('div', item.attribution, metaFold, 'notice');
      if (item.summary) add('p', item.summary, metaFold, 'muted');
      const box = add('div', null, parent);
      add('p', uiText('app.opening'), box, 'muted');
      applyTextResource(
        item.content.resourceId,
        box,
        text => {
          box.replaceChildren();
          if (r?.mimeType === 'text/markdown' || /\.md$/i.test(r?.path || '')) {
            renderDocWorkbench(text, item.content.resourceId, box);
          } else {
            appendCodeFrame(box, text, { lang: (r?.path || '').split('.').pop() || 'text', copyLabel: uiText('app.contentCopied') });
            const foot = add('div', null, box, 'doc-footer-meta');
            if (r?.sha256) appendHashPill(foot, 'SHA-256', r.sha256);
          }
        },
        () => { box.replaceChildren(); add('p', uiText('app.noBody'), box, 'muted'); }
      );
    } else if (item.content.access === 'embedded-html' && item.content.resourceId) {
      renderMetaBadges(parent);
      renderMediaContent(item, parent);
    } else if (item.content.resourceId) {
      const card = add('div', null, parent, 'ref-card');
      renderMetaBadges(card);
      if (item.summary) add('p', item.summary, card, 'ref-summary');
      const r = resourceMeta(item.content.resourceId);
      const foot = add('div', null, card, 'doc-footer-meta');
      if (r?.storagePath || r?.path) appendHashPill(foot, uiText('app.path'), r.storagePath || r.path, uiText('app.pathCopied'));
      if (r?.sha256) appendHashPill(foot, 'SHA-256', r.sha256);

      if (item.content.url) {
        const cta = add('div', null, card, 'ref-card-cta');
        const a = add('a', uiText('app.visitExternal'), cta, 'ref-primary-link');
        a.href = item.content.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      }
      add('div', item.attribution, card, 'notice');
    }

    if (item.process?.records?.length) {
      add('h3', uiText('app.files'), parent);
      for (const rec of item.process.records) {
        const det = add('details', null, parent, 'cc-evidence-fold');
        det.style.margin = '8px 0';
        add('summary', rec.title, det);
        const inner = add('div', null, det, 'cc-ev-inner');
        const r = resourceMeta(rec.resourceId);
        const holder = add('div', null, inner);
        add('p', uiText('app.readingFile'), holder, 'muted');
        applyTextResource(
          rec.resourceId,
          holder,
          text => {
            holder.replaceChildren();
            const ext = ((r?.path || '').split('.').pop() || 'text').toLowerCase();
            appendCodeFrame(holder, text, { lang: ext === 'py' ? 'python' : ext, copyLabel: uiText('app.scriptCopied') });
          },
          () => { holder.replaceChildren(); add('p', uiText('app.noAttachment'), holder, 'muted'); }
        );
        const foot = add('div', null, inner, 'doc-footer-meta');
        if (r?.storagePath || r?.path) appendHashPill(foot, uiText('app.path'), r.storagePath || r.path, uiText('app.pathCopied'));
        if (r?.sha256) appendHashPill(foot, 'SHA-256', r.sha256);
      }
    }
  }

  // ── Deliverable Process & Provenance Tab (Hidden until clicked!) ──
  function renderDeliverableProcess(item, parent) {
    const proc = item.process || {};
    add('div', proc.note || item.attribution, parent, 'notice');

    if (proc.history?.length) {
      add('h3', uiText('app.history'), parent);
      const ol = add('ol', null, parent, 'timeline');
      for (const h of proc.history) {
        const li = add('li', null, ol);
        add('time', h.time || uiText('app.noTime'), li);
        add('div', h.title || uiText('app.records'), li).style.fontWeight = '600';
      }
    }

    const evidenceEntries = [];
    const seen = new Set();
    const put = (rid, title) => { if (!rid || seen.has(rid)) return; seen.add(rid); evidenceEntries.push({ id: rid, title: title || resPath(rid) }); };
    for (const rec of proc.records || []) put(rec.resourceId, rec.title);
    for (const rid of proc.evidenceIds || []) put(rid);

    if (evidenceEntries.length) {
      add('h3', uiText('app.audit', evidenceEntries.length), parent);
      const activeId = evidenceEntries.some(e => e.id === selectedProcessRecordId) ? selectedProcessRecordId : evidenceEntries[0].id;
      selectedProcessRecordId = activeId;
      const extOf = entry => {
        const p = resPath(entry.id) || entry.title || '';
        const m = String(p).match(/\.([a-z0-9]{1,5})$/i);
        return m ? m[1].toUpperCase() : uiText('app.genericFile');
      };
      const viewerHost = add('div', null, parent);
      const buildFileButton = (e, container) => {
        const b = button('', container, () => {
          selectedProcessRecordId = e.id;
          container.querySelectorAll('.ev-file-item').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.evId === e.id)));
          viewerHost.replaceChildren();
          renderEvidenceDetail(e.id, item, viewerHost);
        }, 'ev-file-item');
        b.dataset.evId = e.id;
        b.setAttribute('aria-pressed', String(e.id === activeId));
        add('span', extOf(e), b, 'ev-ext');
        add('span', e.title, b, 'ev-name');
      };

      if (theaterMode) {
        const split = add('div', null, parent, 'gallery-split');
        const list = add('div', null, split, 'ev-file-list');
        evidenceEntries.forEach(e => buildFileButton(e, list));
        split.append(viewerHost);
      } else {
        const list = add('div', null, parent, 'ev-file-list');
        list.style.maxHeight = '168px';
        list.style.marginBottom = '10px';
        evidenceEntries.forEach(e => buildFileButton(e, list));
        parent.append(viewerHost);
      }
      renderEvidenceDetail(activeId, item, viewerHost);
    }

    if (proc.limitations?.length) {
      add('h3', uiText('app.limitations'), parent);
      const ul = add('ul', null, parent);
      for (const lim of proc.limitations) add('li', lim, ul);
    }
    if (proc.continuation) {
      add('h3', uiText('app.exploreMore'), parent);
      add('p', proc.continuation, parent);

    }

    const deep = add('details', null, parent);
    add('summary', uiText('app.buildInfo', data.coverage?.length ?? 0), deep);
    add('p', uiText('app.buildHint'), deep, 'muted');
    add('pre', JSON.stringify({ ...data.buildIdentity, hostId: host.id, hostVersion: host.version }, null, 2), deep);
    if (data.coverage?.length) {
      const inv = add('div', null, deep, 'inventory');
      const table = add('table', null, inv);
      const trh = add('tr', null, add('thead', null, table));
      [uiText('app.pathItem'), uiText('app.role'), uiText('app.position')].forEach(h => add('th', h, trh));
      const tb = add('tbody', null, table);
      for (const c of data.coverage) {
        const tr = add('tr', null, tb);
        add('td', c.storagePath || c.path || c.sourcePath || c.id, tr);
        add('td', c.classification || c.type || 'mapping', tr);
        add('td', c.destination || c.resourceId || '', tr);
      }
    }
  }

  function renderEvidenceDetail(activeId, item, viewer) {
    const r = resourceMeta(activeId);
    if (!r) return;
    add('strong', r.storagePath || r.path || activeId, viewer);
    const metaRow = add('div', null, viewer, 'doc-footer-meta');
    metaRow.style.cssText = 'margin:6px 0 8px;padding:0;border:0';
    if (r.sha256) appendHashPill(metaRow, 'SHA-256', r.sha256);
    if (r.bytes != null) add('span', `${r.bytes.toLocaleString(i18n.locale)} B`, metaRow, 'ref-host-pill');
    if (r.mimeType) add('span', r.mimeType, metaRow, 'ref-host-pill');
    for (const o of r.origins || []) {
      add('p', `${o.attribution || item.attribution} · ${o.path}`, viewer, 'muted');
    }

    const isImage = /^image\//.test(r.mimeType || '');
    const isTextLike = /^(text\/|application\/(json|javascript|xml))/.test(r.mimeType || '') || host.readTextSync(activeId) !== null;
    if (isImage) {
      const img = add('img', null, viewer);
      img.alt = r.path || activeId;
      img.style.cssText = 'max-width:100%;border-radius:10px;border:1px solid rgba(30,42,36,.12);cursor:zoom-in;background:#fff';
      img.addEventListener('click', () => openLightbox([{ title: r.path || activeId, resourceId: activeId, metaLine: r.mimeType || '' }], 0));
      applyImageResource(img, activeId);
    } else if (r.role === 'embedded-media-gzip') {
      appendCodeFrame(viewer, uiText('app.videoInfo', r.storagePath || r.path, r.bytes ?? '?', r.sha256), { lang: 'media', wrap: true, copyLabel: uiText('app.infoCopied') });
    } else if (isTextLike) {
      const holder = add('div', null, viewer);
      add('p', uiText('app.readingFile'), holder, 'muted');
      const ext = ((r.path || '').split('.').pop() || 'text').toLowerCase();
      applyTextResource(
        activeId,
        holder,
        text => { holder.replaceChildren(); appendCodeFrame(holder, text, { lang: ext === 'py' ? 'python' : ext, copyLabel: uiText('app.contentCopied') }); },
        () => { holder.replaceChildren(); appendCodeFrame(holder, uiText('app.localFile', r.storagePath || r.path), { lang: 'attachment', wrap: true }); }
      );
    } else {
      appendCodeFrame(viewer, uiText('app.binaryFile', r.storagePath || r.path), { lang: 'binary', wrap: true });
    }
  }

  function refreshFocusDrawer() {
    const item = itemById.get(activeItemId);
    if (!item) return;
    const body = $('drawerBody');
    const folds = Array.from(body.querySelectorAll('details'), el => el.open);
    const scroll = body.scrollTop;
    // Anchor the same section of a guide even when paragraphs wrap differently.
    const headings = '.doc-prose :is(h1,h2,h3)';
    const offset = el => el.getBoundingClientRect().top - body.getBoundingClientRect().top;
    const before = [...body.querySelectorAll(headings)];
    const section = before.findLastIndex(h => offset(h) <= 0);
    const y = section < 0 ? 0 : offset(before[section]);
    renderItemHeader(item);
    renderFocusBody();
    body.querySelectorAll('details').forEach((el, i) => {
      if (i < folds.length) el.open = folds[i];
    });
    const anchor = body.querySelectorAll(headings)[section];
    body.scrollTo({ top: anchor ? body.scrollTop + offset(anchor) - y : scroll, behavior: 'instant' });
  }

  function renderFocusBody() {
    renderPassToken++;
    const body = $('drawerBody');
    body.classList.remove('is-intro-compact', 'is-edge-frame');
    body.replaceChildren();
    body.scrollTop = 0;
    const item = itemById.get(activeItemId);
    if (!item) return;

    if (item.category === 'deliverable' && drawerTab === 'process') {
      renderDeliverableProcess(item, body);
      return;
    }

    if (item.category === 'reference') {
      if (item.kind === 'course-video' || item.kind === 'html-video') renderMediaContent(item, body);
      else renderReferenceContent(item, body);
      return;
    }

    switch (item.content?.access) {
      case 'study-chapters': renderStudyNarrativeContent(item, body); break;

      case 'study-documents': renderStudyDocuments(item, body); return;

      case 'embedded-html':

      case 'external-link': renderMediaContent(item, body); break;
      default:
        add('p', item.summary || item.attribution, body);
    }
    if (item.category === 'deliverable' && inRoom() && ((item.process?.records?.length || 0) + (item.process?.evidenceIds?.length || 0) > 0)) {
      appendEvidenceFold(body, {
        label: uiText('app.viewEvidence'),
        open: drawerTab === 'process',
        build: ev => renderDeliverableProcess(item, ev)
      });
      if (item.content?.access === 'figure-gallery' && !theaterMode) appendStationNav(body, 'surface-proof');
    }
  }

  // ── Presentation Driver 2: Peer 2D Layered Editorial Guide (Synced activeSection) ──
  const ED_HERO_COPY = window.ClassroomI18n.table(() => ({
    workspace: {
      eyebrow: uiText('common.title'),
      title: uiText('app.overviewTitle'),
      summary: uiText('app.overviewSummary')
    },
    topic: {
      eyebrow: uiText('app.backgroundTitle'),
      title: uiText('app.backgroundQuestion'),
      summary: uiText('app.backgroundSummary')
    },
    continue: {
      eyebrow: uiText('app.handsTitle'),
      title: uiText('app.handsQuestion'),
      summary: uiText('app.handsSummary')
    }
  }));
  function mountEditorialWidgetsOnce() {
    if (editorialWidgetsMounted) return;
    editorialWidgetsMounted = true;

    const stripEl = $('edHonestyStrip');
    if (stripEl) {
      stripEl.replaceChildren();
      explorable?.renderHonestyStrip(stripEl);
    }

    const labMount = $('edLabMount');
    if (labMount && explorable) {
      labMount.replaceChildren();
      edHasLabWidget = Boolean(explorable.renderPrimeWaveLab(labMount, {
        data,
        compact: false,
        initialK: 20,
        initialMaxX: 60
      }));
    }

    const tlMount = $('edTimelineMount');
    const honestyMount = $('edHonestyMount');
    const openFromEssay = id => openItem(id, { tab: 'content', theater: true, introWidget: null });
    const switchDeckFromEssay = async deckId => {
      closeDrawers(false);
      await activatePresentation('classroom');
      switchBoardDeck(deckId, 0);
      const first = findBoardDeck(deckId)?.chapters?.[0];
      if (first) classroomDriver?.focusBoard(first.id);
    };
    if (tlMount && explorable) {
      tlMount.replaceChildren();
      edHasTimelineWidget = Boolean(explorable.renderZeroFreeTimeline(tlMount, {
        data,
        compact: false,

        onOpenItem: openFromEssay
      }));
    }
    if (honestyMount && explorable) {
      honestyMount.replaceChildren();
      edHasHonestyWidget = Boolean(explorable.renderMisconceptionsAndLedger(honestyMount, {
        compact: false,

        onOpenItem: openFromEssay
      }));
    }

    $('edJumpLabBtn')?.addEventListener('click', () => {
      $('edLabSection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('edEnterRoomBtn')?.addEventListener('click', () => { closeDrawers(false); activatePresentation('classroom'); });
    $('edOpenCatalog')?.addEventListener('click', () => openCatalogDrawer({ filter: 'all' }));
    $('edGoTopicFromBar')?.addEventListener('click', () => setSection('topic'));
    document.querySelectorAll('[data-jump-section]').forEach(b => b.addEventListener('click', () => setSection(b.dataset.jumpSection)));

  }

  function renderEditorialPresentation() {
    mountEditorialWidgetsOnce();
    syncSectionChrome();

    const copy = ED_HERO_COPY[activeSection] || ED_HERO_COPY.workspace;
    if ($('edHeroEyebrow')) $('edHeroEyebrow').textContent = copy.eyebrow;
    if ($('edHeroTitle')) $('edHeroTitle').textContent = copy.title;
    if ($('edProjectSummary')) $('edProjectSummary').textContent = copy.summary;
    if ($('edHonestyStrip')) $('edHonestyStrip').hidden = activeSection !== 'workspace';

    if ($('edJumpLabBtn')) $('edJumpLabBtn').hidden = activeSection !== 'topic' || !edHasLabWidget;
    if ($('edStartBar')) $('edStartBar').hidden = activeSection !== 'workspace';

    if ($('edWorkspaceView')) $('edWorkspaceView').hidden = activeSection !== 'workspace';
    if ($('edTopicView')) $('edTopicView').hidden = activeSection !== 'topic';
    if ($('edContinueView')) $('edContinueView').hidden = activeSection !== 'continue';
    if ($('edHonestySection')) $('edHonestySection').hidden = !edHasHonestyWidget;
    if ($('edLabSection')) $('edLabSection').hidden = !edHasLabWidget;
    if ($('edTimelineSection')) $('edTimelineSection').hidden = !edHasTimelineWidget;

    const makeCard = (item, parent) => {
      const card = add('article', null, parent, 'res-card');
      const top = add('div', null, card, 'res-card-top');
      add('span', KIND_LABELS[item.kind] || item.kind, top, item.category === 'deliverable' ? 'badge is-deliverable' : 'badge is-reference');
      addLevelBadge(item, top);
      if (item.content?.access === 'external-link') add('span', uiText('app.onlineShort'), top, 'badge is-network');
      else if (item.meta?.duration) add('span', item.meta.duration, top, 'badge is-media');
      add('h3', item.title, card);
      if (item.subtitle) add('p', item.subtitle, card, 'sub');
      add('p', item.summary || item.attribution, card);
      const foot = add('div', null, card, 'res-card-foot');
      button(item.category === 'deliverable' ? uiText('app.details') : uiText('app.read'), foot, () => openItem(item.id, { tab: 'content', theater: true, introWidget: null }), 'primary');
      if (item.category === 'deliverable') {
        button(uiText('app.viewSource'), foot, () => openItem(item.id, { tab: 'process', theater: true, introWidget: null }));
      }
    };
    const renderSubgroups = (groups, parent) => {
      parent.replaceChildren();
      for (const g of groups) {
        const block = add('div', null, parent, 'ed-subgroup');
        const head = add('div', null, block, 'ed-subgroup-head');
        add('h3', g.title, head);
        if (g.badge) add('span', g.badge, head, `badge ${g.badgeClass || ''}`);
        add('span', uiText('app.itemCount', g.items.length, g.note ? ' · ' + g.note : ''), head, 'muted');
        const grid = add('div', null, block, 'ed-grid');
        for (const item of g.items) makeCard(item, grid);
      }
    };

    if (activeSection === 'workspace') {
      renderSubgroups(groupWorkspaceItems(allItems.filter(x => itemSection(x) === 'workspace')), $('edWorkspaceGroups'));
      const labGrid = add('div', null, $('edWorkspaceGroups'), 'ed-grid');
      for (const lab of INTERACTIVE_LAB_ENTRIES) {
        const card = add('article', null, labGrid, 'res-card');
        add('h3', lab.title, card);
        add('p', lab.subtitle, card);
        button(uiText('app.openInteractive'), card, () => openItem(lab.id), 'primary');
      }
      const provItems = allItems.filter(x => itemSection(x) === 'provenance');
      const provFold = $('edProvenanceFold');
      if (provFold) {
        provFold.hidden = !provItems.length;
        $('edProvenanceSummary').textContent = uiText('app.bibliography', provItems.length);
        renderSubgroups(groupProvenanceItems(provItems), $('edProvenanceGroups'));
      }
    } else if (activeSection === 'topic') {
      const topicItems = allItems.filter(x => itemSection(x) === 'topic' && (edRefLevel === 'all' || x.meta?.level === edRefLevel));
      const hostEl = $('edTopicGroups');
      if (!topicItems.length) {
        hostEl.replaceChildren();
        add('p', uiText('app.noResources'), hostEl, 'muted');
      } else {
        renderSubgroups(groupTopicItems(topicItems), hostEl);
      }
    } else if (activeSection === 'continue') {
      const grid = $('edContinueGrid');
      grid.replaceChildren();
      const contItems = allItems.filter(x => itemSection(x) === 'continue');
      grid.closest('section').hidden = !contItems.length;
      for (const item of contItems) makeCard(item, grid);
    }
  }

  document.querySelectorAll('[data-ed-section]').forEach(b => b.addEventListener('click', () => {
    setSection(b.dataset.edSection);
  }));
  document.querySelectorAll('[data-ed-level]').forEach(b => b.addEventListener('click', () => {
    edRefLevel = b.dataset.edLevel;
    document.querySelectorAll('[data-ed-level]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.edLevel === edRefLevel)));
    renderEditorialPresentation();
  }));

  // ── Presentation Registry & Switcher ──
  const registry = new Map();
  window.PresentationRegistry = {
    register(id, driverDef) { registry.set(id, driverDef); diagnostics.availablePresentations = [...registry.keys()]; },
    activate: activatePresentation,
    list: () => [...registry.keys()]
  };

  function hideRoomLoadingVeil() {
    if (roomLoadingDone) return;
    roomLoadingDone = true;
    const veil = $('roomLoadingVeil');
    if (veil) veil.classList.add('is-hidden');
  }

  registry.set('classroom', {
    id: 'classroom',
    get label() { return uiText('app.classroom3d'); },
    async activate(opts = {}) {
      $('presentation-editorial').hidden = true;
      if (!opts.keepStoryOverlay) $('presentation-story').hidden = true;
      $('presentation-classroom').hidden = false;
      $('presentation-classroom').classList.remove('is-portal', 'is-peek', 'is-preparing');
      $('presentation-classroom').style.clipPath = '';
      $('presentation-classroom').style.opacity = '';
      windowPeekOn = false; windowPeekKey = '';
      if (!opts.keepStoryOverlay) document.body.classList.remove('mode-story');
      document.body.classList.add('mode-classroom');
      diagnostics.readingMode = false;
      ensureWorldNotes();
      if (!classroomDriver && window.__criticalBoot?.canDrawRoom !== false) await prepareClassroom();
      building.setFlat(!classroomDriver);
      if (!classroomDriver) {
        diagnostics.readingMode = true;
        researchRoomOpen = true;
      }
      classroomDriver?.setVisible(true);
      if (!placeBusy) classroomDriver?.portal?.end();
      syncSurfaceLayout();
      hideRoomLoadingVeil();
      syncResearchRoom();
      requestAnimationFrame(() => {
        classroomDriver?.resize();
        updateSpatialPins();
        syncResearchRoom();
      });
    },
    deactivate(opts = {}) {
      exitTour({ silent: true });
      updateCursorTooltip(null);
      classroomDriver?.setPanelOffset(0);
      exitBoardFocus({ resetCamera: false });
      closeResearchRoom({ immediate: true });
      document.body.classList.remove('mode-classroom', 'has-companion', 'has-sheet', 'has-tour', 'has-theater', 'room-active', 'room-panel-open');
      $('researchRoom') && ($('researchRoom').hidden = true);
      if (opts?.resume) return;
      classroomDriver?.setVisible(false);
      $('presentation-classroom').hidden = true;
      releaseClassroom();
    }
  });
  /* A room furnished late still shows what the viewer has already chosen outside. */
  function syncRoomState() {
    const st = store.snapshot(), d = classroomDriver;
    if (!d) return;
    if (d.getAtmosphere?.() !== mood()) d.setAtmosphere?.(mood());
    d.selectZero?.(zeroTableKey, st.zero, false);
    d.triggerSurfaceHeartbeat?.({ active: st.detuned, detuned: st.detuned });
    d.setSurfaceHistoryYear?.(st.era);
    d.setPrimeGalaxyState?.({ lockNumber: st.lucky });
  }
  async function prepareClassroom() {
        if (!classroomPromise) {
          classroomPromise = (async () => {
            if (typeof window.createClassroomPresentation !== 'function') throw new Error(uiText('app.classroomMissing'));
            const initialDeck = findBoardDeck(boardStudyId) || classroomStoryDeck;
            classroomDriver = await window.createClassroomPresentation({
              element: $('sceneStage'),
              agentGuide,
              data,
              hostBridge: host,
              initialBoardDeck: initialDeck,
              background: inWorld(),
              onOpenItem: (id, hitMeta) => {
                userNavigatedAway = true;
                if (hitMeta?.isShelfFrame) {
                  activeStation = 'shelf';
                  openShelfHub();
                  syncSectionChrome();
                  return;
                }
                const it = itemById.get(id);
                if (hitMeta?.groupKind === 'shelf') {
                  activeStation = 'shelf';
                } else if (it?.kind === 'experiment' || it?.kind === 'html-video') {
                  activeStation = it.kind === 'experiment' ? 'labs' : 'overview';
                } else if (it?.kind === 'gallery' || it?.kind === 'proof-reader') {
                  activeStation = 'surface-proof';
                }
                const openMode = (it?.kind === 'html-video') ? 'theater' : 'companion';
                openItem(id, { tab: 'content', mode: openMode, focusScene: false });
                syncSectionChrome();
              },
              onOpenChapter: (studyId, chapterId) => {
                if (studyId === 'classroom-story') {
                  openStoryBoard(chapterId);
                  return;
                }
                const secDeck = sectionDecks.get(studyId);
                if (secDeck) {
                  const ch = secDeck.chapters.find(c => c.id === chapterId);
                  if (ch) openSectionBoardAction(ch);
                  return;
                }
                const nar = catalog.deliverables.find(d => d.kind === 'study-narrative' && d.content?.studyId === studyId);
                if (nar) openItem(nar.id, { tab: 'content', chapterId, mode: 'companion', focusScene: false });
              },
              onZeroPick: (studyId, idx) => pickZero(studyId, idx),
              onExhibitAction: (action) => openExhibitCompanion(action),
              onHover: info => updateCursorTooltip(info),
              onVistaChange: name => {
                if (name) activeVista = name;
                setActiveVistaButton(name || activeVista);
                syncSpatialPinsVisibility();
              },
              onUserNavigate: () => {
                userNavigatedAway = true;
                if (!tourTransitioning) exitTour({ closeDrawer: false, easeHome: false });
                syncSectionChrome();
              },
              onFrame: () => updateSpatialPins(),
              onError: msg => {
                diagnostics.errors.push(String(msg));
                hideRoomLoadingVeil();
                if (inWorld()) return; // the world does not depend on the room
                if (store.get('place') === 'room' && store.get('host') === 'classroom') {
                  // Keep the floor guide and workspaces usable after a renderer failure.
                  building.setFlat(true);
                  researchRoomOpen = !building.upstairs;
                  document.body.classList.remove('mode-story');
                  document.body.classList.add('mode-classroom');
                  if ($('presentation-story')) $('presentation-story').hidden = true;
                  if ($('presentation-classroom')) $('presentation-classroom').hidden = false;
                  syncResearchRoom();
                  return;
                }
                activatePresentation('story', { notice: uiText('app.fallback') });
              }
            });
            diagnostics.scene = classroomDriver.diagnostics;
            initSpatialPins();
            switchBoardDeck(boardStudyId, boardPage);
            const firstIntroId = classroomStoryDeck.chapters[0]?.id;
            if (!introRevealPlayed && !hasExplicitBootFocus && firstIntroId && boardStudyId === 'classroom-story') {
              introRevealPlayed = true;
              setTimeout(() => {
                if (inRoom() && !focusOpen && !catalogOpen && boardStudyId === 'classroom-story') {
                  classroomDriver?.pulseBoardFrame?.(firstIntroId, 1400);
                }
              }, 160);
            }
          })();
        }
        await classroomPromise;
        syncRoomState();
        return classroomDriver;
  }

  registry.set('story', {
    id: 'story',
    get label() { return uiText('app.ipad'); },
    async activate(opts = {}) {
      endWindowPeek();
      if (!opts.keepClassroomUnderlay) $('presentation-classroom').hidden = true;
      $('presentation-editorial').hidden = true;
      const rootEl = $('presentation-story');
      rootEl.hidden = false;
      if (!opts.keepClassroomUnderlay) {
        document.body.classList.remove('mode-classroom', 'has-companion', 'has-sheet', 'has-tour', 'has-theater', 'has-ipad-overlay');
      }
      document.body.classList.add('mode-story');
      diagnostics.readingMode = true;
      hideRoomLoadingVeil();
      if (!storyDriver) {
        if (typeof window.createStoryPresentation !== 'function') throw new Error(uiText('app.ipadMissing'));
        storyDriver = window.createStoryPresentation({
          root: rootEl,
          data,
          services: {
            openItem: (id, o = {}) => openItem(id, { mode: 'theater', focusScene: false, ...o }),
            openStoryBoard: chapterId => openStoryBoard(chapterId, { mode: 'theater' }),
            openShelfHub: () => openShelfHub({ mode: 'theater' }),
            openLibrary: () => openCatalogDrawer(),
            libraryTotal: () => libraryTotal(),
            analyzeUserNumber: raw => analyzeUserNumber(raw),
            setLaunchOrigin: (x, y) => {
              const dr = $('focusDrawer');
              if (!dr) return;
              const dx = Math.round(x - window.innerWidth / 2);
              const dy = Math.round(y - window.innerHeight / 2);
              dr.style.setProperty('--app-ox-dx', `${dx}px`);
              dr.style.setProperty('--app-oy-dy', `${dy}px`);
            },
            enterClassroom: () => {
              if (putDownIntoWorld()) return;
              closeDrawers(false);
              const zone = storyDriver?.getRoomZone?.() || 'board';
              exploreUnlocked = true;
              welcomeDismissed = true;
              activatePresentation('classroom', { transition: 'putdown' }).then(() => {
                classroomDriver?.setPrimeGalaxyState?.({ visible: false });
                goToClassroomZone(zone);
              });
            },
            onPrimeChange: r => {
              if (r && r.nearestPrime) {
                setLucky(r.n);
              }
            },
            enterPlanetarium: () => {
              closeDrawers(false);
              if (worldReady()) { goToPlace('isles', { guardian: true }); return; }
              userNavigatedAway = false;
              activeStation = 'overview';
              activatePresentation('classroom', { transition: 'putdown' }).then(() => goToStation('planetarium'));
            },
            toggleAtmosphere: () => {
              if (primeGalaxyActive) galaxyMoodManualOverride = true;
              setAtmosphere(mood() === 'night' ? 'day' : 'night');
            },
            getAtmosphere: () => mood(),
            readText: id => {
              const sync = host.readTextSync(id);
              if (sync !== null && sync !== undefined) return sync;
              return host.capabilities.readResource ? host.readText(id) : null;
            },
            imageUrl: id => host.getAssetUrlSync(id) || host.getAssetUrl(id),
            renderMarkdown: (text, parent) => renderMarkdown(text, parent),
            isOverlayOpen: () => focusOpen || catalogOpen,
            onActChange: n => { storyAct = n; emitEvent('statechange', getPublicState()); }
          }
        });
        diagnostics.story = storyDriver.diagnostics;
      }
      storyDriver.setAtmosphere?.(mood());
      storyDriver.setPrimeNumber?.(userLuckyResult.n);
      if (opts.zone) storyDriver.setRoomZone?.(opts.zone);
      if (opts.act) storyDriver.goToAct(opts.act, { smooth: false });
      storyDriver.show();
      syncLanguageButton();
      storyDriver.showNotice(opts.notice || '');
      if (opts.act) requestAnimationFrame(() => storyDriver.goToAct(opts.act, { smooth: false }));
    },
    deactivate() {
      storyDriver?.hide();
      $('presentation-story').hidden = true;
      syncLanguageButton();
      document.body.classList.remove('mode-story');
    }
  });

  // ── 《临界线》 the world, and the main body of the site. Registered only where hardware WebGL2 exists; every older path keeps its behaviour without it. ──
  const criticalSupported = Boolean(window.__criticalBoot?.supported && window.CriticalLine?.mount && window.THREE && window.WorldNotes && $('presentation-critical'));
  function classroomZeros() {
    const list = explorable?.extractZeros?.(data) || [];
    return list.length ? list : [];
  }

  // ── 跟着黎曼：序幕加七幕 (world-story.js). One player, on the world where there is one and on eight drawings where there is none. ──
  let storyTeller = null, roomFlightMusic = false;
  function syncRoomAmbient() {
    const want = Boolean(store.get('sound') && !document.hidden && !storyTeller?.active && (roomFlightMusic || inRoom() || (onIpad() && store.get('beneath') === 'classroom')));
    storyScore?.setRoomAmbient?.(want);
  }
  const canTell = () => Boolean(window.RiemannStory?.mount && $('presentation-critical') && classroomZeros().length);
  const lowMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  function teller() {
    return storyTeller ||= window.RiemannStory.player = window.RiemannStory.mount({
      root: $('presentation-critical'), store, gammas: classroomZeros().map(z => z.gamma),
      services: {
        still: lowMotion,
        score: storyScore,
        dissolve: () => { if (criticalStage) { criticalStage.holdFrame(); criticalStage.releaseFrame(); } },
        // Automatic scene changes keep the opening URL. A chosen scene is still shareable.
        onScene: (n, soft) => { if (!soft) recordStory(n); },
        onEnd: how => {
          if (!worldReady()) {
            $('presentation-critical').hidden = true;
            document.body.classList.remove('story-drawn');
            document.documentElement.classList.remove('cl-boot');
            if (how === 'room') { activatePresentation('classroom').then(() => syncRoomAmbient()); return; }
            // The drawing fallback sits over the classroom. Keep the home URL for the next visit.
            recordPlace(true, { force: true, place: 'front' });
            return;
          }
          if (how === 'leave') return;
          if (how === 'room') {
            roomFlightMusic = true;
            store.set({ settled: true, place: 'room' });
            goToPlace('room', { inside: true, keepNote: true }).finally(() => { roomFlightMusic = false; syncRoomAmbient(); });
            return;
          }
          /* Skipping or finishing the story both land on the front panoramic view with all five stations visible. */
          store.set({ settled: true, place: 'front' });
          criticalStage?.toFront();
          recordPlace(true, { force: true });
          store.set({ note: true });
          criticalStage?.showHint?.('front');
        }
      }
    });
  }
  // A replay or station click can arrive during startup or a portrait/landscape rebuild.
  async function waitForStageWorld() {
    try { await criticalStage.ensure(); } catch (err) { diagnostics.errors.push(String(err?.message ?? err)); }
    if (criticalStage.world) return true;
    showToast(uiText('app.worldPending'));
    return false;
  }
  /* Replay, scene links and the in-world controls all use the same player. */
  async function startStory(n = 0, opts = {}) {
    building.exit();
    agentGuide.setView('');
    const i = Math.min(7, Math.max(0, Math.round(Number(n) || 0)));
    if (navigator.userActivation?.isActive && !userMutedSound && !store.get('sound')) store.set({ sound: true });
    if (!canTell()) {
      if (!window.RiemannStory?.mount || !$('presentation-critical')) return false;
      const t = teller();
      $('presentation-critical').hidden = false;
      $('presentation-critical').querySelector('.cl-cover')?.classList.add('is-gone');
      document.body.classList.add('story-drawn');
      t.drawings();
      return t.play(i, opts);
    }
    closeDrawers(false);
    if (!worldReady()) { // no hardware WebGL2: the same words over eight drawings, above whatever this machine shows otherwise
      const t = teller();
      $('presentation-critical').hidden = false;
      $('presentation-critical').querySelector('.cl-cover').classList.add('is-gone');
      document.body.classList.add('story-drawn');
      t.drawings();
      return t.play(i, opts);
    }
    if (onIpad() || onPaper() || !store.get('host')) await activatePresentation('critical', { story: i });
    else {
      if (inRoom()) await goToPlace('room', { inside: false, record: false });
      if (!criticalStage || (!criticalStage.world && !(await waitForStageWorld()))) return false;
      if (!criticalStage.tell(() => teller().play(i, opts))) return false;
    }
    emitEvent('statechange', getPublicState());
    return true;
  }
  /* A zero's own note: its height read as a pitch. Same offline synthesiser as the classroom, silent until asked for. */
  function playZeroTone(n, gain = 0.15) {
    if (!store.get('sound')) return;
    const g = classroomZeros()[n - 1]?.gamma;
    if (!g) return;
    const f = 110 * Math.pow(g / 14.134725, 0.93);
    playExhibitTone({ freqs: [f, f * 2], duration: 0.56, wave: 'sine', gain });
  }
  function primePowerBase(n) {
    if (n < 2) return null;
    const fs = factorizeInt(n);
    const p = fs[0];
    return fs.every(x => x === p) ? { prime: p, power: fs.length } : null;
  }
  /* Throttled offline interactive audio across all five stations; strictly silent when muted. */
  const audioClock = { isle: 0, lucky: 0, waves: 0, zero: 0, toggle: 0, detune: 0, era: 0, room: 0 };
  const audioReady = (key, ms) => { const now = performance.now(); if (now - audioClock[key] < ms) return false; audioClock[key] = now; return true; };
  store.subscribe((st, c) => {
    if (!st.sound) return;
    if ('isle' in c && st.place === 'isles' && audioReady('isle', 75)) {
      const f = 220 * Math.pow(2, (st.isle - 2) / 36);
      if (isPrimeInt(st.isle)) playExhibitTone({ freqs: [f, f * 1.5], duration: 0.36, wave: 'triangle', gain: 0.16 });
      else if (primePowerBase(st.isle)) playExhibitTone({ freqs: [f, f * 2], duration: 0.3, wave: 'sine', gain: 0.13 });
      else playExhibitTone({ freqs: [f * 0.78], duration: 0.18, wave: 'sine', gain: 0.10 });
    }
    if ('lucky' in c && st.place === 'isles' && audioReady('lucky', 120)) {
      playExhibitTone({ freqs: [523.25, 659.25, 783.99], duration: 0.38, wave: 'triangle', gain: 0.15 });
    }
    if ('waves' in c && st.place === 'waves' && audioReady('waves', 80)) {
      if (st.waves > 0) playZeroTone(st.waves, 0.14);
      else playExhibitTone({ freqs: [146.83], duration: 0.24, wave: 'sine', gain: 0.11 });
    }
    if ('zero' in c && st.place === 'lamps' && audioReady('zero', 75)) {
      playZeroTone(st.zero, 0.15);
    }
    if (('digits' in c || 'spread' in c) && st.place === 'lamps' && audioReady('toggle', 90)) {
      playExhibitTone({ freqs: (st.spread || st.digits === 60) ? [440, 659.25] : [392, 329.63], duration: 0.22, wave: 'sine', gain: 0.12 });
    }
    if (('detune' in c || 'detuned' in c) && st.place === 'sea' && audioReady('detune', 105)) {
      if (st.detune === 0) playExhibitTone({ freqs: [293.66, 440], detune: 0, duration: 0.42, wave: 'triangle', gain: 0.16 });
      else playExhibitTone({ freqs: [293.66, 440], detune: Math.round(14 + st.detune * 1.4), duration: 0.34, wave: st.detune > 35 ? 'sawtooth' : 'triangle', gain: 0.11 + 0.045 * (st.detune / 100) });
    }
    if ('era' in c && st.place === 'sea' && audioReady('era', 90)) {
      playExhibitTone({ freqs: st.era === '2026' ? [329.63, 493.88] : [293.66, 392], duration: 0.24, wave: 'sine', gain: 0.12 });
    }
    if ((inRoom() || st.place === 'room') && audioReady('room', 80)) {
      if ('zone' in c) playExhibitTone({ freqs: st.zone === 'bench' ? [392, 523.25] : (st.zone === 'shelf' ? [293.66, 440] : [329.63, 440]), duration: 0.24, wave: 'triangle', gain: 0.13 });
      else if ('board' in c) playExhibitTone({ freqs: [440, 554.37], duration: 0.22, wave: 'sine', gain: 0.12 });
    }
  });
  setInterval(() => {
    if (!store.get('sound') || document.hidden || !inWorld() || store.get('place') !== 'waves' || store.get('travelling')) return;
    const b = criticalStage?.world?.places.nearestBridge();
    if (b && b.near > 0.05) playZeroTone(b.zero, 0.02 + 0.065 * b.near * b.near);
  }, 1500);
  /* The clock of logarithms: equal ratios are equal intervals, so a prime and its powers share one pitch class. */
  function playPrimeBell(b) {
    if (!store.get('sound') || !inWorld() || store.get('place') !== 'isles') return;
    playExhibitTone({ freqs: [1320 / Math.pow(b.prime, 0.42)], duration: 0.9 / Math.sqrt(b.power || 1), wave: 'sine', gain: 0.065 + 0.11 * Math.min(1, b.strength || 0) });
  }
  /* The desk is mounted once and reused by both the world and the classroom (split view). */
  function ensureWorldNotes() {
    if (worldNotes) return worldNotes;
    worldNotes = window.WorldNotes.mount({
      root: $('worldNote'), tab: $('worldNoteTab'), store, explorable, data, zeros: classroomZeros(), waveLab: sharedWaveLab,
      services: {
        analyze: n => analyzeUserNumber(n),
        sci: v => storyApi?.formatSci?.(v)?.text || Number(v).toExponential(1),
        play: fresh => { if (fresh === true || store.get('waves') >= 100) criticalStage?.world?.setWaves(0); criticalStage?.world?.playWaves(); },
        tone: playZeroTone,
        shift: (x, y) => { if (!focusOpen && !catalogOpen) criticalStage?.setShift(x, y); },
        onSplitChange: () => { syncSectionChrome(); requestAnimationFrame(() => criticalStage?.resize?.()); },
        deskBusy: v => { criticalStage?.deskBusy?.(v); if (!v) classroomDriver?.resize?.(); },
        hintDone: () => criticalStage?.hintDone?.(),
        quiet: v => criticalStage?.quiet?.(v),
        boards: () => [],
        setRoomZone: zone => setRoomZone(zone),
        focusBoard: id => classroomDriver?.focusBoard?.(id),
        mountRoom: (hostEl, extra) => window.ResearchRoom ? window.ResearchRoom.mount(hostEl, researchRoomCtx(extra)) : null,
        openRoomView: (view, o = {}) => openResearchView(view, o),
        openRoomTool: id => openResearchView('bench', { tool: id }),
        openRoomCatalog: id => openResearchView('catalog', { catalogId: id }),
        openRoomArchive: id => openResearchView('archive', { archiveId: id }),
        go: (id, o) => goToPlace(id, o),
        guardian: raw => goToGuardian(raw),
        tell: n => startStory(n),
        openItem: id => openItem(id, { focusScene: false }),
        openTruth: () => openResearchView('shelf'),
        openStory: id => openStoryBoard(id, { mode: 'companion' }),
        peekSide: () => {
          const ok = criticalStage?.peekSide?.();
          if (ok && store.get('sound')) setTimeout(() => playExhibitTone({ freqs: [110, 62], duration: 0.26, wave: 'triangle', gain: 0.18 }), lowMotion() ? 0 : 520);
          return ok;
        },

      }
    });
    return worldNotes;
  }
  if (criticalSupported) {
    const spacings = explorable.computeNormalizedSpacings?.(classroomZeros()) || [];
    registry.set('critical', {
      id: 'critical',
      get label() { return uiText('app.line'); },
      async activate(opts = {}) {
        if (!opts.keepStoryOverlay) $('presentation-story').hidden = true;
        $('presentation-editorial').hidden = true;
        if (!opts.resume) $('presentation-classroom').hidden = true;
        document.body.classList.remove('mode-classroom');
        if (!opts.keepStoryOverlay) document.body.classList.remove('mode-story');
        document.body.classList.add('mode-critical');
        diagnostics.readingMode = false;
        if (!criticalStage) {
          criticalStage = window.CriticalLine.mount({
            root: $('presentation-critical'),
            THREE: window.THREE,
            zeros: classroomZeros(),
            computeExactPsi: explorable.computeExactPsi,

            spacings,
            store,
            services: {
              analyze: n => analyzeUserNumber(n),
              go: (id, o) => goToPlace(id, o),
              note: v => store.set({ note: Boolean(v) }),
              tone: playZeroTone,
              bell: playPrimeBell,
              say: text => showToast(text),
              toggleNight: () => setAtmosphere(mood() === 'night' ? 'day' : 'night', { silent: true }),
              blocked: () => !inWorld() || focusOpen || catalogOpen || !$('imageLightbox').hidden || !$('glossaryPopover').hidden,
              what: (kind, o) => worldNotes?.what(kind, o),
              tell: n => startStory(n),
              story: () => storyTeller,
              onWorldFrame: (w, st) => updateWindowPeek(w, st)
            },
            onState: info => { diagnostics.criticalLine = info; },
            onError: err => diagnostics.errors.push(String(err?.message ?? err))
          });
          window.CriticalLine.stage = criticalStage;
        }
        ensureWorldNotes();
        if (opts.resume) return;
        if (Number.isInteger(opts.story) && opts.story >= 0) { store.set({ note: false, detuned: false, spread: false }); teller().play(opts.story); } // the first sentence is already on the poster while the world is built
        await criticalStage.activate({ place: opts.place || store.get('place') });
        document.documentElement.classList.remove('cl-boot');
        if (!windowPeekOn && !placeBusy) $('presentation-classroom').hidden = true;
        syncSurfaceLayout();
        syncSectionChrome();
        scheduleClassroom();
      },
      deactivate() {
        document.documentElement.classList.remove('cl-boot');
        document.body.classList.remove('mode-critical', 'has-companion', 'has-sheet', 'has-theater');
        criticalStage?.sleep();
        criticalStage ? criticalStage.hide() : ($('presentation-critical').hidden = true);
      }
    });
  }

  function releaseClassroom() {
    windowPeekOn = false; windowPeekKey = ''; classroomReadyForPeek = false;
    if (!classroomDriver) return;
    try { classroomDriver.dispose?.(); } catch (err) { diagnostics.errors.push(String(err?.message ?? err)); }
    classroomDriver = null; classroomPromise = null; diagnostics.scene = null; panoramaKey = '';
  }
  // ── Going somewhere. One entrance for the dock, the keyboard, the guide, the iPad, links and clicks in the world. ──
  async function goToPlace(id, opts = {}) {
    if (!PlaceState.byId(id)) return false;
    building.exit();
    if (!worldReady()) {
      if (id === 'room') {
        // A direct address can still open every upper floor in reading mode.
        building.setFlat(!classroomDriver);
        researchRoomOpen = true;
        store.set({ host: 'classroom', place: 'room', settled: true, inside: null });
        document.body.classList.remove('mode-story');
        document.body.classList.add('mode-classroom');
        if ($('presentation-story')) $('presentation-story').hidden = true;
        if ($('presentation-classroom')) $('presentation-classroom').hidden = false;
        syncResearchRoom();
        if (opts.floor > 1) building.go(opts.floor, { record: false });
        if (opts.record !== false) recordPlace();
        return true;
      }
      return goToStation(PlaceState.byId(id).station || 'overview');
    }
    if (placeBusy) { placeNext = [id, opts]; return false; } // while passing through the window only the latest wish is kept
    /* A classroom opened straight from its address (?place=room) has no world yet: build it before travelling, and say so. */
    if (!criticalStage) {
      showToast(uiText('app.loadingWorld'));
      try {
        await activatePresentation('critical', { place: inRoom() ? 'room' : (store.get('place') || 'front') });
      } catch (err) {
        diagnostics.errors.push(String(err?.message ?? err));
        showToast(uiText('app.worldError'));
        return false;
      }
      if (!criticalStage) { showToast(uiText('app.worldError')); return false; }
    }
    if (!criticalStage.world && !(await waitForStageWorld())) return false;
    if (storyTeller?.active) storyTeller.finish('leave');
    if (!(id === 'room' && opts.inside) && PlaceState.splitFor(innerWidth, document.body.classList.contains('is-split')) && store.get('panel') === 'read') {
      worldNotes?.setPanelMode?.('operate');
    }
    if (!opts.keepNote && !(window.PlaceState && document.body.classList.contains('is-split'))) store.set({ note: false });
    if (focusOpen || catalogOpen) closeDrawers(false);
    if (opts.zero) store.set({ zero: opts.zero });
    if (typeof opts.isle === 'number') store.set({ isle: opts.isle });
    if (onIpad()) await activatePresentation(store.get('beneath') || 'critical', store.get('beneath') ? { transition: 'putdown' } : { place: id });
    else if (onPaper()) await activatePresentation('critical', { place: id });
    let ok = true;
    if (id === 'room' && opts.inside) {
      if (!inRoom()) ok = await passWindow('in');
      else if (activeVista !== 'overview') goToStation('overview');
      if (ok && opts.floor > 1) building.go(opts.floor, { record: false });
    } else {
      if (inRoom()) await passWindow('out');
      if (opts.guardian) { const p = userLuckyResult.nearestPrime; opts = { ...opts, isle: p <= 59 ? p : 'far' }; if (p <= 59) store.set({ isle: p }); }
      if (!(id === 'room' && store.get('place') === 'room' && criticalStage.world?.state.place === 'room')) ok = await criticalStage.travel(id, opts);
      else store.set({ note: true });
    }
    if (ok && opts.record !== false) recordPlace();
    emitEvent('statechange', getPublicState());
    return ok;
  }
  /* The number becomes light in the world first; within the city the viewer is flown there. */
  function goToGuardian(raw) {
    const r = setLucky(raw);
    return goToPlace('isles', { isle: r.nearestPrime <= 59 ? r.nearestPrime : 'far', keepNote: true });
  }

  // ── Through the open sash of the tall window. The room is clipped to the opening it is seen through, then the opening fills the view. ──
  const portalEl = () => $('presentation-classroom');
  let windowPeekOn = false, classroomReadyForPeek = false, classroomWarming = false, windowPeekKey = '', windowPeekLastDraw = 0;
  function ensureClassroomWarm() {
    if (classroomReadyForPeek || classroomWarming || !worldReady() || document.hidden) return;
    classroomWarming = true;
    const el = portalEl();
    if (!classroomDriver && !inRoom() && !placeBusy && !windowPeekOn) { el.classList.add('is-preparing'); el.hidden = false; }
    prepareClassroom().then(async d => {
      await d.portal?.warm?.();
      classroomReadyForPeek = true;
      if (!inRoom() && !placeBusy && !windowPeekOn) { d.setVisible(false); d.portal?.end?.(); }
    }).catch(err => {
      diagnostics.errors.push(String(err?.message ?? err));
      classroomPromise = null;
    }).finally(() => {
      classroomWarming = false;
      el.classList.remove('is-preparing');
      if (!inRoom() && !placeBusy && !windowPeekOn) el.hidden = true;
    });
  }
  function endWindowPeek() {
    if (!windowPeekOn) return;
    windowPeekOn = false; windowPeekKey = '';
    const el = portalEl();
    if (!inRoom() && !placeBusy) {
      el.classList.remove('is-portal', 'is-peek');
      el.style.clipPath = '';
      el.style.opacity = '';
      el.hidden = true;
      classroomDriver?.setVisible?.(false);
      classroomDriver?.portal?.end?.();
    }
  }
  function updateWindowPeek(world, st) {
    void st;
    if (!world || !inWorld() || placeBusy || onIpad() || onPaper() || document.hidden || criticalStage?.isDeskBusy?.()) { endWindowPeek(); return; }
    let alpha = 0;
    if (storyTeller?.active) {
      if (storyTeller.scene === 7) ensureClassroomWarm();
      if (storyTeller.scene === 7 && storyTeller.time >= 38.2) alpha = Math.min(1, Math.max(0, (storyTeller.time - 38.2) / 1.4));
      else { endWindowPeek(); return; }
    } else if (store.get('place') === 'room' && !store.get('travelling')) {
      ensureClassroomWarm();
      alpha = 1;
    } else {
      endWindowPeek(); return;
    }
    if (alpha <= 0.005 || !classroomDriver || !classroomReadyForPeek) { if (windowPeekOn) endWindowPeek(); return; }
    const f = world.places?.portalFrame?.();
    if (!f || !f.visible || f.inside || f.dist <= 0.05 || !f.poly || f.poly.length < 3) { if (windowPeekOn) endWindowPeek(); return; }
    const el = portalEl();
    if (!windowPeekOn) {
      windowPeekOn = true; windowPeekKey = '';
      el.classList.remove('is-preparing');
      el.classList.add('is-portal', 'is-peek');
      el.style.opacity = '0';
      el.hidden = false;
      classroomDriver.setVisible(true);
      classroomDriver.portal.begin();
    }
    const pts = f.poly.map(p => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`);
    el.style.clipPath = f.cover ? '' : `polygon(${pts.join(',')})`;
    el.style.opacity = String(Number(alpha.toFixed(3)));
    const now = performance.now();
    const key = `${f.pos.x.toFixed(3)},${f.pos.y.toFixed(3)},${f.pos.z.toFixed(3)}|${f.quat.x.toFixed(4)},${f.quat.y.toFixed(4)},${f.quat.z.toFixed(4)},${f.quat.w.toFixed(4)}|${f.fov.toFixed(2)}|${(f.shiftX || 0).toFixed(4)},${(f.shiftY || 0).toFixed(4)}|${el.clientWidth}x${el.clientHeight}|${mood()}`;
    if (key !== windowPeekKey || now - windowPeekLastDraw > 120) {
      windowPeekKey = key; windowPeekLastDraw = now;
      classroomDriver.portal.frame(f);
    }
  }
  const roomSide = {
    async begin() {
      await prepareClassroom();
      const el = portalEl();
      const wasPeeking = windowPeekOn;
      windowPeekOn = false; windowPeekKey = '';
      el.classList.add('is-portal');
      el.classList.remove('is-peek', 'is-preparing');
      if (!wasPeeking) {
        el.style.clipPath = 'polygon(0 0,0 0,0 0)';
        el.style.opacity = '0'; // the lit panes give way to the room behind them
        requestAnimationFrame(() => requestAnimationFrame(() => { el.style.opacity = ''; }));
      } else {
        el.style.opacity = '';
      }
      el.hidden = false;
      classroomDriver.setVisible(true);
      classroomDriver.portal.begin();
    },
    frame(f, leaving = false) {
      const el = portalEl();
      if (!f) { el.style.clipPath = ''; classroomDriver.portal.frame(null); return; }
      if (!f.visible && !f.inside) { el.style.clipPath = 'polygon(0 0,0 0,0 0)'; return; }
      const pts = f.poly.map(p => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`);
      if (leaving) el.style.clipPath = ''; // the pane shows the same world from the same spot, so the last indoor frame and the first outdoor one agree
      else el.style.clipPath = f.cover ? '' : pts.length < 3 ? 'polygon(0 0,0 0,0 0)' : `polygon(${pts.join(',')})`;
      classroomDriver.portal.frame(f);
    },
    end() { portalEl().hidden = true; portalEl().style.clipPath = ''; },
    pose: () => classroomDriver.portal.pose()
  };
  async function passWindow(way) {
    placeBusy = true;
    const el = portalEl();
    try {
      if (way === 'in') {
        if (!classroomDriver) { if (store.get('place') !== 'room') await criticalStage.travel('room'); await prepareClassroom(); }
        await classroomDriver.portal.warm();
        classroomReadyForPeek = true;
        await worldPanorama();
        store.set({ place: 'room', travelling: true });
        if (store.get('sound') && !storyTeller?.active) { roomFlightMusic = true; syncRoomAmbient(); }
        const ok = await criticalStage.enterRoom(roomSide);
        if (!ok) return false;
        await activatePresentation('classroom');
        classroomDriver.portal.end();
        classroomDriver?.focusVista?.('overview');
        requestAnimationFrame(() => updateSpatialPins());
      } else {
        exitBoardFocus({ resetCamera: false });
        closeResearchRoom({ immediate: true });
        exitTour({ silent: true });
        updateCursorTooltip(null);
        document.body.classList.add('is-leaving-room');
        el.classList.add('is-portal');
        store.set({ travelling: true });
        await classroomDriver.portal.toWindow();
        classroomDriver.portal.begin();
        await criticalStage.leaveRoom(roomSide);
        await activatePresentation('critical', { resume: true });
        store.set({ place: 'room' });
        if (PlaceState.splitFor(innerWidth, document.body.classList.contains('is-split'))) {
          worldNotes?.setPanelMode?.('operate');
        }
        if (classroomDriver) {
          classroomReadyForPeek = true;
          windowPeekOn = true; windowPeekKey = '';
          el.classList.add('is-portal', 'is-peek');
          el.style.opacity = '1';
          el.hidden = false;
          classroomDriver.setVisible(true);
          classroomDriver.portal.begin();
          const f = criticalStage.world?.places?.portalFrame?.();
          if (f && f.visible && !f.inside && f.poly?.length >= 3) {
            el.style.clipPath = f.cover ? '' : `polygon(${f.poly.map(p => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(',')})`;
            classroomDriver.portal.frame(f);
          }
        } else {
          classroomDriver?.portal?.end?.();
        }
      }
      return true;
    } catch (err) {
      diagnostics.errors.push(String(err?.message ?? err));
      el.hidden = !inRoom();
      return false;
    } finally {
      if (!windowPeekOn) {
        el.classList.remove('is-portal', 'is-peek');
        el.style.clipPath = '';
      }
      document.body.classList.remove('is-leaving-room');
      store.set({ travelling: false });
      placeBusy = false;
      roomFlightMusic = false;
      syncSectionChrome();
      syncRoomAmbient();
      if (placeNext) { const [id, o] = placeNext; placeNext = null; setTimeout(() => goToPlace(id, o)); }
    }
  }
  /* What the tall window looks out on: the world itself, photographed from where the glass stands. */
  let panoramaKey = '';
  async function worldPanorama() {
    // A direct floor address builds the classroom before the outdoor
    // stage exists. Its own window already tracks the day/night switch.
    const receiver = classroomDriver;
    if (!receiver?.setWorldView || !worldReady() || !criticalStage) return;
    const key = [mood(), store.get('detuned')].join();
    if (key === panoramaKey) return;
    try {
      const w = await criticalStage.ensure();
      if (receiver !== classroomDriver || key !== [mood(), store.get('detuned')].join()) return;
      const view = w.captureFrom?.();
      if (view) { receiver.setWorldView(view); panoramaKey = key; }
    } catch (err) { diagnostics.errors.push(String(err?.message ?? err)); }
  }
  store.subscribe((st, c) => { if (('night' in c || 'detuned' in c) && inRoom()) worldPanorama(); });

  // The room is furnished while nobody is moving, so walking in later costs nothing.
  let roomTimer = 0;
  function scheduleClassroom() {
    if (classroomPromise || roomTimer) return;
    let last = performance.now();
    const touch = () => { last = performance.now(); };
    for (const t of ['pointerdown', 'pointermove', 'wheel', 'keydown']) window.addEventListener(t, touch, { passive: true });
    roomTimer = setInterval(() => {
      if (classroomPromise) { clearInterval(roomTimer); return; }
      if (document.hidden || !inWorld() || store.get('place') !== 'room' || !store.get('settled') || store.get('travelling') || store.get('story') >= 0 || performance.now() - last < 3500) return;
      clearInterval(roomTimer);
      const el = portalEl();
      el.classList.add('is-preparing');
      el.hidden = false;
      const go = () => prepareClassroom().then(async d => { await d.portal?.warm?.(); classroomReadyForPeek = true; if (!inRoom() && !placeBusy && !windowPeekOn) { d.setVisible(false); d.portal?.end?.(); } }).catch(err => { diagnostics.errors.push(String(err?.message ?? err)); classroomPromise = null; })
        .finally(() => { el.classList.remove('is-preparing'); if (!inRoom() && !placeBusy && !windowPeekOn) el.hidden = true; });
      window.requestIdleCallback ? requestIdleCallback(go, { timeout: 4000 }) : setTimeout(go, 50);
    }, 900);
  }

  // ── the address follows the viewer; back and forward bring them back ──
  let historyReady = false;
  function recordPlace(replace = false, { force = false, place = store.get('place') } = {}) {
    if (!historyReady && !force) return;
    const snap = store.snapshot();
    if (inRoom()) snap.zone = currentRoomZone();
    const params = new URLSearchParams(PlaceState.searchForPlace(place, snap));
    if (inRoom()) building.address(params);
    const next = `${location.pathname}${i18n.withLanguage(params)}`;
    if (next === `${location.pathname}${location.search}`) return;
    try { history[replace ? 'replaceState' : 'pushState']({ place }, '', next + location.hash); } catch { /* some hosts forbid it; the page still works */ }
  }
  /* Keep manual scene selection in a single history entry so Back leaves the story. */
  function recordStory(n) {
    const next = `${location.pathname}${i18n.withLanguage(PlaceState.searchForStory(n))}`, inside = PlaceState.storyFromSearch(location.search) !== null;
    if (!historyReady && n === 0) return; // keep the original address on every opening
    if (next === `${location.pathname}${location.search}`) return;
    try { history[inside ? 'replaceState' : 'pushState']({ story: n }, '', next + location.hash); } catch { /* some hosts forbid it */ }
  }
  function watchHistory() {
    if (!worldReady() && !canTell()) return;
    historyReady = true;
    window.addEventListener('popstate', () => {
      clearTimeout(studyLinkTimer);
      i18n.setLocale(i18n.readLanguage());
      const link = parseDeepLink(location.search);
      if (link.story !== null) { startStory(link.story); return; }
      if (storyTeller?.active) storyTeller.finish('leave');
      if (!worldReady()) {
        if (link.place === 'room' && inRoom()) {
          building.go(link.building || 1, { record: false });
          if (!link.building && link.zone) goToClassroomZone(link.zone);
        }
        return;
      }
      if (link.isle) store.set({ isle: link.isle });
      if (link.zero) store.set({ zero: link.zero });
      if (link.place === 'room' && inRoom() && (building.upstairs || link.building)) {
        building.go(link.building || 1, { record: false });
        if (!link.building && link.zone) goToClassroomZone(link.zone);
        return;
      }
      if (link.place) {
        goToPlace(link.place, { inside: link.place === 'room', record: false }).then(() => {
          if (link.building && inRoom()) building.go(link.building, { record: false });
          else if (link.zone && inRoom()) goToClassroomZone(link.zone);
        });
        return;
      }
      if (link.presentation === 'critical') { goToPlace('front', { record: false }); return; }
      closeDrawers(false);
      openLink(link);
    });
  }

  // ── the one navigation, the same in the world and in the room ──
  function syncLampStates() {
    document.querySelectorAll('#spatialRail [data-place]').forEach(b => {
      const id = b.dataset.place, cur = onSite() && store.get('place') === id;
      b.classList.toggle('is-current', cur);
      b.classList.toggle('is-visited', !cur && visitedPlaces.has(id));
    });
  }
  function syncPlaceChrome() {
    const st = store.snapshot(), world = inWorld();
    document.body.classList.toggle('world-calm', (world && !st.settled) || st.story >= 0);
    if (st.story >= 0) document.documentElement.classList.remove('cl-tale');
    document.body.dataset.place = worldReady() && onSite() ? st.place : '';
    document.querySelectorAll('[data-station]').forEach(b => {
      if (worldReady() && onSite()) { const on = PlaceState.byStation(b.dataset.station)?.id === st.place; b.setAttribute('aria-pressed', String(on)); if (on) b.setAttribute('aria-current', 'location'); else b.removeAttribute('aria-current'); }
    });
    syncLampStates();
    const guide = $('guideToggle');
    if (guide) guide.hidden = !canTell() || !onSite();
    const reading = $('readingToggle');
    if (reading) reading.hidden = inRoom();
    const backWorld = $('backToWorld');
    if (backWorld) backWorld.hidden = !inRoom();
    syncMoreMenu();
    syncResearchRoom();
  }
  $('guideToggle')?.addEventListener('click', () => startStory(0));
  /* A drawer or a field note takes one side of the screen; the picture moves over and keeps its subject in sight. */
  function syncWorldShift() {
    const open = (catalogOpen || focusOpen) && !(focusOpen && theaterMode);
    $('worldNote').classList.toggle('is-covered', catalogOpen || focusOpen);
    if (!open) { worldNotes?.layout(); return; }
    if (document.body.classList.contains('is-split') || (window.PlaceState && PlaceState.isSplit(window.innerWidth))) { criticalStage?.setShift(0, 0); return; }
    const w = (catalogOpen ? $('catalogDrawer') : $('focusDrawer')).getBoundingClientRect().width || 432;
    criticalStage?.setShift(Math.min(0.46, (w + 18) / window.innerWidth), 0);
  }

  registry.set('editorial', {
    id: 'editorial',
    get label() { return uiText('app.reader'); },
    async activate(opts = {}) {
      endWindowPeek();
      $('presentation-classroom').hidden = true;
      $('presentation-editorial').hidden = false;
      document.body.classList.remove('mode-classroom', 'has-companion', 'has-sheet');
      diagnostics.readingMode = true;
      if (opts.notice) {
        $('editorialNotice').hidden = false;
        $('editorialNoticeReason').textContent = opts.notice;
      } else {
        $('editorialNotice').hidden = true;
      }
      renderEditorialPresentation();
    },
    deactivate() {
      $('presentation-editorial').hidden = true;
    }
  });

  function actForClassroomState() {
    if (inWorld() || store.get('inside')) { const i = PlaceState.STATIONS.findIndex(p => p.id === store.get('place')); return i >= 0 ? i + 1 : 1; }
    if (primeGalaxyActive) return 1;
    if (inRoom()) return 5; // the classroom chapter holds the three zones; the zone comes along separately
    if (activeStation === 'planetarium') return 1;
    if (activeStation === 'overview') return 2;
    if (activeStation === 'labs') return 3;
    if (activeStation === 'surface-proof') return 4;
    if (activeStation === 'shelf') return 5;
    return 1;
  }
  function stationForIpadAct(act) {
    const n = Number(act) || 1;
    if (n === 2) return 'overview';
    if (n === 3) return 'labs';
    if (n === 4) return 'surface-proof';
    if (n === 5) return 'shelf';
    return 'planetarium';
  }
  async function pickupIpad({ handoffCurrentSheet = false } = {}) {
    const snap = handoffCurrentSheet && (focusOpen || catalogOpen)
      ? (catalogOpen ? { kind: 'catalog' } : captureCurrentSnapshot())
      : null;
    const targetAct = actForClassroomState();
    beneathZone = inRoom() ? currentRoomZone() : null;
    if (snap) closeDrawers(false, { keepPrimeGalaxy: true });
    const ok = await activatePresentation('story', { transition: 'pickup', act: targetAct, zone: beneathZone });
    if (!ok || !snap || !onIpad()) return ok;
    if (snap.kind === 'catalog') openCatalogDrawer({ fromBack: true });
    else if (snap.kind === 'truth-hub') openTruthHub({ subTab: snap.subTab, mode: 'theater', fromBack: true });
    else if (snap.kind === 'shelf-hub') openShelfHub({ mode: 'theater', fromBack: true });
    else if (snap.kind === 'story-board') openStoryBoard(snap.chapterId, { mode: 'theater', fromBack: true });
    else if (snap.kind === 'item') openItem(snap.itemId, { tab: snap.tab, mode: 'theater', chapterId: snap.chapterId, focusScene: false, fromBack: true });
    return ok;
  }
  /* Lowering the iPad returns to where it was picked up. Opened straight from an address, it lowers onto the world. */
  function putDownIntoWorld() {
    if (store.get('beneath') === 'classroom' || !registry.has('critical')) return false;
    closeDrawers(false);
    const place = store.get('beneath') ? store.get('place') : PlaceState.byStation(stationForIpadAct(storyDriver?.getAct?.() || storyAct))?.id || 'front';
    if (store.get('beneath') !== 'classroom') beneathZone = null;
    activatePresentation('critical', { transition: 'putdown', place });
    return true;
  }
  $('openInIpadBtn')?.addEventListener('click', () => pickupIpad({ handoffCurrentSheet: true }));

  let ipadTransitionToken = 0;
  let ipadTransitionCleanup = null;
  function clearIpadTransitionClasses() {
    if (ipadTransitionCleanup) { ipadTransitionCleanup(); ipadTransitionCleanup = null; }
    const storyEl = $('presentation-story');
    if (storyEl) {
      storyEl.classList.remove('is-ipad-prep-pickup', 'is-ipad-picking-up', 'is-ipad-putting-down', 'is-ipad-transition');
    }
    document.body.classList.remove('ipad-transitioning', 'ipad-stage-dim');
  }
  function nextTwoFrames() {
    return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }
  function waitAnimDone(el, animName, fallbackMs) {
    return new Promise(resolve => {
      let done = false;
      let timer = null;
      const finish = () => {
        if (done) return;
        done = true;
        if (timer) { clearTimeout(timer); timer = null; }
        el?.removeEventListener?.('animationend', onEnd);
        if (ipadTransitionCleanup === finish) ipadTransitionCleanup = null;
        resolve();
      };
      const onEnd = e => {
        if (e.target === el && (!animName || e.animationName === animName)) finish();
      };
      if (ipadTransitionCleanup) ipadTransitionCleanup();
      ipadTransitionCleanup = finish;
      el?.addEventListener?.('animationend', onEnd);
      timer = setTimeout(finish, fallbackMs);
    });
  }

  async function activatePresentation(id, opts = {}) {
    if (id === 'editorial' || id === '2d' || id === 'ipad') id = 'story';
    const next = registry.get(id);
    if (!next) return false;
    if (id !== 'classroom') building.exit();
    const prevId = store.get('host');
    const reduce = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

    // Live-backdrop dual-layer transition: wherever the viewer stands → Handheld iPad ("Pick up iPad")
    if (opts.transition === 'pickup' && (prevId === 'classroom' || prevId === 'critical') && id === 'story' && !opts.notice) {
      const fromWorld = prevId === 'critical';
      if (!opts.act) opts = { ...opts, act: actForClassroomState() };
      clearIpadTransitionClasses();
      const token = ++ipadTransitionToken;
      const storyEl = $('presentation-story');
      exitTour({ silent: true });
      updateCursorTooltip(null);
      // Set invisible offscreen start pose BEFORE unhiding #presentation-story (zero start flash)
      storyEl.classList.add('is-ipad-prep-pickup');
      store.set({ host: 'story', beneath: prevId });
      diagnostics.activePresentation = 'story';
      if (fromWorld) criticalStage?.dim(true);
      try {
        await next.activate({ ...opts, keepClassroomUnderlay: true });
      } catch (err) {
        clearIpadTransitionClasses();
        document.body.classList.remove('has-ipad-overlay');
        diagnostics.errors.push(String(err?.message ?? err));
        hideRoomLoadingVeil();
        store.set({ host: prevId, beneath: null });
        if (fromWorld) criticalStage?.dim(false);
        return false;
      }
      if (token !== ipadTransitionToken) return false;
      // Commit initial offscreen frame before launching keyframe
      await new Promise(resolve => requestAnimationFrame(resolve));
      if (token !== ipadTransitionToken) return false;
      const deviceEl = storyEl.querySelector('.ipad-device') || storyEl;
      document.body.classList.add('ipad-transitioning', 'ipad-stage-dim', 'has-ipad-overlay');
      storyEl.classList.remove('is-ipad-prep-pickup');
      void deviceEl.offsetWidth;
      storyEl.classList.add('is-ipad-picking-up');
      if (!fromWorld) classroomDriver?.setIpadPropState?.('pickup');
      playIpadFoley('pickup');
      await waitAnimDone(deviceEl, reduce ? 'ipadSimpleIn' : 'ipadDevicePickUp', reduce ? 260 : 760);
      if (token !== ipadTransitionToken) return false;
      // Keep the live 3D classroom visible & gently blurred behind the iPad, throttled for smooth iPad 3D FPS
      if (!fromWorld) {
        classroomDriver?.setIpadPropState?.('held');
        classroomDriver?.setBackgroundIdle?.(true);
      }
      clearIpadTransitionClasses();
      document.body.classList.add('mode-story', 'has-ipad-overlay');
      emitEvent('presentationchange', { presentation: store.get('host') });
      emitEvent('statechange', getPublicState());
      return true;
    }

    // Live-backdrop dual-layer transition: Handheld iPad → the place it was picked up in ("Put down iPad")
    if (opts.transition === 'putdown' && prevId === 'story' && (id === 'classroom' || id === 'critical')) {
      const toWorld = id === 'critical';
      clearIpadTransitionClasses();
      const token = ++ipadTransitionToken;
      const storyEl = $('presentation-story');
      const wasLiveUnderlay = document.body.classList.contains('has-ipad-overlay') && store.get('beneath') === id && !$(toWorld ? 'presentation-critical' : 'presentation-classroom').hidden;
      if (!wasLiveUnderlay && store.get('beneath')) registry.get(store.get('beneath'))?.deactivate?.();
      document.body.classList.add('ipad-transitioning', 'ipad-stage-dim');
      store.set({ host: id, beneath: null, ...(toWorld ? {} : { place: 'room' }) });
      diagnostics.activePresentation = id;
      classroomDriver?.setBackgroundIdle?.(false);
      if (!wasLiveUnderlay) {
        try {
          await next.activate({ ...opts, keepStoryOverlay: true });
        } catch (err) {
          clearIpadTransitionClasses();
          document.body.classList.remove('has-ipad-overlay');
          diagnostics.errors.push(String(err?.message ?? err));
          hideRoomLoadingVeil();
          await activatePresentation('story', { notice: uiText('app.fallback') });
          return false;
        }
        await nextTwoFrames();
      } else {
        document.body.classList.add(toWorld ? 'mode-critical' : 'mode-classroom');
        if (toWorld) criticalStage?.dim(false);
        else {
          classroomDriver?.setVisible?.(true);
          classroomDriver?.resize?.();
        }
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
      if (token !== ipadTransitionToken) return false;
      const deviceEl = storyEl.querySelector('.ipad-device') || storyEl;
      void deviceEl.offsetWidth;
      storyEl.classList.add('is-ipad-putting-down');
      if (!toWorld) classroomDriver?.setIpadPropState?.('putdown');
      playIpadFoley('putdown');
      requestAnimationFrame(() => {
        if (token === ipadTransitionToken) {
          document.body.classList.remove('ipad-stage-dim', 'has-ipad-overlay');
        }
      });
      await waitAnimDone(deviceEl, reduce ? 'ipadSimpleOut' : 'ipadDevicePutDown', reduce ? 260 : 680);
      if (token !== ipadTransitionToken) return false;
      // Hide #presentation-story FIRST while keyframes still hold opacity: 0 (zero snap-back flash)
      registry.get('story')?.deactivate?.();
      if (!toWorld) classroomDriver?.setIpadPropState?.('desk');
      clearIpadTransitionClasses();
      document.body.classList.remove('has-ipad-overlay');
      if (toWorld) syncSurfaceLayout();
      syncSectionChrome();
      updateSpatialPins();
      if (!toWorld && beneathZone) { const z = beneathZone; beneathZone = null; goToClassroomZone(z); }
      emitEvent('presentationchange', { presentation: store.get('host') });
      emitEvent('statechange', getPublicState());
      return true;
    }

    // Default immediate switch (boot, ?view=2d, No-WebGL fallback, etc.)
    ++ipadTransitionToken;
    clearIpadTransitionClasses();
    document.body.classList.remove('has-ipad-overlay');
    classroomDriver?.setBackgroundIdle?.(false);
    if (prevId && prevId !== id) registry.get(prevId)?.deactivate?.(opts);
    if (store.get('beneath') && store.get('beneath') !== id) registry.get(store.get('beneath'))?.deactivate?.();
    store.set({ host: id, beneath: null, ...(id === 'classroom' ? { place: 'room', settled: true } : {}) });
    diagnostics.activePresentation = id;
    try {
      await next.activate(opts);
      if (id === 'classroom') classroomDriver?.setIpadPropState?.('desk');
    } catch (err) {
      diagnostics.errors.push(String(err?.message ?? err));
      if (id === 'critical') {
        console.warn('The world could not open:', err?.stack ?? err);
        registry.delete('critical'); // this machine cannot keep the world open: every older path takes over
        await activatePresentation('classroom');
        return false;
      }
      hideRoomLoadingVeil();
      if (id === 'classroom' && store.get('place') === 'room') {
        building.setFlat(true);
        researchRoomOpen = !building.upstairs;
        document.body.classList.remove('mode-story');
        document.body.classList.add('mode-classroom');
        if ($('presentation-story')) $('presentation-story').hidden = true;
        if ($('presentation-editorial')) $('presentation-editorial').hidden = true;
        if ($('presentation-classroom')) $('presentation-classroom').hidden = false;
        syncResearchRoom();
        emitEvent('presentationchange', { presentation: store.get('host') });
        emitEvent('statechange', getPublicState());
        return true;
      }
      if (id !== 'story') {
        await activatePresentation('story', { notice: uiText('app.fallback') });
      }
    }
    emitEvent('presentationchange', { presentation: store.get('host') });
    emitEvent('statechange', getPublicState());
    return true;
  }

  $('switchToEditorial').addEventListener('click', () => {
    if (inRoom()) { openResearchView(window.ResearchRoom?.state?.view || 'home'); return; }
    pickupIpad();
  });
  $('welcomeStartBtn')?.addEventListener('click', () => startStory(0));
  $('welcomeDismissBtn')?.addEventListener('click', () => unlockExploreMode());
  $('switchToClassroom').addEventListener('click', () => { closeDrawers(false); activatePresentation('classroom'); });
  $('retryClassroom').addEventListener('click', () => { closeDrawers(false); classroomPromise = null; activatePresentation('classroom'); });

  window.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return;
    if (building.upstairs && e.key === 'Escape' && e.target.closest?.('#buildingContent input, #buildingContent textarea')) {
      e.target.blur();
      e.preventDefault();
      return;
    }
    const gl = $('glossaryPopover');
    if (gl && !gl.hidden && e.key === 'Escape') { e.preventDefault(); closeGlossary(); return; }
    const lb = $('imageLightbox');
    if (lb && !lb.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); closeLightbox(); return; }
      if (e.key === 'ArrowLeft' && lightboxIndex > 0) { lightboxIndex--; renderLightbox(); return; }
      if (e.key === 'ArrowRight' && lightboxIndex < lightboxEntries.length - 1) { lightboxIndex++; renderLightbox(); return; }
      return;
    }
    if (e.key === 'Escape') {
      if (!$('vistaPopover')?.hidden) { setVistaPopoverOpen(false); return; }
      if (focusOpen || catalogOpen) { e.preventDefault(); closeDrawers(false); return; }
      if (onIpad()) { e.preventDefault(); if (!putDownIntoWorld()) activatePresentation('classroom', { transition: 'putdown' }); return; }
      if (building.back()) { e.preventDefault(); return; }
      if (inRoom() && bookReaderOpen) {
        e.preventDefault(); closeClassroomBook({ keepShelf: true }); return;
      }
      if (inRoom() && shelfFocused) {
        e.preventDefault(); exitClassroomShelf({ resetCamera: true }); return;
      }
      if (inRoom() && researchRoomOpen) {
        e.preventDefault(); closeResearchRoom(); return;
      }
      if (inRoom() && cinema.active) {
        e.preventDefault(); exitClassroomCinema({ resetCamera: true }); return;
      }
      if (inRoom() && focusedBoardSlot !== null) {
        e.preventDefault(); exitBoardFocus({ resetCamera: true }); return;
      }
      if (inRoom() && (userNavigatedAway || activeVista !== 'overview' || activeStation !== 'overview')) {
        goToStation('overview');
      } else if (inRoom() && worldReady()) { e.preventDefault(); goToPlace('room', { inside: false }); }
      return;
    }
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) return;

    if (focusOpen && theaterMode) return;
    if (inRoom() && e.key.toLowerCase() === 'm' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat && !$('building').hidden) {
      e.preventDefault();
      building.showMap();
      return;
    }
    if (inRoom() && e.key.toLowerCase() === 'b' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat && !$('building').hidden) {
      e.preventDefault();
      building.go(building.upstairs ? 1 : 2);
      return;
    }
    if (inRoom() && building.upstairs && !$('building').hidden && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (e.repeat) return;
      if (e.key.toLowerCase() === 'v' && building.switchWalk()) e.preventDefault();
      else if (/^[1-4]$/.test(e.key)) { e.preventDefault(); building.go(Number(e.key)); }
      // Upper floors and the six ground-floor boards have separate shortcuts.
      return;
    }
    if (inRoom() && bookReaderOpen && bookReaderCtrl) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); bookReaderCtrl.prevPage(); return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); bookReaderCtrl.nextPage(); return; }
    }
    if (inRoom() && !researchRoomOpen && cinema.active) {
      if ((e.key === ' ' || e.code === 'Space') && !e.target.closest?.('.ag-launch')) {
        e.preventDefault(); toggleCinemaPlay(); return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); stepCinemaShot(e.key === 'ArrowRight' ? 1 : -1); return; }
    }
    if (inRoom() && !researchRoomOpen && focusedBoardSlot !== null && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      focusClassroomBoard(focusedBoardSlot + (e.key === 'ArrowRight' ? 1 : -1));
      return;
    }
    if (inRoom() && worldReady() && (e.key === '0' || e.key === 'Home')) { goToPlace('front'); return; }
    if (inRoom() && !researchRoomOpen && e.key >= '1' && e.key <= '6') {
      const s = findBoardDeck(boardStudyId);
      const visibleSlice = s?.chapters?.slice(boardPage * 6, boardPage * 6 + 6) || [];
      const pickPool = s?.kind === 'section-deck' ? visibleSlice.filter(c => c.clickable !== false) : visibleSlice;
      const ch = pickPool[Number(e.key) - 1];
      if (!ch) { focusClassroomBoard(Number(e.key) - 1); return; }
      if (ch) {
        if (s.id === 'classroom-story') { openStoryBoard(ch.id); return; }
        if (s.kind === 'section-deck') {
          openSectionBoardAction(ch);
          return;
        }
        classroomDriver?.focusBoard(ch.id);
        const nar = catalog.deliverables.find(d => d.kind === 'study-narrative' && d.content?.studyId === s.id);
        if (nar) openItem(nar.id, { tab: 'content', chapterId: ch.id, mode: 'companion' });
      }
    }
  });

  // ── Public Runtime Control API (window.PresentationApp) & Allowlisted Host postMessage Bridge ──
  const VALID_VISTAS = new Set(['overview', 'labs', 'surface-proof', 'media', 'shelf']);

  function languageState() {
    return {
      language: i18n.locale,
      supportedLanguages: i18n.locales,
      story: storyTeller?.active ? {
        active: true, scene: storyTeller.scene, time: storyTeller.time,
        paused: storyTeller.paused, ended: storyTeller.ended, subtitle: storyTeller.said
      } : { active: false }
    };
  }
  function getPublicState() {
    return {
      version: 1,
      ...languageState(),
      hostId: host.id,
      capabilities: { ...host.capabilities },
      activePresentation: store.get('host'),
      place: store.get('place'),
      inside: store.get('inside'),
      shared: (({ zero, waves, detuned, night, lucky, isle, era, digits, spread, sound, note, story, travelling, settled, beneath, inside }) => ({ zero, waves, detuned, night, lucky, isle, era, digits, spread, sound, note, story, travelling, settled, beneath, inside }))(store.snapshot()),
      storyAct,
      activeStation,
      activeSection,
      workspaceDeckId,
      availablePresentations: [...registry.keys()],
      catalogOpen,
      focusOpen,
      activeItemId,
      activeStoryChapterId,
      drawerTab,
      drawerMode: focusOpen ? (theaterMode ? 'theater' : 'companion') : (catalogOpen ? 'directory' : null),
      boardStudyId,
      boardPage,
      activeChapterId,
      activeVista,
      atmosphere: mood(),
      guidedActive,
      guidedStop,
      primeGalaxyActive,
      activeCompanionMode,
      truthSubTab,
      exploreUnlocked,

      deliverableCount: catalog.deliverables.length,
      referenceCount: catalog.references.length
    };
  }

  function listItems(filter = {}) {
    const q = String(filter.query || '').trim().toLowerCase();
    return allItems
      .filter(item => {
        if (filter.category && item.category !== filter.category) return false;
        if (filter.section && itemSection(item) !== filter.section) return false;
        if (filter.kind && item.kind !== filter.kind) return false;
        if (filter.scope && item.scope !== filter.scope) return false;
        if (q && !libraryMatches(q, item)) return false;
        return true;
      })
      .map(item => ({
        id: item.id,
        category: item.category,
        section: itemSection(item),
        kind: item.kind,
        scope: item.scope,
        title: item.title,
        subtitle: item.subtitle || '',
        summary: item.summary || '',
        access: item.content?.access || null,
        inlinePlayable: host.hasInlineMedia(item),
        hasProcess: item.category === 'deliverable'
      }));
  }

  function focusVista(name) {
    if (!VALID_VISTAS.has(name)) return false;
    activeVista = name;
    setActiveVistaButton(name);
    if (inRoom()) {
      classroomDriver?.focusVista(name);
    }
    emitEvent('statechange', getPublicState());
    return true;
  }

  function getDeepLink(overrides = {}) {
    const params = new URLSearchParams();
    const pres = overrides.presentation ?? store.get('host');
    if (pres && pres !== 'classroom' && pres !== 'critical') params.set('presentation', pres);
    if (pres === 'critical' && !overrides.item && !activeItemId && !catalogOpen) new URLSearchParams(PlaceState.searchForPlace(store.get('place'), store.snapshot())).forEach((v, k) => params.set(k, v));
    if (pres === 'classroom' && inRoom() && !overrides.item && !catalogOpen) { params.set('place', 'room'); const z = overrides.zone ?? currentRoomZone(); if (z) params.set('zone', z); }
    if (params.get('place') === 'room') building.address(params);
    if (pres === 'story') {
      const act = overrides.act ?? storyAct;
      if (act && act > 1) params.set('act', String(act));
    }
    if (params.has('floor') && !overrides.item && !overrides.board && !overrides.vista && !overrides.directory) {
      params.set('lang', i18n.locale);
      const host = location.origin && location.origin !== 'null' ? location.origin + location.pathname : '';
      return host + '?' + params.toString();
    }
    const sec = overrides.section ?? (activeSection !== 'workspace' ? activeSection : null);
    if (sec && VALID_SECTIONS.has(sec)) params.set('section', sec);
    const vista = overrides.vista ?? (pres === 'classroom' && activeVista !== 'overview' ? activeVista : null);
    if (vista && VALID_VISTAS.has(vista)) params.set('vista', vista);
    const defaultDeckId = getDefaultBoardDeckId();
    const bStudy = overrides.board ?? (boardStudyId !== defaultDeckId ? boardStudyId : null);
    if (bStudy) params.set('board', bStudy);
    const bPage = overrides.boardPage ?? (boardPage > 0 ? boardPage : null);
    if (bPage) params.set('boardPage', String(bPage));
    const itemId = overrides.item !== undefined ? overrides.item : activeItemId;
    if (itemId) {
      params.set('item', itemId);
      const tab = overrides.tab ?? drawerTab;
      if (tab && tab !== 'content') params.set('tab', tab);
      const mode = overrides.mode ?? (focusOpen ? (theaterMode ? 'theater' : 'companion') : null);
      if (mode) params.set('mode', mode);
      const item = itemById.get(itemId);
      const ch = overrides.chapter ?? (item?.kind === 'study-narrative' ? activeChapterId : null);
      if (ch) params.set('chapter', ch);
    } else if (overrides.directory || catalogOpen) {
      params.set('directory', '1');
    }
    // A bare address opens 《临界线》, so a link to the plain classroom has to say where.
    if (pres === 'classroom' && criticalSupported && ![...params.keys()].length) params.set('place', 'room');
    if (storyTeller?.active && pres === store.get('host') && !overrides.item) {
      params.delete('place');
      params.set('story', String(storyTeller.scene));
    }
    params.set('lang', i18n.locale);
    const qs = params.toString();
    const base = `${location.origin && location.origin !== 'null' ? location.origin : ''}${location.pathname || ''}`;
    return qs ? `${base}?${qs}` : (base || '?');
  }

  function getClassroomState() {
    const boards = classroomDriver?.getResearchBoards?.() || [];
    const board = focusedBoardSlot !== null ? boards[focusedBoardSlot] : null;
    const sb = cinema.active ? cinemaStoryboard() : null;
    const shotObj = sb?.shots?.[cinema.index] || null;
    const fMeta = cinemaFilmMeta();
    const snap = store.snapshot();
    return {
      ...languageState(),
      place: snap.place,
      inside: snap.inside,
      inRoom: inRoom(),
      building: inRoom() ? building.state() : null,
      activeVista,
      atmosphere: mood(),
      shared: (({ zero, waves, detuned, night, isle, era, spread }) => ({ zero, waves, detuned, night, isle, era, spread }))(snap),
      focusedBoard: board ? { slot: focusedBoardSlot + 1, no: board.no, title: board.title } : null,
      shelfFocused,
      book: bookReaderCtrl?.getState?.() || { open: false, bookId: null, title: null, page: 0, totalPages: 0, chapters: [] },
      cinema: {
        active: cinema.active,
        filmId: cinema.active ? fMeta.id : null,
        filmLabel: cinema.active ? fMeta.shortLabel : null,
        filmTitle: cinema.active ? (fMeta.title || fMeta.shortLabel) : null,
        shot: cinema.active ? cinema.index + 1 : 0,
        totalShots: sb?.shots?.length || 0,
        ended: cinema.active && cinema.ended,
        narration: cinema.active && shotObj ? cinemaNarration(shotObj).text : null,
        playing: cinema.playing,
        lang: cinema.lang,
        narrationLanguage: shotObj ? cinemaNarration(shotObj).lang : null,
        elapsed: cinema.elapsed,
        voice: cinema.voice,
        speaking: cinema.speaking,
        voiceBlocked: cinema.voiceBlocked,
        ttsAvailable: cinema.ttsAvailable,
        voiceBackend: cinema.voiceBackend,
        audioState: sharedAudioCtx?.state || 'none',
        sound: Boolean(store.get('sound')),
        lastDecodedDuration: cinema.lastDecodedDuration,
        lastVoicePeak: cinema.lastVoicePeak,
        lastVoiceError: cinema.lastVoiceError
      },
      ipad: {
        open: researchRoomOpen,
        view: window.ResearchRoom?.state?.view || 'home',
        overviewMode: window.ResearchRoom?.state?.overview?.mapMode || 'compare',
        boardCardCount: agentBoardCards.length
      },
      bridgeConnected: agentBridgeConnected
    };
  }
  async function ensureInRoomForCommand() {
    if (!inRoom()) await goToPlace('room', { inside: true, record: false });
  }

  const PresentationApp = Object.freeze({
    version: 1,
    hostId: host.id,
    capabilities: Object.freeze({ ...host.capabilities }),
    getState: getPublicState,
    getClassroomState,
    setLanguage(lang) {
      i18n.changeLanguage(lang);
      // A language-only film override may differ even when the page is already in this language.
      if (cinema.lang !== i18n.audioLanguage) setCinemaLanguage(i18n.audioLanguage);
      return getClassroomState();
    },
    listItems,
    openItem: (id, opts = {}) => openItem(id, { focusScene: true, ...opts }),
    closePanel: (opts = {}) => { closeDrawers(Boolean(opts.easeCameraHome)); return true; },
    openDirectory: (opts = {}) => { openCatalogDrawer(opts); return true; },
    setPresentation: async (id, opts = {}) => {
      if (!registry.has(id)) return null;
      await activatePresentation(id, opts);
      return getPublicState();
    },
    focusVista,
    openGuide: async (id, step = 1) => {
      const destination = window.ClassroomTrails.select(window.ClassroomRoutes.catalog(), id, step);
      if (!destination) throw new Error('unknown-reading-guide');
      await ensureInRoomForCommand();
      if (!building.go(destination)) throw new Error('building-unavailable');
      return getClassroomState();
    },
    visitBuilding: async (target, focus) => {
      const destination = focus === undefined ? target : { target, focus };
      if (!window.ResearchBuilding.route(destination)) throw new Error('unknown-building-destination');
      await ensureInRoomForCommand();
      if (!building.go(destination)) throw new Error('building-unavailable');
      return getClassroomState();
    },
    focusBoard: async slot => {
      building.exit(true);
      await ensureInRoomForCommand();
      if (researchRoomOpen) await closeResearchRoom({ immediate: true });
      const s = Number(slot);
      if (!s || s <= 0) {
        closeClassroomBook({ keepShelf: false });
        exitClassroomShelf({ resetCamera: false });
        exitClassroomCinema({ resetCamera: false });
        exitBoardFocus({ resetCamera: true });
      }
      else focusClassroomBoard(s - 1);
      return getClassroomState();
    },
    focusShelf: async () => {
      await ensureInRoomForCommand();
      focusClassroomShelf();
      return getClassroomState();
    },
    openBook: async (bookId, opts = {}) => {
      await ensureInRoomForCommand();
      openClassroomBook(bookId, opts);
      return getClassroomState();
    },
    closeBook: (opts = {}) => {
      closeClassroomBook(opts);
      return getClassroomState();
    },
    openCinema: async (opts = {}) => {
      await ensureInRoomForCommand();
      // Play/pause and language-only commands refer to the current frame.
      if (cinema.active && (opts.lang || typeof opts.autoplay === 'boolean') &&
          !opts.filmId && opts.filmIdx == null && opts.shot == null) {
        if (opts.lang) setCinemaLanguage(opts.lang === 'en' ? 'en' : 'zh');
        if (typeof opts.autoplay === 'boolean' && opts.autoplay !== cinema.playing) toggleCinemaPlay();
      } else openClassroomCinema(opts || {});
      return getClassroomState();
    },
    exitCinema: (opts = {}) => {
      exitClassroomCinema(opts);
      return getClassroomState();
    },
    openIpad: async (view = 'home', opts = {}) => {
      await ensureInRoomForCommand();
      if (opts.mapMode && window.ResearchRoom?.state?.overview) {
        window.ResearchRoom.state.overview.mapMode = opts.mapMode;
      }
      if (window.ResearchRoom) {
        window.ResearchRoom.navigate(view === 'feed' ? 'feed' : 'home', {
          section: opts.mapMode || opts.section,
          push: false
        });
      }
      await animateResearchRoom(true);
      scheduleBridgeStatePush();
      return getClassroomState();
    },
    closeIpad: async (opts = {}) => {
      await closeResearchRoom(opts);
      return getClassroomState();
    },
    setBoardCards: cards => {
      agentBoardCards = Array.isArray(cards) ? cards : [];
      building.boardChanged();
      researchRoomController?.render?.();
      renderDeskIpadPreview();
      scheduleBridgeStatePush();
      return agentBoardCards.length;
    },
    getBoardCards: () => agentBoardCards.slice(),
    setCustomFilms: films => {
      customCinemaFilms = Array.isArray(films) ? films : [];
      renderCinemaFilmTabs();
      scheduleBridgeStatePush();
      return allCinemaFilms().length;
    },
    getCinemaFilms: () => allCinemaFilms().map(f => ({ id: f.id, shortLabel: f.shortLabel || f.title, title: f.title || f.shortLabel, custom: !BUILTIN_CINEMA_FILMS.some(b => b.id === f.id) })),
    setShared: patch => {
      store.set(patch || {});
      scheduleBridgeStatePush();
      return getClassroomState();
    },
    goToStation: name => goToStation(name),
    goToPlace: (id, opts = {}) => goToPlace(id, opts),
    startWorldGuide: (i = 0) => startStory(i),
    startStory: (i = 0) => startStory(i),
    openStoryBoard: chapterId => openStoryBoard(chapterId),
    openTruthHub: (opts = {}) => openTruthHub(opts),
    openPrimeGalaxyStation: () => openPrimeGalaxyStation(),
    openShelfHub: () => openShelfHub(),
    openResearchView: (view, opts = {}) => openResearchView(view, opts),
    getResearchRoom: () => window.ResearchRoom ? window.ResearchRoom.state : null,
    setSurfaceView: mode => classroomDriver?.setSurfaceView?.(mode),
    setSurface78Zone: visible => { surface78Visible = Boolean(visible); classroomDriver?.setSurface78Zone?.(surface78Visible); },
    highlightSurfaceZero: idx => { surfaceHighlightZero = Number(idx) || null; classroomDriver?.highlightSurfaceZero?.(idx); },
    setAtmosphere: mode => setAtmosphere(mode),
    startGuidedWalkthrough: (idx = 0) => startStory(idx),
    analyzeUserNumber,
    unlockExploreMode: () => unlockExploreMode(),
    setSection: (sec, opts = {}) => setSection(sec, opts),
    setBoardDeck: (studyId, page = 0) => switchBoardDeck(studyId, page),

    startTour,
    exitTour,
    getDeepLink,
    debugInterior: () => null,

    on: onEvent,
    off: offEvent
  });
  window.PresentationApp = PresentationApp;

  // Change prose and graphics in place. No route changes, scene resets or film seeks.
  i18n.subscribe(() => {
    // A transient notice belongs to the action in the previous language.
    const toast = $('uiToast');
    if (toast && !toast.hidden) {
      clearTimeout(toastTimer);
      toast.hidden = true;
      toast.classList.remove('is-visible');
      toast.textContent = '';
    }
    sectionDecks = buildSectionDecks();
    sectionDecks.set('classroom-story', classroomStoryDeck);
    renderProjectIdentity();
    renderLibraryCounts();
    renderStationNav();
    for (const pin of SPATIAL_PINS) {
      const node = spatialPinNodes.get(pin.id);
      if (!node) continue;
      node.setAttribute('aria-label', pin.label);
      node.querySelector('.pin-lbl').textContent = pin.label;
    }
    if ($('moodToggle')) $('moodToggle').textContent = store.get('night') ? uiText('app.night') : uiText('app.day');
    storyTeller?.refreshLanguage();
    storyDriver?.refreshLanguage?.();
    classroomDriver?.refreshLanguage?.(findBoardDeck);
    building.refreshLanguage();
    criticalStage?.refreshLanguage?.();
    worldNotes?.render(true);
    if (bookReaderOpen) bookReaderCtrl?.refreshLanguage();
    refreshMathTool();
    researchRoomController?.render?.();
    if (catalogOpen) renderCatalogDirectory(true);
    if (focusOpen) refreshFocusDrawer();
    if (store.get('host') === 'editorial') renderEditorialPresentation();
    if (tourActive) syncTourBar();
    else syncSectionChrome();
    syncBoardFocusBar();
    if (focusOpen || catalogOpen) syncSurfaceLayout();
    if (cinema.active) renderCinemaLibrary();
    setCinemaLanguage(i18n.audioLanguage);
    agentGuide.refresh();
    scheduleBridgeStatePush();
    emitEvent('statechange', getPublicState());
  });

  const POST_MESSAGE_ACTIONS = {
    ping: () => ({ version: 1, hostId: host.id, capabilities: { ...host.capabilities } }),
    getState: () => getPublicState(),
    setLanguage: payload => PresentationApp.setLanguage(payload?.lang),
    listItems: payload => listItems(payload || {}),
    openItem: payload => PresentationApp.openItem(payload?.itemId ?? payload?.id, payload || {}),
    closePanel: payload => PresentationApp.closePanel(payload || {}),
    openDirectory: payload => PresentationApp.openDirectory(payload || {}),
    setPresentation: payload => PresentationApp.setPresentation(payload?.id ?? payload?.presentation, payload || {}),
    focusVista: payload => PresentationApp.focusVista(payload?.vista ?? payload?.name),
    goToPlace: payload => PresentationApp.goToPlace(payload?.place ?? payload?.id, { inside: payload?.inside !== false }),
    goToStation: payload => PresentationApp.goToStation(payload?.station ?? payload?.name),
    setSection: payload => PresentationApp.setSection(payload?.section ?? payload?.id, payload || {}),
    setBoardDeck: payload => PresentationApp.setBoardDeck(payload?.studyId ?? payload?.board, payload?.page ?? 0),

    getDeepLink: payload => PresentationApp.getDeepLink(payload || {})
  };

  window.addEventListener('message', async e => {

    const msg = e.data;
    if (!msg || typeof msg !== 'object' || msg.namespace !== 'riemann-classroom') return;
    if (typeof msg.action !== 'string' || 'ok' in msg || 'event' in msg) return;
    // Security boundary: only accept control commands from parent/opener/self, never sandboxed child iframes!
    const trustedSource = e.source === window.parent || e.source === window.opener || e.source === window;
    if (!trustedSource) return;
    const replyTarget = e.source;
    const replyOrigin = e.origin && e.origin !== 'null' ? e.origin : '*';
    const reply = body => {
      try {
        replyTarget?.postMessage({ namespace: 'riemann-classroom', version: 1, requestId: msg.requestId ?? null, action: msg.action, ...body }, replyOrigin);
      } catch {
        // Ignore postMessage target errors
      }
    };
    if (msg.version !== undefined && msg.version !== 1) {
      reply({ ok: false, error: `Unsupported protocol version: ${msg.version}` });
      return;
    }
    const handler = Object.prototype.hasOwnProperty.call(POST_MESSAGE_ACTIONS, msg.action) ? POST_MESSAGE_ACTIONS[msg.action] : null;
    if (!handler) {
      reply({ ok: false, error: `Unsupported action: ${String(msg.action)}` });
      return;
    }
    try {
      const result = await handler(msg.payload);
      reply({ ok: true, result });
    } catch (err) {
      reply({ ok: false, error: String(err?.message ?? err) });
    }
  });

  // ── URL Deep-Link Boot Sequence ──
  function parseDeepLink(search) {
    const params = new URLSearchParams(search);
    const viewParam = params.get('view');
    const presParam = params.get('presentation');
    let presentation = 'classroom';
    let notice = '';
    if (viewParam === '2d' || presParam === 'editorial' || presParam === 'story') {
      presentation = 'story';
    } else if (presParam && registry.has(presParam)) {
      presentation = presParam;
    }
    // A first-floor zone is part of a canonical room address. Treating it
    // as a legacy drawer here reopens the room during popstate and pushes
    // a new entry, discarding the forward trip back to the upper floors.
    const roomZone = params.get('place') === 'room' && params.has('zone');
    const bare = !presParam && (roomZone || !params.has('zone')) &&
      !['view', 'act', 'section', 'vista', 'board', 'boardPage', 'item', 'tab', 'mode', 'chapter', 'directory'].some(k => params.has(k));
    if (bare && registry.has('critical')) presentation = 'critical';
    // ?place= names one of the places; older parameters keep opening exactly what they used to
    const place = bare ? PlaceState.placeFromSearch(search) : null;
    const inside = bare ? PlaceState.insideFromSearch(search) : null;
    const zone = place === 'room' || params.get('place') === 'room' ? PlaceState.zoneFromSearch(search) : null;
    if (place === 'room') presentation = 'classroom';
    const story = bare ? PlaceState.storyFromSearch(search) : null;
    const isle = Number(params.get('isle')) || null, zero = Number(params.get('zero')) || null;
    const actParam = Number(params.get('act') || 0);
    const act = Number.isInteger(actParam) && actParam >= 1 && actParam <= 4 ? actParam : null;
    if (act && !presParam) presentation = 'story';
    const sectionParam = params.get('section');
    const section = sectionParam && VALID_SECTIONS.has(sectionParam) ? sectionParam : null;
    const vistaParam = params.get('vista');
    const vista = vistaParam && VALID_VISTAS.has(vistaParam) ? vistaParam : null;
    const board = params.get('board');
    const boardPageParam = Number(params.get('boardPage') || 0);

    const item = params.get('item');
    const tab = params.get('tab') === 'process' ? 'process' : 'content';
    const modeParam = params.get('mode');
    const mode = modeParam === 'companion' || modeParam === 'theater' ? modeParam : undefined;
    const chapter = params.get('chapter') || undefined;
    const directory = params.get('directory') === '1' || params.get('directory') === 'true';
    const building = place === 'room' && (params.has('floor') || params.has('station') || params.has('trail'))
      ? window.ResearchBuilding.fromSearch(params) : null;
    return { building, presentation, act, section, notice, vista, board, boardPage: Number.isFinite(boardPageParam) ? Math.max(0, boardPageParam) : 0, item, tab, mode, chapter, directory, place: story === null ? place : null, inside, zone, isle, zero, story };
  }

  // setShared changes the wave target synchronously. During the transition
  // the world mirrors rounded intermediate values back into the same store.
  async function confirmSharedChange(params) {
    const deadline = performance.now() + 3500;
    const world = criticalStage?.world;
    if (params.waves != null && world && inWorld() && store.get('place') === 'waves') {
      while (Math.abs(world.waveCount() - params.waves) > 0.001) {
        if (performance.now() >= deadline || world !== criticalStage?.world || store.get('place') !== 'waves') {
          throw new Error('waves-not-settled');
        }
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
    }
    const { shared } = getClassroomState();
    for (const [key, expected] of Object.entries(params)) {
      if (shared[key] !== expected) throw new Error('unconfirmed-shared-setting: ' + key);
    }
  }

  async function initLocalAgentBridge() {
    if (location.protocol !== 'http:') return;
    if (location.hostname !== '127.0.0.1' && location.hostname !== 'localhost') return;
    if (typeof EventSource === 'undefined' || typeof fetch === 'undefined') return;
    try {
      const probe = await fetch('/api/classroom/board', { cache: 'no-store' });
      if (!probe.ok) return;
      const initial = await probe.json();
      if (!initial || !Array.isArray(initial.cards)) return;
    } catch { return; }

    const es = new EventSource('/api/classroom/events');
    const applyBoard = (cards, toast = false) => {
      const prevLen = agentBoardCards.length;
      agentBoardCards = Array.isArray(cards) ? cards : [];
      building.boardChanged(toast ? agentBoardCards[0] : null);
      researchRoomController?.render?.();
      renderDeskIpadPreview();
      if (toast && !building.upstairs && agentBoardCards.length > prevLen) {
        try { showToast(uiText('app.newCard', agentBoardCards[0]?.title || uiText('app.card'))); } catch {}
      }
      scheduleBridgeStatePush();
    };
    es.addEventListener('tasks', () => building.tasksChanged());
    es.addEventListener('frontier', () => building.reportChanged());
    es.addEventListener('init', ev => {
      try {
        const dataInit = JSON.parse(ev.data || '{}');
        const viewer = /^v-[a-f0-9]{8}$/.test(dataInit.viewer) ? dataInit.viewer : '';
        if (pageViewer !== viewer || !agentBridgeConnected) {
          pageViewer = viewer;
          lastSignal = '';
          agentBridgeConnected = true;
          building.bridgeChanged();
        }
        cinema.ttsAvailable = Boolean(dataInit.tts?.available);
        if (dataInit.filmStats) cinemaFilmStats = dataInit.filmStats;
        if (Array.isArray(dataInit.customFilms)) {
          customCinemaFilms = dataInit.customFilms;
          renderCinemaLibrary();
        }
        agentBoardWarning = Boolean(dataInit.boardWarning);
        applyBoard(dataInit.boardCards || [], false);
        scheduleBridgeStatePush();
      } catch {}
    });
    es.addEventListener('board', ev => {
      try {
        const msg = JSON.parse(ev.data || '{}');
        agentBoardWarning = Boolean(msg.warning);
        applyBoard(msg.cards || [], msg.op === 'pin');
      } catch {}
    });
    es.addEventListener('films', ev => {
      try {
        const msg = JSON.parse(ev.data || '{}');
        if (msg.stats) cinemaFilmStats = msg.stats;
        if (Array.isArray(msg.films)) {
          const prevCurId = allCinemaFilms()[cinema.filmIdx]?.id;
          customCinemaFilms = msg.films;
          const nextList = allCinemaFilms();
          const hitIdx = prevCurId ? nextList.findIndex(f => f.id === prevCurId) : -1;
          if (hitIdx >= 0) cinema.filmIdx = hitIdx;
          else if (cinema.filmIdx >= nextList.length) {
            cinema.filmIdx = 0;
            cinema.index = 0;
            cinema.elapsed = 0;
            cinema.ended = false;
            stopCinemaSpeech();
          }
          renderCinemaLibrary();
          if (cinema.active) paintCinemaFrame();
          if (msg.op === 'publish' && msg.film?.title) {
            try { showToast(uiText('app.newFilm', msg.film.title)); } catch {}
          }
          scheduleBridgeStatePush();
        }
      } catch {}
    });
    es.addEventListener('command', async ev => {
      let cmd;
      try { cmd = JSON.parse(ev.data || '{}'); } catch { return; }
      const id = cmd.id;
      const viewer = pageViewer;
      if (cmd.viewer && cmd.viewer !== viewer) return;
      const action = cmd.action;
      const params = cmd.params || {};
      let ok = true, result = null, error = null;
      try {
        if (action === 'getState') result = getClassroomState();
        else if (action === 'suggestStop') {
          if (!viewer || viewer !== cmd.viewer) throw new Error('viewer-required');
          result = { viewer, ...building.suggest(params) };
          showToast(uiText('building.suggestReceived'));
        }
        else if (action === 'signal') {
          if (!viewer || viewer !== cmd.viewer) throw new Error('viewer-required');
          const receivedAt = new Date().toISOString();
          result = { viewer, receivedAt };
          if (params.source === 'tool') {
            lastSignal = receivedAt;
            if (!building.signal()) showToast(uiText('building.signalReceived', viewer));
          }
        }
        else if (action === 'setLanguage') result = PresentationApp.setLanguage(params.lang);
        else if (action === 'goToPlace') {
          const target = params.place || 'room';
          await goToPlace(target, { inside: params.inside !== false });
          if (store.get('place') !== target || store.get('travelling')) throw new Error('place-not-reached');
        }
        else if (action === 'openGuide') result = await PresentationApp.openGuide(params.id, params.step);
        else if (action === 'visitBuilding') result = await PresentationApp.visitBuilding(params.target, params.focus);
        else if (action === 'focusBoard') result = await PresentationApp.focusBoard(params.slot ?? 0);
        else if (action === 'focusShelf') result = await PresentationApp.focusShelf();
        else if (action === 'openBook') result = await PresentationApp.openBook(params.bookId, { page: params.page, chapter: params.chapter });
        else if (action === 'closeBook') result = PresentationApp.closeBook({ keepShelf: params.keepShelf !== false });
        else if (action === 'openCinema') result = await PresentationApp.openCinema(params);
        else if (action === 'exitCinema') result = PresentationApp.exitCinema({ resetCamera: params.resetCamera !== false });
        else if (action === 'openIpad') result = await PresentationApp.openIpad(params.view || 'home', params);
        else if (action === 'closeIpad') result = await PresentationApp.closeIpad({ immediate: Boolean(params.immediate) });
        else if (action === 'setAtmosphere') { setAtmosphere(params.mode || 'day'); result = getClassroomState(); }
        else if (action === 'setShared') {
          if (params.waves != null && (!Number.isInteger(params.waves) || params.waves < 0 || params.waves > 100)) {
            throw new Error('invalid-wave-count');
          }
          PresentationApp.setShared(params);
          await confirmSharedChange(params);
        }
        else { ok = false; error = `Unknown action: ${String(action)}`; }
      } catch (err) {
        ok = false;
        error = String(err?.message ?? err);
      }
      // A background tab can answer a read even if animation frames are suspended.
      const receiptOnly = action === 'signal' || action === 'suggestStop';
      if (action !== 'getState' && !receiptOnly) await new Promise(r => requestAnimationFrame(() => r()));
      const state = receiptOnly ? null : getClassroomState();
      if (ok && state) result = state;
      try {
        await fetch('/api/classroom/ack', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, ok, result, error, state, viewer })
        });
      } catch {}
    });
    es.onerror = () => {
      if (agentBridgeConnected) {
        agentBridgeConnected = false;
        pageViewer = lastSignal = '';
        building.bridgeChanged();
        researchRoomController?.render?.();
        renderDeskIpadPreview();
      }
    };
    es.onopen = () => {
      if (!agentBridgeConnected) {
        agentBridgeConnected = true;
        building.bridgeChanged();
        researchRoomController?.render?.();
        renderDeskIpadPreview();
        scheduleBridgeStatePush();
      }
    };
    store.subscribe(scheduleBridgeStatePush);
  }

  async function boot() {
    await openLink(parseDeepLink(location.search), window.__criticalBoot?.story);
    if (window.parent && window.parent !== window) {
      try {
        window.parent.postMessage({ namespace: 'riemann-classroom', version: 1, event: 'ready', state: getPublicState() }, '*');
      } catch {
        // Ignore cross-origin postMessage restrictions
      }
    }
    watchHistory();
    initLocalAgentBridge();
  }

  async function openLink(link, defaultStory = -1) {

    if (link.section) {
      activeSection = link.section;
      const mappedDeck = sectionDecks.get(`${link.section}-overview`);
      if (mappedDeck) boardStudyId = mappedDeck.id;
    }
    if (link.board && findBoardDeck(link.board)) {
      const deck = findBoardDeck(link.board);
      boardStudyId = deck.id;
      boardPage = link.boardPage;
      activeSection = sectionForBoardDeck(deck);
      if (activeSection === 'workspace') workspaceDeckId = deck.id;
    }
    hasExplicitBootFocus = Boolean(link.item || link.vista || link.board || link.section || link.directory || !['classroom', 'critical'].includes(link.presentation));
    renderBoardControls();

    if (link.isle) store.set({ isle: link.isle });
    if (link.zero) store.set({ zero: link.zero });
    const opening = link.story ?? defaultStory;
    const arrival = link.presentation === 'critical' ? { place: link.place || 'front', story: opening } : {};
    if (opening >= 0 && !worldReady() && canTell()) startStory(opening); // the drawings cover whatever is being set up underneath
    await activatePresentation(link.presentation, { ...(link.notice ? { notice: link.notice } : {}), ...(link.act ? { act: link.act } : {}), ...arrival });
    document.documentElement.classList.remove('cl-tale');
    if (link.board && LEGACY_BOARD_TARGETS[link.board]) {
      const t = LEGACY_BOARD_TARGETS[link.board];
      if (t.tool || link.board.startsWith('story:')) return openStoryBoard(link.board);
      await goToPlace('room', { inside: true, record: false });
      if (t.archiveId) openResearchView('archive', { archiveId: t.archiveId }); else openResearchView(t.view, t.tool ? { tool: t.tool } : {});
      return;
    }
    if (link.place && link.place !== 'room' && !worldReady() && inRoom()) goToStation(PlaceState.byId(link.place)?.station || 'overview');
    if (link.building && inRoom()) building.go(link.building, { record: false, instant: true, focus: false });
    else if (link.zone && inRoom()) goToClassroomZone(link.zone);

    if (link.presentation === 'classroom' && link.vista && inRoom()) {
      if (link.item) focusVista(link.vista);
      else goToStation(link.vista);
    }
    if (link.item && (itemById.has(link.item) || INTERACTIVE_LAB_ENTRIES.some(l => l.id === link.item))) {
      openItem(link.item, {
        tab: link.tab,
        mode: link.mode,
        chapterId: link.chapter,
        focusScene: inRoom() && !link.vista
      });
    } else if (link.directory) {
      openCatalogDrawer();
    }

  }

  boot();
})();
