/**
 * Read-only byte/container preflight for native Open-Science v1.4.5 exports.
 *
 * This is deliberately NOT Open-Science's complete Session/records decoder and
 * NOT a native-import or scientific-validity certificate. It never writes,
 * extracts, follows package links, fetches JSON-LD contexts, or executes payloads.
 * The .science file must be produced by Open-Science, not by this module.
 *
 * Limits are local preflight policy: 2 GiB by default, 64 MiB per JSON document,
 * 128 MiB of JSON in aggregate, depth 128. Upstream allows larger packages/JSON.
 * maxPackageBytes may raise the streaming byte budget up to upstream's 256 GiB.
 * Only native-writer PAX fields (path and size) are admitted; unsupported tar
 * extensions fail closed. Archive object names are opaque, NOT content hashes.
 */
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, open, readFile } from 'node:fs/promises';
import { Transform, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';
import { Header } from 'tar';

const MiB = 1024 ** 2;
const GiB = 1024 ** 3;
const COMMIT = '82fe6d4844b3dd3b916e8c8669d7f4aab598345b';
const FEATURES = [
  'literature', 'ro-crate', 'content-dedupe', 'research-film', 'log-evidence',
  'compute-log-evidence', 'web-evidence-v2', 'web-restricted-result-v1',
  'web-search-operations-v1'
];
// Present in the v1.4.5 packageFeatureSchema, but this preflight does not yet inspect their payloads
// (attachment/attachment.json index, attachment/* files, scene-video films). Reject explicitly as
// "not covered" rather than as invalid; native import remains the authority for such packages.
const UPSTREAM_ONLY_FEATURES = [
  'attachment', 'attachment-resources-v1', 'attachment-connector-zip-v1',
  'attachment-introduction-html-v1', 'attachment-folders-v1', 'attachment-capacity-v1',
  'scene-video-film'
];
const FORMAT = 'open-science-session';
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/;
const SHA256 = /^[a-f0-9]{64}$/;
const PAYLOAD_PATH = /^(session\.json|records\.json|ro-crate-metadata\.json|README\.md|objects\/[a-f0-9]{64})$/;
const JSON_NAMES = new Set(['manifest.json', 'session.json', 'records.json', 'ro-crate-metadata.json']);
const CRATE = 'ro-crate-metadata.json';
const CRATE_CONTEXT = 'https://w3id.org/ro/crate/1.1/context';
const CRATE_SPEC = 'https://w3id.org/ro/crate/1.1';
const UPSTREAM_MAX_BYTES = 256 * GiB;
const MAX_ENTRIES = 10004;
const MAX_INVENTORY = 10000;
const MAX_DEPTH = 128;
const DEFAULT_BASELINE = new URL('../../upstream/baseline.json', import.meta.url);

export class SciencePackageError extends Error {
  constructor(message, code = 'SCIENCE_PACKAGE_INVALID') {
    super(message);
    this.name = 'SciencePackageError';
    this.code = code;
  }
}

function requireThat(condition, message) {
  if (!condition) throw new SciencePackageError(message);
}
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const integer = (value) => Number.isSafeInteger(value) && value >= 0;
const shortString = (value, max, min = 0) => typeof value === 'string' && value.length >= min && value.length <= max;
const exactKeys = (value, keys) => Object.keys(value).every((key) => keys.includes(key));

function safeStorageKey(value) {
  return shortString(value, 2048, 1) && !/[\\\x00-\x1f\x7f]/.test(value) &&
    !value.startsWith('/') && !/^[A-Za-z]:/.test(value) &&
    value.split('/').every((part) => part !== '' && part !== '.' && part !== '..');
}

function baselinePolicy(value) {
  requireThat(object(value) && value.schemaVersion === 1 && value.tag === 'v1.4.5' &&
    value.commit === COMMIT && value.packageFormat === FORMAT &&
    value.packageSchemaVersion === 1 && value.exportPolicy === 'native-only' &&
    value.compatibilityPolicy === 'verified-by-import', 'Unsupported or incomplete upstream baseline.');
  const features = value.supportedRequiredFeatures;
  requireThat(Array.isArray(features) && features.length === FEATURES.length &&
    new Set(features).size === FEATURES.length && features.every((feature) => FEATURES.includes(feature)),
  'Baseline supportedRequiredFeatures does not match the feature set covered by this preflight.');
  return new Set(features);
}

// Reject ambiguous JSON (including escaped duplicate keys) before JSON.parse.
// A bounded grammar walk does not use eval or revive any class instances.
function strictJson(bytes, label) {
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { throw new SciencePackageError(`${label}: invalid UTF-8.`); }
  let position = 0;
  const fail = () => { throw new SciencePackageError(`${label}: invalid, ambiguous, or over-deep JSON at byte/character ${position}.`); };
  const whitespace = () => { while (/[ \t\r\n]/.test(text[position] ?? '') && position < text.length) position++; };
  const string = (key = false) => {
    if (text[position] !== '"') fail();
    const start = position++;
    while (position < text.length) {
      const char = text[position++];
      if (char === '"') return key ? JSON.parse(text.slice(start, position)) : undefined;
      if (char.charCodeAt(0) < 32) fail();
      if (char === '\\') {
        const escape = text[position++];
        if (escape === 'u') {
          if (!/^[a-fA-F0-9]{4}$/.test(text.slice(position, position + 4))) fail();
          position += 4;
        } else if (!['"', '\\', '/', 'b', 'f', 'n', 'r', 't'].includes(escape)) fail();
      }
    }
    fail();
  };
  const number = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
  const value = (depth) => {
    if (depth > MAX_DEPTH) fail();
    whitespace();
    const first = text[position];
    if (first === '{') {
      position++;
      whitespace();
      if (text[position] === '}') { position++; return; }
      const keys = new Set();
      while (position < text.length) {
        whitespace();
        const key = string(true);
        if (keys.has(key)) fail();
        keys.add(key);
        whitespace();
        if (text[position++] !== ':') fail();
        value(depth + 1);
        whitespace();
        const end = text[position++];
        if (end === '}') return;
        if (end !== ',') fail();
      }
      fail();
    } else if (first === '[') {
      position++;
      whitespace();
      if (text[position] === ']') { position++; return; }
      while (position < text.length) {
        value(depth + 1);
        whitespace();
        const end = text[position++];
        if (end === ']') return;
        if (end !== ',') fail();
      }
      fail();
    } else if (first === '"') string();
    else {
      const literal = ['true', 'false', 'null'].find((item) => text.startsWith(item, position));
      if (literal) position += literal.length;
      else {
        number.lastIndex = position;
        const match = number.exec(text);
        if (!match || !Number.isFinite(Number(match[0]))) fail();
        position = number.lastIndex;
      }
    }
  };
  value(0);
  whitespace();
  if (position !== text.length) fail();
  try { return JSON.parse(text); }
  catch { fail(); }
}

function validateManifest(manifest, supported, limits) {
  requireThat(object(manifest) && exactKeys(manifest, [
    'format', 'requiredFeatures', 'schemaVersion', 'createdAt', 'source', 'inventory', 'excludedFiles', 'omissions'
  ]), 'Manifest is not a v1.4.5 package manifest.');
  requireThat(manifest.format === FORMAT && manifest.schemaVersion === 1, 'Unsupported package format or schemaVersion.');
  requireThat(integer(manifest.createdAt), 'Invalid manifest createdAt.');
  const required = manifest.requiredFeatures === undefined ? [] : manifest.requiredFeatures;
  const uncovered = Array.isArray(required) ? required.filter((feature) => UPSTREAM_ONLY_FEATURES.includes(feature)) : [];
  if (uncovered.length) throw new SciencePackageError(
    `Package requires v1.4.5 features not yet covered by this preflight: ${uncovered.join(', ')}. Verify by native import.`,
    'SCIENCE_PACKAGE_FEATURE_NOT_COVERED');
  requireThat(Array.isArray(required) && required.length <= supported.size &&
    new Set(required).size === required.length && required.every((feature) => supported.has(feature)),
  'Unknown or duplicate requiredFeatures; a newer native app may be required.');
  const source = manifest.source;
  requireThat(object(source) && exactKeys(source, ['projectId', 'sessionId', 'projectName', 'title']) &&
    typeof source.projectId === 'string' && ID.test(source.projectId) &&
    typeof source.sessionId === 'string' && ID.test(source.sessionId) &&
    shortString(source.projectName, 200, 1) && shortString(source.title, 1000),
  'Manifest must identify one valid source Session.');
  requireThat(Array.isArray(manifest.inventory) && manifest.inventory.length <= MAX_INVENTORY,
    'Invalid or oversized manifest inventory.');
  const byPath = new Map();
  const storageKeys = new Set();
  let reconstructedBytes = 0;
  for (const entry of manifest.inventory) {
    requireThat(object(entry) && exactKeys(entry, ['path', 'sizeBytes', 'checksum', 'storageKey', 'kind']) &&
      PAYLOAD_PATH.test(entry.path ?? '') && SHA256.test(entry.checksum ?? '') &&
      integer(entry.sizeBytes) && entry.sizeBytes <= limits.maxFileBytes &&
      ['session', 'records', 'file', 'notebook', 'readme', 'metadata'].includes(entry.kind),
    'Invalid inventory entry, unsafe path, size, or checksum.');
    const specialKinds = { 'session.json': 'session', 'records.json': 'records', 'README.md': 'readme', [CRATE]: 'metadata' };
    if (entry.path in specialKinds) {
      requireThat(entry.kind === specialKinds[entry.path] && entry.storageKey === undefined,
        'Invalid kind or storageKey for package metadata.');
    } else {
      requireThat(['file', 'notebook'].includes(entry.kind) && safeStorageKey(entry.storageKey),
        'Object payload requires a safe relative storageKey and file/notebook kind.');
    }
    if (entry.storageKey !== undefined) {
      requireThat(safeStorageKey(entry.storageKey) && !storageKeys.has(entry.storageKey), 'Duplicate or unsafe storageKey.');
      storageKeys.add(entry.storageKey);
      reconstructedBytes += entry.sizeBytes;
      requireThat(reconstructedBytes <= limits.maxPackageBytes, 'Reconstructed content exceeds the local byte budget.');
    }
    const previous = byPath.get(entry.path);
    if (previous) {
      requireThat(required.includes('content-dedupe') && previous.storageKey && entry.storageKey &&
        previous.storageKey !== entry.storageKey && previous.sizeBytes === entry.sizeBytes &&
        previous.checksum === entry.checksum, 'Invalid duplicate inventory path or content-dedupe alias.');
    } else byPath.set(entry.path, entry);
  }
  for (const name of ['session.json', 'records.json', 'README.md'])
    requireThat(byPath.has(name), `Required inventory entry missing: ${name}.`);
  requireThat(required.includes('ro-crate') === byPath.has(CRATE), 'RO-Crate declaration and inventory disagree.');
  const excluded = manifest.excludedFiles === undefined ? [] : manifest.excludedFiles;
  requireThat(Array.isArray(excluded) && excluded.length <= MAX_INVENTORY, 'Invalid excludedFiles.');
  const excludedKeys = new Set();
  for (const entry of excluded) {
    requireThat(object(entry) && exactKeys(entry, ['storageKey', 'filename', 'sizeBytes']) &&
      safeStorageKey(entry.storageKey) && shortString(entry.filename, 1000, 1) && integer(entry.sizeBytes) &&
      !excludedKeys.has(entry.storageKey) && !storageKeys.has(entry.storageKey), 'Invalid or conflicting excludedFiles entry.');
    excludedKeys.add(entry.storageKey);
  }
  requireThat(Array.isArray(manifest.omissions) && manifest.omissions.length <= MAX_INVENTORY &&
    manifest.omissions.every((entry) => object(entry) && exactKeys(entry, ['kind', 'description']) &&
      ['missing', 'excluded', 'external'].includes(entry.kind) && shortString(entry.description, 2000)),
  'Invalid omissions list.');
  return { byPath, required, reconstructedBytes };
}

function parsePax(bytes) {
  const fields = Object.create(null);
  let offset = 0;
  while (offset < bytes.length) {
    const space = bytes.indexOf(32, offset);
    requireThat(space > offset && space - offset <= 12, 'Malformed PAX record length.');
    const digits = bytes.subarray(offset, space).toString('ascii');
    requireThat(/^[1-9]\d*$/.test(digits), 'Malformed PAX record length.');
    const length = Number(digits);
    const end = offset + length;
    requireThat(Number.isSafeInteger(length) && end <= bytes.length && end > space + 2 && bytes[end - 1] === 10,
      'Truncated PAX record.');
    let record;
    try { record = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(space + 1, end - 1)); }
    catch { throw new SciencePackageError('Invalid PAX UTF-8.'); }
    const separator = record.indexOf('=');
    const key = record.slice(0, separator);
    requireThat(separator > 0 && ['path', 'size'].includes(key) && !(key in fields),
      'Unsupported or duplicate PAX field.');
    fields[key] = record.slice(separator + 1);
    offset = end;
  }
  if (fields.path !== undefined)
    requireThat(fields.path === 'manifest.json' || PAYLOAD_PATH.test(fields.path), 'Unsafe PAX path.');
  if (fields.size !== undefined) {
    requireThat(/^(0|[1-9]\d*)$/.test(fields.size) && integer(Number(fields.size)), 'Invalid PAX size.');
    fields.size = Number(fields.size);
  }
  return fields;
}

