import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { inspectLinkedRuns } from '../mcp/research-records.mjs';
import { createMcpHandler } from '../mcp/server.mjs';
import { runCli } from '../scripts/classroom-cli.mjs';

const root = resolve(import.meta.dirname, '..');
const digest = text => createHash('sha256').update(text).digest('hex');

async function scratch(t) {
  const rootDir = await mkdtemp(join(tmpdir(), 'classroom-records-'));
  t.after(() => rm(rootDir, { recursive: true, force: true }));
  return rootDir;
}

// Minimal verifier fixtures. These are not results of a Python run.
async function sample(rootDir, svg, png = 'test', expected = digest(png)) {
  const runId = 'run-' + randomUUID();
  const dir = join(rootDir, '.local', 'experiments', runId);
  await mkdir(join(dir, 'results'), { recursive: true });
  const record = { runId, script: 'explore_prime_waves', parameters: { maxX: 10 }, files: {} };
  for (const [name, contents] of Object.entries({
    'stdout.txt': '', 'stderr.txt': '', 'results/report.md': 'test',
    'results/summary.json': JSON.stringify({ metrics: [{ rmse: 1 }], outputs: { png: { sha256: expected } } }),
    'results/prime-waves-comparison.png': png,
    'results/prime-waves-comparison.svg': svg
  })) {
    await writeFile(join(dir, name), contents);
    record.files[name] = digest(contents);
  }
  const json = JSON.stringify(record);
  await writeFile(join(dir, 'record.json'), json);
  await writeFile(join(dir, 'record.sha256'), digest(json));
  return { runId, dir };
}

test('the lab receives only checked numeric results and never a path or a raw log', async t => {
  const rootDir = await scratch(t);
  const { runId, dir } = await sample(rootDir, 'fixture');
  const manifest = JSON.parse(await readFile(join(dir, 'record.json'), 'utf8'));
  const secret = '/private/fixture';
  manifest.versions = { node: 'v24.0.0', path: secret, python: secret };
  manifest.parameters = { maxX: 10, ks: [1], inputFile: secret };
  const file = 'results/summary.json';
  const data = JSON.stringify({ metrics: [{ kZeros: 1, rmse: 1, maxAbsError: 2, path: secret }] });
  manifest.files[file] = digest(data);
  const record = JSON.stringify(manifest);
  await writeFile(join(dir, file), data);
  await writeFile(join(dir, 'record.json'), record);
  await writeFile(join(dir, 'record.sha256'), digest(record));
  const result = await inspectLinkedRuns({ rootDir, runId });
  assert.equal(result.ok, true);
  assert.deepEqual(result.versions, { node: 'v24.0.0' });
  assert.deepEqual(result.measurements.waves, [{ k: 1, rmse: 1, maxAbsError: 2 }]);
  assert(!JSON.stringify(result).includes(secret));
  await writeFile(join(dir, file), 'not checked, not JSON');
  const changed = await inspectLinkedRuns({ rootDir, runId });
  assert.equal(changed.ok, false);
  assert.deepEqual(changed.files.filter(f => !f.match), [{ path: file, match: false }]);
  assert.equal(changed.measurements, undefined);
});

test('a light-table receipt can only recover the checked PNG for the same run', async t => {
  const rootDir = await scratch(t);
  const mcp = await createMcpHandler({ rootDir, autoServe: false });
  t.after(() => mcp.close());
  // One-pixel PNG fixture. No Python or network is involved in this test.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  const { runId, dir } = await sample(rootDir, '<svg>not for transmission</svg>', png);
  const { recordSha256, plot, base64 } = await inspectLinkedRuns({ rootDir, runId });
  assert.deepEqual(plot, { width: 1, height: 1, language: null, sha256: digest(png) });
  assert.equal(base64, undefined);
  const args = { runId, recordSha256, sha256: plot.sha256 };
  const { result } = await mcp.handleMessage({ jsonrpc: '2.0', id: 6, method: 'tools/call',
    params: { name: 'research_figure', arguments: args } });
  assert.deepEqual(result.content[1], { type: 'image', mimeType: 'image/png', data: png.toString('base64') });
  const { data } = await runCli(['figure',runId,'--record',recordSha256,'--png',plot.sha256], { rootDir });
  assert.deepEqual(data, JSON.parse(result.content[0].text));
  assert.equal(data.base64, undefined);
  assert.deepEqual(await readFile(join(rootDir, data.relativePath)), png);
  assert(!JSON.stringify(data).includes(rootDir));
  for (const diff of [{ recordSha256: 'a'.repeat(64) }, { sha256: 'b'.repeat(64) }, { path: 'other.svg' }]) {
    await assert.rejects(mcp.callTool('research_figure', { ...args, ...diff }));
  }
  for (const invalid of [await sample(rootDir, '', png, '0'.repeat(64)), await sample(rootDir, '')]) {
    const snapshot = await inspectLinkedRuns({ rootDir, runId: invalid.runId });
    assert.equal(snapshot.ok, true);
    assert.equal(snapshot.plot, undefined);
  }
  await writeFile(join(dir,'results/report.md'), 'changed');
  await assert.rejects(mcp.callTool('research_figure', args), /Cannot verify/);
});

