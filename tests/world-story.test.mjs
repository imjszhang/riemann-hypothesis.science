import { classroomLocale, withCopy } from '../test-support/locale.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFile(join(root, p), 'utf8');
async function load(...files) {
  const sandbox = { console, URLSearchParams }; sandbox.window = sandbox; sandbox.ClassroomI18n = classroomLocale(); sandbox.globalThis = sandbox;
  for (const f of files) runInNewContext(await read(`presentation/unified/${f}.js`), sandbox, { filename: f });
  return sandbox;
}
const plain = v => JSON.parse(JSON.stringify(v));
const lines = s => s.say.map(k => k[1]).filter(Boolean);

test('eight scenes, three to four minutes, and the conjecture is named within two', async () => {
  const { SCENES, DEEPER } = plain((await load('world-story')).RiemannStory);
  assert.equal(SCENES.length, 8); assert.equal(DEEPER.length, 8);
  for (const s of SCENES) { let last = -1; for (const [t] of s.say) { assert(t > last && t < s.dur, `${s.title} ${t}`); last = t; } }
  // an unattended viewer waits eight seconds at each of the three stops, then watches the lamp do it
  const wait = { guess: 8, waves: 8 + 4.6 + 0.8, push: 8 + 5.6 + 1 }, at = n => SCENES.slice(0, n).reduce((a, s) => a + s.dur + (s.stop ? wait[s.stop.id] : 0), 0);
  const said = at(4) + SCENES[4].say.find(k => k[1] === '这就是黎曼猜想。')[0]; assert(said < 120, `named at ${said} s`);
  assert(at(8) > 180 && at(8) <= 245, `whole story ${at(8)} s`);
});

test('both languages follow the original c0e3377 cuts, interactions and silent manuscript shots', async () => {
  const { RiemannStory: story, ClassroomI18n: view } = await load('world-story');
  assert.deepEqual(plain(story.SCENES.map(s => s.title)), [
    '序幕 · 一页纸', '第一幕 · 不听话的数', '第二幕 · 老师留下的坡', '第三幕 · 台阶是波叠出来的',
    '第四幕 · 他猜', '第五幕 · 如果他错了', '第六幕 · 灯传了下去', '第七幕 · 2026'
  ]);
  assert.deepEqual(plain(lines(story.SCENES[0])), [
    '1859 年，德国。一个 33 岁的人，写下了一句猜测。',
    '此后 160 多年，没有人能证明它。',
    '他叫黎曼。这是他当时在想的事。'
  ]);
  assert.equal(lines(story.SCENES[7]).at(-1), '167 年前，他写下“很有可能”。');
  for (const locale of ['zh-CN', 'en']) {
    view.setLocale(locale);
    const scenes = plain(story.SCENES);
    assert.deepEqual(scenes.map(s => [s.dur, ...s.say.map(([t]) => t)]), [
      [17.8, 0, 5.4, 9.6], [24, 2.4, 8, 11.8, 16.4, 18.8], [19.2, 1, 5.2, 9.4, 13.6, 17.2],
      [20.6, 0.6, 4.8, 9.2, 12.2, 17], [37.4, 0.6, 4.8, 9, 13.6, 17.8, 27.4, 33],
      [11.6, 1, 5.4, 7.2], [30.4, 0.8, 6, 14, 19.2, 24.2], [42, 0.8, 6, 11.4, 16.8, 21.6, 26.2, 35.6]
    ]);
    assert.deepEqual(scenes.flatMap((s, n) => s.stop ? [[n, s.stop.id, s.stop.t]] : []),
      [[1, 'guess', 18.6], [3, 'waves', 16.4], [5, 'push', 5.3]]);
    assert.deepEqual(scenes.flatMap((s, n) => s.say.filter(([, text]) => !text).map(([t]) => [n, t])),
      [[4, 17.8], [7, 26.2]]);
    assert.deepEqual(scenes.flatMap((s, n) => s.say.filter(([, , strong]) => strong).map(([t]) => [n, t])),
      [[4, 9], [4, 13.6], [7, 35.6]]);
    assert.equal(scenes.flatMap(lines).length, 38);
    assert.match(lines(scenes[3])[3], /[?？]$/);
  }
});

test('one short sentence at a time, and no terms before the fourth act', async () => {
  const { SCENES } = plain((await load('world-story')).RiemannStory);
  for (const [n, s] of SCENES.entries()) for (const l of lines(s)) {
    const han = (l.match(/\p{Script=Han}/gu) || []).length; assert(han <= 26, `${han}: ${l}`);
    if (n < 4) for (const term of ['零点', 'ζ', '临界线', '实部', 'ψ', '残差', '随机矩阵']) assert(!l.includes(term), `${term} in ${l}`);
  }
  const explain = lines(SCENES[4]);
  assert.match(explain[0], /手稿.*前几盏灯.*位置/);
  assert.match(explain[2], /灯.*1\/2/);
  assert.match(explain.at(-1), /灯.*零点.*ζ.*零/);
});

