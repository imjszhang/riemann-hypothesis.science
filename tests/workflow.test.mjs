import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  inspectDraft,
  prepareDraftValidation,
  resolveTagCommit,
  validateIdentity
} from '../.github/scripts/prepare-draft-validation.mjs';

const TAG = 'v0.1.0';
const SOURCE = 'a'.repeat(40);
const VERIFIER = 'b'.repeat(40);
const ANNOTATION = 'c'.repeat(40);
const REPO = 'example/riemann-hypothesis.science';
const ASSET = { id: 2, name: 'release-manifest.json', size: 2, state: 'uploaded', digest: null };
const release = (assets = [ASSET]) => ({ id: 1, draft: true, tag_name: TAG, assets });

test('draft preparation rejects writes, wrong tags, and unsafe attachment paths before download', () => {
  assert.throws(() => inspectDraft({ ...release(), draft: false }, TAG), /draft/);
  assert.throws(() => inspectDraft({ ...release(), tag_name: 'v0.2.0' }, TAG), /tag/);
  assert.throws(() => inspectDraft(release([]), TAG), /no attachments/);
  for (const name of ['../package.science', '/tmp/file', 'sub/file', 'sub\\file', '-option', 'two\nlines', 'CON', 'nul.json', 'trailing.']) {
    assert.throws(() => inspectDraft(release([{ ...ASSET, name }]), TAG), undefined, name);
  }
  assert.throws(() => inspectDraft(release([ASSET, { ...ASSET, id: 3, name: 'RELEASE-MANIFEST.JSON' }]), TAG), /unique/);
  assert.throws(() => inspectDraft(release([{ ...ASSET, state: 'open' }]), TAG), /uploaded/);
});

test('version tags and GitHub identities are command arguments, never arbitrary shell input', () => {
  validateIdentity(REPO, TAG, VERIFIER);
  for (const tag of ['--help', 'v0.1.0;echo bad', 'v0.1.0\nother', 'refs/heads/main', 'v01.1.0']) {
    assert.throws(() => validateIdentity(REPO, tag, VERIFIER));
  }
  assert.throws(() => validateIdentity('owner/repo/extra', TAG, VERIFIER));
  assert.throws(() => validateIdentity(REPO, TAG, 'main'));
});

test('tag resolution handles annotated tags without checking out source code', async () => {
  const calls = [];
  const run = async (args) => {
    calls.push(args);
    if (args.at(-1).includes('/git/ref/')) return JSON.stringify({ ref: `refs/tags/${TAG}`, object: { type: 'tag', sha: ANNOTATION } });
    return JSON.stringify({ object: { type: 'commit', sha: SOURCE } });
  };
  assert.equal(await resolveTagCommit(REPO, TAG, run), SOURCE);
  assert.equal(calls.length, 2);
  assert.ok(calls.every((args) => args[0] === 'api' && args[1] === '--method' && args[2] === 'GET'));
});

test('tag resolution rejects non-commit targets and annotation cycles', async () => {
  await assert.rejects(resolveTagCommit(REPO, TAG, async () => JSON.stringify({ ref: `refs/tags/${TAG}`, object: { type: 'tree', sha: SOURCE } })), /commit/);
  await assert.rejects(resolveTagCommit(REPO, TAG, async () => JSON.stringify({ ref: `refs/tags/${TAG}`, object: { type: 'tag', sha: ANNOTATION } })), /cycle/);
});

test('draft preparation downloads all attachments into a separate directory and preserves code identity', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'draft-workflow-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const calls = [];
  const run = async (args) => {
    calls.push(args);
    if (args[0] === 'release') {
      const dir = args[args.indexOf('--dir') + 1];
      await writeFile(join(dir, ASSET.name), '{}');
      return '';
    }
    return JSON.stringify(args.at(-1).includes('/releases/') ? release() : { ref: `refs/tags/${TAG}`, object: { type: 'commit', sha: SOURCE } });
  };
  const result = await prepareDraftValidation({ repository: REPO, tag: TAG, verifierCommit: VERIFIER, temporaryRoot: root, run });
  assert.equal(result.tagCommit, SOURCE);
  assert.equal(result.verifierCommit, VERIFIER);
  assert.notEqual(result.directory, root);
  assert.equal(await readFile(join(result.directory, ASSET.name), 'utf8'), '{}');
  const downloads = calls.filter((args) => args[0] === 'release');
  assert.deepEqual(downloads, [['release', 'download', TAG, '--repo', REPO, '--dir', result.directory]]);
  assert.ok(calls.every((args) => args[0] === 'api' || args[1] === 'download'));
});

