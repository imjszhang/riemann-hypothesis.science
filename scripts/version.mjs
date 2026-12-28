import { resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { ROOT, SEMVER, assert, options, readJson, main } from './lib/common.mjs';

await main(async () => {
  const { values, positionals } = options(process.argv.slice(2), {}, true);
  if (values.help) return console.log('Usage: npm run archive:version:set -- 0.2.0[-alpha.1]\nUpdates science-project.json only. Does not tag, commit or publish.');
  assert(positionals.length === 1 && SEMVER.test(positionals[0]), 'Supply one SemVer version without a v prefix (build metadata is not used).');
  const version = positionals[0];
  const path = resolve(ROOT, 'science-project.json');
  const project = await readJson(path);
  project.version = version;
  await writeFile(path, `${JSON.stringify(project, null, 2)}\n`);
  console.log(`Set the archived research case version to ${version}. Classroom version unchanged.`);
});