test('Chinese captions connect the examples to the weighted steps, the lights and the model', async () => {
  const { SCENES, DEEPER } = plain((await load('world-story')).RiemannStory);
  assert.match(lines(SCENES[1]).join(' '), /素数.*两个正因数.*大于 1 的整数.*素数的乘积.*素数的幂/);
  assert.match(DEEPER[1], /正整数.*恰好有两个正因数.*1 只有一个正因数/);
  assert.match(DEEPER[1], /π\(x\).*ψ\(x\)/s);
  assert.match(DEEPER[1], /2、4、8.*2 的幂.*ln 2/);
  assert.match(DEEPER[3], /ζ.*泽塔.*零点.*一百道波.*近似/s);
  assert.match(DEEPER[4], /非平凡零点.*1\/2/);
  assert.match(lines(SCENES[5]).join(' '), /模型.*第一盏灯.*线上/);
  assert.match(DEEPER[5], /第一个非平凡零点.*临界线.*√x/s);
  assert.match(DEEPER[6], /零点有无穷多个.*不能/);
  assert.match(lines(SCENES[7])[0], /7\/8.*右边没有灯/);
  assert.match(DEEPER[7], /7\/8.*没有排除.*帷幕与红线之间/);
});

test('history is told with its limits and registered with sources', async () => {
  const { SCENES, DEEPER } = plain((await load('world-story')).RiemannStory), all = SCENES.flatMap(lines).join('\n'), history = await read('research/HISTORY.md');
  for (const banned of ['先算出', '烧', '奖', '87.5', '14.1386', '14.1401', '9 月，OpenAI 公布']) assert(!all.includes(banned), banned);
  assert(DEEPER[4].includes('14.1386') && DEEPER[4].includes('14.1401') && DEEPER[4].includes('不足以证明'));
  assert(DEEPER[6].includes('据说') && DEEPER[6].includes('没有证据说明其中有证明') && DEEPER[6].includes('不对应谁算了哪一盏'));
  assert(DEEPER[1].includes('不完全相同') && DEEPER[2].includes('不同写法'));
  for (const key of ['1826-09-17', '1866-07-20', '14.1386', '14.1401', 'es ist sehr wahrscheinlich', '1849-12-24', '2026-10-06', '2026-11-21', '据说']) assert(history.includes(key), key);
});

test('both editions keep the same scene timing, stations and scientific distinctions across live changes', async () => {
  const { RiemannStory: story, ClassroomI18n: view, PlaceState } = await load('place-state', 'world-story');
  const stations = PlaceState.STATIONS;
  const scenes = story.SCENES;
  const original = plain(scenes);
  const cues = arr => arr.map(s => [s.dur, s.stop, s.say.map(([at]) => at)]);
  view.setLocale('en');
  assert.equal(scenes, story.SCENES);
  assert.deepEqual(cues(plain(scenes)), cues(original));
  assert.deepEqual(plain(stations.map(p => p.label)), ['Steps', 'Waves', 'Lamps', 'Red line', 'Classroom']);
  assert(!/\p{Script=Han}/u.test(JSON.stringify([scenes, story.DEEPER, story.WHAT])));
  const opening = lines(scenes[0]).join(' ');
  assert.match(opening, /Germany, 1859.*conjecture.*160 years.*Bernhard Riemann/);
  assert.match(lines(scenes[1]).join(' '), /positive factors.*greater than 1.*product of primes.*power of a prime/);
  assert.match(story.DEEPER[1], /π\(x\).*4 and 8.*ln 2.*ψ\(x\)/s);
  assert.match(story.DEEPER[3], /hundred waves.*approximates/);
  const point = lines(scenes[4]).join(' ');
  assert.match(point, /notes.*lamps.*halfway.*1\/2.*Riemann hypothesis.*zero of the zeta function/i);
  const conclusion = lines(scenes[7]).join(' ');
  assert.match(view.t('story.epilogue'), /answer.*window.*search/);
  assert.match(conclusion, /OpenAI.*right of 7\/8.*November/);
  assert.match(conclusion, /Levent Alpöge.*Lean FRO.*Mathlib Initiative/);
  assert.match(conclusion, /December 12.*separate preprint.*Family 384/);
  assert.match(conclusion, /separate results.*haven’t rerun.*167 years.*very likely/);
  assert.match(lines(scenes[5]).join(' '), /model.*first lamp.*on the line/);
  assert.match(story.DEEPER[4], /0 to 1.*nontrivial zeros.*1\/2/s);
  assert.match(story.DEEPER[4], /input s.*ζ\(s\) = 0.*nontrivial zeros/);
  assert.match(story.DEEPER[7], /Family 003.*Re\(s\) > 7\/8.*nothing about zeros on that boundary.*red line at 1\/2/);
  assert.match(story.DEEPER[7], /Family 384.*extended Riemann hypothesis for all number fields/);
  assert.match(story.DEEPER[7], /November statement covers only Alpöge’s work/);
  assert(!/Alp[öo]ge/.test(JSON.stringify([scenes.slice(0, 7), story.DEEPER.slice(0, 7), story.WHAT])));
  view.setLocale('zh');
  assert.deepEqual(plain(scenes), original);
  assert.equal(stations[4].label, '教室');
});

