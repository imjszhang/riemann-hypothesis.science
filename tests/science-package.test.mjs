import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { Header, Pax } from 'tar';
import { inspectSciencePackage } from '../scripts/lib/science-package.mjs';

// These deliberately incomplete research records exist only in temporary test
// files. They test container rejection, and are NEVER a native export/example.
const baseline = JSON.parse(await readFile(new URL('../upstream/baseline.json', import.meta.url), 'utf8'));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const json = (value) => Buffer.from(JSON.stringify(value));
const OBJECT = `objects/${'a'.repeat(64)}`; // Intentionally not sha256('data').
const OTHER = `objects/${'b'.repeat(64)}`;
const CRATE = 'ro-crate-metadata.json';

function fixture({ dedupe = false, roCrate = false, mutateManifest, mutateDocuments } = {}) {
  const documents = new Map([
    ['session.json', { version: 2, session: { id: 'session-1', projectId: 'project-1', messages: [] } }],
    ['records.json', { schemaVersion: 1, tables: { ArtifactVersion: [], UploadVersion: [] } }]
  ]);
  const payloads = new Map([
    ['README.md', Buffer.from('SYNTHETIC TEST ONLY — not a native research package.\n')],
    [OBJECT, Buffer.from('data')]
  ]);
  const inventory = [
    { path: 'session.json', kind: 'session' },
    { path: 'records.json', kind: 'records' },
    { path: 'README.md', kind: 'readme' },
    { path: OBJECT, kind: 'file', storageKey: 'uploads/project-1/session-1/input/content' }
  ];
  const manifest = {
    format: 'open-science-session', schemaVersion: 1, createdAt: 1796176800000,
    requiredFeatures: [],
    source: { projectId: 'project-1', sessionId: 'session-1', projectName: 'Test', title: 'Test only' },
    inventory, excludedFiles: [], omissions: []
  };
  if (dedupe) {
    manifest.requiredFeatures.push('content-dedupe');
    inventory.push({ path: OBJECT, kind: 'notebook', storageKey: 'notebooks/project-1/session-1/data/input.txt' });
  }
  for (const [name, value] of documents) payloads.set(name, json(value));
  for (const item of inventory) {
    item.checksum = hash(payloads.get(item.path));
    item.sizeBytes = payloads.get(item.path).length;
  }
  if (roCrate) {
    manifest.requiredFeatures.push('ro-crate');
    const uniqueFiles = [...new Map(inventory.map((item) => [item.path, item])).values()];
    documents.set(CRATE, {
      '@context': 'https://w3id.org/ro/crate/1.1/context',
      '@graph': [
        { '@id': CRATE, '@type': 'CreativeWork', about: { '@id': './' }, conformsTo: { '@id': 'https://w3id.org/ro/crate/1.1' } },
        { '@id': './', '@type': 'Dataset', name: 'Test', description: 'Synthetic test', datePublished: '2026-12-02', license: 'Test only', hasPart: uniqueFiles.map((item) => ({ '@id': item.path })) },
        ...uniqueFiles.map((item) => ({ '@id': item.path, '@type': 'File', sha256: item.checksum, contentSize: String(item.sizeBytes) }))
      ]
    });
  }
  mutateDocuments?.(documents, manifest);
  for (const [name, value] of documents) payloads.set(name, json(value));
  // Keep the container checksums consistent after mutating semantic documents.
  for (const item of inventory) {
    item.checksum = hash(payloads.get(item.path));
    item.sizeBytes = payloads.get(item.path).length;
  }
  if (roCrate) inventory.push({ path: CRATE, kind: 'metadata', checksum: hash(payloads.get(CRATE)), sizeBytes: payloads.get(CRATE).length });
  mutateManifest?.(manifest);
  return { manifest, payloads };
}

function encodeEntry({ name, bytes = Buffer.alloc(0), type = 'File', linkpath, declaredSize }) {
  const header = new Header({ path: name, size: declaredSize ?? bytes.length, type, linkpath, mode: 0o644 });
  const block = Buffer.alloc(512);
  assert.equal(header.encode(block), false, 'test header unexpectedly needs PAX');
  return Buffer.concat([block, bytes, Buffer.alloc((512 - bytes.length % 512) % 512)]);
}

function archive(fx = fixture(), { mutateEntries, gzip = true, endBlocks = 2, transformTar } = {}) {
  let entries = [{ name: 'manifest.json', bytes: json(fx.manifest) }, ...[...fx.payloads].map(([name, bytes]) => ({ name, bytes }))];
  entries = mutateEntries?.(entries) ?? entries;
  let bytes = Buffer.concat([...entries.map(encodeEntry), Buffer.alloc(512 * endBlocks)]);
  bytes = transformTar?.(bytes) ?? bytes;
  return gzip ? gzipSync(bytes) : bytes;
}

