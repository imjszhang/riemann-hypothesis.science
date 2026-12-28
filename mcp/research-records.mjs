/* One directory per local computation. Only the allowlisted starter scripts write
 * results. Verification reads a fixed set of files and never executes Python. */
import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual, promisify } from 'node:util';
import pkg from '../package.json' with { type: 'json' };
import locale from '../presentation/i18n/locale.cjs';

const exec = promisify(execFile);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const runPattern = /^run-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const plots = {
  explore_prime_waves: 'prime-waves-comparison',
  explore_critical_strip_map: 'critical-strip-map'
};

function outputPaths(script) {
  const paths = ['stdout.txt', 'stderr.txt'];
  if (script === 'zero_spacing') paths.push('spacing.json');
  if (Object.hasOwn(plots, script)) {
    const base = 'results/' + plots[script];
    paths.push('results/report.md', 'results/summary.json', base + '.png', base + '.svg');
  }
  return paths;
}

// Refuse symlinked directories, including ancestors inside this installation.
// A record can name neither an arbitrary output path nor another run's files.
async function directory(parent, name, create = false) {
  const path = join(parent, name);
  if (create) {
    try { await mkdir(path, { mode: 0o700 }); }
    catch (err) { if (err.code !== 'EEXIST') throw err; }
  }
  if (!(await lstat(path)).isDirectory()) throw new Error('Expected local directory: ' + name);
  return path;
}

async function experimentRoot(rootDir, create) {
  return directory(await directory(rootDir, '.local', create), 'experiments', create);
}

async function readOutput(dir, name) {
  if (name.startsWith('results/')) await directory(dir, 'results');
  const path = join(dir, name);
  const info = await lstat(path);
  if (!info.isFile() || info.nlink !== 1 || info.size > 32 * 1024 * 1024) {
    throw new Error('Invalid experiment file: ' + name);
  }
  return readFile(path);
}

function limits(script, tr) {
  const detail = {
    zero_calculator: tr('mpmath.zetazero constructs these approximations on Re(s)=1/2. This does not exclude zeros off the line.',
      '本次 mpmath.zetazero 沿 Re(s)=1/2 构造近似值，无法排除线外零点。'),
    zero_spacing: tr('These gaps describe a finite sample constructed by mpmath.zetazero on Re(s)=1/2. The histogram cannot establish a limiting distribution.',
      '本次间距来自 mpmath.zetazero 沿 Re(s)=1/2 构造的有限样本。直方图无法确定极限分布。'),
    zeta_value: tr('The value is approximate at one input. A small residual does not establish an exact zero.',
      '本次只近似计算一个输入点，残差很小不能判定它是精确零点。'),
    explore_prime_waves: tr('This finite truncation uses the bundled table of zeros. It cannot establish completeness of that table.',
      '本次用随包零点表作有限截断演示，无法证明该表包含全部零点。'),
    explore_critical_strip_map: tr('The map samples a discrete grid. Marked zeros come from the bundled table. Values between grid points were not searched.',
      '本次只在离散网格上采样，标注的零点来自随包数据表，未检索网格点之间的位置。')
  };
  return detail[script] + tr(' This finite calculation proves neither the Riemann Hypothesis nor a zero-free region.',
    '本机有限计算不构成黎曼猜想或无零区域定理的证明。');
}

// Compare printed precision for values, using the structured output when available.
// Keep high-precision values as strings instead of rounding them to JS doubles.
async function numericalResult(script, dir, stdout) {
  if (script === 'zero_calculator') {
    const rows = stdout.split(/\r?\n/).filter(line => /^\s*\d+\s+\d+\.\d+/.test(line));
    return rows.map(line => line.trim().split(/\s+/));
  }
  if (script === 'zeta_value') {
    const values = stdout.split(/\r?\n/).filter(line => /^(Re|Im|\|ζ\||arg) = /.test(line));
    if (values.length !== 4) throw new Error('Incomplete zeta output');
    return values;
  }
  if (script === 'zero_spacing') {
    const { language, limitations, ...values } = JSON.parse(await readOutput(dir, 'spacing.json'));
    return values;
  }
  const summary = JSON.parse(await readOutput(dir, 'results/summary.json'));
  return summary.metrics ?? { gridMinimum: summary.gridMinimum, storedZerosInWindow: summary.storedZerosInWindow };
}

