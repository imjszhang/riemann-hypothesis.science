import { classroomLocale, referencedCopy, withCopy } from '../test-support/locale.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { getUnifiedSourcePaths } from '../scripts/build-unified-presentation.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const loadStory = async (dom = {}) => {
  const source = await readFile(join(root, 'presentation/unified/story.js'), 'utf8');
  const sandbox = { Math, Number, String, Boolean, Array, Map, Object, Promise, RegExp, ...dom };
  sandbox.window = sandbox; sandbox.ClassroomI18n = classroomLocale();
  runInNewContext(source, sandbox, { filename: 'story.js' });
  return { api: sandbox.window.RiemannStory, source };
};

test('story driver is transported, inline-safe and has exactly one template slot', async () => {
  const paths = await getUnifiedSourcePaths(join(root, 'presentation/catalog.json'));
  assert(paths.includes('presentation/unified/story.js'));
  assert(paths.includes('presentation/unified/story.css'));
  for (const rel of ['presentation/unified/story.js', 'presentation/unified/story.css']) {
    assert(!/<\/(script|style)>/i.test(await readFile(join(root, rel), 'utf8')), `${rel} must stay inline-safe`);
  }
  const template = await readFile(join(root, 'presentation/unified/page.html'), 'utf8');
  for (const slot of ['/*STORY*/', '/*STORYCSS*/']) assert.equal(template.split(slot).length, 2, slot);
  assert.match(template, /<body class="mode-classroom">/);
  for (const id of ['roomLoadingVeil', 'spatialRail', 'cursorTooltip', 'spatialPins', 'researchRoom', 'backToWorld', 'moreMenu', 'eastWallCue', 'drawerBackBtn', 'imageLightbox', 'uiToast', 'dirQuickTabs', 'welcomeRibbon', 'glossaryPopover']) {
    assert.match(template, new RegExp(`id="${id}"`), `template must include #${id}`);
  }
  const appSource = await readFile(join(root, 'presentation/unified/app.js'), 'utf8');
  assert(!/<\/script>/i.test(appSource), 'app.js must stay inline-safe');
  assert.doesNotMatch(appSource, /FIGURE_ZH_GUIDE|deliverable:gallery:legacy-rh/, 'the old gallery must not be in the classroom');
  assert.match(appSource, /extractZeros\?\.\(data\)/);
  const sceneSource = await readFile(join(root, 'presentation/unified/scene.js'), 'utf8');
  assert(!/<\/script>/i.test(sceneSource), 'scene.js must stay inline-safe');
  for (const fn of ['buildSurfaceOverlays', 'setSurfaceView', 'setSurface78Zone', 'highlightSurfaceZero']) {
    assert(sceneSource.includes(fn), `scene.js must include ${fn}`);
  }
  for (const key of ['story-strip-half', 'story-strip-78', 'story-legacy', 'zeros', 'story-limits', 'story-continue']) {
    assert(sceneSource.includes(`'${key}'`), `scene.js must handle chalk diagram ${key}`);
  }
  assert.doesNotMatch(sceneSource, /buildModernInstrument|updateModernDial|updateModernRun|zero-precision|legacyData|data\.studies/);
  assert.match(sceneSource, /data\.mathData\?\.zeros/);
  assert.match(sceneSource, /selectZero\('zero-table', idx, true\)/);
  const { api } = await loadStory();
  assert.equal(typeof api.buildCriticalStripWidget, 'function');
  assert.equal(typeof api.createStoryPresentation, 'function');
  for (const fn of ['summarizeRun', 'buildPrecisionLadderWidget', 'buildForkCommandWidget']) {
    assert.ok(!(fn in api), `Retired package API ${fn} cannot be invoked`);
  }
});

test('normalized zero spacings show level repulsion on the frozen 100 zeros', async () => {
  const source = await readFile(join(root, 'presentation/unified/explorable.js'), 'utf8');
  const sandbox = { Math, Number, String, Boolean, Array, Map, Object, Set, Float64Array, Uint8Array, RegExp };
  sandbox.window = sandbox; sandbox.ClassroomI18n = classroomLocale();
  sandbox.globalThis = sandbox;
  runInNewContext(source, sandbox, { filename: 'explorable.js' });
  const api = sandbox.window.RiemannExplorable;
  assert.equal(typeof api.renderZeroSpacingLab, 'function');
  assert.equal(typeof api.computeNormalizedSpacings, 'function');
  const csv = await readFile(join(root, 'presentation/assets/zeros-100.csv'), 'utf8');
  const zeros = csv.trim().split(/\r?\n/).slice(1).map(line => {
    const [index, height] = line.split(',');
    return { index: Number(index), gamma: Number(height) };
  });
  assert.equal(zeros.length, 100);
  const gaps = api.computeNormalizedSpacings(zeros);
  assert.equal(gaps.length, 99);
  assert.ok(gaps.every(g => Number.isFinite(g) && g > 0));
  const nearZero = gaps.filter(g => g < 0.25).length;
  const nearMean = gaps.filter(g => g >= 0.75 && g <= 1.25).length;
  assert.ok(nearZero < nearMean, `expected level repulsion near 0 (${nearZero}) < near mean (${nearMean})`);
});

