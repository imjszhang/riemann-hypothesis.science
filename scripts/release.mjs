import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtemp, rm } from 'node:fs/promises';
import { main, options, assert } from './lib/common.mjs';
import { loadProject } from './lib/project.mjs';
import { checkRelease } from './lib/release.mjs';
import { gh, resolveRemoteTag, draftArguments, publishArguments } from './lib/github.mjs';

await main(async () => {
  const { values, positionals } = options(process.argv.slice(2), { dir: { type: 'string' }, execute: { type: 'boolean' }, 'expected-commit': { type: 'string' } }, true);
  if (values.help || !positionals.length) return console.log('Usage: node scripts/release.mjs check|draft|publish --dir dist/v0.2.0 [--execute] [--expected-commit SHA]\n       npm run archive:release:list\nDraft/publish default to local dry runs. Explicit --execute makes the requested GitHub write. Tags must already exist remotely and match sourceCommit. Publish downloads and rechecks the actual draft assets first.');
  const action = positionals[0];
  assert(['check', 'draft', 'publish', 'list'].includes(action) && positionals.length === 1, 'Unknown release action.');
  const { project, baseline } = await loadProject();
  if (action === 'list') return console.log(gh(['release', 'list', '--repo', project.repository, '--limit', '30']));
  assert(values.dir, '--dir is required.');
  const directory = resolve(values.dir);
  const checked = await checkRelease(directory, { baseline, expectedCommit: values['expected-commit'] });
  assert(checked.manifest.repository === project.repository && checked.manifest.project === project.id, 'Release belongs to another project.');
  const { manifest } = checked;
  if (action === 'check') return console.log(JSON.stringify({ status: checked.status, tag: manifest.tag, sourceCommit: manifest.sourceCommit, sha256: manifest.package.sha256, files: checked.files.length, note: checked.note }, null, 2));
  const args = action === 'draft' ? draftArguments(manifest, checked.files, directory) : publishArguments(manifest);
  if (!values.execute) return console.log(JSON.stringify({ mode: 'dry-run', action, command: 'gh', cwd: action === 'draft' ? directory : undefined, args, writesPerformed: false, next: 'Review the staged files; rerun this exact command with --execute when you intend the GitHub action.' }, null, 2));
  assert(resolveRemoteTag(manifest.repository, manifest.tag) === manifest.sourceCommit, 'Remote tag does not match the source commit in the release.');
  if (action === 'draft') {
    console.log(gh(args, { cwd: directory }));
    return console.log('Draft created. If an upload failed, inspect the existing draft before retrying; this tool does not replace assets or delete releases.');
  }
  const meta = JSON.parse(gh(['release', 'view', manifest.tag, '--repo', manifest.repository, '--json', 'tagName,isDraft,isPrerelease,assets']));
  assert(meta.isDraft === true && meta.tagName === manifest.tag, 'Publishing requires the expected existing draft release.');
  assert(meta.isPrerelease === manifest.version.includes('-'), 'Draft prerelease flag differs from its version.');
  assert(meta.assets.length === checked.files.length && meta.assets.every(a => checked.files.includes(a.name)), 'Draft attachment names differ from the locally reviewed release.');
  const temp = await mkdtemp(join(tmpdir(), 'science-release-review-'));
  try {
    gh(['release', 'download', manifest.tag, '--repo', manifest.repository, '--dir', temp]);
    const remote = await checkRelease(temp, { baseline, expectedCommit: manifest.sourceCommit });
    assert(JSON.stringify(remote.manifest) === JSON.stringify(manifest), 'Remote draft metadata differs from the reviewed local release.');
    const after = JSON.parse(gh(['release', 'view', manifest.tag, '--repo', manifest.repository, '--json', 'tagName,isDraft,isPrerelease,assets']));
    assert(after.isDraft && JSON.stringify(after.assets) === JSON.stringify(meta.assets) && resolveRemoteTag(manifest.repository, manifest.tag) === manifest.sourceCommit, 'Draft or tag changed during verification; inspect it before retrying.');
    console.log(gh(args));
    console.log(`Published ${manifest.tag} after verifying its downloaded assets.`);
  } finally { await rm(temp, { recursive: true, force: true }); }
});
