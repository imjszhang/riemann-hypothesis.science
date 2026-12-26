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
  const app = await read('presentation/unified/app.js'), obs = await read('presentation/unified/interior-observatory.js');
  const start = app.indexOf('function openStoryBoard('), slice = app.slice(start, start + 1500);
  assert.ok(app.includes("const interiorLink = !opts.forceBoard && PlaceState.INTERIORS.map(m => ({ id: m.id, focus: window.Interiors?.get?.(m.id)?.focusLinks?.[ch.id] })).find(x => x.focus);"), 'old links resolve their destination from the interior registry, not a hardcoded id');
  assert.ok(slice.includes("if (store.get('inside') === interiorLink.id) { interiorShell?.focus?.(focusName); return true; }"), 'already inside: focus the mapped exhibit');
  assert.ok(slice.includes("if (criticalSupported) {") && slice.includes("enterInterior(interiorLink.id).then(ok => { if (ok) interiorShell?.focus?.(focusName); else openStoryBoard(ch.id, { ...opts, forceBoard: true }); });"), 'no-WebGL or a failed entry falls back to the story board');
  assert.ok(slice.includes("if (ch.id === 'story:continue') { goToClassroomZone('shelf'); return true; }"), 'story:continue still goes to the shelf');
  assert.ok(app.includes("} else if (ch.id === 'story:precision') {\n      add('p', '前 20 / 40 个零点分别按 30 位与 60 位小数求出"), 'the precision board still carries the precision experiment summary');
  assert.ok(app.includes("button('打开 30 位与 60 位精度实验'") && app.includes("button('看前 100 个零点数据表'"), 'the precision board reaches the precision experiment and the data table');
  assert.ok(app.includes("id: 'lab:zero-repulsion'") && app.includes("id: 'lab:prime-wave'") && app.includes("'lab:zero-repulsion': 'lamps'"), 'lab links keep their ids and stay homed on 03');
  assert.ok(obs.includes("focusLinks: { 'story:precision': 'ruler', 'story:legacy': 'spacing' }"), 'the observatory maps both old links inside its own registration');
});

