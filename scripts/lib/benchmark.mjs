import { resolve } from 'node:path';
import { assert, CORE_CHECKS, SHA, COMMIT, localEvidence, readJson } from './common.mjs';

export async function checkBenchmark(report, { directory, inspection, baseline, sourceCommit, projectId, requireFilm = false }) {
  assert(report.schemaVersion === 1 && report.project === projectId, 'Benchmark report is for a different project/schema.');
  assert(SHA.test(report.package?.sha256) && report.package.sha256 === inspection.sha256, 'Benchmark evidence is not bound to these exact .science bytes.');
  assert(COMMIT.test(report.sourceCommit) && report.sourceCommit === sourceCommit, 'Benchmark sourceCommit does not match the release source commit.');
  assert(report.openScience?.version === '1.4.0' && report.openScience.commit === baseline.commit, 'Benchmark must identify the pinned v1.4.0 baseline.');
  for (const [name, value] of Object.entries({ operator: report.operator, os: report.environment?.os, arch: report.environment?.arch })) assert(typeof value === 'string' && value.trim().length > 0, `Benchmark ${name} is required.`);
  assert(typeof report.executedAt === 'string' && /T/.test(report.executedAt) && Number.isFinite(Date.parse(report.executedAt)), 'Benchmark executedAt must be a real ISO timestamp.');
  assert(Date.parse(report.executedAt) <= Date.now() + 300_000, 'Benchmark execution cannot be in the future.');
  assert(Array.isArray(report.checks), 'Benchmark checks must be an array.');
  const seen = new Set();
  const evidence = new Map();
  const statuses = new Set(['pass', 'fail', 'blocked', 'not-run', 'not-applicable']);
  for (const check of report.checks) {
    assert(typeof check.id === 'string' && !seen.has(check.id), `Duplicate or invalid check: ${check.id}`);
    seen.add(check.id);
    assert(statuses.has(check.status) && Array.isArray(check.evidence), `Invalid benchmark status/evidence: ${check.id}`);
    if (check.status === 'pass') assert(check.evidence.length > 0, `Passing check needs a real evidence file: ${check.id}`);
    for (const item of check.evidence) evidence.set(item, await localEvidence(directory, item));
    assert(check.status !== 'fail' && check.status !== 'blocked', `Release has an unresolved ${check.status} check: ${check.id}`);
  }
  const required = [...CORE_CHECKS];
  if (requireFilm || inspection.hasResearchFilms || inspection.requiredFeatures.includes('research-film')) required.push('film');
  else assert(report.checks.find(check => check.id === 'film')?.status === 'not-applicable', 'Mark film as not-applicable when this release includes no film.');
  for (const id of required) assert(report.checks.find(check => check.id === id)?.status === 'pass', `Required lifecycle check has not passed: ${id}`);
  return { status: 'passed', requiredChecks: required, evidence };
}
export async function loadBenchmark(file, context) { return checkBenchmark(await readJson(file), { ...context, directory: resolve(file, '..') }); }
