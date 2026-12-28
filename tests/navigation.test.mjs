import { classroomLocale, referencedCopy, withCopy } from '../test-support/locale.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFile(join(root, p), 'utf8');
async function load(...files) {
  const sandbox = { console, URLSearchParams };
  sandbox.window = sandbox; sandbox.ClassroomI18n = classroomLocale(); sandbox.globalThis = sandbox;
  for (const f of files) runInNewContext(await read(`presentation/unified/${f}.js`), sandbox, { filename: f });
  return sandbox;
}
const plain = v => JSON.parse(JSON.stringify(v));

test('five stations and three room zones are defined once and reused', async () => {
  const { PlaceState } = await load('place-state');
  assert.deepEqual(plain(PlaceState.STATIONS.map(p => p.id)), ['isles', 'waves', 'lamps', 'sea', 'room']);
  assert.deepEqual(plain(PlaceState.STATIONS.map(p => p.label)), ['台阶', '波', '灯', '红线', '教室']);
  assert.deepEqual(plain(PlaceState.ZONES.map(z => z.label)), ['研究墙', '书架', '放映角', '工具台', '书桌']);
  const [page, app, story, notes, stage] = await Promise.all(['page.html', 'app.js', 'story.js', 'world-notes.js', 'world-stage.js'].map(f => read(`presentation/unified/${f}`)));
  // The lamp buttons are built from PLACES, not written out again in the template.
  assert.ok(!/<button[^>]+class="rail-station"/.test(page), 'page.html must not hard-code station buttons');
  assert.ok(app.includes('function renderStationNav()') && app.includes('for (const p of PlaceState.STATIONS)'), 'app.js builds lamps from PLACES');
  assert.ok(story.includes('window.PlaceState?.STATIONS'), 'iPad reads the same station list');
  assert.ok(notes.includes('PS.byId') && notes.includes('PS.nextPlace'), 'notes read names, questions and order from PLACES');
  assert.ok(!withCopy(notes).includes('五个地方'), 'the old five-place list is gone');
  // Old station names and old controls leave the interface.
  for (const [name, src] of [['page.html', page], ['app.js', app], ['story.js', story], ['world-notes.js', notes], ['world-stage.js', stage]]) {
    for (const banned of ['百桥', '临界海', '灯列', '岛城', '星象剧场', '素数谐波', '五个地方']) assert.ok(!withCopy(src).includes(banned), `${name} still shows ${banned}`);
  }
  for (const gone of ['data-quick-lab', 'data-deck-switch', 'classroomQuickLabs', 'boardDeckSwitch', 'dockHomeBtn', 'backToOverviewBtn', 'topIpadToggle', 'id="guidedBar"']) {
    assert.ok(!page.includes(gone), `page.html must not carry old control ${gone}`);
  }
  assert.ok(!app.includes('GUIDED_STOPS'), 'the old five-act walkthrough is gone');
  assert.ok(page.includes('id="researchRoom"') && page.includes('id="backToWorld"') && page.includes('id="moreMenu"'));
  assert.ok(!page.includes('id="roomZones"'), 'old three-zone classroom nav is removed');
});

