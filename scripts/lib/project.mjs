import { resolve } from 'node:path';
import { readFile, lstat } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ROOT, assert, readJson, SEMVER, COMMIT } from './common.mjs';

const execFileAsync = promisify(execFile);

export const BASELINE_COMMIT = '82fe6d4844b3dd3b916e8c8669d7f4aab598345b';
export async function loadProject(root = ROOT) {
  const project = await readJson(resolve(root, 'science-project.json'));
  const baseline = await readJson(resolve(root, 'upstream/baseline.json'));
  assert(project.schemaVersion === 1 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(project.id), 'Invalid project identity.');
  assert(SEMVER.test(project.version), 'Invalid archival project version. Use npm run archive:version:set.');
  assert(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(project.repository), 'Invalid repository owner/name.');
  assert(['bootstrap', 'research', 'candidate', 'published'].includes(project.stage), 'Invalid project stage.');
  assert(project.baseline === 'upstream/baseline.json', 'Use the checked-in upstream baseline.');
  assert(baseline.repository === 'https://github.com/aipoch/open-science' && baseline.tag === 'v1.4.5' && baseline.commit === BASELINE_COMMIT, 'This implementation targets the pinned Open-Science v1.4.5 only.');
  assert(baseline.packageFormat === 'open-science-session' && baseline.packageSchemaVersion === 1, 'Unexpected upstream format baseline.');
  assert(Array.isArray(baseline.supportedRequiredFeatures) && baseline.supportedRequiredFeatures.length > 0, 'Missing observed upstream feature allowlist.');
  assert(baseline.exportPolicy === 'native-only', 'Native export is required.');
  assert(project.release?.filenameTemplate === `${project.id}-v{version}.science`, 'Unexpected research-package filename template.');
  assert(project.release.maxAssetBytes === 2147483647, 'Release assets must remain below 2 GiB.');
  assert(project.release.previousVersion === null || SEMVER.test(project.release.previousVersion), 'Invalid previousVersion.');
  assert(Array.isArray(project.release.derivedFrom), 'derivedFrom must be an explicit array.');
  assert(COMMIT.test(baseline.commit), 'An exact upstream commit is required.');
  return { project, baseline };
}
export async function validateRepository(root = ROOT) {
  const data = await loadProject(root);
  for (const file of ['README.md', 'AGENTS.md', 'PROJECT.md', 'STATUS.md', 'ROADMAP.md', 'CHANGELOG.md', 'LICENSE', 'CONTRIBUTING.md', 'CITATION.cff', 'research/SOURCES.md', 'research/CLAIMS.md', 'research/tasks/001-openai-zero-check.md', 'benchmark/specification.md', 'benchmark/run.template.json', 'release/POLICY.md', 'release/CHECKLIST.md', 'release/manifest.schema.json', '.github/workflows/validate.yml', '.github/workflows/release.yml']) {
    const st = await lstat(resolve(root, file));
    assert(st.isFile() && st.size > 0, `Missing project document: ${file}`);
  }
  await checkWorkspace(root, await readJson(resolve(root, 'package.json')));
  const template = await readJson(resolve(root, 'benchmark/run.template.json'));
  assert(template.checks.every(check => check.status === 'not-run' || check.status === 'not-applicable'), 'The benchmark template must never claim a completed run.');
  return { kind: 'repository-validation', status: 'passed', version: data.project.version, baseline: data.baseline.tag, nativeImportTested: false, scienceCaseReleased: false };
}

// Shared repository hygiene for both the independent classroom and the archived tooling.
export async function checkWorkspace(root, pkg) {
  assert(SEMVER.test(pkg.version), 'Invalid classroom version.');
  const lock = await readJson(resolve(root, 'package-lock.json'));
  assert(lock.version === pkg.version && lock.packages?.['']?.version === pkg.version, 'package-lock version is stale.');
  for (const [name, value] of Object.entries({...pkg.dependencies,...pkg.devDependencies})) {
    assert(/^\d+\.\d+\.\d+$/.test(value), `Pin the exact dependency version: ${name}`);
    assert(lock.packages?.[`node_modules/${name}`]?.version === value, `Dependency lock mismatch: ${name}`);
  }
  const gitignore = await readFile(resolve(root, '.gitignore'), 'utf8');
  assert(gitignore.includes('*.science'), 'Keep research package binaries out of source Git history.');
  assert(gitignore.includes('.local/'), 'Keep .local workspace files (including user films) out of Git history.');
  assert(gitignore.includes('*.film.json'), 'Keep exported *.film.json files out of Git history.');
  try {
    await lstat(resolve(root, '.git'));
    const { stdout } = await execFileAsync('git', ['ls-files', '--', '.local', '*.film.json', '**/*.film.json'], { cwd: root, timeout: 5000 });
    const badTracked = stdout.trim().split(/\r?\n/).filter(Boolean);
    assert(badTracked.length === 0, `User film or .local files must not be tracked in Git: ${badTracked.join(', ')}`);
  } catch (err) {
    if (err?.code !== 'ENOENT') throw err;
  }
}
