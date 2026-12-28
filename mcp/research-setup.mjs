// Python and plot assets are optional. The first tour never imports Python or fetches wheels.
import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, rename, rm, rmdir, stat, writeFile } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import assets from './research-assets.json' with { type: 'json' };

const run = promisify(execFile);
const site = 'https://riemann-hypothesis.science/research-deps/';
const pipPackages = 'https://files.pythonhosted.org/packages/';
const mirror = 'https://mirrors.aliyun.com/pypi/packages/';
const venvBin = process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python3';
const numeric = assets.common.filter(w => w.file.startsWith('mpmath-'));
export const plotTargets = Object.keys(assets.targets);

export function researchWheels(profile, target) {
  if (profile === 'numeric') return numeric;
  if (profile !== 'plots') throw new Error('Expected profile numeric or plots.');
  if (!plotTargets.includes(target)) throw new Error('No pinned plot wheels for ' + target + '. Use a compatible RIEMANN_PYTHON.');
  return [...assets.common, ...assets.targets[target]];
}

function origins(wheel, override) {
  if (override) {
    if (!/^https?:/i.test(override)) return [resolve(override, wheel.file)];
    const url = new URL(override.endsWith('/') ? override : override + '/');
    if (url.protocol !== 'https:' && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
      throw new Error('RIEMANN_RESEARCH_ASSETS needs a directory, HTTPS or loopback HTTP.');
    }
    return [new URL(wheel.file, url)];
  }
  const path = wheel.path + '/' + wheel.file;
  return [new URL(wheel.file, site), new URL(path, mirror), new URL(path, pipPackages)];
}

function check(bytes, wheel) {
  if (bytes.length !== wheel.bytes || createHash('sha256').update(bytes).digest('hex') !== wheel.sha256) {
    throw new Error('SHA-256 mismatch: ' + wheel.file);
  }
  return bytes;
}