test('the observatory reads its lamps from the project zero table and keeps the science boundary in plain words', async () => {
  const [obs, page] = await Promise.all([read('presentation/unified/interior-observatory.js'), read('presentation/unified/page.html')]);
  assert.ok(obs.includes('const gammas = zeros.map(z => Number(z.gamma ?? z[1])).filter(Number.isFinite);'), 'lamp heights come from the zero table');
  assert.ok(obs.includes("if (!zeros.length) throw new Error('Observatory needs the zero table');"));
  assert.ok(!/14\.1347|14\.13/.test(obs), 'no hand-written zero heights');
  assert.ok(!/\bMath\.random\b/.test(obs), 'no random lamp positions');
  assert.ok(obs.includes("getFinePrint: () => '望远镜是比喻。这些灯是计算出来的，不是看见的。'"));
  assert.ok(obs.includes("'这台望远镜只能沿着这条线看。'") && obs.includes("'它找到再多的灯，也不能替我们回答：线外有没有？'") && obs.includes("'要回答这个问题，需要的不是更大的望远镜。'"));
  assert.ok(obs.includes("'原来可以一直找下去。'"), 'the third lamp sets the long-search sentence');
  // precision and spacing controls live in “再深入一点”, never as main-screen buttons or terms
  assert.ok(obs.includes("if (state.focus === 'ruler') actions.push({ id: 'polish', label: state.digits === 60 ? '换回 30 位' : '擦亮镜片', quiet: true, pressed: state.digits === 60 });"), 'the hundred-lamp ruler carries its precision toggle once focused');
  assert.ok(obs.includes("if (state.focus === 'spacing') actions.push({ id: 'spacing-toggle', label: state.spacingSpread ? '放回一排灯' : '把间距排开', quiet: true, pressed: state.spacingSpread });"), 'the spacing table carries its spread toggle once focused');
  assert.ok(obs.includes("if (k === 'p') { state.focus = 'ruler'; setCaption('点任意一盏，望远镜转过去。'); onAction('polish'); return true; }"), 'P toggles the precision lens from the keyboard');
  assert.ok(obs.includes("id === 'polish'") && obs.includes("id === 'spacing-toggle'") && obs.includes("id === 'deeper'"), 'the deeper panel keeps the two controls');
  assert.ok(obs.includes("deeper: [") && obs.includes("deeperNotes: ["));
  assert.ok(!obs.includes('残差 6.2e-31') && !obs.includes('30 位镜片') && !obs.includes('继承的位置'), 'main-screen terms stay out of the observatory');
  assert.ok(obs.includes('`第 ${state.locked} 盏 · 高度 ${gammas[state.locked - 1].toFixed(2)}`'), 'the readout is only 第 N 盏 · 高度');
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
  assert.ok(app.includes('function prefetchInteriorsFor(place) {\n    if (!criticalSupported || store.get(\'inside\')) return;\n    const entries = interiorEntriesFor(place);\n    if (!entries.length) return;'), 'prefetch waits for its registered place, never a fixed 03 branch');
  assert.ok(app.includes('if (shell.activeId === entry.id || shell.diagnostics().sceneLoaded) continue;'), 'prefetch never builds the room twice');
  assert.ok(!app.includes('prefetchObservatory') && !app.includes("meta.place !== 'lamps'"), 'no observatory-only prefetch branch in the app');
  assert.ok(app.includes('function interiorEntriesFor(place)') && app.includes('for (const m of PlaceState.INTERIORS) { if (m.place !== place) continue; const e = interiorEntry(m.id); if (e) out.push(e); }'), 'interiors are discovered from their registered place');
  assert.ok(app.includes('function updateInteriorDoorPin()') && app.includes('for (const entry of interiorEntriesFor(store.get(\'place\')))'), 'the door button is generic over registered interiors');
  assert.ok(app.includes('const ok = await criticalStage.enterDoor(entry.door, side);') && app.includes('const ok = await criticalStage.leaveDoor(door, side);'), 'entry and exit use the door named by the registration');
  assert.ok(app.includes('function interiorSide(shell, leaving = false, id = null)') && app.includes('function prefetchInteriorsFor(place)'), 'portal and prefetch take the room id');
  assert.ok(!/['"]observatory['"]/.test(app), 'app.js no longer names the observatory anywhere');
  assert.ok(app.includes('if (interiorEntering || placeBusy) return false;'), 'double entry is refused');
  assert.ok(app.includes('const side = interiorSide(shell, false, id);') && app.includes('await shell.finishPortal();\n      side.opened();'), 'portal releases pointer events when the room opens');
  assert.ok(scene.includes('renderer: sharedRenderer') && scene.includes('externalRenderer'), 'the classroom can use the shared renderer');
  // VM check of the registry: one registration per room, no geometry loaded
  const { Interiors } = await load('interiors');
  const def = { place: 'lamps', label: '测试', create: () => ({}) };
  Interiors.register('probe', def); assert(Interiors.has('probe') && Interiors.get('probe').label === '测试');
  assert.equal(Interiors.register('probe', { ...def, label: '覆盖' }).label, '覆盖');
  assert.deepEqual(JSON.parse(JSON.stringify(Interiors.list())), [{ id: 'probe', place: 'lamps', label: '覆盖', door: 'probe' }]);
  assert.equal(Interiors.resolve('probe').door, 'probe', 'a door defaults to the room id');
});

test('the shared base is generic: a fake interior registers with its own place, door, pin and deeper content', async () => {
  const { Interiors } = await load('interiors');
  const fake = { place: 'sea', door: 'proofDoor', label: '假想的厅', pinLabel: '进去看看这个厅', focusLinks: { 'story:x': 'plaque' }, deeper: [{ kind: 'item', target: 'fake:item', title: '假展项' }], deeperNotes: ['假说明'], create: () => ({}) };
  Interiors.register('fake-hall', fake);
  assert(Interiors.has('fake-hall'));
  assert.deepEqual(JSON.parse(JSON.stringify(Interiors.list())).find(x => x.id === 'fake-hall'), { id: 'fake-hall', place: 'sea', label: '假想的厅', door: 'proofDoor' });
  const r = JSON.parse(JSON.stringify(Interiors.resolve('fake-hall')));
  assert.equal(r.place, 'sea'); assert.equal(r.door, 'proofDoor'); assert.equal(r.pinLabel, '进去看看这个厅');
  assert.equal(r.focusLinks['story:x'], 'plaque'); assert.equal(r.deeper[0].target, 'fake:item'); assert.deepEqual(r.deeperNotes, ['假说明']);
  assert.equal(Interiors.resolve('missing'), null);
  assert.equal(Interiors.get('fake-hall').create().constructor, Object);
});

test('one gesture finds at most one lamp; wheel, key repeat and touch obey the same pause rule', async () => {
  const obs = await read('presentation/unified/interior-observatory.js'), shell = await read('presentation/unified/interior-shell.js');
  assert.ok(obs.includes("state.gesture = { axis: null, dx: 0, dy: 0, consumed: false, active: true };"), 'each press starts a fresh gesture');
  assert.ok(/function onDrag\(dx, dy, dt\) \{[\s\S]{0,2600}if \(g\.axis === 'y' && !g\.consumed\) \{\s*g\.dy \+= dy;\s*if \(Math\.abs\(g\.dy\) >= GESTURE_Y\) \{\s*g\.consumed = true;\s*stepLamp\(g\.dy < 0 \? 1 : -1\);/.test(obs), 'a vertical gesture consumes once and ignores the rest of the drag');
  assert.ok(obs.includes("function onPointerUp() {\n      state.gesture = null;"), 'release ends the gesture; a new drag is needed for the next lamp');
  assert.ok(obs.includes('if (now - w.lastAt > WHEEL_PAUSE) w.consumed = false;') && obs.includes('if (w.consumed || Math.abs(delta) < 6) return;'), 'a wheel burst finds one lamp; only a pause resets it');
  assert.ok(obs.includes('const fresh = now - state.keyAt > KEY_PAUSE;') && obs.includes('if (fresh) stepLamp('), 'holding an arrow key finds one lamp until a pause');
  assert.ok(obs.includes('const fresh = now - state.keyAt > KEY_PAUSE;') && obs.includes('state.keyAt = now;'), 'every repeat refreshes the pause clock');
  assert.ok(shell.includes('instance.onPointerUp?.(x, y, e);') && shell.includes('instance?.onPointerUp?.();'), 'pointerup and pointercancel end the gesture');
  assert.ok(obs.includes("if (state.foundCount >= 3 && !state.thirdAt) {") && obs.includes('state.sideReadyAt = state.thirdAt + 3200;') && obs.includes("setCaption('原来可以一直找下去。', 3200);") && obs.includes('wallLitTarget = 100;'), 'the third lamp sets the sentence, starts the wall lamps and gates the side button');
  assert.ok(obs.includes('const sideReady = state.foundCount >= 3 && now >= state.sideReadyAt;'), 'the side button waits for the sentence to finish');
});

test('the limit sequence plays push, bump, see, understand and then offers rewatch, continue and leave', async () => {
  const obs = await read('presentation/unified/interior-observatory.js');
  for (const s of ["state.limitPhase = 'push'", "state.limitPhase = 'bump'", "state.limitPhase = 'see'", "state.limitPhase = 'settled'", 'function enterBump', 'function enterSee', 'function exitLimit']) assert.ok(obs.includes(s), s);
  assert.ok(obs.includes("if (dt < 3.0) return '这台望远镜只能沿着这条线看。';"));
  assert.ok(obs.includes("if (dt < 6.6) return '它找到再多的灯，也不能替我们回答：线外有没有？';"));
  assert.ok(obs.includes("return '要回答这个问题，需要的不是更大的望远镜。';"));
  assert.ok(obs.includes("if (state.limitPhase === 'settled' && now - state.limitSettledAt > 6800) return [") && obs.includes("{ id: 'go-sea', label: '去 04 红线 →', primary: true }") && obs.includes("{ id: 'limit-again', label: '再看一次' }") && obs.includes("{ id: 'limit-resume', label: '继续找灯' }"), 'after the sequence: leave, rewatch, continue');
  assert.ok(obs.includes("} else if (id === 'limit-again') {") && obs.includes("startLimitPush(1, 'auto');") && obs.includes("} else if (id === 'limit-resume') {\n        if (!state.limit) return;\n        exitLimit();"), 'rewatch replays, continue unlocks the drag');
  assert.ok(obs.includes("if (state.foundCount >= 3) startLimitPush((k === 'arrowleft' || k === 'a') ? -1 : 1, 'auto');"), 'arrow keys reach the same limit');
  assert.ok(obs.includes("} else if (id === 'look-side') {\n        if (state.foundCount >= 3) startLimitPush(1, 'auto');"), '往旁边看看 plays the same sequence');
  assert.ok(obs.includes("function pushAz(p) {") && obs.includes('state.az = pushAz(state.azimuthPush);'), 'a sideways drag moves the telescope immediately, with resistance');
  assert.ok(obs.includes("const still = reducedMotion();") && obs.includes('state.limitPhase === \'see\''), 'reduced motion takes the short cut');
});

test('every station has one sound switch and the 03 card keeps precision and data source in the fold', async () => {
  const notes = await read('presentation/unified/world-notes.js'), obs = await read('presentation/unified/interior-observatory.js');
  assert.ok(notes.includes('const snd = sound(f); if (acts) acts.push(snd); return snd;'), 'the footer always returns the sound updater');
  assert.ok(!/const snd = sound\('/.test(notes), 'no station builds a second sound switch of its own');
  assert.ok((notes.match(/sound\s*=\s*parent\s*=>/g) || []).length === 1, 'the switch is created in one place only');
  for (const id of ['waves', 'isles', 'room', 'front', 'lamps']) {
    const at = notes.indexOf(`      ${id}() {`), block = notes.slice(at, notes.indexOf('\n      },', at));
    assert.ok(block.includes(`footer(b, '${id}')`), `${id} uses the shared footer`);
    assert.ok(!block.includes("sound("), `${id} adds no second sound switch`);
  }
  const lampsAt = notes.indexOf('      lamps() {'), lamps = notes.slice(lampsAt, notes.indexOf('\n      isles() {', lampsAt));
  assert.ok(lamps.includes("btn('进去找一盏灯', b, () => services.enterInterior?.(), 'wn-main')"), 'the main button changes to 进去找一盏灯');
  assert.ok(lamps.includes("find.textContent = `第 ${s.zero} 盏 · 高度 ${gammas[s.zero - 1].toFixed(2)}`"), 'the card reads only 第 N 盏 · 高度');
  assert.ok(lamps.includes("deeper(b, '再深入一点'") && lamps.includes('mpmath.zetazero') && lamps.includes('没有刻度环'), 'precision, data source and the artistic outside spacing live in the fold');
  assert.ok(lamps.includes("renderZeroSpacingLab") && !lamps.includes('擦亮镜片') && !lamps.includes('把间距排开') && !lamps.includes('残差 6.2e-31'), 'no precision toggle or spacing button on the card');
  assert.ok(obs.includes("deeperNotes: [") && obs.includes('窗外的灯沿红线排开，远近与间隔是艺术处理'), 'the observatory fold explains the artistic spacing');
});