test('verification keeps cross-run byte equality separate from numerical equality', async t => {
  const rootDir = await scratch(t);
  const a = await sample(rootDir, 'svg-a');
  const b = await sample(rootDir, 'svg-b');
  const { data } = await runCli(['verify', a.runId, '--compare', b.runId], { rootDir });
  assert.equal(data.ok, true);
  assert.equal(data.comparison.metricsMatch, true);
  assert.equal(data.comparison.parametersMatch, true);
  assert.equal(data.comparison.files.find(f => f.path.endsWith('.png')).match, true);
  assert.equal(data.comparison.files.find(f => f.path.endsWith('.svg')).match, false);
  await writeFile(join(a.dir, 'stdout.txt'), 'changed');
  await rm(join(a.dir, 'results/report.md'));
  const bad = await runCli(['verify', a.runId, '--compare', b.runId], { rootDir });
  assert.equal(bad.exitCode, 1);
  assert.equal(bad.data.ok, false);
  assert.deepEqual(bad.data.files.filter(f => !f.match).map(f => f.path), ['stdout.txt', 'results/report.md']);
  assert.equal(bad.data.comparison, undefined);
  await writeFile(join(b.dir, 'record.json'), '{}');
  assert.equal((await runCli(['verify', b.runId], { rootDir })).data.ok, false);
});

test('invalid input cannot start installation or read files outside a run', async t => {
  const rootDir = await scratch(t);
  const mcp = await createMcpHandler({ rootDir, autoServe: false });
  t.after(() => mcp.close());
  await assert.rejects(mcp.callTool('research_prepare', { profile: '/tmp/bad' }), /numeric/);
  await assert.rejects(mcp.callTool('research_run_script', { script: 'zero_calculator', first: 0 }), /first/);
  const calculator = params => mcp.callTool('research_run_script', { script: 'zero_calculator', ...params });
  await assert.rejects(calculator({ first: 1, last: 2001 }), /last/);
  await assert.rejects(calculator({ tMin: 100, tMax: 100 }), /tMax/);
  await assert.rejects(calculator({ tMax: 5001 }), /tMax/);
  const spacing = params => mcp.callTool('research_run_script', { script: 'zero_spacing', ...params });
  await assert.rejects(spacing({ first: 1, last: 5 }), /last/);
  await assert.rejects(spacing({ first: 7, last: 2007 }), /last/);
  await assert.rejects(spacing({ first: 4996 }), /first/);
  await assert.rejects(spacing({ bins: 4 }), /bins/);
  await assert.rejects(runCli(['run', 'zero_spacing', '--bins', '60'], { rootDir }), /bins/);
  await assert.rejects(mcp.callTool('research_verify', { runId: '../file' }), /Invalid run ID/);
  await assert.rejects(runCli(['verify', '--lang', 'zh'], { rootDir }), /无效/);
  if (process.platform === 'win32') return; // Symlinks may need elevated privileges.
  const run = await sample(rootDir, 'svg');
  const file = join(run.dir, 'stderr.txt');
  await rm(file);
  await symlink(join(root, 'package.json'), file);
  await assert.rejects(mcp.callTool('research_verify', { runId: run.runId }), /Invalid experiment file/);
  await rm(join(run.dir, 'results'), { recursive: true });
  await symlink(root, join(run.dir, 'results'));
  await rm(file);
  await writeFile(file, '');
  await assert.rejects(mcp.callTool('research_verify', { runId: run.runId }), /Expected local directory/);
});