async function withFile(bytes, callback) {
  const directory = await mkdtemp(join(tmpdir(), 'science-container-test-'));
  const path = join(directory, 'synthetic-test-only.science');
  try {
    await writeFile(path, bytes);
    return await callback(path, directory);
  } finally { await rm(directory, { recursive: true, force: true }); }
}

const inspect = (bytes, options) => withFile(bytes, (path) => inspectSciencePackage(path, { baseline, ...options }));
const rejects = (bytes, pattern = /./, options) => assert.rejects(inspect(bytes, options), pattern);

test('streams a valid opaque-object container, computes SHA, and never claims native verification', async () => {
  const bytes = archive();
  await withFile(bytes, async (path) => {
    const result = await inspectSciencePackage(path, { baseline });
    assert.equal(result.sha256, hash(bytes));
    assert.equal(result.sizeBytes, bytes.length);
    assert.equal(result.inventoryCount, 4);
    assert.equal(result.payloadCount, 4);
    assert.deepEqual(result.source, { projectId: 'project-1', sessionId: 'session-1' });
    assert.equal(result.checks.containerIntegrity, true);
    assert.equal(result.checks.nativeImportVerified, false);
    assert.equal(result.checks.fullUpstreamSchemaVerified, false);
    assert.equal(result.checks.scientificValidityVerified, false);
    assert.deepEqual(await readFile(path), bytes);
  });
});

test('reads the default pinned baseline and uncompressed native-compatible tar envelope', async () => {
  await withFile(archive(fixture(), { gzip: false }), async (path) => {
    assert.equal((await inspectSciencePackage(path)).format, baseline.packageFormat);
  });
});

test('accepts one optional objects/ directory and safe native PAX path/size metadata', async () => {
  const plain = archive(fixture(), { gzip: false, mutateEntries: (entries) => [{ name: 'objects/', type: 'Directory' }, ...entries] });
  const pax = Buffer.from(new Pax({ path: 'manifest.json', size: json(fixture().manifest).length }).encode());
  // Insert PAX immediately before the manifest, after objects/.
  const bytes = Buffer.concat([plain.subarray(0, 512), pax, plain.subarray(512)]);
  assert.equal((await inspect(gzipSync(bytes))).checks.tarStructure, true);
});

test('valid dedupe shares physical bytes across distinct logical storage keys', async () => {
  const result = await inspect(archive(fixture({ dedupe: true })));
  assert.equal(result.inventoryCount, 5);
  assert.equal(result.payloadCount, 4);
});

test('RO-Crate declaration, reachability, hash and size agree with the inventory', async () => {
  const result = await inspect(archive(fixture({ roCrate: true, dedupe: true })));
  assert.equal(result.checks.roCrate, 'checked-file-identity-subset');
});

test('RO-Crate cross-check accepts native decimal-string record sizes', async () => {
  const fx = fixture({ roCrate: true, mutateDocuments: (docs, manifest) => {
    const input = manifest.inventory.find((entry) => entry.path === OBJECT);
    docs.get('records.json').tables.UploadVersion.push({ id: 'upload-version', contentStorageKey: input.storageKey, checksum: input.checksum, sizeBytes: String(input.sizeBytes) });
    // Updating records changes its bytes; align the crate File entity too.
    const bytes = json(docs.get('records.json'));
    const entity = docs.get(CRATE)['@graph'].find((value) => value['@id'] === 'records.json');
    entity.sha256 = hash(bytes);
    entity.contentSize = String(bytes.length);
  } });
  assert.equal((await inspect(archive(fx))).checks.roCrate, 'checked-file-identity-subset');
});

test('detects operation-replay-only films without requiring the explanation feature flag', async () => {
  const fx = fixture();
  const film = { id: 'film-1', playerStorageKey: 'artifacts/project-1/session-1/.operation-replay-films/film-1/player.html', sourceStorageKey: 'artifacts/project-1/session-1/.operation-replay-films/film-1/sources.zip' };
  const records = JSON.parse(fx.payloads.get('records.json'));
  records.operationReplayFilms = { schemaVersion: 1, films: [film] };
  fx.payloads.set('records.json', json(records));
  const recordEntry = fx.manifest.inventory.find((entry) => entry.path === 'records.json');
  recordEntry.sizeBytes = fx.payloads.get('records.json').length;
  recordEntry.checksum = hash(fx.payloads.get('records.json'));
  for (const [index, key] of [film.playerStorageKey, film.sourceStorageKey].entries()) {
    const path = `objects/${String(index + 4).repeat(64)}`;
    const bytes = Buffer.from('opaque synthetic film payload');
    fx.payloads.set(path, bytes);
    fx.manifest.inventory.push({ path, kind: 'file', storageKey: key, sizeBytes: bytes.length, checksum: hash(bytes) });
  }
  const result = await inspect(archive(fx));
  assert.equal(result.hasResearchFilms, true);
  assert.equal(result.researchFilmCount, 1);
  assert.equal(result.requiredFeatures.includes('research-film'), false);
  fx.manifest.inventory = fx.manifest.inventory.filter((entry) => entry.storageKey !== film.playerStorageKey);
  fx.payloads.delete(`objects/${'4'.repeat(64)}`);
  await rejects(archive(fx), /Film record/);
});