test('the strip reads only the classroom zero table and tracks its height slider', async () => {
  const circles = [];
  class Node {
    constructor(tag) {
      if (tag === 'circle') circles.push(this);
      this.classList = { toggle: (name, visible) => { this[name] = visible; } };
    }
    setAttribute(name, value) { this[name] = value; }
    addEventListener() {}
    append() {}
  }
  const document = {
    createElement: tag => new Node(tag),
    createElementNS: (_, tag) => new Node(tag),
    createTextNode: () => new Node()
  };
  const { api } = await loadStory({ document, Node });
  const csv = await readFile(join(root, 'presentation/assets/zeros-100.csv'), 'utf8');
  const zeros = csv.trim().split(/\r?\n/).slice(1).map(row => row.split(',').slice(0, 2));
  const data = { mathData: { zeros }, studies: [] };
  const widget = api.buildCriticalStripWidget({ data, startFilled: true });
  assert.equal(circles.length, 100);
  assert.ok(circles.every(c => c['is-on']));
  widget.setT(20);
  assert.deepEqual(circles.filter(c => c['is-on']).map(c => c['data-index']), ['1']);
  widget.setT(0);
  assert.ok(circles.every(c => !c['is-on']));
  assert.equal(api.formatSci(9.96e-5).text, '1.0 × 10⁻⁴');
});

