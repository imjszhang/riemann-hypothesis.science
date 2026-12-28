import { classroomLocale, referencedCopy, withCopy } from '../test-support/locale.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { getUnifiedSourcePaths } from '../scripts/build-unified-presentation.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFile(join(root, p), 'utf8');
const FILES = ['place-state', 'world-places', 'world-cast', 'world-story', 'world-stage', 'world-notes', 'room-window'].map(f => `presentation/unified/${f}.js`);

async function load(...files) {
  const sandbox = { console, URLSearchParams }; sandbox.window = sandbox; sandbox.ClassroomI18n = classroomLocale(); sandbox.globalThis = sandbox;
  for (const f of files) runInNewContext(await read(`presentation/unified/${f}.js`), sandbox, { filename: f });
  return sandbox;
}
const plain = v => JSON.parse(JSON.stringify(v));

test('the world is split by duty, registered in the build, offline and inline-safe', async () => {
  const listed = await getUnifiedSourcePaths(), page = await read('presentation/unified/page.html');
  for (const f of FILES) {
    const src = await read(f);
    assert(listed.includes(f), `${f} must be registered`);
    assert(!/<\/script/i.test(src) && !/https?:\/\/|\bfetch\(|new Image\(|TextureLoader/.test(src), `${f} must stay offline`);
  }
  for (const slot of ['PLACESTATE', 'PLACES', 'STAGE', 'NOTES', 'ROOMWINDOW']) assert.equal(page.split(`/*${slot}*/`).length, 2, slot);
});

test('one store answers where the viewer is, refuses impossible values and notifies once per change', async () => {
  const { PlaceState } = await load('place-state'), s = PlaceState.createPlaceState({ host: 'critical' });
  assert.deepEqual(plain(PlaceState.PLACES.map(p => p.id)), ['front', 'isles', 'waves', 'lamps', 'sea', 'room']);
  assert.deepEqual(plain(PlaceState.PLACES.slice(1).map(p => p.label)), ['台阶', '波', '灯', '红线', '教室']);
  assert.deepEqual(plain(PlaceState.PLACES.slice(1).map(p => p.question)), ['素数为什么难捉摸？', '台阶是怎么叠出来的？', '黎曼猜了什么？', '如果有一盏灯不在线上？', '后来的人怎样接过这盏灯？']);
  assert.deepEqual(plain(PlaceState.PLACES.slice(1).map(p => p.story)), [[1, 2], [3], [4], [5], [6, 7]]);
  assert.deepEqual(plain(PlaceState.ZONES.map(z => z.id)), ['wall', 'shelf', 'screen', 'bench', 'desk']);
  assert.equal(s.get('zone'), 'home');
  s.set({ zone: 'board' }); assert.equal(s.get('zone'), 'home', 'old board zone is refused by the store; URL aliases map it');
  assert.equal(PlaceState.placeForStory(0), 'isles'); assert.equal(PlaceState.placeForStory(2), 'isles'); assert.equal(PlaceState.placeForStory(3), 'waves'); assert.equal(PlaceState.placeForStory(4), 'lamps'); assert.equal(PlaceState.placeForStory(5), 'sea'); assert.equal(PlaceState.placeForStory(7), 'room');
  assert.equal(PlaceState.nextPlace('isles'), 'waves'); assert.equal(PlaceState.nextPlace('room'), 'isles');
  assert(s.inWorld() && !s.inRoom() && s.onSite() && !s.onIpad());
  const seen = []; s.subscribe((st, c) => seen.push(Object.keys(c).join()));
  s.set({ zero: 400, waves: -3 }); assert.equal(s.get('zero'), 100); assert.equal(s.get('waves'), 0);
  s.set({ place: 'nowhere', era: '1900' }); assert.equal(s.get('place'), 'front'); assert.equal(s.get('era'), '2026');
  assert.equal(s.set({ zero: 100 }), false); assert.deepEqual(seen, ['zero,waves']);
  assert.throws(() => s.set({ typo: 1 }));
  // a listener that writes back is folded into the next round instead of recursing
  let depth = 0, worst = 0; s.subscribe((st, c) => { worst = Math.max(worst, ++depth); if ('detuned' in c) s.set({ zero: 1 }); depth--; }); s.set({ detuned: true }); assert.equal(worst, 1); assert.equal(s.get('zero'), 1);
});

test('?place= round-trips for every place and never claims older parameters', async () => {
  const { PlaceState } = await load('place-state');
  for (const p of PlaceState.PLACES) assert.equal(PlaceState.placeFromSearch(PlaceState.searchForPlace(p.id)) ?? 'front', p.id);
  assert.equal(PlaceState.searchForPlace('front'), ''); assert.equal(PlaceState.searchForPlace('lamps', { zero: 30 }), '?place=lamps&zero=30'); assert.equal(PlaceState.searchForPlace('isles', { isle: 43 }), '?place=isles&isle=43');
  assert.equal(PlaceState.searchForPlace('room', { zone: 'bench' }), '?place=room&zone=bench');
  assert.equal(PlaceState.zoneFromSearch('?place=room&zone=shelf'), 'shelf'); assert.equal(PlaceState.zoneFromSearch('?place=room&zone=moon'), null);
  assert.equal(PlaceState.placeFromSearch('?place=moon'), null);
  assert.match(await read('presentation/unified/app.js'), /const place = bare \? PlaceState\.placeFromSearch\(search\) : null;/);
});

test('no surface keeps its own idea of the current place', async () => {
  const app = await read('presentation/unified/app.js');
  assert(!/activePresentation\s*[!=]==/.test(app), 'location checks go through the store predicates');
  assert(!/let activePresentation\b/.test(app));
  assert((app.match(/\b(inRoom|inWorld|onIpad|onPaper|onSite)\(\)/g) || []).length > 30);
});

test('from the classroom window the hundred lamps are a row, and only the front makes them one star', async () => {
  const { CriticalLine } = await load('explorable', 'critical-line', 'world-places'), gammas = (await read('presentation/assets/zeros-100.csv')).trim().split('\n').slice(1).map(l => Number(l.split(',')[1]));
  for (const portrait of [false, true]) {
    const L = CriticalLine.math.makeLayout(portrait), F = CriticalLine.places.observatoryFrame(L), eye = F.toWorld(CriticalLine.places.WINDOW.gate);
    const spread = from => { const d = gammas.map(g => L.lampPos(g).map((v, i) => v - from[i])).map(v => { const n = Math.hypot(...v); return v.map(q => q / n); }); let m = 1; for (const a of d) for (const b of d) m = Math.min(m, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]); return (Math.acos(Math.min(1, m)) * 180) / Math.PI; };
    assert(spread(L.C0) < 1e-4, 'one star from the front'); assert(spread(eye) > 60, 'a long row from island 43');
    const p = [3.2, 1.1, -4.7], q = F.toRoom(F.toWorld(p)); q.forEach((v, i) => assert(Math.abs(v - p[i]) < 1e-9)); // one frame joins both renderers
  }
});

test('the pane undoes exactly the grade that the classroom applies', async () => {
  const [win, fx] = await Promise.all([read('presentation/unified/room-window.js'), read('presentation/unified/stage-fx.js')]);
  const [, power, sat, day, night] = win.match(/POWER = ([\d.]+), SAT = ([\d.]+), EXPOSURE = \{ day: ([\d.]+), night: ([\d.]+) \}/);
  for (const v of [power, sat, day, night]) assert(fx.includes(v), `stage-fx.js no longer uses ${v}`);
});

test('science wording: the claim keeps its limits, the shift is hypothetical, inherited lamps are not our runs', async () => {
  const [notes, places, stage, app] = await Promise.all(['world-notes', 'world-places', 'world-stage', 'app'].map(f => read(`presentation/unified/${f}.js`)));
  assert.match(withCopy(notes), /OpenAI 的 Family 003 论文.*Re\(s\) > 7\/8.*没有零点.*不含 7\/8 这条线.*本项目未独立复核/);
  assert.match(withCopy(notes), /假设.*模型里的灯.*第一个零点仍在 1\/2 线上/);
  assert(withCopy(notes).includes('这 100 盏灯均来自预置零点表'));
  assert(!withCopy(notes).includes('前 20 / 40 个零点') && !withCopy(notes).includes('30 位 / 60 位精度实验'));
  assert.match(withCopy(notes), /mpmath\.zetazero 只沿临界线找零点.*不能独立验证或证明黎曼猜想/);
  assert(withCopy(notes).includes('灯塔的位置是艺术处理'));
  for (const src of [notes, places, stage]) for (const banned of ['已证明', '87.5', 'Alpöge', 'Alpoge']) assert(!src.includes(banned), banned);
  assert.match(places, /2026: \[0\.875, 0, 1, 0\]/); assert.match(places, /1896: \[1, 0,/); // the veil stands at 7/8; in 1896 only the line σ = 1 itself is excluded
  assert.match(places, /const n = 40, A = new Float32Array\(n \* 4\)/, 'graduated rings only for the forty computed zeros');
  const reader = referencedCopy(await read('presentation/unified/book-reader.js'));
  assert(['桥', '岛', '灯塔', '艺术处理'].every(k => reader.slice(withCopy(reader).indexOf('前四站场景中'), withCopy(reader).indexOf('前四站场景中') + 200).includes(k)), 'the claims book names the artistic choices');
});

test('the causeway adds the same waves as the stair, one at a time', async () => {
  const places = await read('presentation/unified/world-places.js');
  assert(places.includes('cwPart[i] -= waveTerm(cwX[i], g)') && places.includes('smoothBase(x)'), 'no second formula');
});

test('no blank covers between places', async () => {
  const stage = await read('presentation/unified/world-stage.js'), app = await read('presentation/unified/app.js');
  const travel = stage.slice(stage.indexOf('async function travel('), stage.indexOf('// ── what the viewer is looking at ──'));
  assert(!/veil|cover|LoadingVeil/.test(travel), 'travel never hides the picture');
  const pass = app.slice(app.indexOf('async function passWindow('), app.indexOf('let panoramaKey'));
  assert(pass.length > 200 && !/LoadingVeil/.test(pass), 'the window is passed without a loading layer');
});

test('skipping or finishing the story always returns to the front panoramic view', async () => {
  const app = await read('presentation/unified/app.js');
  const start = app.indexOf('onEnd: how => {');
  const end = app.indexOf('async function startStory(', start);
  assert(start > 0 && end > start);
  const block = app.slice(start, end);
  assert(!block.includes('placeForStory'), 'onEnd must not redirect skip via placeForStory');
  assert(!block.includes("how === 'skip'"), 'skip and end must share the same landing path');
  assert.match(block, /recordPlace\(true, \{ force: true, place: 'front' \}\)/, 'skipping the drawings leaves the main URL ready for a fresh opening');
  assert.match(block, /store\.set\(\{\s*settled:\s*true,\s*place:\s*'front'\s*\}\)/);
  assert.match(block, /criticalStage\?\.toFront\(\)/);
  assert.match(block, /store\.set\(\{\s*note:\s*true\s*\}\)/);
});

test('mouse drag uses natural grab direction across world views and the classroom', async () => {
  const [world, places, stage, scene] = await Promise.all([
    read('presentation/unified/critical-line.js'),
    read('presentation/unified/world-places.js'),
    read('presentation/unified/world-stage.js'),
    read('presentation/unified/scene.js')
  ]);
  assert.match(world, /const a = -dx \* k \* mix\(1, 1\.2, z\), b = -dy \* k \* 0\.62;/);
  assert.match(places, /a = -dx \* k, b = \(rig\.id === 'sea' \? dy : -dy\) \* k \* 0\.7;/);
  assert.match(stage, /world\.drag\(-60 \* d, 0, 0\.12\)/);
  assert.match(scene, /orbit\.targetTheta -= dx \* 0\.007;/);
  assert.match(scene, /orbit\.targetPhi = THREE\.MathUtils\.clamp\(orbit\.targetPhi - dy \* 0\.006, 0\.18, 1\.44\);/);
  assert.match(scene, /targetYaw \+= dx \* 0\.004;/);
  assert.match(scene, /targetPitch = THREE\.MathUtils\.clamp\(targetPitch - dy \* 0\.004, -1\.05, 1\.05\);/);
});

test('01 台阶 leads with stepping along the prime staircase and keeps the birthday guardian in a fold', async () => {
  const notes = await read('presentation/unified/world-notes.js');
  const start = notes.indexOf('      isles() {');
  const end = notes.indexOf('\n      room() {', start);
  assert(start > 0 && end > start);
  const block = notes.slice(start, end);
  assert(withCopy(block).includes('← 上一级') && withCopy(block).includes('下一级 →'));
  assert(block.includes("deeper(b, uiText('world.notes.yourNumber')") && referencedCopy(block).includes("输入一个数，找找离它最近的素数"));
  assert(withCopy(block).includes('灯塔的位置是艺术处理'));
  assert(withCopy(block).indexOf('下一级 →') < withCopy(block).indexOf('输入一个数，找找离它最近的素数'));
});

test('half-screen split is decided in one place, with hysteresis; CSS only presents the state', async () => {
  const state = await read('presentation/unified/place-state.js');
  assert.match(state, /const SPLIT_MAX = 1039, SPLIT_HYSTERESIS = 8/);
  const others = ['world-notes', 'world-stage', 'world-places', 'critical-line', 'scene', 'app'].map(f => `presentation/unified/${f}.js`).concat('presentation/unified/page.html');
  for (const file of others) {
    const src = await read(file);
    assert(!src.includes('1039'), `${file} must not repeat the split breakpoint`);
    assert(!/max-width:\s*1039px/.test(src), `${file} must not keep a 1039px media query`);
  }
  const page = await read('presentation/unified/page.html');
  assert(!page.includes('--split-note-h'), 'the old fixed split height is gone');
  assert(page.includes('body.is-split.world-split:not(.world-story):not(.mode-classroom):not(.has-ipad-overlay) #presentation-critical{top:var(--stage-top);bottom:var(--desk-h)'));
  assert(page.includes('.desk-handle{'));
  assert(!/\.desk-handle::after/.test(page), 'the red line is the handle; no extra decoration');
  const { PlaceState } = await load('place-state');
  assert.equal(PlaceState.isSplit(1039), true);
  assert.equal(PlaceState.isSplit(1040), false);
  assert.equal(PlaceState.splitFor(1039, false), true);
  assert.equal(PlaceState.splitFor(1042, true), true, 'inside the hysteresis band it does not flicker');
  assert.equal(PlaceState.splitFor(1048, true), false);
  assert.equal(PlaceState.splitFor(1046, false), false);
});

test('three desk heights are managed by place-state: default by height, read remembers how to return, storage degrades', async () => {
  const { PlaceState } = await load('place-state');
  assert.deepEqual(plain(PlaceState.PANEL_MODES), ['collapsed', 'operate', 'read']);
  assert.equal(PlaceState.resolvePanel({ panel: 'auto', place: 'isles', height: 850 }), 'operate');
  assert.equal(PlaceState.resolvePanel({ panel: 'auto', place: 'isles', height: 560 }), 'collapsed', 'below 620px it defaults to collapsed');
  assert.equal(PlaceState.resolvePanel({ panel: 'auto', place: 'front', height: 850 }), 'collapsed', 'the panorama starts collapsed');
  assert.equal(PlaceState.resolvePanel({ panel: 'auto', place: 'waves', height: 850, pref: 'collapsed' }), 'collapsed');
  assert.equal(PlaceState.resolvePanel({ panel: 'read', place: 'waves', height: 850 }), 'read');
  assert.equal(PlaceState.resolvePanel({ panel: 'operate', place: 'front', height: 850 }), 'operate', 'a reader can expand the panorama');
  assert.equal(PlaceState.panelHeight({ mode: 'collapsed', height: 850 }), 64);
  const op = PlaceState.panelHeight({ mode: 'operate', height: 850, content: 215 });
  assert(op >= 200 && op <= 250, `operate height ${op} stays between 200 and 250`);
  assert.equal(PlaceState.panelHeight({ mode: 'operate', height: 850, content: 400 }), Math.min(250, Math.floor(850 * 0.32)));
  assert.equal(PlaceState.panelHeight({ mode: 'read', height: 850 }), Math.round(850 * 0.62));
  assert.equal(PlaceState.readPanelPref(null), 'operate');
  const fake = { v: 'collapsed', getItem() { return this.v; }, setItem(k, v) { this.v = v; } };
  assert.equal(PlaceState.readPanelPref(fake), 'collapsed');
  assert.equal(PlaceState.writePanelPref(fake, 'operate'), true);
  assert.equal(PlaceState.readPanelPref(fake), 'operate');
  const denied = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.equal(PlaceState.readPanelPref(denied), 'operate');
  assert.equal(PlaceState.writePanelPref(denied, 'collapsed'), false);
  const s = PlaceState.createPlaceState({ host: 'critical' });
  assert.equal(s.get('panel'), 'auto');
  s.set({ panel: 'bogus' }); assert.equal(s.get('panel'), 'auto');
  s.set({ panel: 'read', panelReturn: 'collapsed' });
  assert.equal(s.get('panel'), 'read'); assert.equal(s.get('panelReturn'), 'collapsed');
  s.set({ detune: 75 }); assert.equal(s.get('detuned'), true); assert.equal(s.get('detune'), 75);
  s.set({ detune: 0 }); assert.equal(s.get('detuned'), false);
  s.set({ detuned: true }); assert.equal(s.get('detune'), 100);
  const notes = await read('presentation/unified/world-notes.js');
  for (const needle of ["store.set({ panel: 'read', panelReturn: restore })", 'PS.resolvePanel(', 'PS.panelHeight(', 'root.dataset.panel = mode']) assert(notes.includes(needle), needle);
});

test('moving between stations keeps the split desk in place; same-station clicks rebuild nothing', async () => {
  const [notes, app] = await Promise.all([read('presentation/unified/world-notes.js'), read('presentation/unified/app.js')]);
  assert.match(notes, /const open = split \? \(\(world \|\| roomHost\) && s\.story < 0\) : \(world && s\.note && s\.story < 0 && !s\.travelling\);/);
  assert.match(notes, /const id = asked \? `\?\$\{asked\.kind\}` : roomHost \? `room:\$\{s\.zone\}` : s\.place;/);
  assert.match(notes, /const key = `d:\$\{roomHost \? 'c' : 'w'\}:\$\{id\}`;/);
  assert.match(app, /if \(!opts\.keepNote && !\(window\.PlaceState && document\.body\.classList\.contains\('is-split'\)\)\) store\.set\(\{ note: false \}\);/);
  // only the handle is accessible and has the three stops
  for (const needle of ["handle.tabIndex = 0", "handle.setAttribute('role', 'separator')", "handle.setAttribute('aria-orientation', 'horizontal')", "handle.setAttribute('aria-valuemin', '0')", "handle.setAttribute('aria-valuemax', '2')", "e.key === 'ArrowUp'", "e.key === 'Home'", "deskDrag"]) assert(notes.includes(needle), needle);
  // reading restores the previous height and keeps the control DOM (operation position) untouched
  assert(notes.includes('const restore = cur === \'read\' ? (store.get(\'panelReturn\') || \'operate\') : cur;'));
  assert(notes.includes('root.querySelector(\'.desk-read\')?._ensure?.()'));
});

test('one control per station writes the same store the world reads', async () => {
  const [notes, stage, critical, app, places] = await Promise.all(['world-notes', 'world-stage', 'critical-line', 'app', 'world-places'].map(f => read(`presentation/unified/${f}.js`)));
  assert(notes.includes("services.go('isles', { isle: best, keepNote: true })"), '01 ruler moves the world');
  assert(notes.includes('store.set({ waves: k })'), '02 drag writes waves');
  assert(notes.includes('computeExplicitPsi(xs, gammas, k)'), '02 curve comes from the explicit formula');
  assert(notes.includes("store.set({ zero: n })"), '03 lamp row writes zero');
  assert(notes.includes('store.set({ detune: v })'), '04 drag writes continuous detune');
  assert(notes.includes('services.mountRoom'), '05 split desk mounts the research room');
  assert(notes.includes('services.openRoomView'), '05 links land in the research room');
  assert(!/openStoryBoard/.test(notes), 'the desk never pops a side card over the board');
  assert(app.includes("mountRoom: (hostEl, extra) => window.ResearchRoom ? window.ResearchRoom.mount(hostEl, researchRoomCtx(extra)) : null"), 'app.js provides the research room mount');
  assert(app.includes('if (window.ResearchRoom) window.ResearchRoom.navigate(raw === \'home\' ? \'home\' : raw);'), 'room zones drive the research room views');
  assert.match(stage, /if \('detune' in changed && !sync\) world\.setDetune\?\.\(s\.detune \/ 100\)/);
  assert.match(critical, /const setDetune = v =>/);
  assert.match(critical, /clamp\(st\.detTo - st\.det, -dt \/ 0\.65, dt \/ 0\.65\)/);
  assert.match(stage, /world\.setWaves\(s\.waves, \{ immediate: true \}\)/);
  assert(!/OBS_SITE|doorSign|observatoryBuilding/.test(places), 'standalone observatory tower is removed');
  assert.match(places, /function peekSide\(dir = 1\)/, '03 lamps provides sideways stop peekSide');
  assert(app.includes('zoneNav.hidden = true;'));
  assert(app.includes('setRoomZone') && app.includes('boards: () => []'));
  // science wording stays in the shared file
  assert(withCopy(notes).includes('假设演示'));
  assert.match(withCopy(notes), /金色帷幕立在 7\/8 处/);
});

test('half a screen: pointer hints first, keyboard only on focus, idle throttling, drag crops instead of resizing', async () => {
  const [stage, notes, page, critical] = await Promise.all(['presentation/unified/world-stage.js', 'presentation/unified/world-notes.js', 'presentation/unified/page.html', 'presentation/unified/critical-line.js'].map(read));
  const keysBlock = withCopy(stage.slice(stage.indexOf('const KEYS ='), stage.indexOf('const KEYBOARD =')));
  assert(keysBlock.includes('uiText('));
  for (const k of ['空格', '← →', 'Enter', 'Esc', 'X 推']) assert(!keysBlock.includes(k), `pointer hint must not mention ${k}`);
  assert(stage.includes('const KEYBOARD ='));
  assert(stage.includes('pageFocused && KEYBOARD[id]'));
  assert(stage.includes('const usedHint = () =>'));
  assert(stage.includes("hintDone: usedHint"));
  assert(notes.includes("root.addEventListener('pointerdown', () => services.hintDone?.(), { passive: true })"));
  assert(stage.includes("document.addEventListener('mousedown', e =>") || notes.includes("document.addEventListener('mousedown', e => {"));
  assert(notes.includes("if (e.target?.closest?.('input,textarea,select,[contenteditable=\"\"],[contenteditable=\"true\"]')) return;"));
  assert(critical.includes("if (st.idle && now - lastDraw < 1000 / 12)"));
  assert(critical.includes("if (st.idle || st.lockRes || document.hidden || ms > 200)"));
  assert(stage.includes('if (deskBusy) return;'));
  assert(notes.includes('function lockStageCanvas') && notes.includes('is-desk-crop'));
  assert(stage.includes('new ResizeObserver('));
  assert(stage.includes('fitBusy') && stage.includes('fitAgain'));
  assert(critical.includes('startBlend(0.32)'), 'camera reframes smoothly after the desk height changes');
});

test('offline Web Audio awaits resume, stays mute-gated, covers all 5 stations, and uses clear toggle states', async () => {
  const [app, explorable, notes, page] = await Promise.all([
    read('presentation/unified/app.js'),
    read('presentation/unified/explorable.js'),
    read('presentation/unified/world-notes.js'),
    read('presentation/unified/page.html')
  ]);
  assert.match(app, /function withAudioCtx\(fn,\s*\{ allowAutoplay = false \} = \{\}\)/);
  assert.match(app, /ctx\.resume\(\)\.then\(\(\) => \{ if \(ctx\.state === 'running'\) fn\(ctx, out\); \}\)/);
  assert.match(app, /if \(!force && !store\.get\('sound'\)\) return;/);
  assert.match(app, /function playIpadFoley\(kind\) \{\s*if \(!store\.get\('sound'\)\) return;/);
  for (const cue of [
    "'isle' in c && st.place === 'isles'",
    "'waves' in c && st.place === 'waves'",
    "'zero' in c && st.place === 'lamps'",
    "('detune' in c || 'detuned' in c) && st.place === 'sea'",
    "if ('zone' in c)",
    "else if ('board' in c)"
  ]) {
    assert(app.includes(cue), `missing station audio cue: ${cue}`);
  }
  assert.match(explorable, /ctx\.resume\(\)\.then\(\(\) => \{ if \(ctx\.state === 'running'\) schedule\(ctx\); \}\)/);
  assert.match(explorable, /const ctx = ensurePrimeAudioCtx\(\);\s*if \(ctx\?\.state === 'suspended'\) ctx\.resume\(\)/);
  assert(notes.includes("'desk-ico desk-snd'"));
  assert(page.includes('body.is-split button.desk-ico.desk-snd::after'));
  assert(page.includes('body.is-split button.desk-ico.desk-snd.is-on'));
  const audioAssetHits = [app, explorable, notes, page].filter(src => /new Audio\(|<audio\b|\.(mp3|wav|ogg)\b/i.test(src));
  assert.equal(audioAssetHits.length, 0, 'must remain 100% offline Web Audio with no external audio files');
});

test('reducedMotion clears veil immediately and resize redraws synchronously to avoid black frames', async () => {
  const critical = await read('presentation/unified/critical-line.js');
  assert(critical.includes('function resize(w, h, { redraw = true } = {})'));
  assert(critical.includes('if (had && redraw && !st.paused && !st.skipRender) { update(1e-6); render(); }'));
  assert(critical.includes('st.veil = reducedMotion ? st.veilTo : st.veil + clamp(st.veilTo - st.veil, -dt * 1.1, dt * 1.1);'));
  assert(critical.includes('st.veil = reducedMotion ? 0 : Math.max(0, st.veil - dt * 1.1);'));
  assert(critical.includes('resize(w / d, h / d, { redraw: false })'));
});

test('8-scene story soundtrack stays offline, async-resume safe, mute-aware, and has a story bar toggle', async () => {
  const [app, story, page, state] = await Promise.all([
    read('presentation/unified/app.js'),
    read('presentation/unified/world-story.js'),
    read('presentation/unified/page.html'),
    read('presentation/unified/place-state.js')
  ]);
  assert.match(state, /sound:\s*\[\s*true,\s*Boolean\s*\]/);
  assert.match(page, /id="soundToggle" role="menuitemcheckbox" aria-checked="true" data-i18n="shell.soundOn">Sound on<\/button>/);
  assert(referencedCopy(page).includes("声音 · 开"));
  assert.match(app, /function createStoryScore\(\)/);
  assert.match(app, /score:\s*storyScore/);
  assert.match(app, /userMutedSound/);
  assert.match(app, /allowAutoplay/);
  assert.match(app, /createConvolver/);
  assert.match(app, /function makeReverbIR\(/);
  assert.match(app, /function playPianoNote\(/);
  assert.match(app, /function harpCascade\(/);
  assert.match(app, /function softPulse\(/);
  for (const marker of ['Dm9', 'Bbmaj7', 'Dmaj9', 'sc === 0', 'sc === 1', 'sc === 2', 'sc === 3', 'sc === 4', 'sc === 5', 'sc === 6', 'dawn4', 'dawn7', 'coda7', 'PRIME_MARKS', '85 * push', 'function stop()']) {
    assert(app.includes(marker), `story score missing ${marker}`);
  }
  assert(story.includes("'cs-b cs-snd'"));
  assert(story.includes("services.score?.sync?.({ scene: n, time: T, paused, ended, q })"));
  assert(story.includes("services.score?.stop?.()"));
  assert(story.includes("services.score?.accent?.('guess'"));
  assert(story.includes("services.score?.accent?.('waves'"));
  assert(page.includes('.cs .cs-b.cs-snd::after'));
  assert(page.includes('.cs .cs-b.cs-snd.is-on'));
  assert(!/new Audio\(|<audio\b|\.(mp3|wav|ogg)\b/i.test(story), 'story must stay 100% offline Web Audio');
});

test('changing language keeps the old boards alive until the classroom shaders finish compiling', async () => {
  const source = await read('presentation/unified/scene.js');
  const begin = source.indexOf('function clearBoardMaterials()');
  const end = source.indexOf('function clearHover()', begin);
  assert(begin >= 0 && end > begin);
  const freed = [];
  const board = name => ({
    map: { dispose: () => freed.push(name + ' texture') },
    dispose: () => freed.push(name)
  });
  const { promise, resolve: finish } = Promise.withResolvers();
  const dynamicMaterials = new Set([board('en')]);
  const scope = { dynamicMaterials, warming: promise };
  runInNewContext(source.slice(begin, end), scope);
  scope.clearBoardMaterials();
  dynamicMaterials.add(board('zh'));
  assert.deepEqual(freed, []);
  finish();
  await promise;
  assert.deepEqual(freed, ['en texture', 'en']);
  assert.equal(dynamicMaterials.size, 1);
  scope.warming = null;
  scope.clearBoardMaterials();
  assert.deepEqual(freed, ['en texture', 'en', 'zh texture', 'zh']);
});

test('Act 7 dissolves manuscript into Island 43 window with classroom handoff and soft room ambient music', async () => {
  const [story, app, page] = await Promise.all([
    read('presentation/unified/world-story.js'),
    read('presentation/unified/app.js'),
    read('presentation/unified/page.html')
  ]);
  assert(story.includes("x.world.places.poseOf('room', pose"));
  assert(story.includes('S.melt = sm(37.4, 39.8, T)'));
  assert(withCopy(story).includes('走进教室 →'));
  assert(withCopy(story).includes('看看五个站点'));
  assert(withCopy(story).includes('他没有等到答案。后来的人，在这扇窗里接着找。'));
  assert(story.includes("services.score?.enterRoomAmbient?.()"));
  assert(story.includes("finish('room')"));
  assert(app.includes("if (how === 'room')"));
  assert(app.includes("goToPlace('room', { inside: true, keepNote: true })"));
  assert(app.includes('function enterRoomAmbient()'));
  assert(app.includes('function setRoomAmbient(on)'));
  assert(app.includes('function syncRoomAmbient()'));
  assert(page.includes('.cs-end-sub') && page.includes('.cs-end-acts'));
});

test('live classroom interior peeks through Island 43 window with clean z-index and split alignment', async () => {
  const [page, scene, stage, app, places] = await Promise.all([
    read('presentation/unified/page.html'),
    read('presentation/unified/scene.js'),
    read('presentation/unified/world-stage.js'),
    read('presentation/unified/app.js'),
    read('presentation/unified/world-places.js')
  ]);
  assert(page.includes('.critical-stage{position:fixed;inset:0;z-index:auto;background:transparent;'));
  assert(page.includes('.critical-stage>canvas{position:relative;z-index:2;background:#030506}'));
  assert(page.includes('#presentation-classroom.is-portal.is-peek{transition:opacity .28s ease}'));
  assert(page.includes('body.is-split.world-split:not(.world-story):not(.mode-classroom):not(.has-ipad-overlay) #presentation-classroom.is-portal{top:var(--stage-top);bottom:var(--desk-h);left:0;right:0;overflow:hidden}'));
  assert(places.includes('roomCam.shiftX = pr[8]; roomCam.shiftY = pr[9];'));
  assert(scene.includes('lastPortalW') && scene.includes('syncPortalSize') && scene.includes('f.shiftX || 0'));
  assert(stage.includes('portalFrameCb') && stage.includes('isDeskBusy: () => deskBusy') && stage.includes('services.onWorldFrame?.(w, st)'));
  assert(app.includes('function updateWindowPeek(world, st)') && app.includes('function ensureClassroomWarm()') && app.includes('onWorldFrame: (w, st) => updateWindowPeek(w, st)'));
  assert(app.includes("if (opts?.resume) return;") && app.includes('classroomReadyForPeek = false;'));
});

test('story skip adapts at Act 7 window and front overview offers dual entry with readable sound toggle', async () => {
  const [story, notes, app, page] = await Promise.all([
    read('presentation/unified/world-story.js'),
    read('presentation/unified/world-notes.js'),
    read('presentation/unified/app.js'),
    read('presentation/unified/page.html')
  ]);
  assert(story.includes("finish(n === 7 && T >= 37.0 ? 'room' : 'skip')"));
  assert(story.includes("skip.textContent = atWin ? uiText('story.classroom') : uiText('story.skip')"));
  assert(withCopy(notes).includes('从 01 台阶开始 →') && withCopy(notes).includes('直接进 05 教室') && notes.includes("el('div', null, b, 'wn-list')"));
  assert(withCopy(notes).includes('直接进 05 教室 →') && notes.includes('desk-collapsed-acts desk-collapsed-only'));
  assert(page.includes('.cs .cs-t.is-room-cta'));
  assert(page.includes('.world-note button.wn-quiet[aria-pressed="true"]{border-color:var(--fn-pine);background:rgba(30,70,58,.12);color:var(--fn-pine);font-weight:600}'));
  assert(app.includes("if (store.get('sound') && !storyTeller?.active) { roomFlightMusic = true; syncRoomAmbient(); }"));
});

test('classroom lands live in 3D with wall boards, floating room dock, expandable panel, and updated copy', async () => {
  const [scene, app, page, css, rr, stage, notes, story] = await Promise.all([
    read('presentation/unified/scene.js'),
    read('presentation/unified/app.js'),
    read('presentation/unified/page.html'),
    read('presentation/unified/research-room.css'),
    read('presentation/unified/research-room.js'),
    read('presentation/unified/world-stage.js'),
    read('presentation/unified/world-notes.js'),
    read('presentation/unified/world-story.js')
  ]);
  assert(scene.includes('if (box.isEmpty()) boards.forEach(b => box.expandByObject(b));'));
  assert(scene.includes('function researchWallBoardMaterial(slotIdx)'));
  assert(scene.includes("exhibitAction = { kind: 'room-board', slot: i"));
  assert(scene.includes('function focusBoardSlot(slotIdx)'));
  for (const label of ['1859 起点', '临界带地图', 'OpenAI Family 003', 'Levent Alpöge', 'OpenAI Family 384', '数值验证 ≠ 证明']) {
    assert(withCopy(scene).includes(label), `missing board: ${label}`);
  }
  assert(!page.includes('id="roomDock"'));
  assert(page.includes('id="boardFocusBar"') && page.includes('id="boardOpenIpadBtn"') && page.includes('id="boardOverviewBtn"'));
  assert(page.includes('id="researchRoomScreen"') && page.includes('class="rr-ipad-device"') && page.includes('class="rr-ipad-backdrop"'));
  assert(app.includes('let researchRoomOpen = false;') && app.includes('async function closeResearchRoom('));
  assert(app.includes('function focusClassroomBoard(') && app.includes('function exitBoardFocus('));
  assert(app.includes("playIpadFoley('pickup')") && app.includes("playIpadFoley('putdown')"));
  assert(app.includes("document.body.classList.toggle('room-panel-open', panelOpen);"));
  assert(app.includes("if (action?.kind === 'room-board' && Number.isInteger(action.slot))"));
  assert(app.includes("openResearchView('shelf')"));
  assert(app.includes("classroomDriver?.focusVista?.('overview');"));
  assert(!app.includes("focusBoard(store.get('board') || 'board:1859')"));
  assert(css.includes('rrIpadPickUp') && css.includes('rrIpadPutDown'));
  assert(css.includes('body.room-active #spatialPins{display:none!important}'));
  assert(css.includes('body.room-active #worldNote{display:none!important}'));
  assert(css.includes('body.room-panel-open #siteChrome .hud-top'));
  assert(css.includes('body.room-panel-open #backToWorld') && css.includes('body.room-panel-open #switchToEditorial'));
  assert(!/body\.room-active[^{]*#backToWorld/.test(css));
  assert(!/body\.room-active[^{]*#switchToEditorial/.test(css));
  assert(withCopy(rr).includes('放下 iPad') && withCopy(rr).includes('看 3D 教室') && rr.includes('rr-snd'));
  const rrHeader = rr.slice(rr.indexOf('function renderHeader('), rr.indexOf('function renderHome('));
  assert(!withCopy(rrHeader).includes('← 回到世界'));
  assert(!withCopy(stage).includes('点下屏的黑板'));
  assert(notes.includes('if (next && !roomHost)') && notes.includes('desk-room-zones') && notes.includes('setPanelMode: mode => commitPanel(mode)'));
  assert(withCopy(story).includes('Family 384'));
});

test('rear white-wall cinema plays directly in 3D without opening the iPad', async () => {
  const [scene, page, css, app] = await Promise.all([
    read('presentation/unified/scene.js'),
    read('presentation/unified/page.html'),
    read('presentation/unified/research-room.css'),
    read('presentation/unified/app.js')
  ]);
  assert(scene.includes("mediaScreenGroup.name = 'Classroom_RearWall_MediaScreen'"));
  assert(scene.includes('const screenCenter = [0, 3.22, 12.30]'));
  assert(scene.includes('mediaScreenGroup.position.set(...screenCenter)'));
  assert(scene.includes('fly(screenEye, screenCenter, screenFov)'));
  assert(scene.includes("exhibitAction: { kind: 'room-cinema' }"));
  assert(scene.includes('function drawMediaScreenFrame(') && scene.includes('function resetMediaScreen('));
  assert(page.includes('id="rearCinemaBtn"') && page.includes('id="cinemaControlBar"'));
  assert(css.includes('#cinemaControlBar.cinema-control-bar') && css.includes('body.room-cinema-open #backToWorld'));
  assert(app.includes('function openClassroomCinema(') && app.includes('function exitClassroomCinema('));
  assert(app.includes("if (action?.kind === 'room-cinema')"));
  const cinemaAction = app.slice(app.indexOf("if (action?.kind === 'room-cinema')"), app.indexOf("if (action?.kind === 'room-board'"));
  assert(!cinemaAction.includes('openResearchView'), 'clicking rear-wall cinema must stay in 3D instead of opening the iPad');
});

test('east-wall bookshelf shows readable titles without hover and opens the hardcover double-page book reader', async () => {
  const [scene, page, css, app, reader] = await Promise.all([
    read('presentation/unified/scene.js'),
    read('presentation/unified/page.html'),
    read('presentation/unified/research-room.css'),
    read('presentation/unified/app.js'),
    read('presentation/unified/book-reader.js')
  ]);
  assert(reader.includes('SHELF_CATALOG') && reader.includes('createBookReader'));
  assert(scene.includes('function makeBookCoverTexture(') && scene.includes('function makeBookSpineTexture('));
  assert(scene.includes('function makeTierPlaqueTexture(') && scene.includes('function setOpenBookId('));
  assert(scene.includes("exhibitAction: { kind: 'room-book', bookId: entry.id }"));
  assert(page.includes('id="eastShelfBtn"') && page.includes('id="shelfFocusBar"') && page.includes('id="bookReader"'));
  assert(css.includes('#bookReader.book-reader-overlay') && css.includes('.br-spread') && css.includes('.br-gutter'));
  assert(app.includes('function focusClassroomShelf(') && app.includes('function openClassroomBook('));
  const bookAction = app.slice(app.indexOf("if (action?.kind === 'room-shelf')"), app.indexOf("if (action?.kind === 'room-board'"));
  assert(!bookAction.includes('openResearchView'), 'clicking bookshelf or a book must stay in 3D/book reader without opening the iPad');
  const [room, tools, notes] = await Promise.all([
    read('presentation/unified/research-room.js'),
    read('presentation/unified/research-tools.js'),
    read('presentation/unified/world-notes.js')
  ]);
  for (const [name, src] of [['scene.js', scene], ['book-reader.js', reader], ['research-room.js', room], ['research-tools.js', tools], ['world-notes.js', notes]]) {
    assert(!withCopy(src).includes('本项目 N20/N40') && !src.includes('N20 / N40') && !withCopy(src).includes('30 位 / 60 位精度实验'), `${name} must not expose legacy N20/N40 project copy`);
  }
  assert(classroomLocale().books.some(b => b.id === 'book:open-questions') && withCopy(reader).includes('未解之谜与展望'));
  assert(!reader.includes('run_zero_precision.py'));
  assert(reader.includes('goToPage') && reader.includes('getState'));
  for (const fn of ['getClassroomState', 'focusBoard', 'openBook', 'openCinema', 'openIpad', 'setBoardCards', 'initLocalAgentBridge']) {
    assert(app.includes(fn), `app.js missing MCP bridge API: ${fn}`);
  }
});
