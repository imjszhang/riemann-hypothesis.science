/* Presentation Core Runtime (Layer 2) + Built-in Editorial Presentation Driver (Layer 3).
 * Consumes presentation-agnostic semantic data.catalog (deliverables + references) via HostBridge
 * and renders through pluggable Presentation Drivers (Classroom 3D / Editorial 2D / future themes). */
(() => {
  'use strict';
  const embeddedData = JSON.parse(document.getElementById('presentation-data').textContent);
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
      throw new Error('当前浏览器不支持原生 gzip 解压，请改用 Open-Science 原生播放器查看');
    }
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const ds = new DecompressionStream('gzip');
    const stream = new Response(bytes).body.pipeThrough(ds);
    return new Response(stream).text();
  }

  const bridgeFactory = window.PresentationHostBridge;
  const standaloneHost = bridgeFactory.createStandaloneHostBridge({
    data: embeddedData,
    findMediaScript,
    decodeGzipBase64
  });
  const host = bridgeFactory.resolveHostBridge({
    externalHost: window.__OPEN_SCIENCE_HOST__,
    fallback: standaloneHost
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
    runId: null,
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
  const option = (label, value, parent) => {
    const o = add('option', label, parent);
    o.value = value;
    return o;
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
  async function triggerHostAction(btn, feedbackParent, type, payload) {
    const orig = btn.textContent;
    btn.disabled = true;
    try {
      const res = await host.invokeAction(type, payload);
      const noteText = res?.message || (res?.ok ? `已由宿主 ${host.id} 执行：${type}` : (res?.reason || `宿主未执行操作：${type}`));
      let statusEl = feedbackParent.querySelector(`.host-action-status[data-action="${type}"]`);
      if (!statusEl) {
        statusEl = add('p', noteText, feedbackParent, 'muted host-action-status');
        statusEl.dataset.action = type;
      } else {
        statusEl.textContent = noteText;
      }
      return res;
    } catch (err) {
      add('p', `宿主操作失败：${err?.message || err}`, feedbackParent, 'notice');
      return { ok: false, supported: true, action: type, error: String(err?.message || err) };
    } finally {
      btn.disabled = false;
      btn.textContent = orig;
    }
  }
  const shortTime = iso => {
    if (!iso) return '时间未记录';
    const m = String(iso).match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
    return m ? `${m[1]} ${m[2]} UTC` : String(iso);
  };
  const KIND_LABELS = {
    'study-narrative': '研究叙事',
    experiment: '数值实验',
    gallery: '模型与图集',
    document: '研究文档',
    'proof-reader': '报告与证明',
    'native-film': '原生短片',
    'html-video': 'HTML 视频',
    'course-video': '课程视频',
    guide: '学习指引',
    book: '推荐书籍',
    literature: '文献论文',
    knowledge: '知识库',
    'source-snapshot': '来源快照'
  };
  const LEVEL_LABELS = {
    beginner: '零基础',
    intermediate: '进阶',
    research: '前沿'
  };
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
        add('strong', '适合基础：', p1);
        p1.append(document.createTextNode(meta.prerequisite));
      }
      if (meta.howToUse) {
        const p2 = add('div', null, box);
        if (meta.prerequisite) p2.style.marginTop = '4px';
        add('strong', '在 Open-Science 中怎么用：', p2);
        p2.append(document.createTextNode(meta.howToUse));
      }
    }
  };
  const CHAPTER_SUBTITLES = {
    'critical-strip': '临界带与非平凡零点',
    'zeta-function': 'ζ 函数的解析延拓与函数方程',
    'zero-ordinates': '前 100 个零点的纵坐标分布',
    'prime-counts': '素数计数与零点振荡',
    'proof-structure': '形式化证明结构与链长平衡',
    'verification': '五条声明与历史核查记录',
    'question': 'Re(s) > 7/8 与 RH 的区别',
    'zeros': '本机实算零点坐标浏览',
    'precision': '30 位与 60 位求根残差对比',
    'evidence': '运行参数、源码与文件哈希',
    'limits': '有限数值实验的明确边界',
    'continue': '在 Open-Science 中 Fork 续做'
  };
  const chapterSub = c => CHAPTER_SUBTITLES[String(c?.id || '').split(':').at(-1)] || '';
  const shortDeckName = s => {
    if (s.kind === 'section-deck') return s.title;
    if (s.kind === 'legacy') return 'RH 2026（原作者）';
    if (s.kind === 'zero-precision') return 'OpenAI · 7/8';
    return s.title;
  };
  const PRIMARY_SECTIONS = ['workspace', 'topic', 'continue'];
  const VALID_SECTIONS = new Set(PRIMARY_SECTIONS);
  const VALID_DIR_FILTERS = new Set(['all', 'workspace', 'topic', 'continue', 'provenance']);
  const SECTION_LABELS = {
    workspace: '本包',
    topic: '背景',
    continue: '续做',
    provenance: '档案'
  };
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
  const groupWorkspaceItems = items => {
    const buckets = [
      { key: 'openai-new', title: '本轮新增 · OpenAI/math 7/8（Open-Science Fork）', badge: 'Open-Science 新增', badgeClass: 'is-level-beginner', items: [] },
      { key: 'legacy-base', title: '继承基线 · RH 2026 历史包快照', badge: '2026-11-23 只读导入 · 独立归因', badgeClass: 'is-snapshot', items: [] },
      { key: 'other-study', title: '其他研究专题', badge: '', badgeClass: '', items: [] },
      { key: 'session-media', title: '教室放映幕', badge: '独立短片与原生 Research Film', badgeClass: 'is-media', items: [] },
      { key: 'other-del', title: '其他包内交付物', badge: '', badgeClass: '', items: [] }
    ];
    for (const item of items) {
      if (item.kind === 'native-film' || item.kind === 'html-video') {
        buckets[3].items.push(item);
        continue;
      }
      const study = studyById.get(item.scope);
      if (study?.kind === 'zero-precision') buckets[0].items.push(item);
      else if (study?.kind === 'legacy') buckets[1].items.push(item);
      else if (study) buckets[2].items.push(item);
      else buckets[4].items.push(item);
    }
    return buckets.filter(b => b.items.length);
  };
  const groupTopicItems = items => {
    const buckets = [
      { key: 'topic-guides', title: '主题入门导读', note: '离线随包携带，快速建立整体画面', items: [] },
      { key: 'topic-lit', title: '外部一手与前沿文献', note: '学界坐标，归属各自原作者，非本包产出', items: [] },
      { key: 'topic-courses-books', title: '精选书籍与公开视频课', note: '按需联网查阅外部公开课程与出版书页', items: [] },
      { key: 'topic-other', title: '其他主题资料', note: '', items: [] }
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
      { key: 'prov-docs', title: '边界与方法说明', note: '主张边界、来源注册表与精度实验导读', items: [] },
      { key: 'prov-snapshots', title: '原始参考快照与上游工具引用', note: '归档核查快照与外部原始仓 / 文档链接', items: [] }
    ];
    for (const item of items) {
      if (item.kind === 'knowledge' || item.kind === 'guide') buckets[0].items.push(item);
      else buckets[1].items.push(item);
    }
    return buckets.filter(b => b.items.length);
  };

  if (!Array.isArray(data.studies) || !data.studies.length) {
    add('div', '展示内容没有研究专题。', document.body, 'fatal');
    return;
  }

  const pickFirstItemId = (...ids) => ids.find(id => id && itemById.has(id)) || allItems[0]?.id || null;
  function buildSectionDecks() {
    const hasBeginnerGuide = itemById.has('guide:beginner-start');
    const hasPrecisionStudy = data.studies.some(s => s.kind === 'zero-precision');
    const hasLegacyStudy = data.studies.some(s => s.kind === 'legacy');
    if (!hasBeginnerGuide && !hasPrecisionStudy && !hasLegacyStudy) return new Map();

    const map = new Map();
    const blankBoard = id => ({ id, layout: 'blank', clickable: false });
    map.set('workspace-overview', {
      id: 'workspace-overview',
      kind: 'section-deck',
      section: 'workspace',
      title: '实作总览',
      chapters: [
        blankBoard('ws:blank-l'),
        {
          id: 'ws:hero',
          layout: 'hero',
          clickable: false,
          eyebrow: 'OPEN-SCIENCE · .SCIENCE 研究实录',
          title: '本包实际做了什么',
          subtitle: '2 项独立研究 · 1 支短片 · 未做证明复核'
        },
        blankBoard('ws:blank-r'),
        {
          id: 'ws:openai',
          layout: 'choice',
          slotLabel: '01',
          tag: '新增',
          category: 'workspace',
          title: 'OpenAI 7/8 实验',
          subtitle: 'N20 → N40 精度实算',
          actionLabel: '打开实验 →',
          hoverHint: '前往实验台查看 N40 零点与残差',
          targetAction: 'labs',
          targetItemId: pickFirstItemId('deliverable:experiment:openai-7-8', 'deliverable:narrative:openai-7-8')
        },
        {
          id: 'ws:legacy',
          layout: 'choice',
          slotLabel: '02',
          tag: '基线',
          category: 'workspace',
          title: 'RH 2026 原研究',
          subtitle: '继承旧包 · 6 章与 21 图',
          actionLabel: '展开黑板 →',
          hoverHint: '切换至原研究 6 块历史黑板',
          targetAction: 'deck',
          targetDeckId: 'legacy-rh',
          targetItemId: pickFirstItemId('deliverable:narrative:legacy-rh')
        },
        {
          id: 'ws:film',
          layout: 'choice',
          slotLabel: '03',
          tag: '短片',
          category: 'workspace',
          title: '65 秒教室短片',
          subtitle: '快速看完做了什么',
          actionLabel: '立即播放 →',
          hoverHint: '无片头 · 可切换原生短片',
          targetAction: 'media-theater',
          targetItemId: pickFirstItemId('film:classroom-cut', 'film:riemann-zeros-residuals')
        }
      ]
    });

    map.set('topic-overview', {
      id: 'topic-overview',
      kind: 'section-deck',
      section: 'topic',
      title: '主题背景',
      chapters: [
        blankBoard('topic:blank-l'),
        {
          id: 'topic:hero',
          layout: 'hero',
          clickable: false,
          eyebrow: 'RESEARCH TOPIC · 独立背景与文献',
          title: '黎曼猜想是什么',
          subtitle: '外部数学背景与文献 · 独立于本包产出'
        },
        blankBoard('topic:blank-r'),
        {
          id: 'topic:primes',
          layout: 'choice',
          slotLabel: '01',
          tag: '互动',
          category: 'topic',
          title: '素数声波实验',
          subtitle: '拖滑块 · 30 秒看懂直觉',
          actionLabel: '动手试试 →',
          hoverHint: '打开素数声波 & 反例实验室',
          targetAction: 'board',
          introWidget: 'prime-wave',
          targetItemId: pickFirstItemId('guide:beginner-start')
        },
        {
          id: 'topic:strip',
          layout: 'choice',
          slotLabel: '02',
          tag: '坐标',
          category: 'topic',
          title: '1/2 与 7/8 坐标',
          subtitle: '167 年进展对比',
          actionLabel: '查看尺标 →',
          hoverHint: '分清完整 RH 与 7/8 无零区',
          targetAction: 'board',
          introWidget: 'timeline',
          targetItemId: pickFirstItemId('guide:beginner-start', 'kb:source-guide')
        },
        {
          id: 'topic:library',
          layout: 'choice',
          slotLabel: '03',
          tag: '选读',
          category: 'topic',
          title: '书单与公开课',
          subtitle: `零基础到前沿 · ${allItems.filter(x => itemSection(x) === 'topic').length} 份资料`,
          actionLabel: '打开清单 →',
          hoverHint: '按零基础 / 进阶 / 前沿浏览',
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
      title: '动手续做',
      chapters: [
        blankBoard('cont:blank-l'),
        {
          id: 'cont:hero',
          layout: 'hero',
          clickable: false,
          eyebrow: 'CONTINUE · 可复现可分叉',
          title: '在 Open-Science 接着做',
          subtitle: 'Fork 后改参数实算，或让 AI 陪你研究'
        },
        blankBoard('cont:blank-r'),
        {
          id: 'cont:flow',
          layout: 'choice',
          slotLabel: '01',
          tag: '指南',
          category: 'continue',
          title: '4 步 Fork 指南',
          subtitle: '导入到导出怎么走',
          actionLabel: '查看路线 →',
          hoverHint: '附零基础 AI 协学提问话术',
          targetAction: 'board',
          targetItemId: pickFirstItemId('guide:interactive-research')
        },
        {
          id: 'cont:templates',
          layout: 'choice',
          slotLabel: '02',
          tag: '脚本',
          category: 'continue',
          title: 'Python 探索模板',
          subtitle: '改 1 个参数就能出图',
          actionLabel: '预览源码 →',
          hoverHint: '素数声波 & 临界带地形图',
          targetAction: 'board',
          targetItemId: pickFirstItemId('guide:starter-templates')
        },
        {
          id: 'cont:questions',
          layout: 'choice',
          slotLabel: '03',
          tag: '问题',
          category: 'continue',
          title: '开放研究问题',
          subtitle: '还可以接着算什么',
          actionLabel: '查看清单 →',
          hoverHint: '从 N=60 扩展到进阶验证',
          targetAction: 'board',
          targetItemId: pickFirstItemId('kb:questions')
        }
      ]
    });
    return map;
  }
  const sectionDecks = buildSectionDecks();
  const storyApi = window.RiemannStory || null;
  function buildClassroomStoryDeck() {
    const precisionStudy = data.studies.find(s => s.kind === 'zero-precision') || null;
    const latestRun = precisionStudy ? ((precisionStudy.runs || []).slice().sort((a, b) => (a.parameters?.n ?? 0) - (b.parameters?.n ?? 0)).at(-1) || null) : null;
    const sm = latestRun && storyApi?.summarizeRun ? storyApi.summarizeRun(latestRun) : null;
    const maxLo = sm && storyApi?.formatSci ? storyApi.formatSci(sm.maxByPrecision[sm.low]).order : '10⁻²⁹';
    const maxHi = sm && storyApi?.formatSci ? storyApi.formatSci(sm.maxByPrecision[sm.high]).order : '10⁻⁵⁹';
    const nVal = sm?.n ?? latestRun?.parameters?.n ?? 40;
    const nextN = nVal + 20;
    return {
      id: 'classroom-story',
      kind: 'section-deck',
      section: 'workspace',
      title: '全景讲义',
      run: latestRun,
      chapters: [
        {
          id: 'story:strip',
          diagram: 'story-strip-half',
          eyebrow: '问题 · 01',
          category: 'ext',
          title: '临界带与 1/2 线',
          body: '黎曼猜想断言：ζ 函数的非平凡零点，全部落在实部等于 1/2 的直线上。',
          footer: '标准表述 · Clay 数学研究所（2000）',
          hoverHint: '点击打开活的临界带图'
        },
        {
          id: 'story:seven-eighths',
          diagram: 'story-strip-78',
          eyebrow: '问题 · 02',
          category: 'ext',
          title: '7/8 边界差在哪',
          body: 'OpenAI 稿件声称实部大于 7/8 区域无零；1/2 到 7/8 之间管不到，不是 87.5%。',
          footer: '外部声明 · OpenAI/math Family 003',
          hoverHint: '点击对比 1/2 与 7/8 范围'
        },
        {
          id: 'story:legacy',
          diagram: 'story-legacy',
          eyebrow: '前人 · 03',
          category: 'author',
          title: '前人旧包留了什么',
          body: '原作者留下 6 章讲义、21 幅图与 5 条 Lean 声明阅读记录；本项目未复核。',
          footer: '原作者快照（2026-11-23）· 外部声明未复核',
          hoverHint: '点击查看或翻到旧包原版黑板'
        },
        {
          id: 'story:precision',
          diagram: 'story-precision',
          eyebrow: '本次 · 04',
          category: 'ours',
          title: '本次实算：精度翻倍',
          body: `在旧包副本里算到 ${nVal} 个零点；30→60 位求根，最大剩余值约 ${maxLo}→${maxHi}。`,
          footer: '本包计算 · 点击飞向前排实验台',
          hoverHint: '点击飞往左桌 OpenAI N40 实验仪'
        },
        {
          id: 'story:limits',
          diagram: 'story-limits',
          eyebrow: '边界 · 05',
          category: 'ours',
          title: '观察不等于证明',
          body: 'zetazero 本来就在 1/2 线上构造零点；有限计算证明不了 RH 或 7/8 定理。',
          footer: '本包局限 · 这说明计算更准，不证明定理',
          hoverHint: '点击查看局限与依据'
        },
        {
          id: 'story:continue',
          diagram: 'story-continue',
          eyebrow: '续做 · 06',
          category: 'ours',
          title: '轮到你：Fork 续做',
          body: `用 Open-Science 1.4.5 导入并 Fork，把零点个数改成 ${nextN} 跑出你的结果。`,
          footer: '滑块只浏览已有结果 · 真实运行才算新研究',
          hoverHint: '点击转向东墙书架与复制命令'
        }
      ]
    };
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
    const orderedStudies = [
      ...data.studies.filter(s => s.kind === 'zero-precision'),
      ...data.studies.filter(s => s.kind === 'legacy'),
      ...data.studies.filter(s => s.kind !== 'zero-precision' && s.kind !== 'legacy')
    ];
    for (const s of orderedStudies) list.push(s);
    return list;
  };
  const getDefaultBoardDeckId = () => sectionDecks.has('classroom-story') ? 'classroom-story' : data.studies[0].id;
  const sectionForBoardDeck = deck => (deck?.kind === 'section-deck' ? deck.section : 'workspace');

  // Application State
  const activeRuns = new Map();
  const zeroIndices = new Map();
  const activePrecisions = new Map();
  for (const s of data.studies) {
    const defRun = (s.runs || []).find(r => r.id === s.defaultRunId) || (s.runs || []).at(-1) || null;
    if (defRun) {
      activeRuns.set(s.id, defRun.id);
      activePrecisions.set(s.id, defRun.parameters?.precisions?.[0] ?? null);
    }
    zeroIndices.set(s.id, 1);
  }
  const currentRun = studyId => {
    const s = studyById.get(studyId);
    const rid = activeRuns.get(studyId);
    return (s?.runs || []).find(r => r.id === rid) || null;
  };

  let activePresentation = null;
  let storyDriver = null;
  let storyAct = 1;
  let activeStation = 'overview';
  let activeCompanionMode = null; // null | 'story-board' | 'shelf-hub' | 'item'
  let activeStoryChapterId = null;
  let userNavigatedAway = false;
  let roomLoadingDone = false;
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
  let activeIntroN40Summary = false;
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
  let activeChapterId = data.studies[0].chapters?.[0]?.id ?? null;
  let precisionSubTab = 'lab';
  let legacySubTab = 'zeros';
  let proofSubTab = 'reader';
  let selectedFigureId = null, allFiguresChecked = false, figureFilterChapter = '';
  let selectedProcessRecordId = null, selectedDocId = null;
  let dirFilter = 'all', dirLevel = 'all', dirQuery = '', edRefLevel = 'all', refShelfFilter = 'all';

  let renderPassToken = 0;
  let mediaLoadToken = 0;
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
        window.parent.postMessage({ namespace: 'open-science-presentation', version: 1, event, state: detail }, '*');
      } catch {
        // Ignore cross-origin postMessage restrictions
      }
    }
  }

  // Static project identity
  $('projectTitle').textContent = data.project.name;
  $('edProjectTitle').textContent = data.project.name;
  document.title = `${data.project.name} · 研究教室`;
  $('edProjectSummary').textContent = data.project.summary || '';
  $('edProjectIdentity').textContent = `${data.project.id} · ${data.project.version}`;
  const sectionCounts = {
    workspace: allItems.filter(x => itemSection(x) === 'workspace').length,
    topic: allItems.filter(x => itemSection(x) === 'topic').length,
    continue: allItems.filter(x => itemSection(x) === 'continue').length,
    provenance: allItems.filter(x => itemSection(x) === 'provenance').length
  };
  $('edFooterContext').textContent = `${sectionCounts.workspace} 项本包实作 · ${sectionCounts.topic} 份主题资料 · ${sectionCounts.continue} 项续做 · ${sectionCounts.provenance} 项核查归档`;
  if ($('catalogCount')) $('catalogCount').textContent = `${allItems.length} 项`;
  const dirFilterLabels = {
    all: `全部 (${allItems.length})`,
    workspace: `本包实作 (${sectionCounts.workspace})`,
    topic: `主题背景 (${sectionCounts.topic})`,
    continue: `动手续做 (${sectionCounts.continue})`,
    provenance: `核查归档 (${sectionCounts.provenance})`
  };
  document.querySelectorAll('[data-dir-filter]').forEach(b => {
    const lbl = dirFilterLabels[b.dataset.dirFilter];
    if (lbl) b.textContent = lbl;
  });

  for (const s of data.studies) option(s.title, s.id, $('studySelect'));
  function syncCompatSelectors(studyId) {
    const s = studyById.get(studyId);
    if (!s) return;
    $('studySelect').value = s.id;
    const r = currentRun(s.id);
    $('runSelect').replaceChildren();
    for (const run of s.runs || []) option(run.label, run.id, $('runSelect'));
    if (r) $('runSelect').value = r.id;
    diagnostics.studyId = s.id;
    diagnostics.runId = r?.id ?? null;
    diagnostics.n = r?.parameters?.n ?? (s.legacyData?.zeros?.length || null);
    diagnostics.rows = r?.rows?.length ?? s.legacyData?.zeros?.length ?? 0;
    diagnostics.figures = (s.figures?.length ?? 0) + (r?.figures?.length ?? 0);
  }
  syncCompatSelectors(data.studies[0].id);

  // Markdown renderer
  function inlineText(parent, text) {
    const token = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;
    let last = 0;
    for (const m of String(text).matchAll(token)) {
      parent.append(text.slice(last, m.index));
      const v = m[0];
      if (v.startsWith('**')) add('strong', v.slice(2, -2), parent);
      else if (v.startsWith('`')) add('code', v.slice(1, -1), parent);
      else {
        const link = v.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
        const a = add('a', link[1], parent);
        a.href = link[2]; a.target = '_blank'; a.rel = 'noopener noreferrer';
      }
      last = m.index + v.length;
    }
    parent.append(text.slice(last));
  }
  function renderMarkdown(text, parent) {
    parent.replaceChildren();
    let code = null, list = null, para = [];
    const lines = String(text || '').split(/\r?\n/);
    const prose = (tag, val, target = parent) => { const e = add(tag, null, target); inlineText(e, val); return e; };
    const flush = () => { if (para.length) { prose('p', para.join('\n')); para = []; } list = null; };
    const cells = line => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(x => x.trim());
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/^```/.test(line)) { flush(); if (code) code = null; else code = add('pre', '', parent); continue; }
      if (code) { code.textContent += line + '\n'; continue; }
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
      if (h) { flush(); prose('h' + Math.min(4, h[1].length), h[2]); continue; }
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
    flush();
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

  // ── Surface Mode Controller: Live Companion Side Panel vs Centered Theater Stage ──
  function syncSurfaceLayout() {
    const cat = $('catalogDrawer');
    const foc = $('focusDrawer');
    const bg = $('drawerBackdrop');

    cat.classList.toggle('is-open', catalogOpen);
    cat.setAttribute('aria-hidden', String(!catalogOpen));

    foc.classList.toggle('is-theater', theaterMode);
    foc.classList.toggle('is-open', focusOpen);
    foc.setAttribute('aria-hidden', String(!focusOpen));

    const showBackdrop = (focusOpen && theaterMode) || (catalogOpen && activePresentation === 'story');
    bg.classList.toggle('is-visible', showBackdrop);

    const isMobileSheet = window.innerWidth <= 680;
    const hasCompanion = (catalogOpen || (focusOpen && !theaterMode)) && activePresentation === 'classroom';
    document.body.classList.toggle('has-companion', hasCompanion && !isMobileSheet);
    document.body.classList.toggle('has-sheet', hasCompanion && isMobileSheet);
    document.body.classList.toggle('has-theater', Boolean(focusOpen && theaterMode));

    // Measure actual companion drawer width so the focused 3D exhibit centers cleanly in the left viewport.
    if (activePresentation === 'classroom') {
      if (hasCompanion && !isMobileSheet) {
        const panelEl = catalogOpen ? cat : foc;
        const measured = Math.round(panelEl.getBoundingClientRect().width || 432);
        classroomDriver?.setPanelOffset(measured + 18);
      } else {
        classroomDriver?.setPanelOffset(0);
      }
    }

    $('toggleDrawerMode').hidden = activePresentation !== 'classroom' || activeCompanionMode === 'story-board' || activeCompanionMode === 'shelf-hub';
    $('toggleDrawerMode').textContent = theaterMode ? '⤡ 侧栏' : '⤢ 放大';
    $('toggleDrawerMode').title = theaterMode ? '收为右侧伴随面板（保留左侧 3D 教室联动）' : '展开为居中影院/精读舞台';
    diagnostics.drawerMode = focusOpen ? (theaterMode ? 'theater' : 'companion') : (catalogOpen ? 'directory' : null);
    syncSpatialPinsVisibility();
  }

  function openCatalogDrawer(opts = {}) {
    if (!tourTransitioning) exitTour({ silent: true });
    renderPassToken++;
    mediaLoadToken++;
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
    if (typeof opts.query === 'string') {
      dirQuery = opts.query;
      $('dirSearch').value = dirQuery;
    }
    focusOpen = false;
    theaterMode = false;
    activeItemId = null;
    activeCompanionMode = null;
    activeStoryChapterId = null;
    activeIntroWidget = null;
    activeIntroN40Summary = false;
    diagnostics.activeItemId = null;
    catalogOpen = true;
    renderCatalogDirectory();
    syncSurfaceLayout();
    emitEvent('statechange', getPublicState());
  }

  function closeDrawers(easeCameraHome = false) {
    renderPassToken++;
    mediaLoadToken++;
    const wasFocus = focusOpen;
    const prevItemId = activeItemId;
    catalogOpen = false;
    focusOpen = false;
    theaterMode = false;
    activeItemId = null;
    activeCompanionMode = null;
    activeStoryChapterId = null;
    activeIntroWidget = null;
    activeIntroN40Summary = false;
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
    if (easeCameraHome && wasFocus && activePresentation === 'classroom') {
      classroomDriver?.home();
    }
    if (wasFocus) emitEvent('itemclose', { itemId: prevItemId });
    emitEvent('statechange', getPublicState());
  }

  // ── Minimal 3D-Core Spatial Chrome ──
  function syncSectionChrome() {
    diagnostics.activeSection = activeSection;
    document.querySelectorAll('[data-section]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.section === activeSection)));
    document.querySelectorAll('[data-ed-section]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.edSection === activeSection)));
    document.querySelectorAll('[data-deck-switch]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.deckSwitch === boardStudyId)));
    document.querySelectorAll('[data-station]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.station === activeStation)));
    const backBtn = $('backToOverviewBtn');
    if (backBtn) {
      const atCleanOverview = boardStudyId === 'classroom-story' && activeVista === 'overview' && !userNavigatedAway && !focusOpen && !catalogOpen;
      backBtn.hidden = atCleanOverview;
    }
    syncSpatialPinsVisibility();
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
    boardStudyId = s.id;
    boardPage = Math.max(0, Number(page) || 0);
    activeSection = sectionForBoardDeck(s);
    if (activeSection === 'workspace') workspaceDeckId = s.id;
    renderBoardControls();
    const slice = s.chapters.slice(boardPage * 6, boardPage * 6 + 6);
    const isSynthetic = s.kind === 'section-deck';
    const deckRun = s.id === 'classroom-story' ? s.run : (isSynthetic ? null : currentRun(s.id));
    classroomDriver?.setBoardDeck(s, deckRun, slice);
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
    if (activePresentation === 'classroom' && opts.easeHome !== false) {
      activeVista = 'overview';
      setActiveVistaButton('overview');
      classroomDriver?.home();
    } else if (activePresentation === 'editorial') {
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
      if (activePresentation === 'classroom') classroomDriver?.focusBoard(ch.id);
      openCatalogDrawer({ filter: ch.dirFilter || 'all', level: ch.dirLevel || 'all', query: '' });
      return true;
    }
    if (ch.targetAction === 'deck' && ch.targetDeckId) {
      switchBoardDeck(ch.targetDeckId, 0);
      const targetDeck = findBoardDeck(ch.targetDeckId);
      const first = targetDeck?.chapters?.[0];
      if (activePresentation === 'classroom' && first) classroomDriver?.focusBoard(first.id);
      if (ch.targetItemId && itemById.has(ch.targetItemId)) {
        return openItem(ch.targetItemId, { tab: 'content', mode: 'companion', chapterId: first?.id, focusScene: false });
      }
      return true;
    }
    if (ch.targetAction === 'media-theater') {
      if (activePresentation === 'classroom') {
        activeVista = 'media';
        setActiveVistaButton('media');
        classroomDriver?.focusVista('media');
      }
      if (ch.targetItemId && itemById.has(ch.targetItemId)) {
        return openItem(ch.targetItemId, { tab: 'content', mode: 'theater', focusScene: false });
      }
      return true;
    }
    if (activePresentation === 'classroom') {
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
    if (ch.targetItemId && itemById.has(ch.targetItemId)) {
      return openItem(ch.targetItemId, {
        tab: 'content',
        mode: 'companion',
        focusScene: false,
        introWidget: ch.introWidget || null,
        includeN40Summary: Boolean(ch.includeN40Summary)
      });
    }
    return false;
  }

  // ── Non-Blocking 4-Step Layered Classroom Tour (本包实作 → 主题背景 → 动手续做) ──
  const TOUR_STEPS = [
    {
      badge: '1 / 4 · 本包实作',
      title: '这间教室里实际做了什么',
      hint: '先分清继承基线 RH 2026、新增 OpenAI N40 与本包诚实状态灯',
      itemId: () => pickFirstItemId('kb:claims', 'deliverable:narrative:openai-7-8'),
      introWidget: 'workspace-overview',
      includeN40Summary: true,
      focus() {
        if (sectionDecks.has('workspace-overview') && boardStudyId !== 'workspace-overview') switchBoardDeck('workspace-overview', 0, { silent: true });
        activeVista = 'labs';
        setActiveVistaButton('labs');
        classroomDriver?.focusVista('labs');
      }
    },
    {
      badge: '2 / 4 · 主题背景',
      title: '30 秒直觉：素数为什么像声波',
      hint: '拖动 K 叠加真实零点，或拖动 σ 看假设反例如何放大误差波',
      itemId: () => pickFirstItemId('guide:beginner-start', `deliverable:narrative:${data.studies[0].id}`),
      introWidget: 'prime-wave',
      includeN40Summary: false,
      focus() {
        if (sectionDecks.has('topic-overview') && boardStudyId !== 'topic-overview') switchBoardDeck('topic-overview', 0, { silent: true });
        activeVista = '';
        setActiveVistaButton('');
        classroomDriver?.focusBoard('topic:primes');
      }
    },
    {
      badge: '3 / 4 · 主题背景',
      title: '167 年坐标：1/2 与 7/8 在哪',
      hint: '切换 1859 → 2026 外部进展坐标，分清完整猜想与 7/8 边界',
      itemId: () => pickFirstItemId('guide:beginner-start', 'kb:source-guide'),
      introWidget: 'timeline',
      includeN40Summary: false,
      focus() {
        if (sectionDecks.has('topic-overview') && boardStudyId !== 'topic-overview') switchBoardDeck('topic-overview', 0, { silent: true });
        activeVista = '';
        setActiveVistaButton('');
        if (classroomDriver?.focusSurfaceAndBoard) classroomDriver.focusSurfaceAndBoard();
        else classroomDriver?.focusBoard('topic:strip');
      }
    },
    {
      badge: '4 / 4 · 动手续做',
      title: '看短片、选书，或 Fork 接着做',
      hint: '左侧 3D 视口正对东墙放映幕与分级书架，可看片、选书或跑模板',
      itemId: () => pickFirstItemId('guide:interactive-research', 'guide:starter-templates'),
      introWidget: 'next-steps',
      includeN40Summary: false,
      focus() {
        if (sectionDecks.has('continue-overview') && boardStudyId !== 'continue-overview') switchBoardDeck('continue-overview', 0, { silent: true });
        activeVista = '';
        setActiveVistaButton('');
        classroomDriver?.focusEastWall?.();
      }
    }
  ];
  function syncTourBar() {
    const dock = $('hudDock');
    const bar = $('tourBar');
    if (dock) dock.hidden = tourActive;
    if (bar) bar.hidden = !tourActive;
    syncSectionChrome();
    document.body.classList.toggle('has-tour', tourActive && activePresentation === 'classroom');
    diagnostics.tourActive = tourActive;
    diagnostics.tourStep = tourStep;
    if (!tourActive || !bar) return;
    const step = TOUR_STEPS[tourStep] || TOUR_STEPS[0];
    $('tourStepBadge').textContent = step.badge;
    $('tourStepTitle').textContent = step.title;
    $('tourStepHint').textContent = step.hint;
    $('tourPrevBtn').disabled = tourStep === 0;
    $('tourNextBtn').textContent = tourStep === TOUR_STEPS.length - 1 ? '完成并返回本包实作' : '下一步 →';
  }
  function goToTourStep(idx) {
    if (!sectionDecks.size || !explorable || activePresentation !== 'classroom') return false;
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
          includeN40Summary: step.includeN40Summary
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
    else if (easeHome && activePresentation === 'classroom') classroomDriver?.home();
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
  function selectRun(studyId, runId, opts = {}) {
    const study = studyById.get(studyId);
    const run = (study?.runs || []).find(r => r.id === runId || r.label?.toLowerCase() === String(runId).toLowerCase());
    if (!study || !run) return false;
    activeRuns.set(study.id, run.id);
    activePrecisions.set(study.id, run.parameters?.precisions?.[0] ?? null);
    zeroIndices.set(study.id, 1);
    syncCompatSelectors(study.id);
    classroomDriver?.updateModernRun(study, run);
    if (boardStudyId === study.id) switchBoardDeck(study.id, boardPage);
    if (focusOpen && activeItemId) {
      const cur = itemById.get(activeItemId);
      if (cur && (cur.scope === study.id || cur.content?.studyId === study.id)) {
        openItem(cur.id, { tab: opts.tab ?? drawerTab, focusScene: false });
      }
    }
    emitEvent('runchange', { studyId: study.id, runId: run.id, label: run.label });
    emitEvent('statechange', getPublicState());
    return true;
  }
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
    if (!$('vistaPopover')?.hidden && !$('vistaWrap')?.contains(e.target)) setVistaPopoverOpen(false);
  });
  document.querySelectorAll('[data-vista]').forEach(b => b.addEventListener('click', () => {
    setVistaPopoverOpen(false);
    exitTour({ silent: true });
    closeDrawers(false);
    classroomDriver?.focusVista(b.dataset.vista);
  }));
  $('backToOverviewBtn')?.addEventListener('click', () => {
    setVistaPopoverOpen(false);
    goToStation('overview');
  });
  $('cameraReset')?.addEventListener('click', () => { exitTour({ silent: true }); goToStation('overview'); });

  // ── 3D-Core Spatial Index: 5 Stations, Deck Switch, Overview Pins & Cursor Tooltip ──
  const STATION_ORDER = ['overview', 'labs', 'surface-proof', 'media', 'shelf'];
  const STATION_LABELS = {
    overview: '黑板讲义',
    labs: '实验台',
    'surface-proof': '曲面与证明',
    media: '放映幕',
    shelf: '书架与续做'
  };
  const SPATIAL_PINS = [
    { id: 'pin-openai', kind: 'ours', label: 'OpenAI N40 实验仪', pos: [-3.28, 1.42, 4.55], action: () => goToStation('labs') },
    { id: 'pin-legacy-ruler', kind: 'author', label: '旧包 100 零点尺', pos: [-3.42, 1.66, 1.48], action: () => {
      activeStation = 'labs'; userNavigatedAway = true; syncSectionChrome();
      const it = itemById.get('deliverable:experiment:legacy-rh');
      if (it) { classroomDriver?.focusItem(it); openItem(it.id, { mode: 'companion', focusScene: false }); }
    } },
    { id: 'pin-surface', kind: 'author', label: 'ζ(s) 3D 曲面', pos: [0.05, 2.02, 1.47], action: () => goToStation('surface-proof') },
    { id: 'pin-proof', kind: 'author', label: '证明终端 · 5 条 Lean', pos: [3.65, 1.92, 1.47], action: () => {
      activeStation = 'surface-proof'; userNavigatedAway = true; syncSectionChrome();
      const it = itemById.get('deliverable:proof:legacy-rh');
      if (it) { classroomDriver?.focusItem(it); openItem(it.id, { mode: 'companion', focusScene: false }); }
    } }
  ];
  let spatialPinNodes = new Map();
  function initSpatialPins() {
    const wrap = $('spatialPins');
    if (!wrap || spatialPinNodes.size) return;
    for (const pin of SPATIAL_PINS) {
      const b = button(pin.label, wrap, pin.action, 'spatial-pin');
      b.id = pin.id;
      b.dataset.kind = pin.kind;
      spatialPinNodes.set(pin.id, b);
    }
    updateSpatialPins();
  }
  function syncSpatialPinsVisibility() {
    const wrap = $('spatialPins');
    const cue = $('eastWallCue');
    const show = activePresentation === 'classroom'
      && !focusOpen
      && !catalogOpen
      && boardStudyId === 'classroom-story'
      && activeVista === 'overview'
      && !userNavigatedAway
      && (classroomDriver ? classroomDriver.isOverview() : true);
    if (wrap) wrap.classList.toggle('is-hidden', !show);
    if (cue) cue.hidden = !show;
  }
  function updateSpatialPins() {
    if (!classroomDriver || !spatialPinNodes.size) return;
    syncSpatialPinsVisibility();
    const wrap = $('spatialPins');
    if (!wrap || wrap.classList.contains('is-hidden')) return;
    const projected = classroomDriver.projectWorldPoints(SPATIAL_PINS);
    for (const p of projected) {
      const el = spatialPinNodes.get(p.id);
      if (!el) continue;
      if (!p.visible) { el.style.opacity = '0'; el.style.pointerEvents = 'none'; continue; }
      el.style.opacity = '1';
      el.style.pointerEvents = 'auto';
      el.style.left = `${Math.round(p.x)}px`;
      el.style.top = `${Math.round(p.y)}px`;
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
    if (!STATION_ORDER.includes(name)) return false;
    activeStation = name;
    userNavigatedAway = name !== 'overview';
    if (name === 'overview') {
      closeDrawers(false);
      classroomDriver?.focusVista('overview');
      syncSectionChrome();
      return true;
    }
    if (name === 'labs') {
      const target = itemById.get('deliverable:experiment:openai-7-8') || itemById.get('deliverable:experiment:legacy-rh');
      classroomDriver?.focusVista('labs');
      if (target) openItem(target.id, { mode: 'companion', focusScene: false });
    } else if (name === 'surface-proof') {
      const target = itemById.get('deliverable:gallery:legacy-rh') || itemById.get('deliverable:proof:legacy-rh');
      classroomDriver?.focusVista('surface-proof');
      if (target) openItem(target.id, { mode: 'companion', focusScene: false });
    } else if (name === 'media') {
      const target = itemById.get('film:classroom-cut') || itemById.get('film:riemann-zeros-residuals');
      classroomDriver?.focusVista('media');
      if (target) openItem(target.id, { mode: 'companion', focusScene: false });
    } else if (name === 'shelf') {
      classroomDriver?.focusVista('shelf');
      openShelfHub();
    }
    syncSectionChrome();
    return true;
  }
  document.querySelectorAll('[data-station]').forEach(b => b.addEventListener('click', () => goToStation(b.dataset.station)));
  $('eastWallCue')?.addEventListener('click', () => goToStation('media'));
  document.querySelectorAll('[data-deck-switch]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.deckSwitch;
    closeDrawers(false);
    userNavigatedAway = false;
    activeStation = 'overview';
    switchBoardDeck(id, 0);
    classroomDriver?.focusVista('overview');
    syncSectionChrome();
  }));

  // ── Library: one searchable list in four plain groups ──
  function provenanceOf(item) {
    if (!item) return null;
    if (item.kind === 'source-snapshot') return { kind: 'ext', label: '外部声明 · 原包存档' };
    if (item.category === 'deliverable') {
      if (item.scope === 'legacy-rh') return { kind: 'author', label: '原作者' };
      if (item.kind === 'native-film') return { kind: 'ours', label: '本项目影片 · Open-Science 生成' };
      if (item.kind === 'html-video') return { kind: 'ours', label: '本项目影片' };
      if (item.kind === 'experiment') return { kind: 'ours', label: '本包计算' };
      return { kind: 'ours', label: '本项目研究' };
    }
    if (item.kind === 'guide' || item.kind === 'knowledge') return { kind: 'ours', label: '本项目导读' };
    return { kind: 'ext', label: '外部资料' };
  }
  function libraryGroupOf(item) {
    if (item.category === 'deliverable') return ['html-video', 'native-film'].includes(item.kind) ? 'film' : 'research';
    if (item.kind === 'source-snapshot' || String(item.id).startsWith('reference:source:') || ['kb:sources', 'kb:claims', 'kb:source-guide'].includes(item.id)) return 'archive';
    return 'reading';
  }
  const LIBRARY_GROUPS = [
    { key: 'research', title: '研究' },
    { key: 'film', title: '影片' },
    { key: 'reading', title: '读物与续做' },
    { key: 'archive', title: '原始档案与来源' }
  ];
  function renderCatalogDirectory() {
    const body = $('dirBody');
    body.replaceChildren();
    const q = dirQuery.trim().toLowerCase();
    const match = item => !q || `${item.title} ${item.subtitle || ''} ${item.summary || ''} ${KIND_LABELS[item.kind] || ''} ${(item.meta?.tags || []).join(' ')} ${(item.meta?.authors || []).join(' ')}`.toLowerCase().includes(q);
    const visible = allItems.filter(match);
    $('dirSummary').textContent = q ? `找到 ${visible.length} 项` : `这个包里的全部内容，共 ${allItems.length} 项`;
    if (!visible.length) { add('p', '没有匹配的条目。', body, 'muted'); return; }
    for (const group of LIBRARY_GROUPS) {
      const groupItems = visible.filter(item => libraryGroupOf(item) === group.key);
      if (!groupItems.length) continue;
      const wrap = add('div', null, body, 'dir-group');
      const head = add('div', null, wrap, 'dir-group-title');
      add('span', group.title, head);
      add('span', `${groupItems.length} 项`, head);
      const list = add('div', null, wrap, 'dir-list');
      for (const item of groupItems) {
        const b = button('', list, () => {
          if (activePresentation === 'classroom') {
            userNavigatedAway = true;
            if (item.kind === 'study-narrative') switchBoardDeck(item.content.studyId, 0);
            classroomDriver?.focusItem(item);
            openItem(item.id, { mode: ['proof-reader'].includes(item.kind) ? 'theater' : 'companion', focusScene: false });
          } else {
            openItem(item.id, { mode: 'theater', focusScene: false });
          }
        }, 'dir-item');
        b.setAttribute('aria-current', String(item.id === activeItemId));
        const top = add('div', null, b, 'dir-item-top');
        add('strong', item.title, top);
        const badgeWrap = add('span', null, top);
        badgeWrap.style.cssText = 'display:inline-flex;gap:4px;flex-wrap:wrap;flex:none';
        const prov = provenanceOf(item);
        if (prov) { const p = add('span', prov.label, badgeWrap, 'drawer-prov'); p.dataset.kind = prov.kind; }
        if (item.content?.access === 'external-link') add('span', '需联网', badgeWrap, 'badge is-network');
        if (item.subtitle || item.summary) add('small', item.subtitle || item.summary, b);
      }
    }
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
      if (activePresentation === 'classroom') classroomDriver?.focusItem(primaryGuide);
      openItem(primaryGuide.id, { theater: false, introWidget: null });
    });
  }
  $('brandPill').addEventListener('click', () => {
    if (activePresentation === 'classroom') goToStation('overview');
    else { closeDrawers(false); activatePresentation('classroom'); }
  });
  $('catalogToggle').addEventListener('click', () => catalogOpen ? closeDrawers(false) : openCatalogDrawer());
  $('closeCatalog').addEventListener('click', () => closeDrawers(false));
  $('closeFocus').addEventListener('click', () => closeDrawers(false));
  $('drawerBackdrop').addEventListener('click', () => closeDrawers(false));
  $('dirSearch').addEventListener('input', e => { dirQuery = e.target.value; renderCatalogDirectory(); });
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
    if (cur && (drawerTab === 'process' || cur.kind === 'gallery')) renderFocusBody();
  });

  // ── Unified 2-Layer Focus Surface (Right Companion Card OR Centered Theater Stage) ──
  function setCardHeader({ provKind, provLabel, title, subtitle = '', external = false }) {
    const badges = $('drawerBadges');
    badges.replaceChildren();
    if (provKind && provLabel) {
      const p = add('span', provLabel, badges, 'drawer-prov');
      p.dataset.kind = provKind;
    }
    if (external) add('span', '需联网', badges, 'badge is-network');
    $('drawerTitle').textContent = title;
    $('drawerSubtitle').textContent = subtitle;
    $('drawerSubtitle').hidden = !subtitle;
    $('drawerTierBar').hidden = true;
  }
  function appendEvidenceFold(parent, { label = '查看证据、数据与原件', open = false, build }) {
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
  function appendResourceMeta(parent, resourceId, run = null, extraRows = []) {
    const r = resourceId ? resourceMeta(resourceId) : null;
    const dl = add('dl', null, parent, 'cc-meta-kv');
    const rows = [
      ...extraRows,
      r ? ['文件', (run?.key && (r.storagePaths || []).find(p => p.includes(`/${run.key}/`))) || r.storagePath || r.path] : null,
      r?.sha256 ? ['SHA-256', r.sha256] : null
    ].filter(Boolean);
    for (const [k, v] of rows) {
      add('dt', k, dl);
      add('dd', v, dl, (k === '文件' || k === 'SHA-256') ? 'is-mono' : '');
    }
    return r;
  }
  function appendStepNav(parent, { prevLabel, onPrev, counter, nextLabel, onNext }) {
    const nav = add('div', null, parent, 'cc-step-nav');
    const prevBtn = button(prevLabel || '← 上一站', nav, () => onPrev?.());
    prevBtn.disabled = !onPrev;
    add('span', counter || '', nav);
    const nextBtn = button(nextLabel || '下一站 →', nav, () => onNext?.());
    nextBtn.disabled = !onNext;
    return nav;
  }
  function appendStationNav(parent, stationKey) {
    const idx = STATION_ORDER.indexOf(stationKey);
    if (idx < 0) return;
    const prevKey = idx > 0 ? STATION_ORDER[idx - 1] : null;
    const nextKey = idx < STATION_ORDER.length - 1 ? STATION_ORDER[idx + 1] : null;
    appendStepNav(parent, {
      prevLabel: prevKey ? `← ${STATION_LABELS[prevKey]}` : '已是第一站',
      onPrev: prevKey ? () => goToStation(prevKey) : null,
      counter: `${idx + 1} / ${STATION_ORDER.length}`,
      nextLabel: nextKey ? `${STATION_LABELS[nextKey]} →` : '回到黑板全景',
      onNext: () => goToStation(nextKey || 'overview')
    });
  }
  function precisionContext() {
    const study = data.studies.find(s => s.kind === 'zero-precision') || null;
    const runs = (study?.runs || []).slice().sort((a, b) => (a.parameters?.n ?? 0) - (b.parameters?.n ?? 0));
    const summaries = storyApi?.summarizeRun ? runs.map(storyApi.summarizeRun) : [];
    const latestRun = runs[runs.length - 1] || null;
    const latest = summaries[summaries.length - 1] || null;
    const pickSuffix = (run, suffix) => (run?.evidenceIds || []).find(rid => {
      const r = resourceMeta(rid);
      return r && (r.paths || [r.path]).some(p => String(p).endsWith(suffix));
    }) || null;
    const scriptId = pickSuffix(latestRun, 'code/run_zero_precision.py');
    const reportId = pickSuffix(latestRun, 'run-report.md');
    const r = scriptId ? resourceMeta(scriptId) : null;
    const scriptPath = r ? ((latestRun?.key && (r.storagePaths || []).find(p => p.includes(`/${latestRun.key}/`))) || r.storagePath || r.path) : 'run_zero_precision.py';
    return { study, runs, summaries, latestRun, latest, scriptId, reportId, scriptPath };
  }

  function openStoryBoard(chapterId) {
    const chapters = classroomStoryDeck.chapters;
    const idx = chapters.findIndex(c => c.id === chapterId);
    if (idx < 0) return false;
    const ch = chapters[idx];
    if (ch.id === 'story:precision') {
      goToStation('labs');
      return true;
    }
    activeCompanionMode = 'story-board';
    activeStoryChapterId = ch.id;
    activeItemId = null;
    theaterMode = false;
    catalogOpen = false;
    focusOpen = true;
    userNavigatedAway = true;
    diagnostics.activeItemId = null;
    if (activePresentation === 'classroom') {
      if (ch.id === 'story:continue') classroomDriver?.focusVista('shelf');
      else classroomDriver?.focusBoard(ch.id);
    }
    const provMap = {
      'story:strip': ['ext', '标准表述'],
      'story:seven-eighths': ['ext', '外部声明'],
      'story:legacy': ['author', '原作者'],
      'story:limits': ['ours', '本包局限'],
      'story:continue': ['ours', '续做指引']
    };
    const [provKind, provLabel] = provMap[ch.id] || ['ours', '本包'];
    setCardHeader({ provKind, provLabel, title: ch.title, subtitle: ch.eyebrow });
    syncSurfaceLayout();
    const body = $('drawerBody');
    body.replaceChildren();
    body.scrollTop = 0;
    const ctx = precisionContext();

    if (ch.id === 'story:strip') {
      add('p', '把黎曼 ζ 函数的非平凡零点画在复平面上。黎曼猜想断言：它们全部落在实部等于 1/2 的直线上。', body, 'cc-lead');
      if (storyApi?.buildCriticalStripWidget) {
        const w = storyApi.buildCriticalStripWidget({ latest: ctx.latest, compact: true, startFilled: false });
        body.append(w.element);
        requestAnimationFrame(() => w.animate());
      }
      appendEvidenceFold(body, {
        build: ev => {
          appendResourceMeta(ev, itemById.get('kb:sources')?.content?.resourceId, null, [
            ['依据', '千禧年大奖难题官方问题陈述（E. Bombieri · Clay 数学研究所，2000）'],
            ['局限', '图中零点由 zetazero 在 1/2 线上算出，不能当作验证证据']
          ]);
          const acts = add('div', null, ev, 'cc-actions');
          if (itemById.has('lit:bombieri-clay-2000')) button('查看 Clay 官方文献', acts, () => openItem('lit:bombieri-clay-2000'));
        }
      });
    } else if (ch.id === 'story:seven-eighths') {
      add('p', '2026 年 OpenAI/math 稿件声称：在实部大于 7/8 的开半平面内没有零点（7/8 这条线本身不在结论之内）。', body, 'cc-lead');
      const card = add('div', null, body, 'cc-gap-card');
      add('div', '临界带 0 < Re(s) < 1 对比', card, 'cc-curated-title');
      const bar = add('div', null, card, 'cc-gap-bar');
      add('div', '管不到', bar, 'cc-gap-mid');
      add('div', '', bar, 'cc-gap-free');
      add('div', '', bar, 'cc-gap-half');
      add('div', '', bar, 'cc-gap-78');
      const ticks = add('div', null, card, 'cc-gap-ticks');
      add('span', '0', ticks, 'is-0');
      add('span', '1/2', ticks, 'is-half');
      add('span', '7/8', ticks, 'is-78');
      add('span', '1', ticks, 'is-1');
      add('p', '1/2 到 7/8 之间管不到，那一段要靠黎曼猜想本身回答。不要把它说成“完成了 87.5%”。', body, 'cc-take');
      appendEvidenceFold(body, {
        build: ev => {
          appendResourceMeta(ev, itemById.get('kb:source-guide')?.content?.resourceId, null, [
            ['依据', '固定提交 OpenAI/math Family 003 稿件 Theorem 1.1 阅读记录'],
            ['状态', '外部声明，本项目没有复核其证明']
          ]);
          const acts = add('div', null, ev, 'cc-actions');
          if (itemById.has('kb:source-guide')) button('读来源导读全文', acts, () => openItem('kb:source-guide', { mode: 'theater' }));
        }
      });
    } else if (ch.id === 'story:legacy') {
      add('p', '旧包由原作者在 2026-11-23 完成：6 章英文讲义、21 幅图、100 零点标尺、ζ(s) 曲面与 5 条 Lean（让计算机检查证明的语言）声明阅读记录。', body, 'cc-lead');
      add('p', '旧包讨论的是 Alpöge 声称证明了完整 RH 的论证，以及 Lean 社区验证声明。这是外部声明：本项目没有复核，也不据此判断 RH 是否已被证明。', body, 'cc-take');
      const acts = add('div', null, body, 'cc-actions');
      button('翻到旧包原版 6 块英文黑板', acts, () => {
        closeDrawers(false);
        userNavigatedAway = false;
        activeStation = 'overview';
        switchBoardDeck('legacy-rh', 0);
        classroomDriver?.focusVista('overview');
      }, 'primary');
      if (itemById.has('deliverable:gallery:legacy-rh')) button('看 21 幅图', acts, () => goToStation('surface-proof'));
      if (itemById.has('deliverable:proof:legacy-rh')) button('读 5 条 Lean 声明', acts, () => openItem('deliverable:proof:legacy-rh', { mode: 'theater' }));
      appendEvidenceFold(body, {
        build: ev => {
          appendResourceMeta(ev, itemById.get('reference:source:legacy-rh:source:1')?.content?.resourceId, null, [
            ['来源', '旧原生包历史快照（2026-11-23）'],
            ['边界', '其中的“本地审计”指原作者当时记录，本项目未重跑']
          ]);
        }
      });
    } else if (ch.id === 'story:limits') {
      add('p', '这次计算在 1/2 线上算出了几十个零点，把精度从 30 位提到 60 位，让代回 ζ 的剩余值缩小了约 30 个数量级。', body, 'cc-lead');
      add('p', '这说明计算更准，不证明定理。', body, 'cc-take');
      add('p', '因为 zetazero 本来就在 1/2 线上构造零点，而且只算了有限个；7/8 边界来自稿件，不是从样本推出的。', body, 'cc-body');
      appendEvidenceFold(body, {
        build: ev => {
          appendResourceMeta(ev, ctx.reportId, ctx.latestRun, [
            ['依据', '运行报告“局限”一节'],
            ['证明检查', '本地未执行 Lean / Comparator']
          ]);
          if (ctx.reportId) {
            const box = add('pre', '正在读取运行报告…', ev, 'st-ev-pre');
            applyTextResource(ctx.reportId, box, text => { box.textContent = text; }, () => { box.textContent = '无法读取运行报告。'; });
          }
        }
      });
    } else if (ch.id === 'story:continue') {
      add('p', '页面上的滑块只是浏览已有结果。只有在 Open-Science 的 Fork 副本里真正运行，才算一次新的研究。', body, 'cc-lead');
      if (storyApi?.buildForkCommandWidget) {
        const fw = storyApi.buildForkCommandWidget({
          latest: ctx.latest,
          latestRun: ctx.latestRun,
          scriptPath: ctx.scriptPath,
          compact: true,
          onViewScript: () => openEvidenceScript(ctx)
        });
        body.append(fw.element);
      }
      appendEvidenceFold(body, {
        build: ev => {
          appendResourceMeta(ev, ctx.scriptId, ctx.latestRun, [['说明', '脚本是本包实际运行过的代码快照']]);
          const acts = add('div', null, ev, 'cc-actions');
          if (itemById.has('guide:interactive-research')) button('读续做指引全文', acts, () => openItem('guide:interactive-research', { mode: 'theater' }));
          if (itemById.has('kb:questions')) button('还能研究什么', acts, () => openItem('kb:questions', { mode: 'theater' }));
        }
      });
    }

    const prevCh = idx > 0 ? chapters[idx - 1] : null;
    const nextCh = idx < chapters.length - 1 ? chapters[idx + 1] : null;
    appendStepNav(body, {
      prevLabel: prevCh ? `← ${String(idx).padStart(2, '0')} 板` : '已是首板',
      onPrev: prevCh ? () => openStoryBoard(prevCh.id) : null,
      counter: `${idx + 1} / ${chapters.length}`,
      nextLabel: nextCh ? `${String(idx + 2).padStart(2, '0')} 板 →` : '看书架与续做 →',
      onNext: nextCh ? () => openStoryBoard(nextCh.id) : () => goToStation('shelf')
    });
    syncSectionChrome();
    emitEvent('statechange', getPublicState());
    return true;
  }

  function openEvidenceScript(ctx) {
    if (!ctx?.scriptId) return;
    activeCompanionMode = 'story-board';
    activeItemId = null;
    focusOpen = true;
    theaterMode = true;
    setCardHeader({ provKind: 'ours', provLabel: '本包计算', title: 'run_zero_precision.py', subtitle: '实际运行保存的脚本快照' });
    syncSurfaceLayout();
    const body = $('drawerBody');
    body.replaceChildren();
    const pre = add('pre', '正在读取脚本…', body, 'st-ev-pre');
    applyTextResource(ctx.scriptId, pre, text => { pre.textContent = text; }, () => { pre.textContent = '无法读取脚本。'; });
  }

  function openShelfHub() {
    activeCompanionMode = 'shelf-hub';
    activeStoryChapterId = null;
    activeItemId = null;
    theaterMode = false;
    catalogOpen = false;
    focusOpen = true;
    activeStation = 'shelf';
    userNavigatedAway = true;
    diagnostics.activeItemId = null;
    setCardHeader({ provKind: 'ours', provLabel: '续做与阅读', title: '东墙书架与续做', subtitle: 'Fork 改一个数，或选一本入门读物' });
    syncSurfaceLayout();
    const body = $('drawerBody');
    body.replaceChildren();
    body.scrollTop = 0;
    const ctx = precisionContext();

    if (storyApi?.buildForkCommandWidget) {
      const fw = storyApi.buildForkCommandWidget({
        latest: ctx.latest,
        latestRun: ctx.latestRun,
        scriptPath: ctx.scriptPath,
        compact: true,
        onViewScript: () => openEvidenceScript(ctx)
      });
      body.append(fw.element);
    }

    const addGroup = (title, ids) => {
      const listItems = ids.map(id => itemById.get(id)).filter(Boolean);
      if (!listItems.length) return;
      const g = add('div', null, body, 'cc-curated-group');
      add('div', title, g, 'cc-curated-title');
      const list = add('div', null, g, 'cc-curated-list');
      for (const it of listItems) {
        const b = button('', list, () => openItem(it.id, { mode: 'theater', focusScene: false }), 'cc-curated-item');
        add('strong', it.title, b);
        if (it.subtitle) add('small', it.subtitle, b);
      }
    };
    addGroup('入门指引（离线可读）', ['guide:beginner-start', 'guide:interactive-research', 'guide:starter-templates']);
    addGroup('精选书课与一手论文（外链需联网）', ['course:3b1b-zeta-analytic', 'book:du-sautoy-music-of-the-primes', 'lit:bombieri-clay-2000', 'lit:openai-quasi-rh-2026']);

    const acts = add('div', null, body, 'cc-actions');
    button(`在资料库查看全部 ${allItems.length} 项 →`, acts, () => openCatalogDrawer());
    appendStationNav(body, 'shelf');
    syncSectionChrome();
    emitEvent('statechange', getPublicState());
  }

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
    if (activePresentation === 'editorial' || activePresentation === 'story') return true;
    if (tab === 'process') return false;
    // Cinema videos, 5-theorem reader & shelf items open cleanly; inside 3D classroom,
    // experiments/surface/proof summary/east-wall screening stay in companion mode beside the 3D scene!
    return false;
  }

  function openItem(itemId, opts = {}) {
    const item = itemById.get(itemId);
    if (!item) return false;
    if (!tourTransitioning) exitTour({ silent: true });
    const switchedItem = activeItemId !== item.id;
    activeItemId = item.id;
    activeCompanionMode = 'item';
    activeStoryChapterId = null;
    activeIntroWidget = opts.introWidget ?? null;
    activeIntroN40Summary = Boolean(opts.includeN40Summary);
    diagnostics.activeItemId = item.id;
    drawerTab = item.category === 'deliverable' && opts.tab === 'process' ? 'process' : 'content';
    diagnostics.drawerTab = drawerTab;

    if (switchedItem) {
      precisionSubTab = 'lab';
      legacySubTab = 'zeros';
      proofSubTab = 'reader';
    }
    if (item.category === 'reference' && refShelfFilter !== 'all' && item.kind !== refShelfFilter) {
      refShelfFilter = 'all';
    }
    if (opts.chapterId) activeChapterId = opts.chapterId;
    else if (item.kind === 'study-narrative') {
      const s = studyById.get(item.content.studyId);
      if (s && !s.chapters.some(c => c.id === activeChapterId)) activeChapterId = s.chapters[0]?.id ?? null;
    }
    if (item.content?.studyId) syncCompatSelectors(item.content.studyId);

    const requestedTheater = typeof opts.mode === 'string'
      ? (opts.mode === 'theater' ? true : opts.mode === 'companion' ? false : undefined)
      : opts.theater;
    theaterMode = requestedTheater ?? defaultTheaterForItem(item, drawerTab);
    catalogOpen = false;
    focusOpen = true;
    userNavigatedAway = true;

    if (activePresentation === 'classroom' && opts.focusScene === true) {
      if (item.kind === 'study-narrative') {
        const s = studyById.get(item.content.studyId);
        const chIdx = Math.max(0, (s?.chapters || []).findIndex(c => c.id === activeChapterId));
        const targetPage = Math.floor(chIdx / 6);
        if (boardStudyId !== item.content.studyId || boardPage !== targetPage) {
          boardStudyId = item.content.studyId;
          boardPage = targetPage;
          renderBoardControls();
          classroomDriver?.setBoardDeck(s, currentRun(s.id), s.chapters.slice(boardPage * 6, boardPage * 6 + 6));
        }
        if (activeChapterId) classroomDriver?.focusBoard(activeChapterId);
        else classroomDriver?.focusItem(item);
      } else {
        classroomDriver?.focusItem(item);
      }
    }

    const prov = provenanceOf(item);
    setCardHeader({
      provKind: prov?.kind,
      provLabel: prov?.label,
      title: item.title,
      subtitle: item.subtitle || '',
      external: item.content?.access === 'external-link'
    });

    syncSurfaceLayout();
    setDrawerTab(drawerTab);
    emitEvent('itemopen', { itemId: item.id, tab: drawerTab, mode: theaterMode ? 'theater' : 'companion' });
    return true;
  }

  // ── Deliverable Outcome Viewers (Clean, Focused Sub-Tabs — Zero Endless Walls!) ──
  function renderStudyNarrativeContent(item, parent) {
    const study = studyById.get(item.content.studyId);
    if (!study) return;
    const run = currentRun(study.id);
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
      if (activePresentation === 'classroom') {
        const page = Math.floor(nextIdx / 6);
        if (boardStudyId !== study.id || boardPage !== page) switchBoardDeck(study.id, page);
        classroomDriver?.focusBoard(target.id);
      }
      renderFocusBody();
    };

    // Compact single-row chapter navigator
    const nav = add('div', null, parent, 'compact-nav');
    const prev = button('←', nav, () => jumpToChapter(idx - 1));
    prev.disabled = idx === 0; prev.title = '上一块黑板';
    const sel = add('select', null, nav);
    chapters.forEach((c, i) => {
      const sub = chapterSub(c);
      option(`${String(i + 1).padStart(2, '0')} · ${c.title}${sub ? '（' + sub + '）' : ''}`, c.id, sel);
    });
    sel.value = chapter.id;
    sel.addEventListener('change', () => jumpToChapter(chapters.findIndex(c => c.id === sel.value)));
    const next = button('→', nav, () => jumpToChapter(idx + 1));
    next.disabled = idx === chapters.length - 1; next.title = '下一块黑板';

    add('div', chapter.eyebrow || study.title, parent, 'eyebrow');
    add('h2', chapter.title, parent);
    const sub = chapterSub(chapter);
    if (sub) add('p', sub, parent, 'muted');
    add('p', chapter.body, parent);

    const wBox = add('div', null, parent, 'widget');
    renderChapterWidget(study, run, chapter, wBox);

    const actions = add('div', null, parent, 'actions');
    if (study.kind === 'legacy') {
      const gal = catalog.deliverables.find(d => d.kind === 'gallery' && d.scope === study.id);
      const prf = catalog.deliverables.find(d => d.kind === 'proof-reader' && d.scope === study.id);
      if (gal) button('查看关联图集', actions, () => { figureFilterChapter = chapter.id; allFiguresChecked = false; classroomDriver?.focusItem(gal); openItem(gal.id); });
      if (prf && (chapter.widget === 'proof' || chapter.widget === 'chain')) {
        button('打开五条声明阅读器', actions, () => openItem(prf.id, { theater: true }), 'primary');
      }
    } else if (study.kind === 'zero-precision') {
      const exp = catalog.deliverables.find(d => d.kind === 'experiment' && d.scope === study.id);
      if (exp) button('走近 N40 实验仪台', actions, () => { classroomDriver?.focusItem(exp); openItem(exp.id); }, 'primary');
    }
    if (activePresentation === 'classroom') {
      button('重播黑板', actions, () => classroomDriver?.replayBoard(chapter.id));
    }

    const foot = add('div', null, parent, 'compact-foot-nav');
    const bPrev = button(idx > 0 ? `← ${String(idx).padStart(2, '0')} 上一板` : '已是首板', foot, () => jumpToChapter(idx - 1));
    bPrev.disabled = idx === 0;
    const bNext = button(idx < chapters.length - 1 ? `下一板 ${String(idx + 2).padStart(2, '0')} →` : '已是末板', foot, () => jumpToChapter(idx + 1));
    bNext.disabled = idx === chapters.length - 1;
  }

  function renderChapterWidget(study, run, chapter, parent) {
    const kind = chapter.widget;
    if (kind === 'zeros' || kind === 'precision') {
      const legacy = study.legacyData?.zeros;
      const rows = run?.rows || [];
      const count = run?.parameters?.n || legacy?.length || 0;
      if (!count) return;
      let idx = Math.min(count, Math.max(1, zeroIndices.get(study.id) || 1));
      let prec = activePrecisions.get(study.id) ?? run?.parameters?.precisions?.[0] ?? null;
      if (run?.parameters?.precisions?.length) {
        const l = add('label', '求根精度', parent); l.htmlFor = 'rootPrecision';
        const sel = add('select', null, parent); sel.id = 'rootPrecision';
        for (const d of run.parameters.precisions) option(`${d} 位求根`, d, sel);
        sel.value = prec;
        sel.addEventListener('change', () => { prec = Number(sel.value); activePrecisions.set(study.id, prec); paint(); });
      }
      rangeControl('zeroIndex', `选择已记录零点（1 – ${count}）`, count, idx, parent, n => {
        idx = n; zeroIndices.set(study.id, n); paint();
        classroomDriver?.selectZero(study.id, n, false);
      }, 1);
      const val = add('p', null, parent, 'metric'); val.id = 'zeroValue';
      const chart = miniChart(parent, 'zeroPlot', '记录的零点索引与高度');
      function paint() {
        const r = run ? rows.find(x => x.index === idx && x.rootDps === prec) : null;
        const z = legacy?.find(x => Number(x[0]) === idx);
        val.textContent = r
          ? `#${r.index} · Im(ρ) = ${r.height}\n80 位重评估 |ζ(ρ)| = ${r.evaluationResidual}\n求根 ${r.rootDps} dps · 重评估 ${r.evaluationDps} dps`
          : z ? `#${z[0]} · Im(ρ) = ${z[1]}` : '无记录';
        chart(run ? rows.filter(x => x.rootDps === prec).sort((a, b) => a.index - b.index).map(x => [x.index, x.height]) : legacy, idx - 1);
      }
      paint();
      if (kind === 'precision' && run) {
        for (const d of run.parameters.precisions || []) {
          const rs = rows.filter(x => x.rootDps === d).map(x => Number(x.evaluationResidual));
          add('p', `${d} 位求根 · 最大 80 位重评估残差 ${Math.max(...rs).toExponential(4)}`, parent, 'metric');
        }
      }
      add('p', '拖动滑块将同步移动左侧 3D 零点仪游标（仅读取已保存数据，不执行新求根）。', parent, 'muted');
    } else if (kind === 'primes') {
      const vals = study.legacyData?.primes || [];
      if (!vals.length) return;
      const out = add('p', null, parent, 'metric'); out.id = 'primeValue';
      const chart = miniChart(parent, 'primePlot', '历史素数计数记录');
      const paint = i => {
        const p = vals[i];
        out.textContent = `x = ${Number(p[0]).toLocaleString()} · π(x) = ${Number(p[1]).toLocaleString()}`;
        chart(vals.map(v => [Math.log10(Number(v[0])), v[1]]), i);
      };
      rangeControl('primeIndex', '历史素数计数上界', vals.length - 1, vals.length - 1, parent, paint);
      paint(vals.length - 1);
    } else if (kind === 'surface') {
      add('p', '原研究 ζ(s) 网格：49 个实部 × 131 个高度；σ ∈ [0, 1]，t ∈ [10, 36]。', parent, 'metric');
      const b = button('旋转左侧 3D ζ 曲面模型', parent, () => classroomDriver?.rotateSurface(), 'primary');
      b.id = 'rotateSurface';
      b.disabled = activePresentation !== 'classroom';
    } else if (kind === 'chain') {
      const out = add('p', null, parent, 'metric'); out.id = 'chainValue';
      const paint = m => { out.textContent = `m = ${m} · X/m + m = ${(10000 / m + m).toFixed(2)} · X = 10,000`; };
      rangeControl('chainLength', '链长 m · 原阅读平衡演示', 500, 100, parent, paint, 20);
      paint(100);
    }
  }

  function renderLegacyExperimentContent(item, parent) {
    const study = studyById.get(item.content.studyId);
    if (!study) return;
    add('p', '原作者 2026-11-23 的历史记录：前 100 个临界线零点高度与素数计数。拖动滑块同步移动左侧旧桌上的游标。', parent, 'cc-lead');
    const w = add('div', null, parent, 'widget');
    renderChapterWidget(study, null, { widget: 'zeros' }, w);
    const acts = add('div', null, parent, 'cc-actions');
    const modern = itemById.get('deliverable:experiment:openai-7-8');
    if (modern) button('看前排 OpenAI N40 实验仪 →', acts, () => goToStation('labs'));
    appendEvidenceFold(parent, {
      label: `查看素数计数、完整 ${study.legacyData?.zeros?.length ?? 0} 行数据表与来源`,
      build: ev => {
        const pw = add('div', null, ev, 'widget');
        renderChapterWidget(study, null, { widget: 'primes' }, pw);
        renderZeroTable(study, null, ev);
        renderDeliverableProcess(item, ev);
      }
    });
    appendStationNav(parent, 'labs');
  }

  function renderPrecisionExperimentContent(item, parent) {
    const study = studyById.get(item.content.studyId);
    const ctx = precisionContext();
    if (!study || !ctx.runs.length) return;
    const curRun = currentRun(study.id) || ctx.latestRun;
    const initRunIdx = Math.max(0, ctx.runs.findIndex(r => r.id === curRun?.id));
    const initZero = zeroIndices.get(study.id) || 1;
    const resultLine = add('p', '', parent, 'cc-take');
    const updateLine = sm => {
      if (!sm || !storyApi?.formatSci) return;
      resultLine.textContent = `精度翻倍后，把零点代回 ζ 的最大剩余值从约 ${storyApi.formatSci(sm.maxByPrecision[sm.low]).order} 降到约 ${storyApi.formatSci(sm.maxByPrecision[sm.high]).order}。这说明计算更准，不证明定理。`;
    };
    if (storyApi?.buildPrecisionLadderWidget) {
      const widget = storyApi.buildPrecisionLadderWidget({
        summaries: ctx.summaries,
        initialRunIndex: initRunIdx,
        initialZeroIndex: initZero,
        compact: true,
        onResultLine: updateLine,
        onRunChange: sm => {
          const targetRun = ctx.runs.find(r => r.id === sm.id);
          if (targetRun) {
            activeRuns.set(study.id, targetRun.id);
            classroomDriver?.updateModernRun(study, targetRun);
            emitEvent('statechange', getPublicState());
          }
        },
        onZeroChange: index => {
          zeroIndices.set(study.id, index);
          classroomDriver?.selectZero(study.id, index, false);
        }
      });
      parent.append(widget.element);
    } else {
      const w = add('div', null, parent, 'widget');
      renderChapterWidget(study, curRun, { widget: 'precision' }, w);
    }
    const acts = add('div', null, parent, 'cc-actions');
    const legacyExp = itemById.get('deliverable:experiment:legacy-rh');
    if (legacyExp) button('看后排旧包 100 零点尺 →', acts, () => {
      classroomDriver?.focusItem(legacyExp);
      openItem(legacyExp.id, { mode: 'companion', focusScene: false });
    });
    if (activePresentation === 'classroom') {
      button('看 OpenAI 6 块专题黑板', acts, () => {
        closeDrawers(false);
        userNavigatedAway = false;
        activeStation = 'overview';
        switchBoardDeck(study.id, 0);
        classroomDriver?.focusVista('overview');
      });
    }
    appendEvidenceFold(parent, {
      label: `查看实算图表、完整 ${curRun?.rows?.length ?? 80} 行数据表与源码`,
      build: ev => {
        const activeR = currentRun(study.id) || curRun;
        for (const f of activeR?.figures || []) {
          const card = add('article', null, ev, 'figure-card');
          add('h4', f.title, card);
          const img = add('img', null, card);
          img.alt = f.title;
          applyImageResource(img, f.resourceId);
        }
        if (activeR) renderZeroTable(study, activeR, ev);
        renderDeliverableProcess(item, ev);
      }
    });
    appendStationNav(parent, 'labs');
  }

  function renderZeroTable(study, run, parent) {
    const rows = run?.rows || study.legacyData?.zeros || [];
    if (!rows.length) return;
    const wrap = add('div', null, parent, 'table-wrap');
    const table = add('table', null, wrap);
    add('caption', run
      ? `${study.title} · ${run.label} · ${run.id} · ${rows.length} 行（原样读取，不证明 RH 或 7/8 定理）`
      : `原作者历史记录 · ${rows.length} 个零点`, table);
    const head = add('thead', null, table), tr = add('tr', null, head);
    const headers = run
      ? ['索引', '求根精度', '重评估精度', 'Im(ρ) · 保存的小数', '工作精度残差', '重评估残差']
      : ['索引', '原研究保存的零点高度'];
    headers.forEach(h => add('th', h, tr));
    const body = add('tbody', null, table);
    for (const row of rows) {
      const rtr = add('tr', null, body);
      const vals = run ? ['index', 'rootDps', 'evaluationDps', 'height', 'workingResidual', 'evaluationResidual'].map(k => row[k]) : row;
      vals.forEach(v => add('td', v, rtr));
    }
  }

  function renderGalleryContent(item, parent) {
    const study = studyById.get(item.content.studyId);
    if (!study) return;

    const topActs = add('div', null, parent, 'cc-actions');
    topActs.style.marginTop = '0';
    if (item.content.hasSurfaceModel && activePresentation === 'classroom') {
      const rot = button('↻ 旋转左侧 3D ζ 曲面', topActs, () => classroomDriver?.rotateSurface(), 'primary');
      rot.id = 'rotateSurface';
      rot.disabled = theaterMode;
    }
    const proofItem = itemById.get('deliverable:proof:legacy-rh');
    if (proofItem && !theaterMode) button('读 5 条 Lean 声明 →', topActs, () => {
      classroomDriver?.focusItem(proofItem);
      openItem(proofItem.id, { mode: 'companion', focusScene: false });
    });

    const filterRow = add('div', null, parent, 'actions');
    filterRow.style.margin = '6px 0 10px';
    const sel = add('select', null, filterRow);
    option('全部章节', '', sel);
    for (const c of study.chapters) option(c.title, c.id, sel);
    sel.value = figureFilterChapter;
    sel.disabled = allFiguresChecked;
    sel.addEventListener('change', () => { figureFilterChapter = sel.value; selectedFigureId = null; renderFocusBody(); });

    const lbl = add('label', null, filterRow, 'muted');
    lbl.style.display = 'inline-flex'; lbl.style.alignItems = 'center'; lbl.style.gap = '6px';
    const chk = add('input', null, lbl); chk.type = 'checkbox'; chk.checked = allFiguresChecked;
    lbl.append('含 OpenAI 实算图');
    chk.addEventListener('change', () => { allFiguresChecked = chk.checked; selectedFigureId = null; renderFocusBody(); });

    const entries = allFiguresChecked
      ? data.studies.flatMap(s => [
          ...(s.figures || []).map(f => ({ f, s, r: null })),
          ...(s.runs || []).flatMap(r => (r.figures || []).map(f => ({ f, s, r })))
        ])
      : (study.figures || []).map(f => ({ f, s: study, r: null }));
    const filtered = allFiguresChecked || !figureFilterChapter
      ? entries
      : entries.filter(e => e.f.chapterId === figureFilterChapter || (study.chapters.find(c => c.id === figureFilterChapter)?.figureIds || []).includes(e.f.id));

    let fIdx = filtered.findIndex(e => e.f.id === selectedFigureId);
    if (fIdx < 0) fIdx = 0;
    const active = filtered[fIdx];

    if (theaterMode) {
      // Wide Theater view: two-column gallery browser
      const split = add('div', null, parent, 'gallery-split');
      const list = add('div', null, split, 'list-col');
      for (const e of filtered) {
        const b = button(e.f.title, list, () => { selectedFigureId = e.f.id; renderFocusBody(); });
        b.setAttribute('aria-pressed', String(active && e.f.id === active.f.id));
      }
      const viewBox = add('div', null, split);
      if (active) renderSingleFigureCard(active, viewBox);
    } else {
      // Companion view: compact dropdown + prev/next right beside the live 3D ζ surface!
      if (filtered.length) {
        const nav = add('div', null, parent, 'compact-nav');
        const p = button('←', nav, () => { selectedFigureId = filtered[Math.max(0, fIdx - 1)].f.id; renderFocusBody(); });
        p.disabled = fIdx === 0;
        const figSel = add('select', null, nav);
        filtered.forEach((e, i) => option(`${i + 1}/${filtered.length} · ${e.f.title}`, e.f.id, figSel));
        figSel.value = active.f.id;
        figSel.addEventListener('change', () => { selectedFigureId = figSel.value; renderFocusBody(); });
        const n = button('→', nav, () => { selectedFigureId = filtered[Math.min(filtered.length - 1, fIdx + 1)].f.id; renderFocusBody(); });
        n.disabled = fIdx === filtered.length - 1;
        renderSingleFigureCard(active, parent);
      }
    }
  }

  function renderSingleFigureCard(entry, parent) {
    selectedFigureId = entry.f.id;
    const card = add('article', null, parent, 'figure-card');
    card.style.marginTop = '0';
    add('h4', entry.f.title, card);
    const img = add('img', null, card);
    img.alt = entry.f.title;
    applyImageResource(img, entry.f.resourceId);
    if (entry.f.note) add('p', entry.f.note, card);
    add('p', `数据：${entry.f.data || '见来源记录'} · ${resPath(entry.f.resourceId)}`, card, 'muted');
    add('p', `归因：${entry.s.title}${entry.r ? ' · ' + entry.r.label : ''} · ${entry.s.attribution}`, card, 'muted');
  }

  function renderProofAndDocsContent(item, parent) {
    const docs = item.content.documents || [];
    const hasReader = Boolean(item.content.readerResourceId);
    if (hasReader && docs.length) {
      renderSubTabs(parent, [
        ['reader', '五条声明交互阅读器'],
        ['docs', `研究报告文档 (${docs.length}篇)`]
      ], proofSubTab, k => {
        proofSubTab = k;
        renderFocusBody();
      });
    } else if (!hasReader) {
      proofSubTab = 'docs';
    }

    if (proofSubTab === 'reader' && hasReader) {
      if (!theaterMode && activePresentation === 'classroom') {
        add('p', '右侧终端记录了旧包对 5 条 Lean（让计算机检查证明的语言）声明的阅读与核对。它们属于外部声明，本项目没有复核。', parent, 'cc-lead');
        const acts = add('div', null, parent, 'cc-actions');
        button('⤢ 居中打开五条声明交互阅读器', acts, () => { theaterMode = true; syncSurfaceLayout(); renderFocusBody(); }, 'primary');
        if (docs.length) button(`看原作者报告文档 (${docs.length}篇)`, acts, () => { proofSubTab = 'docs'; renderFocusBody(); });
        const gal = itemById.get('deliverable:gallery:legacy-rh');
        if (gal) button('← 回看 ζ(s) 曲面与图集', acts, () => goToStation('surface-proof'));
        appendEvidenceFold(parent, {
          label: '查看文件哈希与来源说明',
          build: ev => renderDeliverableProcess(item, ev)
        });
        appendStationNav(parent, 'surface-proof');
        return;
      }
      add('p', '原作者历史快照（2026-11-23）· 阅读器中“本地”与“本次审计”指原作者当时记录；本项目本轮未执行 Lean 复核。', parent, 'muted');
      const iframe = add('iframe', null, parent, 'proof-frame');
      iframe.id = 'proofFrame';
      iframe.title = '五条 Lean 声明的历史交互阅读器';
      iframe.setAttribute('sandbox', 'allow-scripts');
      applyTextResource(item.content.readerResourceId, iframe, html => { iframe.srcdoc = html; });
      return;
    }

    if (docs.length) {
      const nav = add('div', null, parent, 'compact-nav');
      const sel = add('select', null, nav);
      for (const d of docs) option(d.title, d.id || d.resourceId, sel);
      const activeDoc = docs.find(d => (d.id || d.resourceId) === selectedDocId) || docs[0];
      selectedDocId = activeDoc.id || activeDoc.resourceId;
      sel.value = selectedDocId;
      sel.addEventListener('change', () => { selectedDocId = sel.value; renderFocusBody(); });
      const r = resourceMeta(activeDoc.resourceId);
      add('p', `${resPath(activeDoc.resourceId)} · SHA-256 ${r?.sha256?.slice(0, 16) || '—'}…`, parent, 'hash');
      const box = add('article', null, parent, 'document-box');
      add('p', '正在读取研究文档…', box, 'muted');
      applyTextResource(
        activeDoc.resourceId,
        box,
        text => renderMarkdown(text, box),
        () => renderMarkdown('支持附件，请按包内路径查阅原件。', box)
      );
    }
  }

  // Instant one-click Auto-Loop Cinema Playback (via HostBridge: supports standalone gzip OR future Open-Science host stream)
  const MEDIA_AUTOLOOP_HOOK = [
    '(() => {',
    '  if (window.__OPEN_SCIENCE_AUTOLOOP_HOOKED__) return;',
    '  window.__OPEN_SCIENCE_AUTOLOOP_HOOKED__ = true;',
    '  const OrigAudio = window.Audio;',
    '  const trackedMedia = new Set();',
    '  let mutedByPolicy = false;',
    '  let userPaused = false;',
    '  let isAutoTrigger = false;',
    '  let unmuteChip = null;',
    '  function hideUnmuteChip() { if (unmuteChip) { unmuteChip.remove(); unmuteChip = null; } }',
    '  function unmuteAll() {',
    '    mutedByPolicy = false;',
    '    for (const m of trackedMedia) {',
    '      m.muted = false;',
    '      if (m.paused && !userPaused) { try { void m.play(); } catch {} }',
    '    }',
    '    hideUnmuteChip();',
    '  }',
    '  function showUnmuteChip() {',
    '    if (unmuteChip) return;',
    '    const btn = document.createElement("button");',
    '    btn.type = "button";',
    '    btn.dataset.autoloopUnmute = "true";',
    '    btn.textContent = "🔇 已静音循环 · 点击开启声音";',
    '    btn.style.cssText = "background:#a85030;color:#fff;border:0;border-radius:999px;padding:4px 10px;font-size:12px;cursor:pointer;font-weight:600;margin-left:6px;";',
    '    btn.addEventListener("click", e => { e.stopPropagation(); unmuteAll(); });',
    '    const controls = document.getElementById("controls");',
    '    if (controls) controls.appendChild(btn);',
    '    else {',
    '      btn.style.position = "fixed"; btn.style.top = "12px"; btn.style.right = "12px"; btn.style.zIndex = "9999";',
    '      document.body?.appendChild(btn);',
    '    }',
    '    unmuteChip = btn;',
    '    const unlockOnGesture = e => {',
    '      if (!mutedByPolicy) return;',
    '      if (e.target?.closest?.("#controls") && e.target !== unmuteChip) {',
    '        mutedByPolicy = false;',
    '        for (const m of trackedMedia) m.muted = false;',
    '        hideUnmuteChip();',
    '        return;',
    '      }',
    '      unmuteAll();',
    '    };',
    '    document.addEventListener("pointerdown", unlockOnGesture, { once: true, capture: true });',
    '  }',
    '  function attachMedia(m) {',
    '    if (!m || trackedMedia.has(m)) return m;',
    '    trackedMedia.add(m);',
    '    m.loop = true;',
    '    m.autoplay = true;',
    '    if ("playsInline" in m) m.playsInline = true;',
    '    const origPlay = m.play.bind(m);',
    '    m.play = function () {',
    '      m.loop = true;',
    '      const res = origPlay();',
    '      if (res && typeof res.catch === "function") {',
    '        return res.catch(err => {',
    '          const msg = String(err?.message || "");',
    '          if (!userPaused && !m.muted && (err?.name === "NotAllowedError" || /not allowed|gesture|interact|autoplay/i.test(msg))) {',
    '            m.muted = true;',
    '            mutedByPolicy = true;',
    '            showUnmuteChip();',
    '            return origPlay();',
    '          }',
    '          throw err;',
    '        });',
    '      }',
    '      return res;',
    '    };',
    '    m.addEventListener("ended", () => {',
    '      if (!userPaused && m.loop) {',
    '        try {',
    '          m.currentTime = 0;',
    '          const p = m.play();',
    '          if (p && typeof p.catch === "function") p.catch(() => {});',
    '        } catch {}',
    '      }',
    '    });',
    '    return m;',
    '  }',
    '  if (typeof OrigAudio === "function") {',
    '    window.Audio = function AudioAutoLoop(src) {',
    '      return attachMedia(new OrigAudio(src));',
    '    };',
    '    window.Audio.prototype = OrigAudio.prototype;',
    '  }',
    '  async function autoStartPlayback() {',
    '    for (const el of document.querySelectorAll("video, audio")) attachMedia(el);',
    '    try { if (window.__ready && typeof window.__ready.then === "function") await window.__ready; } catch {}',
    '    const controls = document.getElementById("controls");',
    '    const playBtn = controls ? [...controls.querySelectorAll("button")].find(b => b.textContent.trim() === "Play" || b.textContent.trim() === "Pause") : null;',
    '    if (playBtn) {',
    '      playBtn.addEventListener("click", () => {',
    '        if (isAutoTrigger) return;',
    '        userPaused = playBtn.textContent.trim() === "Pause";',
    '        if (!userPaused && mutedByPolicy) unmuteAll();',
    '      }, true);',
    '      if (playBtn.textContent.trim() === "Play" && !userPaused) {',
    '        isAutoTrigger = true;',
    '        try { playBtn.click(); } finally { isAutoTrigger = false; }',
    '      }',
    '      return;',
    '    }',
    '    for (const el of trackedMedia) {',
    '      if (el.paused && !userPaused) { try { await el.play(); } catch {} }',
    '    }',
    '  }',
    '  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { void autoStartPlayback(); });',
    '  else queueMicrotask(() => { void autoStartPlayback(); });',
    '})();'
  ].join('\n');

  function enhanceMediaHtmlForAutoLoop(html) {
    if (typeof html !== 'string' || !html.trim()) return html;
    const tag = '\x3cscript>' + MEDIA_AUTOLOOP_HOOK + '\x3c/script>';
    const firstScript = html.search(/<script\b/i);
    if (firstScript >= 0) return html.slice(0, firstScript) + tag + html.slice(firstScript);
    if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, tag + '</body>');
    if (/<\/html>/i.test(html)) return html.replace(/<\/html>/i, tag + '</html>');
    return html + tag;
  }

  function renderMediaContent(item, parent) {
    const mediaKinds = new Set(['native-film', 'html-video', 'course-video']);
    const mediaList = allItems.filter(x => mediaKinds.has(x.kind));
    const coreFilms = ['film:classroom-cut', 'film:riemann-zeros-residuals'].map(id => itemById.get(id)).filter(Boolean);
    if (coreFilms.length >= 1) {
      const sw = add('div', null, parent, 'cc-media-switch');
      sw.setAttribute('role', 'group');
      sw.setAttribute('aria-label', '切换教室影片');
      for (const f of coreFilms) {
        const label = f.id === 'film:classroom-cut' ? '65 秒教室短片' : '89.5 秒原生讲解（英文）';
        const b = button(label, sw, () => openItem(f.id, { mode: theaterMode ? 'theater' : 'companion', focusScene: false }));
        b.setAttribute('aria-pressed', String(f.id === item.id));
      }
    } else if (mediaList.length > 1) {
      const nav = add('div', null, parent, 'compact-nav');
      const sel = add('select', null, nav);
      sel.setAttribute('aria-label', '切换影片');
      for (const m of mediaList) {
        option(`${m.category === 'deliverable' ? '[研究]' : '[参考]'} ${m.title}${m.meta?.duration ? ' · ' + m.meta.duration : ''}`, m.id, sel);
      }
      sel.value = item.id;
      sel.addEventListener('change', () => openItem(sel.value, { theater: theaterMode }));
    }

    const renderNativeFilmHostAction = container => {
      if (item.kind !== 'native-film' || !host.capabilities.openFilm) return;
      const acts = add('div', null, container, 'actions');
      const btn = button('在 Open-Science 原生播放器打开 ↗', acts, () => triggerHostAction(btn, container, 'openFilm', {
        filmId: item.meta?.nativeFilmId || null,
        itemId: item.id,
        storagePath: item.content?.storagePath || null
      }), 'primary');
    };

    if (host.hasInlineMedia(item)) {
      if (item.content.access === 'embedded-html' && item.content.resourceId) {
        const frame = add('iframe', null, parent, 'video-frame');
        frame.id = 'mediaFrame';
        frame.title = item.title;
        frame.setAttribute('allow', 'autoplay');
        frame.setAttribute('sandbox', 'allow-scripts');
        applyTextResource(item.content.resourceId, frame, html => { frame.srcdoc = item.kind === 'native-film' ? enhanceMediaHtmlForAutoLoop(html) : html; });
        add('p', item.attribution, parent, 'muted');
        renderNativeFilmHostAction(parent);
        return;
      }

      const token = ++mediaLoadToken;
      const stage = add('div', null, parent);
      const loading = add('div', null, stage, 'video-loading');
      add('div', `${item.kind === 'native-film' ? 'NATIVE RESEARCH FILM' : '教室放映幕'} · ${item.meta?.duration || ''}`, loading, 'eyebrow').style.color = '#e5b86d';
      add('strong', `正在准备放映：${item.title}…`, loading);
      add('span', host.id === 'standalone-offline' ? '正在实时解压已校验的离线 HTML 影片，马上自动循环放映' : `正在通过宿主 ${host.id} 载入影片，马上自动循环放映`, loading, 'muted').style.color = '#c7dac7';

      host.loadMediaHtml(item).then(html => {
        if (token !== mediaLoadToken || !focusOpen || activeItemId !== item.id || drawerTab !== 'content') return;
        if (!html) throw new Error('宿主未返回影片内容');
        diagnostics.decodedMediaId = item.content.embeddedMediaId || item.id;
        stage.replaceChildren();
        const frame = add('iframe', null, stage, 'video-frame');
        frame.id = 'mediaFrame';
        frame.title = item.title;
        frame.setAttribute('allow', 'autoplay');
        frame.setAttribute('sandbox', 'allow-scripts');
        frame.srcdoc = item.kind === 'native-film' ? enhanceMediaHtmlForAutoLoop(html) : html;
      }).catch(err => {
        if (token !== mediaLoadToken) return;
        stage.replaceChildren();
        add('div', `无法加载内嵌影片：${err.message}`, stage, 'notice');
      });

      const metaFoot = add('p', item.kind !== 'native-film' ? item.attribution : `${host.id === 'standalone-offline' ? '离线沙盒放映' : `宿主 ${host.id} 沙盒放映`} · 属于研究传播短片，不代表证明通过`, parent, 'cc-body');
      metaFoot.style.marginTop = '8px';
      renderNativeFilmHostAction(parent);
      if (item.category === 'deliverable' && activePresentation === 'classroom' && !theaterMode) {
        appendStationNav(parent, 'media');
      }
    } else if (item.content.access === 'native-film') {
      const poster = add('div', null, parent, 'film-poster');
      add('div', `${item.kind === 'native-film' ? 'NATIVE RESEARCH FILM' : '教室放映幕'} · ${item.meta?.duration || ''}`, poster, 'eyebrow').style.color = '#e5b86d';
      add('h3', item.title, poster);
      add('p', item.summary, poster);
      if (item.meta?.chapters?.length) {
        const grid = add('div', null, poster, 'chapter-chips');
        for (const ch of item.meta.chapters) add('div', ch, grid, 'chapter-chip');
      }
      renderNativeFilmHostAction(parent);
      if (!host.capabilities.openFilm) {
        add('div', '当前构建未注入离线短片载荷；在 Open-Science 1.4.5 中导入含片版 .science 包后，点击 View research film 即可播放（或在构建时传入 --media-file 启用教室内直接播放）。', parent, 'notice');
      }
    } else if (item.content.access === 'external-link') {
      if (item.meta?.authors?.length || item.meta?.duration || item.meta?.language || item.meta?.venue || item.meta?.tags?.length) {
        const tags = add('div', null, parent, 'meta-tags');
        if (item.meta.authors?.length) add('span', `主讲/发布：${item.meta.authors.join(', ')}`, tags, 'meta-tag');
        if (item.meta.duration) add('span', `时长：${item.meta.duration}`, tags, 'meta-tag');
        if (item.meta.language) add('span', item.meta.language, tags, 'meta-tag');
        if (item.meta.venue) add('span', item.meta.venue, tags, 'meta-tag');
        for (const t of item.meta.tags || []) add('span', `# ${t}`, tags, 'meta-tag');
      }
      renderLearningMetadata(item, parent);
      add('p', item.summary, parent);
      const actions = add('div', null, parent, 'actions');
      const a = add('a', '打开外部课程视频（需联网） ↗', actions);
      a.href = item.content.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.style.cssText = 'display:inline-block;padding:8px 14px;border-radius:8px;background:var(--dark);color:#fff;text-decoration:none';
      add('p', item.content.url, parent, 'hash');
      add('div', item.attribution, parent, 'notice');
    } else {
      add('p', item.summary, parent);
      add('p', `包内路径：${item.content.storagePath || '见科研包记录'}`, parent, 'hash');
    }
  }

  const INTRO_WIDGET_LEADS = {
    'prime-wave': {
      title: '先动手再读文档：',
      text: '拖动「零点个数 K」看光滑直线震出素数台阶；拖动「反例位置 σ」看偏离 1/2 时误差波为何迅速膨胀。完整文字指引已收起在最下方。'
    },
    timeline: {
      title: '先切换历史坐标：',
      text: '点选 1859 / 1896 / 1958 / 2026，一眼看清完整 RH（1/2）与 OpenAI 主稿 7/8 无零区的几何宽度差，以及两条独立研究线。'
    },
    honesty: {
      title: '先猜一猜再看结论：',
      text: '点开下面 3 张常见误区翻牌，再对照三色状态灯快速分辨哪些是本机实算、哪些是外部声明、哪些尚未运行。'
    },
    'next-steps': {
      title: '4 站导览已完成核心脉络：',
      text: '直接点下方入口播放自动循环短片、查看新手 Python 模板，或切换硬核黑板墙核对源码与哈希；完整选读地图收起在下方。'
    }
  };

  function getPrecisionSnapshotRun() {
    const study = data.studies.find(s => s.kind === 'zero-precision');
    if (!study) return null;
    return (study.runs || []).find(r => r.label === 'N40' || r.parameters?.n === 40) || currentRun(study.id);
  }

  function renderIntroWidgetBundle(kind, parent) {
    if (!kind || !explorable) return false;
    const mount = document.createElement('div');
    const legacyStudyId = data.studies.find(s => s.kind === 'legacy')?.id || 'legacy-rh';
    const filmItem = itemById.get('film:riemann-zeros-residuals');
    const jumpDeck = deckId => {
      exitTour({ silent: true });
      switchBoardDeck(deckId, 0);
      const deck = findBoardDeck(deckId);
      const first = deck?.chapters?.[0];
      if (first) {
        if (activePresentation === 'classroom') classroomDriver?.focusBoard(first.id);
        const nar = catalog.deliverables.find(d => d.kind === 'study-narrative' && d.content?.studyId === deckId);
        if (nar) openItem(nar.id, { tab: 'content', mode: 'companion', chapterId: first.id, focusScene: false });
      }
    };
    const jumpItem = (id, opts = {}) => {
      const target = itemById.get(id);
      if (!target) return;
      exitTour({ silent: true });
      if (activePresentation === 'classroom' && opts.mode !== 'theater') classroomDriver?.focusItem(target);
      openItem(id, { tab: 'content', focusScene: false, introWidget: null, ...opts });
    };

    let rendered = false;
    if (kind === 'workspace-overview') {
      const card = add('section', null, mount, 'expl-card is-compact');
      card.dataset.explWidget = 'workspace-overview';
      add('div', 'THIS .SCIENCE PACKAGE · 通过 Open-Science 开展的研究', card, 'eyebrow');
      add('h3', '本包由三部分实作构成（与主题背景分离）', card, 'expl-title');
      add('p', '大主题是研究了 167 年的黎曼猜想；下面才是这个 .science 文件里实际沉淀或运行的内容，各自独立归因：', card, 'expl-lead');
      const lines = add('div', null, card, 'ws-overview-lines');
      const addLine = (tag, tagCls, title, desc, fn) => {
        const b = button('', lines, fn, 'ws-line-card');
        add('span', tag, b, `ws-line-tag${tagCls ? ' ' + tagCls : ''}`);
        add('strong', title, b);
        add('small', desc, b);
      };
      if (itemById.has('deliverable:experiment:openai-7-8')) {
        addLine('① 本轮新增 · OPEN-SCIENCE FORK', 'is-new', 'OpenAI/math 7/8 精度实算（N20 → N40）', '30/60 位求根、80 位重评估（40 / 80 行真实记录），点击前往左桌 N40 仪台。', () => jumpItem('deliverable:experiment:openai-7-8', { mode: 'companion' }));
      }
      if (studyById.has('legacy-rh')) {
        addLine('② 继承基线 · 2026-11-23 历史包快照', '', '原研究 · RH 2026（6 章 · 21 图 · 100 零点）', '只读继承 Alpöge / Lean 完整 RH 档案与五条声明阅读器，不与 OpenAI 混用。', () => jumpDeck('legacy-rh'));
      }
      if (filmItem) {
        addLine('③ 会话产物 · RESEARCH FILM', 'is-media', '89.5 秒原生研究讲解短片', '基于会话快照 revision 284 生成，英文旁白 + 字幕，点击影院模式播放。', () => jumpItem(filmItem.id, { mode: 'theater' }));
      }
      const ledgerMount = add('div', null, mount);
      ledgerMount.style.marginTop = '10px';
      explorable.renderMisconceptionsAndLedger(ledgerMount, {
        showCards: false,
        showLedger: true,
        compact: true,
        n40Run: activeIntroN40Summary ? getPrecisionSnapshotRun() : null,
        onOpenItem: id => jumpItem(id, { mode: 'companion' })
      });
      if (!tourActive) {
        const nav = add('div', null, card, 'expl-pills');
        nav.style.marginTop = '8px';
        button('不了解黎曼猜想？去「主题背景」→', nav, () => setSection('topic', { closeDrawer: true, easeHome: true }), 'primary');
        button('去「动手续做」→', nav, () => setSection('continue', { closeDrawer: true, easeHome: true }));
      }
      rendered = true;
    } else if (kind === 'cross-doors') {
      const card = add('section', null, mount, 'expl-card is-compact');
      card.dataset.explWidget = 'cross-doors';
      add('div', 'SWITCH LAYER · 切换一级内容层级', card, 'eyebrow');
      add('h3', '离开「本包实作」，前往另两大独立域', card, 'expl-title');
      add('p', '本页将“数学主题背景”“本 .science 包内实作”与“Fork 动手续做”三层并列分开，随时可切换且 3D 与 2D 同步：', card, 'expl-lead');
      const list = add('div', null, card, 'expl-next-list');
      const bTopic = button('', list, () => setSection('topic', { closeDrawer: true, easeHome: true }), 'expl-next-btn is-primary');
      add('strong', '进入「主题背景」· 黎曼猜想是什么？', bTopic);
      add('small', '纯讲素数阶梯、零点声波滑块、167 年外部进展坐标与分级书课（零工程噪音）。', bTopic);
      const bCont = button('', list, () => setSection('continue', { closeDrawer: true, easeHome: true }), 'expl-next-btn');
      add('strong', '进入「动手续做」· 在 Open-Science 接着做', bCont);
      add('small', '查看 4 步 Fork 路线、AI 协学提问起手话术、2 份 Python 探索模板与开放问题。', bCont);
      rendered = true;
    } else if (kind === 'prime-wave') {
      rendered = explorable.renderPrimeWaveLab(mount, {
        data,
        compact: true,
        initialK: 20,
        initialMaxX: 60,
        onZeroCountChange: n => {
          zeroIndices.set(legacyStudyId, n);
          if (activePresentation === 'classroom') classroomDriver?.selectZero(legacyStudyId, n, false);
        }
      });
    } else if (kind === 'timeline') {
      rendered = explorable.renderZeroFreeTimeline(mount, {
        data,
        compact: true,
        onSwitchDeck: jumpDeck,
        onOpenItem: id => jumpItem(id, { mode: 'companion' })
      });
    } else if (kind === 'honesty') {
      rendered = explorable.renderMisconceptionsAndLedger(mount, {
        compact: true,
        n40Run: activeIntroN40Summary ? getPrecisionSnapshotRun() : null,
        onOpenItem: id => jumpItem(id, { mode: 'companion' })
      });
    } else if (kind === 'next-steps') {
      rendered = explorable.renderNextStepsCard(mount, {
        hasInlineFilm: Boolean(filmItem && host.hasInlineMedia(filmItem)),
        onOpenItem: (id, opts) => jumpItem(id, opts || { mode: 'companion' }),
        onSwitchDeck: jumpDeck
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
        button('▶ 开启 4 站分层导览', nav, () => startTour(0));
        const nextCh = findDeckCh('topic-overview', 'topic:strip');
        if (nextCh) button('下一板：1/2 与 7/8 →', nav, () => openSectionBoardAction(nextCh), 'primary');
      } else if (kind === 'timeline') {
        const prevCh = findDeckCh('topic-overview', 'topic:primes');
        if (prevCh) button('← 上一板：素数声波', nav, () => openSectionBoardAction(prevCh));
        button('回到「本包实作」→', nav, () => setSection('workspace', { closeDrawer: true, easeHome: true }), 'primary');
      } else if (kind === 'honesty') {
        button('去看 OpenAI N40 仪台 →', nav, () => jumpItem('deliverable:experiment:openai-7-8', { mode: 'companion' }), 'primary');
        button('补看「主题背景」', nav, () => setSection('topic', { closeDrawer: true, easeHome: true }));
      }
    }
    return true;
  }

  // Compact Bookshelf Reference Viewer (replaces wrapped buttons with sleek category filter + dropdown!)
  function renderReferenceContent(item, parent) {
    if (activeIntroWidget && renderIntroWidgetBundle(activeIntroWidget, parent)) {
      const fold = add('details', null, parent, 'full-doc-fold');
      add('summary', `展开阅读完整文字资料（${item.title}）`, fold);
      renderReferenceDocumentBody(item, fold, false);
      return;
    }
    renderReferenceDocumentBody(item, parent, true);
  }

  function renderReferenceDocumentBody(item, parent, showShelfNav) {
    if (showShelfNav && activePresentation === 'classroom') {
      const bar = add('div', null, parent, 'cc-actions');
      bar.style.marginTop = '0';
      button('← 返回东墙书架与续做', bar, () => {
        classroomDriver?.focusVista('shelf');
        openShelfHub();
      });
    }

    if (item.meta?.authors?.length || item.meta?.year || item.meta?.venue || item.meta?.isbn || item.meta?.tags?.length) {
      const tags = add('div', null, parent, 'meta-tags');
      if (item.meta.authors?.length) add('span', `作者：${item.meta.authors.join(', ')}`, tags, 'meta-tag');
      if (item.meta.year) add('span', `年份：${item.meta.year}`, tags, 'meta-tag');
      if (item.meta.venue) add('span', item.meta.venue, tags, 'meta-tag');
      if (item.meta.isbn) add('span', `ISBN ${item.meta.isbn}`, tags, 'meta-tag');
      for (const t of item.meta.tags || []) add('span', `# ${t}`, tags, 'meta-tag');
    }

    renderLearningMetadata(item, parent);
    add('div', item.attribution, parent, 'notice');
    if (item.summary) add('p', item.summary, parent);

    if (item.content.access === 'embedded-markdown' && item.content.resourceId) {
      const r = resourceMeta(item.content.resourceId);
      const box = add('article', null, parent, 'document-box');
      add('p', '正在读取参考文档…', box, 'muted');
      applyTextResource(
        item.content.resourceId,
        box,
        text => {
          if (r?.mimeType === 'text/markdown' || /\.md$/i.test(r?.path || '')) renderMarkdown(text, box);
          else { box.replaceChildren(); add('pre', text, box); }
        },
        () => { box.replaceChildren(); add('p', '当前宿主未提供该文档正文。', box, 'muted'); }
      );
      add('p', `Notebook data/${r?.storagePath || r?.path || item.content.resourceId} · SHA-256 ${r?.sha256 || '—'}`, parent, 'hash');
      if (host.capabilities.openFile && r) {
        const acts = add('div', null, parent, 'actions');
        const btn = button('在 Open-Science 中打开原文件 ↗', acts, () => triggerHostAction(btn, parent, 'openFile', {
          resourceId: item.content.resourceId,
          storagePath: r.storagePath || r.path,
          sha256: r.sha256 || null
        }));
      }
    } else if (item.content.access === 'embedded-html' && item.content.resourceId) {
      renderMediaContent(item, parent);
    } else if (item.content.access === 'external-link') {
      const actions = add('div', null, parent, 'actions');
      const linkText = item.kind === 'book' ? '打开官方书籍页面（需联网） ↗' : '访问外部参考链接（需联网） ↗';
      const a = add('a', linkText, actions);
      a.href = item.content.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.style.cssText = 'display:inline-block;padding:8px 14px;border-radius:8px;background:var(--dark);color:#fff;text-decoration:none';
      add('p', item.content.url, parent, 'hash');
    } else if (item.content.resourceId) {
      const r = resourceMeta(item.content.resourceId);
      add('p', `支持附件：Notebook data/${r?.storagePath || r?.path} · ${r?.bytes ?? '?'} bytes · SHA-256 ${r?.sha256 || '未记录'}`, parent, 'hash');
      if (host.capabilities.openFile && r) {
        const acts = add('div', null, parent, 'actions');
        const btn = button('在 Open-Science 中打开原文件 ↗', acts, () => triggerHostAction(btn, parent, 'openFile', {
          resourceId: item.content.resourceId,
          storagePath: r.storagePath || r.path,
          sha256: r.sha256 || null
        }));
      }
      if (item.content.url) {
        const a = add('a', `原始外部链接（需联网）：${item.content.url}`, parent);
        a.href = item.content.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      }
    }

    if (item.process?.records?.length) {
      add('h3', '附带离线脚本与参考文件', parent);
      for (const rec of item.process.records) {
        const det = add('details', null, parent);
        det.style.margin = '8px 0';
        const sum = add('summary', rec.title, det);
        sum.style.cursor = 'pointer';
        sum.style.fontWeight = '600';
        const r = resourceMeta(rec.resourceId);
        const pre = add('pre', '正在读取文件内容…', det);
        pre.style.maxHeight = '320px';
        pre.style.overflow = 'auto';
        applyTextResource(
          rec.resourceId,
          pre,
          text => { pre.textContent = text; },
          () => { pre.textContent = '当前宿主未提供该附带文件内容。'; }
        );
        add('p', `Notebook data/${r?.storagePath || r?.path || rec.resourceId} · SHA-256 ${r?.sha256 || '—'}`, det, 'hash');
      }
    }
  }

  // ── Deliverable Process & Provenance Tab (Hidden until clicked!) ──
  function renderDeliverableProcess(item, parent) {
    const proc = item.process || {};
    add('div', proc.note || item.attribution, parent, 'notice');

    if (proc.runs?.length) {
      const study = studyById.get(item.scope);
      add('h3', '实验演进历史（切换历史运行对比）', parent);
      const grid = add('div', null, parent, 'run-compare');
      for (const rid of proc.runs) {
        const r = (study?.runs || []).find(x => x.id === rid);
        if (!r) continue;
        const isCurrent = activeRuns.get(study.id) === r.id;
        const box = add('div', null, grid, isCurrent ? 'run-box is-active' : 'run-box');
        add('strong', `${r.label}${isCurrent ? '（当前展示）' : ''}`, box);
        add('div', shortTime(r.completedAt), box, 'muted');
        add('p', `N = ${r.parameters.n} · 求根 ${r.parameters.precisions.join('/')} 位 · ${r.parameters.evaluationDps} 位重评估 · ${r.rows.length} 行`, box, 'muted');
        add('div', r.id, box, 'hash');
        if (r.previousRunId) add('div', `前序运行：${r.previousRunId}`, box, 'hash');
        const acts = add('div', null, box, 'actions');
        if (!isCurrent) {
          button(`切换到 ${r.label} 查看成果`, acts, () => {
            selectRun(study.id, r.id, { tab: 'content' });
          }, 'primary');
        }
        if (host.capabilities.openRun) {
          const runBtn = button('跳转到 Notebook 运行单元格 ↗', acts, () => triggerHostAction(runBtn, box, 'openRun', {
            studyId: study.id,
            runId: r.id,
            label: r.label
          }));
        }
      }
    }

    if (proc.history?.length && !proc.runs?.length) {
      add('h3', '历史执行与审计时间线', parent);
      const ol = add('ol', null, parent, 'timeline');
      for (const h of proc.history) {
        const li = add('li', null, ol);
        add('time', h.time || '时间未记录', li);
        add('div', h.title || '历史记录', li).style.fontWeight = '600';
      }
    }

    const evidenceEntries = [];
    const seen = new Set();
    const put = (rid, title) => { if (!rid || seen.has(rid)) return; seen.add(rid); evidenceEntries.push({ id: rid, title: title || resPath(rid) }); };
    for (const rec of proc.records || []) put(rec.resourceId, rec.title);
    for (const rid of proc.evidenceIds || []) put(rid);

    if (evidenceEntries.length) {
      add('h3', `过程文件、源码与数据核验（${evidenceEntries.length} 项）`, parent);
      const activeId = evidenceEntries.some(e => e.id === selectedProcessRecordId) ? selectedProcessRecordId : evidenceEntries[0].id;
      selectedProcessRecordId = activeId;

      if (theaterMode) {
        const split = add('div', null, parent, 'gallery-split');
        const list = add('div', null, split, 'list-col');
        for (const e of evidenceEntries) {
          const b = button(e.title, list, () => { selectedProcessRecordId = e.id; renderFocusBody(); });
          b.setAttribute('aria-pressed', String(e.id === activeId));
        }
        renderEvidenceDetail(activeId, item, add('div', null, split));
      } else {
        const nav = add('div', null, parent, 'compact-nav');
        const sel = add('select', null, nav);
        for (const e of evidenceEntries) option(e.title, e.id, sel);
        sel.value = activeId;
        sel.addEventListener('change', () => { selectedProcessRecordId = sel.value; renderFocusBody(); });
        button('⤢', nav, () => { theaterMode = true; syncSurfaceLayout(); renderFocusBody(); }).title = '宽屏查看代码与日志';
        renderEvidenceDetail(activeId, item, add('div', null, parent));
      }
    }

    if (proc.limitations?.length) {
      add('h3', '明确边界与局限', parent);
      const ul = add('ul', null, parent);
      for (const lim of proc.limitations) add('li', lim, ul);
    }
    if (proc.continuation) {
      add('h3', '如何基于本交付物 Fork 续做', parent);
      add('p', proc.continuation, parent);
      if (host.capabilities.forkSession) {
        const acts = add('div', null, parent, 'actions');
        const forkBtn = button('在 Open-Science 中一键 Fork 续做 ↗', acts, () => triggerHostAction(forkBtn, parent, 'forkSession', {
          itemId: item.id,
          scope: item.scope,
          runId: activeRuns.get(item.scope) || null,
          continuation: proc.continuation
        }), 'primary');
      }
    }

    const deep = add('details', null, parent);
    add('summary', `包级构建身份与全包覆盖核对（${data.coverage?.length ?? 0} 条记录）`, deep);
    add('p', '以下为本展示页构建身份与全包支持文件映射（与科学实验运行分开记录）。', deep, 'muted');
    add('pre', JSON.stringify({ ...data.buildIdentity, hostId: host.id, hostVersion: host.version }, null, 2), deep);
    if (data.coverage?.length) {
      const inv = add('div', null, deep, 'inventory');
      const table = add('table', null, inv);
      const trh = add('tr', null, add('thead', null, table));
      ['路径 / 条目', '角色', '位置'].forEach(h => add('th', h, trh));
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
    add('p', `SHA-256 ${r.sha256 || '未记录'} · ${r.bytes ?? '?'} bytes · ${r.mimeType || '未知类型'}`, viewer, 'hash');
    for (const o of r.origins || []) {
      add('p', `${o.attribution || item.attribution} · ${o.externalStorage ? '' : 'Notebook data/'}${o.storagePath || o.path}`, viewer, 'muted');
    }
    if (host.capabilities.openFile) {
      const acts = add('div', null, viewer, 'actions');
      const openBtn = button('在 Open-Science 中打开原文件 ↗', acts, () => triggerHostAction(openBtn, viewer, 'openFile', {
        resourceId: activeId,
        storagePath: r.storagePath || r.path,
        sha256: r.sha256 || null
      }));
    }
    const isImage = /^image\//.test(r.mimeType || '');
    const isTextLike = /^(text\/|application\/(json|javascript|xml))/.test(r.mimeType || '') || host.readTextSync(activeId) !== null;
    if (isImage) {
      const img = add('img', null, viewer);
      img.alt = r.path || activeId; img.style.maxWidth = '100%';
      applyImageResource(img, activeId);
    } else if (r.role === 'embedded-media-gzip') {
      add('pre', `离线 HTML 影像载荷（gzip 独立存储，点开放映幕后自动解压至 sandbox iframe 播放）。\n路径：${r.storagePath || r.path}\n原始大小：${r.bytes ?? '?'} bytes\nSHA-256：${r.sha256}`, viewer);
    } else if (isTextLike) {
      const pre = add('pre', '正在读取文件内容…', viewer);
      applyTextResource(
        activeId,
        pre,
        text => { pre.textContent = text; },
        () => { pre.textContent = `包内支持附件：${r.storagePath || r.path}\n页面不会执行或原地编辑该附件。`; }
      );
    } else {
      add('pre', `包内支持附件：${r.storagePath || r.path}\n页面不会执行或原地编辑该二进制附件。`, viewer);
    }
  }

  function renderFocusBody() {
    renderPassToken++;
    mediaLoadToken++;
    const body = $('drawerBody');
    body.classList.remove('is-intro-compact');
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
      case 'legacy-experiment': renderLegacyExperimentContent(item, body); return;
      case 'precision-experiment': renderPrecisionExperimentContent(item, body); return;
      case 'figure-gallery': renderGalleryContent(item, body); break;
      case 'proof-and-documents': renderProofAndDocsContent(item, body); return;
      case 'study-documents': renderProofAndDocsContent(item, body); return;
      case 'native-film':
      case 'embedded-html':
      case 'package-ref':
      case 'external-link': renderMediaContent(item, body); break;
      default:
        add('p', item.summary || item.attribution, body);
    }
    if (item.category === 'deliverable' && activePresentation === 'classroom') {
      appendEvidenceFold(body, {
        label: '查看证据、文件哈希与来源',
        open: drawerTab === 'process',
        build: ev => renderDeliverableProcess(item, ev)
      });
      if (item.content?.access === 'figure-gallery' && !theaterMode) appendStationNav(body, 'surface-proof');
    }
  }

  // ── Presentation Driver 2: Peer 2D Layered Editorial Guide (Synced activeSection) ──
  const ED_HERO_COPY = {
    workspace: {
      eyebrow: 'THIS .SCIENCE PACKAGE · 通过 Open-Science 开展的研究',
      title: '围绕黎曼猜想的两段独立研究实录',
      summary: '这里只列本 .science 包内实际沉淀或运行的工作：保留 1 份继承自旧原生包的 RH 2026 历史基线，并在 Open-Science Fork 中新增 OpenAI/math 7/8 精度实算（N20 → N40）、65 秒独立短片与 89.5 秒原生讲解短片。'
    },
    topic: {
      eyebrow: 'RESEARCH TOPIC · 独立于本包的数学背景与外部文献',
      title: '素数看似毫无规律，却为何暗藏隐秘节奏？',
      summary: '这一区只介绍「黎曼猜想」本身的问题直觉、167 年领域坐标与外部一手文献——学界成果与声明归属各自原作者，不代表本 .science 包完成了数学证明。'
    },
    continue: {
      eyebrow: 'CONTINUE IN OPEN-SCIENCE · 从阅读到复现与探索',
      title: 'Fork 这个 .science，按你的问题接着往下做',
      summary: '所有续做均建议在 Open-Science 1.4.5 的 Fork 可写副本中进行：新结果写入独立目录、保留原始证据，不会高数或编程也可借助 AI 协学与随包 Python 模板起步。'
    }
  };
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
        onSwitchDeck: switchDeckFromEssay,
        onOpenItem: openFromEssay
      }));
    }
    if (honestyMount && explorable) {
      honestyMount.replaceChildren();
      edHasHonestyWidget = Boolean(explorable.renderMisconceptionsAndLedger(honestyMount, {
        compact: false,
        n40Run: getPrecisionSnapshotRun(),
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
    const filmItem = itemById.get('film:riemann-zeros-residuals');
    if ($('edPlayFilmBtn') && filmItem) {
      $('edPlayFilmBtn').addEventListener('click', () => openItem(filmItem.id, { tab: 'content', mode: 'theater', introWidget: null }));
    }
  }

  function renderEditorialPresentation() {
    mountEditorialWidgetsOnce();
    syncSectionChrome();

    const copy = ED_HERO_COPY[activeSection] || ED_HERO_COPY.workspace;
    if ($('edHeroEyebrow')) $('edHeroEyebrow').textContent = copy.eyebrow;
    if ($('edHeroTitle')) $('edHeroTitle').textContent = copy.title;
    if ($('edProjectSummary')) $('edProjectSummary').textContent = copy.summary;
    if ($('edHonestyStrip')) $('edHonestyStrip').hidden = activeSection !== 'workspace';
    if ($('edPlayFilmBtn')) $('edPlayFilmBtn').hidden = activeSection !== 'workspace' || !itemById.has('film:riemann-zeros-residuals');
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
      if (item.content?.access === 'external-link') add('span', '需联网', top, 'badge is-network');
      else if (item.meta?.duration) add('span', item.meta.duration, top, 'badge is-media');
      add('h3', item.title, card);
      if (item.subtitle) add('p', item.subtitle, card, 'sub');
      add('p', item.summary || item.attribution, card);
      const foot = add('div', null, card, 'res-card-foot');
      button(item.category === 'deliverable' ? '查看详情' : '打开阅读', foot, () => openItem(item.id, { tab: 'content', theater: true, introWidget: null }), 'primary');
      if (item.category === 'deliverable') {
        button('过程与溯源', foot, () => openItem(item.id, { tab: 'process', theater: true, introWidget: null }));
      }
    };
    const renderSubgroups = (groups, parent) => {
      parent.replaceChildren();
      for (const g of groups) {
        const block = add('div', null, parent, 'ed-subgroup');
        const head = add('div', null, block, 'ed-subgroup-head');
        add('h3', g.title, head);
        if (g.badge) add('span', g.badge, head, `badge ${g.badgeClass || ''}`);
        add('span', `${g.items.length} 项${g.note ? ' · ' + g.note : ''}`, head, 'muted');
        const grid = add('div', null, block, 'ed-grid');
        for (const item of g.items) makeCard(item, grid);
      }
    };

    if (activeSection === 'workspace') {
      renderSubgroups(groupWorkspaceItems(allItems.filter(x => itemSection(x) === 'workspace')), $('edWorkspaceGroups'));
      const provItems = allItems.filter(x => itemSection(x) === 'provenance');
      const provFold = $('edProvenanceFold');
      if (provFold) {
        provFold.hidden = !provItems.length;
        $('edProvenanceSummary').textContent = `底层核查与归档（${provItems.length} 项 · 边界说明 / 来源快照 / 工具引用）`;
        renderSubgroups(groupProvenanceItems(provItems), $('edProvenanceGroups'));
      }
    } else if (activeSection === 'topic') {
      const topicItems = allItems.filter(x => itemSection(x) === 'topic' && (edRefLevel === 'all' || x.meta?.level === edRefLevel));
      const hostEl = $('edTopicGroups');
      if (!topicItems.length) {
        hostEl.replaceChildren();
        add('p', '当前学习阶段下没有匹配的主题资料。', hostEl, 'muted');
      } else {
        renderSubgroups(groupTopicItems(topicItems), hostEl);
      }
    } else if (activeSection === 'continue') {
      const grid = $('edContinueGrid');
      grid.replaceChildren();
      const contItems = allItems.filter(x => itemSection(x) === 'continue');
      if (!contItems.length) add('p', '当前包未附带单独的续做指引条目。', grid, 'muted');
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
    label: '3D 教室',
    async activate() {
      $('presentation-editorial').hidden = true;
      $('presentation-story').hidden = true;
      $('presentation-classroom').hidden = false;
      document.body.classList.remove('mode-story');
      document.body.classList.add('mode-classroom');
      diagnostics.readingMode = false;
      if (!classroomDriver) {
        if (!classroomPromise) {
          classroomPromise = (async () => {
            if (typeof window.createClassroomPresentation !== 'function') throw new Error('教室展示组件未提供');
            const initialDeck = findBoardDeck(boardStudyId) || data.studies[0];
            classroomDriver = await window.createClassroomPresentation({
              element: $('sceneStage'),
              data,
              hostBridge: host,
              initialBoardDeck: initialDeck,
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
                } else if (it?.kind === 'experiment' || it?.kind === 'native-film' || it?.kind === 'html-video') {
                  activeStation = it.kind === 'experiment' ? 'labs' : 'media';
                } else if (it?.kind === 'gallery' || it?.kind === 'proof-reader') {
                  activeStation = 'surface-proof';
                }
                openItem(id, { tab: 'content', mode: 'companion', focusScene: false });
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
              onZeroPick: (studyId, idx) => { zeroIndices.set(studyId, idx); },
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
                activatePresentation('story', { notice: '无法载入 3D 教室；已自动切换至纯文字版，故事与全部资料均可离线阅读。' });
              }
            });
            diagnostics.scene = classroomDriver.diagnostics;
            initSpatialPins();
            switchBoardDeck(boardStudyId, boardPage);
            const firstIntroId = classroomStoryDeck.chapters[0]?.id;
            if (!introRevealPlayed && !hasExplicitBootFocus && firstIntroId && boardStudyId === 'classroom-story') {
              introRevealPlayed = true;
              setTimeout(() => {
                if (activePresentation === 'classroom' && !focusOpen && !catalogOpen && boardStudyId === 'classroom-story') {
                  classroomDriver?.pulseBoardFrame?.(firstIntroId, 1400);
                }
              }, 160);
            }
          })();
        }
        await classroomPromise;
      }
      classroomDriver?.setVisible(true);
      syncSurfaceLayout();
      hideRoomLoadingVeil();
      requestAnimationFrame(() => {
        classroomDriver?.resize();
        updateSpatialPins();
      });
    },
    deactivate() {
      exitTour({ silent: true });
      updateCursorTooltip(null);
      classroomDriver?.setPanelOffset(0);
      classroomDriver?.setVisible(false);
      $('presentation-classroom').hidden = true;
      document.body.classList.remove('mode-classroom', 'has-companion', 'has-sheet', 'has-tour', 'has-theater');
    }
  });

  registry.set('story', {
    id: 'story',
    label: '纯文字版',
    async activate(opts = {}) {
      $('presentation-classroom').hidden = true;
      $('presentation-editorial').hidden = true;
      const rootEl = $('presentation-story');
      rootEl.hidden = false;
      document.body.classList.remove('mode-classroom', 'has-companion', 'has-sheet', 'has-tour', 'has-theater');
      document.body.classList.add('mode-story');
      diagnostics.readingMode = true;
      hideRoomLoadingVeil();
      if (!storyDriver) {
        if (typeof window.createStoryPresentation !== 'function') throw new Error('纯文字版组件未提供');
        storyDriver = window.createStoryPresentation({
          root: rootEl,
          data,
          services: {
            openItem: (id, o = {}) => openItem(id, { mode: 'theater', focusScene: false, ...o }),
            openLibrary: () => openCatalogDrawer(),
            enterClassroom: () => {
              closeDrawers(false);
              userNavigatedAway = false;
              activeStation = 'overview';
              activatePresentation('classroom');
            },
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
      storyDriver.show();
      storyDriver.showNotice(opts.notice || '');
      if (opts.act) requestAnimationFrame(() => storyDriver.goToAct(opts.act, { smooth: false }));
    },
    deactivate() {
      storyDriver?.hide();
      $('presentation-story').hidden = true;
      document.body.classList.remove('mode-story');
    }
  });

  registry.set('editorial', {
    id: 'editorial',
    label: '图文导读',
    async activate(opts = {}) {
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

  async function activatePresentation(id, opts = {}) {
    if (id === 'editorial') id = 'story';
    const next = registry.get(id);
    if (!next) return false;
    if (activePresentation && activePresentation !== id) {
      registry.get(activePresentation)?.deactivate?.();
    }
    activePresentation = id;
    diagnostics.activePresentation = id;
    try {
      await next.activate(opts);
    } catch (err) {
      diagnostics.errors.push(String(err?.message ?? err));
      hideRoomLoadingVeil();
      if (id !== 'story') {
        await activatePresentation('story', { notice: '无法载入 3D 教室；已自动切换至纯文字版，故事与全部资料均可离线阅读。' });
      }
    }
    emitEvent('presentationchange', { presentation: activePresentation });
    emitEvent('statechange', getPublicState());
    return true;
  }

  $('switchToEditorial').addEventListener('click', () => { closeDrawers(false); activatePresentation('story'); });
  $('switchToClassroom').addEventListener('click', () => { closeDrawers(false); activatePresentation('classroom'); });
  $('retryClassroom').addEventListener('click', () => { closeDrawers(false); classroomPromise = null; activatePresentation('classroom'); });

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!$('vistaPopover')?.hidden) { setVistaPopoverOpen(false); return; }
      if (focusOpen || catalogOpen) { closeDrawers(false); return; }
      if (activePresentation === 'classroom' && (userNavigatedAway || activeVista !== 'overview' || activeStation !== 'overview')) {
        goToStation('overview');
      }
      return;
    }
    if (focusOpen && theaterMode) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) return;
    if (activePresentation === 'classroom' && e.key >= '1' && e.key <= '6') {
      const s = findBoardDeck(boardStudyId);
      const visibleSlice = s?.chapters?.slice(boardPage * 6, boardPage * 6 + 6) || [];
      const pickPool = s?.kind === 'section-deck' ? visibleSlice.filter(c => c.clickable !== false) : visibleSlice;
      const ch = pickPool[Number(e.key) - 1];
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

  function getPublicState() {
    return {
      version: 1,
      hostId: host.id,
      capabilities: { ...host.capabilities },
      activePresentation,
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
      activeRuns: Object.fromEntries(activeRuns),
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
        if (q) {
          const hay = `${item.id} ${item.title} ${item.subtitle || ''} ${item.summary || ''} ${(item.meta?.tags || []).join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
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
    if (activePresentation === 'classroom') {
      classroomDriver?.focusVista(name);
    }
    emitEvent('statechange', getPublicState());
    return true;
  }

  function getDeepLink(overrides = {}) {
    const params = new URLSearchParams();
    const pres = overrides.presentation ?? activePresentation;
    if (pres && pres !== 'classroom') params.set('presentation', pres);
    if (pres === 'story') {
      const act = overrides.act ?? storyAct;
      if (act && act > 1) params.set('act', String(act));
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
    const qs = params.toString();
    const base = `${location.origin && location.origin !== 'null' ? location.origin : ''}${location.pathname || ''}`;
    return qs ? `${base}?${qs}` : (base || '?');
  }

  const PresentationApp = Object.freeze({
    version: 1,
    hostId: host.id,
    capabilities: Object.freeze({ ...host.capabilities }),
    getState: getPublicState,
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
    goToStation: name => goToStation(name),
    openStoryBoard: chapterId => openStoryBoard(chapterId),
    openShelfHub: () => openShelfHub(),
    setSection: (sec, opts = {}) => setSection(sec, opts),
    setBoardDeck: (studyId, page = 0) => switchBoardDeck(studyId, page),
    selectRun: (studyId, runId, opts = {}) => selectRun(studyId, runId, opts),
    startTour,
    exitTour,
    getDeepLink,
    invokeHostAction: (type, payload = {}) => host.invokeAction(type, payload),
    on: onEvent,
    off: offEvent
  });
  window.PresentationApp = PresentationApp;

  const POST_MESSAGE_ACTIONS = {
    ping: () => ({ version: 1, hostId: host.id, capabilities: { ...host.capabilities } }),
    getState: () => getPublicState(),
    listItems: payload => listItems(payload || {}),
    openItem: payload => PresentationApp.openItem(payload?.itemId ?? payload?.id, payload || {}),
    closePanel: payload => PresentationApp.closePanel(payload || {}),
    openDirectory: payload => PresentationApp.openDirectory(payload || {}),
    setPresentation: payload => PresentationApp.setPresentation(payload?.id ?? payload?.presentation, payload || {}),
    focusVista: payload => PresentationApp.focusVista(payload?.vista ?? payload?.name),
    goToStation: payload => PresentationApp.goToStation(payload?.station ?? payload?.name),
    setSection: payload => PresentationApp.setSection(payload?.section ?? payload?.id, payload || {}),
    setBoardDeck: payload => PresentationApp.setBoardDeck(payload?.studyId ?? payload?.board, payload?.page ?? 0),
    selectRun: payload => PresentationApp.selectRun(payload?.studyId, payload?.runId, payload || {}),
    getDeepLink: payload => PresentationApp.getDeepLink(payload || {})
  };

  window.addEventListener('message', async e => {
    if (e.source === $('proofFrame')?.contentWindow && e.data === 'proof-reader:home') {
      closeDrawers(true);
      return;
    }
    const msg = e.data;
    if (!msg || typeof msg !== 'object' || msg.namespace !== 'open-science-presentation') return;
    if (typeof msg.action !== 'string' || 'ok' in msg || 'event' in msg) return;
    // Security boundary: only accept control commands from parent/opener/self, never sandboxed child iframes!
    const trustedSource = e.source === window.parent || e.source === window.opener || e.source === window;
    if (!trustedSource) return;
    const replyTarget = e.source;
    const replyOrigin = e.origin && e.origin !== 'null' ? e.origin : '*';
    const reply = body => {
      try {
        replyTarget?.postMessage({ namespace: 'open-science-presentation', version: 1, requestId: msg.requestId ?? null, action: msg.action, ...body }, replyOrigin);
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
    const actParam = Number(params.get('act') || 0);
    const act = Number.isInteger(actParam) && actParam >= 1 && actParam <= 4 ? actParam : null;
    if (act && !presParam) presentation = 'story';
    const sectionParam = params.get('section');
    const section = sectionParam && VALID_SECTIONS.has(sectionParam) ? sectionParam : null;
    const vistaParam = params.get('vista');
    const vista = vistaParam && VALID_VISTAS.has(vistaParam) ? vistaParam : null;
    const board = params.get('board');
    const boardPageParam = Number(params.get('boardPage') || 0);
    const run = params.get('run');
    const item = params.get('item');
    const tab = params.get('tab') === 'process' ? 'process' : 'content';
    const modeParam = params.get('mode');
    const mode = modeParam === 'companion' || modeParam === 'theater' ? modeParam : undefined;
    const chapter = params.get('chapter') || undefined;
    const directory = params.get('directory') === '1' || params.get('directory') === 'true';
    return { presentation, act, section, notice, vista, board, boardPage: Number.isFinite(boardPageParam) ? Math.max(0, boardPageParam) : 0, run, item, tab, mode, chapter, directory };
  }

  async function boot() {
    const link = parseDeepLink(location.search);
    if (link.run) {
      const [explicitStudy, explicitRun] = link.run.includes(':') ? link.run.split(':') : [null, link.run];
      if (explicitStudy && explicitRun) {
        selectRun(explicitStudy, explicitRun);
      } else {
        for (const s of data.studies) {
          if ((s.runs || []).some(r => r.id === link.run || r.label?.toLowerCase() === link.run.toLowerCase())) {
            selectRun(s.id, link.run);
            break;
          }
        }
      }
    }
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
    hasExplicitBootFocus = Boolean(link.item || link.vista || link.board || link.section || link.directory || link.presentation !== 'classroom');
    renderBoardControls();

    await activatePresentation(link.presentation, { ...(link.notice ? { notice: link.notice } : {}), ...(link.act ? { act: link.act } : {}) });

    if (link.presentation === 'classroom' && link.vista && activePresentation === 'classroom') {
      if (link.item) focusVista(link.vista);
      else goToStation(link.vista);
    }
    if (link.item && itemById.has(link.item)) {
      openItem(link.item, {
        tab: link.tab,
        mode: link.mode,
        chapterId: link.chapter,
        focusScene: activePresentation === 'classroom' && !link.vista
      });
    } else if (link.directory) {
      openCatalogDrawer();
    }

    if (window.parent && window.parent !== window) {
      try {
        window.parent.postMessage({ namespace: 'open-science-presentation', version: 1, event: 'ready', state: getPublicState() }, '*');
      } catch {
        // Ignore cross-origin postMessage restrictions
      }
    }
  }

  boot();
})();
