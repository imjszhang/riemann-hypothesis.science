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
  const sandbox = { console, URLSearchParams }; sandbox.window = sandbox; sandbox.globalThis = sandbox;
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
  assert.equal(PlaceState.ZONES.find(z => z.id === 'bench')?.question, '哪些直觉会骗人？');
  const s = PlaceState.createPlaceState({ host: 'critical' });
  assert(s.inWorld() && !s.inInterior());
  s.set({ place: 'lamps', inside: 'observatory' });
  assert.equal(s.get('inside'), null, 'unknown/removed interiors are refused');
  assert(s.inWorld() && !s.inInterior());
  assert.equal(PlaceState.insideFromSearch('?place=lamps&inside=observatory'), null);
  assert.equal(PlaceState.placeFromSearch('?place=lamps&inside=observatory'), 'lamps');
  assert.equal(PlaceState.searchForPlace('lamps', { inside: 'observatory' }), '?place=lamps');
});

test('key entries stay homed on 03 lamps; counts become 3 / 3 / 14 / 4 / 4 and total 28', async () => {
  const map = await read('presentation/library-map.md'), app = await read('presentation/unified/app.js');
  const rows = map.split('\n').filter(l => /^\| 0[1-5] /.test(l) && l.includes('`'));
  assert.equal(rows.length, 28);
  const homeOf = id => rows.find(l => l.includes(`\`${id}\``))?.split('|')[1].trim().slice(0, 2);
  const counts = { '01': 0, '02': 0, '03': 0, '04': 0, '05': 0 };
  for (const l of rows) counts[l.split('|')[1].trim().slice(0, 2)]++;
  assert.deepEqual(counts, { '01': 3, '02': 3, '03': 14, '04': 4, '05': 4 });
  for (const id of MOVED) assert.equal(homeOf(id), '03', `${id} belongs to 03 灯`);
  assert.equal(homeOf('lab:zero-table'), '02', 'the 02 波 zero table stays put');
  const block = app.slice(app.indexOf('const LIBRARY_HOME_OF ='), app.indexOf('function renderLibraryEntry('));
  for (const id of MOVED) assert.ok(block.includes(`'${id}': 'lamps'`), `library home for ${id}`);
  assert.ok(block.includes("'lab:zero-table': 'waves'"));
});