for (const [name, mutation] of [
  ['unknown feature', (m) => m.requiredFeatures.push('future-feature-v9')],
  ['duplicate feature', (m) => m.requiredFeatures.push('content-dedupe', 'content-dedupe')],
  ['null feature list', (m) => { m.requiredFeatures = null; }],
  ['null excludedFiles', (m) => { m.excludedFiles = null; }],
  ['future schema', (m) => { m.schemaVersion = 2; }],
  ['wrong format', (m) => { m.format = 'some-project-zip'; }],
  ['extra manifest key', (m) => { m.sessions = []; }],
  ['missing README', (m) => { m.inventory = m.inventory.filter((x) => x.path !== 'README.md'); }],
  ['unsafe storageKey', (m) => { m.inventory[3].storageKey = 'uploads/../secret'; }],
  ['absolute storageKey', (m) => { m.inventory[3].storageKey = '/etc/passwd'; }],
  ['Windows storageKey', (m) => { m.inventory[3].storageKey = 'C:\\secret'; }],
  ['wrong top-level kind', (m) => { m.inventory[0].kind = 'file'; }],
  ['missing source Session', (m) => { delete m.source.sessionId; }],
  ['numeric source Session', (m) => { m.source.sessionId = 1; }],
  ['RO-Crate flag without metadata', (m) => { m.requiredFeatures.push('ro-crate'); }],
  ['bad size', (m) => { m.inventory[3].sizeBytes = -1; }],
  ['inventoried manifest', (m) => { m.inventory.push({ path: 'manifest.json', sizeBytes: 0, checksum: '0'.repeat(64), kind: 'metadata' }); }]
]) {
  test(`rejects manifest ${name}`, () => rejects(archive(fixture({ mutateManifest: mutation }))));
}

for (const feature of ['attachment', 'attachment-introduction-html-v1', 'scene-video-film']) {
  test(`reports v1.4.5 feature ${feature} as not covered by this preflight`, () =>
    rejects(archive(fixture({ mutateManifest: (m) => m.requiredFeatures.push(feature) })), /not yet covered by this preflight/));
}

test('rejects dedupe without declaration, duplicate storage keys, or conflicting aliases', async () => {
  await rejects(archive(fixture({ dedupe: true, mutateManifest: (m) => { m.requiredFeatures = []; } })), /dedupe/);
  await rejects(archive(fixture({ dedupe: true, mutateManifest: (m) => { m.inventory[4].storageKey = m.inventory[3].storageKey; } })), /storageKey/);
  await rejects(archive(fixture({ dedupe: true, mutateManifest: (m) => { m.inventory[4].checksum = '0'.repeat(64); } })), /dedupe/);
});

test('rejects corrupted, missing, undeclared and physically duplicated payloads', async () => {
  await rejects(archive(fixture(), { mutateEntries: (es) => es.map((e) => e.name === OBJECT ? { ...e, bytes: Buffer.from('evil') } : e) }), /corrupt/);
  await rejects(archive(fixture(), { mutateEntries: (es) => es.filter((e) => e.name !== OBJECT) }), /Missing/);
  await rejects(archive(fixture(), { mutateEntries: (es) => [...es, { name: OTHER, bytes: Buffer.from('extra') }] }), /Undeclared/);
  await rejects(archive(fixture(), { mutateEntries: (es) => [...es, es[1]] }), /Duplicate physical/);
});

for (const [name, entry] of [
  ['traversal', { name: '../escape' }],
  ['absolute path', { name: '/etc/passwd' }],
  ['backslash path', { name: 'objects\\evil' }],
  ['symlink', { name: OTHER, type: 'SymbolicLink', linkpath: 'README.md' }],
  ['hardlink', { name: OTHER, type: 'Link', linkpath: 'README.md' }],
  ['extra directory', { name: 'objects/extra/', type: 'Directory' }],
  ['object path with directory type', { name: OTHER, type: 'Directory' }]
]) test(`rejects unsafe tar ${name}`, () => rejects(archive(fixture(), { mutateEntries: (es) => [...es, entry] })));

