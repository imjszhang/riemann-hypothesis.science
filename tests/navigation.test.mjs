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
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  for (const f of files) runInNewContext(await read(`presentation/unified/${f}.js`), sandbox, { filename: f });
  return sandbox;
}
const plain = v => JSON.parse(JSON.stringify(v));

test('five stations and three room zones are defined once and reused', async () => {
  const { PlaceState } = await load('place-state');
  assert.deepEqual(plain(PlaceState.STATIONS.map(p => p.id)), ['isles', 'waves', 'lamps', 'sea', 'room']);
  assert.deepEqual(plain(PlaceState.STATIONS.map(p => p.label)), ['台阶', '波', '灯', '红线', '教室']);
  assert.deepEqual(plain(PlaceState.ZONES.map(z => z.label)), ['黑板', '实验台', '书架']);
  const [page, app, story, notes, stage] = await Promise.all(['page.html', 'app.js', 'story.js', 'world-notes.js', 'world-stage.js'].map(f => read(`presentation/unified/${f}`)));
  // The lamp buttons are built from PLACES, not written out again in the template.
  assert.ok(!/<button[^>]+class="rail-station"/.test(page), 'page.html must not hard-code station buttons');
  assert.ok(app.includes('function renderStationNav()') && app.includes('for (const p of PlaceState.STATIONS)'), 'app.js builds lamps from PLACES');
  assert.ok(story.includes('window.PlaceState.STATIONS'), 'iPad reads the same station list');
  assert.ok(notes.includes('PS.byId') && notes.includes('PS.nextPlace'), 'notes read names, questions and order from PLACES');
  assert.ok(!notes.includes('五个地方'), 'the old five-place list is gone');
  // Old station names and old controls leave the interface.
  for (const [name, src] of [['page.html', page], ['app.js', app], ['story.js', story], ['world-notes.js', notes], ['world-stage.js', stage]]) {
    for (const banned of ['百桥', '临界海', '灯列', '岛城', '星象剧场', '素数谐波', '五个地方']) assert.ok(!src.includes(banned), `${name} still shows ${banned}`);
  }
  for (const gone of ['data-quick-lab', 'data-deck-switch', 'classroomQuickLabs', 'boardDeckSwitch', 'dockHomeBtn', 'backToOverviewBtn', 'topIpadToggle', 'id="guidedBar"']) {
    assert.ok(!page.includes(gone), `page.html must not carry old control ${gone}`);
  }
  assert.ok(!app.includes('GUIDED_STOPS'), 'the old five-act walkthrough is gone');
  assert.ok(page.includes('id="roomZones"') && page.includes('id="backToWorld"') && page.includes('id="moreMenu"'));
});

test('?place=room regression: navigation prepares the world before travelling', async () => {
  const app = await read('presentation/unified/app.js');
  const start = app.indexOf('async function goToPlace(');
  const end = app.indexOf('/* The number becomes light in the world first', start);
  assert.ok(start > 0 && end > start);
  const body = app.slice(start, end);
  const guard = body.indexOf('if (!criticalStage)');
  const ensure = body.indexOf('criticalStage.ensure?.()');
  const travel = body.indexOf('criticalStage.travel(');
  assert.ok(guard > 0 && guard < travel, 'goToPlace must activate the world when the stage does not exist yet');
  assert.ok(ensure > guard && ensure < travel, 'goToPlace waits for the world before travelling');
  assert.ok(body.includes("showToast('正在准备外面的世界…')"), 'the viewer gets feedback while the world is prepared');
  assert.ok(body.includes("showToast('外面的世界暂时打不开，请稍后再试。')"), 'a failure is never silent');
  // zone deep links: ?place=room&zone=board|bench|shelf
  assert.ok(app.includes('const zone = place === \'room\' || params.get(\'place\') === \'room\' ? PlaceState.zoneFromSearch(search) : null;'));
  assert.ok(app.includes("if (link.zone && inRoom()) goToClassroomZone(link.zone);"));
  assert.ok(app.includes('function goToClassroomZone(zone)'));
});