// A slow single stream can time out even when the mirror is reachable.
// Probe range support on the first chunk. A normal HTTP 200 is the full wheel.
async function readRemoteWheel(location, wheel, signal) {
  const chunkSize = 1024 ** 2;
  const bytes = Buffer.alloc(wheel.bytes);
  const group = new AbortController();
  const stop = AbortSignal.any([signal, group.signal]);
  async function part(start) {
    const end = Math.min(start + chunkSize, wheel.bytes);
    const range = wheel.bytes > chunkSize;
    const res = await fetch(location, { signal: stop, redirect: 'error',
      headers: range ? { Range: 'bytes=' + start + '-' + (end - 1) } : {} });
    const whole = res.status === 200 && start === 0;
    if (!whole && !(range && res.status === 206 &&
        res.headers.get('content-range') === 'bytes ' + start + '-' + (end - 1) + '/' + wheel.bytes)) {
      await res.body?.cancel();
      throw new Error('Invalid wheel response (HTTP ' + res.status + ')');
    }
    const limit = whole ? wheel.bytes : end;
    let offset = start;
    for await (const chunk of res.body) {
      if (offset + chunk.length > limit) throw new Error('Wheel exceeds expected size');
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    if (offset !== limit) throw new Error('Incomplete wheel');
    return whole;
  }
  try {
    if (!(await part(0))) {
      let next = chunkSize;
      async function download() {
        while (next < wheel.bytes) {
          const start = next;
          next += chunkSize;
          await part(start);
        }
      }
      await Promise.all([download(), download(), download(), download()]);
    }
    return check(bytes, wheel);
  } finally { group.abort(); }
}

async function readWheel(location, wheel, signal) {
  if (typeof location === 'string') {
    if ((await stat(location)).size !== wheel.bytes) throw new Error('Wheel size mismatch');
    return check(await readFile(location), wheel);
  }
  return readRemoteWheel(location, wheel, signal);
}

// Shared by the release-side cache builder and local setup. Only files pinned in
// the classroom archive are eligible. Never execute packages from an index page.
export async function cacheResearchWheels({ dir, profile, target, source = process.env.RIEMANN_RESEARCH_ASSETS }) {
  const wheels = researchWheels(profile, target);
  await mkdir(dir, { recursive: true });
  const group = new AbortController();
  const signal = AbortSignal.any([group.signal, AbortSignal.timeout(210_000)]);
  const queue = [...wheels].sort((a, b) => b.bytes - a.bytes);
  const sources = new Set();
  async function worker() {
    while (queue.length) {
      const wheel = queue.shift();
      const dest = join(dir, wheel.file);
      try {
        await readWheel(dest, wheel);
        sources.add('cache');
        continue;
      } catch { /* absent or corrupt cache entry */ }
      const errors = [];
      const locations = origins(wheel, source);
      for (const origin of locations) {
        signal.throwIfAborted();
        const kind = typeof origin === 'string' ? 'directory' : origin.hostname;
        let bytes;
        try {
          const timeout = kind === 'riemann-hypothesis.science' ? 25_000 : 100_000;
          bytes = await readWheel(origin, wheel, AbortSignal.any([signal, AbortSignal.timeout(timeout)]));
        } catch (err) {
          errors.push(kind + ': ' + err.message);
          continue;
        }
        const tmp = dest + '.' + randomUUID() + '.part';
        try {
          await writeFile(tmp, bytes, { flag: 'wx' });
          await rename(tmp, dest);
        } finally { await rm(tmp, { force: true }); }
        sources.add(kind);
        break;
      }
      if (errors.length === locations.length) {
        throw new Error(wheel.file + ' unavailable (' + errors.join(', ') + '). Set RIEMANN_RESEARCH_ASSETS to a verified wheel folder.');
      }
    }
  }
  // Two wheels at once, up to four ranges each.
  try { await Promise.all(Array.from({ length: Math.min(wheels.length, 2) }, worker)); }
  finally { group.abort(); }
  return { sources: [...sources], paths: wheels.map(w => join(dir, w.file)) };
}

const probe = `
import importlib, json, platform, sys, sysconfig
arch = {"aarch64":"arm64", "amd64":"x64", "x86_64":"x64"}.get(platform.machine().lower(), platform.machine().lower())
target = "%s-%s-%d.%d" % (sys.platform, arch, *sys.version_info[:2])
if sys.implementation.name != "cpython" or sysconfig.get_config_var("Py_GIL_DISABLED"):
    target = "unsupported-" + target
versions = {"python":platform.python_version()}
ready = True
for name in sys.argv[1:]:
    try:
        versions[name] = importlib.import_module(name).__version__
    except Exception:
        ready = False
print(json.dumps(dict(python=sys.executable, versions=versions, target=target, ready=ready,
                      supported=sys.version_info >= (3,10))))
`;

async function inspect(command, profile) {
  const packages = profile === 'numeric' ? ['mpmath'] : ['mpmath', 'numpy', 'matplotlib'];
  const { stdout } = await run(command, ['-I', '-B', '-c', probe, ...packages], { timeout: 15000, windowsHide: true });
  return JSON.parse(stdout);
}

// Multiple experiments can arrive together through the same MCP server.
const pending = new Map();
export async function prepareResearch(options) {
  const key = resolve(options.rootDir);
  const previous = pending.get(key) ?? Promise.resolve();
  const work = previous.catch(() => {}).then(() => prepare(options));
  pending.set(key, work);
  try { return await work; }
  finally { if (pending.get(key) === work) pending.delete(key); }
}

async function prepare({ rootDir, profile = 'numeric', lang = 'en' }) {
  if (!['numeric', 'plots'].includes(profile)) throw new Error('Expected profile numeric or plots.');
  const zh = lang === 'zh' || lang === 'zh-CN';
  const font = profile === 'plots' && zh ? 'Plot CJK' : null;
  const local = resolve(rootDir, '.local');
  const home = join(local, 'research-venv');
  const extra = join(local, 'research-envs', profile);
  for (const path of [local, join(local, 'research-envs'), join(local, 'research-wheels'), home, extra]) {
    const info = await lstat(path).catch(err => { if (err.code !== 'ENOENT') throw err; });
    if (info && !info.isDirectory()) throw new Error('Expected a project directory: ' + path);
  }
  const specified = process.env.RIEMANN_PYTHON?.trim();
  const candidates = [specified, join(home, venvBin), join(extra, venvBin), join(rootDir, '.venv', venvBin),
    join(local, 'venv', venvBin), ...(process.platform === 'win32' ? ['py', 'python', 'python3'] : ['python3'])];
  const result = ({ python, versions, target }, source) => ({ ok: true, python, profile, target, source, versions, font });
  let base;
  for (const cmd of new Set(candidates.filter(Boolean))) {
    let info;
    try { info = await inspect(cmd, profile); }
    catch {
      if (cmd === specified) throw new Error(zh ? '无法运行 RIEMANN_PYTHON 指定的 Python。' : 'Cannot start RIEMANN_PYTHON.');
      continue;
    }
    if (!info.supported || !isAbsolute(info.python)) continue;
    if (info.ready) return result(info, ['existing']);
    if (!base || !plotTargets.includes(base.target)) base = info;
  }
  if (!base) throw new Error(zh ? '实验需要 Python 3.10 或更高版本和 venv。请先准备 Python 或设置 RIEMANN_PYTHON，教室导览仍可使用。' :
    'Experiments need Python 3.10+ with venv. Install Python or set RIEMANN_PYTHON. The tour still works.');
  // Separate CLI processes may have started different experiments together.
  // Share verified downloads, then serialize creation and recheck both paths.
  const cached = await cacheResearchWheels({ dir: join(local, 'research-wheels'), target: base.target, profile });
  const lock = join(local, 'research-envs', '.installing');
  await mkdir(join(local, 'research-envs'), { recursive: true });
  const deadline = Date.now() + 190_000;
  for (;;) {
    try { await mkdir(lock); break; }
    catch (err) {
      if (err.code !== 'EEXIST') throw err;
      if (Date.now() >= deadline) throw new Error(zh ? '请检查另一个研究环境安装任务，或设置 RIEMANN_PYTHON。' :
        'Check the other setup process or set RIEMANN_PYTHON.');
      await delay(300);
    }
  }
  try {
    for (const path of [home, extra]) {
      const dir = await lstat(path).catch(err => { if (err.code !== 'ENOENT') throw err; });
      if (!dir) return await install(path, base, profile, cached, result, zh);
      if (!dir.isDirectory()) throw new Error('Expected a project directory: ' + path);
      const info = await inspect(join(path, venvBin), profile).catch(() => null);
      if (info?.supported && info.ready) return result(info, ['existing']);
    }
    throw new Error(zh ? '已有环境缺少所需依赖，已保留原目录。请设置 RIEMANN_PYTHON 指向可用环境。' :
      'Existing environments are incomplete and were left intact. Set RIEMANN_PYTHON to a working environment.');
  } finally { await rmdir(lock); }
}

async function install(dest, base, profile, cached, result, zh) {
  await mkdir(dest);
  try {
    const opts = { timeout: 90000, windowsHide: true };
    const python = join(dest, venvBin);
    try { await run(base.python, ['-I', '-m', 'venv', dest], opts); }
    catch (err) {
      throw new Error((zh ? '无法创建独立环境，请检查 Python venv 和 ensurepip。' :
        'Cannot create a virtual environment. Check Python venv and ensurepip. ') + err.message);
    }
    await run(python, ['-I', '-m', 'pip', '--isolated', '--disable-pip-version-check', 'install',
      '--no-index', '--no-cache-dir', '--only-binary=:all:', '--no-input', ...cached.paths], opts);
    const info = await inspect(python, profile);
    if (!info.ready) throw new Error('Python dependency import failed.');
    return result(info, cached.sources);
  } catch (err) {
    await rm(dest, { recursive: true, force: true });
    throw err;
  }
}
