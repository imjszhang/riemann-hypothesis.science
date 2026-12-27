import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFile(join(root, p), 'utf8');
async function load(...files) {
  const sandbox = { console, URLSearchParams }; sandbox.window = sandbox; sandbox.globalThis = sandbox;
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

test('one short sentence at a time, and no terms before the fourth act', async () => {
  const { SCENES } = plain((await load('world-story')).RiemannStory);
  for (const [n, s] of SCENES.entries()) for (const l of lines(s)) {
    const han = (l.match(/\p{Script=Han}/gu) || []).length; assert(han <= 26, `${han}: ${l}`);
    if (n < 4) for (const term of ['零点', 'ζ', '临界线', '实部', 'ψ', '残差', '随机矩阵']) assert(!l.includes(term), `${term} in ${l}`);
  }
  assert.equal(lines(SCENES[4]).at(-1), '数学家把这些灯叫作零点。');
});

test('history is told with its limits and registered with sources', async () => {
  const { SCENES, DEEPER } = plain((await load('world-story')).RiemannStory), all = SCENES.flatMap(lines).join('\n'), history = await read('research/HISTORY.md');
  for (const banned of ['先算出', '烧', '奖', '87.5', '14.1386', '14.1401', '9 月，OpenAI 公布']) assert(!all.includes(banned), banned);
  assert(DEEPER[4].includes('14.1386') && DEEPER[4].includes('14.1401') && DEEPER[4].includes('不足以证明'));
  assert(DEEPER[6].includes('据说') && DEEPER[6].includes('没有证据说明其中有证明') && DEEPER[6].includes('不对应谁算了哪一盏'));
  assert(DEEPER[1].includes('不完全相同') && DEEPER[2].includes('不同写法'));
  for (const key of ['1826-09-17', '1866-07-20', '14.1386', '14.1401', 'es ist sehr wahrscheinlich', '1849-12-24', '2026-10-06', '2026-11-21', '据说']) assert(history.includes(key), key);
});

test('Alpöge appears only in the seventh act, with date, institutions and the limit of this project', async () => {
  const { SCENES, DEEPER, WHAT } = plain((await load('world-story')).RiemannStory), seven = lines(SCENES[7]).join('\n');
  assert(seven.includes('11 月 20 日，数学家 Levent Alpöge') && seven.includes('第二天，Lean FRO 与 Mathlib Initiative 联合声明') && seven.includes('Family 384') && seven.includes('各项成果互相独立，本项目没有自行重跑它们的证明。'));
  assert(seven.includes('OpenAI') && DEEPER[7].includes('不含 7/8 这条线') && DEEPER[7].includes('2026 年 11 月 21 日') && DEEPER[7].includes('Family 384') && DEEPER[7].includes('本项目没有自行重跑'));
  const rest = JSON.stringify([SCENES.slice(0, 7), DEEPER.slice(0, 7), WHAT]); assert(!/Alp[öo]ge/.test(rest));
  const src = await read('presentation/unified/world-story.js'); assert.equal((src.match(/Alp[öo]ge/g) || []).length, 1);
  for (const f of ['world-cast', 'critical-line']) assert(!/Alp[öo]ge/.test(await read(`presentation/unified/${f}.js`)), f);
  for (const f of ['world-notes', 'world-story', 'app', 'story']) assert(!/没有人知道有没有零点|还没有人知道/.test(await read(`presentation/unified/${f}.js`)), f);
});

test('the story has one address per scene, one record of progress and one way in', async () => {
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
