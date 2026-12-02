import { resolve, dirname, join } from 'node:path';
import { readFile, readdir, lstat, mkdir, copyFile, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import Ajv from 'ajv';
import { ROOT, assert, readJson, writeJson, digest, ASSET_NAME, SEMVER, COMMIT, evidenceSuffix } from './common.mjs';
import { inspectSciencePackage } from './science-package.mjs';
import { checkBenchmark } from './benchmark.mjs';

async function manifestValidator(root = ROOT) {
  return new Ajv({ allErrors: true, strict: true }).compile(await readJson(resolve(root, 'release/manifest.schema.json')));
}
function uniqueNames(names) {
  const seen = new Set();
  for (const name of names) {
    assert(ASSET_NAME.test(name) && !/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(name), `Unsafe asset filename: ${name}`);
    assert(!seen.has(name.toLowerCase()), `Duplicate asset filename: ${name}`);
    seen.add(name.toLowerCase());
  }
}
export async function checkRelease(directory, { baseline, expectedCommit, root = ROOT } = {}) {
  directory = resolve(directory);
  const manifest = await readJson(join(directory, 'release-manifest.json'));
  const validate = await manifestValidator(root);
  assert(validate(manifest), `Invalid release manifest: ${JSON.stringify(validate.errors)}`);
  assert(SEMVER.test(manifest.version) && manifest.tag === `v${manifest.version}`, 'Release tag/version mismatch.');
  assert(Number.isFinite(Date.parse(manifest.createdAt)), 'Invalid release timestamp.');
  assert(manifest.workbench.commit === baseline.commit, 'Release targets another Open-Science baseline.');
  if (expectedCommit) assert(COMMIT.test(expectedCommit) && manifest.sourceCommit === expectedCommit, 'Tag commit does not match release sourceCommit.');
  assert(manifest.package.filename === `${manifest.project}-v${manifest.version}.science`, 'Unexpected package filename.');
  const files = [...manifest.assets.map(a => a.name), 'release-manifest.json', 'SHA256SUMS'];
  assert(files.length <= 256, 'A release may contain at most 256 files.');
  uniqueNames(files);
  const actual = await readdir(directory);
  assert(JSON.stringify(actual.sort()) === JSON.stringify([...files].sort()), 'Release attachment set is incomplete or contains undeclared files.');
  const byName = new Map(manifest.assets.map(a => [a.name, a]));
  for (const [name, role] of [[manifest.package.filename, 'research-package'], ['package-inspection.json', 'inspection'], ['benchmark-report.json', 'benchmark'], ['release-notes.md', 'notes']]) {
    assert(byName.get(name)?.role === role, `Missing or misclassified release attachment: ${name}`);
  }
  assert(manifest.assets.filter(a => a.role === 'research-package').length === 1, 'One release must contain exactly one research package.');
  const hashes = new Map();
  for (const asset of manifest.assets) {
    const hash = await digest(join(directory, asset.name));
    assert(hash.sha256 === asset.sha256 && hash.sizeBytes === asset.sizeBytes, `Release asset checksum/size mismatch: ${asset.name}`);
    hashes.set(asset.name, hash.sha256);
  }
  const packageAsset = byName.get(manifest.package.filename);
  assert(packageAsset.sha256 === manifest.package.sha256 && packageAsset.sizeBytes === manifest.package.sizeBytes, 'Package identity differs between manifest fields.');
  hashes.set('release-manifest.json', (await digest(join(directory, 'release-manifest.json'))).sha256);
  const sumPath = join(directory, 'SHA256SUMS');
  const sumStat = await lstat(sumPath);
  assert(sumStat.isFile() && !sumStat.isSymbolicLink() && sumStat.size < 128 * 1024, 'Invalid SHA256SUMS file.');
  const sums = new Map();
  for (const line of (await readFile(sumPath, 'utf8')).split(/\r?\n/).filter(Boolean)) {
    const match = /^([a-f0-9]{64})  ([A-Za-z0-9][A-Za-z0-9._-]{0,159})$/.exec(line);
    assert(match && !sums.has(match[2]), 'Malformed or duplicate SHA256SUMS entry.');
    sums.set(match[2], match[1]);
  }
  assert(sums.size === hashes.size, 'SHA256SUMS must cover all attachments except itself.');
  for (const [name, hash] of hashes) assert(sums.get(name) === hash, `SHA256SUMS mismatch: ${name}`);
  const inspection = await inspectSciencePackage(join(directory, manifest.package.filename), { baseline });
  assert(inspection.sha256 === manifest.package.sha256 && inspection.sizeBytes === manifest.package.sizeBytes, 'Inspected package differs from release manifest.');
  assert(JSON.stringify([...inspection.requiredFeatures].sort()) === JSON.stringify([...manifest.package.requiredFeatures].sort()), 'Package requiredFeatures differ from manifest.');
  const savedInspection = await readJson(join(directory, 'package-inspection.json'));
  assert(JSON.stringify(savedInspection) === JSON.stringify(inspection), 'Stored package inspection does not match the fresh read-only inspection.');
  const report = await readJson(join(directory, 'benchmark-report.json'));
  const result = await checkBenchmark(report, { directory, inspection, baseline, sourceCommit: manifest.sourceCommit, projectId: manifest.project, requireFilm: manifest.assets.some(a => a.role === 'film') });
  for (const name of result.evidence.keys()) assert(byName.get(name)?.role === 'evidence', `Benchmark evidence must be a declared release attachment: ${name}`);
  for (const asset of manifest.assets.filter(a => a.role === 'evidence')) assert(result.evidence.has(asset.name), `Unreferenced evidence attachment: ${asset.name}`);
  return { status: 'passed', kind: 'release-readiness', manifest, inspection, files: [...files].sort(), requiredChecks: result.requiredChecks, note: 'Verified file identity and recorded acceptance evidence. This command does not run the desktop app or prove mathematical statements.' };
}

export async function stageRelease({ project, baseline, sourceCommit, file, evidenceFile, notesFile, directory, films = [], root = ROOT }) {
  assert(COMMIT.test(sourceCommit), 'An exact source commit is required.');
  assert(project.stage !== 'bootstrap', 'Project is still bootstrap. Complete the first research task and record its actual stage before a research release.');
  file = resolve(file); evidenceFile = resolve(evidenceFile); notesFile = resolve(notesFile); directory = resolve(directory);
  try { await lstat(directory); throw new Error(`Release directory already exists: ${directory}`); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const inspection = await inspectSciencePackage(file, { baseline });
  const report = await readJson(evidenceFile);
  const checked = await checkBenchmark(report, { directory: dirname(evidenceFile), inspection, baseline, sourceCommit, projectId: project.id, requireFilm: films.length > 0 });
  const notesStats = await digest(notesFile);
  assert(notesStats.sizeBytes > 0 && notesStats.sizeBytes <= 1024 * 1024, 'Release notes must be nonempty and at most 1 MiB.');
  const filename = project.release.filenameTemplate.replace('{version}', project.version);
  await mkdir(dirname(directory), { recursive: true });
  const temp = await mkdtemp(join(dirname(directory), '.release-stage-'));
  try {
    const assets = [];
    const add = async (name, role, from) => {
      uniqueNames([...assets.map(a => a.name), name]);
      if (from) {
        const source = await digest(from);
        assert(source.sizeBytes > 0 && source.sizeBytes <= project.release.maxAssetBytes, `Release attachment exceeds the byte limit: ${name}`);
        await copyFile(from, join(temp, name));
        const copied = await digest(join(temp, name));
        assert(source.sha256 === copied.sha256, `File changed while copying: ${name}`);
      }
      const hash = await digest(join(temp, name));
      assets.push({ name, ...hash, role });
    };
    await add(filename, 'research-package', file);
    assert(assets[0].sha256 === inspection.sha256, 'Native package changed during staging.');
    const rewritten = structuredClone(report);
    const evidenceNames = new Map();
    for (const [old, absolute] of [...checked.evidence.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const name = `evidence-${String(evidenceNames.size + 1).padStart(4, '0')}${evidenceSuffix(absolute)}`;
      evidenceNames.set(old, name);
      await add(name, 'evidence', absolute);
    }
    for (const check of rewritten.checks) check.evidence = check.evidence.map(name => evidenceNames.get(name));
    await writeJson(join(temp, 'benchmark-report.json'), rewritten);
    await add('benchmark-report.json', 'benchmark');
    await writeJson(join(temp, 'package-inspection.json'), inspection);
    await add('package-inspection.json', 'inspection');
    await add('release-notes.md', 'notes', notesFile);
    for (const film of films) await add(film.name, 'film', resolve(film.path));
    const manifest = {
      schemaVersion: 1, kind: 'science-case-release', project: project.id, repository: project.repository,
      version: project.version, tag: `v${project.version}`, sourceCommit, createdAt: new Date().toISOString(),
      package: { filename, format: inspection.format, schemaVersion: inspection.schemaVersion, requiredFeatures: inspection.requiredFeatures, sha256: inspection.sha256, sizeBytes: inspection.sizeBytes },
      workbench: { repository: baseline.repository, tag: baseline.tag, commit: baseline.commit, testedVersions: ['1.4.0'] },
      benchmark: { report: 'benchmark-report.json', specificationVersion: '0.1.0', status: 'passed' },
      assets: assets.sort((a, b) => a.name.localeCompare(b.name)),
      lineage: { previousVersion: project.release.previousVersion, derivedFrom: project.release.derivedFrom }
    };
    await writeJson(join(temp, 'release-manifest.json'), manifest);
    const sums = [...manifest.assets.map(a => ({ name: a.name, sha256: a.sha256 })), { name: 'release-manifest.json', ...(await digest(join(temp, 'release-manifest.json'))) }];
    await writeFile(join(temp, 'SHA256SUMS'), sums.sort((a, b) => a.name.localeCompare(b.name)).map(a => `${a.sha256}  ${a.name}\n`).join(''), { flag: 'wx' });
    await checkRelease(temp, { baseline, expectedCommit: sourceCommit, root });
    await rename(temp, directory);
    return { directory, manifest };
  } catch (error) { await rm(temp, { recursive: true, force: true }); throw error; }
}
