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
    const html = await readFile(join(dir, 'index.html'), 'utf8');
    assert.ok(html.includes(version));
    assert.ok(html.includes(`href="./classroom.tar.gz" download="classroom-${version}.tar.gz"`));
    const guide = await readFile(join(dir, 'agent.md'), 'utf8');
    const entry = JSON.parse(html.match(/<script type="application\/json" id="agent-entry">([\s\S]+?)<\/script>/)[1]);
    assert.equal(entry.guide, './agent.md');
    assert.equal(entry.setupRequiresConsent, true);
    assert.deepEqual(entry.languagePriority, ['explicitUserPreference', 'latestUserText', 'sharedUrl.lang', 'default']);
    assert.equal(entry.default, 'en');
    assert.deepEqual(entry.confirmationExamples, {yes: 'en', 好: 'zh-CN'});
    for (const lang of ['en', 'zh-CN']) {
      assert.ok(html.includes(`data-link-lang="${lang}"`));
      assert.ok(html.includes(`hreflang="${lang}" href="./?lang=${lang}"`));
      assert.ok(guide.includes('> ' + entry.invitation[lang]));
    }
    assert.ok(html.includes('<p>' + entry.invitation.en + '</p>'));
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

  // A new inventory cannot enable a route for any other target, even on rollback.
  const versions = ['0.2.0-alpha.1', '0.2.0-alpha.2', '0.2.0-alpha.3', '0.3.0', '0.4.0', '0.4.1'];
  const inventoryPath = join(cwd, 'website/upgrade-releases.json');
  const inventory = {};
  for (const version of versions) {
    const {bytes} = await fixture(version);
    inventory[version] = { sha256: sha256(bytes), files: { 'package.json': sha256(version) } };
  }
  await writeFile(inventoryPath, JSON.stringify(inventory));
  async function checkUpgrade(dir, selected) {
    const html = await readFile(join(dir, 'index.html'), 'utf8');
    const guide = await readFile(join(dir, 'agent.md'), 'utf8');
    const script = join(dir, 'upgrade.mjs');
    assert.equal(html.includes('id="copy-upgrade"'), selected.length > 0);
    assert.equal(guide.includes('](./upgrade.mjs)'), selected.length > 0);
    assert.doesNotMatch(guide, /\{\{UPGRADE_/);
    if (!selected.length) return assert.rejects(readFile(script), {code:'ENOENT'});
    const code = await readFile(script, 'utf8');
    assert.ok(guide.includes(sha256(code)));
    for (const version of versions) {
      assert.equal(guide.includes(version), selected.includes(version));
      assert.equal(code.includes(inventory[version].sha256), selected.includes(version));
    }
  }
  await writeFile(pin, '0.4.1\n');
  await build();
  await checkUpgrade(site, versions);
  await build('--classroom', '0.4.0');
  await checkUpgrade(join(cwd, '.local/website-preview', '0.4.0'), versions.slice(0, 5));
  await build('--classroom', '0.3.0');
  await checkUpgrade(join(cwd, '.local/website-preview', '0.3.0'), versions.slice(0, 4));
  await build('--classroom', versions[2]);
  await checkUpgrade(join(cwd, '.local/website-preview', versions[2]), []);
  await checkUpgrade(site, versions);
  const prior = await snapshot();
  const invalid = structuredClone(inventory);
  invalid['0.3.0'].sha256 = '0'.repeat(64);
  await writeFile(inventoryPath, JSON.stringify(invalid));
  await assert.rejects(build(), /Unrecognized upgrade inventory/);
  assert.deepEqual(await snapshot(), prior);
  await checkUpgrade(site, versions);
  // A rollback must also replace the helper, removing the newer release.
  await writeFile(inventoryPath, JSON.stringify(inventory));
  await writeFile(pin, '0.3.0\n');
  await build();
  await checkUpgrade(site, versions.slice(0, 4));
  await writeFile(pin, versions[1] + '\n');
  await build();
  await checkUpgrade(site, versions.slice(0, 2));
  await writeFile(pin, versions[2] + '\n');
  await build();
  await checkUpgrade(site, []);
});

test('each tour uses its own recording and captions on one shared chapter timeline', async () => {
  const asset = name => readFile(new URL('../website/assets/' + name, import.meta.url));
  const editions = await Promise.all(['en', 'zh-CN'].map(async lang => {
    const base = 'tour-041.' + lang;
    const movie = await asset(base + '.mp4');
    const vtt = String(await asset(base + '.vtt')).replaceAll('\r\n', '\n');
    const [header, ...cues] = vtt.trim().split(/\n\n+/);
    assert.equal(header, 'WEBVTT');
    assert.equal(cues.length, 19);
    assert(movie.includes(Buffer.from('tx3g')), 'MP4 needs an offline subtitle track');
    const timing = cues.map(cue => {
      const [time, ...lines] = cue.split('\n');
      assert.match(time, /^\d\d:\d\d\.\d{3} --> \d\d:\d\d\.\d{3}$/);
      const text = lines.join('\n');
      assert.equal(/\p{Script=Han}/u.test(text), lang === 'zh-CN');
      assert(text && movie.includes(Buffer.from(text)), 'MP4 subtitle differs from WebVTT at ' + time);
      return time;
    });
    const localized = await Promise.all(['observatory', 'classroom'].flatMap(scene =>
      ['webp', 'mp4'].map(async ext => sha256(await asset(scene + (lang === 'en' ? '.' : '.zh-CN.') + ext)))));
    return { timing, hashes: [sha256(movie), ...localized] };
  }));
  assert.deepEqual(editions[0].timing, editions[1].timing);
  editions[0].hashes.forEach((digest, index) => assert.notEqual(digest, editions[1].hashes[index]));
});