test('?place=room regression: navigation prepares the world before travelling', async () => {
  const app = await read('presentation/unified/app.js');
  const start = app.indexOf('async function goToPlace(');
  const end = app.indexOf('/* The number becomes light in the world first', start);
  assert.ok(start > 0 && end > start);
  const body = app.slice(start, end);
  const guard = body.indexOf('if (!criticalStage)');
  const ensure = body.indexOf('await waitForStageWorld()');
  const travel = body.indexOf('criticalStage.travel(');
  assert.ok(guard > 0 && guard < travel, 'goToPlace must activate the world when the stage does not exist yet');
  assert.ok(ensure > guard && ensure < travel, 'goToPlace waits for the world before travelling');
  assert.match(app, /async function waitForStageWorld\(\) \{\s*try \{ await criticalStage\.ensure\(\)/);
  assert.ok(body.includes("showToast(uiText('app.loadingWorld'))") && referencedCopy(body).includes('正在准备外面的世界…'), 'the viewer gets feedback while the world is prepared');
  assert.ok(body.includes("showToast(uiText('app.worldError'))") && referencedCopy(body).includes('外面的世界暂时打不开，请稍后再试。'), 'a failure is never silent');
  // zone deep links: ?place=room&zone=board|bench|shelf
  assert.ok(app.includes('const zone = place === \'room\' || params.get(\'place\') === \'room\' ? PlaceState.zoneFromSearch(search) : null;'));
  assert.ok(app.includes("if (link.zone && inRoom()) goToClassroomZone(link.zone);"));
  assert.ok(app.includes('function goToClassroomZone(zone)'));
});

test('the six history boards are removed; the research wall carries the timeline and legacy links redirect', async () => {
  const app = await read('presentation/unified/app.js');
  const deck = app.slice(app.indexOf('function buildClassroomStoryDeck()'), app.indexOf('const classroomStoryDeck ='));
  assert.ok(deck.includes('chapters: []'), 'the old six-board deck is empty');
  for (const needle of ['他留下一句“很有可能”', '坡度被证明了', '旧稿里的算法', '机器点亮更多的灯', '你也可以接过这盏灯']) assert.ok(!withCopy(app).includes(needle), `old board copy must be removed: ${needle}`);
  assert.ok(app.includes("'board:2026': { archiveId: 'archive:oai-family-384' }"), 'old 2026 board link goes to the Family 384 archive');
  assert.ok(app.includes("'board:1859': { view: 'wall' }") && app.includes("'board:you': { view: 'shelf' }"), 'old board links land on wall/shelf');
  assert.ok(app.includes('if (link.board && LEGACY_BOARD_TARGETS[link.board])'), 'old ?board= deep links redirect instead of showing a blank classroom');
});

test('the header keeps story replay on narrow screens and omits the library shortcut', async () => {
  const [page, app, layout, stage] = await Promise.all([
    read('presentation/unified/page.html'), read('presentation/unified/app.js'), read('presentation/i18n/layout.css'),
    read('presentation/unified/world-stage.js')
  ]);
  assert.match(page, /<button[^>]*id="guideToggle"[^>]*data-i18n-aria-label="shell\.story"/);
  assert.doesNotMatch(page + layout, /#guideToggle[^{]*\{[^}]*display:\s*none/);
  assert.doesNotMatch(page + app, /catalogToggle/);
  assert.match(stage, /get world\(\) \{ return world; \}/, 'the stage must not expose a disposed world during rotation');
  const replay = app.slice(app.indexOf('async function startStory('), app.indexOf('criticalStage.tell('));
  assert.ok(replay.includes('await waitForStageWorld()'), 'a replay click waits for the portrait or landscape view');
});

test('the library count is one unified total and the library map covers archives, catalog, tools and scripts', async () => {
  const [map, app, page, archivesRaw, catalogRaw] = await Promise.all([
    read('presentation/library-map.md'), read('presentation/unified/app.js'), read('presentation/unified/page.html'),
    read('presentation/research/archives.json'), read('presentation/catalog.json')
  ]);
  const archives = JSON.parse(archivesRaw), catalog = JSON.parse(catalogRaw);
  const catalogItems = (catalog.resources || []).filter(r => r.category === 'reference' || r.category === 'deliverable');
  const rows = map.split('\n').filter(l => /^\| (研究档案|目录资料|工具台|代码与方法|分镜) /.test(l));
  const ids = rows.map(l => l.match(/`([^`]+)`/)?.[1]).filter(Boolean);
  assert.equal(new Set(ids).size, ids.length, 'every entry has one primary home');
  for (const a of archives.archives) assert.ok(ids.includes(a.id), `archive home missing for ${a.id}`);
  for (const it of catalogItems) assert.ok(ids.includes(it.id), `catalog home missing for ${it.id}`);
  assert.ok(app.includes('function libraryTotal() { return allItems.length + INTERACTIVE_LAB_ENTRIES.length; }'), 'include classroom labs and catalog items exactly once');
  assert.ok(page.includes('id="catalogSpineLbl"') && app.includes("uiText('app.libraryCount', libraryTotal())"), 'the directory still shows the unified count');
  assert.ok(app.includes("dirGroupFilter !== 'all' && libraryHomeOf(e) !== dirGroupFilter") && app.includes('LIBRARY_TOP'));
  assert.ok(app.includes("const currentHome = (inWorld() || store.get('inside')) ? (store.get('place') === 'front' ? 'all' : store.get('place')) : inRoom() ? 'room' : 'all';"));
  const typeFilters = referencedCopy(app.slice(app.indexOf('const LIBRARY_TYPES ='), app.indexOf('function libraryTypeOf'))).split('\n');
  for (const kind of ['动手', '读物', '来源']) assert.ok(typeFilters.includes(kind), `type filter ${kind}`);
});

test('the iPad keeps the station order, opens the current zone and covers the five stations', async () => {
  const [story, app] = await Promise.all([read('presentation/unified/story.js'), read('presentation/unified/app.js')]);
  const stage = story.slice(story.indexOf('const STAGE_CHAPTERS ='), story.indexOf('// Minimal offline editorial SVG fallback'));
  assert.deepEqual([...stage.matchAll(/id: '([a-z]+)'/g)].map(m => m[1]), ['prime', 'wave', 'labs', 'truth', 'archive']);
  assert.ok(stage.includes('const p = window.PlaceState?.STATIONS[i]') && stage.includes('nav: p.label'), 'names come from PLACES');
  assert.ok(story.includes("const zoneLabels = (window.PlaceState?.ZONES") && story.includes("'ipad-room-zone'"), 'the room chapter lists the three zones');
  assert.ok(story.includes('setRoomZone') && app.includes('storyDriver.setRoomZone?.(opts.zone)'));
  assert.ok(app.includes('beneathZone = inRoom() ? currentRoomZone() : null;'));
  assert.ok(app.includes("const zone = storyDriver?.getRoomZone?.() || 'board';"));
});
