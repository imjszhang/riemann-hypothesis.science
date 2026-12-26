import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { getUnifiedSourcePaths } from '../scripts/build-unified-presentation.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const loadStory = async () => {
  const source = await readFile(join(root, 'presentation/unified/story.js'), 'utf8');
  const sandbox = { Math, Number, String, Boolean, Array, Map, Object, Promise, RegExp };
  sandbox.window = sandbox;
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
  for (const id of ['roomLoadingVeil', 'spatialRail', 'cursorTooltip', 'spatialPins', 'roomZones', 'backToWorld', 'moreMenu', 'eastWallCue', 'drawerBackBtn', 'imageLightbox', 'uiToast', 'dirQuickTabs', 'welcomeRibbon', 'glossaryPopover']) {
    assert.match(template, new RegExp(`id="${id}"`), `template must include #${id}`);
  }
  const appSource = await readFile(join(root, 'presentation/unified/app.js'), 'utf8');
  assert(!/<\/script>/i.test(appSource), 'app.js must stay inline-safe');
  for (let i = 1; i <= 21; i++) {
    const key = `'fig-${String(i).padStart(2, '0')}'`;
    assert(appSource.includes(key), `FIGURE_ZH_GUIDE must cover ${key}`);
  }
  const sceneSource = await readFile(join(root, 'presentation/unified/scene.js'), 'utf8');
  assert(!/<\/script>/i.test(sceneSource), 'scene.js must stay inline-safe');
  for (const fn of ['buildSurfaceOverlays', 'setSurfaceView', 'setSurface78Zone', 'highlightSurfaceZero']) {
    assert(sceneSource.includes(fn), `scene.js must include ${fn}`);
  }
  for (const key of ['story-strip-half', 'story-strip-78', 'story-legacy', 'story-precision', 'story-limits', 'story-continue']) {
    assert(sceneSource.includes(`'${key}'`), `scene.js must handle chalk diagram ${key}`);
  }
  const fnStart = sceneSource.indexOf('function buildModernInstrument');
  const fnEnd = sceneSource.indexOf('function buildMediaScreen', fnStart);
  assert(fnStart > 0 && fnEnd > fnStart);
  const instrumentSlice = sceneSource.slice(fnStart, fnEnd);
  const plaqueIdx = instrumentSlice.indexOf('createDeskPlaque');
  assert(plaqueIdx > 0);
  const plaqueSlice = instrumentSlice.slice(plaqueIdx, instrumentSlice.indexOf('});', plaqueIdx) + 3);
  assert(!/\bdps\b/i.test(plaqueSlice), 'desk nameplate must not use dps jargon');
  const { api } = await loadStory();
  for (const fn of ['buildCriticalStripWidget', 'buildPrecisionLadderWidget', 'buildForkCommandWidget']) {
    assert.equal(typeof api[fn], 'function', `RiemannStory must export ${fn}`);
  }
});

