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
export const runPattern = /^run-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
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
async function directory(parent, name, tr, create = false) {
  const path = join(parent, name);
  if (create) {
    try { await mkdir(path, { mode: 0o700 }); }
    catch (err) { if (err.code !== 'EEXIST') throw err; }
  }
  if (!(await lstat(path)).isDirectory()) throw new Error(tr('Expected local directory: ', '需要本机实验目录，名称为 ') + name);
  return path;
}

async function experimentRoot(rootDir, tr, create = false) {
  return directory(await directory(rootDir, '.local', tr, create), 'experiments', tr, create);
}

async function readOutput(dir, name, tr) {
  if (name.startsWith('results/')) await directory(dir, 'results', tr);
  const path = join(dir, name);
  const info = await lstat(path);
  if (!info.isFile() || info.nlink !== 1 || info.size > 32 * 1024 * 1024) {
    throw new Error(tr('Invalid experiment file: ', '实验文件无效，文件为 ') + name);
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
function numericalResult(script, outputs, tr) {
  const stdout = String(outputs.get('stdout.txt'));
  if (script === 'zero_calculator') {
    const rows = stdout.split(/\r?\n/).filter(line => /^\s*\d+\s+\d+\.\d+/.test(line));
    return rows.map(line => line.trim().split(/\s+/));
  }
  if (script === 'zeta_value') {
    const values = stdout.split(/\r?\n/).filter(line => /^(Re|Im|\|ζ\||arg) = /.test(line));
    if (values.length !== 4) throw new Error(tr('Incomplete zeta output', 'ζ 函数的实验输出不完整'));
    return values;
  }
  if (script === 'zero_spacing') {
    const { language, limitations, ...values } = JSON.parse(outputs.get('spacing.json'));
    return values;
  }
  const summary = JSON.parse(outputs.get('results/summary.json'));
  return summary.metrics ?? { gridMinimum: summary.gridMinimum, storedZerosInWindow: summary.storedZerosInWindow };
}

export async function runExperiment({ rootDir, script, relPath, args, lang, environment }) {
  const tr = locale.wording(lang);
  const runId = 'run-' + randomUUID();
  const runDir = join(await experimentRoot(rootDir, tr, true), runId);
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
    for (const name of outputPaths(script)) record.files[name] = sha256(await readOutput(runDir, name, tr));
    if (plotting) {
      const summary = JSON.parse(await readOutput(runDir, 'results/summary.json', tr));
      record.parameters = summary.parameters;
      for (const type of ['png', 'svg']) {
        if (summary.outputs[type].sha256 !== record.files['results/' + plots[script] + '.' + type]) {
          throw new Error(tr('Plot checksum mismatch: ', '图像摘要不符，格式为 ') + type);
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

// Matplotlib plots can be shown on the light table. Only the PNG of a
// known starter, named by this module and matching both checksums, qualifies.
// The SVG, which can contain active content, is never transmitted.
function plotMetadata(bytes, sha, summary) {
  if (!bytes || bytes.length < 57 || bytes.length > 4 * 1024 * 1024 ||
      bytes.subarray(0,16).toString('hex') !== '89504e470d0a1a0a0000000d49484452' ||
      bytes.subarray(-12).toString('hex') !== '0000000049454e44ae426082' ||
      summary.outputs?.png?.sha256 !== sha) return null;
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  if (!width || !height || width > 4096 || height > 4096 || width * height > 12000000) return null;
  const language = ['en','zh-CN'].includes(summary.plotLanguage) ? summary.plotLanguage : null;
  return { sha256: sha, width, height, language };
}

async function checkRun(rootDir, runId, tr, details, includeImage = false) {
  if (typeof runId !== 'string' || !runPattern.test(runId)) throw new Error(tr('Invalid run ID', '无效的实验运行编号'));
  let dir, raw, expected;
  try {
    dir = await directory(await experimentRoot(rootDir, tr), runId, tr);
    raw = await readOutput(dir, 'record.json', tr);
    expected = String(await readOutput(dir, 'record.sha256', tr)).trim();
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    throw new Error(tr('Missing experiment record or receipt for ', '找不到实验记录或校验文件，运行编号为 ') + runId);
  }
  const actual = sha256(raw);
  const files = [{ path: 'record.json', expected, actual, match: actual === expected }];
  if (actual !== expected) return { ok: false, runId, files };
  const record = JSON.parse(raw);
  if (record.runId !== runId || !['zero_calculator', 'zero_spacing', 'zeta_value', ...Object.keys(plots)].includes(record.script)) {
    throw new Error(tr('Invalid experiment record', '实验记录无效'));
  }
  const results = new Map();
  let image, imageSha;
  for (const path of outputPaths(record.script)) {
    let digest = null;
    try {
      const content = await readOutput(dir, path, tr);
      digest = sha256(content);
      // Use the same bytes for parsing and hashing, even if another process
      // subsequently changes a file. Do not parse an unchecked result.
      if (details && ['stdout.txt', 'spacing.json', 'results/summary.json'].includes(path)) results.set(path, content);
      if (details && path.endsWith('.png')) { image = content; imageSha = digest; }
    }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    const expected = record.files[path];
    files.push({ path, expected, actual: digest, match: digest !== null && digest === expected });
  }
  const ok = files.every(file => file.match);
  if (ok && details) {
    const plot = image && plotMetadata(image, imageSha, JSON.parse(results.get('results/summary.json')));
    details.set(runId, {
      values: numericalResult(record.script, results, tr), sources: record.sources,
      completedAt: record.completedAt, versions: record.versions, plot,
      image: plot && includeImage ? image : null
    });
  }
  // Preserve the original wording. Translate only a known built-in statement,
  // never a custom limitation or text from an unrecognised historical edition.
  const limitsLanguage = locale.normalizeLocale(record.language);
  const known = limitsLanguage && record.limits === limits(record.script, locale.wording(limitsLanguage));
  return {
    ok, runId, script: record.script, files, parameters: record.parameters,
    limits: record.limits, limitsLanguage, localizedLimits: known ? limits(record.script, tr) : null
  };
}

async function inspect({ rootDir, runId, compare, lang }, details) {
  const tr = locale.wording(lang);
  const result = await checkRun(rootDir, runId, tr, details);
  const scope = tr('Checks local file integrity. Neither provenance nor mathematical truth is certified.',
    '仅核对本机留存文件的完整性，不认证来源真伪或数学正确性。');
  if (compare === undefined) return { ...result, scope };
  const other = await checkRun(rootDir, compare, tr, details);
  if (!result.ok || !other.ok) return { ...result, ok: false, other, scope };
  const sameScript = result.script === other.script;
  const a = details.get(runId), b = details.get(compare);
  return {
    ...result, other, scope,
    comparison: {
      sameScript,
      parametersMatch: sameScript && isDeepStrictEqual(result.parameters, other.parameters),
      metricsMatch: sameScript ? isDeepStrictEqual(a.values, b.values) : null,
      inputsMatch: sameScript && Array.isArray(a.sources) && Array.isArray(b.sources) ? isDeepStrictEqual(a.sources, b.sources) : null,
      files: result.files.filter(f => other.files.some(o => f.path === o.path))
        .map(f => ({ path: f.path, match: f.actual === other.files.find(o => f.path === o.path).actual }))
    }
  };
}

export async function verifyExperiment(options) {
  return inspect(options, options.compare === undefined ? null : new Map());
}

function publicParameters(parameters) {
  const args = {};
  for (const key of ['first', 'last', 'bins', 'dps', 'maxX', 'points', 'sigma', 't', 'tMin', 'tMax', 'gridSigma', 'gridT', 'mpmathDps']) {
    if (Number.isFinite(parameters?.[key])) args[key] = parameters[key];
  }
  if (Array.isArray(parameters?.ks) && parameters.ks.every(Number.isInteger)) args.ks = parameters.ks.slice(0, 101);
  return args;
}

// A separate request binds a light-table view to an existing receipt.
// Hash and return the same buffer. There is no user-supplied file path.
export async function readLinkedPlot({ rootDir, runId, lang, recordSha256 }) {
  if (typeof recordSha256 !== 'string' || !/^[0-9a-f]{64}$/.test(recordSha256)) throw new Error('invalid-receipt');
  const details = new Map();
  const result = await checkRun(rootDir, runId, locale.wording(lang), details, true);
  const data = details.get(runId);
  if (!result.ok || result.files[0].actual !== recordSha256 || !data?.image) throw new Error('plot-unavailable');
  return { ok: true, runId, recordSha256, script: result.script, parameters: publicParameters(result.parameters),
    ...data.plot, base64: data.image.toString('base64') };
}

// The MCP client can request one original figure with the two hashes
// recorded in a figure note. The CLI uses the same check to locate the file.
export async function inspectFigure({ rootDir, runId, recordSha256, sha256: expected, lang }) {
  if (typeof expected !== 'string' || !/^[0-9a-f]{64}$/.test(expected)) throw new Error('invalid-image-digest');
  const data = await readLinkedPlot({ rootDir, runId, recordSha256, lang });
  if (data.sha256 !== expected) throw new Error('plot-mismatch');
  const relativePath = join('.local', 'experiments', runId, 'results', plots[data.script] + '.png');
  return { ...data, relativePath };
}

// The browser sees a bounded, numeric projection of already-checked outputs.
// No process paths, raw logs, arbitrary record keys or unverified measurements
// are returned. Full-precision textual zeta values are never cast to Number.
function measurements(script, values) {
  if (script === 'explore_prime_waves') {
    const rows = values.filter(({ kZeros, rmse, maxAbsError }) =>
      Number.isInteger(kZeros) && kZeros >= 0 && kZeros <= 100 && [rmse, maxAbsError].every(Number.isFinite));
    return { waves: rows.slice(0, 101).map(({ kZeros, rmse, maxAbsError }) => ({ k: kZeros, rmse, maxAbsError })) };
  }
  if (script === 'zero_spacing') {
    const { mean, min, max, spacingCount, spacings } = values;
    if (![mean, min, max, spacingCount].every(Number.isFinite) || !Array.isArray(spacings) ||
        spacingCount !== spacings.length || !spacings.every(Number.isFinite)) return null;
    return { mean, min, max, spacingCount, spacings: spacings.slice(0, 99) };
  }
  if (script === 'explore_critical_strip_map') {
    const { sigma, t, absZeta } = values.gridMinimum;
    return [sigma, t, absZeta].every(Number.isFinite) ? { sigma, t, absZeta } : null;
  }
  if (script === 'zero_calculator') {
    const heights = values.slice(0, 100).map(([index, height]) => ({ index: Number(index), height }));
    if (!heights.every(row => Number.isInteger(row.index) && /^\d{1,6}\.\d{1,120}$/.test(row.height))) return null;
    return { count: values.length, heights };
  }
  if (script === 'zeta_value') {
    const pairs = values.map(line => /^(Re|Im|\|ζ\||arg) = ([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?)(?: rad)?$/i.exec(line));
    if (!pairs.every(match => match && match[2].length < 180)) return null;
    return Object.fromEntries(pairs.map(([, label, number]) => [label, number]));
  }
  return null;
}

export async function inspectLinkedRuns(options) {
  const details = new Map();
  const record = await inspect(options, details);
  const snapshot = ({ runId, script, files, parameters }) => {
    const ok = files.every(file => file.match);
    const view = { ok, runId, script, files: files.map(({ path, match }) => ({ path, match })) };
    if (!ok) return view;
    const data = details.get(runId);
    const versions = {};
    for (const name of ['classroom', 'node', 'python', 'mpmath', 'numpy', 'matplotlib']) {
      const value = data.versions?.[name];
      if (typeof value === 'string' && /^v?\d[\w.+-]{0,48}$/.test(value)) versions[name] = value;
    }
    return { ...view, versions, parameters: publicParameters(parameters), recordSha256: files[0].actual,
      ...(data.plot ? { plot: data.plot } : {}),
      completedAt: Number.isFinite(Date.parse(data.completedAt)) ? new Date(data.completedAt).toISOString() : null,
      measurements: measurements(script, data.values) };
  };
  const primary = snapshot(record);
  return { ...primary, checkedAt: new Date().toISOString(), other: record.other && snapshot(record.other),
    comparison: record.comparison };
}
