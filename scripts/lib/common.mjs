import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, writeFile, mkdir, lstat, realpath } from 'node:fs/promises';
import { dirname, resolve, relative, isAbsolute, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const SHA = /^[a-f0-9]{64}$/;
export const COMMIT = /^[a-f0-9]{40}$/;
export const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?$/;
export const ASSET_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,159}$/;
export const CORE_CHECKS = ['export', 'import', 'inspect', 'fork', 'continue', 'reexport', 'reimport', 'science-review'];

export function assert(condition, message) {
  if (!condition) throw new Error(message);
}
export async function readJson(path) {
  const st = await lstat(path);
  assert(st.isFile() && !st.isSymbolicLink(), `Expected a regular JSON file: ${path}`);
  assert(st.size <= 16 * 1024 * 1024, `JSON file is too large: ${path}`);
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch (error) { throw new Error(`Cannot read JSON ${path}: ${error.message}`); }
}
export async function writeJson(path, value) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, { flag: 'wx' });
}
export async function digest(path) {
  const st = await lstat(path);
  assert(st.isFile() && !st.isSymbolicLink(), `Expected a regular file: ${path}`);
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return { sha256: hash.digest('hex'), sizeBytes: st.size };
}
export function options(args, extra = {}, allowPositionals = false) {
  return parseArgs({ args, options: { help: { type: 'boolean', short: 'h' }, ...extra }, allowPositionals, strict: true });
}
export function run(command, args, { cwd = ROOT, allowFailure = false, timeout = 300_000, env = process.env } = {}) {
  const result = spawnSync(command, args, { cwd, env, encoding: 'utf8', shell: false, timeout, maxBuffer: 16 * 1024 * 1024, windowsHide: true });
  if (!allowFailure && (result.error || result.status !== 0)) {
    throw new Error(`${command} failed: ${result.error?.message ?? result.stderr?.trim() ?? `exit ${result.status}`}`);
  }
  return result;
}
export function cliInvocation(executable, args) {
  assert(!/\.(?:bat|cmd)$/i.test(executable), 'Pass the native executable or the installed cli.mjs on Windows; .cmd/.bat shell wrappers are not executed.');
  if (/\.(?:mjs|cjs|js)$/i.test(executable)) return { command: process.execPath, args: [resolve(executable), ...args] };
  return { command: executable, args };
}
export function gitHead(root = ROOT, requireClean = true) {
  assert(resolve(run('git', ['rev-parse', '--show-toplevel'], { cwd: root }).stdout.trim()) === resolve(root), 'Initialize Git in this project directory; do not bind a release to an enclosing repository.');
  const head = run('git', ['rev-parse', 'HEAD'], { cwd: root }).stdout.trim();
  assert(COMMIT.test(head), 'Commit this repository before preparing a research release.');
  if (requireClean) assert(!run('git', ['status', '--porcelain', '--untracked-files=normal'], { cwd: root }).stdout.trim(), 'Commit or stash source changes before packaging. Keep native exports and evidence under ignored .local/.');
  return head;
}
export async function localEvidence(base, name) {
  assert(typeof name === 'string' && name.length > 0 && !isAbsolute(name) && !/^[A-Za-z]:|\\|\x00/.test(name), `Evidence must be a relative slash-separated path: ${name}`);
  assert(!name.split('/').some(p => p === '..' || p === '.' || p === ''), `Unsafe evidence path: ${name}`);
  const root = await realpath(base);
  const candidate = resolve(root, name);
  const resolved = await realpath(candidate);
  assert(resolved.startsWith(root + sep), `Evidence escapes its report directory: ${name}`);
  const st = await lstat(candidate);
  assert(st.isFile() && !st.isSymbolicLink(), `Evidence must be a regular file: ${name}`);
  assert(st.size > 0 && st.size <= 100 * 1024 * 1024, `Evidence must be nonempty and at most 100 MiB: ${name}`);
  return candidate;
}
export function evidenceSuffix(path) {
  const suffix = extname(path).toLowerCase();
  return /^\.[a-z0-9]{1,8}$/.test(suffix) ? suffix : '.bin';
}
export function isMain(url) { return process.argv[1] && resolve(process.argv[1]) === fileURLToPath(url); }
export async function main(fn) {
  try { await fn(); }
  catch (error) { console.error(`ERROR: ${error.message}`); process.exitCode = 1; }
}

// Shared repository hygiene for both the independent classroom and the archived tooling.
export async function checkWorkspace(root, pkg) {
  assert(SEMVER.test(pkg.version), 'Invalid classroom version.');
  const lock = await readJson(resolve(root, 'package-lock.json'));
  assert(lock.version === pkg.version && lock.packages?.['']?.version === pkg.version, 'package-lock version is stale.');
  for (const [name, value] of Object.entries({...pkg.dependencies,...pkg.devDependencies})) {
    assert(/^\d+\.\d+\.\d+$/.test(value), `Pin the exact dependency version: ${name}`);
    assert(lock.packages?.[`node_modules/${name}`]?.version === value, `Dependency lock mismatch: ${name}`);
  }
  const gitignore = await readFile(resolve(root, '.gitignore'), 'utf8');
  assert(gitignore.includes('*.science'), 'Keep research package binaries out of source Git history.');
  assert(gitignore.includes('.local/'), 'Keep .local workspace files (including user films) out of Git history.');
  assert(gitignore.includes('*.film.json'), 'Keep exported *.film.json files out of Git history.');
  try {
    await lstat(resolve(root, '.git'));
    const { stdout } = run('git', ['ls-files', '--', '.local', '*.film.json', '**/*.film.json'], { cwd: root, timeout: 5000 });
    const badTracked = stdout.trim().split(/\r?\n/).filter(Boolean);
    assert(badTracked.length === 0, `User film or .local files must not be tracked in Git: ${badTracked.join(', ')}`);
  } catch (err) {
    if (err?.code !== 'ENOENT') throw err;
  }
}
