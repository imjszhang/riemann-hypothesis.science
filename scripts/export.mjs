import { resolve, dirname } from 'node:path';
import { lstat, mkdir } from 'node:fs/promises';
import { main, options, assert, run, cliInvocation, writeJson } from './lib/common.mjs';
import { loadProject } from './lib/project.mjs';
import { inspectSciencePackage } from './lib/science-package.mjs';
import { exportArguments, classifyExportResponse, verifyRuntimeStatus } from './lib/export.mjs';

await main(async () => {
  const { values } = options(process.argv.slice(2), { project: { type: 'string' }, session: { type: 'string' }, output: { type: 'string' }, cli: { type: 'string' }, 'timeout-ms': { type: 'string' }, 'dry-run': { type: 'boolean' } });
  if (values.help) return console.log('Usage: npm run archive:export -- --project PROJECT --session SESSION --output .local/case.science [--cli /path/to/open-science-or-cli.mjs] [--timeout-ms 300000] [--dry-run]\nRequires a running configured v1.4.5 profile and an idle real session. This invokes the native CLI; it never builds a .science archive itself.');
  assert(values.project && values.session && values.output, '--project, --session and --output are required.');
  const { baseline } = await loadProject();
  const output = resolve(values.output);
  const receipt = `${output}.export.json`;
  for (const path of [output, receipt]) {
    try { await lstat(path); throw new Error(`Refusing to overwrite an existing export or operation receipt: ${path}`); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  const cli = values.cli ?? process.env.OPEN_SCIENCE_CLI ?? 'open-science';
  const timeoutMs = values['timeout-ms'] ? Number(values['timeout-ms']) : 300_000;
  const versionCommand = cliInvocation(cli, ['--version']);
  const statusCommand = cliInvocation(cli, ['status', '--json']);
  const exportCommand = cliInvocation(cli, exportArguments({ project: values.project, session: values.session, output, timeoutMs }));
  if (values['dry-run']) return console.log(JSON.stringify({ mode: 'dry-run', versionCommand, statusCommand, exportCommand, expectedVersion: '1.4.5', writesPerformed: false }, null, 2));
  const reportedVersion = run(versionCommand.command, versionCommand.args, { timeout: 30_000 }).stdout.trim();
  assert(/^(?:Open-Science\s+)?v?1\.4\.5$/i.test(reportedVersion), `Expected Open-Science 1.4.5; CLI reported ${JSON.stringify(reportedVersion)}.`);
  const observedService = verifyRuntimeStatus(run(statusCommand.command, statusCommand.args, { timeout: 30_000 }).stdout);
  await mkdir(dirname(output), { recursive: true });
  const response = run(exportCommand.command, exportCommand.args, { allowFailure: true, timeout: timeoutMs + 90_000 });
  const delivery = response.status === 0 && !response.error ? classifyExportResponse(response.stdout) : { status: 'unconfirmed', reason: 'CLI did not complete successfully. The underlying operation may still exist; inspect it before retrying.' };
  const record = { schemaVersion: 1, kind: 'native-export-receipt', createdAt: new Date().toISOString(), expectedBaseline: baseline.commit, observedCliVersion: reportedVersion, observedService, project: values.project, session: values.session, output, exitCode: response.status, delivery, nativeImportVerified: false };
  if (delivery.status !== 'verified') {
    await writeJson(receipt, record);
    throw new Error(`Export delivery is unconfirmed. Inspect ${receipt} and the existing application operation; do not automatically repeat the export.`);
  }
  try {
    const inspection = await inspectSciencePackage(output, { baseline });
    await writeJson(receipt, { ...record, package: { sha256: inspection.sha256, sizeBytes: inspection.sizeBytes }, containerIntegrity: true });
    console.log(JSON.stringify({ output, receipt, sha256: inspection.sha256, status: 'native-export-delivered', next: 'Run the desktop import/Fork/continuation benchmark against these exact bytes.' }, null, 2));
  } catch (error) {
    await writeJson(receipt, { ...record, containerIntegrity: false, inspectionError: error.message });
    throw error;
  }
});
