import { classroomLocale, withCopy } from '../test-support/locale.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { inflateRawSync } from 'node:zlib';
import { getUnifiedSourcePaths } from '../scripts/build-unified-presentation.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFile(join(root, p), 'utf8');

async function load() {
  const sandbox = { console }; sandbox.window = sandbox; sandbox.ClassroomI18n = classroomLocale(); sandbox.globalThis = sandbox;
  runInNewContext(await read('presentation/unified/explorable.js'), sandbox, { filename: 'explorable.js' });
  runInNewContext(await read('presentation/unified/critical-line.js'), sandbox, { filename: 'critical-line.js' });
  const gammas = (await read('presentation/assets/zeros-100.csv')).trim().split('\n').slice(1).map(l => Number(l.split(',')[1]));
  return { ...sandbox.CriticalLine, computeExactPsi: sandbox.RiemannExplorable.computeExactPsi, gammas };
}
/* Minimal reader for the stored float64 .npz mesh. */
function readNpz(buf) {
  const out = {}, end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])); let at = buf.readUInt32LE(end + 16);
  for (let i = 0, n = buf.readUInt16LE(end + 10); i < n; i++) {
    const method = buf.readUInt16LE(at + 10), size = buf.readUInt32LE(at + 20), nl = buf.readUInt16LE(at + 28), lo = buf.readUInt32LE(at + 42), name = buf.toString('utf8', at + 46, at + 46 + nl);
    const from = lo + 30 + buf.readUInt16LE(lo + 26) + buf.readUInt16LE(lo + 28); let d = buf.subarray(from, from + size); if (method === 8) d = inflateRawSync(d);
    const raw = Uint8Array.from(d.subarray(10 + d.readUInt16LE(8))); out[name.replace('.npy', '')] = new Float64Array(raw.buffer);
    at += 46 + nl + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
  }
  return out;
}