test('Alpöge appears only in the seventh act, with date, institutions and the limit of this project', async () => {
  const { SCENES, DEEPER, WHAT } = plain((await load('world-story')).RiemannStory), seven = lines(SCENES[7]).join('\n');
  assert.match(seven, /11 月 20 日，Levent Alpöge.*黎曼猜想的完整 Lean 证明/);
  assert.match(seven, /第二天，Lean FRO 与 Mathlib Initiative 联合声明.*核验这份证明/);
  assert.match(seven, /12 月 12 日.*OpenAI.*Family 384 预印本/);
  assert.match(DEEPER[7], /Family 384.*所有数域.*扩展黎曼猜想/);
  assert.match(seven, /各项成果互相独立.*没有自行重跑/);
  assert(seven.includes('OpenAI') && DEEPER[7].includes('不含 7/8 这条线') && DEEPER[7].includes('2026 年 11 月 21 日') && DEEPER[7].includes('Family 384') && DEEPER[7].includes('本项目没有自行重跑'));
  const rest = JSON.stringify([SCENES.slice(0, 7), DEEPER.slice(0, 7), WHAT]); assert(!/Alp[öo]ge/.test(rest));
  assert.equal((seven.match(/Alp[öo]ge/g) || []).length, 1);
  assert.match(DEEPER[7], /核验声明只针对 Alpöge 的证明/);
  for (const f of ['world-cast', 'critical-line']) assert(!/Alp[öo]ge/.test(withCopy(await read(`presentation/unified/${f}.js`))), f);
  for (const f of ['world-notes', 'world-story', 'app', 'story']) assert(!/没有人知道有没有零点|还没有人知道/.test(withCopy(await read(`presentation/unified/${f}.js`))), f);
});

test('the main page always opens on the prologue and explicit destinations still win', async () => {
  const page = await read('presentation/unified/page.html');
  const at = page.indexOf('window.__criticalBoot=');
  assert.ok(at > 0);
  const boot = page.slice(page.lastIndexOf('<script>', at) + 8, page.indexOf('</script>', at));
  const app = await read('presentation/unified/app.js');
  assert.doesNotMatch(app + boot, /cl-story-heard/);
  for (const [search, scene] of [
    ['', 0], ['?lang=en', 0], ['?lang=zh-CN', 0], ['?lang=zh-CN&story=3', 3],
    ['?place=room', -1], ['?place=front&lang=en', -1], ['?view=2d', -1], ['?directory=1', -1]
  ]) {
    const classes = new Set();
    const sandbox = {
      URLSearchParams, location: { search }, window: {},
      localStorage: { getItem: key => key === 'cl-story-heard' ? '1' : null },
      document: { documentElement: { classList: classes }, createElement: () => ({ getContext: () => null }) }
    };
    runInNewContext(boot, sandbox);
    assert.equal(sandbox.window.__criticalBoot.story, scene, search);
    assert.equal(classes.has('cl-tale'), scene >= 0, search);
  }
});

test('the story has one address per scene and one way in', async () => {
  const { PlaceState } = await load('place-state'), s = PlaceState.createPlaceState();
  for (let n = 0; n < 8; n++) assert.equal(PlaceState.storyFromSearch(PlaceState.searchForStory(n)), n);
  for (const q of ['', '?story=8', '?story=-1', '?story=x', '?story=', '?place=sea', '?act=2']) assert.equal(PlaceState.storyFromSearch(q), null, q);
  assert.equal(s.get('story'), -1); s.set({ story: 40 }); assert.equal(s.get('story'), 7); assert.throws(() => s.set({ guide: 1 }));
  const app = await read('presentation/unified/app.js');
  assert(app.includes('startWorldGuide: (i = 0) => startStory(i)') && app.includes('startGuidedWalkthrough: (idx = 0) => startStory(idx)'));
  assert(app.includes("$('guideToggle')?.addEventListener('click', () => startStory(0))"));
});

test('every main thing answers in plain words first, and the story writes no second mathematics', async () => {
  const { WHAT, CHAPTERS } = plain((await load('world-story')).RiemannStory);
  assert.deepEqual(Object.keys(WHAT).sort(), ['bridge', 'eclipse', 'guardian', 'isle', 'lamp', 'line', 'sea', 'veil']);
  for (const [name, say, deep] of Object.values(WHAT)) { assert(name && say && deep); for (const term of ['ζ', 'ψ', '实部', '极点', 'σ']) assert(!say.includes(term), `${term} in ${say}`); }
  assert.deepEqual(Object.keys(CHAPTERS), ['waves', 'sea', 'lamps', 'isles', 'room']);
  const src = await read('presentation/unified/world-story.js'); assert(!/waveTerm|smoothBase|makeZetaRow|computeExactPsi/.test(src));
});
