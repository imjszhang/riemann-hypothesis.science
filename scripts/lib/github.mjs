import { assert, COMMIT, run } from './common.mjs';
export function gh(args, extra) { return run('gh', args, extra).stdout; }
export function resolveRemoteTag(repository, tag, command = gh) {
  let object = JSON.parse(command(['api', `repos/${repository}/git/ref/tags/${tag}`])).object;
  const seen = new Set();
  while (object?.type === 'tag') {
    assert(COMMIT.test(object.sha) && !seen.has(object.sha) && seen.size < 8, 'Invalid or cyclic annotated tag.');
    seen.add(object.sha);
    object = JSON.parse(command(['api', `repos/${repository}/git/tags/${object.sha}`])).object;
  }
  assert(object?.type === 'commit' && COMMIT.test(object.sha), 'Release tag must resolve to an existing Git commit.');
  return object.sha;
}
export function draftArguments(manifest, files, directory) {
  return ['release', 'create', manifest.tag, ...files.map(name => `./${name}`), '--repo', manifest.repository, '--verify-tag', '--draft', '--title', `${manifest.project} ${manifest.tag}`, '--notes-file', './release-notes.md', ...(manifest.version.includes('-') ? ['--prerelease', '--latest=false'] : ['--latest=false'])];
}
export function publishArguments(manifest) {
  return ['release', 'edit', manifest.tag, '--repo', manifest.repository, '--draft=false', `--prerelease=${manifest.version.includes('-')}`, manifest.version.includes('-') ? '--latest=false' : '--latest'];
}