test('critical-line world is registered in the build, inline-safe and offline', async () => {
  assert((await getUnifiedSourcePaths()).includes('presentation/unified/critical-line.js'));
  const [js, page] = await Promise.all([read('presentation/unified/critical-line.js'), read('presentation/unified/page.html')]);
  assert.equal(page.split('/*CRITICAL*/').length, 2);
  assert(!/<\/script/i.test(js));
  assert(!/https?:\/\/|\bfetch\(|new Image\(|TextureLoader|GLTFLoader/.test(js), 'no network, no external assets');
});

test('browser zeta reproduces the stored mesh and vanishes at the 100 stored zeros', async () => {
  const { math, gammas } = await load(); assert.equal(gammas.length, 100);
  assert(Math.max(...gammas.map(g => Math.hypot(...math.zeta(0.5, g)))) < 1e-9);
  const f = readNpz(await readFile(join(root, 'data/legacy-classroom/results/field.npz'))), n = f.sigma.length, row = math.makeZetaRow(Array.from(f.sigma), 36); let err = 0;
  f.t.forEach((t, i) => { const r = row(t); for (let j = 0; j < n; j++) err = Math.max(err, Math.hypot(r.re[j] - f.real[i * n + j], r.im[j] - f.imag[i * n + j])); });
  assert(err < 1e-8, `mesh error ${err}`);
});

test('staircase comes from exact psi: 25 steps, and island scaling about the eye preserves the front view', async () => {
  const { math, computeExactPsi } = await load(), jumps = math.jumpsFromPsi(computeExactPsi);
  assert.equal(jumps.length, 25); assert.equal(jumps.filter(j => j.power === 1).length, 17);
  for (const j of jumps) assert(Math.abs(j.psi - j.prev - Math.log(j.prime)) < 1e-9);
  for (const portrait of [false, true]) {
    const L = math.makeLayout(portrait), proj = p => [(p[0] - L.C0[0]) / -(p[2] - L.C0[2]), (p[1] - L.C0[1]) / -(p[2] - L.C0[2])], depths = new Set();
    for (const j of jumps) { const p = L.stepRef(j.x, j.psi), s = L.depthOf(j.x), a = proj(p), b = proj(L.homothety(p, s)); depths.add(s); assert(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-12); }
    assert(depths.size >= 23);
  }
});

test('hundred lamps are one point from the eye, linear in gamma, and split only when a zero is moved', async () => {
  const { math, gammas } = await load();
  for (const portrait of [false, true]) {
    const L = math.makeLayout(portrait), proj = p => [(p[0] - L.C0[0]) / -p[2], (p[1] - L.C0[1]) / -p[2]], at = gammas.map(g => proj(L.lampPos(g)));
    assert(at.every(p => Math.hypot(p[0] - at[0][0], p[1] - at[0][1]) < 1e-12));
    const depth = gammas.map(g => -L.lampPos(g)[2]); depth.forEach((d, i) => assert(Math.abs(d / gammas[i] - depth[0] / gammas[0]) < 1e-9));
    const [r, l] = [0.78, 0.22].map(s => proj(L.lampPos(gammas[0], s))); assert(r[0] - l[0] > 0.3); assert(Math.abs(r[0] + l[0]) < 1e-12);
  }
});

test('partial sums converge toward psi yet keep a residue; every bridge shares one gain', async () => {
  const { math, computeExactPsi, gammas } = await load(), xs = Array.from({ length: 200 }, (_, i) => 2.5 + i * 0.285), exact = computeExactPsi(xs, 60).psi;
  for (const k of [0, 1, 10, 53, 100]) {
    const x = 12.5;
    assert.equal(math.approximatePsi(x, gammas, k),
      gammas.slice(0, k).reduce((v, g) => v - math.waveTerm(x, g), math.smoothBase(x)));
  }
  const rms = k => Math.sqrt(xs.reduce((a, x, i) => a + (math.approximatePsi(x, gammas, k) - exact[i]) ** 2, 0) / xs.length);
  assert(rms(100) < rms(10) && rms(10) < rms(0)); assert(rms(100) > 0.05, 'a finite sum must not equal the staircase');
  const src = await read('presentation/unified/critical-line.js'); assert.equal(src.match(/waveGain:/g).length, 1);
});

test('opening screen states one boundary sentence and keeps older deep links and fallbacks', async () => {
  const [page, app, js] = await Promise.all(['page.html', 'app.js', 'critical-line.js'].map(f => read('presentation/unified/' + f)));
  const section = withCopy(page.slice(page.indexOf('id="presentation-critical"'), page.indexOf('</section>', page.indexOf('id="presentation-critical"'))));
  assert(section.includes('根据史实改编的艺术呈现，不是证明。'), 'the story is the first screen, so its own boundary stands there');
  assert(withCopy(await read('presentation/unified/world-story.js')).includes("100 个已知零点的艺术呈现，不是证明。"), 'the open world keeps the older sentence');
  for (const banned of ['已证明', '87.5', 'Alpöge', 'Alpoge']) assert(!section.includes(banned) && !withCopy(js).includes(banned), banned);
  assert(app.includes("registry.has('critical')) presentation = 'critical'"));
  for (const key of ['view', 'act', 'item', 'chapter', 'directory']) assert(new RegExp(`const bare = [^;]*'${key}'`).test(app), key);
  assert(app.includes("if (id === 'critical')"), 'a failed world falls back to the classroom');
  const zh = withCopy(app), en = withCopy(app, 'en');
  assert.match(zh, /按 Family 003 论文的说法[^\n]*Re\(s\) > 7\/8[^\n]*没有零点[^\n]*不含边界[^\n]*本项目未复核证明/);
  assert.match(en, /Family 003 claims[^\n]*Re\(s\) > 7\/8[^\n]*boundary is excluded[^\n]*not checked the proof/);
  assert.match(zh, /思想实验[^\n]*非平凡零点仍在临界线上/);
  assert.match(en, /thought experiment[^\n]*first nontrivial zero[^\n]*stays on the critical line/);
});

test('pre-boot poster draws the same staircase through the same camera constants', async () => {
  const { math } = await load(), page = await read('presentation/unified/page.html'), sets = [...page.matchAll(/\{a:([\d.]+),b:([\d.]+),tanHalfW:([\d.]+),lookElev:([\d.]+),starElev:([\d.]+),eclR:([\d.]+),eclDX:(-[\d.]+),eclDY:([\d.]+)\}/g)];
  assert.equal(sets.length, 2);
  // poster, sheet on the desk and stone all start from the front eye itself: one drawing, one lens, no step back
  assert.equal(page.match(/function lens\(/g).length, 1); assert(!/BACK = \d+;/.test(await read('presentation/unified/critical-line.js')));
  assert((await read('presentation/unified/world-cast.js')).includes('RiemannPage'), 'the sheet in the study reuses the poster drawing');
  [true, false].forEach((portrait, i) => { const L = math.makeLayout(portrait); assert.deepEqual(sets[i].slice(1).map(Number), ['a', 'b', 'tanHalfW', 'lookElev', 'starElev', 'eclR', 'eclDX', 'eclDY'].map(k => L[k])); });
});

test('ink on the page and stone in the world share one projection to a fraction of a pixel', async () => {
  const { math, computeExactPsi } = await load(), page = await read('presentation/unified/page.html'), at = page.indexOf('// The page Riemann is writing.'), script = page.slice(page.lastIndexOf('<script>', at) + 8, page.indexOf('</script>', at));
  const sandbox = { URLSearchParams, location: { search: '?view=2d' }, innerWidth: 1440, innerHeight: 900, document: { createElement: () => ({ getContext: () => null }) } }; sandbox.window = sandbox; sandbox.ClassroomI18n = classroomLocale(); runInNewContext(script, sandbox);
  for (const [W, H, portrait] of [[1440, 900, false], [1920, 1080, false], [390, 844, true]]) {
    const L = math.makeLayout(portrait), e = Math.atan(L.lookElev), u = W / 2 / L.tanHalfW, runs = []; let run;
    const ctx = new Proxy({ beginPath() { run = []; }, moveTo(x, y) { run.push([x, y]); }, lineTo(x, y) { run.push([x, y]); }, stroke() { runs.push(run); } }, { get: (t, k) => t[k] ?? (() => {}), set: () => true });
    sandbox.RiemannPage.draw(ctx, W, H, u, W / 2, H / 2, portrait);
    const ink = runs.reduce((a, b) => (b.length > a.length ? b : a)), stairs = runs.filter(r => r.length > 60).at(-1) || ink;
    const world = (x, y) => { const p = L.stepRef(x, y), X = p[0] - L.C0[0], Y = p[1] - L.C0[1], Z = -(p[2] - L.C0[2]), d = Y * Math.sin(e) + Z * Math.cos(e); return [W / 2 + (u * X) / d, H / 2 - (u * (Y * Math.cos(e) - Z * Math.sin(e))) / d]; };
    for (const j of math.jumpsFromPsi(computeExactPsi)) { const q = world(j.x, j.psi), near = Math.min(...stairs.map(p => Math.hypot(p[0] - q[0], p[1] - q[1]))); assert(near < 0.05, `${W}: step ${j.x} is ${near} px off`); }
  }
});
