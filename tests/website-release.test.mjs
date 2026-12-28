import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFile, cp, mkdir, mkdtemp, readFile, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';

const run = promisify(execFile);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

test('website reuses a verified classroom release and isolates candidate previews', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'website-release-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  // The website must build without classroom sources, package.json or node_modules.
  for (const path of ['scripts/website.mjs', 'scripts/lib/common.mjs', 'website', 'LICENSE']) {
    await cp(new URL('../' + path, import.meta.url), join(cwd, path), { recursive: true, dereference: true });
  }
  const build = (...args) => run(process.execPath, ['scripts/website.mjs', ...args], { cwd, timeout: 15000 });
  const pin = join(cwd, 'website/classroom.version');
  const ledger = join(cwd, 'classroom/SHA256SUMS');
  const site = join(cwd, '.local/website');
  const download = join(site, 'classroom.tar.gz');
  await mkdir(join(cwd, 'classroom'));
  async function fixture(version) {
    const name = `${version}/classroom-${version}.tar.gz`;
    const path = join(cwd, '.local/classroom-releases', name);
    const bytes = Buffer.from(`TEST FIXTURE ONLY: classroom ${version}\n`);
    await mkdir(join(cwd, '.local/classroom-releases', version), { recursive: true });
    await writeFile(path, bytes);
    await appendFile(ledger, `${sha256(bytes)}  ${name}\n`);
    return { version, path, bytes };
  }
  const current = await fixture('4.2.0');
  const next = await fixture('4.3.0-rc.2');
  const pinned = current.version + '\n';
  await writeFile(pin, pinned);

  async function checkSite(dir, { version, bytes }) {
    assert.deepEqual(await readFile(join(dir, 'classroom.tar.gz')), bytes);
    assert.ok((await readFile(join(dir, 'index.html'), 'utf8')).includes(version));
    const guide = await readFile(join(dir, 'agent.md'), 'utf8');
    assert.ok(guide.includes(version) && guide.includes(sha256(bytes)));
    assert.ok(guide.includes('](./classroom.tar.gz)') && guide.includes('&story=0'));
    assert.equal(guide.includes('github.io/riemann-hypothesis.science/classroom.tar.gz'), dir === site);
  }
  await build();
  await checkSite(site, current);
  // A fixed past timestamp detects rewrites even on coarse filesystems.
  await utimes(download, 1000000000, 1000000000);
  const mtime = (await stat(download)).mtimeMs;
  await appendFile(join(cwd, 'website/index.html'), '\n<!-- edited copy -->\n');
  await build();
  await checkSite(site, current);
  assert.match(await readFile(join(site, 'index.html'), 'utf8'), /edited copy/);
  assert.equal((await stat(download)).mtimeMs, mtime);

  async function snapshot() {
    return Promise.all(['index.html', 'agent.md', 'classroom.tar.gz'].map(async name => {
      const file = join(site, name);
      return [sha256(await readFile(file)), (await stat(file)).mtimeMs];
    }));
  }
  const original = await snapshot();
  await appendFile(join(cwd, 'website/index.html'), '\n<!-- unpublished copy -->\n');
  await build('--classroom', next.version);
  await checkSite(join(cwd, '.local/website-preview', next.version), next);
  assert.equal(await readFile(pin, 'utf8'), pinned);
  assert.deepEqual(await snapshot(), original);

  async function rejectBuild() {
    await assert.rejects(build(), error => Number.isInteger(error.code) && error.code > 0);
    assert.deepEqual(await snapshot(), original);
  }
  for (const invalid of ['^' + pinned, pinned + next.version + '\n']) {
    await writeFile(pin, invalid);
    await rejectBuild();
  }
  await writeFile(pin, pinned);
  const records = await readFile(ledger, 'utf8');
  for (const invalid of ['', records + records]) {
    await writeFile(ledger, invalid);
    await rejectBuild();
  }
  await writeFile(ledger, records);
  const altered = Buffer.from(current.bytes);
  altered[0] ^= 1;
  await writeFile(current.path, altered);
  await rejectBuild();
  await rm(current.path);
  await rejectBuild();

  // An explicit version change, including a rollback, updates all three public files together.
  await writeFile(pin, next.version + '\n');
  await build();
  await checkSite(site, next);
  await writeFile(current.path, current.bytes);
  await writeFile(pin, pinned);
  await build();
  await checkSite(site, current);
});
