import { classroomLocale, withCopy } from '../test-support/locale.mjs';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { getUnifiedSourcePaths } from '../scripts/build-unified-presentation.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFile(join(root, p), 'utf8');
const REMOVED_INTERIOR_FILES = ['interior-shell', 'interiors', 'interior-observatory'].map(f => `presentation/unified/${f}.js`);
const MOVED = ['lab:zero-repulsion', 'deliverable:experiment:openai-7-8', 'ref:lmfdb-zeros', 'ref:dlmf-zeros'];

async function load(...files) {
  const sandbox = { console, URLSearchParams }; sandbox.window = sandbox; sandbox.ClassroomI18n = classroomLocale(); sandbox.globalThis = sandbox;
  for (const f of files) runInNewContext(await read(`presentation/unified/${f}.js`), sandbox, { filename: f });
  return sandbox;
}

test('standalone observatory files, slots, DOM and exterior tower are removed cleanly', async () => {
  const listed = await getUnifiedSourcePaths();
  const [page, places, app] = await Promise.all([
    read('presentation/unified/page.html'),
    read('presentation/unified/world-places.js'),
    read('presentation/unified/app.js')
  ]);
  for (const f of REMOVED_INTERIOR_FILES) {
    assert(!listed.includes(f), `${f} must not remain in the unified build`);
    await assert.rejects(() => access(join(root, f)), `${f} should be deleted`);
  }
  for (const slot of ['INTERIORSHELL', 'INTERIORS', 'INTERIOROBSERVATORY']) {
    assert(!page.includes(`/*${slot}*/`), `${slot} slot must be removed`);
  }
  for (const id of ['presentation-interior', 'interiorStage', 'interiorDoorPin', 'interiorDeeper', 'interiorBack']) {
    assert(!page.includes(`id="${id}"`), `${id} DOM element must be removed`);
  }
  assert(!/OBS_SITE|OBS_RADIUS|observatoryBuilding|doorSign|domeGlow|doorGlowW|enterDoor|leaveDoor/.test(places), 'floating observatory tower and door tracks must be removed');
  assert(places.includes('function observatoryFrame(L)') && places.includes('function buildObservatory(B, L, s)'), 'island 43 classroom frame must stay intact');
  assert(!/enterInterior|exitInterior|updateInteriorDoorPin|interiorDeeper|interiorShell/.test(app), 'app.js must not retain interior shell wiring');
});

test('PlaceState keeps 5 stations and gracefully degrades legacy observatory deep links', async () => {
  const { PlaceState } = await load('place-state');
  assert.deepEqual(JSON.parse(JSON.stringify(PlaceState.INTERIORS)), []);
  assert.equal(PlaceState.STATIONS.length, 5, 'there are strictly 5 stations');
  assert.equal(PlaceState.interior('observatory'), null);
  assert.deepEqual(JSON.parse(JSON.stringify(PlaceState.ZONES.map(z => z.id))), ['wall', 'shelf', 'screen', 'bench', 'desk']);
  assert.equal(PlaceState.ZONES.find(z => z.id === 'bench')?.question, '计算、画图、比较和导出');
  assert.equal(PlaceState.zoneFromSearch('?place=room&zone=board'), 'wall', 'legacy board deep link maps to the research wall');
  assert.equal(PlaceState.zoneFromSearch('?place=room&zone=board') && PlaceState.searchForPlace('room', { zone: 'wall' }), '?place=room&zone=wall');
  const s = PlaceState.createPlaceState({ host: 'critical' });
  assert(s.inWorld() && !s.inInterior());
  s.set({ place: 'lamps', inside: 'observatory' });
  assert.equal(s.get('inside'), null, 'unknown/removed interiors are refused');
  assert(s.inWorld() && !s.inInterior());
  assert.equal(PlaceState.insideFromSearch('?place=lamps&inside=observatory'), null);
  assert.equal(PlaceState.placeFromSearch('?place=lamps&inside=observatory'), 'lamps');
  assert.equal(PlaceState.searchForPlace('lamps', { inside: 'observatory' }), '?place=lamps');
});

