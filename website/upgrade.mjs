// Standalone offline helper. The site builder inserts only the selected upgrade paths.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { chmod, copyFile, lstat, mkdir, mkdtemp, readFile, readdir, readlink, realpath, rename, rm, rmdir, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';

const plan = /* RELEASE_INVENTORIES */null;
const { releases, latest } = plan ?? {};
const buildFiles = new Set(['presentation.html', 'build-record.json', 'content-coverage.json'].map(f => '.local/build/' + f));
const info = file => lstat(file).catch(e => { if (e.code !== 'ENOENT') throw e; });
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
async function digest(path) {
  const sum = createHash('sha256');
  for await (const chunk of createReadStream(path)) sum.update(chunk);
  return sum.digest('hex');
}
class Stop extends Error {}
function requireThat(condition, message) {
  if (!condition) throw new Stop(message);
}
async function directory(input) {
  requireThat(input && isAbsolute(input) && (await info(resolve(input)))?.isDirectory(),
    'Use an absolute path to an existing installation directory, without a symlink.');
  const dir = await realpath(input);
  requireThat(dirname(dir) !== dir && dir !== homedir() && !await info(join(dir, '.git')),
    'Select an unpacked classroom, not a home directory, drive or Git checkout.');
  return dir;
}

// Only the exact distributed files are replaceable. Never follow a managed link.
async function verifyProgram(dir, version) {
  const dirs = new Set();
  for (const [path, expected] of Object.entries(releases[version].files)) {
    let parent = dir;
    for (const part of path.split('/').slice(0, -1)) {
      parent = join(parent, part);
      if (dirs.has(parent)) continue;
      requireThat((await info(parent))?.isDirectory(), 'Missing or linked program directory for ' + path);
      dirs.add(parent);
    }
    const file = join(dir, path);
    requireThat((await info(file))?.isFile() && await digest(file) === expected,
      'Missing, linked or modified program file: ' + path + '. Preserve this installation for manual review.');
  }
}
async function identify(dir) {
  const pkg = join(dir, 'package.json');
  requireThat((await info(pkg))?.isFile(), 'No installed package.json found.');
  const { name, version } = JSON.parse(await readFile(pkg, 'utf8'));
  requireThat(name === 'riemann-hypothesis-science' && typeof version === 'string' && Object.hasOwn(releases, version),
    'Unsupported installation. Check the supported versions in the upgrade guide.');
  await verifyProgram(dir, version);
  return version;
}

// Check newly managed paths without following links in their parent directories.
async function checkConflicts(dir, from, to) {
  for (const path of Object.keys(releases[to].files)) {
    if (Object.hasOwn(releases[from].files, path)) continue;
    let parent = dir;
    const target = join(dir, path);
    for (const part of path.split('/')) {
      parent = join(parent, part);
      const st = await info(parent);
      if (!st) break;
      requireThat(parent !== target && st.isDirectory(), 'A personal file collides with the new release: ' + path);
    }
  }
}

// Refuse to replace anything that merely happens to have a preview output's name.
async function checkPreview(root) {
  for (const path of ['.local', '.local/build']) {
    const st = await info(join(root, path));
    if (!st) return;
    requireThat(st.isDirectory(), 'Review linked or non-directory preview storage.');
  }
  const record = join(root, '.local/build/build-record.json');
  const present = await info(record);
  if (!present) {
    for (const path of buildFiles) requireThat(!await info(join(root, path)), 'Unidentified preview files. Preserve them for review.');
    return;
  }
  requireThat(present.isFile(), 'Review linked preview records.');
  const build = JSON.parse(await readFile(record, 'utf8'));
  requireThat(build.kind === 'unified-research-presentation-build', 'Unrecognized preview record.');
  for (const path of ['presentation.html', 'content-coverage.json']) {
    const file = join(root, '.local/build', path);
    const st = await info(file);
    if (st) requireThat(st.isFile() && await digest(file) === build.outputs.find(o => o.path === path)?.sha256,
      'Modified preview output. Preserve local changes before upgrading.');
  }
}