test('normalized zero spacings show level repulsion on the frozen 100 zeros', async () => {
  const source = await readFile(join(root, 'presentation/unified/explorable.js'), 'utf8');
  const sandbox = { Math, Number, String, Boolean, Array, Map, Object, Set, Float64Array, Uint8Array, RegExp };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  runInNewContext(source, sandbox, { filename: 'explorable.js' });
  const api = sandbox.window.RiemannExplorable;
  assert.equal(typeof api.renderZeroSpacingLab, 'function');
  assert.equal(typeof api.computeNormalizedSpacings, 'function');
  const csv = await readFile(join(root, 'data/legacy-classroom/results/zeros.csv'), 'utf8');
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

test('story numbers are derived from the frozen N40 run, not typed by hand', async () => {
  const { api } = await loadStory();
  const run = JSON.parse(await readFile(join(root, 'data/runs/n40/run.json'), 'utf8'));
  const summary = api.summarizeRun({ id: run.runId, label: 'N40', parameters: run.parameters, rows: run.rows });
  assert.equal(summary.n, 40);
  assert.equal(summary.low, 30);
  assert.equal(summary.high, 60);
  const report = await readFile(join(root, 'data/runs/n40/run-report.md'), 'utf8');
  const fromReport = Object.fromEntries([...report.matchAll(/^\| (\d+) \| [^|]+ \| ([0-9.e-]+) \|$/gm)].map(m => [m[1], Number(m[2])]));
  assert.ok(Math.abs(summary.maxByPrecision[30] / fromReport[30] - 1) < 1e-9, 'max 30-digit residual matches the run report');
  assert.ok(Math.abs(summary.maxByPrecision[60] / fromReport[60] - 1) < 1e-9, 'max 60-digit residual matches the run report');
  assert.equal(summary.improvementOrders, 30);
  assert.ok(summary.zeros.every(z => z.agree >= 28), 'independent 30/60-digit roots share at least 28 leading digits');
  assert.equal(api.formatSci(summary.maxByPrecision[30]).text, '2.3 × 10⁻²⁹');
  assert.equal(api.formatSci(9.96e-5).text, '1.0 × 10⁻⁴');
  assert.equal(api.commonPrefixDigits('14.1347', '14.1349'), 5);
});

test('story copy stays inside the claim register and keeps internal jargon off the first layer', async () => {
  const { api, source } = await loadStory();
  const start = source.indexOf('const BANNED_FIRST_LAYER');
  const end = source.indexOf('const LEGACY_SUBTITLES');
  assert(start > 0 && end > start);
  const copy = source.slice(0, start) + source.slice(end);
  const literals = [...copy.matchAll(/'([^'\\\n]*(?:\\.[^'\\\n]*)*)'|`([^`]*)`/g)].map(m => m[1] ?? m[2]).filter(t => /[\u4e00-\u9fff]/.test(t)).join('\n');
  const scan = api.scanText(literals);
  assert.equal(JSON.stringify(scan.banned), '[]', 'no internal bookkeeping words in story copy');
  assert.equal(JSON.stringify(scan.forbidden), '[]', 'no statements beyond research/CLAIMS.md');
  assert.match(literals, /不证明定理/, 'act 3 keeps the finite-computation limit');
  assert.match(literals, /7\/8 这条线本身不在结论之内/, 'the 7/8 claim keeps its open half-plane boundary');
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
    return src.slice(s, e);
  };

  // 1. scene.js plaques, hover labels & story-legacy/continue chalkboards
  const sceneChecks = [
    ['scene plaques & instruments', sliceBetween(sceneSource, 'mountOnBenchFront({', 'function buildMediaScreen', 'scene plaques')],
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

  const questsBlock = sliceBetween(appSource, 'const RESEARCH_QUESTS =', 'function openShelfHub(', 'RESEARCH_QUESTS');
  const questFaces = [...questsBlock.matchAll(/^\s*(?:title|desc):\s*'([^']*)'/gm)].map(m => m[1]).join('\n');
  assert.ok(questFaces.length > 50, 'expected quest card titles and descriptions');
  const qm = questFaces.match(jargonRe);
  assert.equal(qm, null, `RESEARCH_QUESTS card face leaked beginner jargon: ${qm?.[0]}`);
});

test('3D classroom aesthetics upgrade preserves budgets, Chinese cinema/terminal screens, mood toggle and orbit inspect', async () => {
  const fxSource = await readFile(join(root, 'presentation/unified/stage-fx.js'), 'utf8');
  assert.ok(Buffer.byteLength(fxSource, 'utf8') <= 35 * 1024, 'stage-fx.js must stay within 35 KB budget');
  assert.ok(fxSource.includes('setMood'), 'stage-fx.js must support setMood');

  const sceneSource = await readFile(join(root, 'presentation/unified/scene.js'), 'utf8');
  for (const sym of ['makeWoodTexture', 'applyChalkDust', 'buildTerminalDisplay', 'updateModernDial', 'setAtmosphere', 'setOrbitMode', 'setFocusSpot']) {
    assert.ok(sceneSource.includes(sym), `scene.js must include ${sym}`);
  }
  assert.ok(!sceneSource.includes('CLASSROOM SCREEN'), 'East-wall cinema screen must not show English CLASSROOM SCREEN label');
  assert.ok(!sceneSource.includes('DURATION ${'), 'East-wall cinema screen must not show English DURATION label');

  const pageSource = await readFile(join(root, 'presentation/unified/page.html'), 'utf8');
  assert.match(pageSource, /id="moodToggle"/, 'page.html must include #moodToggle');
  assert.match(pageSource, /class="pin-dot"|pin-dot/, 'page.html must style pulsing hotspot dots');
});

test('beginner-first opened panels use progressive disclosure and Chinese gallery labels', async () => {
  const explSource = await readFile(join(root, 'presentation/unified/explorable.js'), 'utf8');
  assert.ok(explSource.includes("advFold.dataset.explAdvanced = 'true'"), 'Board 01 must tuck counterfactual controls inside data-expl-advanced fold');
  assert.ok(explSource.includes('深绿折线：') && explSource.includes('青色曲线：'), 'Board 01 must include color look-here legend');

  const appSource = await readFile(join(root, 'presentation/unified/app.js'), 'utf8');
  // The number of summed waves is now one site-wide value (world, classroom and iPad read the same store), so Board 01 may no longer
  // start from a private K=10. What the old check protected — steps visible the moment the board opens — is asserted on the shared value.
  const board01 = appSource.slice(appSource.indexOf('没看懂「ζ 函数」和「零点」从哪来'), appSource.indexOf('appendPitchVolumeBridge(body);'));
  assert.ok(/renderPrimeWaveLab\(labMount, \{[^}]*\.\.\.sharedWaveLab\(\)/.test(board01) && !/initialK/.test(board01), 'Board 01 must read the shared wave count');
  assert.ok(appSource.includes("initialK: store.get('waves')"), 'the shared lab starts from the site-wide wave count');
  const stateSource = await readFile(join(root, 'presentation/unified/place-state.js'), 'utf8');
  assert.ok(Number(/waves: \[ (\d+)/.exec(stateSource)?.[1]) >= 10, 'the shared default must show prime steps immediately');
  assert.ok(appSource.includes('const CHAPTER_ZH_LABELS = {'), 'Gallery filters must map legacy English chapter names to Chinese');
  assert.ok(appSource.includes('quest-tier-tabs'), 'Shelf Quest Studio must organize quests into tiered tabs');
});

test('handheld iPad trigger uses a 3D miniature component and mounts a sculptural 3D stage', async () => {
  const pageSource = await readFile(join(root, 'presentation/unified/page.html'), 'utf8');
  assert.ok(!pageSource.includes('>2D 版<'), 'header button must retire plain 2D 版 text label');
  assert.ok(!pageSource.includes('纯文字版'), 'page.html must retire the 纯文字版 label');
  assert.ok(pageSource.includes('hud-ipad-3d') && pageSource.includes('mini-ipad-3d'), 'page.html must render a 3D miniature iPad trigger');
  assert.ok(pageSource.includes('has-ipad-overlay'), 'page.html must keep the live 3D classroom visible behind the iPad');

  const appSource = await readFile(join(root, 'presentation/unified/app.js'), 'utf8');
  assert.ok(!appSource.includes('纯文字版'), 'app.js must retire the 纯文字版 label');
  assert.ok(appSource.includes("label: 'iPad 交互展台'"), 'story registry must identify itself as iPad 交互展台');
  assert.ok(appSource.includes('pin-desk-ipad'), 'app.js must add a spatial pin for the desk iPad');
  assert.ok(appSource.includes('setBackgroundIdle'), 'app.js must throttle the live background classroom while iPad is held');

  const storySource = await readFile(join(root, 'presentation/unified/story.js'), 'utf8');
  for (const sym of ['createIpadSculptureStage', 'ipad-sculpture-stage', 'ipad-chapter-rail', 'analyzeUserNumber', 'setAtmosphere']) {
    assert.ok(storySource.includes(sym), `story.js must implement ${sym}`);
  }
  for (const appName of ['素数声波', '前 100 个零点', '7/8 排雷图', '真假翻牌', '零点排斥', '60位验算台', '百点音阶尺', '零基础入门地图', '书单、课程与论文', '7/8 无零半平面导读', '研究起点与提问']) {
    assert.ok(storySource.includes(appName), `iPad sculptural stage must include destination ${appName}`);
  }
  for (const gone of ['65秒短片', '两套讲义', '来源与续做指南', '海面地形模型']) {
    assert.ok(!storySource.includes(gone), `iPad sculptural stage must not retain removed destination ${gone}`);
  }
  const jargonRe = /旧包|原研究|本包副本|N40|N=40|N=100|30\/60 位求根|重评估残差|数值交付物|历史快照|源码快照|explore_prime_waves\.py|run_zero_precision\.py/;
  const desktopSlice = storySource.slice(storySource.indexOf('const TRUTH_TABS ='), storySource.indexOf('// ── Evidence drawer') > -1 ? storySource.indexOf('// ── Evidence drawer') : storySource.indexOf('function createStoryPresentation('));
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
  assert.equal(explSource.slice(msStart, msEnd).match(/3344da59|固定提交|上游主稿|本地未复核/), null, 'MILESTONES must not leak internal repo/commit wording');

  const sceneSource = await readFile(join(root, 'presentation/unified/scene.js'), 'utf8');
  const termStart = sceneSource.indexOf('function buildTerminalDisplay');
  const termEnd = sceneSource.indexOf('proceduralTextures.add(tex)', termStart);
  assert.ok(termStart > 0 && termEnd > termStart);
  assert.equal(sceneSource.slice(termStart, termEnd).match(/已记录 · 未复核|本项目未重跑/), null, 'Terminal screen must stay free of internal wording');
  const boardSlice = sceneSource.slice(sceneSource.indexOf("key === 'story-precision'"), sceneSource.indexOf("key === 'story-continue'") + 400);
  assert.equal(boardSlice.match(/剩余值|在副本里|本地未跑/), null, 'Chalkboards 04-06 must stay free of internal wording');

  const libStart = appSource.indexOf('const READER_LABELS =');
  const libEnd = appSource.indexOf('function renderDirQuickTabs', libStart);
  assert.ok(libStart > 0 && libEnd > libStart);
  const libSlice = appSource.slice(libStart, libEnd);
  assert.equal(libSlice.match(/原始档案|本包|旧包|原研究|N40|求根|残差/), null, 'Library labels must stay free of internal wording');
  assert.ok(!appSource.includes('这个包里的全部内容'), 'Library summary must not say 这个包里的全部内容');
});

test('first-visit calm welcome card and the eight-scene story fallback stay inside claim boundaries', async () => {
  const pageSource = await readFile(join(root, 'presentation/unified/page.html'), 'utf8');
  for (const needle of ['id="guidedStageCard"', 'id="exploreModeBtn"', 'first-visit-calm', '黎曼猜想.science']) {
    assert.ok(pageSource.includes(needle), `page.html must include ${needle}`);
  }
  const sceneSource = await readFile(join(root, 'presentation/unified/scene.js'), 'utf8');
  for (const sym of ['buildPrimeGalaxyHologram', 'setPrimeGalaxyState', 'focusPrimeGalaxy', 'setSurfaceTheaterMode', 'triggerSurfaceHeartbeat', 'setSurfaceProbe', 'setSurfaceHistoryYear']) {
    assert.ok(sceneSource.includes(sym), `scene.js must include ${sym}`);
  }
  const appSource = await readFile(join(root, 'presentation/unified/app.js'), 'utf8');
  for (const sym of ['startGuidedWalkthrough', 'unlockExploreMode', 'analyzeUserNumber', 'appendPitchVolumeBridge', 'appendZetaBridgeWidget', 'focusPrimeGalaxy', 'setPrimeGalaxyState', 'setSurfaceTheaterMode', 'triggerSurfaceHeartbeat', '78,498', '177,828', 'setSurfaceProbe', 'setSurfaceHistoryYear', '欧拉', '二维棋盘', 'quickDetune', '音高快慢', '音量大小']) {
    assert.ok(appSource.includes(sym), `app.js must include ${sym}`);
  }
  assert.ok(!appSource.includes('const GUIDED_STOPS'), 'the old five-act walkthrough must be gone; the eight-scene story is the fallback');
  assert.ok(appSource.includes('t.drawings();'), 'without WebGL2 the story falls back to the eight drawings');
  const explSource = await readFile(join(root, 'presentation/unified/explorable.js'), 'utf8');
  assert.ok(explSource.includes('quickDetune') && explSource.includes('推偏 1 个零点看看'), 'explorable.js must support 1-click detune button');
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
  assert.ok(pageSource.includes('id="roomZones"') && pageSource.includes('data-zone="board"') && pageSource.includes('data-zone="bench"') && pageSource.includes('data-zone="shelf"'));
  assert.ok(pageSource.includes('.spatial-pin.is-right-edge:hover'), 'page.html must unfurl right-edge spatial pins leftward');
  assert.ok(pageSource.includes('.spatial-pins.is-hidden .spatial-pin,body.first-visit-calm .spatial-pins .spatial-pin,body.guided-active .spatial-pins .spatial-pin{pointer-events:none!important}'), 'page.html must block pointer events on hidden spatial pins');
  assert.ok(pageSource.includes('搜台阶、灯、红线、教室或任意资料…'), 'page.html must update #dirSearch placeholder');

  // 3. app.js pins, station names from PlaceState, spine mapping, catalog homes & reset
  for (const pinId of ['pin-zone-board', 'pin-zone-bench', 'pin-zone-shelf', 'pin-desk-ipad', 'pin-myth']) {
    assert.ok(appSource.includes(`id: '${pinId}'`), `app.js must register ${pinId}`);
  }
  for (const pinId of ['pin-openai', 'pin-legacy-ruler', 'pin-surface', 'pin-spacing', 'pin-proof', 'pin-east-film']) {
    assert.ok(!appSource.includes(`id: '${pinId}'`), `removed pin ${pinId} must leave the classroom`);
  }
  assert.ok(appSource.includes('const STATION_ORDER = PlaceState.STATIONS.map(p => p.station);'), 'station order must come from PLACES');
  assert.ok(!appSource.includes('STATION_LABELS'), 'station labels must come from PLACES');
  assert.ok(appSource.includes("activeStoryChapterId === 'story:seven-eighths' || activeStoryChapterId === 'story:limits' || activeStoryChapterId === 'board:2026') return '红线 · 04'"));
  assert.ok(appSource.includes("activeStoryChapterId === 'story:legacy' || activeStoryChapterId === 'story:precision' || activeStoryChapterId === 'board:machine') return '实验台'"));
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
  assert.ok(chromeSlice.includes("const zoneNav = $('roomZones');"), 'syncSectionChrome must drive the room zone navigation');
  assert.ok(chromeSlice.includes('libraryTotal()'), 'catalog count must use one unified total');
  assert.ok(chromeSlice.includes('updateSpatialPins();'), 'syncSectionChrome must call updateSpatialPins()');

  const labStart = appSource.indexOf('const INTERACTIVE_LAB_ENTRIES = [');
  const labEnd = appSource.indexOf('function renderDirQuickTabs()', labStart);
  assert.ok(labStart > 0 && labEnd > labStart, 'app.js must define INTERACTIVE_LAB_ENTRIES');
  const labSlice = appSource.slice(labStart, labEnd);
  for (const pair of [['lab:prime-wave', 'story:strip'], ['lab:zero-table', 'story:zero-table'], ['lab:strip-78', 'story:seven-eighths'], ['lab:zero-repulsion', 'story:legacy'], ['lab:myth-cards', 'story:limits']]) {
    assert.ok(labSlice.includes(pair[0]) && labSlice.includes(pair[1]), `INTERACTIVE_LAB_ENTRIES must map ${pair[0]} -> ${pair[1]}`);
  }
  const bannedRe = /旧包|原研究|本包副本|N40|N=40|N=100|30\/60 位求根|重评估残差|数值交付物|历史快照|源码快照|原始档案|本包|残差|RH 仍未解决|RH 已被证明|已获 Clay|10 万亿/;
  assert.equal(labSlice.match(bannedRe), null, 'INTERACTIVE_LAB_ENTRIES must pass jargon and claim boundary checks');
  const zoneStart = pageSource.indexOf('id="roomZones"');
  const zoneEnd = pageSource.indexOf('id="backToWorld"', zoneStart);
  assert.ok(zoneStart > 0 && zoneEnd > zoneStart);
  assert.equal(pageSource.slice(zoneStart, zoneEnd).match(bannedRe), null, '#roomZones must pass jargon and claim boundary checks');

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

  // 1. five lamps come from PLACES and the wall carries the six timeline boards
  assert.ok(appSource.includes('PlaceState.STATIONS') && appSource.includes('function renderStationNav()'), 'the five lamps must be built from PLACES');
  for (const id of ['board:1859', 'board:1896', 'board:1932', 'board:machine', 'board:2026', 'board:you']) assert.ok(appSource.includes(id), `six boards must include ${id}`);
  assert.ok(!appSource.includes('▶ 观看 65 秒短片'), 'old 65s film button must be removed from story:strip');

  // 2. 02 真相 truth-hub unification + scientific boundaries
  for (const needle of [
    'const TRUTH_HUB_CARDS =',
    'function openTruthHub(',
    'function renderTruthHubBody(',
    "['truth', '热搜三件事 & 7/8']",
    "['flips', '3 张真假翻牌']",
    "if (activeCompanionMode === 'truth-hub') return '红线 · 04';",
    "if (item?.kind === 'proof-reader') return activeStation === 'shelf' ? '书架' : '红线 · 04';",
    "else if (prev.kind === 'truth-hub') openTruthHub({ subTab: prev.subTab, fromBack: true });",
    "else if (snap.kind === 'truth-hub') openTruthHub({ subTab: snap.subTab, mode: 'theater', fromBack: true });",
    '不含 7/8 线本身',
    '±177,828',
    '≠ 87.5%',
    '外部论文，本项目未复核'
  ]) {
    assert.ok(appSource.includes(needle), `app.js must include truth-hub contract: ${needle}`);
  }
  assert.ok(!appSource.includes("['gallery', '3D 地形与 21 图集']"), 'old 21-figure gallery sub-tab must be removed');
  assert.ok(appSource.includes("openTruthHub({ subTab: 'truth', mode: openMode })"), "goToStation('surface-proof') must open truth-hub");

  // 3. 04 素数 standalone 3D Prime Galaxy station & mobile floating iPad hide rules
  for (const needle of [
    'function openPrimeGalaxyStation()',
    'function exitPrimeGalaxyStation(',
    'function renderPrimeGalaxyCard()',
    "document.body.classList.toggle('galaxy-station-active', showGalaxyStation);",
    '04 · 素数银河星云',
    "button('从头听黎曼的故事', hActs, () => startStory(0)"
  ]) {
    assert.ok(appSource.includes(needle), `app.js must include standalone galaxy contract: ${needle}`);
  }
  assert.ok(appSource.includes("if (name === 'planetarium') {\n      openPrimeGalaxyStation();"), "goToStation('planetarium') must enter standalone galaxy mode");
  const mq680 = cssSource.slice(cssSource.indexOf('@media (max-width:680px)', cssSource.indexOf('@media (max-width:900px)')), cssSource.indexOf('@media (max-width:560px)'));
  assert.ok(mq680.includes('body.guided-active button.desk-ipad-corner.hud-ipad-3d') && mq680.includes('body.galaxy-station-active button.desk-ipad-corner.hud-ipad-3d'), '680px media query must hide floating iPad during guided and galaxy modes');

  // 4. Localized 7/8 boards (zero dev/packaging jargon) + Board 03 legend padding fix
  const devJargonRe = /\bdps\b|run\.json|zeros\.csv|presentation\.html|\bN40\b|N\s*=\s*40|Import \.science|Fork & Run|去片头 4K/i;
  const zhStart = appSource.indexOf('const OPENAI_78_BOARD_ZH =');
  const zhEnd = appSource.indexOf('const localizeOpenAiChapter =', zhStart);
  assert.ok(zhStart > 0 && zhEnd > zhStart, 'app.js must define OPENAI_78_BOARD_ZH');
  const zhSlice = appSource.slice(zhStart, zhEnd);
  for (const k of ['question:', 'zeros:', 'precision:', 'evidence:', 'limits:', 'continue:']) {
    assert.ok(zhSlice.includes(k), `OPENAI_78_BOARD_ZH must cover ${k}`);
  }
  assert.equal(zhSlice.match(devJargonRe), null, `OPENAI_78_BOARD_ZH leaked dev jargon: ${zhSlice.match(devJargonRe)?.[0]}`);
  const scene78Start = sceneSource.indexOf("} else if (key === 'question') {");
  const scene78End = sceneSource.indexOf('} else {', scene78Start + 100);
  assert.ok(scene78Start > 0 && scene78End > scene78Start, 'scene.js must contain openai-7-8 drawChalkDiagram branches');
  const scene78Slice = sceneSource.slice(scene78Start, scene78End);
  const scene78TextLiterals = [...scene78Slice.matchAll(/fillText\(([^,]+),/g)].map(m => m[1]).join('\n')
    + '\n'
    + [...scene78Slice.matchAll(/\['([^']+)'/g)].map(m => m[1]).join('\n');
  assert.equal(scene78TextLiterals.match(devJargonRe), null, `scene.js openai-7-8 rendered text leaked dev jargon: ${scene78TextLiterals.match(devJargonRe)?.[0]}`);
  assert.ok(scene78Slice.includes('不含 7/8 线') && scene78Slice.includes('≠ 87.5%') && scene78Slice.includes('不证明定理'));
  assert.ok(sceneSource.includes("ctx.fillText('--- 随机分布（易挤在一起）', px + pw - 12, py + 24);"), 'Board 03 legend must be right-padded');
  assert.ok(sceneSource.includes("ctx.fillText('— 互相避开（像原子能级）', px + pw - 12, py + 48);"), 'Board 03 legend must be right-padded');

  // 5. slim presentation removes legacy package/video/Open-Science-guide targets across UI modules
  const [notesSource, obsSource, storyUiSource, explUiSource] = await Promise.all([
    readFile(join(root, 'presentation/unified/world-notes.js'), 'utf8'),
    readFile(join(root, 'presentation/unified/interior-observatory.js'), 'utf8'),
    readFile(join(root, 'presentation/unified/story.js'), 'utf8'),
    readFile(join(root, 'presentation/unified/explorable.js'), 'utf8')
  ]);
  for (const [name, src] of [['app.js', appSource], ['world-notes.js', notesSource], ['interior-observatory.js', obsSource], ['story.js', storyUiSource], ['explorable.js', explUiSource]]) {
    for (const removed of ['deliverable:narrative:legacy-rh', 'deliverable:gallery:legacy-rh', 'deliverable:proof:legacy-rh', 'deliverable:experiment:legacy-rh', 'reference:source:legacy-rh:', 'guide:interactive-research', 'guide:starter-templates', 'kb:sources', 'kb:claims', 'kb:questions']) {
      assert.ok(!src.includes(removed), `${name} must not target removed item ${removed}`);
    }
  }
  assert.ok(appSource.includes('openShelfHub({ mode: openMode })'), "goToStation('media') must fall back to shelf hub");
  const mediaStart = appSource.indexOf('function renderMediaContent(');
  const mediaEnd = appSource.indexOf('const INTRO_WIDGET_LEADS =', mediaStart);
  assert.ok(mediaStart > 0 && mediaEnd > mediaStart);
  const mediaSlice = appSource.slice(mediaStart, mediaEnd);
  assert.ok(!mediaSlice.includes('NATIVE RESEARCH FILM'), 'renderMediaContent must not expose English NATIVE RESEARCH FILM label');
  assert.ok(!mediaSlice.includes('去片头 4K'), 'renderMediaContent must not expose 去片头 4K engineering copy');
});

test('targeted review fixes preserve responsive theater clearance, 1024px galaxy clearance, localized openItem boards, night-mode zeta-bridge contrast and state hygiene', async () => {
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

  // M-2: openItem focusScene path must localize openai-7-8 boards
  const openItemStart = appSource.indexOf('if (item.kind === \'study-narrative\') {');
  const openItemEnd = appSource.indexOf('classroomDriver?.setBoardDeck(s, currentRun(s.id),', openItemStart);
  assert.ok(openItemStart > 0 && openItemEnd > openItemStart);
  const openItemSlice = appSource.slice(openItemStart, openItemEnd + 100);
  assert.ok(openItemSlice.includes("s.id === 'openai-7-8' ? rawSlice.map(localizeOpenAiChapter) : rawSlice"), 'openItem focusScene must localize openai-7-8 board slice');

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

  // m-1: openTruthHub focuses surface-proof vista in classroom mode
  const truthStart = appSource.indexOf('function openTruthHub(');
  const truthEnd = appSource.indexOf('function renderTruthHubBody(', truthStart);
  assert.ok(truthStart > 0 && truthEnd > truthStart);
  assert.ok(appSource.slice(truthStart, truthEnd).includes("if (inRoom()) classroomDriver?.focusVista('surface-proof');"), 'openTruthHub must focus surface-proof vista when in classroom mode');

  // m-2: iPad pickup carries the room zone along and keeps the galaxy atmosphere steady
  assert.ok(appSource.includes("const zone = storyDriver?.getRoomZone?.() || 'board';"), 'enterClassroom must return to the classroom zone the iPad was opened at');
  assert.ok(appSource.includes('if (snap) closeDrawers(false, { keepPrimeGalaxy: true });'), 'pickupIpad must not prematurely revert galaxy atmosphere');
  assert.ok(appSource.includes("$('switchToEditorial').addEventListener('click', () => pickupIpad());"), 'the desk iPad must use the same pickup path');
  assert.ok(appSource.includes('if (primeGalaxyActive) galaxyMoodManualOverride = true;'), 'iPad toggleAtmosphere must flag manual galaxy mood override');

  // m-5: East wall mesh film theater mode, openai-7-8 spine label, >7/8 gallery copy, no dead appendStationNav('media')
  assert.ok(appSource.includes("const openMode = (it?.kind === 'native-film' || it?.kind === 'html-video') ? 'theater' : 'companion';"), '3D mesh onOpenItem must open films in theater mode');
  assert.ok(appSource.includes("if (item?.kind === 'study-narrative' && item.content?.studyId === 'openai-7-8') return '红线 · 04';"), 'resolveFocusSpineLabel uses the new station names');
  assert.ok(appSource.includes('严格大于 7/8 区域（不含 7/8 线本身）') && appSource.includes('已显示 >7/8 声明无零区'), 'renderGalleryContent must use >7/8 wording consistently');
  assert.ok(!appSource.includes("appendStationNav(parent, 'media')"), 'dead appendStationNav(parent, media) call must be removed');
});
