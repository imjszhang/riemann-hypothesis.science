import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFile, lstat, mkdir, mkdtemp, readFile, readlink, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { extract } from 'tar';

const root = fileURLToPath(new URL('../', import.meta.url));
const run = promisify(execFile);
const readJson = async path => JSON.parse(await readFile(path, 'utf8'));
const failed = error => Number.isInteger(error.code) && error.code > 0;

test('classroom releases are standalone, immutable and verified before activation', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'classroom-release-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const dir = join(temp, 'releases');
  await mkdir(dir);
  const release = (...args) => run(process.execPath,
    ['scripts/classroom-release.mjs', ...args, '--dir', dir], { cwd: root });
  const { version } = await readJson(join(root, 'package.json'));
  const folder = join(dir, version);
  const current = join(dir, 'current');
  const archive = `classroom-${version}.tar.gz`;
  const page = join(folder, 'presentation.html');

  await release('build');
  await assert.rejects(lstat(current), { code: 'ENOENT' });
  await assert.rejects(release('verify'), failed);
  await release('verify', version);
  assert.ok((await release('list')).stdout.includes(version));
  assert.equal((await readJson(join(folder, 'manifest.json'))).version, version);
  const sums = await readFile(join(folder, 'SHA256SUMS'), 'utf8');
  for (const name of [archive, 'presentation.html']) {
    const hash = createHash('sha256').update(await readFile(join(folder, name))).digest('hex');
    assert.ok(sums.split(/\r?\n/).some(line => line.startsWith(hash) && line.endsWith(name)), name);
  }
  await assert.rejects(release('build'), failed);
  await release('verify', version);

  const snapshot = join(temp, 'snapshot');
  await run('git', ['clone', '-q', '-c', 'core.autocrlf=false', join(folder, 'source.bundle'), snapshot]);
  // Extract under an ignored directory in a clean checkout to test the enclosing-repository guard.
  const unpacked = join(snapshot, '.local', 'unpacked');
  await mkdir(unpacked, { recursive: true });
  await extract({ file: join(folder, archive), cwd: unpacked, strict: true });
  const pkg = await readJson(join(unpacked, 'package.json'));
  assert.equal(pkg.version, version);
  assert.ok((await readFile(join(unpacked, 'README.md'), 'utf8')).includes('**v' + version + '**'));
  assert.equal(pkg.scripts['classroom:release'], undefined);
  assert.equal(pkg.scripts.test, undefined);
  assert.deepEqual(Object.keys(pkg.devDependencies ?? {}), []);
  assert.deepEqual(Object.keys(pkg.scripts).filter(name => /^(website|archive|release)(:|$)/.test(name)), []);
  for (const path of ['website', '.local', 'scripts/website.mjs', 'scripts/release.mjs', 'science-project.json']) {
    await assert.rejects(lstat(join(unpacked, path)), { code: 'ENOENT' });
  }
  for (const path of ['scripts/classroom-cli.mjs', 'mcp/server.mjs']) {
    assert.ok((await lstat(join(unpacked, path))).isFile(), path);
  }
  const { stdout } = await run(process.execPath, ['scripts/status.mjs', '--validate'], { cwd: unpacked });
  assert.equal(JSON.parse(stdout).version, version);
  const { createMcpHandler } = await import(pathToFileURL(join(unpacked, 'mcp/server.mjs')));
  const server = await createMcpHandler();
  const init = await server.handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  await server.close();
  assert.equal(init.result.serverInfo.version, version);

  const build = cwd => run(process.execPath, ['scripts/build-unified-presentation.mjs', '--release',
    '--out-dir', join(temp, 'rebuilt')], { cwd });
  await assert.rejects(build(unpacked), /Release requires clean frozen source/);
  await build(snapshot);

  // A same-length edit must fail the digest check even when file sizes still match.
  const html = await readFile(page);
  for (const dir of [unpacked, join(temp, 'rebuilt')]) {
    assert(html.equals(await readFile(join(dir, 'presentation.html'))));
  }
  html[0] ^= 1;
  await writeFile(page, html);
  await assert.rejects(release('use', version), failed);
  await assert.rejects(lstat(current), { code: 'ENOENT' });
  html[0] ^= 1;
  await writeFile(page, html);
  await release('use', version);
  const target = await readlink(current);
  assert.equal(isAbsolute(target), false);
  assert.equal(resolve(dir, target), folder);
  await release('verify');
  await assert.rejects(release('use', `./${version}`), failed);
  assert.equal(await readlink(current), target);
  await appendFile(join(folder, archive), 'corrupt');
  await assert.rejects(release('verify'), failed);
});