// Preserve all additional files, including hidden ones. Only three generated preview outputs are rebuilt.
async function personalTree(root, version, copyTo) {
  const program = releases[version].files;
  const records = [];
  async function visit(parent) {
    for (const item of (await readdir(join(root, parent))).sort()) {
      const path = parent ? parent + '/' + item : item;
      if (Object.hasOwn(program, path)) continue;
      const file = join(root, path), st = await lstat(file);
      const dest = copyTo && join(copyTo, path);
      if (buildFiles.has(path)) {
        requireThat(st.isFile(), 'Unexpected link or directory in the generated preview.');
        continue;
      }
      requireThat(path !== '.local/research-envs/.installing', 'Research environment setup in progress or interrupted.');
      if (st.isDirectory()) {
        if (dest) {
          if (!await info(dest)) await mkdir(dest, {mode: 0o700});
          else requireThat((await lstat(dest)).isDirectory(), 'User directory conflicts with a program file.');
        }
        await visit(path);
        if (dest) await chmod(dest, st.mode & 0o777);
        continue;
      }
      if (dest) requireThat(!await info(dest), 'An added file collides with the new release. Nothing was overwritten.');
      // Preserve the links themselves, never the interpreters or library trees they point to.
      if (st.isSymbolicLink() && (/^(?:\.venv|\.local\/research-venv|node_modules)\//.test(path) ||
          /^\.local\/(?:research-envs\/(?:numeric|plots)|venv)\/(?:bin\/python(?:\d+(?:\.\d+)?)?|lib64)$/.test(path))) {
        const link = await readlink(file);
        records.push([path, 'link', link]);
        if (dest) await symlink(link, dest);
        continue;
      }
      requireThat(st.isFile(), 'Unsupported link or special file. Review the installation before upgrading.');
      records.push([path, 'file', await digest(file)]);
      if (dest) await copyFile(file, dest);
    }
  }
  await visit('');
  return { count: records.length, digest: hash(JSON.stringify(records)) };
}

async function reserve(port) {
  requireThat(Number.isInteger(port) && port > 0 && port <= 65535, 'Specify the previous preview port with --port.');
  const server = createServer(socket => socket.destroy());
  await new Promise((ok, fail) => {
    server.once('error', () => fail(new Stop('Original port unavailable. Stop only the identified classroom preview and retry.')));
    server.listen({ host: '127.0.0.1', port, exclusive: true }, ok);
  });
  return server;
}
async function prepare(stage, to, args) {
  if (to === latest) {
    requireThat(args.archive && isAbsolute(args.archive) && (await info(args.archive))?.isFile(),
      'Supply the verified download with --archive and its absolute path.');
    const bytes = await readFile(args.archive);
    requireThat(hash(bytes) === releases[latest].sha256, 'Archive SHA-256 mismatch. Do not extract it.');
    execFileSync('tar', ['-xzf', '-', '-C', stage], { input: bytes, stdio: ['pipe','ignore','pipe'] });
  } else {
    // Restore only original program files. Data comes from the active installation, not the old snapshot.
    const backup = await directory(args.backup);
    await verifyProgram(backup, to);
    for (const path of Object.keys(releases[to].files)) {
      await mkdir(dirname(join(stage, path)), {recursive:true});
      await copyFile(join(backup, path), join(stage, path));
    }
  }
  await verifyProgram(stage, to);
  // Validate and build in the clean staging tree, before introducing any local settings or content.
  const run = (...args) => execFileSync(process.execPath, args, { cwd: stage, stdio: 'pipe', timeout: 60000 });
  const status = JSON.parse(run('scripts/status.mjs', '--validate'));
  requireThat(status.version === to && status.status === 'passed', 'Staged classroom validation failed.');
  run('scripts/local-presentation.mjs');
  const build = JSON.parse(await readFile(join(stage, '.local/build/build-record.json'), 'utf8'));
  requireThat(build.project.version === to, 'Incorrect preview version.');
}

async function identity(path) {
  const { dev, ino } = await lstat(path, { bigint: true });
  return dev + '/' + ino;
}
async function rollbackVersion(dir, args) {
  const backup = await directory(args.backup);
  const work = dirname(backup);
  requireThat(backup === join(work, 'previous') && dirname(work) === dirname(dir) &&
    work.startsWith(join(dirname(dir), '.classroom-upgrade-')), 'Use the exact backup path returned by the upgrade.');
  const receipt = join(work, 'upgrade.json');
  const st = await info(receipt);
  // The original single-source alpha.2 helper did not issue receipts.
  if (!st && latest === '0.2.0-alpha.2') return '0.2.0-alpha.1';
  requireThat(st?.isFile(), 'Keep the backup together with its upgrade receipt.');
  const saved = JSON.parse(await readFile(receipt, 'utf8'));
  requireThat(saved.dir === dir && saved.port === Number(args.port) && saved.to === latest &&
    typeof saved.from === 'string' && saved.from !== latest && Object.hasOwn(releases, saved.from) &&
    saved.installed === await identity(dir) && saved.original === await identity(backup),
    'Backup does not match this installation and port.');
  return saved.from;
}

