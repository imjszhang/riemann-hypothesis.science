import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { cp, mkdir, mkdtemp, readFile, readlink, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const source = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const alpha1 = '0.2.0-alpha.1', alpha2 = '0.2.0-alpha.2', alpha3 = '0.2.0-alpha.3';
const classroom = '0.3.0', building = '0.4.0', bilingual = '0.4.1';
const alphas = [alpha1, alpha2, alpha3];

for (const [latest, versions] of [
  [alpha2, [alpha1]], [classroom, alphas], [building, [...alphas, classroom]],
  [bilingual, [...alphas, classroom, building]]
]) {
  for (const before of versions) {
    test(`offline classroom upgrade ${before} → ${latest} keeps current data on rollback`,
      t => checkUpgrade(t, before, latest));
  }
}

// Write new work with the upgraded release's own stores. The older version
// cannot display every item, but rolling back must retain the exact files.
async function addBuildingWork(dir) {
  const load = name => import(pathToFileURL(join(dir, 'mcp', name)));
  const { createFrontier } = await load('frontier.mjs');
  const { createTaskStore } = await load('research-tasks.mjs');
  const { openResearchBoard } = await load('research-board.mjs');
  const frontier = createFrontier({
    dir: join(dir, '.local/frontier'),
    fetchImpl: async () => new Response('<h1>Riemann Hypothesis</h1>')
  });
  const check = await frontier.handle({ op: 'check', ids: ['clay'] });
  assert.equal(check.report.sources[0].ok, true);
  const tasks = createTaskStore(join(dir, '.local/research-tasks'));
  const task = { id: 'task-00000000-0000-0000-0000-000000000001', lang: 'zh-CN', title: '复核', text: '核对来源' };
  await tasks.handle({ op: 'publish', task });
  const board = openResearchBoard(join(dir, '.local/research-board.json'));
  const reply = { id: 'reply-1', title: 'Reply', taskId: task.id };
  await board.update(cards => ({ cards: [reply, ...cards] }));
  const cards = await board.read();
  assert.deepEqual(cards.map(c => c.id), [reply.id, 'original']);
  assert.deepEqual((await tasks.handle({ op: 'read', id: task.id }, cards)).task.cardIds, [reply.id]);
  return ['.local/research-board.json', '.local/frontier/recent.json', '.local/research-tasks/' + task.id + '.json'];
}

async function checkUpgrade(t, before, latest) {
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
    const files = execFileSync('tar', ['-tzf', '-'], { input: archives[version], encoding: 'utf8' })
      .trim().split(/\r?\n/).filter(path => !path.endsWith('/'));
    assert.deepEqual(files.sort(), Object.keys(inventory[version].files).sort());
  }

  const cwd = await mkdtemp(join(tmpdir(), 'classroom-upgrade-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  // Build the actual offline helper with only the target archive available to the site.
  for (const path of ['scripts/website.mjs', 'scripts/lib/common.mjs', 'website', 'classroom/SHA256SUMS', 'LICENSE']) {
    await cp(new URL('../' + path, import.meta.url), join(cwd, path), { recursive: true, dereference: true });
  }
  const release = join(cwd, '.local/classroom-releases', latest);
  await mkdir(release, { recursive: true });
  await writeFile(join(release, `classroom-${latest}.tar.gz`), archives[latest]);
  await run(process.execPath, ['scripts/website.mjs', '--classroom', latest], { cwd });
  const site = join(cwd, '.local/website-preview', latest);
  const dir = join(cwd, 'installation'), archive = join(site, 'classroom.tar.gz');
  const script = join(site, 'upgrade.mjs');
  const guide = await readFile(join(site, 'agent.md'), 'utf8');
  assert.ok(guide.includes(createHash('sha256').update(await readFile(script)).digest('hex')));
  assert.ok(guide.includes(before) && guide.includes(latest));
  await mkdir(dir);
  execFileSync('tar', ['-xzf', '-', '-C', dir], { input: archives[before] });
  const read = (path, base = dir) => readFile(join(base, path), 'utf8');
  const cli = async (op, ...args) => JSON.parse((await run(process.execPath,
    [script, op, '--dir', dir, ...args], { cwd, timeout: 120000 })).stdout);
  const note = '.local/notes.txt';
  await mkdir(join(dir, '.local'));
  await writeFile(join(dir, note), 'before upgrade');
  const personal = ['.local/research-board.json', '.local/user-films/index.json', '.local/user-films/film.txt',
    '.local/experiments/run-00000000-0000-0000-0000-000000000001/stdout.txt'];
  const contents = file => file === '.local/research-board.json'
    ? JSON.stringify({ version: 1, cards: [{ id: 'original', title: 'Original' }] })
    : JSON.stringify({ file });
  for (const file of personal) {
    await mkdir(dirname(join(dir, file)), { recursive: true });
    await writeFile(join(dir, file), contents(file));
  }
  const env = join(dir, '.local/research-envs/plots');
  const links = process.platform === 'win32' ? [] :
    [['python3.11', 'bin/python3'], ['python3', 'bin/python'], ['/usr/bin/python3', 'bin/python3.11'], ['lib', 'lib64']];
  await mkdir(join(env, 'bin'), { recursive: true });
  for (const [dest, link] of links) await symlink(dest, join(env, link));
  const initial = await cli('check');
  assert.equal(initial.status, 'ready');
  assert.equal(initial.version, before);
  assert.equal(initial.latest, latest);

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

  // The research building preview also reported 0.3.0. A newer bridge in
  // an otherwise original install must fail both check and apply.
  const managed = before === classroom ? 'mcp/bridge.mjs' : 'scripts/status.mjs';
  const original = await read(managed);
  const modified = before === classroom
    ? execFileSync('tar', ['-xOzf', archive, managed], { encoding: 'utf8' })
    : original + '// local edit';
  await writeFile(join(dir, managed), modified);
  await assert.rejects(cli('check'), /modified program file/i);
  await refuse(/modified program file/i);
  assert.equal(await read(managed), modified);
  await writeFile(join(dir, managed), original);
  const fake = join(cwd, 'changed.tar.gz');
  const altered = Buffer.from(archives[latest]);
  altered[0] ^= 1;
  await writeFile(fake, altered);
  await refuse(/SHA-256 mismatch/i, fake);
  const conflict = Object.keys(inventory[latest].files).find(file => !Object.hasOwn(inventory[before].files, file));
  if (before === building && latest === bilingual) {
    // 0.4.1 changes the content of existing files only. There is no new path to collide with.
    assert.deepEqual(Object.keys(inventory[latest].files).sort(), Object.keys(inventory[before].files).sort());
  } else {
    assert.ok(conflict, 'Expected a newly managed file to test collisions');
    await mkdir(dirname(join(dir, conflict)), { recursive: true });
    await writeFile(join(dir, conflict), 'personal notes', { flag: 'wx' });
    await assert.rejects(cli('check'), /collides/i);
    await refuse(/collides/i);
    assert.equal(await read(conflict), 'personal notes');
    await rm(join(dir, conflict));
  }
  if (links.length) {
    await symlink('bin/python3', join(env, 'unknown'));
    await refuse(/unsupported link/i);
    await rm(join(env, 'unknown'));
  }

  const upgraded = await apply(archive);
  assert.equal(upgraded.status, 'upgraded');
  assert.equal(upgraded.version, latest);
  for (const file of personal) assert.equal(await read(file), contents(file));
  for (const [dest, link] of links) assert.equal(await readlink(join(env, link)), dest);
  assert.equal(await read(note), 'before upgrade');
  const build = '.local/build/build-record.json', record = await read(build);
  assert.equal(JSON.parse(record).project.version, latest);
  assert.equal((await cli('apply')).status, 'current');
  assert.equal(await read(build), record);

  await writeFile(join(dir, note), 'edited after upgrade');
  await writeFile(join(dir, 'new.md'), 'created after upgrade');
  await writeFile(join(dir, personal.at(-1)), 'new experiment data');
  const added = [building, bilingual].includes(latest) ? await addBuildingWork(dir) : [];
  const newContents = await Promise.all(added.map(file => read(file)));
  const receipt = join(dirname(upgraded.backup), 'upgrade.json');
  if (latest === alpha2) {
    // Backups from the original published helper predate the receipt.
    await rm(receipt);
  } else {
    await assert.rejects(cli('rollback', '--backup', upgraded.backup, '--port', String(Number(port) - 1)),
      /does not match/i);
    const copied = join(cwd, '.classroom-upgrade-mismatch', 'previous');
    await mkdir(dirname(copied));
    await rename(upgraded.backup, copied);
    await assert.rejects(cli('rollback', '--backup', copied, '--port', port), /receipt/i);
    await rename(copied, upgraded.backup);
    assert.equal(await read(note), 'edited after upgrade');
  }
  const rolled = await cli('rollback', '--backup', upgraded.backup, '--port', port);
  assert.equal(rolled.status, 'rolled-back');
  assert.equal(rolled.version, before);
  for (const [dest, link] of links) assert.equal(await readlink(join(env, link)), dest);
  assert.equal((await cli('check')).version, before);
  assert.equal(JSON.parse(await read(build)).project.version, before);
  assert.equal(await read(note), 'edited after upgrade');
  assert.equal(await read('new.md'), 'created after upgrade');
  assert.equal(await read(personal.at(-1)), 'new experiment data');
  assert.equal(await read(note, upgraded.backup), 'before upgrade');
  assert.deepEqual(await Promise.all(added.map(file => read(file))), newContents);
  for (const file of personal) assert.equal(await read(file, upgraded.backup), contents(file));
  if (latest === bilingual) {
    const again = await apply(archive);
    assert.equal(again.status, 'upgraded');
    assert.equal(again.version, latest);
    assert.equal((await cli('check')).version, latest);
    assert.equal(await read(note), 'edited after upgrade');
    assert.equal(await read('new.md'), 'created after upgrade');
    assert.equal(await read(personal.at(-1)), 'new experiment data');
    assert.deepEqual(await Promise.all(added.map(file => read(file))), newContents);
  }
}
