import { resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { ROOT, SEMVER, assert, options, readJson, main } from './lib/common.mjs';

await main(async () => {
  const { values, positionals } = options(process.argv.slice(2), {}, true);
  if (values.help) return console.log('Usage: npm run version:set -- 0.2.0[-alpha.1]\nUpdates project, package and lock metadata. Does not tag, commit or publish.');
  assert(positionals.length === 1 && SEMVER.test(positionals[0]), 'Supply one SemVer version without a v prefix (build metadata is not used).');
  const version = positionals[0];
  const names = ['science-project.json', 'package.json', 'package-lock.json'];
  const files = await Promise.all(names.map(name => readJson(resolve(ROOT, name))));
  files.forEach(item => { item.version = version; });
  assert(files[2].packages?.[''], 'Missing npm lock root metadata.');
  files[2].packages[''].version = version;
  for (let i = 0; i < names.length; i++) await writeFile(resolve(ROOT, names[i]), `${JSON.stringify(files[i], null, 2)}\n`);
  console.log(`Set project version to ${version}. Update CHANGELOG.md and commit before packaging.`);
});