class EnvelopeReader {
  constructor(limits, supported) {
    this.limits = limits;
    this.supported = supported;
    this.block = Buffer.alloc(512);
    this.blockBytes = 0;
    this.current = undefined;
    this.padding = 0;
    this.zeroBlocks = 0;
    this.entries = new Set();
    this.metaPaths = new Set();
    this.headerCount = 0;
    this.payloads = new Map();
    this.documents = new Map();
    this.totalBytes = 0;
    this.jsonBytes = 0;
    this.expandedBytes = 0;
    this.pendingPax = undefined;
  }

  write(chunk) {
    this.expandedBytes += chunk.length;
    requireThat(this.expandedBytes <= this.limits.maxTarBytes, 'Expanded tar exceeds the local byte budget.');
    let offset = 0;
    while (offset < chunk.length) {
      if (this.current) {
        const take = Math.min(this.current.remaining, chunk.length - offset);
        const bytes = chunk.subarray(offset, offset + take);
        this.current.hash.update(bytes);
        if (this.current.chunks) this.current.chunks.push(Buffer.from(bytes));
        this.current.remaining -= take;
        offset += take;
        if (this.current.remaining === 0) this.finishEntry();
      } else if (this.padding) {
        const take = Math.min(this.padding, chunk.length - offset);
        requireThat(chunk.subarray(offset, offset + take).every((byte) => byte === 0), 'Nonzero tar entry padding.');
        this.padding -= take;
        offset += take;
      } else {
        const take = Math.min(512 - this.blockBytes, chunk.length - offset);
        chunk.copy(this.block, this.blockBytes, offset, offset + take);
        this.blockBytes += take;
        offset += take;
        if (this.blockBytes === 512) {
          this.readHeader(this.block);
          this.blockBytes = 0;
        }
      }
    }
  }

