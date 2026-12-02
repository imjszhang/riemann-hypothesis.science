import test from 'node:test';
import assert from 'node:assert/strict';
import { exportArguments, classifyExportResponse, verifyRuntimeStatus } from '../scripts/lib/export.mjs';
import { cliInvocation, SEMVER } from '../scripts/lib/common.mjs';
import { draftArguments, publishArguments, resolveRemoteTag } from '../scripts/lib/github.mjs';
import { mkdtemp, writeFile, readFile, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from '../scripts/lib/common.mjs';

test('native export uses verified v1.4.0 syntax and preserves literal arguments', () => {
  const args = exportArguments({ project: 'Research $(do-not-run)', session: 'session-1', output: '/tmp/a b.science' });
  assert.deepEqual(args, ['session', 'export', 'session-1', '--project', 'Research $(do-not-run)', '--output', '/tmp/a b.science', '--timeout-ms', '300000', '--json']);
  assert.throws(() => exportArguments({ project: 'p', session: 's', output: 'x.zip' }), /science/);
  assert.throws(() => exportArguments({ project: 'p', session: 's', output: 'x.science', timeoutMs: 3_600_000 }), /300000/);
});
test('exit success is insufficient without explicit completed and verified delivery', () => {
  assert.equal(classifyExportResponse('{}').status, 'unconfirmed');
  assert.equal(classifyExportResponse('{"result":{"completionStatus":"completed"}}').status, 'unconfirmed');
  assert.equal(classifyExportResponse('not-json').status, 'unconfirmed');
  assert.equal(classifyExportResponse('{"result":{"completionStatus":"unconfirmed","operationId":"op1"}}').operationId, 'op1');
  assert.equal(classifyExportResponse('{"result":{"completionStatus":"completed","delivery":{"status":"verified"}}}').status, 'verified');
});
test('connected service identity is checked independently from the local CLI version', () => {
  const healthy = { running: true, appVersion: '1.4.0', lifetime: { version: 1, stopping: false } };
  assert.deepEqual(verifyRuntimeStatus(JSON.stringify(healthy)), { appVersion: '1.4.0', lifetimeVersion: 1, stopping: false });
  for (const value of [
    { ...healthy, running: false },
    { ...healthy, running: null, status: 'unreachable' },
    { ...healthy, appVersion: '1.5.0' },
    { ...healthy, appVersion: undefined },
    { ...healthy, lifetime: 'unknown' },
    { ...healthy, lifetime: { version: 1, stopping: true } },
    { result: healthy }
  ]) assert.throws(() => verifyRuntimeStatus(JSON.stringify(value)));
  assert.throws(() => verifyRuntimeStatus('incomplete'), /complete JSON/);
});
test('export CLI stops before native export when a 1.4.0 CLI connects to another service version', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'science-export-version-'));
  try {
    const cli = join(directory, 'mock-cli.mjs');
    const log = join(directory, 'calls.jsonl');
    const output = join(directory, 'output.science');
    await writeFile(cli, `import { appendFileSync } from 'node:fs';\nconst args = process.argv.slice(2);\nappendFileSync(${JSON.stringify(log)}, JSON.stringify(args) + '\\n');\nif (args[0] === '--version') console.log('1.4.0');\nelse if (args[0] === 'status') console.log(JSON.stringify({ running: true, appVersion: '1.5.0', lifetime: { version: 1, stopping: false } }));\nelse { console.error('Native export must not be invoked'); process.exitCode = 9; }\n`);
    const result = spawnSync(process.execPath, [join(ROOT, 'scripts/export.mjs'), '--project', 'test-project', '--session', 'test-session', '--output', output, '--cli', cli], { encoding: 'utf8', shell: false });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /connected service version 1\.4\.0/);
    assert.deepEqual((await readFile(log, 'utf8')).trim().split('\n').map(line => JSON.parse(line)), [['--version'], ['status', '--json']]);
    await assert.rejects(access(output));
    await assert.rejects(access(`${output}.export.json`));
  } finally { await rm(directory, { recursive: true, force: true }); }
});
test('native binary or JavaScript CLI uses argv without shell wrappers', () => {
  assert.equal(cliInvocation('/path/cli.mjs', ['--version']).command, process.execPath);
  assert.deepEqual(cliInvocation('open-science', ['--version']), { command: 'open-science', args: ['--version'] });
  assert.throws(() => cliInvocation('open-science.cmd', []), /shell wrappers/);
});
test('release commands require a preexisting tag and never clobber assets', () => {
  const manifest = { tag: 'v0.2.0-alpha.1', version: '0.2.0-alpha.1', project: 'riemann-hypothesis', repository: 'imjszhang/riemann-hypothesis.science' };
  const args = draftArguments(manifest, ['x.science'], '/stage');
  assert(args.includes('--draft') && args.includes('--verify-tag') && args.includes('--notes-file'));
  assert(!args.includes('--clobber') && !args.includes('--target'));
  assert(publishArguments(manifest).includes('--latest=false'));
});
test('annotated remote tag resolution checks the actual commit', () => {
  const tag = 'a'.repeat(40), commit = 'b'.repeat(40);
  const fake = args => JSON.stringify({ object: args[1].includes('/git/ref/') ? { type: 'tag', sha: tag } : { type: 'commit', sha: commit } });
  assert.equal(resolveRemoteTag('owner/repo', 'v0.2.0', fake), commit);
  assert.throws(() => resolveRemoteTag('owner/repo', 'v0.2.0', () => JSON.stringify({ object: { type: 'tag', sha: tag } })), /cyclic/);
});
test('versions accept alpha/beta/rc and reject misleading zero-prefixed numbers', () => {
  for (const value of ['0.1.0', '1.0.0-alpha.1', '1.0.0-beta.2', '1.0.0-rc.1']) assert(SEMVER.test(value));
  for (const value of ['v1.0.0', '01.0.0', '1.0.0-01', '1.0', '1.0.0;evil']) assert(!SEMVER.test(value));
});