test('the classroom wall carries six timeline boards and the three zones map to real places', async () => {
  const app = await read('presentation/unified/app.js');
  for (const id of ['board:1859', 'board:1896', 'board:1932', 'board:machine', 'board:2026', 'board:you']) assert.ok(app.includes(`id: '${id}'`), `missing ${id}`);
  const deck = app.slice(app.indexOf('function buildClassroomStoryDeck()'), app.indexOf('const classroomStoryDeck ='));
  assert.equal((deck.match(/id: 'board:/g) || []).length, 6, 'exactly six timeline boards');
  for (const needle of ['他留下一句“很有可能”', '坡度被证明了', '旧稿里的算法', '机器点亮更多的灯', '两项独立的成果', '你也可以接过这盏灯']) assert.ok(deck.includes(needle), needle);
  assert.ok(app.includes("activeStation = 'labs'; activeVista = 'labs'") && app.includes('openBenchHub()'), 'bench zone focuses the bench and opens its hub');
  assert.ok(app.includes("goToClassroomZone('shelf')") && app.includes("goToClassroomZone('bench')"));
  // 2026: two separate attributions, both explicitly not rerun here
  const board2026 = app.slice(app.indexOf("ch.id === 'board:2026'"), app.indexOf("ch.id === 'board:you'"));
  assert.ok(board2026.includes('OpenAI') && board2026.includes('Alpöge') && board2026.includes('2026-11-20') && board2026.includes('2026-11-21'));
  assert.ok(board2026.includes('Lean FRO') && board2026.includes('Mathlib Initiative'));
  assert.equal((board2026.match(/本项目没有自行重跑/g) || []).length >= 2, true, 'each result keeps its own limit');
});

test('the library has one home for each of the 43 entries and a complete relocation table', async () => {
  const [map, app, page] = await Promise.all([read('presentation/library-map.md'), read('presentation/unified/app.js'), read('presentation/unified/page.html')]);
  const rows = map.split('\n').filter(l => /^\| 0[1-5] /.test(l) && l.includes('`'));
  assert.equal(rows.length, 43, 'relocation table lists 39 items + 4 labs');
  const ids = rows.map(l => l.match(/`([^`]+)`/)[1]);
  assert.equal(new Set(ids).size, 43, 'every entry has one primary home');
  const homes = new Set(rows.map(l => l.split('|')[1].trim().slice(0, 2)));
  assert.deepEqual([...homes].sort(), ['01', '02', '03', '04', '05']);
  const libraryBlock = app.slice(app.indexOf('const LIBRARY_HOME_OF ='), app.indexOf('function renderLibraryEntry('));
  for (const id of ids) {
    if (String(id).startsWith('reference:source:legacy-rh:')) continue; // grouped by the source-snapshot fallback in libraryHomeOf
    assert.ok(libraryBlock.includes(`'${id}'`) || libraryBlock.includes(`id: '${id}'`) || app.slice(app.indexOf('const INTERACTIVE_LAB_ENTRIES ='), app.indexOf('function libraryEntries()')).includes(`id: '${id}'`), `home missing for ${id}`);
  }
  assert.ok(app.includes("if (entry.kind === 'source-snapshot' || String(entry.id).startsWith('reference:source:legacy-rh:')) return 'room';"), 'legacy source snapshots fall back to the classroom shelf');
  assert.ok(app.includes('function libraryTotal() { return allItems.length + INTERACTIVE_LAB_ENTRIES.length; }'), 'one unified total: items + 4 labs');
  assert.ok(page.includes('<span class="rail-lib-count">43</span>'));
  assert.ok(app.includes("dirGroupFilter !== 'all' && libraryHomeOf(e) !== dirGroupFilter") && app.includes('LIBRARY_TOP'));
  assert.ok(app.includes("add('div', '先看这个', wrap, 'dir-subhead')") && app.includes("add('summary', `其余 ${rest.length} 项`, det)"));
  assert.ok(app.includes("const currentHome = (inWorld() || store.get('inside')) ? (store.get('place') === 'front' ? 'all' : store.get('place')) : inRoom() ? 'room' : 'all';"), 'opening the library from a station or interior starts at its station');
  for (const kind of ['动手', '短片', '读物', '来源']) assert.ok(app.includes(`label: '${kind}'`), `type filter ${kind}`);
});

test('the iPad keeps the station order, opens the current zone and covers the five stations', async () => {
  const [story, app] = await Promise.all([read('presentation/unified/story.js'), read('presentation/unified/app.js')]);
  const stage = story.slice(story.indexOf('const STAGE_CHAPTERS = ['), story.indexOf('// Minimal offline editorial SVG fallback'));
  assert.deepEqual([...stage.matchAll(/id: '([a-z]+)'/g)].map(m => m[1]), ['prime', 'wave', 'labs', 'truth', 'archive']);
  assert.ok(stage.includes('const p = stations[i]') && stage.includes('ch.nav = p.label'), 'names come from PLACES');
  assert.ok(story.includes("const zoneLabels = (window.PlaceState?.ZONES") && story.includes("'ipad-room-zone'"), 'the room chapter lists the three zones');
  assert.ok(story.includes('setRoomZone') && app.includes('storyDriver.setRoomZone?.(opts.zone)'));
  assert.ok(app.includes('beneathZone = inRoom() ? currentRoomZone() : null;'));
  assert.ok(app.includes("const zone = storyDriver?.getRoomZone?.() || 'board';"));
});