export async function runExperiment({ rootDir, script, relPath, args, lang, environment }) {
  const tr = locale.wording(lang);
  const runId = 'run-' + randomUUID();
  const runDir = join(await experimentRoot(rootDir, true), runId);
  await mkdir(runDir, { mode: 0o700 });
  const plotting = Object.hasOwn(plots, script);
  const parameters = {};
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i].slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    parameters[key] = key === 'ks' ? args[i + 1].split(',').map(Number) : Number(args[i + 1]);
  }
  // Match the environment probe's isolation while allowing the starter to
  // import its sibling classroom_locale.py. Do not inherit a different
  // mpmath or NumPy from the caller's PYTHONPATH or user site.
  const argv = ['-E', '-s', '-B', '-X', 'utf8', relPath, '--lang', lang, ...args];
  if (plotting) argv.push('--out-dir', join(runDir, 'results'));
  if (script === 'zero_spacing') argv.push('--out', join(runDir, 'spacing.json'));
  const inputs = [relPath, 'research/starters/classroom_locale.py'];
  if (plotting) inputs.push('presentation/assets/zeros-100.csv');
  const sources = await Promise.all(inputs.map(async path => ({ path, sha256: sha256(await readFile(join(rootDir, path))) })));
  const record = {
    runId, script, language: lang, parameters, argv, sources,
    startedAt: new Date().toISOString(), python: environment.python,
    versions: { classroom: pkg.version, node: process.version, ...environment.versions },
    limits: limits(script, tr)
  };
  const save = (path, data) => writeFile(join(runDir, path), data, { flag: 'wx', mode: 0o600 });
  try {
    const { stdout, stderr } = await exec(environment.python, argv, {
      cwd: rootDir, timeout: 20_000, maxBuffer: 512 * 1024
    });
    await save('stdout.txt', stdout);
    await save('stderr.txt', stderr);
    record.completedAt = new Date().toISOString();
    record.files = {};
    for (const name of outputPaths(script)) record.files[name] = sha256(await readOutput(runDir, name));
    if (plotting) {
      const summary = JSON.parse(await readOutput(runDir, 'results/summary.json'));
      record.parameters = summary.parameters;
      for (const type of ['png', 'svg']) {
        if (summary.outputs[type].sha256 !== record.files['results/' + plots[script] + '.' + type]) {
          throw new Error('Plot checksum mismatch: ' + type);
        }
      }
    }
    const json = JSON.stringify(record, null, 2) + '\n';
    await save('record.json', json);
    await save('record.sha256', sha256(json) + '\n');
    return {
      ...record, runDir, recordSha256: sha256(json),
      command: [environment.python, ...argv].join(' '),
      stdout: stdout.trim().slice(0, 12000), stderr: stderr.trim().slice(0, 2000),
      truncated: stdout.trim().length > 12000 || stderr.trim().length > 2000
    };
  } catch (err) {
    await save('failure.json', JSON.stringify({
      ...record, failedAt: new Date().toISOString(), error: err.message,
      stdout: err.stdout, stderr: err.stderr
    }, null, 2) + '\n');
    throw new Error(tr('Experiment failed', '实验失败') + ' (' + runId + ') ' + err.message);
  }
}

async function checkRun(rootDir, runId, tr) {
  if (typeof runId !== 'string' || !runPattern.test(runId)) throw new Error(tr('Invalid run ID', '无效的实验运行编号'));
  const dir = await directory(await experimentRoot(rootDir, false), runId);
  const raw = await readOutput(dir, 'record.json');
  const expected = String(await readOutput(dir, 'record.sha256')).trim();
  const actual = sha256(raw);
  const files = [{ path: 'record.json', expected, actual, match: actual === expected }];
  if (actual !== expected) return { ok: false, runId, files };
  const record = JSON.parse(raw);
  if (record.runId !== runId || !['zero_calculator', 'zero_spacing', 'zeta_value', ...Object.keys(plots)].includes(record.script)) {
    throw new Error(tr('Invalid experiment record', '实验记录无效'));
  }
  for (const path of outputPaths(record.script)) {
    let digest = null;
    try { digest = sha256(await readOutput(dir, path)); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    const expected = record.files[path];
    files.push({ path, expected, actual: digest, match: digest !== null && digest === expected });
  }
  const ok = files.every(file => file.match);
  return { ok, runId, script: record.script, files, parameters: record.parameters, limits: record.limits };
}

export async function verifyExperiment({ rootDir, runId, compare, lang }) {
  const tr = locale.wording(lang);
  const result = await checkRun(rootDir, runId, tr);
  const scope = tr('Checks local file integrity. Neither provenance nor mathematical truth is certified.',
    '仅核对本机留存文件的完整性，不认证来源真伪或数学正确性。');
  if (compare === undefined) return { ...result, scope };
  const other = await checkRun(rootDir, compare, tr);
  if (!result.ok || !other.ok) return { ...result, ok: false, other, scope };
  const sameScript = result.script === other.script;
  const metrics = async id => {
    const dir = await directory(await experimentRoot(rootDir, false), id);
    return numericalResult(result.script, dir, String(await readOutput(dir, 'stdout.txt')));
  };
  return {
    ...result, other, scope,
    comparison: {
      sameScript,
      parametersMatch: sameScript && isDeepStrictEqual(result.parameters, other.parameters),
      metricsMatch: sameScript ? isDeepStrictEqual(await metrics(runId), await metrics(compare)) : null,
      files: result.files.filter(f => other.files.some(o => f.path === o.path))
        .map(f => ({ path: f.path, match: f.actual === other.files.find(o => f.path === o.path).actual }))
    }
  };
}