  readHeader(block) {
    if (block.every((byte) => byte === 0)) {
      requireThat(this.pendingPax === undefined, 'PAX header has no following file.');
      this.zeroBlocks++;
      return;
    }
    requireThat(this.zeroBlocks === 0, 'Nonzero content after tar termination.');
    const header = new Header(block);
    requireThat(header.cksumValid, 'Invalid tar header checksum.');
    requireThat(++this.headerCount <= MAX_ENTRIES, 'Too many tar entries.');
    requireThat(integer(header.size) && !header.linkpath, 'Invalid tar entry size or link.');
    const metadata = header.type === 'ExtendedHeader';
    let name = header.path;
    let size = header.size;
    if (metadata) {
      requireThat(this.pendingPax === undefined && safeStorageKey(name) && name.startsWith('PaxHeader/') &&
        !this.metaPaths.has(name), 'Unsafe, duplicate, or consecutive PAX headers.');
      this.metaPaths.add(name);
    } else {
      requireThat(header.type === 'File' || header.type === 'Directory', 'Unsupported tar entry type (links and extensions are forbidden).');
      requireThat(name === 'manifest.json' || name === 'objects/' || PAYLOAD_PATH.test(name ?? ''), 'Unsafe or unexpected tar path.');
      if (this.pendingPax) {
        requireThat(header.type === 'File', 'PAX must describe a regular file.');
        name = this.pendingPax.path ?? name;
        size = this.pendingPax.size ?? size;
        this.pendingPax = undefined;
      }
      requireThat(!this.entries.has(name), `Duplicate physical tar path: ${name}.`);
      this.entries.add(name);
      if (header.type === 'Directory') {
        requireThat(name === 'objects/' && size === 0, 'Only an empty objects/ directory header is allowed.');
        return;
      }
      requireThat(name !== 'objects/', 'objects/ must be a directory.');
    }
    const isJson = JSON_NAMES.has(name);
    const cap = metadata || name === 'manifest.json' ? this.limits.maxManifestBytes :
      isJson ? this.limits.maxJsonBytes : this.limits.maxFileBytes;
    requireThat(integer(size) && size <= cap, 'Tar entry exceeds its allowed size.');
    this.totalBytes += size;
    requireThat(this.totalBytes <= this.limits.maxPackageBytes, 'Expanded payloads exceed the local byte budget.');
    if (isJson || metadata) {
      this.jsonBytes += size;
      requireThat(this.jsonBytes <= this.limits.maxAggregateJsonBytes, 'JSON/metadata exceeds the aggregate memory budget.');
    }
    this.current = { name, size, remaining: size, metadata, hash: createHash('sha256'), chunks: isJson || metadata ? [] : undefined };
    if (size === 0) this.finishEntry();
  }

