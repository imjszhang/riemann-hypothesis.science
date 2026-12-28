import { resolve } from 'node:path';
import { ROOT, main, options, assert, gitHead } from './lib/common.mjs';
import { loadProject } from './lib/project.mjs';
import { stageRelease } from './lib/release.mjs';

await main(async () => {
  const { values } = options(process.argv.slice(2), { file: { type: 'string' }, evidence: { type: 'string' }, notes: { type: 'string' }, dir: { type: 'string' }, 'film-html': { type: 'string' }, 'film-mp4': { type: 'string' } });
  if (values.help) return console.log('Usage: npm run archive:package -- --file .local/case.science --evidence .local/run/report.json --notes .local/notes.md [--dir dist/v0.2.0] [--film-html film.html] [--film-mp4 film.mp4]\nStages an existing native export; it never constructs or rewrites .science contents. Requires a clean committed source tree and completed acceptance evidence.');
  assert(values.file && values.evidence && values.notes, '--file, --evidence and --notes are required.');
  const { project, baseline } = await loadProject();
  const sourceCommit = gitHead();
  const films = [];
  if (values['film-html']) films.push({ name: 'research-film.html', path: values['film-html'] });
  if (values['film-mp4']) films.push({ name: 'research-film.mp4', path: values['film-mp4'] });
  const result = await stageRelease({ project, baseline, sourceCommit, file: values.file, evidenceFile: values.evidence, notesFile: values.notes, directory: values.dir ?? resolve(ROOT, 'dist', `v${project.version}`), films });
  console.log(JSON.stringify({ directory: result.directory, tag: result.manifest.tag, sourceCommit, packageSha256: result.manifest.package.sha256, status: 'staged-not-published' }, null, 2));
});
