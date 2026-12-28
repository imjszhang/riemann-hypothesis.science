import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';

const run = promisify(execFile);
const source = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const before = '0.2.0-alpha.1', latest = '0.2.0-alpha.2';

test('offline classroom upgrade refuses unsafe changes and keeps current data on rollback', async t => {
  const inventory = JSON.parse(await source('website/upgrade-releases.json'));
  const ledger = (await source('classroom/SHA256SUMS')).split(/\r?\n/);
  const archives = {};
  for (const version of [before, latest]) {
    const name = `${version}/classroom-${version}.tar.gz`;
    try {
      archives[version] = await readFile(new URL('../.local/classroom-releases/' + name, import.meta.url));
    } catch (error) {
      if (error.code === 'ENOENT') return t.skip('Official classroom archive unavailable locally: ' + name);
      throw error;
    }
    const hash = createHash('sha256').update(archives[version]).digest('hex');
    assert.deepEqual(ledger.filter(line => line.endsWith('  ' + name)), [hash + '  ' + name]);
    assert.equal(inventory[version].sha256, hash);
  }

  const cwd = await mkdtemp(join(tmpdir(), 'classroom-upgrade-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const dir = join(cwd, 'installation'), archive = join(cwd, 'classroom.tar.gz');
  const script = await source('website/upgrade.mjs');
  await writeFile(join(cwd, 'upgrade.mjs'), script.replace('/* RELEASE_INVENTORIES */null', JSON.stringify(inventory)));
  await mkdir(dir);
  execFileSync('tar', ['-xzf', '-', '-C', dir], { input: archives[before] });
  await writeFile(archive, archives[latest]);
  const read = (path, base = dir) => readFile(join(base, path), 'utf8');
  const cli = async (op, ...args) => JSON.parse((await run(process.execPath,
    ['upgrade.mjs', op, '--dir', dir, ...args], { cwd, timeout: 120000 })).stdout);
  const note = '.local/notes.txt';
  await mkdir(join(dir, '.local'));
  await writeFile(join(dir, note), 'before upgrade');
  const initial = await cli('check');
  assert.equal(initial.status, 'ready');
  assert.equal(initial.version, before);

  const listener = createServer(socket => socket.destroy());
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const port = String(listener.address().port);
  const apply = file => cli('apply', '--archive', file, '--port', port);
  async function refuse(reason, file = archive) {
    await assert.rejects(apply(file), error => error.code === 1 && reason.test(error.stderr));
    assert.equal(JSON.parse(await read('package.json')).version, before);
    assert.equal(await read(note), 'before upgrade');
  }
  try {
    await refuse(/port unavailable/i);
  } finally {
    await new Promise(done => listener.close(done));
  }

  const managed = 'scripts/status.mjs', original = await read(managed);
  await writeFile(join(dir, managed), original + '// local edit');
  await refuse(/modified program file/i);
  assert.equal(await read(managed), original + '// local edit');
  await writeFile(join(dir, managed), original);
  const fake = join(cwd, 'changed.tar.gz');
  const altered = Buffer.from(archives[latest]);
  altered[0] ^= 1;
  await writeFile(fake, altered);
  await refuse(/SHA-256 mismatch/i, fake);
  await writeFile(join(dir, 'README.md'), 'personal notes', { flag: 'wx' });
  await refuse(/collides/i);
  assert.equal(await read('README.md'), 'personal notes');
  await rm(join(dir, 'README.md'));

  const upgraded = await apply(archive);
  assert.equal(upgraded.status, 'upgraded');
  assert.equal(upgraded.version, latest);
  assert.equal(await read(note), 'before upgrade');
  const build = '.local/build/build-record.json', record = await read(build);
  assert.equal(JSON.parse(record).project.version, latest);
  assert.equal((await cli('apply')).status, 'current');
  assert.equal(await read(build), record);

  await writeFile(join(dir, note), 'edited after upgrade');
  await writeFile(join(dir, 'new.md'), 'created after upgrade');
  const rolled = await cli('rollback', '--backup', upgraded.backup, '--port', port);
  assert.equal(rolled.status, 'rolled-back');
  assert.equal((await cli('check')).version, before);
  assert.equal(JSON.parse(await read(build)).project.version, before);
  assert.equal(await read(note), 'edited after upgrade');
  assert.equal(await read('new.md'), 'created after upgrade');
  assert.equal(await read(note, upgraded.backup), 'before upgrade');
});