async function change(dir, from, to, args) {
  const parent = dirname(dir);
  const cwd = await realpath(process.cwd());
  requireThat(cwd !== dir && !cwd.startsWith(dir + sep), 'Run this helper from outside the installation.');
  const lock = join(parent, '.' + dir.split(sep).at(-1) + '.upgrade-lock');
  await mkdir(lock, { mode: 0o700 }).catch(e => {
    if (e.code !== 'EEXIST') throw e;
    throw new Stop('Upgrade running or interrupted. Review the lock and recovery.json at ' + lock);
  });
  const journal = join(lock, 'recovery.json');
  let work, saved = false, recovery = false;
  try {
    work = await mkdtemp(join(parent, '.classroom-upgrade-'));
    const stage = join(work, 'next'), backup = join(work, 'previous');
    await mkdir(stage);
    await prepare(stage, to, args);
    const original = await personalTree(dir, from, stage);
    const copy = await personalTree(stage, to);
    requireThat(original.digest === copy.digest, 'Copied user data did not match. The installation is unchanged.');
    await verifyProgram(stage, to);
    await verifyProgram(dir, from);
    await checkPreview(dir);
    await chmod(stage, (await lstat(dir)).mode & 0o777);
    if (to === latest) {
      await writeFile(join(work, 'upgrade.json'), JSON.stringify({ dir, from, to, port: Number(args.port),
        original: await identity(dir), installed: await identity(stage) }), { flag: 'wx', mode: 0o600, flush: true });
    }
    await writeFile(journal, JSON.stringify({ dir, backup, stage, from, to }),
      { flag: 'wx', mode: 0o600, flush: true });
    await rename(dir, backup);
    saved = true;
    try {
      requireThat((await personalTree(backup, from)).digest === copy.digest, 'The data changed during staging. Retry with all writers stopped.');
      await rename(stage, dir);
    } catch (e) {
      try { await rename(backup, dir); saved = false; }
      catch { recovery = true; throw new Stop('Recovery required. Original installation retained at ' + backup); }
      throw e;
    }
    return { status: to === latest ? 'upgraded' : 'rolled-back', from, version: to, backup,
      preservedFiles: copy.count, port: Number(args.port) };
  } finally {
    if (work && !saved) await rm(work, { recursive: true, force: true });
    if (!recovery) {
      await rm(journal, {force:true});
      await rmdir(lock);
    }
  }
}
async function main() {
  const { positionals, values } = parseArgs({ allowPositionals:true,
    options: Object.fromEntries(['dir','archive','backup','port'].map(k=>[k,{type:'string'}])) });
  const [command] = positionals;
  requireThat(releases && positionals.length === 1 && ['check','apply','rollback'].includes(command),
    'Use the published helper with check, apply or rollback and --dir ABSOLUTE_PATH.');
  const dir = await directory(values.dir);
  const from = await identify(dir);
  await checkPreview(dir);
  requireThat(command !== 'rollback' || from === latest, 'Rollback requires the upgraded installation.');
  const to = command === 'rollback' ? await rollbackVersion(dir, values) : latest;
  if (from !== to) await checkConflicts(dir, from, to);
  if (command === 'check' || (command === 'apply' && from === latest)) {
    return { status: from === latest ? 'current' : 'ready', version: from, latest };
  }
  const server = await reserve(Number(values.port));
  try { return await change(dir, from, to, values); }
  finally { server.close(); }
}
try { console.log(JSON.stringify(await main())); }
catch (error) {
  // Do not expose user content, credentials, private filenames or subprocess output to agent logs.
  console.error(error instanceof Stop ? error.message : 'Upgrade stopped. Check permissions, available space, tar, locks and installed files. ' + (error.code || ''));
  process.exitCode = 1;
}