test('story copy stays inside the claim register and keeps internal jargon off the first layer', async () => {
  const { api, source } = await loadStory();
  const start = source.indexOf('const BANNED_FIRST_LAYER');
  const end = source.indexOf('function parseNumber(');
  assert(start > 0 && end > start);
  const copy = source.slice(0, start) + source.slice(end);
  const literals = referencedCopy(copy) + '\n' + [...copy.matchAll(/'([^'\\\n]*(?:\\.[^'\\\n]*)*)'|`([^`]*)`/g)].map(m => m[1] ?? m[2]).filter(t => /[\u4e00-\u9fff]/.test(t)).join('\n');
  const scan = api.scanText(literals);
  assert.equal(JSON.stringify(scan.banned), '[]', 'no internal bookkeeping words in story copy');
  assert.equal(JSON.stringify(scan.forbidden), '[]', 'no statements beyond research/CLAIMS.md');
  const english = referencedCopy(copy, 'en');
  assert.match(literals, /这些数值检验无法证明黎曼猜想/);
  assert.match(english, /Checking these zeros cannot prove RH/);
  assert.match(literals, /Re\(s\) > 7\/8[^\n]*结论不含边界线本身/);
  assert.match(english, /Re\(s\) > 7\/8[^\n]*boundary itself/);
  assert.match(english, /We have not reviewed the full proof or rerun the checker/);
  assert.match(literals, /本项目没有复核/, 'external RH claims stay attributed and unreviewed');
  assert.equal(api.scanText('完成了 RH 的 87.5%').forbidden.length, 1);
});

test('first-layer beginner copy stays free of repo and packaging jargon', async () => {
  const jargonRe = /旧包|原研究|本包副本|N40|N=40|N=100|30\/60 位求根|重评估残差|数值交付物|历史快照|源码快照|explore_prime_waves\.py|run_zero_precision\.py/;
  const sceneSource = await readFile(join(root, 'presentation/unified/scene.js'), 'utf8');
  const pageSource = await readFile(join(root, 'presentation/unified/page.html'), 'utf8');
  const appSource = await readFile(join(root, 'presentation/unified/app.js'), 'utf8');

  const sliceBetween = (src, startMarker, endMarker, label) => {
    const s = src.indexOf(startMarker);
    const e = src.indexOf(endMarker, s);
    assert.ok(s >= 0 && e > s, `could not slice ${label}`);
    return withCopy(src.slice(s, e));
  };

  // 1. The actual classroom boards, shelf, screen and hover copy.
  const sceneChecks = [
    ['research boards', sliceBetween(sceneSource, 'const researchBoards =', 'function drawResearchBoardDiagram', 'research boards')],
    ['scene media & shelf labels', sliceBetween(sceneSource, 'const meta = {', 'const frameMat =', 'scene media') + '\n' + sliceBetween(sceneSource, 'const shelfMeta = {', 'const oakMat =', 'scene shelf')],
    ['scene describeHit fallbacks', sliceBetween(sceneSource, 'function describeHit(', 'function probeHover(', 'scene describeHit')],
    ['scene story chalkboards', sliceBetween(sceneSource, "key === 'story-legacy'", "key === 'intro-primes'", 'scene story chalkboards')]
  ];
  for (const [label, chunk] of sceneChecks) {
    const m = chunk.match(jargonRe);
    assert.equal(m, null, `${label} leaked beginner jargon: ${m?.[0]}`);
  }

  // 2. page.html HUD, deck switch, welcome ribbon & 5-station rail
  const htmlChunk = sliceBetween(pageSource, 'id="roomLoadingVeil"', 'id="workspaceSubdock"', 'page.html HUD');
  const hm = htmlChunk.match(jargonRe);
  assert.equal(hm, null, `page.html HUD leaked beginner jargon: ${hm?.[0]}`);

  // 3. app.js classroom-story titles/bodies, SPATIAL_PINS, READER_LABELS, RESEARCH_QUESTS card faces
  const appChecks = [
    ['classroomStoryDeck', sliceBetween(appSource, 'function buildClassroomStoryDeck()', 'const classroomStoryDeck =', 'classroomStoryDeck')],
    ['SPATIAL_PINS', sliceBetween(appSource, 'const SPATIAL_PINS =', 'let spatialPinNodes =', 'SPATIAL_PINS')],
    ['READER_LABELS', sliceBetween(appSource, 'const READER_LABELS =', 'function provenanceOf(', 'READER_LABELS')]
  ];
  for (const [label, chunk] of appChecks) {
    const m = chunk.match(jargonRe);
    assert.equal(m, null, `${label} leaked beginner jargon: ${m?.[0]}`);
  }

  // Old RESEARCH_QUESTS task cards were removed with the old classroom; the tool bench and desk use research-level labels.
  assert.ok(!appSource.includes('const RESEARCH_QUESTS ='), 'old RESEARCH_QUESTS task cards are deleted');
  const bookSource = await readFile(join(root, 'presentation/unified/book-reader.js'), 'utf8');
  assert.ok(withCopy(bookSource).includes('扉页') && withCopy(bookSource).includes('三分钟导读') && withCopy(bookSource).includes('逐段精读') && withCopy(bookSource).includes('论证结构') && withCopy(bookSource).includes('看讲解短片'), 'book reader offers layered archive pages plus rear-wall cinema link');
});

test('3D classroom aesthetics upgrade preserves budgets, Chinese cinema and board labels, mood toggle and orbit inspect', async () => {
  const fxSource = await readFile(join(root, 'presentation/unified/stage-fx.js'), 'utf8');
  assert.ok(Buffer.byteLength(fxSource, 'utf8') <= 35 * 1024, 'stage-fx.js must stay within 35 KB budget');
  assert.ok(fxSource.includes('setMood'), 'stage-fx.js must support setMood');

  const sceneSource = await readFile(join(root, 'presentation/unified/scene.js'), 'utf8');
  for (const sym of ['makeWoodTexture', 'applyChalkDust', 'drawResearchBoardDiagram', 'buildMediaScreen', 'setAtmosphere', 'setOrbitMode', 'setFocusSpot']) {
    assert.ok(sceneSource.includes(sym), `scene.js must include ${sym}`);
  }
  assert.ok(!sceneSource.includes('CLASSROOM SCREEN'), 'East-wall cinema screen must not show English CLASSROOM SCREEN label');
  assert.ok(!sceneSource.includes('DURATION ${'), 'East-wall cinema screen must not show English DURATION label');

  const pageSource = await readFile(join(root, 'presentation/unified/page.html'), 'utf8');
  assert.match(pageSource, /id="moodToggle"/, 'page.html must include #moodToggle');
  assert.match(pageSource, /class="pin-dot"|pin-dot/, 'page.html must style pulsing hotspot dots');
});

test('beginner-first opened panels use progressive disclosure and shelf guidance', async () => {
  const explSource = await readFile(join(root, 'presentation/unified/explorable.js'), 'utf8');
  assert.ok(explSource.includes("advFold.dataset.explAdvanced = 'true'"), 'Board 01 must tuck counterfactual controls inside data-expl-advanced fold');
  assert.ok(withCopy(explSource).includes('深绿折线：') && withCopy(explSource).includes('青色曲线：'), 'Board 01 must include color look-here legend');

  const appSource = await readFile(join(root, 'presentation/unified/app.js'), 'utf8');
  // The number of summed waves is now one site-wide value (world, classroom and iPad read the same store), so Board 01 may no longer
  // start from a private K=10. What the old check protected — steps visible the moment the board opens — is asserted on the shared value.
  // Old board 01 / quest studio were removed; the research room keeps progressive disclosure for methods & limits.
  assert.ok(!withCopy(appSource).includes('没看懂「ζ 函数」和「零点」从哪来'), 'old classroom board 01 copy is removed');
  assert.ok(appSource.includes("initialK: store.get('waves')"), 'the shared lab starts from the site-wide wave count');
  const stateSource = await readFile(join(root, 'presentation/unified/place-state.js'), 'utf8');
  assert.ok(Number(/waves: \[ (\d+)/.exec(stateSource)?.[1]) >= 10, 'the shared default must show prime steps immediately');
  const bookSource = await readFile(join(root, 'presentation/unified/book-reader.js'), 'utf8');
  const toolsSource = await readFile(join(root, 'presentation/unified/research-tools.js'), 'utf8');
  assert.ok(toolsSource.includes("rt-fold") && referencedCopy(toolsSource).includes("方法与局限"), 'tool methods and limits stay tucked in a fold');
  assert.ok(referencedCopy(bookSource).includes('为什么推荐它？'), 'book reader explains the choice of each reference');
});

test('handheld iPad trigger uses a 3D miniature component and mounts a sculptural 3D stage', async () => {
  const pageSource = await readFile(join(root, 'presentation/unified/page.html'), 'utf8');
  assert.ok(!withCopy(pageSource).includes('>2D 版<'), 'header button must retire plain 2D 版 text label');
  assert.ok(!withCopy(pageSource).includes('纯文字版'), 'page.html must retire the 纯文字版 label');
  assert.ok(pageSource.includes('hud-ipad-3d') && pageSource.includes('mini-ipad-3d'), 'page.html must render a 3D miniature iPad trigger');
  assert.ok(pageSource.includes('has-ipad-overlay'), 'page.html must keep the live 3D classroom visible behind the iPad');

  const appSource = await readFile(join(root, 'presentation/unified/app.js'), 'utf8');
  assert.ok(!withCopy(appSource).includes('纯文字版'), 'app.js must retire the 纯文字版 label');
  assert.ok(appSource.includes("get label() { return uiText('app.ipad'); }") && referencedCopy(appSource).includes("iPad 交互展台"), 'story registry must identify itself as iPad 交互展台');
  assert.ok(appSource.includes('pin-zone-desk'), 'app.js must add a spatial pin for the desk location');
  assert.ok(appSource.includes('setBackgroundIdle'), 'app.js must throttle the live background classroom while iPad is held');

  const storySource = await readFile(join(root, 'presentation/unified/story.js'), 'utf8');
  for (const sym of ['createIpadSculptureStage', 'ipad-sculpture-stage', 'ipad-chapter-rail', 'analyzeUserNumber', 'setAtmosphere']) {
    assert.ok(storySource.includes(sym), `story.js must implement ${sym}`);
  }
  for (const appName of ['素数声波', '前 100 个零点', '7/8 示意图', '真假翻牌', '零点间距', '查看百点音阶尺', '百点音阶尺', '零基础入门地图', '书单、课程与论文', '7/8 无零半平面导读', '研究起点与提问']) {
    assert.ok(withCopy(storySource).includes(appName), `iPad sculptural stage must include destination ${appName}`);
  }
  for (const gone of ['65秒短片', '两套讲义', '来源与续做指南', '海面地形模型', '60位验算台', '两种精度', 'deliverable:experiment:openai-7-8']) {
    assert.ok(!withCopy(storySource).includes(gone), `iPad sculptural stage must not retain removed destination ${gone}`);
  }
  const jargonRe = /旧包|原研究|本包副本|N40|N=40|N=100|30\/60 位求根|重评估残差|数值交付物|历史快照|源码快照|explore_prime_waves\.py|run_zero_precision\.py/;
  const desktopSlice = withCopy(storySource.slice(storySource.indexOf('const TRUTH_TABS ='), storySource.indexOf('// ── Evidence drawer') > -1 ? storySource.indexOf('// ── Evidence drawer') : storySource.indexOf('function createStoryPresentation(')));
  assert.ok(desktopSlice.length > 300, 'expected desktopSlice');
  const jm = desktopSlice.match(jargonRe);
  assert.equal(jm, null, `iPad sculptural stage copy leaked beginner jargon: ${jm?.[0]}`);

  const internalRe = /v0\.|构建 |（开发中）|本包|旧包|原包|随包|包内|原研究|原作者|历史快照|源码快照/;
  const im = desktopSlice.match(internalRe);
  assert.equal(im, null, `iPad sculptural stage copy leaked internal text: ${im?.[0]}`);

  const explSource = await readFile(join(root, 'presentation/unified/explorable.js'), 'utf8');
  const msStart = explSource.indexOf('const MILESTONES =');
  const msEnd = explSource.indexOf('function renderZeroFreeTimeline', msStart);
  assert.ok(msStart > 0 && msEnd > msStart);
  assert.equal(withCopy(explSource.slice(msStart, msEnd)).match(/3344da59|固定提交|上游主稿|本地未复核/), null, 'MILESTONES must not leak internal repo/commit wording');

  const sceneSource = await readFile(join(root, 'presentation/unified/scene.js'), 'utf8');
  const wallStart = sceneSource.indexOf('const researchBoards');
  const wallEnd = sceneSource.indexOf('function drawResearchBoardDiagram', wallStart);
  assert.ok(wallStart > 0 && wallEnd > wallStart);
  const boardSlice = withCopy(sceneSource.slice(wallStart, wallEnd));
  assert.match(boardSlice, /算过 100 个零点，够了吗？/);
  assert.doesNotMatch(boardSlice, /剩余值|在副本里|本地未跑|30 位|60 位/);

  const libStart = appSource.indexOf('const READER_LABELS =');
  const libEnd = appSource.indexOf('function renderDirQuickTabs', libStart);
  assert.ok(libStart > 0 && libEnd > libStart);
  const libSlice = withCopy(appSource.slice(libStart, libEnd));
  assert.equal(libSlice.match(/原始档案|本包|旧包|原研究|N40|求根|残差/), null, 'Library labels must stay free of internal wording');
  assert.ok(!withCopy(appSource).includes('这个包里的全部内容'), 'Library summary must not say 这个包里的全部内容');
});

test('first-visit calm welcome card and the eight-scene story fallback stay inside claim boundaries', async () => {
  const pageSource = await readFile(join(root, 'presentation/unified/page.html'), 'utf8');
  for (const needle of ['id="guidedStageCard"', 'id="exploreModeBtn"', 'first-visit-calm', '黎曼猜想.science']) {
    assert.ok(withCopy(pageSource).includes(needle), `page.html must include ${needle}`);
  }
  const sceneSource = await readFile(join(root, 'presentation/unified/scene.js'), 'utf8');
  for (const sym of ['buildPrimeGalaxyHologram', 'setPrimeGalaxyState', 'focusPrimeGalaxy', 'setSurfaceTheaterMode', 'triggerSurfaceHeartbeat', 'setSurfaceProbe', 'setSurfaceHistoryYear']) {
    assert.ok(sceneSource.includes(sym), `scene.js must include ${sym}`);
  }
  const appSource = await readFile(join(root, 'presentation/unified/app.js'), 'utf8');
  for (const sym of ['startGuidedWalkthrough', 'unlockExploreMode', 'analyzeUserNumber', 'focusPrimeGalaxy', 'setPrimeGalaxyState', 'setSurfaceTheaterMode', 'triggerSurfaceHeartbeat', 'setSurfaceProbe', 'setSurfaceHistoryYear']) {
    assert.ok(appSource.includes(sym), `app.js must include ${sym}`);
  }
  assert.ok(!appSource.includes('const GUIDED_STOPS'), 'the old five-act walkthrough must be gone; the eight-scene story is the fallback');
  assert.ok(appSource.includes('t.drawings();'), 'without WebGL2 the story falls back to the eight drawings');
  const explSource = await readFile(join(root, 'presentation/unified/explorable.js'), 'utf8');
  assert.ok(explSource.includes('quickDetuneBtn.addEventListener') && referencedCopy(explSource).includes('把第一盏灯往右移'), 'explorable.js must support 1-click detune button');
  for (const banned of ['RH 仍未解决', 'RH 已被证明', '已获 Clay', '10 万亿']) {
    assert.ok(!appSource.includes(banned), `app.js must not contain banned claim phrase: ${banned}`);
    assert.ok(!pageSource.includes(banned), `page.html must not contain banned claim phrase: ${banned}`);
    assert.ok(!explSource.includes(banned), `explorable.js must not contain banned claim phrase: ${banned}`);
    assert.ok(!sceneSource.includes(banned), `scene.js must not contain banned claim phrase: ${banned}`);
  }
  const jargonRe = /旧包|原研究|本包副本|N40|N=40|N=100|30\/60 位求根|重评估残差|数值交付物|历史快照|源码快照|explore_prime_waves\.py|run_zero_precision\.py/;
  const sIdx = sceneSource.indexOf('function buildPrimeGalaxyHologram()');
  const eIdx = sceneSource.indexOf('function setSurfaceTheaterMode', sIdx);
  if (sIdx > 0 && eIdx > sIdx) {
    assert.equal(sceneSource.slice(sIdx, eIdx).match(jargonRe), null, 'Planetarium hologram must stay free of beginner jargon');
  }
});

test('direct quick-labs, spatial anchors, catalog labs/reset, spine consistency and 900px drawer clearance stay intact', async () => {
  const [sceneSource, pageSource, cssSource, appSource] = await Promise.all([
    readFile(join(root, 'presentation/unified/scene.js'), 'utf8'),
    readFile(join(root, 'presentation/unified/page.html'), 'utf8'),
    readFile(join(root, 'presentation/unified/story.css'), 'utf8'),
    readFile(join(root, 'presentation/unified/app.js'), 'utf8')
  ]);

  // 1. Dynamic 3D anchor projection in scene.js
  assert.ok(sceneSource.includes('function resolveAnchorWorldPos(pt)'), 'scene.js must define resolveAnchorWorldPos');
  assert.match(sceneSource, /board-\\d|\^board-\(\\d\+\)\$/);
  assert.ok(sceneSource.includes("pt.anchor === 'east-screen'"), 'scene.js must resolve east-screen anchor');

  // 2. the old quick-labs strip and deck switch are gone; the room's only secondary nav is 黑板 / 实验台 / 书架
  assert.ok(!pageSource.includes('data-quick-lab'), 'quick-lab strip must leave the interface');
  assert.ok(!pageSource.includes('data-deck-switch'), 'deck switch must leave the interface');
  assert.ok(!pageSource.includes('id="classroomQuickLabs"') && !pageSource.includes('id="boardDeckSwitch"'));
  assert.ok(pageSource.includes('id="researchRoom"') && !pageSource.includes('id="roomZones"'), 'old three-zone nav is replaced by the research room');
  assert.ok(pageSource.includes('.spatial-pin.is-right-edge:hover'), 'page.html must unfurl right-edge spatial pins leftward');
  assert.ok(pageSource.includes('.spatial-pins.is-hidden .spatial-pin,body.first-visit-calm .spatial-pins .spatial-pin,body.guided-active .spatial-pins .spatial-pin{pointer-events:none!important}'), 'page.html must block pointer events on hidden spatial pins');
  assert.ok(withCopy(pageSource).includes('搜台阶、灯、红线、教室或任意资料…'), 'page.html must update #dirSearch placeholder');

  // 3. app.js pins, station names from PlaceState, spine mapping, catalog homes & reset
  for (const pinId of ['pin-zone-wall', 'pin-zone-shelf', 'pin-zone-screen', 'pin-zone-bench', 'pin-zone-desk']) {
    assert.ok(appSource.includes(`id: '${pinId}'`), `app.js must register ${pinId}`);
  }
  for (const pinId of ['pin-openai', 'pin-legacy-ruler', 'pin-surface', 'pin-spacing', 'pin-proof', 'pin-east-film']) {
    assert.ok(!appSource.includes(`id: '${pinId}'`), `removed pin ${pinId} must leave the classroom`);
  }
  assert.ok(appSource.includes('const STATION_ORDER = PlaceState.STATIONS.map(p => p.station);'), 'station order must come from PLACES');
  assert.ok(!appSource.includes('STATION_LABELS'), 'station labels must come from PLACES');
  assert.ok(appSource.includes("activeStoryChapterId === 'story:seven-eighths' || activeStoryChapterId === 'story:limits' || activeStoryChapterId === 'board:2026') return uiText('app.stopLine')"));
  assert.ok(appSource.includes("activeStoryChapterId === 'story:legacy' || activeStoryChapterId === 'story:precision' || activeStoryChapterId === 'board:machine') return uiText('app.bench')"));
  assert.ok(appSource.includes("const currentHome = (inWorld() || store.get('inside')) ? (store.get('place') === 'front' ? 'all' : store.get('place')) : inRoom() ? 'room' : 'all';"));
  assert.ok(appSource.includes('const disp = readerLabel(item);') && appSource.includes('function libraryHomeOf(entry)') && appSource.includes('function libraryTotal()'));

  const pinVisStart = appSource.indexOf('function syncSpatialPinsVisibility()');
  const pinVisEnd = appSource.indexOf('function updateSpatialPins()', pinVisStart);
  assert.ok(pinVisStart > 0 && pinVisEnd > pinVisStart, 'app.js must define syncSpatialPinsVisibility');
  const pinVisSlice = appSource.slice(pinVisStart, pinVisEnd);
  assert.ok(!pinVisSlice.includes("boardStudyId === 'classroom-story'"), 'syncSpatialPinsVisibility must stay visible across board decks');
  assert.ok(pinVisSlice.includes('pinVisibleAt'), 'spatial pins must follow the current zone');

  const chromeStart = appSource.indexOf('function syncSectionChrome()');
  const chromeEnd = appSource.indexOf('function renderDeskIpadPreview()', chromeStart);
  assert.ok(chromeStart > 0 && chromeEnd > chromeStart, 'app.js must define syncSectionChrome');
  const chromeSlice = appSource.slice(chromeStart, chromeEnd);
  assert.ok(chromeSlice.includes('zoneNav.hidden = true;'), 'old three-zone navigation stays hidden; research room has its own five-place nav');
  assert.ok(chromeSlice.includes('syncResearchRoom();'), 'syncSectionChrome must mount/show the research room');
  assert.ok(appSource.includes("$('catalogSpineLbl').textContent = uiText('app.libraryCount', libraryTotal())"), 'the catalog spine shows the unified total');
  assert.ok(appSource.includes("label: uiText('app.allCount', libraryTotal())"), 'the All filter uses the same total');
  assert.ok(chromeSlice.includes('updateSpatialPins();'), 'syncSectionChrome must call updateSpatialPins()');

  const labStart = appSource.indexOf('const INTERACTIVE_LAB_ENTRIES =');
  const labEnd = appSource.indexOf('function renderDirQuickTabs()', labStart);
  assert.ok(labStart > 0 && labEnd > labStart, 'app.js must define INTERACTIVE_LAB_ENTRIES');
  const labSlice = withCopy(appSource.slice(labStart, labEnd));
  for (const pair of [['lab:prime-wave', 'story:strip'], ['lab:zero-table', 'story:zero-table'], ['lab:strip-78', 'story:seven-eighths'], ['lab:zero-repulsion', 'story:legacy'], ['lab:myth-cards', 'story:limits']]) {
    assert.ok(labSlice.includes(pair[0]) && labSlice.includes(pair[1]), `INTERACTIVE_LAB_ENTRIES must map ${pair[0]} -> ${pair[1]}`);
  }
  const bannedRe = /旧包|原研究|本包副本|N40|N=40|N=100|30\/60 位求根|重评估残差|数值交付物|历史快照|源码快照|原始档案|本包|残差|RH 仍未解决|RH 已被证明|已获 Clay|10 万亿/;
  assert.equal(labSlice.match(bannedRe), null, 'INTERACTIVE_LAB_ENTRIES must pass jargon and claim boundary checks');
  const roomStart = pageSource.indexOf('id="researchRoom"');
  assert.ok(roomStart > 0, 'page.html must carry #researchRoom');

  // 4. story.css responsive drawer clearance and mobile mini iPad lift
  assert.match(cssSource, /top:78px;left:auto;right:14px;bottom:14px;/);
  const mq900 = cssSource.slice(cssSource.indexOf('@media (max-width:900px)'), cssSource.indexOf('@media (max-width:680px)', cssSource.indexOf('@media (max-width:900px)')));
  assert.ok(mq900.includes('top:106px;left:auto;right:10px;bottom:10px;') && mq900.includes('width:min(410px,calc(100vw - 20px));'), '900px rule must keep #focusDrawer right-aligned below two-row Dock');
  const mq680 = cssSource.slice(cssSource.indexOf('@media (max-width:680px)', cssSource.indexOf('@media (max-width:900px)')), cssSource.indexOf('@media (max-width:560px)'));
  assert.ok(mq680.includes('top:auto;left:0;right:0;bottom:0;width:100%'), '680px rule must override width back to 100%');
  assert.ok(mq680.includes('bottom:108px!important;right:10px!important'), '680px rule must lift mini iPad above bottom dual strips');
});

test('3D classroom <-> iPad 5-chapter unification, localized 7/8 boards, cinema mode and mobile galaxy clearance hold', async () => {
  const [appSource, sceneSource, cssSource] = await Promise.all([
    readFile(join(root, 'presentation/unified/app.js'), 'utf8'),
    readFile(join(root, 'presentation/unified/scene.js'), 'utf8'),
    readFile(join(root, 'presentation/unified/story.css'), 'utf8')
  ]);

  // 1. five lamps come from PLACES; old six boards / truth-hub / localized 7/8 boards are removed and redirect
  assert.ok(appSource.includes('PlaceState.STATIONS') && appSource.includes('function renderStationNav()'), 'the five lamps must be built from PLACES');
  for (const id of ['board:1859', 'board:1896', 'board:1932', 'board:machine', 'board:2026', 'board:you']) assert.ok(!appSource.includes(`id: '${id}'`), `old board ${id} must be removed`);
  assert.ok(!withCopy(appSource).includes('▶ 观看 65 秒短片'), 'old 65s film button must be removed from story:strip');
  assert.ok(appSource.includes('LEGACY_BOARD_TARGETS') && appSource.includes("'board:2026': { archiveId: 'archive:oai-family-384' }"), 'legacy board links redirect to the research room');
  assert.ok(!appSource.includes('const OPENAI_78_BOARD_ZH ='), 'old localized 7/8 board copy is removed');
  assert.ok(!appSource.includes('function renderTruthHubBody('), 'old truth-hub side card is removed');
  assert.ok(appSource.includes("function openTruthHub(opts = {}) { return openResearchView('shelf'); }"), 'truth hub redirects to the shelf (claims & sources)');
  assert.ok(!appSource.includes("['gallery', '3D 地形与 21 图集']"), 'old 21-figure gallery sub-tab must be removed');
  assert.ok(appSource.includes("'kb:source-guide': 'sea'"), 'the 7/8 guide remains at station 04');

  // 3. 04 素数 standalone 3D Prime Galaxy station & mobile floating iPad hide rules
  for (const needle of [
    'function openPrimeGalaxyStation()',
    'function exitPrimeGalaxyStation(',
    'function renderPrimeGalaxyCard()',
    "document.body.classList.toggle('galaxy-station-active', showGalaxyStation);",
    '04 · 素数银河星云',
    "button(uiText('app.listen'), hActs, () => startStory(0)"
  ]) {
    assert.ok(withCopy(appSource).includes(needle), `app.js must include standalone galaxy contract: ${needle}`);
  }
  assert.ok(appSource.includes("if (name === 'planetarium') {\n      openPrimeGalaxyStation();"), "goToStation('planetarium') must enter standalone galaxy mode");
  const mq680 = cssSource.slice(cssSource.indexOf('@media (max-width:680px)', cssSource.indexOf('@media (max-width:900px)')), cssSource.indexOf('@media (max-width:560px)'));
  assert.ok(mq680.includes('body.guided-active button.desk-ipad-corner.hud-ipad-3d') && mq680.includes('body.galaxy-station-active button.desk-ipad-corner.hud-ipad-3d'), '680px media query must hide floating iPad during guided and galaxy modes');

  // 4. scene.js chalk diagrams remain for the story; the research room keeps claim boundaries in its archive data
  const scene78Start = sceneSource.indexOf("} else if (key === 'question') {");
  const scene78End = sceneSource.indexOf("} else if (key === 'zeros'", scene78Start + 100);
  assert.ok(scene78Start > 0 && scene78End > scene78Start, 'scene.js must contain openai-7-8 drawChalkDiagram branches');
  const scene78Slice = sceneSource.slice(scene78Start, scene78End);
  assert.match(referencedCopy(scene78Slice), /不含 7\/8 线/);
  assert.match(referencedCopy(scene78Slice, 'en'), /Excludes the line Re\(s\) = 7\/8/);
  assert.doesNotMatch(withCopy(sceneSource) + referencedCopy(sceneSource, 'en'), /≠\s*87\.5%/);
  assert.match(referencedCopy(sceneSource), /不能证明黎曼猜想/);
  assert.match(referencedCopy(sceneSource, 'en'), /Cannot prove RH/);

  // 5. slim presentation removes legacy package/video/Open-Science-guide targets across UI modules
  const [notesSource, storyUiSource, explUiSource] = await Promise.all([
    readFile(join(root, 'presentation/unified/world-notes.js'), 'utf8'),
    readFile(join(root, 'presentation/unified/story.js'), 'utf8'),
    readFile(join(root, 'presentation/unified/explorable.js'), 'utf8')
  ]);
  for (const [name, src] of [['app.js', appSource], ['world-notes.js', notesSource], ['story.js', storyUiSource], ['explorable.js', explUiSource]]) {
    for (const removed of ['deliverable:narrative:legacy-rh', 'deliverable:gallery:legacy-rh', 'deliverable:proof:legacy-rh', 'deliverable:experiment:legacy-rh', 'reference:source:legacy-rh:', 'guide:interactive-research', 'guide:starter-templates', 'kb:sources', 'kb:claims', 'kb:questions']) {
      assert.ok(!src.includes(removed), `${name} must not target removed item ${removed}`);
    }
  }
  for (const src of [appSource, sceneSource, notesSource, storyUiSource, explUiSource]) {
    assert.doesNotMatch(src, /open[-_]science|native-film|zero-precision|deliverable:experiment:openai-7-8|run_zero_precision|\bN(20|40)\b/i);
  }
  for (const lab of ['lab:zero-table', 'lab:prime-wave', 'lab:zero-repulsion', 'lab:myth-cards', 'lab:strip-78']) {
    assert.ok(storyUiSource.includes(`svc.openItem?.('${lab}')`), `2D view must open ${lab}`);
    assert.ok(appSource.includes(`id: '${lab}'`), `${lab} must exist in the classroom`);
  }
  assert.equal(notesSource.split("services.openItem('lab:zero-table')").length - 1, 4, 'both layouts link waves and lamps to the classroom table');

  const mediaStart = appSource.indexOf('function renderMediaContent(');
  const mediaEnd = appSource.indexOf('const INTRO_WIDGET_LEADS =', mediaStart);
  assert.ok(mediaStart > 0 && mediaEnd > mediaStart);
  const mediaSlice = appSource.slice(mediaStart, mediaEnd);
  assert.ok(!mediaSlice.includes('NATIVE RESEARCH FILM'), 'renderMediaContent must not expose English NATIVE RESEARCH FILM label');
  assert.ok(!withCopy(mediaSlice).includes('去片头 4K'), 'renderMediaContent must not expose 去片头 4K engineering copy');
});

test('targeted review fixes preserve responsive theater clearance, 1024px galaxy clearance, standalone table access, night-mode zeta-bridge contrast and state hygiene', async () => {
  const [appSource, cssSource] = await Promise.all([
    readFile(join(root, 'presentation/unified/app.js'), 'utf8'),
    readFile(join(root, 'presentation/unified/story.css'), 'utf8')
  ]);

  // B-1 & m-4: desktop theater clearance above .hud-top + responsive overrides + full-screen mobile theater
  assert.ok(cssSource.includes('top:calc(50% + 36px);'), 'desktop theater modal must clear .hud-top at 1024x768 and 1440x900');
  assert.ok(cssSource.includes('height:min(calc(100vh - 108px),800px);'), 'desktop theater modal height must leave top/bottom breathing room');
  const mq960 = cssSource.slice(cssSource.indexOf('@media (max-width:960px)'), cssSource.indexOf('@media (max-width:900px)'));
  assert.ok(mq960.includes('body.mode-classroom:not(.mode-story) .drawer.is-theater') && mq960.includes('transform:translateY(0)'), '960px media query must reset centered transform cleanly');
  const mq900 = cssSource.slice(cssSource.indexOf('@media (max-width:900px)'), cssSource.indexOf('@media (max-width:680px)', cssSource.indexOf('@media (max-width:900px)')));
  assert.ok(mq900.includes('body.mode-classroom:not(.mode-story) .drawer.is-theater{top:106px;left:10px;right:10px;bottom:10px}'), '900px media query must clear two-row Dock for theater modal');
  const mq680 = cssSource.slice(cssSource.indexOf('@media (max-width:680px)', cssSource.indexOf('@media (max-width:900px)')), cssSource.indexOf('@media (max-width:560px)'));
  assert.ok(
    mq680.includes('body.mode-classroom:not(.mode-story) .drawer.is-theater,')
    && mq680.includes('top:0;left:0;right:0;bottom:0;width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;transform:none;border-radius:0;')
    && mq680.includes('min-height:0;aspect-ratio:16 / 9;height:auto;max-height:44vh;'),
    '680px media query must make mobile classroom theater full-screen with unclipped 16:9 video'
  );

  // M-1: hide corner mini-iPad at <=1180px during guided/galaxy modes
  const mq1180Start = cssSource.indexOf('@media (max-width:1180px)');
  const mq1180End = cssSource.indexOf('@media (max-width:1120px)');
  assert.ok(mq1180Start > 0 && mq1180End > mq1180Start, 'story.css must define @media (max-width:1180px)');
  const mq1180 = cssSource.slice(mq1180Start, mq1180End);
  assert.ok(
    mq1180.includes('body.guided-active button.desk-ipad-corner.hud-ipad-3d')
    && mq1180.includes('body.galaxy-station-active button.desk-ipad-corner.hud-ipad-3d')
    && mq1180.includes('opacity:0;pointer-events:none'),
    '1180px media query must hide floating mini-iPad during guided and galaxy modes'
  );

  // M-2: the classroom can reach the mathematical tools without a recorded session.
  assert.ok(appSource.includes("const zeroTableKey = 'zero-table';"));
  assert.ok(appSource.includes("selectZero?.(zeroTableKey, st.zero, false)"));
  assert.ok(appSource.includes("if (opts.tool) return openMathTool(opts.tool);"));
  assert.ok(appSource.includes("window.ResearchTools?.render(panel, id"));
  assert.doesNotMatch(appSource, /updateModernRun|deliverable:experiment:openai-7-8/);

  // M-3: night-mode light Field-Note overrides for zeta-bridge-card inside .fn-sheet
  for (const sel of [
    'body.room-night .fn-sheet .zeta-bridge-card{',
    'body.room-night .fn-sheet .zeta-bridge-card .zb-tab{',
    'body.room-night .fn-sheet .zeta-bridge-card .zb-formula,',
    'body.room-night .fn-sheet .zeta-bridge-card .zb-formula code{',
    'body.room-night .fn-sheet .zeta-bridge-card .zb-eq-tag{',
    'body.room-night .fn-sheet .zeta-bridge-card .zb-chip{',
    'body.room-night .fn-sheet .zeta-bridge-card .zb-copy{',
    'body.room-night .fn-sheet .zeta-bridge-card .zb-note{',
    'body.room-night .fn-sheet .zeta-bridge-card .zb-next-row button{'
  ]) {
    assert.ok(cssSource.includes(sel), `story.css must include night-mode light override: ${sel}`);
  }

  // m-1: old truth hub redirects to the research shelf instead of opening a side card
  assert.ok(appSource.includes("function openTruthHub(opts = {}) { return openResearchView('shelf'); }"), 'openTruthHub redirects to the shelf');

  // m-2: iPad pickup carries the room zone along and keeps the galaxy atmosphere steady
  assert.ok(appSource.includes("const zone = storyDriver?.getRoomZone?.() || 'board';"), 'enterClassroom must return to the classroom zone the iPad was opened at');
  assert.ok(appSource.includes('if (snap) closeDrawers(false, { keepPrimeGalaxy: true });'), 'pickupIpad must not prematurely revert galaxy atmosphere');
  assert.ok(appSource.includes("$('switchToEditorial').addEventListener('click', () => {") && appSource.includes('pickupIpad();'), 'the desk iPad opens the room iPad in-classroom and uses pickupIpad outside');
  assert.ok(appSource.includes('if (primeGalaxyActive) galaxyMoodManualOverride = true;'), 'iPad toggleAtmosphere must flag manual galaxy mood override');

  // m-5: the rear-wall cinema and guide work independently of old media and gallery entries.
  assert.ok(appSource.includes("classroomDriver?.focusVista?.('media');"));
  const catalog = JSON.parse(await readFile(join(root, 'presentation/catalog.json'), 'utf8'));
  const guide = catalog.resources.find(item => item.id === 'kb:source-guide');
  const text = await readFile(join(root, guide.path), 'utf8');
  assert.match(text, /开半平面 .*Re\(s\) > 7\/8.*没有零点.*大于号不带等号.*没有说虚线上有没有零点/, 'linked guide must retain the open half-plane boundary');
  assert.doesNotMatch(appSource, /native-film|film:classroom-cut|film:riemann-zeros-residuals/);
  assert.ok(!appSource.includes("appendStationNav(parent, 'media')"), 'dead appendStationNav(parent, media) call must be removed');
});
