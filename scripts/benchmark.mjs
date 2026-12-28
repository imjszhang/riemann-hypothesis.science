import { dirname, resolve } from 'node:path';
import { main, options, assert, readJson, writeJson, ROOT, gitHead } from './lib/common.mjs';
import { loadProject } from './lib/project.mjs';
import { inspectSciencePackage } from './lib/science-package.mjs';
import { checkBenchmark } from './lib/benchmark.mjs';

await main(async () => {
  const { values, positionals } = options(process.argv.slice(2), { file: { type: 'string' }, out: { type: 'string' }, report: { type: 'string' } }, true);
  if (values.help || !positionals.length) return console.log('Usage:\n  npm run archive:benchmark -- init --file .local/case.science --out .local/run/report.json\n  npm run archive:benchmark -- check --file .local/case.science --report .local/run/report.json\ninit creates NOT-RUN records. It does not execute desktop or mathematical tests.');
  assert(values.file && ['init', 'check'].includes(positionals[0]), 'Choose init/check and supply --file.');
  const { project, baseline } = await loadProject();
  const inspection = await inspectSciencePackage(resolve(values.file), { baseline });
  const sourceCommit = gitHead(ROOT, false);
  if (positionals[0] === 'init') {
    assert(values.out, '--out is required.');
    const report = await readJson(resolve(ROOT, 'benchmark/run.template.json'));
    report.project = project.id;
    report.package = { sha256: inspection.sha256 };
    report.sourceCommit = sourceCommit;
    report.openScience = { version: '1.4.5', commit: baseline.commit };
    await writeJson(resolve(values.out), report);
    console.log(`Created unexecuted benchmark template: ${resolve(values.out)}`);
  } else {
    assert(values.report, '--report is required.');
    const reportFile = resolve(values.report);
    const result = await checkBenchmark(await readJson(reportFile), { directory: dirname(reportFile), inspection, baseline, sourceCommit, projectId: project.id });
    console.log(JSON.stringify({ status: result.status, requiredChecks: result.requiredChecks, evidenceFiles: result.evidence.size }, null, 2));
  }
});