  finishEntry() {
    const entry = this.current;
    this.current = undefined;
    this.padding = (512 - entry.size % 512) % 512;
    if (entry.metadata) {
      this.pendingPax = parsePax(Buffer.concat(entry.chunks, entry.size));
      return;
    }
    this.payloads.set(entry.name, { sizeBytes: entry.size, sha256: entry.hash.digest('hex') });
    if (entry.chunks) {
      const document = strictJson(Buffer.concat(entry.chunks, entry.size), entry.name);
      this.documents.set(entry.name, document);
      if (entry.name === 'manifest.json') validateManifest(document, this.supported, this.limits);
    }
  }

  finish() {
    requireThat(!this.current && !this.padding && !this.blockBytes && this.zeroBlocks >= 2 && this.pendingPax === undefined,
      'Truncated tar payload, padding, or termination blocks.');
    requireThat(this.documents.has('manifest.json'), 'Missing manifest.json.');
  }
}

function references(value) {
  const list = Array.isArray(value) ? value : value === undefined ? [] : [value];
  requireThat(list.every((entry) => object(entry) && typeof entry['@id'] === 'string'), 'Invalid RO-Crate reference.');
  return list.map((entry) => entry['@id']);
}

function validateRoCrate(document, manifest, records) {
  requireThat(object(document) && document['@context'] === CRATE_CONTEXT && Array.isArray(document['@graph']),
    'Invalid RO-Crate context or graph.');
  const graph = new Map();
  for (const entity of document['@graph']) {
    requireThat(object(entity) && shortString(entity['@id'], 32768, 1) && !graph.has(entity['@id']) &&
      (typeof entity['@type'] === 'string' || (Array.isArray(entity['@type']) && entity['@type'].every((v) => typeof v === 'string'))),
    'Duplicate or malformed RO-Crate entity.');
    graph.set(entity['@id'], entity);
  }
  const hasType = (id, type) => {
    const actual = graph.get(id)?.['@type'];
    return Array.isArray(actual) ? actual.includes(type) : actual === type;
  };
  const root = graph.get('./');
  const descriptor = graph.get(CRATE);
  requireThat(hasType('./', 'Dataset') && shortString(root.name, Number.MAX_SAFE_INTEGER, 1) &&
    shortString(root.description, Number.MAX_SAFE_INTEGER, 1) && typeof root.datePublished === 'string' &&
    /^\d{4}-\d{2}-\d{2}(?:T.*(?:Z|[+-]\d{2}:\d{2}))?$/.test(root.datePublished) && Number.isFinite(Date.parse(root.datePublished)) &&
    (shortString(root.license, Number.MAX_SAFE_INTEGER, 1) || (object(root.license) && shortString(root.license['@id'], 32768, 1))),
  'Invalid RO-Crate root Dataset metadata.');
  requireThat(hasType(CRATE, 'CreativeWork') && references(descriptor.about).includes('./') &&
    references(descriptor.conformsTo).includes(CRATE_SPEC), 'Invalid RO-Crate descriptor.');
  const files = new Map();
  const byStorage = new Map();
  for (const entry of manifest.inventory) if (entry.path !== CRATE) {
    files.set(entry.path, { checksum: entry.checksum, size: String(entry.sizeBytes) });
    if (entry.storageKey) byStorage.set(entry.storageKey, entry.path);
  }
  for (const table of ['ArtifactVersion', 'UploadVersion']) {
    requireThat(Array.isArray(records.tables?.[table]), `Missing ${table} table for RO-Crate cross-check.`);
    for (const row of records.tables[table]) {
      // SQLite integer columns are serialized as decimal strings in NativeRow;
      // the inventory, by contrast, uses JSON numbers. Do not conflate them.
      const byteSize = typeof row?.sizeBytes === 'string' && /^(0|[1-9]\d*)$/.test(row.sizeBytes)
        ? Number(row.sizeBytes) : row?.sizeBytes;
      requireThat(object(row) && shortString(row.id, 4096, 1) && SHA256.test(row.checksum ?? '') && integer(byteSize),
        'Invalid record file identity for RO-Crate cross-check.');
      const id = byStorage.get(row.contentStorageKey) ?? `urn:open-science:version:${row.id}`;
      const existing = files.get(id);
      requireThat(!existing || (existing.checksum === row.checksum && existing.size === String(row.sizeBytes)),
        'RO-Crate and record file identities conflict.');
      files.set(id, { checksum: row.checksum, size: String(row.sizeBytes) });
    }
  }
  const reachable = new Set();
  const queue = ['./'];
  while (queue.length) {
    const id = queue.pop();
    if (reachable.has(id)) continue;
    reachable.add(id);
    const entity = graph.get(id);
    requireThat(entity, 'RO-Crate hasPart refers to a missing entity.');
    queue.push(...references(entity.hasPart));
  }
  for (const [id, file] of files) {
    const entity = graph.get(id);
    requireThat(hasType(id, 'File') && reachable.has(id) && entity.sha256 === file.checksum && entity.contentSize === file.size,
      'RO-Crate file hash, size, or reachability mismatch.');
  }
  for (const id of graph.keys()) requireThat(!hasType(id, 'File') || files.has(id), 'RO-Crate contains an undeclared File entity.');
}