test('CLI runs persist original output, source digests and method-specific evidence for MCP verification', async t => {
  // Never install packages or access the network from this test.
  const candidates = [process.env.RIEMANN_PYTHON, join(root, '.local/research-venv/bin/python3'), 'python3'];
  const python = candidates.find(bin => bin && spawnSync(bin, ['-I', '-B', '-c',
    'import mpmath,sys; assert sys.version_info >= (3,10)'], { timeout: 5000 }).status === 0);
  if (!python) return t.skip('No local mpmath');
  const rootDir = await scratch(t);
  const prev = process.env.RIEMANN_PYTHON;
  const oldPath = process.env.PYTHONPATH;
  await writeFile(join(rootDir, 'mpmath.py'), 'raise RuntimeError("unexpected PYTHONPATH import")\n');
  process.env.PYTHONPATH = rootDir;
  process.env.RIEMANN_PYTHON = python;
  t.after(() => {
    if (oldPath === undefined) delete process.env.PYTHONPATH;
    else process.env.PYTHONPATH = oldPath;
    if (prev === undefined) delete process.env.RIEMANN_PYTHON;
    else process.env.RIEMANN_PYTHON = prev;
  });
  for (const base of ['zero_calculator.py', 'zero_spacing.py', 'classroom_locale.py']) {
    await cp(join(root, 'research/starters', base), join(rootDir, 'research/starters', base));
  }
  const command = ['run', 'zero_calculator', '--last', '2'];
  const { data: a } = await runCli(command, { rootDir });
  const { data: b } = await runCli([...command, '--lang', 'zh'], { rootDir });
  assert.notEqual(a.runId, b.runId);
  assert.match(a.stdout, /14\.134725/);
  assert.equal((await readFile(join(a.runDir, 'stdout.txt'), 'utf8')).trim(), a.stdout);
  assert.equal(a.sources[0].sha256, digest(await readFile(join(rootDir, a.sources[0].path))));
  assert.equal(a.versions.mpmath.length > 0, true);
  assert.deepEqual(a.parameters, { first: 1, last: 2, dps: 15 });
  assert.match(b.limits, /mpmath\.zetazero.*线外零点/);
  const mcp = await createMcpHandler({ rootDir, autoServe: false });
  t.after(() => mcp.close());
  const checked = await mcp.callTool('research_verify', { runId: a.runId, compare: b.runId });
  assert.equal(checked.ok, true);
  assert.equal(checked.comparison.metricsMatch, true);
  assert.equal(checked.other.limitsLanguage, 'zh-CN');
  assert.equal(checked.other.limits, b.limits);
  assert.equal(checked.other.localizedLimits, a.limits);
  const { data: localized } = await runCli(['verify', a.runId, '--lang', 'zh-CN'], { rootDir });
  assert.equal(localized.limitsLanguage, 'en');
  assert.equal(localized.limits, a.limits);
  assert.equal(localized.localizedLimits, b.limits);
  assert.equal(digest(await readFile(join(a.runDir, 'record.json'))), a.recordSha256);
  const { data: spacing } = await runCli(['run', 'zero_spacing', '--first', '96', '--bins', '30'], { rootDir });
  const result = JSON.parse(await readFile(join(spacing.runDir, 'spacing.json'), 'utf8'));
  const record = JSON.parse(await readFile(join(spacing.runDir, 'record.json'), 'utf8'));
  assert.deepEqual(record.parameters, { first: 96, last: 101, bins: 30, dps: 15 });
  assert.equal(result.first, record.parameters.first);
  assert.equal(result.last, record.parameters.last);
  assert.equal(result.bins, record.parameters.bins);
  assert.equal(result.histogram.length, record.parameters.bins);
  assert.equal(result.spacingCount, 5);
});

test('verification identifies the original language but never replaces historical or custom limits', async t => {
  const rootDir = await scratch(t);
  const { runId, dir } = await sample(rootDir, 'svg');
  const file = join(dir, 'record.json');
  const original = JSON.parse(await readFile(file, 'utf8'));
  for (const language of [undefined, 'en', 'zh-CN', 'unknown']) {
    const json = JSON.stringify({ ...original, language, limits: 'Original note. 读者补充。' });
    await writeFile(file, json);
    await writeFile(join(dir, 'record.sha256'), digest(json));
    const { data } = await runCli(['verify', runId, '--lang', 'zh-CN'], { rootDir });
    assert.equal(data.ok, true);
    assert.equal(data.limits, 'Original note. 读者补充。');
    assert.equal(data.limitsLanguage, ['en', 'zh-CN'].includes(language) ? language : null);
    assert.equal(data.localizedLimits, null);
    assert.equal(await readFile(file, 'utf8'), json);
  }
});
