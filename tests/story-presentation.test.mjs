import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { getUnifiedSourcePaths } from '../scripts/build-unified-presentation.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const loadStory = async () => {
  const source = await readFile(join(root, 'presentation/unified/story.js'), 'utf8');
  const sandbox = { Math, Number, String, Boolean, Array, Map, Object, Promise, RegExp };
  sandbox.window = sandbox;
  runInNewContext(source, sandbox, { filename: 'story.js' });
  return { api: sandbox.window.RiemannStory, source };
};

test('story driver is transported, inline-safe and has exactly one template slot', async () => {
  const paths = await getUnifiedSourcePaths(join(root, 'presentation/catalog.json'));
  assert(paths.includes('presentation/unified/story.js'));
  assert(paths.includes('presentation/unified/story.css'));
  for (const rel of ['presentation/unified/story.js', 'presentation/unified/story.css']) {
    assert(!/<\/(script|style)>/i.test(await readFile(join(root, rel), 'utf8')), `${rel} must stay inline-safe`);
  }
  const template = await readFile(join(root, 'presentation/unified/page.html'), 'utf8');
  for (const slot of ['/*STORY*/', '/*STORYCSS*/']) assert.equal(template.split(slot).length, 2, slot);
  assert.match(template, /<body class="mode-classroom">/);
  for (const id of ['roomLoadingVeil', 'spatialRail', 'cursorTooltip', 'spatialPins', 'boardDeckSwitch', 'eastWallCue']) {
    assert.match(template, new RegExp(`id="${id}"`), `template must include #${id}`);
  }
  const sceneSource = await readFile(join(root, 'presentation/unified/scene.js'), 'utf8');
  assert(!/<\/script>/i.test(sceneSource), 'scene.js must stay inline-safe');
  for (const key of ['story-strip-half', 'story-strip-78', 'story-legacy', 'story-precision', 'story-limits', 'story-continue']) {
    assert(sceneSource.includes(`'${key}'`), `scene.js must handle chalk diagram ${key}`);
  }
  const fnStart = sceneSource.indexOf('function buildModernInstrument');
  const fnEnd = sceneSource.indexOf('function buildMediaScreen', fnStart);
  assert(fnStart > 0 && fnEnd > fnStart);
  const instrumentSlice = sceneSource.slice(fnStart, fnEnd);
  const plaqueIdx = instrumentSlice.indexOf('createDeskPlaque');
  assert(plaqueIdx > 0);
  const plaqueSlice = instrumentSlice.slice(plaqueIdx, instrumentSlice.indexOf('});', plaqueIdx) + 3);
  assert(!/\bdps\b/i.test(plaqueSlice), 'desk nameplate must not use dps jargon');
  const { api } = await loadStory();
  for (const fn of ['buildCriticalStripWidget', 'buildPrecisionLadderWidget', 'buildForkCommandWidget']) {
    assert.equal(typeof api[fn], 'function', `RiemannStory must export ${fn}`);
  }
});

test('story numbers are derived from the frozen N40 run, not typed by hand', async () => {
  const { api } = await loadStory();
  const run = JSON.parse(await readFile(join(root, 'data/runs/n40/run.json'), 'utf8'));
  const summary = api.summarizeRun({ id: run.runId, label: 'N40', parameters: run.parameters, rows: run.rows });
  assert.equal(summary.n, 40);
  assert.equal(summary.low, 30);
  assert.equal(summary.high, 60);
  const report = await readFile(join(root, 'data/runs/n40/run-report.md'), 'utf8');
  const fromReport = Object.fromEntries([...report.matchAll(/^\| (\d+) \| [^|]+ \| ([0-9.e-]+) \|$/gm)].map(m => [m[1], Number(m[2])]));
  assert.ok(Math.abs(summary.maxByPrecision[30] / fromReport[30] - 1) < 1e-9, 'max 30-digit residual matches the run report');
  assert.ok(Math.abs(summary.maxByPrecision[60] / fromReport[60] - 1) < 1e-9, 'max 60-digit residual matches the run report');
  assert.equal(summary.improvementOrders, 30);
  assert.ok(summary.zeros.every(z => z.agree >= 28), 'independent 30/60-digit roots share at least 28 leading digits');
  assert.equal(api.formatSci(summary.maxByPrecision[30]).text, '2.3 × 10⁻²⁹');
  assert.equal(api.formatSci(9.96e-5).text, '1.0 × 10⁻⁴');
  assert.equal(api.commonPrefixDigits('14.1347', '14.1349'), 5);
});

test('story copy stays inside the claim register and keeps internal jargon off the first layer', async () => {
  const { api, source } = await loadStory();
  const start = source.indexOf('const BANNED_FIRST_LAYER');
  const end = source.indexOf('const LEGACY_SUBTITLES');
  assert(start > 0 && end > start);
  const copy = source.slice(0, start) + source.slice(end);
  const literals = [...copy.matchAll(/'([^'\\\n]*(?:\\.[^'\\\n]*)*)'|`([^`]*)`/g)].map(m => m[1] ?? m[2]).filter(t => /[\u4e00-\u9fff]/.test(t)).join('\n');
  const scan = api.scanText(literals);
  assert.equal(JSON.stringify(scan.banned), '[]', 'no internal bookkeeping words in story copy');
  assert.equal(JSON.stringify(scan.forbidden), '[]', 'no statements beyond research/CLAIMS.md');
  assert.match(literals, /不证明定理/, 'act 3 keeps the finite-computation limit');
  assert.match(literals, /7\/8 这条线本身不在结论之内/, 'the 7/8 claim keeps its open half-plane boundary');
  assert.match(literals, /本项目没有复核/, 'external RH claims stay attributed and unreviewed');
  assert.equal(api.scanText('完成了 RH 的 87.5%').forbidden.length, 1);
});