function inspectFilmRecords(records, manifest) {
  const explanation = records.researchFilms === undefined ? [] : records.researchFilms;
  requireThat(Array.isArray(explanation) && explanation.length <= 1000, 'Invalid researchFilms record list.');
  const replayRecord = records.operationReplayFilms;
  requireThat(replayRecord === undefined || (object(replayRecord) && replayRecord.schemaVersion === 1 &&
    Array.isArray(replayRecord.films) && replayRecord.films.length <= 1000), 'Invalid operationReplayFilms record.');
  const replay = replayRecord?.films ?? [];
  requireThat(Boolean(explanation.length) === Boolean(manifest.requiredFeatures?.includes('research-film')),
    'research-film requiredFeature disagrees with explanation film records.');
  const files = new Map(manifest.inventory.filter((entry) => entry.kind === 'file').map((entry) => [entry.storageKey, entry]));
  const ids = new Set();
  for (const film of [...explanation, ...replay]) {
    requireThat(object(film) && shortString(film.id, 200, 1) && !ids.has(film.id) &&
      safeStorageKey(film.playerStorageKey) && safeStorageKey(film.sourceStorageKey) &&
      files.has(film.playerStorageKey) && files.has(film.sourceStorageKey),
    'Film record has a duplicate identity or missing player/source payload.');
    ids.add(film.id);
  }
  return { hasResearchFilms: explanation.length + replay.length > 0, researchFilmCount: explanation.length + replay.length };
}

