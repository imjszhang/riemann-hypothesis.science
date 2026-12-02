import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { appendFile, mkdtemp, readdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const SHA = /^[a-f0-9]{40}$/i;
const TAG = /^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const REPOSITORY = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const ASSET_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,254}$/;
const WINDOWS_DEVICE = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;

/** GitHub-controlled values still enter command arguments as data, never shell source. */
export async function runGh(args) {
  const { stdout } = await execFileAsync('gh', args, {
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
    timeout: 10 * 60 * 1000,
    windowsHide: true
  });
  return stdout;
}

export function validateIdentity(repository, tag, verifierCommit) {
  assert.match(repository, REPOSITORY, 'Use an owner/repository GitHub identity.');
  assert.match(tag, TAG, 'Use a version tag such as v0.1.0.');
  assert.match(verifierCommit, SHA, 'The trusted verifier commit must be a full Git SHA.');
}

/** Only flat, portable filenames are accepted before gh writes any attachment. */
export function inspectDraft(release, tag) {
  assert.equal(release?.draft, true, 'The release must already exist as a draft.');
  assert.equal(release.tag_name, tag, 'The draft tag does not match the requested tag.');
  assert.ok(Number.isSafeInteger(release.id) && release.id > 0, 'The draft needs an API release ID.');
  assert.ok(Array.isArray(release.assets) && release.assets.length > 0, 'The draft has no attachments.');
  const names = new Set();
  const assets = release.assets.map((asset) => {
    assert.equal(typeof asset.name, 'string', 'An attachment name is missing.');
    assert.match(asset.name, ASSET_NAME, 'Attachment names must be flat ASCII filenames.');
    assert.ok(!asset.name.endsWith('.') && !WINDOWS_DEVICE.test(asset.name), 'Use portable attachment names.');
    assert.equal(asset.state, 'uploaded', `Attachment ${asset.name} is not fully uploaded.`);
    assert.ok(Number.isSafeInteger(asset.id) && asset.id > 0, 'An attachment ID is invalid.');
    assert.ok(Number.isSafeInteger(asset.size) && asset.size >= 0, 'An attachment size is invalid.');
    const key = asset.name.toLowerCase();
    assert.ok(!names.has(key), 'Attachment names must be unique, including case.');
    names.add(key);
    return {
      id: asset.id,
      name: asset.name,
      size: asset.size,
      digest: asset.digest ?? null,
      updatedAt: asset.updated_at ?? null
    };
  }).sort((left, right) => left.name.localeCompare(right.name, 'en'));
  return { id: release.id, tag, assets };
}

async function api(run, endpoint) {
  const raw = await run(['api', '--method', 'GET', endpoint]);
  return JSON.parse(raw);
}

/** Resolve both lightweight and annotated tags, without checking out or running their code. */
export async function resolveTagCommit(repository, tag, run = runGh) {
  assert.match(repository, REPOSITORY);
  assert.match(tag, TAG);
  const ref = await api(run, `repos/${repository}/git/ref/tags/${encodeURIComponent(tag)}`);
  assert.equal(ref.ref, `refs/tags/${tag}`, 'The API returned a different tag.');
  let object = ref.object;
  const seen = new Set();
  for (let depth = 0; depth < 10; depth += 1) {
    assert.match(object?.sha ?? '', SHA, 'A tag object has an invalid SHA.');
    assert.ok(!seen.has(object.sha), 'The annotated tag chain contains a cycle.');
    seen.add(object.sha);
    if (object.type === 'commit') return object.sha.toLowerCase();
    assert.equal(object.type, 'tag', 'The release tag must resolve to a commit.');
    const annotated = await api(run, `repos/${repository}/git/tags/${object.sha}`);
    object = annotated.object;
  }
  throw new Error('The annotated tag chain is too deep.');
}

/** Read-only preparation. The downloaded files are inputs to the repository validator only. */
export async function prepareDraftValidation({
  repository,
  tag,
  verifierCommit,
  temporaryRoot,
  run = runGh
}) {
  validateIdentity(repository, tag, verifierCommit);
  assert.equal(typeof temporaryRoot, 'string', 'A runner temporary directory is required.');
  assert.ok(temporaryRoot.length > 0, 'A runner temporary directory is required.');
  const releaseEndpoint = `repos/${repository}/releases/tags/${encodeURIComponent(tag)}`;
  const before = inspectDraft(await api(run, releaseEndpoint), tag);
  const tagCommit = await resolveTagCommit(repository, tag, run);
  const directory = await mkdtemp(join(resolve(temporaryRoot), 'draft-validation-'));
  await run(['release', 'download', tag, '--repo', repository, '--dir', directory]);

  const entries = await readdir(directory, { withFileTypes: true });
  assert.ok(entries.every((entry) => entry.isFile()), 'Downloaded attachments must be regular files.');
  assert.deepEqual(
    entries.map((entry) => entry.name).sort(),
    before.assets.map((asset) => asset.name).sort(),
    'The downloaded attachment set differs from the draft.'
  );
  for (const asset of before.assets) {
    const file = await stat(join(directory, asset.name));
    assert.equal(file.size, asset.size, `Downloaded size differs for ${asset.name}.`);
  }
  const after = inspectDraft(await api(run, releaseEndpoint), tag);
  assert.deepEqual(after, before, 'The draft changed during download; retry its validation.');
  assert.equal(
    await resolveTagCommit(repository, tag, run),
    tagCommit,
    'The release tag changed during download; retry its validation.'
  );
  return { directory, tagCommit, verifierCommit: verifierCommit.toLowerCase(), tag, assets: before.assets };
}

async function main() {
  const result = await prepareDraftValidation({
    repository: process.env.GITHUB_REPOSITORY ?? '',
    tag: process.env.RELEASE_TAG ?? '',
    verifierCommit: process.env.GITHUB_SHA ?? '',
    temporaryRoot: process.env.RUNNER_TEMP ?? ''
  });
  assert.ok(process.env.GITHUB_OUTPUT, 'GITHUB_OUTPUT is required in this workflow.');
  await appendFile(process.env.GITHUB_OUTPUT, `staged_dir=${result.directory}\ntag_commit=${result.tagCommit}\n`);
  const report = [
    '## Existing draft inspection',
    '',
    `- Draft tag: \`${result.tag}\``,
    `- Source commit: \`${result.tagCommit}\``,
    `- Trusted verifier commit: \`${result.verifierCommit}\``,
    `- Attachments downloaded: ${result.assets.length}`,
    '',
    'Only the default-branch verifier runs. Downloaded attachments are treated as data.',
    'The following step must still pass all release checks.',
    ''
  ].join('\n');
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, report);
  process.stdout.write(`${JSON.stringify({ tag: result.tag, tagCommit: result.tagCommit, verifierCommit: result.verifierCommit, attachments: result.assets.map(({ name, size }) => ({ name, size })) }, null, 2)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    process.stderr.write(`Draft preparation failed: ${error.message}\n`);
    process.exitCode = 1;
  });
}