test('draft preparation fails if attachments or tag move while being downloaded', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'draft-workflow-race-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const race of ['asset', 'tag']) {
    let downloaded = false;
    const run = async (args) => {
      if (args[0] === 'release') {
        await writeFile(join(args[args.indexOf('--dir') + 1], ASSET.name), '{}');
        downloaded = true;
        return '';
      }
      if (args.at(-1).includes('/releases/')) return JSON.stringify(release([{ ...ASSET, id: race === 'asset' && downloaded ? 7 : ASSET.id }]));
      return JSON.stringify({ ref: `refs/tags/${TAG}`, object: { type: 'commit', sha: race === 'tag' && downloaded ? VERIFIER : SOURCE } });
    };
    await assert.rejects(prepareDraftValidation({ repository: REPO, tag: TAG, verifierCommit: VERIFIER, temporaryRoot: root, run }), /changed during download/);
  }
});

test('downloaded attachment sets and sizes must match API metadata', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'draft-workflow-files-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const contents of ['extra', 'truncated']) {
    const run = async (args) => {
      if (args[0] === 'release') {
        const dir = args[args.indexOf('--dir') + 1];
        await writeFile(join(dir, ASSET.name), contents === 'truncated' ? '{' : '{}');
        if (contents === 'extra') await writeFile(join(dir, 'unexpected.mjs'), 'throw new Error("must not execute")');
        return '';
      }
      return JSON.stringify(args.at(-1).includes('/releases/') ? release() : { ref: `refs/tags/${TAG}`, object: { type: 'commit', sha: SOURCE } });
    };
    await assert.rejects(prepareDraftValidation({ repository: REPO, tag: TAG, verifierCommit: VERIFIER, temporaryRoot: root, run }), /attachment set|size differs/);
  }
});

test('workflow trust boundaries remain explicit and official actions remain SHA-pinned', async () => {
  const directory = new URL('../.github/workflows/', import.meta.url);
  const validation = (await readFile(new URL('validate.yml', directory), 'utf8')).replace(/\r\n/g, '\n');
  const draft = (await readFile(new URL('release.yml', directory), 'utf8')).replace(/\r\n/g, '\n');
  const combined = `${validation}\n${draft}`;
  assert.doesNotMatch(combined, /pull_request_target\s*:|workflow_run\s*:|contents:\s*write|id-token:\s*write/);
  const actions = [...combined.matchAll(/^\s*uses:\s*(\S+)/gm)].map((match) => match[1]);
  assert.equal(actions.length, 4);
  assert.ok(actions.every((action) => /^actions\/(?:checkout|setup-node)@[a-f0-9]{40}$/.test(action)));
  assert.match(validation, /os:\s*\[ubuntu-latest, windows-latest, macos-latest\]/);
  assert.match(validation, /node:\s*\["22", "24"\]/);
  assert.match(draft, /workflow_dispatch:/);
  assert.doesNotMatch(draft, /^\s*(?:push|pull_request|release|schedule):/m);
  assert.match(draft, /github\.ref != format\('refs\/heads\/\{0\}', github\.event\.repository\.default_branch\)/);
  assert.match(draft, /ref:\s*\$\{\{ github\.sha \}\}/);
  assert.doesNotMatch(draft, /ref:\s*\$\{\{\s*inputs\./);
  assert.match(draft, /npm run archive:release:check -- --dir "\$STAGED_DIR" --expected-commit "\$TAG_COMMIT"/);
  assert.doesNotMatch(draft, /gh release (?:create|upload|edit|delete)|release\.mjs (?:draft|publish)/);
});
