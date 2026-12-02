import { assert } from './common.mjs';

export function exportArguments({ project, session, output, timeoutMs = 300_000 }) {
  assert(typeof project === 'string' && project.trim() && typeof session === 'string' && session.trim(), 'Project and session are required.');
  assert(typeof output === 'string' && /\.science$/.test(output), 'Native export output must end in .science.');
  assert(Number.isInteger(timeoutMs) && timeoutMs >= 1 && timeoutMs <= 300_000, '--timeout-ms must be between 1 and 300000 for the v1.4.0 export capability.');
  return ['session', 'export', session, '--project', project, '--output', output, '--timeout-ms', String(timeoutMs), '--json'];
}
export function verifyRuntimeStatus(text) {
  let status;
  try { status = JSON.parse(text); } catch { throw new Error('Open-Science status did not return complete JSON.'); }
  assert(status?.running === true, 'The configured Open-Science service is not confirmed running.');
  assert(status.appVersion === '1.4.0', `Expected connected service version 1.4.0; received ${JSON.stringify(status.appVersion)}.`);
  assert(status.lifetime && typeof status.lifetime === 'object' && !Array.isArray(status.lifetime) && status.lifetime.version === 1 && status.lifetime.stopping === false, 'The connected service lifetime is unknown or stopping.');
  return { appVersion: status.appVersion, lifetimeVersion: status.lifetime.version, stopping: false };
}
export function classifyExportResponse(text) {
  let parsed;
  try { parsed = JSON.parse(text); } catch { return { status: 'unconfirmed', reason: 'CLI output was not a complete JSON result.' }; }
  const result = parsed?.result;
  if (result?.completionStatus === 'completed' && result?.delivery?.status === 'verified') return { status: 'verified' };
  return {
    status: 'unconfirmed',
    reason: 'The CLI did not confirm completed delivery. Inspect the existing package operation before retrying.',
    ...(typeof result?.operationId === 'string' ? { operationId: result.operationId } : {}),
    ...(typeof result?.correlationId === 'string' ? { correlationId: result.correlationId } : {})
  };
}