test('the classroom bench keeps only the truth/lie cards and leaves no dead hotspot where the ruler stood', async () => {
  const [scene, app, page] = await Promise.all(['scene.js', 'app.js', 'page.html'].map(f => read(`presentation/unified/${f}`)));
  assert.ok(scene.includes("if (/^(Exhibit_|Ruler post|Monitor stem)/.test(node.name)) {\n          // The observatory round moved these to island 43; the bench keeps only the myth cards.\n          node.visible = false;"), 'bench exhibits are hidden and never pushed into interactive targets');
  assert.ok(!scene.includes('legacyExhibits.push(node)'), 'hidden exhibits are not raycast targets');
  assert.ok(scene.includes('for (const build of [buildMythCards, buildPrimeGalaxyHologram, buildReferenceShelf, buildDeskIpadProp])'), 'the moved exhibits and legacy cinema screen are not built in the classroom');
  assert.ok(!/const modernStudy = data\.studies\.find\(s => s\.kind === 'zero-precision'\);\s*if \(modernStudy\) \{/.test(scene), 'the precision instrument no longer mounts on the bench');
  assert.ok(scene.includes("name = 'Classroom_Bench_MythCards'"), 'a myth-card display replaces the ruler');
  assert.ok(scene.includes("exhibitAction: { kind: 'myth-cards' }") && scene.includes('哪些直觉会骗人？'), 'the new display asks the bench question');
  assert.ok(scene.includes('mythFocus = { pos:'), 'the bench camera aims at the myth cards');
  assert.ok(app.includes("if (action?.kind === 'myth-cards') {\n      openStoryBoard('story:limits', { mode: 'companion' });\n      return true;\n    }"), 'clicking the card table opens the truth/lie cards');
  assert.ok(app.includes("title: '哪些直觉会骗人？', subtitle: '三张真假翻牌 · 分清观察与证明'"), 'bench hub keeps the new question');
  assert.ok(!app.includes("id: 'pin-openai'") && !app.includes("id: 'pin-legacy-ruler'") && !app.includes("id: 'pin-surface'") && !app.includes("id: 'pin-spacing'"), 'moved bench pins are gone');
  assert.ok(app.includes("id: 'pin-myth', zone: 'bench'"), 'a live pin stands at the old ruler position');
  assert.ok(page.includes('data-zone="bench"'), 'zone navigation is intact');
});

test('story:precision and story:legacy open directly as story boards without interior redirection', async () => {
  const app = await read('presentation/unified/app.js');
  const start = app.indexOf('function openStoryBoard('), slice = app.slice(start, start + 1200);
  assert.ok(!slice.includes('interiorLink') && !slice.includes('enterInterior'), 'no interior redirect inside openStoryBoard');
  assert.ok(slice.includes("if (ch.id === 'story:continue') { goToClassroomZone('shelf'); return true; }"), 'story:continue still goes to the shelf');
  assert.ok(app.includes("} else if (ch.id === 'story:precision') {\n      add('p', '前 20 / 40 个零点分别按 30 位与 60 位小数求出"), 'the precision board still carries the precision experiment summary');
  assert.ok(app.includes("button('打开 30 位与 60 位精度实验'") && app.includes("button('看前 100 个零点数据表'"), 'the precision board reaches the precision experiment and the data table');
});

test('03 lamps folds peekSide limit beat, 30/60 precision rings, and 3D spacing beads into the shared UI', async () => {
  const [places, stage, notes] = await Promise.all([
    read('presentation/unified/world-places.js'),
    read('presentation/unified/world-stage.js'),
    read('presentation/unified/world-notes.js')
  ]);
  assert.ok(places.includes('function peekSide(dir = 1)') && places.includes('peekSide, observatory: OB'), 'world-places implements and exports peekSide');
  assert.ok(stage.includes('peekSide: (dir = 1) => world?.places?.peekSide?.(dir) ?? false'), 'world-stage forwards peekSide');
  assert.ok(!stage.includes('进入天文台') && !stage.includes('点圆顶或门进去'), 'stage hints no longer mention entering the observatory');

  const lampsWideAt = notes.indexOf('      lamps() {'), lampsWide = notes.slice(lampsWideAt, notes.indexOf('\n      isles() {', lampsWideAt));
  assert.ok(lampsWide.includes("'往旁边看看'") && lampsWide.includes('services.peekSide?.()'), 'wide 03 card has 往旁边看看');
  assert.ok(lampsWide.includes("沿线找到再多灯，也回答不了「线外有没有」"), 'wide 03 card states the line limit plainly');
  assert.ok(lampsWide.includes('mpmath.zetazero') && lampsWide.includes('这一盏来自预置零点表'), 'wide 03 fold keeps scientific honesty');
  assert.ok(lampsWide.includes("store.set({ digits:") && lampsWide.includes("store.set({ spread:"), 'wide 03 fold exposes 30/60 digits and 3D spacing beads');
  assert.ok(!/\b7\/8\b|Alpöge|\bLean\b/.test(lampsWide), '03 lamps card stays free of 7/8 and proof claims');

  const lampsDeskAt = notes.indexOf('    function deskLamps('), lampsDesk = notes.slice(lampsDeskAt, notes.indexOf('\n    function deskSea(', lampsDeskAt));
  assert.ok(lampsDesk.includes("'往旁边看看'") && lampsDesk.includes("'再看一次'") && lampsDesk.includes('services.peekSide?.()'), 'split desk 03 has 往旁边看看 → 再看一次');
  assert.ok(lampsDesk.includes("沿线找到再多灯，也回答不了「线外有没有」"), 'split desk 03 states the line limit plainly');
  assert.ok(lampsDesk.includes("store.set({ digits:") && lampsDesk.includes("store.set({ spread:"), 'split desk 03 fold exposes 30/60 digits and 3D spacing beads');
  assert.ok(lampsDesk.includes('mpmath.zetazero') && lampsDesk.includes('这一盏来自预置零点表'), 'split desk 03 fold keeps scientific honesty');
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