function unchanged(a, b) {
  return ['dev', 'ino', 'size', 'mtimeNs', 'ctimeNs'].every((key) => a[key] === b[key]);
}

export async function inspectSciencePackage(file, { baseline, maxPackageBytes = 2 * GiB } = {}) {
  const policy = baseline ?? strictJson(await readFile(DEFAULT_BASELINE), 'upstream/baseline.json');
  const supported = baselinePolicy(policy);
  requireThat(Number.isSafeInteger(maxPackageBytes) && maxPackageBytes > 0 && maxPackageBytes <= UPSTREAM_MAX_BYTES,
    'maxPackageBytes must be a positive integer no greater than the upstream 256 GiB limit.');
  const limits = {
    maxPackageBytes,
    maxFileBytes: Math.min(32 * GiB, maxPackageBytes),
    maxManifestBytes: Math.min(8 * MiB, maxPackageBytes),
    maxJsonBytes: Math.min(64 * MiB, maxPackageBytes),
    maxAggregateJsonBytes: Math.min(128 * MiB, maxPackageBytes),
    maxTarBytes: maxPackageBytes + MAX_ENTRIES * 1024 + 8 * MiB,
    maxInventoryEntries: MAX_INVENTORY,
    maxTarEntries: MAX_ENTRIES,
    maxJsonDepth: MAX_DEPTH,
    upstreamMaxPackageBytes: UPSTREAM_MAX_BYTES,
    upstreamMaxJsonBytes: 256 * MiB
  };
  const before = await lstat(file, { bigint: true });
  requireThat(before.isFile() && !before.isSymbolicLink(), 'Package input must be a regular, non-symlink file.');
  requireThat(before.size > 0n && before.size <= BigInt(maxPackageBytes), 'Package file is empty or exceeds the local byte budget.');
  const input = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const opened = await input.stat({ bigint: true });
    requireThat(opened.isFile() && unchanged(before, opened), 'Package input changed before inspection.');
    const magic = Buffer.alloc(2);
    await input.read(magic, 0, 2, 0);
    const compressed = magic[0] === 0x1f && magic[1] === 0x8b;
    const hash = createHash('sha256');
    let readBytes = 0;
    let firstError;
    const remember = (err) => { firstError ??= err; return err; };
    const counter = new Transform({
      transform(chunk, _encoding, callback) {
        readBytes += chunk.length;
        if (readBytes > maxPackageBytes) callback(remember(new SciencePackageError('Package grew beyond its byte budget.')));
        else { hash.update(chunk); callback(null, chunk); }
      }
    });
    const reader = new EnvelopeReader(limits, supported);
    const sink = new Writable({
      write(chunk, _encoding, callback) {
        try { reader.write(chunk); callback(); }
        catch (err) { callback(remember(err)); }
      },
      final(callback) {
        try { reader.finish(); callback(); }
        catch (err) { callback(remember(err)); }
      }
    });
    const stages = [input.createReadStream({ start: 0, autoClose: false, highWaterMark: 64 * 1024 }), counter];
    if (compressed) stages.push(createGunzip());
    stages.push(sink);
    try {
      await pipeline(...stages);
    } catch (err) {
      throw firstError ?? err;
    }
    const after = await input.stat({ bigint: true });
    const currentPath = await lstat(file, { bigint: true });
    requireThat(unchanged(opened, after) && unchanged(opened, currentPath) && currentPath.isFile() &&
      BigInt(readBytes) === opened.size, 'Package input changed during inspection.');
    const manifest = reader.documents.get('manifest.json');
    const { byPath, required } = validateManifest(manifest, supported, limits);
    for (const [name, entry] of byPath) {
      const payload = reader.payloads.get(name);
      requireThat(payload && payload.sizeBytes === entry.sizeBytes && payload.sha256 === entry.checksum,
        `Missing or corrupt inventory payload: ${name}.`);
    }
    for (const name of reader.payloads.keys())
      requireThat(name === 'manifest.json' || byPath.has(name), `Undeclared tar payload: ${name}.`);
    const session = reader.documents.get('session.json');
    const records = reader.documents.get('records.json');
    requireThat(object(session) && session.version === 2 && object(session.session) &&
      session.session.projectId === manifest.source.projectId && session.session.id === manifest.source.sessionId,
    'Session envelope/source identity mismatch (v1.4.5 native envelope version 2 required).');
    requireThat(object(records) && records.schemaVersion === 1 && object(records.tables), 'Invalid records envelope.');
    const films = inspectFilmRecords(records, manifest);
    if (required.includes('ro-crate')) validateRoCrate(reader.documents.get(CRATE), manifest, records);
    return {
      format: manifest.format,
      schemaVersion: manifest.schemaVersion,
      requiredFeatures: required,
      sha256: hash.digest('hex'),
      sizeBytes: readBytes,
      inventoryCount: manifest.inventory.length,
      payloadCount: byPath.size,
      ...films,
      source: { projectId: manifest.source.projectId, sessionId: manifest.source.sessionId },
      limits,
      checks: {
        containerIntegrity: true,
        archiveHashComputed: true,
        inputUnchanged: true,
        tarStructure: true,
        safePaths: true,
        uniquePhysicalPaths: true,
        jsonSyntax: true,
        manifestSubset: true,
        supportedRequiredFeatures: true,
        inventoryComplete: true,
        payloadSizesAndHashes: true,
        contentDedupe: true,
        singleSessionIdentity: true,
        filmPayloadPresence: true,
        roCrate: required.includes('ro-crate') ? 'checked-file-identity-subset' : 'not-present',
        fullUpstreamSchemaVerified: false,
        nativeImportVerified: false,
        scientificValidityVerified: false
      }
    };
  } finally { await input.close(); }
}
