// Local releases of The Critical Line. No network, project Git writes or website build.
import { execFileSync } from 'node:child_process';
import { copyFile, lstat, mkdir, mkdtemp, readdir, readlink, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { create, extract } from 'tar';
import { getUnifiedSourcePaths } from './build-unified-presentation.mjs';
import { hash, inputWithin } from '../presentation/adapters/common.mjs';
import { assert, checkWorkspace, digest, main, options, readJson, ROOT, SEMVER, writeJson } from './lib/common.mjs';

const original = {
  version: '0.2.0-alpha.1',
  object: 'a997a5b0ebb3012cf59bff43606857340cf12b44:classroom.tar.gz',
  sha256: '5a9f80fe4bf9d38f6e144cb8c6806169f4bdf259661f05785df7c9ad165efd77'
};
const commands = ['status', 'validate', 'i18n:check', 'presentation:build', 'presentation:build:unified',
  'presentation:build:local', 'preview', 'mcp', 'classroom'];
const tools = [
  'LICENSE', 'NOTICE', 'presentation/assets/Three-LICENSE.txt', '.gitignore', '.node-version',
  '.agents/skills/riemann-classroom/SKILL.md', 'scripts/local-presentation.mjs', 'scripts/classroom-cli.mjs',
  'scripts/status.mjs', 'scripts/lib/common.mjs', 'scripts/render-storyboard.mjs', 'scripts/update-research.mjs',
  'mcp/bridge.mjs', 'mcp/server.mjs', 'mcp/film-store.mjs', 'mcp/tts.mjs', 'mcp/README.md', 'mcp/README.en.md',
  'mcp/research-setup.mjs', 'mcp/research-assets.json', 'mcp/research-records.mjs', 'mcp/store-lock.mjs', 'mcp/research-board.mjs', 'mcp/research-tasks.mjs', 'mcp/frontier.mjs',
  'research/starters/fonts/Plot-CJK.otf', 'research/starters/fonts/OFL.txt', 'research/starters/setup.md',
  'research/starters/README.md', 'research/starters/README.en.md', 'research/starters/classroom_locale.py',
  'research/starters/zero_calculator.py', 'research/starters/zero_spacing.py', 'research/starters/zeta_value.py',
  'research/starters/explore_prime_waves.py', 'research/starters/explore_critical_strip_map.py'
];
const archiveName = version => 'classroom-' + version + '.tar.gz';
const assets = version => [archiveName(version), 'presentation.html', 'build-record.json', 'content-coverage.json', 'source.bundle'];
const info = path => lstat(path).catch(error => { if (error.code !== 'ENOENT') throw error; });
function exact(version) {
  assert(version && SEMVER.test(version), 'An exact classroom version is required.');
  return version;
}

// The package gets its own metadata before freezing the build inputs. It has no npm dependencies.
async function stage(source, pkg) {
  await checkWorkspace(ROOT, pkg);
  assert(!Object.keys(pkg.dependencies ?? {}).length, 'Review runtime dependencies before packaging.');
  const scripts = {};
  for (const key of commands) {
    assert(pkg.scripts[key], 'Missing classroom command ' + key);
    scripts[key] = pkg.scripts[key];
  }
  const { name, version, license, engines, bin, description, type } = pkg;
  await writeJson(join(source, 'package.json'), { name, version, private: true, type, description, license, engines, bin, scripts });
  const bins = Object.fromEntries(Object.entries(bin).map(([key, path]) => [key, path.replace(/^\.\//, '')]));
  const entry = { name, version, license, bin: bins, engines };
  await writeJson(join(source, 'package-lock.json'), { name, version, lockfileVersion: 3, requires: true, packages: { '': entry } });
  const files = new Set([...await getUnifiedSourcePaths(), ...tools, 'package-lock.json', 'README.md']);
  for (const path of Object.values(bins)) assert(files.has(path), 'Missing executable ' + path);
  for (const path of files) {
    if (path === 'package.json' || path === 'package-lock.json') continue;
    let bytes = await inputWithin(ROOT, path === 'README.md' ? 'classroom/README.md.in' : path);
    if (path === 'README.md') bytes = bytes.toString().replace('{{VERSION}}', version);
    // Point the tool manuals at the packaged bilingual guide and research snapshot.
    if (path.endsWith('.md')) bytes = bytes.toString()
      .replaceAll('(../presentation/README.en.md)', '(../README.md#film-export)')
      .replaceAll('(../presentation/README.md)', '(../README.md#导出短片)')
      .replaceAll('(../presentation/research/UPDATE.en.md)', '(../README.md#research-updates)')
      .replaceAll('(../presentation/research/UPDATE.md)', '(../README.md#资料更新)')
      .replace(/\(\.\.\/CLAIMS(?:\.en)?\.md\)/g, '(../../presentation/research/archives.json)');
    const pathOut = join(source, path);
    await mkdir(dirname(pathOut), { recursive: true });
    await writeFile(pathOut, bytes, { flag: 'wx', mode: Object.values(bins).includes(path) ? 0o755 : 0o644 });
  }
  return [...files].sort();
}

// Do not let an inherited Git index or work tree bind the snapshot to the project.
async function isolatedRunner(scratch) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  // Git for Windows cannot open Node's null device as a configuration file.
  const config = join(scratch, 'empty.gitconfig');
  await writeFile(config, '', { flag: 'wx' });
  Object.assign(env, { GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: config, GIT_NO_LAZY_FETCH: '1' });
  return (cwd, command, ...args) => execFileSync(command, args, {
    cwd, env, maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe']
  });
}
function freeze(source, output, version, exec) {
  const git = (...args) => exec(source, 'git', ...args);
  git('init', '-q', '--template=', '-b', 'classroom');
  git('add', '--force', '--', '.');
  git('-c', 'user.name=Classroom release builder', '-c', 'user.email=classroom@localhost',
    'commit', '-qm', 'Classroom ' + version + ' distribution sources');
  const commit = git('rev-parse', 'HEAD').toString().trim();
  git('bundle', 'create', join(output, 'source.bundle'), 'refs/heads/classroom', 'HEAD');
  const node = (...args) => JSON.parse(exec(source, process.execPath, ...args));
  const status = node('scripts/status.mjs', '--validate');
  assert(status.status === 'passed' && status.version === version, 'Classroom validation failed.');
  const page = node('scripts/build-unified-presentation.mjs', '--release', '--out-dir', join(output, 'build'));
  assert(page.sourceCommit === commit, 'Build did not use the isolated snapshot.');
  return commit;
}

async function checksums(folder, version) {
  let text = '';
  for (const name of [...assets(version), 'manifest.json']) {
    text += (await digest(join(folder, name))).sha256 + '  ' + name + '\n';
  }
  return text;
}

async function verify(folder, version) {
  assert((await lstat(folder)).isDirectory(), 'Expected a version directory.');
  const sums = await inputWithin(folder, 'SHA256SUMS');
  assert(sums.toString() === await checksums(folder, version), 'SHA-256 mismatch for classroom ' + version);
  const manifest = await readJson(join(folder, 'manifest.json'));
  const build = await readJson(join(folder, 'build-record.json'));
  assert(manifest.kind === 'classroom-release' && manifest.version === version && build.project.version === version,
    'Classroom version mismatch.');
  assert(build.mode === 'release' && build.sourceDirty === false && manifest.sourceCommit === build.sourceCommit,
    'Expected a clean classroom build.');
  for (const name of assets(version)) {
    const entry = manifest.files[name], actual = await digest(join(folder, name));
    assert(entry.sha256 === actual.sha256 && entry.sizeBytes === actual.sizeBytes, 'File mismatch for ' + name);
  }
  for (const name of ['presentation.html', 'content-coverage.json']) {
    assert(build.outputs.find(output => output.path === name)?.sha256 === manifest.files[name].sha256,
      'Build output mismatch for ' + name);
  }
  if (version === original.version) {
    assert(manifest.files[archiveName(version)].sha256 === original.sha256, 'Changed historical archive.');
  }
  return { version, folder, archive: archiveName(version), checksumsSha256: hash(sums) };
}

async function build(dir, historical) {
  const pkg = historical ? original : await readJson(join(ROOT, 'package.json'));
  const version = exact(pkg.version), destination = join(dir, version);
  assert(historical || version !== original.version, 'Reserved historical version.');
  await mkdir(dir, { recursive: true });
  assert(!await info(destination), 'Version already exists. Choose a new classroom version.');
  const scratch = await mkdtemp(join(dir, '.stage-'));
  try {
    const exec = await isolatedRunner(scratch);
    const source = join(scratch, 'source'), output = join(scratch, 'release');
    await mkdir(source);
    await mkdir(output);
    const file = join(output, archiveName(version));
    let files;
    if (historical) {
      const bytes = exec(ROOT, 'git', 'show', original.object);
      assert(hash(bytes) === original.sha256, 'Unexpected historical archive.');
      await writeFile(file, bytes, { flag: 'wx' });
      await extract({ file, cwd: source, strict: true });
    } else {
      files = await stage(source, pkg);
    }
    const sourceCommit = freeze(source, output, version, exec);
    for (const name of ['presentation.html', 'build-record.json', 'content-coverage.json']) {
      await rename(join(output, 'build', name), join(output, name));
    }
    await rm(join(output, 'build'), { recursive: true });
    if (!historical) {
      await copyFile(join(output, 'presentation.html'), join(source, 'presentation.html'));
      await create({ cwd: source, file, gzip: true, portable: true, noMtime: true, strict: true }, [...files, 'presentation.html']);
    }
    const manifest = {
      kind: 'classroom-release', version, createdAt: new Date().toISOString(),
      origin: historical ? { type: 'original-archive', object: original.object, html: 'rebuilt' } : { type: 'local-classroom' },
      sourceCommit, files: {}
    };
    for (const name of assets(version)) manifest.files[name] = await digest(join(output, name));
    await writeJson(join(output, 'manifest.json'), manifest);
    await writeFile(join(output, 'SHA256SUMS'), await checksums(output, version), { flag: 'wx' });
    const result = await verify(output, version);
    await rename(output, destination);
    return { ...result, folder: destination };
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

async function active(dir) {
  const path = join(dir, 'current');
  const stat = await info(path);
  if (!stat) return null;
  assert(stat.isSymbolicLink(), 'Refusing to replace a non-link current entry.');
  return exact(await readlink(path));
}

await main(async () => {
  const { values, positionals } = options(process.argv.slice(2), { dir: { type: 'string' } }, true);
  const dir = resolve(values.dir ?? join(ROOT, '.local/classroom-releases'));
  const [command, version] = positionals;
  const usage = 'npm run classroom:release -- build | import-legacy | list | verify [VERSION] | use VERSION [--dir PATH]';
  if (values.help || !command) return console.log(usage);
  assert(positionals.length <= (['use', 'verify'].includes(command) ? 2 : 1), usage);
  if (command === 'build' || command === 'import-legacy') {
    return console.log(await build(dir, command === 'import-legacy'));
  }
  const current = await active(dir);
  if (command === 'list') {
    for (const item of (await info(dir) ? await readdir(dir) : []).filter(name => SEMVER.test(name)).sort()) {
      console.log(item === current ? '*' : ' ', item, join(dir, item));
    }
    return;
  }
  assert(command === 'verify' || command === 'use', usage);
  const target = exact(version ?? (command === 'verify' ? current : null));
  const result = await verify(join(dir, target), target);
  if (command === 'use') {
    const temp = await mkdtemp(join(dir, '.select-'));
    try {
      await symlink(target, join(temp, 'current'), 'dir');
      await rename(join(temp, 'current'), join(dir, 'current'));
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  }
  console.log(command === 'use' ? 'Active' : 'Verified', result);
});
