import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFile, lstat, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import test from 'node:test';
import { Header } from 'tar';
import { checkRelease, stageRelease } from '../scripts/lib/release.mjs';
import { loadProject } from '../scripts/lib/project.mjs';
import { draftArguments, publishArguments, resolveRemoteTag } from '../scripts/lib/github.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SOURCE = 'a'.repeat(40);
const OTHER_COMMIT = 'b'.repeat(40);
const baseline = JSON.parse(await readFile(new URL('../upstream/baseline.json', import.meta.url), 'utf8'));
const originalProject = JSON.parse(await readFile(new URL('../science-project.json', import.meta.url), 'utf8'));
const template = JSON.parse(await readFile(new URL('../benchmark/run.template.json', import.meta.url), 'utf8'));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));

test('archive version changes leave the classroom and dependency lock untouched', async () => {
  const root = await mkdtemp(join(tmpdir(), 'archived-version-'));
  try {
    await mkdir(join(root, 'scripts/lib'), { recursive: true });
    await mkdir(join(root, 'upstream'));
    const files = ['scripts/lib/common.mjs', 'scripts/version.mjs', 'upstream/baseline.json', 'science-project.json', 'package.json', 'package-lock.json'];
    for (const file of files) await writeFile(join(root, file), await readFile(join(ROOT, file)));
    const run = spawnSync(process.execPath, ['scripts/version.mjs', '0.0.1-test.1'], { cwd: root, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual((await loadProject(root)).project, { ...originalProject, version: '0.0.1-test.1' });
    for (const file of ['package.json', 'package-lock.json']) {
      assert.deepEqual(await readFile(join(root, file)), await readFile(join(ROOT, file)));
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

// Synthetic records below exist ONLY in temporary test directories. They are
// intentionally incomplete scientific records, not an app export or an example
// for researchers. A synthetic "pass" exercises a gate, never a research claim.
function syntheticContainer({ replayFilm = false } = {}) {
  const records = { schemaVersion: 1, tables: { ArtifactVersion: [], UploadVersion: [] } };
  const payloads = new Map([
    ['session.json', json({ version: 2, session: { id: 'test-session', projectId: 'test-project', messages: [] } })],
    ['README.md', Buffer.from('SYNTHETIC UNIT TEST ONLY. Not a native research export.\n')]
  ]);
  const inventory = [
    { path: 'session.json', kind: 'session' },
    { path: 'records.json', kind: 'records' },
    { path: 'README.md', kind: 'readme' }
  ];
  if (replayFilm) {
    const film = {
      id: 'synthetic-film',
      playerStorageKey: 'artifacts/test-project/test-session/.operation-replay-films/synthetic-film/player.html',
      sourceStorageKey: 'artifacts/test-project/test-session/.operation-replay-films/synthetic-film/sources.zip'
    };
    records.operationReplayFilms = { schemaVersion: 1, films: [film] };
    for (const [index, storageKey] of [film.playerStorageKey, film.sourceStorageKey].entries()) {
      const bytes = Buffer.from(`Synthetic opaque film payload ${index}; not playable.`);
      const path = `objects/${hash(bytes)}`;
      payloads.set(path, bytes);
      inventory.push({ path, kind: 'file', storageKey });
    }
  }
  payloads.set('records.json', json(records));
  for (const entry of inventory) {
    entry.checksum = hash(payloads.get(entry.path));
    entry.sizeBytes = payloads.get(entry.path).length;
  }
  const manifest = {
    format: 'open-science-session', schemaVersion: 1, createdAt: 1796176800000,
    requiredFeatures: [],
    source: { projectId: 'test-project', sessionId: 'test-session', projectName: 'Synthetic test', title: 'Not a real research session' },
    inventory, excludedFiles: [], omissions: []
  };
  const entries = [['manifest.json', json(manifest)], ...payloads];
  const blocks = entries.flatMap(([path, bytes]) => {
    const header = new Header({ path, type: 'File', mode: 0o644, size: bytes.length });
    const block = Buffer.alloc(512);
    assert.equal(header.encode(block), false);
    return [block, bytes, Buffer.alloc((512 - bytes.length % 512) % 512)];
  });
  return gzipSync(Buffer.concat([...blocks, Buffer.alloc(1024)]));
}

async function candidate(t, { replayFilm = false, filmStatus = 'not-applicable' } = {}) {
  const directory = await mkdtemp(join(tmpdir(), 'science-release-unit-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const bytes = syntheticContainer({ replayFilm });
  const file = join(directory, 'synthetic-only.science');
  const reportDirectory = join(directory, 'run');
  await mkdir(join(reportDirectory, 'evidence'), { recursive: true });
  await writeFile(file, bytes);
  await writeFile(join(reportDirectory, 'evidence', 'synthetic.txt'), 'SYNTHETIC UNIT TEST EVIDENCE. No app or mathematical check was run.\n');
  const report = structuredClone(template);
  Object.assign(report, {
    sourceCommit: SOURCE,
    package: { sha256: hash(bytes) },
    openScience: { version: '1.4.5', commit: baseline.commit },
    environment: { os: 'Synthetic unit-test environment', arch: 'test' },
    operator: 'SYNTHETIC TEST ONLY',
    executedAt: new Date().toISOString()
  });
  for (const check of report.checks) {
    check.status = check.id === 'film' ? filmStatus : 'pass';
    check.evidence = check.status === 'pass' ? ['evidence/synthetic.txt'] : [];
    check.notes = 'Synthetic gate fixture, not an actual research or desktop run.';
  }
  const evidenceFile = join(reportDirectory, 'report.json');
  const notesFile = join(directory, 'notes.md');
  await writeFile(evidenceFile, json(report));
  await writeFile(notesFile, 'Synthetic unit-test release. Do not distribute as research.\n');
  const project = { ...structuredClone(originalProject), stage: 'candidate', version: '0.2.0' };
  const options = {
    project, baseline, sourceCommit: SOURCE, file, evidenceFile, notesFile,
    directory: join(directory, 'release # [case]')
  };
  return { directory, bytes, report, reportDirectory, options, saveReport: () => writeFile(evidenceFile, json(report)) };
}

// Recompute independently, so semantic corruption tests cannot pass merely by
// provoking a superficial checksum failure in the system under test.
async function refreshReleaseHashes(directory) {
  const manifestPath = join(directory, 'release-manifest.json');
  const manifest = await readJson(manifestPath);
  for (const asset of manifest.assets) {
    const bytes = await readFile(join(directory, asset.name));
    asset.sha256 = hash(bytes);
    asset.sizeBytes = bytes.length;
  }
  await writeFile(manifestPath, json(manifest));
  const rows = [...manifest.assets.map(({ name, sha256 }) => [name, sha256]), ['release-manifest.json', hash(await readFile(manifestPath))]];
  await writeFile(join(directory, 'SHA256SUMS'), rows.sort(([a], [b]) => a.localeCompare(b)).map(([name, sha]) => `${sha}  ${name}\n`).join(''));
}

test('stages exact package bytes, flattens evidence, and independently verifies every attachment hash', async (t) => {
  const fx = await candidate(t);
  const staged = await stageRelease(fx.options);
  const checked = await checkRelease(staged.directory, { baseline, expectedCommit: SOURCE });
  assert.equal(checked.status, 'passed');
  assert.equal(checked.manifest.sourceCommit, SOURCE);
  assert.deepEqual(await readFile(join(staged.directory, staged.manifest.package.filename)), fx.bytes);
  assert.deepEqual(await readFile(fx.options.file), fx.bytes);
  assert.deepEqual(checked.files, (await readdir(staged.directory)).sort());
  const evidence = checked.manifest.assets.filter((asset) => asset.role === 'evidence');
  assert.equal(evidence.length, 1);
  assert.match(evidence[0].name, /^evidence-\d{4}\.txt$/);
  const report = await readJson(join(staged.directory, 'benchmark-report.json'));
  assert.ok(report.checks.filter((check) => check.status === 'pass').every((check) => check.evidence.length === 1 && check.evidence[0] === evidence[0].name));
  for (const asset of checked.manifest.assets) {
    const bytes = await readFile(join(staged.directory, asset.name));
    assert.equal(hash(bytes), asset.sha256, asset.name);
    assert.equal(bytes.length, asset.sizeBytes, asset.name);
  }
  assert.equal(checked.inspection.checks.nativeImportVerified, false);
  assert.equal(checked.inspection.checks.scientificValidityVerified, false);
});

test('staging refuses a bootstrap project and never overwrites an existing release directory', async (t) => {
  const fx = await candidate(t);
  await assert.rejects(stageRelease({ ...fx.options, project: { ...fx.options.project, stage: 'bootstrap' } }), /bootstrap/);
  await assert.rejects(lstat(fx.options.directory), { code: 'ENOENT' });
  await stageRelease(fx.options);
  const original = await readFile(join(fx.options.directory, 'release-manifest.json'));
  await assert.rejects(stageRelease(fx.options), /already exists/);
  assert.deepEqual(await readFile(join(fx.options.directory, 'release-manifest.json')), original);
});

test('the supplied tag commit must match the packaged source commit', async (t) => {
  const fx = await candidate(t);
  await stageRelease(fx.options);
  await assert.rejects(checkRelease(fx.options.directory, { baseline, expectedCommit: OTHER_COMMIT }), /Tag commit/);
});

for (const mutation of ['modified', 'missing', 'extra', 'checksum-list']) {
  test(`release verification rejects ${mutation} attachments`, async (t) => {
    const fx = await candidate(t);
    await stageRelease(fx.options);
    const out = fx.options.directory;
    if (mutation === 'modified') await appendFile(join(out, 'release-notes.md'), 'changed');
    if (mutation === 'missing') await rm(join(out, 'benchmark-report.json'));
    if (mutation === 'extra') await writeFile(join(out, 'unexpected.mjs'), 'throw new Error("must never execute this attachment")');
    if (mutation === 'checksum-list') await writeFile(join(out, 'SHA256SUMS'), `${'0'.repeat(64)}  release-notes.md\n`);
    await assert.rejects(checkRelease(out, { baseline, expectedCommit: SOURCE }), /checksum|SHA256SUMS|attachment set/i);
  });
}

test('a resealed inspection cannot falsely claim scientific or native verification', async (t) => {
  const fx = await candidate(t);
  await stageRelease(fx.options);
  const inspectionPath = join(fx.options.directory, 'package-inspection.json');
  const inspection = await readJson(inspectionPath);
  inspection.checks.nativeImportVerified = true;
  inspection.checks.scientificValidityVerified = true;
  await writeFile(inspectionPath, json(inspection));
  await refreshReleaseHashes(fx.options.directory);
  await assert.rejects(checkRelease(fx.options.directory, { baseline, expectedCommit: SOURCE }), /inspection/i);
});

test('required lifecycle checks reject not-run, failed, and evidence-free results', async (t) => {
  const fx = await candidate(t);
  const check = fx.report.checks.find((item) => item.id === 'continue');
  for (const status of ['not-run', 'fail', 'blocked']) {
    check.status = status;
    await fx.saveReport();
    await assert.rejects(stageRelease(fx.options), /not passed|unresolved/);
  }
  check.status = 'pass';
  check.evidence = [];
  await fx.saveReport();
  await assert.rejects(stageRelease(fx.options), /evidence file/);
});

test('benchmark evidence remains bound to the exact package, source commit, and baseline', async (t) => {
  const fx = await candidate(t);
  const original = structuredClone(fx.report);
  for (const field of ['package', 'sourceCommit', 'baseline']) {
    Object.assign(fx.report, structuredClone(original));
    if (field === 'package') fx.report.package.sha256 = '0'.repeat(64);
    if (field === 'sourceCommit') fx.report.sourceCommit = OTHER_COMMIT;
    if (field === 'baseline') fx.report.openScience.version = '1.4.1';
    await fx.saveReport();
    await assert.rejects(stageRelease(fx.options), /exact .science bytes|sourceCommit|baseline/);
  }
});

test('evidence cannot escape its report directory through relative or absolute paths', async (t) => {
  const fx = await candidate(t);
  const check = fx.report.checks.find((item) => item.id === 'continue');
  const outside = join(fx.directory, 'outside.txt');
  await writeFile(outside, 'This file is outside the evidence scope.');
  for (const path of ['../outside.txt', outside, 'evidence/../../outside.txt', 'C:\\outside.txt']) {
    check.evidence = [path];
    await fx.saveReport();
    await assert.rejects(stageRelease(fx.options), /evidence path|relative slash-separated|escapes/i);
  }
});

test('symlink evidence cannot read a file outside the report directory', async (t) => {
  if (process.platform === 'win32') { t.skip('Creating symlinks may require Windows privileges.'); return; }
  const fx = await candidate(t);
  const outside = join(fx.directory, 'outside.txt');
  await writeFile(outside, 'Not allowed as scoped evidence.');
  await symlink(outside, join(fx.reportDirectory, 'evidence', 'link.txt'));
  fx.report.checks.find((item) => item.id === 'continue').evidence = ['evidence/link.txt'];
  await fx.saveReport();
  await assert.rejects(stageRelease(fx.options), /escapes|regular file/);
});

test('an attached film requires its own passing evidence before staging', async (t) => {
  const fx = await candidate(t);
  const film = join(fx.directory, 'synthetic-film.html');
  await writeFile(film, '<!doctype html><title>SYNTHETIC TEST ONLY</title>');
  const options = { ...fx.options, films: [{ name: 'research-film.html', path: film }] };
  await assert.rejects(stageRelease(options), /film/);
  Object.assign(fx.report.checks.find((item) => item.id === 'film'), { status: 'pass', evidence: ['evidence/synthetic.txt'] });
  await fx.saveReport();
  await stageRelease(options);
  const checked = await checkRelease(options.directory, { baseline, expectedCommit: SOURCE });
  assert.ok(checked.requiredChecks.includes('film'));
});

test('an operation-replay-only package also requires film evidence without the explanation feature', async (t) => {
  const fx = await candidate(t, { replayFilm: true });
  await assert.rejects(stageRelease(fx.options), /film/);
  Object.assign(fx.report.checks.find((item) => item.id === 'film'), { status: 'pass', evidence: ['evidence/synthetic.txt'] });
  await fx.saveReport();
  await stageRelease(fx.options);
  const checked = await checkRelease(fx.options.directory, { baseline, expectedCommit: SOURCE });
  assert.equal(checked.inspection.hasResearchFilms, true);
  assert.equal(checked.inspection.requiredFeatures.includes('research-film'), false);
  assert.ok(checked.requiredChecks.includes('film'));
});

test('a release without film records must explicitly mark film not-applicable', async (t) => {
  const fx = await candidate(t, { filmStatus: 'not-run' });
  await assert.rejects(stageRelease(fx.options), /not-applicable/);
});

test('draft and publish default to offline dry runs, even in paths containing gh label/glob syntax', async (t) => {
  const fx = await candidate(t);
  await stageRelease(fx.options);
  const env = { ...process.env };
  for (const name of Object.keys(env)) if (/^(PATH|GH_TOKEN|GITHUB_TOKEN|GH_ENTERPRISE_TOKEN)$/i.test(name)) delete env[name];
  env.PATH = '';
  for (const action of ['draft', 'publish']) {
    const result = spawnSync(process.execPath, [join(ROOT, 'scripts', 'release.mjs'), action, '--dir', fx.options.directory], {
      cwd: ROOT, env, shell: false, encoding: 'utf8', timeout: 15_000
    });
    assert.equal(result.status, 0, result.stderr);
    const output = JSON.parse(result.stdout);
    assert.equal(output.mode, 'dry-run');
    assert.equal(output.writesPerformed, false);
    if (action === 'draft') {
      assert.equal(output.cwd, fx.options.directory);
      const assets = output.args.slice(3, output.args.indexOf('--repo'));
      assert.ok(assets.length > 0 && assets.every((arg) => /^\.\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(arg)));
      assert.ok(output.args.includes('--verify-tag') && output.args.includes('--draft'));
      assert.ok(output.args.every((arg) => !arg.includes(fx.options.directory)));
    }
  }
});

test('GitHub command builders require existing tags and do not request asset overwrite or deletion', () => {
  const manifest = { project: originalProject.id, repository: originalProject.repository, version: '0.2.0', tag: 'v0.2.0' };
  const draft = draftArguments(manifest, ['release-manifest.json', 'release-notes.md'], '/tmp/review#label[pattern]');
  assert.ok(draft.includes('--verify-tag') && draft.includes('--draft'));
  assert.equal(draft[draft.indexOf('--notes-file') + 1], './release-notes.md');
  assert.ok(draft.includes('./release-manifest.json'));
  assert.ok(draft.every((arg) => !arg.includes('#') && !arg.includes('[pattern]')));
  const publish = publishArguments(manifest);
  assert.deepEqual(publish.slice(0, 3), ['release', 'edit', manifest.tag]);
  assert.ok(publish.includes('--draft=false'));
  assert.ok([...draft, ...publish].every((arg) => !['--clobber', '--cleanup-tag', 'delete', 'delete-asset'].includes(arg)));
  const prerelease = publishArguments({ ...manifest, version: '0.2.0-rc.1', tag: 'v0.2.0-rc.1' });
  assert.ok(prerelease.includes('--prerelease=true') && prerelease.includes('--latest=false'));
});

test('remote tag resolution binds annotated and lightweight tags to full commits', () => {
  const calls = [];
  const command = (args) => {
    calls.push(args);
    return JSON.stringify(args[1].includes('/git/ref/') ? { object: { type: 'tag', sha: OTHER_COMMIT } } : { object: { type: 'commit', sha: SOURCE } });
  };
  assert.equal(resolveRemoteTag(originalProject.repository, 'v0.2.0', command), SOURCE);
  assert.ok(calls.every((args) => args[0] === 'api'));
  assert.equal(resolveRemoteTag(originalProject.repository, 'v0.2.0', () => JSON.stringify({ object: { type: 'commit', sha: SOURCE } })), SOURCE);
  assert.throws(() => resolveRemoteTag(originalProject.repository, 'v0.2.0', () => JSON.stringify({ object: { type: 'tree', sha: SOURCE } })), /commit/);
  assert.throws(() => resolveRemoteTag(originalProject.repository, 'v0.2.0', () => JSON.stringify({ object: { type: 'tag', sha: OTHER_COMMIT } })), /cyclic/);
});
