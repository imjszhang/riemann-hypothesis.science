import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { getUnifiedSourcePaths } from '../scripts/build-unified-presentation.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFile(join(root, p), 'utf8');
const INTERIOR_FILES = ['interior-shell', 'interiors', 'interior-observatory'].map(f => `presentation/unified/${f}.js`);
const MOVED = ['lab:zero-repulsion', 'deliverable:gallery:legacy-rh', 'deliverable:experiment:openai-7-8', 'film:riemann-zeros-residuals', 'reference:source:legacy-rh:source:5', 'reference:source:legacy-rh:source:6'];

async function load(...files) {
  const sandbox = { console, URLSearchParams }; sandbox.window = sandbox; sandbox.globalThis = sandbox;
  for (const f of files) runInNewContext(await read(`presentation/unified/${f}.js`), sandbox, { filename: f });
  return sandbox;
}

test('the observatory is one shared-base interior off 03 lamps, registered once in the build', async () => {
  const listed = await getUnifiedSourcePaths(), page = await read('presentation/unified/page.html');
  for (const f of INTERIOR_FILES) {
    const src = await read(f);
    assert(listed.includes(f), `${f} must be registered in the unified build`);
    assert(!/<\/script/i.test(src), `${f} must stay inline-safe`);
    assert(!/https?:\/\/|\bfetch\(|new Image\(|TextureLoader|XMLHttpRequest/.test(src), `${f} must stay offline`);
    assert(!/\b7\/8\b|Alpöge|Alpoge|\bLean\b/.test(src), `${f} must not carry 7/8 or proof content`);
  }
  for (const slot of ['INTERIORSHELL', 'INTERIORS', 'INTERIOROBSERVATORY']) assert.equal(page.split(`/*${slot}*/`).length, 2, slot);
  assert.ok(page.indexOf('/*INTERIORSHELL*/') < page.indexOf('/*INTERIORS*/') && page.indexOf('/*INTERIORS*/') < page.indexOf('/*INTERIOROBSERVATORY*/') && page.indexOf('/*INTERIOROBSERVATORY*/') < page.indexOf('/*APP*/'), 'interior slots sit between the classroom scene and the app');
  assert.equal((page.match(/id="presentation-interior"/g) || []).length, 1, 'one interior stage only');
  for (const id of ['interiorStage', 'interiorCaption', 'interiorStatus', 'interiorActions', 'interiorFine', 'interiorBack', 'interiorDeeper']) assert.ok(page.includes(`id="${id}"`), id);
});

test('interior state and deep link stay inside the one store, on the 03 lamp station', async () => {
  const { PlaceState } = await load('place-state');
  assert.deepEqual(JSON.parse(JSON.stringify(PlaceState.INTERIORS)), [{ id: 'observatory', place: 'lamps', label: '天文台' }]);
  assert.equal(PlaceState.STATIONS.length, 5, 'an interior is never a sixth station');
  assert.equal(PlaceState.interior('observatory')?.place, 'lamps');
  assert.equal(PlaceState.ZONES.find(z => z.id === 'bench')?.question, '哪些直觉会骗人？');
  const s = PlaceState.createPlaceState({ host: 'critical' });
  assert(s.inWorld() && !s.inInterior());
  s.set({ place: 'lamps', inside: 'observatory' });
  assert(s.inInterior() && s.inObservatory() && !s.inWorld());
  s.set({ inside: 'moon' }); assert.equal(s.get('inside'), 'observatory', 'unknown interiors are refused');
  s.set({ inside: null }); assert(s.inWorld() && !s.inInterior());
  assert.equal(PlaceState.searchForPlace('lamps', { inside: 'observatory' }), '?place=lamps&inside=observatory');
  assert.equal(PlaceState.searchForPlace('front', { inside: 'observatory' }), '', 'an interior only attaches to its own station');
  assert.equal(PlaceState.searchForPlace('sea', { inside: 'observatory' }), '?place=sea');
  assert.equal(PlaceState.insideFromSearch('?place=lamps&inside=observatory'), 'observatory');
  assert.equal(PlaceState.insideFromSearch('?place=lamps&inside=moon'), null);
  const app = await read('presentation/unified/app.js');
  assert.ok(app.includes('const inside = bare ? PlaceState.insideFromSearch(search) : null;'), 'deep link parses inside');
  assert.ok(app.includes('if (link.inside) { await enterInteriorDirect(link.inside, { record: false }); return; }'), 'deep link opens the interior directly');
  assert.ok(app.includes('if (link.inside) { if (store.get(\'inside\') !== link.inside) enterInteriorDirect(link.inside, { record: false }); return; }'), 'back/forward follows inside');
  assert.ok(app.includes('const currentHome = (inWorld() || store.get(\'inside\')) ?'), 'the library knows the station inside an interior');
});

test('six entries move from 05 classroom to 03 lamps; counts become 3 / 3 / 16 / 5 / 16 and total 43', async () => {
  const map = await read('presentation/library-map.md'), app = await read('presentation/unified/app.js');
  const rows = map.split('\n').filter(l => /^\| 0[1-5] /.test(l) && l.includes('`'));
  assert.equal(rows.length, 43);
  const homeOf = id => rows.find(l => l.includes(`\`${id}\``))?.split('|')[1].trim().slice(0, 2);
  const counts = { '01': 0, '02': 0, '03': 0, '04': 0, '05': 0 };
  for (const l of rows) counts[l.split('|')[1].trim().slice(0, 2)]++;
  assert.deepEqual(counts, { '01': 3, '02': 3, '03': 16, '04': 5, '05': 16 });
  for (const id of MOVED) assert.equal(homeOf(id), '03', `${id} belongs to 03 灯`);
  assert.equal(homeOf('deliverable:experiment:legacy-rh'), '02', 'the 02 波 experiment stays put');
  const block = app.slice(app.indexOf('const LIBRARY_HOME_OF ='), app.indexOf('function renderLibraryEntry('));
  for (const id of MOVED) assert.ok(block.includes(`'${id}': 'lamps'`), `library home for ${id}`);
  assert.ok(block.includes("'deliverable:experiment:legacy-rh': 'waves'"));
  assert.ok(!map.includes('| 05 教室 · 后来的人怎样接过这盏灯？ | 动手 | — | 动手实验 | `lab:zero-repulsion`'));
  assert.ok(map.includes('`story:legacy`（零点互相排斥）与 `story:precision`（30 位 / 60 位精度实验）现在进入 03 灯的天文台对应展项'), 'map records the old-link destination');
});

test('the classroom bench keeps only the truth/lie cards and leaves no dead hotspot where the ruler stood', async () => {
  const [scene, app, page] = await Promise.all(['scene.js', 'app.js', 'page.html'].map(f => read(`presentation/unified/${f}`)));
  assert.ok(scene.includes("if (/^(Exhibit_|Ruler post|Monitor stem)/.test(node.name)) {\n          // The observatory round moved these to island 43; the bench keeps only the myth cards.\n          node.visible = false;"), 'bench exhibits are hidden and never pushed into interactive targets');
  assert.ok(!scene.includes('legacyExhibits.push(node)'), 'hidden exhibits are not raycast targets');
  assert.ok(scene.includes('for (const build of [buildMythCards, buildPrimeGalaxyHologram, buildMediaScreen, buildReferenceShelf, buildDeskIpadProp])'), 'the moved exhibits are not built in the classroom');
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

test('old story links follow the content: precision and zero repulsion enter the observatory, the rest stay', async () => {
  const app = await read('presentation/unified/app.js');
  const start = app.indexOf('function openStoryBoard('), slice = app.slice(start, start + 1400);
  assert.ok(slice.includes("if (ch.id === 'story:precision' || ch.id === 'story:legacy') {"));
  assert.ok(slice.includes("const focusName = ch.id === 'story:precision' ? 'ruler' : 'spacing';"));
  assert.ok(slice.includes("enterInterior('observatory').then(ok => { if (ok) interiorShell?.focus?.(focusName); });"));
  assert.ok(slice.includes("if (ch.id === 'story:continue') { goToClassroomZone('shelf'); return true; }"), 'story:continue still goes to the shelf');
  assert.ok(app.includes("id: 'lab:zero-repulsion'") && app.includes("id: 'lab:prime-wave'") && app.includes("['lab:zero-repulsion', '灯与灯的距离'"), 'lab links keep their ids');
});

test('the observatory reads its lamps from the project zero table and keeps the science boundary in plain words', async () => {
  const [obs, page] = await Promise.all([read('presentation/unified/interior-observatory.js'), read('presentation/unified/page.html')]);
  assert.ok(obs.includes('const gammas = zeros.map(z => Number(z.gamma ?? z[1])).filter(Number.isFinite);'), 'lamp heights come from the zero table');
  assert.ok(obs.includes("if (!zeros.length) throw new Error('Observatory needs the zero table');"));
  assert.ok(!/14\.1347|14\.13/.test(obs), 'no hand-written zero heights');
  assert.ok(!/\bMath\.random\b/.test(obs), 'no random lamp positions');
  assert.ok(obs.includes("getFinePrint: () => '望远镜是比喻。这些灯是计算出来的，不是看见的。'"));
  assert.ok(obs.includes("'这台望远镜只能沿着这条线看。'") && obs.includes("'它找到再多的灯，也不能替我们回答：线外有没有？'") && obs.includes("'要回答这个问题，需要的不是更大的望远镜。'"));
  assert.ok(obs.includes("'原来可以一直找下去。'") && obs.includes("label: state.spacingSpread ? '放回一排灯' : '把间距排开'") && obs.includes("label: state.digits === 60 ? '换回 30 位' : '擦亮镜片'"));
  assert.ok(page.includes('望远镜是比喻。这些灯是计算出来的，不是看见的。'));
  assert.ok(page.includes('mpmath.zetazero 本来就沿 1/2 线给出零点，所以它不是对所有零点的独立验证。'));
  assert.ok(!page.includes('数学家另有办法清点某个高度以下的全部零点'), 'unregistered counting claim stays out');
  assert.ok(!/7\/8|Alpöge|Lean/.test(page.slice(page.indexOf('id="interiorDeeper"'), page.indexOf('id="presentation-classroom"'))), 'observatory deeper panel stays free of 7/8 and proof content');
});

test('the shared interior shell owns one renderer, one active room and full release before the next entry', async () => {
  const [shell, app, inter, scene] = await Promise.all(['interior-shell.js', 'app.js', 'interiors.js', 'scene.js'].map(f => read(`presentation/unified/${f}`)));
  assert.ok(shell.includes('let shared = null;') && shell.includes('function getSharedRenderer(THREE)') && shell.includes('if (shared) return shared;'), 'single shared WebGL renderer');
  assert.ok(shell.includes('detachCanvas(stage);') && shell.includes('disposeInstance();') && shell.includes('releasePrepared();'), 'leave releases the room and detaches the canvas');
  assert.ok(shell.includes('offAll();\n      const canvas = shared.canvas;'), 'input listeners are re-bound without duplicates');
  assert.ok(app.includes("if (store.get('inside') || !criticalSupported) return;") || app.includes("if (store.get('place') !== 'lamps' || store.get('inside') || !criticalSupported) return;"), 'prefetch waits until the viewer stands at 03');
  assert.ok(app.includes('if (shell.activeId === \'observatory\' || shell.diagnostics().sceneLoaded) return;'), 'prefetch never builds the room twice');
  assert.ok(app.includes('if (interiorEntering || placeBusy) return false;'), 'double entry is refused');
  assert.ok(app.includes('const side = interiorSide(shell, false);') && app.includes('await shell.finishPortal();\n      side.opened();'), 'portal releases pointer events when the room opens');
  assert.ok(scene.includes('renderer: sharedRenderer') && scene.includes('externalRenderer'), 'the classroom can use the shared renderer');
  // VM check of the registry: one registration per room, no geometry loaded
  const { Interiors } = await load('interiors');
  const def = { place: 'lamps', label: '测试', create: () => ({}) };
  Interiors.register('probe', def); assert(Interiors.has('probe') && Interiors.get('probe').label === '测试');
  assert.equal(Interiors.register('probe', { ...def, label: '覆盖' }).label, '覆盖');
  assert.deepEqual(JSON.parse(JSON.stringify(Interiors.list())), [{ id: 'probe', place: 'lamps', label: '覆盖' }]);
});