test('rejects truncated tar, damaged header, nonzero padding, and trailing data', async () => {
  await rejects(archive(fixture(), { endBlocks: 1 }), /Truncated/);
  await rejects(archive(fixture(), { gzip: false, transformTar: (b) => b.subarray(0, b.length - 1025) }), /Truncated/);
  await rejects(archive(fixture(), { transformTar: (b) => { const copy = Buffer.from(b); copy[0] ^= 1; return copy; } }), /checksum/);
  await rejects(archive(fixture(), { transformTar: (b) => { const copy = Buffer.from(b); copy[512 + json(fixture().manifest).length] = 1; return copy; } }), /padding/);
  await rejects(archive(fixture(), { transformTar: (b) => Buffer.concat([b, Buffer.alloc(512, 1)]) }), /termination/);
  const gz = archive();
  await rejects(gz.subarray(0, gz.length - 5));
});

test('rejects malformed JSON, duplicate escaped keys, nonfinite numbers and invalid UTF-8', async () => {
  const change = (bytes) => archive(fixture(), { mutateEntries: (es) => es.map((e) => e.name === 'manifest.json' ? { ...e, bytes } : e) });
  await rejects(change(Buffer.from('{')), /JSON/);
  await rejects(change(Buffer.from('{"format":"open-science-session","\\u0066ormat":"open-science-session"}')), /ambiguous/);
  await rejects(change(Buffer.from('{"createdAt":1e999}')), /JSON/);
  await rejects(change(Buffer.from([0xff])), /UTF-8/);
  await rejects(change(Buffer.from('['.repeat(130) + '0' + ']'.repeat(130))), /over-deep/);
});

test('rejects a Session whose identity does not match the manifest', () => rejects(archive(fixture({
  mutateDocuments: (docs) => { docs.get('session.json').session.id = 'different-session'; }
})), /identity mismatch/));

test('rejects wrong RO-Crate declarations and graphs', async () => {
  await rejects(archive(fixture({ roCrate: true, mutateManifest: (m) => { m.requiredFeatures = []; } })), /RO-Crate/);
  await rejects(archive(fixture({ roCrate: true, mutateDocuments: (docs) => { docs.get(CRATE)['@graph'][2].sha256 = '0'.repeat(64); } })), /RO-Crate file/);
  await rejects(archive(fixture({ roCrate: true, mutateDocuments: (docs) => { docs.get(CRATE)['@graph'][1].hasPart = []; } })), /RO-Crate file/);
  await rejects(archive(fixture({ roCrate: true, mutateDocuments: (docs) => { docs.get(CRATE)['@graph'].push(docs.get(CRATE)['@graph'][0]); } })), /Duplicate/);
});

test('rejects unsafe or unsupported PAX overrides', async () => {
  const plain = archive(fixture(), { gzip: false });
  const pax = Buffer.from(new Pax({ path: '../escape', size: json(fixture().manifest).length }).encode());
  await rejects(gzipSync(Buffer.concat([pax, plain])), /PAX/);
  const unsupported = Buffer.from(new Pax({ path: 'manifest.json', mtime: new Date(0) }).encode());
  await rejects(gzipSync(Buffer.concat([unsupported, plain])), /PAX/);
});

test('enforces both compressed and expanded size budgets', async () => {
  const bytes = archive();
  await rejects(bytes, /byte budget/, { maxPackageBytes: bytes.length - 1 });
  const fx = fixture();
  fx.payloads.set(OBJECT, Buffer.alloc(6000));
  fx.manifest.inventory[3].sizeBytes = 6000;
  fx.manifest.inventory[3].checksum = hash(fx.payloads.get(OBJECT));
  await rejects(archive(fx), /size|budget/, { maxPackageBytes: 5000 });
  await rejects(bytes, /maxPackageBytes/, { maxPackageBytes: 257 * 1024 ** 3 });
});

test('cannot widen supported features by editing the supplied baseline', async () => {
  const widened = { ...baseline, supportedRequiredFeatures: [...baseline.supportedRequiredFeatures, 'scene-video-film'] };
  await rejects(archive(), /Baseline/, { baseline: widened });
});

test('rejects symlink inputs and leaves the destination untouched', async (t) => {
  if (process.platform === 'win32') { t.skip('symlink creation requires platform-specific privileges'); return; }
  await withFile(archive(), async (path, directory) => {
    const link = join(directory, 'link.science');
    await symlink(path, link);
    await assert.rejects(inspectSciencePackage(link, { baseline }), /non-symlink/);
  });
});