test('library map lists every research archive, catalog item, tool and starter script once', async () => {
  const [map, archivesRaw, catalogRaw] = await Promise.all([
    read('presentation/library-map.md'),
    read('presentation/research/archives.json'),
    read('presentation/catalog.json')
  ]);
  const archives = JSON.parse(archivesRaw), catalog = JSON.parse(catalogRaw);
  const catalogItems = (catalog.resources || []).filter(r => r.category === 'reference' || r.category === 'deliverable');
  const rows = map.split('\n').filter(l => /^\| (研究档案|目录资料|工具台|代码与方法|分镜) /.test(l));
  const ids = rows.map(l => l.match(/`([^`]+)`/)?.[1]).filter(Boolean);
  assert.equal(new Set(ids).size, ids.length, 'every library entry has one primary home');
  for (const a of archives.archives) assert.ok(ids.includes(a.id), `missing archive ${a.id}`);
  for (const it of catalogItems) assert.ok(ids.includes(it.id), `missing catalog item ${it.id}`);
  for (const tool of ['zero-calculator', 'zeta-viewer', 'prime-zero-workbench', 'spacing-stats', 'data-table']) assert.ok(ids.includes(tool), `missing tool ${tool}`);
  for (const script of ['zero_calculator.py', 'zero_spacing.py', 'zeta_value.py', 'explore_prime_waves.py', 'explore_critical_strip_map.py']) assert.ok(map.includes(script), `missing script ${script}`);
  for (const sb of archives.storyboards) assert.ok(ids.includes(sb.id), `missing storyboard ${sb.id}`);
  assert.ok(map.includes('资料截至 2026-12-27'));
});

test('old classroom bench exhibits and myth cards are removed; five location pins replace them', async () => {
  const [scene, app] = await Promise.all(['scene.js', 'app.js'].map(f => read(`presentation/unified/${f}`)));
  assert.ok(!scene.includes('buildMythCards'), 'myth cards builder is removed from the 3D classroom');
  assert.ok(!scene.includes("name = 'Classroom_Bench_MythCards'"), 'myth-card display is gone');
  assert.ok(!scene.includes("exhibitAction: { kind: 'myth-cards' }"), 'myth-card hotspot is gone');
  assert.ok(scene.includes('for (const build of [buildPrimeGalaxyHologram, buildMediaScreen, buildReferenceShelf, buildDeskIpadProp])'), 'only the retained 3D props are built (including rear-wall cinema)');
  for (const id of ['pin-zone-wall', 'pin-zone-shelf', 'pin-zone-screen', 'pin-zone-bench', 'pin-zone-desk']) assert.ok(app.includes(`id: '${id}'`), `missing location pin ${id}`);
  for (const gone of ['pin-myth', 'pin-zone-board', 'pin-desk-ipad']) assert.ok(!app.includes(`id: '${gone}'`), `old pin ${gone} must be removed`);
  assert.ok(app.includes("if (action?.kind === 'myth-cards') { openResearchView('bench'); return true; }"), 'legacy myth-card action lands on the tool bench, not a blank page');
});

test('old story-board entries redirect to the closest research room place without blank pages', async () => {
  const app = await read('presentation/unified/app.js');
  const start = app.indexOf('function openStoryBoard('), slice = app.slice(start, start + 900);
  assert.ok(!slice.includes('interiorLink') && !slice.includes('enterInterior'), 'no interior redirect inside openStoryBoard');
  assert.ok(app.includes("'story:precision': { view: 'bench', tool: 'zero-calculator' }"), 'story:precision lands on the zero calculator');
  assert.ok(app.includes("'story:legacy': { view: 'bench', tool: 'spacing-stats' }"), 'story:legacy lands on spacing stats');
  assert.ok(app.includes("'board:2026': { archiveId: 'archive:oai-family-384' }"), 'old 2026 board lands on the Family 384 archive');
  assert.ok(app.includes("'story:continue': { view: 'shelf' }"), 'story:continue lands on the shelf');
  assert.ok(app.includes("'story:limits': { view: 'shelf' }"), 'old truth/lie cards land on the shelf');
  assert.ok(app.includes('if (!target) return false;') && app.includes("if (target.archiveId) return openResearchView('archive', { archiveId: target.archiveId });"), 'redirect never returns a blank page');
});


test('03 lamps folds peekSide limit beat and 3D spacing beads into the shared UI without legacy precision links', async () => {
  const [places, stage, notes] = await Promise.all([
    read('presentation/unified/world-places.js'),
    read('presentation/unified/world-stage.js'),
    read('presentation/unified/world-notes.js')
  ]);
  assert.ok(places.includes('function peekSide(dir = 1)') && places.includes('peekSide, observatory: OB'), 'world-places implements and exports peekSide');
  assert.ok(stage.includes('peekSide: (dir = 1) => world?.places?.peekSide?.(dir) ?? false'), 'world-stage forwards peekSide');
  assert.ok(!withCopy(stage).includes('进入天文台') && !withCopy(stage).includes('点圆顶或门进去'), 'stage hints no longer mention entering the observatory');

  const lampsWideAt = notes.indexOf('      lamps() {'), lampsWide = withCopy(notes.slice(lampsWideAt, notes.indexOf('\n      isles() {', lampsWideAt)));
  assert.ok(lampsWide.includes("往旁边看看") && lampsWide.includes('services.peekSide?.()'), 'wide 03 card has 往旁边看看');
  assert.ok(lampsWide.includes("只沿着红线找，无法排除线外还有零点"), 'wide 03 card states the line limit plainly');
  assert.ok(lampsWide.includes('mpmath.zetazero') && lampsWide.includes('这 100 盏灯均来自预置零点表'), 'wide 03 fold keeps scientific honesty');
  assert.ok(lampsWide.includes("store.set({ spread:"), 'wide 03 fold exposes 3D spacing beads');
  assert.ok(!lampsWide.includes('精度环') && !lampsWide.includes('30 位 / 60 位精度实验'), 'wide 03 fold removes legacy precision ring and link');
  assert.ok(!/\b7\/8\b|Alpöge|\bLean\b/.test(lampsWide), '03 lamps card stays free of 7/8 and proof claims');

  const lampsDeskAt = notes.indexOf('    function deskLamps('), lampsDesk = withCopy(notes.slice(lampsDeskAt, notes.indexOf('\n    function deskSea(', lampsDeskAt)));
  assert.ok(lampsDesk.includes("往旁边看看") && lampsDesk.includes("再看一次") && lampsDesk.includes('services.peekSide?.()'), 'split desk 03 has 往旁边看看 → 再看一次');
  assert.ok(lampsDesk.includes("只沿着红线找，无法排除线外还有零点"), 'split desk 03 states the line limit plainly');
  assert.ok(lampsDesk.includes("store.set({ spread:"), 'split desk 03 fold exposes 3D spacing beads');
  assert.ok(lampsDesk.includes('mpmath.zetazero') && lampsDesk.includes('这 100 盏灯均来自预置零点表'), 'split desk 03 fold keeps scientific honesty');
  assert.ok(!lampsDesk.includes('精度环') && !lampsDesk.includes('30 位 / 60 位精度实验'), 'split desk 03 fold removes legacy precision ring and link');
  assert.ok(!lampsDesk.includes('进去找一盏灯'), 'old observatory button label is removed');
});

test('every station has one sound switch and leaving 03 lamps resets spacing spread', async () => {
  const notes = await read('presentation/unified/world-notes.js');
  assert.ok(notes.includes('const snd = sound(f); if (acts) acts.push(snd); return snd;'), 'the footer always returns the sound updater');
  assert.ok(!/const snd = sound\('/.test(notes), 'no station builds a second sound switch of its own');
  assert.ok((notes.match(/sound\s*=\s*parent\s*=>/g) || []).length === 1, 'the switch is created in one place only');
  for (const id of ['waves', 'isles', 'room', 'front', 'lamps']) {
    const at = notes.indexOf(`      ${id}() {`), block = notes.slice(at, notes.indexOf('\n      },', at));
    assert.ok(block.includes(`footer(b, '${id}')`), `${id} uses the shared footer`);
    assert.ok(!block.includes("sound("), `${id} adds no second sound switch`);
  }
  assert.ok(notes.includes("if (s.place !== 'lamps' && store.get('spread')) store.set({ spread: false });"), 'leaving 03 lamps resets spread');
});
