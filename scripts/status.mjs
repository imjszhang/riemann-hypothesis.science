import { main } from './lib/common.mjs';
import { loadProject } from './lib/project.mjs';
await main(async () => {
  const { project, baseline } = await loadProject();
  console.log(JSON.stringify({ project: project.name, repository: project.repository, version: project.version, stage: project.stage, baseline: { tag: baseline.tag, commit: baseline.commit }, next: 'Read STATUS.md; complete a real session, native export, and evidence-bound lifecycle checks before a research release.', note: 'Repository readiness is independent of scientific and native-import acceptance.' }, null, 2));
});
