import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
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
async function sample(rootDir, svg) {
  const runId = 'run-' + randomUUID();
  const dir = join(rootDir, '.local', 'experiments', runId);
  await mkdir(join(dir, 'results'), { recursive: true });
  const record = { runId, script: 'explore_prime_waves', parameters: { maxX: 10 }, files: {} };
  for (const [name, contents] of Object.entries({
    'stdout.txt': '', 'stderr.txt': '', 'results/report.md': 'test',
    'results/summary.json': JSON.stringify({ metrics: [{ rmse: 1 }] }),
    'results/prime-waves-comparison.png': 'test',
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
